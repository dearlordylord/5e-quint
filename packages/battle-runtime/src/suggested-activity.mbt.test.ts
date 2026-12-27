// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SUGGESTED_ACTIVITY
// RAW trace: .references/srd-5.2.1/spells.md, "Suggestion". The caster speaks to
// one creature, and a goblin that acts last may be the caster's ally. The model
// says who can be addressed and when the spell ends; the driver plays each step
// through the acts that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  answered,
  begun,
  cancelled,
  commandAct,
  onlyHole,
  openedPlay,
  playedThrough,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import {
  combatantId,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
} from "./index.ts";
import {
  rayOfFrostUnitId,
  spellCasterId,
  spellTargetId,
  suggestionUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  statBlockAttackAct,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const TARGET_HIT_POINTS = 100;
const COMPLETED = "completeSuggestedActivity";
const goblinId = combatantId("suggested-activity-goblin");
/** In Initiative order: the model names a creature by its place in it. */
const CREATURES = [spellCasterId, spellTargetId, goblinId] as const;

const driverSchema = {
  init: {},
  doCast: {
    seen: mbtPickSchemas.bool,
    understands: mbtPickSchemas.bool,
    saveSucceeds: mbtPickSchemas.bool,
  },
  doStrike: { hits: mbtPickSchemas.bool, asAlly: mbtPickSchemas.bool },
  doReportActivity: {},
  doEndConcentration: {},
  doEndTurn: {},
} as const;

const openingPlay = (): BattlePlay =>
  openedPlay(
    spellBattle({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [spellRecord(suggestionUnitId)],
      // More than a caster can use in the steps of one trace.
      spellSlots: [
        { spellLevel: 2, count: 3 },
        { spellLevel: 3, count: 3 },
      ],
      targetHp: TARGET_HIT_POINTS,
      targetMaxHp: TARGET_HIT_POINTS,
      statBlockTargets: [
        {
          combatantId: goblinId,
          statBlock: statBlockWithCreatureType("fey"),
          initiative: 5,
        },
      ],
    }),
  );

function required(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined)
    throw new Error("Expected the battle to offer the act.");
  return act;
}

type Addressee = { readonly seen: boolean; readonly understands: boolean };

/** What the table says about the creature, which the battle may refuse. */
function addressedFill(
  hole: BattleHole,
  { seen, understands }: Addressee,
): BattleFill {
  const said = spellTargetListFill(
    requireHole([hole], "spellTargetList"),
    spellCasterId,
    suggestionUnitId,
    [spellTargetId],
  );
  return {
    ...said,
    spatialFacts: said.spatialFacts.filter(
      ({ kind }) =>
        (seen || kind !== "spellTarget") &&
        (understands || kind !== "spellTargetHearsAndUnderstandsCaster"),
    ),
  };
}

/** The caster's Ray of Frost, or the goblin's Scimitar, for 3 damage on a hit. */
function strikeAnswer(
  attackerId: (typeof CREATURES)[number],
  { hits, asAlly }: { readonly hits: boolean; readonly asAlly: boolean },
) {
  const isCaster = attackerId === spellCasterId;
  return (hole: BattleHole): BattleFill => {
    switch (hole.kind) {
      case "targetChoice":
        return isCaster
          ? spellTargetFill(hole, rayOfFrostUnitId, attackerId, spellTargetId)
          : attackTargetFill(hole, attackerId, spellTargetId);
      case "attackRoll":
        return attackRollFill(
          hole,
          hits ? { total: 25, naturalD20: 15 } : { total: 5, naturalD20: 2 },
        );
      case "rolledDice":
        return damageRollFillWithGroups(hole, [[isCaster ? 3 : 1]]);
      case "damageRelationshipDecisions":
        return {
          kind: hole.kind,
          holeId: hole.holeId,
          answers: [
            { questionId: hole.questions[0].questionId, answer: asAlly },
          ],
        };
      default:
        throw new Error(`Unexpected question: ${hole.kind}.`);
    }
  };
}

const createSuggestedActivityDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay();
    let refused = false;
    const plays = (next: BattlePlay) => {
      play = next;
      refused = false;
    };
    return {
      init: () => plays(openingPlay()),
      doCast: ({ saveSucceeds, ...addressee }) => {
        const asked = begun(
          play,
          spellAct({ session: play.session, spellId: suggestionUnitId }),
        );
        const said = tryAnswer(
          asked,
          addressedFill(onlyHole(asked), addressee),
        );
        plays(
          said.tag === "refused"
            ? cancelled(said.play)
            : answered(
                said.play,
                savingThrowOutcomeFill(
                  requireHole([onlyHole(said.play)], "savingThrowOutcome"),
                  [
                    {
                      targetId: spellTargetId,
                      succeeded: saveSucceeds,
                      withoutRoll: true,
                    },
                  ],
                ),
              ),
        );
        refused = said.tag === "refused";
      },
      doStrike: (strike) => {
        const attackerId = currentActorId(play.session.state);
        plays(
          playedThrough(
            play,
            attackerId === spellCasterId
              ? spellAct({ session: play.session, spellId: rayOfFrostUnitId })
              : statBlockAttackAct(play.session, attackerId, "Scimitar"),
            strikeAnswer(attackerId, strike),
          ),
        );
      },
      doReportActivity: () =>
        plays(begun(play, required(commandAct(play, COMPLETED)))),
      doEndConcentration: () =>
        plays(begun(play, required(commandAct(play, "endConcentration")))),
      doEndTurn: () =>
        plays(begun(play, required(commandAct(play, "endTurn")))),
      getState: () => projection(play, refused),
    };
  });

function projection(play: BattlePlay, refused: boolean) {
  const { state } = play.session;
  const target = requireCombatant(state, spellTargetId);
  return {
    turnOf: CREATURES.indexOf(currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    damageTaken: TARGET_HIT_POINTS - Number(target.hp),
    refused,
    charmed: optionalCombatantConditions(target)?.charmed === true,
    offersReport: commandAct(play, COMPLETED) !== undefined,
    concentrates: requireCombatant(state, spellCasterId).concentration !== null,
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const charmed = booleanField(state, "qCharmed");
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    damageTaken: numberFromQuintInt(state["qDamageTaken"], "qDamageTaken"),
    refused: booleanField(state, "qRefused"),
    charmed,
    offersReport: charmed,
    concentrates: booleanField(state, "qConcentrates"),
  };
}

it(
  "a suggestion ends as its model says",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-suggested-activity.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createSuggestedActivityDriver(),
      maxSteps: 14,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
