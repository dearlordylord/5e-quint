// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SUGGESTED_ACTIVITY
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DISPEL_MAGIC_ONGOING_SPELL_ENDING
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-ongoing-spell-ending
// RAW trace: .references/srd-5.2.1/spells.md, "Suggestion" and "Dispel Magic". The
// caster speaks to one creature, and may cast Dispel Magic on it or on the spell; a
// goblin that acts last may be the caster's ally. The model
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
  dispelMagicUnitId,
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
const DISPEL_SLOT_LEVEL = 3;
const COMPLETED = "completeSuggestedActivity";
const goblinId = combatantId("suggested-activity-goblin");
/** In Initiative order: the model names a creature by its place in it. */
const CREATURES = [spellCasterId, spellTargetId, goblinId] as const;

const driverSchema = {
  init: { persuadedAtLevel: mbtPickSchemas.int },
  doCast: { spellLevel: mbtPickSchemas.int, saveSucceeds: mbtPickSchemas.bool },
  doCastInVain: { seen: mbtPickSchemas.bool },
  doDispel: { atCreature: mbtPickSchemas.bool, checkTotal: mbtPickSchemas.int },
  doStrike: { hits: mbtPickSchemas.bool, asAlly: mbtPickSchemas.bool },
  doReportActivity: {},
  doEndConcentration: {},
  doEndTurn: {},
} as const;

const openingPlay = (): BattlePlay =>
  openedPlay(
    spellBattle({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [
        spellRecord(suggestionUnitId),
        spellRecord(dispelMagicUnitId),
      ],
      // More than a caster can use in the steps of one trace.
      spellSlots: [
        { spellLevel: 2, count: 5 },
        { spellLevel: DISPEL_SLOT_LEVEL, count: 5 },
        { spellLevel: 5, count: 5 },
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

const castAct = (
  { session }: BattlePlay,
  spellId: string,
  slotLevel: number,
): AvailableBattleAct => spellAct({ session, spellId, slotLevel });

/** Everything the table can say about the creature that the caster addresses. */
const addressedFill = (hole: BattleHole) =>
  spellTargetListFill(
    requireHole([hole], "spellTargetList"),
    spellCasterId,
    suggestionUnitId,
    [spellTargetId],
  );

const turnEnded = (play: BattlePlay): BattlePlay =>
  begun(play, required(commandAct(play, "endTurn")));

/** Suggestion at this level, on a creature that saves against it or doesn't. */
function suggested(
  play: BattlePlay,
  spellLevel: number,
  succeeded: boolean,
): BattlePlay {
  const asked = begun(play, castAct(play, suggestionUnitId, spellLevel));
  const addressed = answered(asked, addressedFill(onlyHole(asked)));
  return answered(
    addressed,
    savingThrowOutcomeFill(
      requireHole([onlyHole(addressed)], "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded, withoutRoll: true }],
    ),
  );
}

/** Dispel Magic's target: the Charmed creature, or the spell on it. */
function dispelledFill(hole: BattleHole, atCreature: boolean): BattleFill {
  const { holeId, choices, targetSpatialFactRequest } = requireHole(
    [hole],
    "ongoingSpellTargetChoice",
  );
  const value = choices.find((choice) =>
    atCreature
      ? choice.kind === "combatant" && choice.combatantId === spellTargetId
      : choice.kind === "magicalEffect",
  );
  if (value === undefined) throw new Error("Expected the target on offer.");
  return {
    kind: "ongoingSpellTargetChoice",
    holeId,
    value,
    spatialFacts: [{ ...targetSpatialFactRequest, target: value }],
  };
}

/** The caster's Ray of Frost, or the goblin's Scimitar, for 3 damage on a hit. */
function strikeAnswer(
  attackerId: (typeof CREATURES)[number],
  { hits, asAlly }: { readonly hits: boolean; readonly asAlly: boolean },
) {
  const isCaster = attackerId === spellCasterId;
  return (hole: BattleHole): BattleFill => {
    if (hole.kind === "targetChoice")
      return isCaster
        ? spellTargetFill(hole, rayOfFrostUnitId, attackerId, spellTargetId)
        : attackTargetFill(hole, attackerId, spellTargetId);
    if (hole.kind === "attackRoll")
      return attackRollFill(
        hole,
        hits ? { total: 25, naturalD20: 15 } : { total: 5, naturalD20: 2 },
      );
    if (hole.kind === "rolledDice")
      return damageRollFillWithGroups(hole, [[isCaster ? 3 : 1]]);
    if (hole.kind === "damageRelationshipDecisions")
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        answers: [{ questionId: hole.questions[0].questionId, answer: asAlly }],
      };
    throw new Error(`Unexpected question: ${hole.kind}.`);
  };
}

const createSuggestedActivityDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay();
    let refused = false;
    let checkDc = 0;
    const plays = (next: BattlePlay) => {
      play = next;
      refused = false;
      checkDc = 0;
    };
    return {
      init: ({ persuadedAtLevel }) => {
        const opening = openingPlay();
        plays(
          persuadedAtLevel === 0
            ? opening
            : CREATURES.reduce(
                turnEnded,
                suggested(opening, persuadedAtLevel, false),
              ),
        );
      },
      doCast: ({ spellLevel, saveSucceeds }) =>
        plays(suggested(play, spellLevel, saveSucceeds)),
      doCastInVain: ({ seen }) => {
        const asked = begun(play, castAct(play, suggestionUnitId, 2));
        const said = addressedFill(onlyHole(asked));
        const unsaid = seen
          ? "spellTargetHearsAndUnderstandsCaster"
          : "spellTarget";
        const refusal = tryAnswer(asked, {
          ...said,
          spatialFacts: said.spatialFacts.filter(({ kind }) => kind !== unsaid),
        });
        plays(cancelled(refusal.play));
        refused = refusal.tag === "refused";
      },
      doDispel: ({ atCreature, checkTotal }) => {
        const asked = begun(
          play,
          castAct(play, dispelMagicUnitId, DISPEL_SLOT_LEVEL),
        );
        const aimed = answered(
          asked,
          dispelledFill(onlyHole(asked), atCreature),
        );
        if (aimed.pending === null) return plays(aimed);
        const check = requireHole(
          [onlyHole(aimed)],
          "spellcastingAbilityCheck",
        );
        plays(
          answered(aimed, {
            kind: "abilityCheck",
            holeId: check.holeId,
            value: { total: checkTotal },
          }),
        );
        checkDc = check.dc;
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
      doEndTurn: () => plays(turnEnded(play)),
      getState: () => projection(play, { refused, checkDc }),
    };
  });

function projection(
  play: BattlePlay,
  step: { readonly refused: boolean; readonly checkDc: number },
) {
  const { state } = play.session;
  const target = requireCombatant(state, spellTargetId);
  return {
    turnOf: CREATURES.indexOf(currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    damageTaken: TARGET_HIT_POINTS - Number(target.hp),
    ...step,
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
    checkDc: numberFromQuintInt(state["qCheckDc"], "qCheckDc"),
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
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
