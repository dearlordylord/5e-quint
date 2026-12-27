// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-sleet-storm-area-hazard
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE
//
// Plays Sleet Storm in production battles. The rules and their lines in the SRD
// stand in battle-runtime-sleet-storm-battle.qnt, with what is left out.
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  commandAct,
  onlyHole,
  openedPlay,
} from "./battle-play.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import {
  afterCast,
  begun,
  begunCommand,
  casterConcentrates,
  castLevelsOffered,
  CREATURE_IDS,
  creatureOf,
  quintSaveRoll,
  type Creature,
  type ZonePlay,
} from "./movable-zone-play.test-support.ts";
import {
  afterDodge,
  afterMovement,
  afterReport,
  afterSavingThrow,
  afterTurns,
  areaDurations,
  dodgeAct,
  movementOffer,
  obscuredAreas,
  offeredReports,
  quintCreature,
  quintLevels,
  quintObscurement,
  quintReport,
  quintReports,
  quintTrigger,
  savingThrowQuestion,
  TOO_LITTLE_MOVEMENT,
  unexpectedQuestion,
  type AreaTrigger,
  type MovementOffer,
  type SavingThrowQuestion,
} from "./standing-area-play.test-support.ts";
import {
  blurUnitId,
  sleetStormUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  sleetStormAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const MAX_STEPS = 24;
const TIMEOUT = { timeout: MBT_TEST_TIMEOUT_MS };
const SLOT_LEVELS = [2, 3, 4, 9] as const;
const BLUR_SLOT = { spellLevel: 2, count: 3 } as const;
const CREATURES = ["caster", "first", "second"] as const;
/** spells.md:5033: "a 40-foot-tall, 20-foot-radius Cylinder", "Heavily Obscured". */
const STORM_AREA = {
  obscurement: "heavilyObscured",
  kind: "pointOriginCylinder",
  radiusFeet: 20,
  heightFeet: 40,
} as const;

const driverSchema = {
  init: { calm: mbtPickSchemas.bool },
  doCast: { slotLevel: mbtPickSchemas.int },
  doCastBlur: {},
  doDodge: {},
  doReport: { report: mbtPickSchemas.unknown },
  doAnswerSavingThrow: { succeeded: mbtPickSchemas.bool },
  doMove: {
    areaFeet: mbtPickSchemas.int,
    openFeet: mbtPickSchemas.int,
    crawls: mbtPickSchemas.bool,
  },
  doStandUp: {},
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function createSleetStormDriver() {
  return defineDriver(driverSchema, () => {
    let play: ZonePlay | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: () => {
        play = openedBattle();
      },
      doCast: ({ slotLevel }) => {
        play = afterSleetStorm(current(), slotLevel);
      },
      doCastBlur: () => {
        play = afterBlur(current());
      },
      doDodge: () => {
        play = afterDodge(current());
      },
      doReport: ({ report }) => {
        play = afterReport(current(), quintReport(report));
      },
      doAnswerSavingThrow: ({ succeeded }) => {
        play = afterSavingThrow(current(), succeeded);
      },
      doMove: ({ areaFeet, openFeet, crawls }) => {
        play = afterStormMovement(current(), areaFeet, openFeet, crawls);
      },
      doStandUp: () => {
        play = begunCommand(current(), "standFromProne");
      },
      doEndConcentration: () => {
        play = begunCommand(current(), "endConcentration");
      },
      doEndTurn: () => {
        play = begunCommand(current(), "endTurn");
      },
      getState: () => projection(current()),
    };
  });
}

const openedBattle = (): ZonePlay => ({
  battle: openedPlay(
    spellBattle({
      preparedSpells: [spellRecord(sleetStormUnitId)],
      spellSlots: SLOT_LEVELS.map((spellLevel) => ({ spellLevel, count: 1 })),
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(blurUnitId)],
        spellSlots: [BLUR_SLOT],
      }),
      extraTargetIds: [CREATURE_IDS.second],
    }),
  ),
  refusal: null,
});

const afterSleetStorm = (play: ZonePlay, slotLevel: number) =>
  afterCast(play, sleetStormUnitId, slotLevel, sleetStormAreaFill);

const blurAct = ({ battle }: ZonePlay) =>
  maybeSpellAct({
    session: battle.session,
    spellId: blurUnitId,
    slotLevel: BLUR_SLOT.spellLevel,
  });

const afterBlur = (play: ZonePlay) => begun(play, blurAct(play), "Blur");

const isProne = ({ battle }: ZonePlay, creature: Creature): boolean =>
  combatantConditions(
    BATTLE_WITHOUT_AURAS,
    requireCombatant(battle.session.state, CREATURE_IDS[creature]),
  ).prone;

/** A Prone creature can only crawl (rules-glossary.md:1187). */
const afterStormMovement = (
  play: ZonePlay,
  areaFeet: number,
  openFeet: number,
  crawls: boolean,
) =>
  afterMovement(play, {
    areaFeet,
    openFeet,
    crawls,
  });

const acting = ({ battle }: ZonePlay): Creature =>
  creatureOf(currentActorId(battle.session.state));

type Projection = {
  readonly prone: readonly Creature[];
  readonly casterConcentrates: boolean;
  /** On Blur. */
  readonly firstConcentrates: boolean;
  /** The rounds that each storm still lasts. */
  readonly storms: readonly (number | string)[];
  readonly obscuredAreas: readonly unknown[];
  readonly question: SavingThrowQuestion | null;
  /** Whose turn it is, and what is offered. Null at a question. */
  readonly turn: {
    readonly acting: Creature;
    readonly castLevels: readonly number[];
    readonly blur: boolean;
    readonly dodge: boolean;
    readonly standUp: boolean;
    readonly reports: readonly string[];
    readonly movement: MovementOffer;
  } | null;
  readonly refusal: ZonePlay["refusal"];
};

function projection(play: ZonePlay): Projection {
  const question = askedQuestion(play);
  return {
    prone: CREATURES.filter((creature) => isProne(play, creature)),
    casterConcentrates: casterConcentrates(play),
    firstConcentrates:
      requireCombatant(play.battle.session.state, CREATURE_IDS.first)
        .concentration !== null,
    storms: areaDurations(play, "persistentAreaSaveComposite"),
    obscuredAreas: obscuredAreas(play),
    question,
    turn:
      question === null
        ? {
            acting: acting(play),
            castLevels: castLevelsOffered(play, sleetStormUnitId, SLOT_LEVELS),
            blur: blurAct(play) !== undefined,
            dodge: dodgeAct(play) !== undefined,
            standUp: commandAct(play.battle, "standFromProne") !== undefined,
            reports: offeredReports(play),
            movement: movementOffer(play),
          }
        : null,
    refusal: play.refusal,
  };
}

function askedQuestion({ battle }: ZonePlay): SavingThrowQuestion | null {
  if (battle.pending === null) return null;
  const hole = onlyHole(battle);
  if (hole.kind !== "savingThrowOutcome") throw unexpectedQuestion(hole);
  return savingThrowQuestion(hole);
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const obscurement = quintObscurement(state);
  const battle = quintRecordField(state, "qBattle");
  const storm = quintField(battle, "storm");
  const falls = quintVariantTag(storm) !== "NoSleetStorm";
  const question = quintQuestion(quintField(battle, "question"));
  const leftFeet = numberFromQuintInt(state["qMovementLeft"], "qMovementLeft");
  const prone = quintSet(battle["prone"], "prone").map(quintCreature);
  return {
    prone: CREATURES.filter((creature) => prone.includes(creature)),
    casterConcentrates: falls,
    firstConcentrates: booleanField(battle, "firstConcentrates"),
    storms: falls
      ? [
          numberFromQuintInt(
            quintStateRecord(quintVariantValue(storm, "SleetStormFalls"))[
              "durationTicks"
            ],
            "durationTicks",
          ),
        ]
      : [],
    obscuredAreas:
      obscurement === "unobscured" ? [] : [{ ...STORM_AREA, obscurement }],
    question,
    turn:
      question === null
        ? {
            acting: quintCreature(quintRecordField(battle, "turn")["acting"]),
            castLevels: quintLevels(state["qCastLevels"]),
            blur: booleanField(state, "qCanCastBlur"),
            dodge: booleanField(state, "qCanDodge"),
            standUp: booleanField(state, "qCanStandUp"),
            reports: quintReports(state["qSavesDue"]),
            movement: { leftFeet, asksForAreaTerrain: leftFeet > 0 && falls },
          }
        : null,
    refusal: booleanField(state, "qRefusedMove") ? TOO_LITTLE_MOVEMENT : null,
  };
}

function quintQuestion(raw: unknown): SavingThrowQuestion | null {
  const tag = quintVariantTag(raw, "question");
  if (tag === "NoSleetStormQuestion") return null;
  const asked = quintStateRecord(
    quintVariantValue(raw, "SleetStormSaveQuestion"),
  );
  return {
    kind: "savingThrow",
    creature: quintCreature(asked["creature"]),
    trigger: quintTrigger(asked["trigger"]),
    ability: quintVariantMappedValue(
      asked["ability"],
      "ability",
      { SleetStormDexteritySave: "dex" },
      "saving throw ability",
    ),
    dc: numberFromQuintInt(asked["dc"], "dc"),
    roll: quintSaveRoll(asked["roll"]),
  };
}

const saved = (
  play: ZonePlay,
  creature: Creature,
  trigger: AreaTrigger,
  succeeded: boolean,
) => afterSavingThrow(afterReport(play, { creature, trigger }), succeeded);

/** The storm on the caster's second turn, over a creature with Blur. */
const stormOverBlur = () =>
  afterSleetStorm(afterTurns(afterBlur(afterTurns(openedBattle(), 1)), 2), 3);

describe("Sleet Storm area hazard MBT parity", TIMEOUT, () => {
  // spells.md:5035: "or have the Prone condition and lose Concentration".
  it.each([
    [
      "the caster",
      () =>
        saved(afterSleetStorm(openedBattle(), 3), "caster", "enters", false),
      { prone: ["caster"], casterConcentrates: false, storms: [] },
    ],
    [
      "a creature that concentrates on Blur",
      () => saved(stormOverBlur(), "first", "enters", false),
      { prone: ["first"], casterConcentrates: true, firstConcentrates: false },
    ],
    [
      "a creature next to them",
      () => saved(stormOverBlur(), "second", "enters", false),
      { prone: ["second"], casterConcentrates: true, firstConcentrates: true },
    ],
  ])("takes the footing and the Concentration of %s", (_, failed, expected) => {
    expect(projection(failed())).toMatchObject(expected);
  });

  it.each(["caster", "first"] as const)(
    "leaves the Concentration of %s alone when the save succeeds",
    (creature) => {
      expect(
        projection(saved(stormOverBlur(), creature, "enters", true)),
      ).toMatchObject({
        prone: [],
        casterConcentrates: true,
        firstConcentrates: true,
        storms: [10],
      });
    },
  );

  // rules-glossary.md:453 and 455.
  it("ends with its caster's Concentration, or when another begins", () => {
    const later = afterTurns(afterSleetStorm(openedBattle(), 3), 3);
    expect(projection(later).storms).toEqual([9]);
    expect(projection(begunCommand(later, "endConcentration"))).toMatchObject({
      casterConcentrates: false,
      storms: [],
      obscuredAreas: [],
    });
    expect(projection(afterSleetStorm(later, 4))).toMatchObject({
      casterConcentrates: true,
      storms: [10],
      obscuredAreas: [STORM_AREA],
    });
  });

  // spells.md:5035: the caster starts no turn in a storm that it has just cast.
  it("asks for a save at the start of a turn from the next turn on", () => {
    const cast = afterSleetStorm(openedBattle(), 3);
    expect(projection(cast).turn?.reports).toEqual([
      "caster: enters",
      "first: enters",
      "second: enters",
    ]);
    expect(projection(afterTurns(cast, 3)).turn?.reports).toEqual([
      "caster: enters",
      "caster: startsTurn",
      "first: enters",
      "second: enters",
    ]);
  });

  // rules-glossary.md:754: "until the start of your next turn".
  it("lets a creature that dodges save with Advantage until its turn", () => {
    const dodged = afterDodge(
      afterTurns(afterSleetStorm(openedBattle(), 3), 1),
    );
    const rollMode = (turns: number) =>
      projection(
        afterReport(afterTurns(dodged, turns), {
          creature: "first",
          trigger: "enters",
        }),
      ).question?.roll.rollMode;
    expect([rollMode(0), rollMode(2), rollMode(3)]).toEqual([
      "advantage",
      "advantage",
      "normal",
    ]);
  });

  // rules-glossary.md:725, 509 and 1187: a foot of crawling in the storm costs
  // 3, and one outside it 2. To stand up costs 15 of a Speed of 30.
  it("makes a Prone creature crawl or stand up", () => {
    const fallen = saved(
      afterTurns(afterSleetStorm(openedBattle(), 3), 1),
      "first",
      "startsTurn",
      false,
    );
    expect(projection(afterStormMovement(fallen, 5, 5, true))).toMatchObject({
      prone: ["first"],
      refusal: null,
      turn: { standUp: false, movement: { leftFeet: 5 } },
    });
    expect(projection(afterStormMovement(fallen, 10, 5, true))).toMatchObject({
      refusal: TOO_LITTLE_MOVEMENT,
      turn: { standUp: true, movement: { leftFeet: 30 } },
    });
    const standing = begunCommand(fallen, "standFromProne");
    expect(projection(standing)).toMatchObject({
      prone: [],
      turn: { standUp: false, movement: { leftFeet: 15 } },
    });
    expect(projection(afterStormMovement(standing, 5, 5, false))).toMatchObject(
      {
        refusal: null,
        turn: { movement: { leftFeet: 0 } },
      },
    );
  });

  // spells.md:5031 and playing-the-game.md:877. Too long for a random trace.
  it("ends after ten rounds", () => {
    const lastRound = afterTurns(afterSleetStorm(openedBattle(), 3), 27);
    expect(projection(lastRound)).toMatchObject({
      storms: [1],
      casterConcentrates: true,
    });
    expect(projection(afterTurns(lastRound, 3))).toMatchObject({
      storms: [],
      obscuredAreas: [],
      casterConcentrates: false,
      turn: { acting: "caster", reports: [] },
    });
  });

  it("matches production battles against bounded random MBT traces", async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-sleet-storm-area-hazard.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createSleetStormDriver(),
      maxSteps: MAX_STEPS,
      stateCheck: stateCheck(quintProjection, (spec, runtime) => {
        expect(runtime).toEqual(spec);
        return true;
      }),
    });
  });
});
