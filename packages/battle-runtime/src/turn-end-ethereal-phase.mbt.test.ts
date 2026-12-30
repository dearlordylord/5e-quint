// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.TURN_END_ETHEREAL_PHASE
// RAW trace: .references/srd-5.2.1/spells.md, "Blink", "Dispel Magic" and "See
// Invisibility". The model says when the caster rolls and where it is; the
// driver plays each step through the acts that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { DieRollResult } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  askedHole,
  begun,
  cancelled,
  commandAct,
  openedPlay,
  playedThrough,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { awayFromBattlefieldPlace } from "./battle-reducer/away-from-battlefield.ts";
import {
  combatantCanSee,
  currentActorId,
} from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import { combatantId } from "./identity.ts";
import type { AvailableBattleAct, BattleHole } from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** In Initiative order: the model names a creature by its place in it. */
const FIRST = combatantId("blink-first-in-order");
const CREATURES = [FIRST, spellCasterId, spellTargetId] as const;
/** One for each casting that a trace has room for, one every 4 steps. */
const BLINK_SLOTS = [
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 4 },
] as const;
/** Dispel Magic from these ends every one of the castings without a check. */
const DISPEL_SLOTS = [
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: 3 },
] as const;
const STAYS = 1;

const driverSchema = {
  init: { roundsGone: mbtPickSchemas.int },
  initAtLastRoll: { roundsGone: mbtPickSchemas.int },
  doCast: {},
  doEndTurnWithRoll: { face: mbtPickSchemas.int },
  doVanish: { face: mbtPickSchemas.int },
  doEndTurnWithoutRoll: {},
  doOtherEndsTurn: {},
  doFirstEndsTurn: {},
  doDispel: {},
  doSeeInvisibility: {},
} as const;

const asksNothing = ({ kind }: BattleHole): never => {
  throw new Error(`Unexpected question: ${kind}.`);
};

const spellPlayed = (play: BattlePlay, spellId: string) =>
  playedThrough(
    play,
    spellAct({ session: play.session, spellId }),
    asksNothing,
  );

function endTurnAct(play: BattlePlay): AvailableBattleAct {
  const act = commandAct(play, "endTurn");
  if (act === undefined)
    throw new Error("Expected the battle to offer the end of the turn.");
  return act;
}

const turnEnded = (play: BattlePlay) =>
  playedThrough(play, endTurnAct(play), asksNothing);

function turnEndedWithRoll(play: BattlePlay, face: number): BattlePlay {
  return playedThrough(play, endTurnAct(play), (hole) => {
    if (hole.kind !== "rolledDice" || !("turnEndEtherealPhase" in hole))
      throw new Error(`Expected the caster's roll, got ${hole.kind}.`);
    return {
      kind: hole.kind,
      holeId: hole.holeId,
      value: [{ results: [DieRollResult(face)] }],
    };
  });
}

/** The caster's turn, with a casting that is this many rounds old. */
function openingPlay(roundsGone: number): BattlePlay {
  const battle = openedPlay(
    spellBattle({
      preparedSpells: [spellRecord("blink")],
      spellSlots: BLINK_SLOTS,
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [
          spellRecord("dispel_magic"),
          spellRecord("see_invisibility"),
        ],
        spellSlots: DISPEL_SLOTS,
      }),
      statBlockTargets: [
        {
          combatantId: FIRST,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 25,
        },
      ],
    }),
  );
  let play = spellPlayed(turnEnded(battle), "blink");
  for (let round = 0; round < roundsGone; round += 1)
    play = turnEnded(turnEnded(turnEndedWithRoll(play, STAYS)));
  return play;
}

/** Dispel Magic at the caster, which the battle may refuse. */
function dispelTried(play: BattlePlay) {
  const asked = begun(
    play,
    spellAct({ session: play.session, spellId: "dispel_magic" }),
  );
  const hole = askedHole(asked, "ongoingSpellTargetChoice");
  const target = { kind: "combatant", combatantId: spellCasterId } as const;
  return tryAnswer(asked, {
    kind: hole.kind,
    holeId: hole.holeId,
    value: target,
    spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
  });
}

const createDriver = () =>
  defineDriver(driverSchema, () => {
    let play: BattlePlay = openingPlay(0);
    let refused = false;
    const plays = (next: BattlePlay) => {
      play = next;
      refused = false;
    };
    return {
      init: ({ roundsGone }) => plays(openingPlay(roundsGone)),
      initAtLastRoll: ({ roundsGone }) => plays(openingPlay(roundsGone)),
      doCast: () => plays(spellPlayed(play, "blink")),
      doEndTurnWithRoll: ({ face }) => plays(turnEndedWithRoll(play, face)),
      doVanish: ({ face }) => plays(turnEndedWithRoll(play, face)),
      doEndTurnWithoutRoll: () => plays(turnEnded(play)),
      doOtherEndsTurn: () => plays(turnEnded(play)),
      doFirstEndsTurn: () => plays(turnEnded(play)),
      doDispel: () => {
        const tried = dispelTried(play);
        refused = tried.tag === "refused";
        play = refused ? cancelled(tried.play) : tried.play;
      },
      doSeeInvisibility: () => plays(spellPlayed(play, "see_invisibility")),
      getState: () => projection(play, refused),
    };
  });

function projection({ session: { state } }: BattlePlay, refused: boolean) {
  const caster = requireCombatant(state, spellCasterId);
  return {
    turnOf: CREATURES.findIndex((id) => id === currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    refused,
    away: awayFromBattlefieldPlace(state, caster) === "etherealPlane",
    perceived: combatantCanSee(state, spellTargetId, spellCasterId),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    refused: booleanField(state, "qRefused"),
    away: booleanField(state, "qAway"),
    perceived: booleanField(state, "qPerceived"),
  };
}

const followsTheModel = stateCheck(normalizeQuintState, (quint, runtime) => {
  expect(runtime).toEqual(quint);
  return true;
});

it(
  "Blink's rolls, time away and end follow the model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-turn-end-ethereal-phase.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createDriver(),
      maxSteps: 20,
      stateCheck: followsTheModel,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

it(
  "the end of Blink's minute brings the caster back before its turn",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-turn-end-ethereal-phase.mbt.qnt",
      ),
      init: "initAtLastRoll",
      step: "stepEndOfMinute",
      driver: createDriver(),
      // The caster's turn, the next one's, the round's first, and the caster's.
      maxSteps: 4,
      needsAllSteps: true,
      stateCheck: followsTheModel,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
