// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.PHANTASM
// RAW trace: .references/srd-5.2.1/spells.md, "Phantasmal Force" and "Combining
// Spell Effects". Two casters cast the spell on one creature whose turn comes
// between theirs. The model says when a phantasm can deal damage and be studied;
// the driver plays each step through the acts that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  answered,
  askedHole,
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
  quintList,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  abilityCheckFill,
  damageRollFillWithGroups,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const SPELL_ID = "phantasmal_force";
const TARGET_HIT_POINTS = 100;
/** More than a caster can use in the steps of one trace. */
const SLOTS = [
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
] as const;
const secondCasterId = combatantId("phantasm-second-caster");
/** In Initiative order: the model names a creature by its place in it. */
const CREATURES = [spellCasterId, spellTargetId, secondCasterId] as const;

const driverSchema = {
  init: {},
  doCast: { saveSucceeds: mbtPickSchemas.bool },
  doDealDamage: {
    dangerous: mbtPickSchemas.bool,
    distanceFeet: mbtPickSchemas.int,
  },
  doStudy: { checkTotal: mbtPickSchemas.int },
  doEndTurn: {},
} as const;

function openingPlay(): BattlePlay {
  const preparedSpells = [spellRecord(SPELL_ID)];
  return openedPlay(
    spellBattle({
      preparedSpells,
      spellSlots: SLOTS,
      extraTargetIds: [secondCasterId],
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells,
        spellSlots: SLOTS,
      }),
      targetHp: TARGET_HIT_POINTS,
      targetMaxHp: TARGET_HIT_POINTS,
    }),
  );
}

function studyAct({ session }: BattlePlay): AvailableBattleAct | undefined {
  return discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "studyPhantasm",
  );
}

function required(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined)
    throw new Error("Expected the battle to offer the act.");
  return act;
}

function afterCast(play: BattlePlay, saveSucceeds: boolean): BattlePlay {
  const act = spellAct({ session: play.session, spellId: SPELL_ID });
  return playedThrough(play, act, (hole): BattleFill => {
    if (hole.kind === "targetChoice")
      return spellTargetFill(
        hole,
        SPELL_ID,
        currentActorId(play.session.state),
        spellTargetId,
      );
    if (hole.kind === "savingThrowOutcome")
      return savingThrowOutcomeFill(hole, [
        { targetId: spellTargetId, succeeded: saveSucceeds, withoutRoll: true },
      ]);
    throw new Error(`Unexpected question: ${hole.kind}.`);
  });
}

/** Where the table says the phantasm is, which the battle may refuse. */
function reachFill(
  hole: BattleHole,
  dangerous: boolean,
  distanceFeet: number,
): BattleFill {
  if (hole.kind !== "targetSpatialFacts" || !("phantasmReachRequest" in hole))
    throw new Error(`Expected the phantasm's reach, got ${hole.kind}.`);
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    spatialFacts: [
      {
        ...hole.phantasmReachRequest,
        dangerous,
        distanceFeet: movementFeet(distanceFeet),
      },
    ],
  };
}

const createPhantasmDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay();
    let refused = false;
    return {
      init: () => {
        play = openingPlay();
        refused = false;
      },
      doCast: ({ saveSucceeds }) => {
        play = afterCast(play, saveSucceeds);
        refused = false;
      },
      doDealDamage: ({ dangerous, distanceFeet }) => {
        const asked = begun(
          play,
          required(commandAct(play, "dealPhantasmDamage")),
        );
        const reach = tryAnswer(
          asked,
          reachFill(onlyHole(asked), dangerous, distanceFeet),
        );
        refused = reach.tag === "refused";
        play =
          reach.tag === "refused"
            ? cancelled(reach.play)
            : answered(
                reach.play,
                damageRollFillWithGroups(askedHole(reach.play, "rolledDice"), [
                  [1, 1],
                ]),
              );
      },
      doStudy: ({ checkTotal }) => {
        play = playedThrough(play, required(studyAct(play)), (hole) =>
          abilityCheckFill(hole, checkTotal),
        );
        refused = false;
      },
      doEndTurn: () => {
        play = begun(play, required(commandAct(play, "endTurn")));
        refused = false;
      },
      getState: () => projection(play, refused),
    };
  });

function projection(play: BattlePlay, refused: boolean) {
  const { state } = play.session;
  const target = requireCombatant(state, spellTargetId);
  return {
    turnOf: CREATURES.indexOf(currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    phantasmCasters: target.activeEffects.flatMap((effect) =>
      effect.kind === "phantasm"
        ? [CREATURES.indexOf(effect.sourceCombatantId)]
        : [],
    ),
    damageTaken: TARGET_HIT_POINTS - Number(target.hp),
    refused,
    offersDamage: commandAct(play, "dealPhantasmDamage") !== undefined,
    offersStudy: studyAct(play) !== undefined,
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    phantasmCasters: quintList(state["qPhantasms"], "qPhantasms").map(
      (phantasm) =>
        numberFromQuintInt(quintStateRecord(phantasm)["caster"], "caster"),
    ),
    damageTaken: numberFromQuintInt(state["qDamageTaken"], "qDamageTaken"),
    refused: booleanField(state, "qRefused"),
    offersDamage: booleanField(state, "qOffersDamage"),
    offersStudy: booleanField(state, "qOffersStudy"),
  };
}

it(
  "two castings on one creature follow the phantasm model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(import.meta.dirname, "battle-runtime-phantasm.mbt.qnt"),
      init: "init",
      step: "step",
      driver: createPhantasmDriver(),
      maxSteps: 14,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
