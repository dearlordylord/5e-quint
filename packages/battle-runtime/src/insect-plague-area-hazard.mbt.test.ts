// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-insect-plague-area-hazard
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE
//
// Plays Insect Plague in production battles. The rules and their lines in the
// SRD stand in battle-runtime-insect-plague-area-hazard.qnt, with what is left
// out.
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import { onlyHole, openedPlay } from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  afterCast,
  afterConcentrationSave,
  answered,
  begunCommand,
  casterConcentrates,
  castLevelsOffered,
  CREATURE_IDS,
  creatureOf,
  creatureHitPoints,
  quintHitPoints,
  quintSaveRoll,
  type Creature,
  type HitPoints,
  type QuintRecord,
  type ZonePlay,
} from "./movable-zone-play.test-support.ts";
import {
  afterMovement,
  afterReport,
  afterSavingThrow,
  afterTurns,
  areaDurations,
  areaSave,
  movementOffer,
  obscuredAreas,
  offeredReports,
  quintCreature,
  quintLevels,
  quintReport,
  quintReports,
  quintTrigger,
  savingThrowQuestion,
  TOO_LITTLE_MOVEMENT,
  unexpectedQuestion,
  type AreaReport,
  type MovementOffer,
  type SavingThrowQuestion,
} from "./standing-area-play.test-support.ts";
import { insectPlagueUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { insectPlagueAreaFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const MAX_STEPS = 24;
const TIMEOUT = { timeout: MBT_TEST_TIMEOUT_MS };
const HIT_POINT_MAXIMUM = 100;
const SLOT_LEVELS = [4, 5, 6, 9] as const;
/** spells.md:3377: "a 20-foot-radius Sphere", "Lightly Obscured". */
const SWARM_AREA = {
  obscurement: "lightlyObscured",
  kind: "pointOriginSphere",
  radiusFeet: 20,
} as const;

const driverSchema = {
  init: {
    casterHitPoints: mbtPickSchemas.int,
    firstHitPoints: mbtPickSchemas.int,
    secondHitPoints: mbtPickSchemas.int,
    calm: mbtPickSchemas.bool,
  },
  doCast: { slotLevel: mbtPickSchemas.int },
  doReport: { report: mbtPickSchemas.unknown },
  doAnswerSavingThrow: { succeeded: mbtPickSchemas.bool },
  doAnswerDamage: {
    firstDie: mbtPickSchemas.int,
    otherDice: mbtPickSchemas.int,
  },
  doAnswerConcentration: { succeeded: mbtPickSchemas.bool },
  doMove: { areaFeet: mbtPickSchemas.int, openFeet: mbtPickSchemas.int },
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function createInsectPlagueDriver() {
  return defineDriver(driverSchema, () => {
    let play: ZonePlay | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: ({ casterHitPoints, firstHitPoints, secondHitPoints }) => {
        play = openedBattle({
          caster: casterHitPoints,
          first: firstHitPoints,
          second: secondHitPoints,
        });
      },
      doCast: ({ slotLevel }) => {
        play = afterInsectPlague(current(), slotLevel);
      },
      doReport: ({ report }) => {
        play = afterReport(current(), quintReport(report));
      },
      doAnswerSavingThrow: ({ succeeded }) => {
        play = afterSavingThrow(current(), succeeded);
      },
      doAnswerDamage: ({ firstDie, otherDice }) => {
        play = afterDamageRoll(current(), firstDie, otherDice);
      },
      doAnswerConcentration: ({ succeeded }) => {
        play = afterConcentrationSave(current(), succeeded);
      },
      doMove: ({ areaFeet, openFeet }) => {
        play = afterMovement(current(), { areaFeet, openFeet, crawls: false });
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

const openedBattle = (hitPoints: HitPoints): ZonePlay => ({
  battle: openedPlay(
    spellBattle({
      preparedSpells: [spellRecord(insectPlagueUnitId)],
      spellSlots: SLOT_LEVELS.map((spellLevel) => ({ spellLevel, count: 1 })),
      casterHp: hitPoints.caster,
      casterMaxHp: HIT_POINT_MAXIMUM,
      targetHp: hitPoints.first,
      targetMaxHp: HIT_POINT_MAXIMUM,
      extraTargetIds: [CREATURE_IDS.second],
      extraTargetHp: hitPoints.second,
      extraTargetMaxHp: HIT_POINT_MAXIMUM,
    }),
  ),
  refusal: null,
});

const afterInsectPlague = (play: ZonePlay, slotLevel: number) =>
  afterCast(play, insectPlagueUnitId, slotLevel, insectPlagueAreaFill);

/** Rolls as many dice as the battle asks for. */
function afterDamageRoll(
  play: ZonePlay,
  firstDie: number,
  otherDice: number,
): ZonePlay {
  const { hole, damage } = damageQuestion(play);
  const others = Array.from({ length: damage.expr.dice - 1 }, () => otherDice);
  return answered(
    play,
    damageRollFillWithGroups(hole, [[firstDie, ...others]]),
  );
}

function damageQuestion({ battle }: ZonePlay) {
  const hole = onlyHole(battle);
  if (
    hole.kind !== "rolledDice" ||
    !("persistentAreaSaveDamage" in hole) ||
    hole.persistentAreaSaveDamage.topology !== "stationary"
  )
    throw unexpectedQuestion(hole);
  return { hole, damage: hole.persistentAreaSaveDamage.damage };
}

type Question =
  | SavingThrowQuestion
  | (AreaReport & {
      readonly kind: "damage";
      readonly dice: number;
      readonly dieSize: number;
      readonly damageType: string;
    })
  | {
      readonly kind: "concentration";
      readonly dc: number;
      readonly rollMode: string;
      readonly bonuses: readonly unknown[];
    };

type Projection = {
  readonly hitPoints: HitPoints;
  readonly casterConcentrating: boolean;
  /** The rounds that each swarm still lasts. */
  readonly swarms: readonly (number | string)[];
  readonly obscuredAreas: readonly unknown[];
  readonly question: Question | null;
  /** Whose turn it is, and what is offered. Null at a question. */
  readonly turn: {
    readonly acting: Creature;
    readonly castLevels: readonly number[];
    readonly reports: readonly string[];
    readonly movement: MovementOffer;
  } | null;
  readonly refusal: ZonePlay["refusal"];
};

function projection(play: ZonePlay): Projection {
  const { state } = play.battle.session;
  const question = askedQuestion(play);
  return {
    hitPoints: {
      caster: creatureHitPoints(play, "caster").hitPoints,
      first: creatureHitPoints(play, "first").hitPoints,
      second: creatureHitPoints(play, "second").hitPoints,
    },
    casterConcentrating: casterConcentrates(play),
    swarms: areaDurations(play, "persistentAreaSaveDamage"),
    obscuredAreas: obscuredAreas(play),
    question,
    turn:
      question === null
        ? {
            acting: creatureOf(currentActorId(state)),
            castLevels: castLevelsOffered(
              play,
              insectPlagueUnitId,
              SLOT_LEVELS,
            ),
            reports: offeredReports(play),
            movement: movementOffer(play),
          }
        : null,
    refusal: play.refusal,
  };
}

function askedQuestion(play: ZonePlay): Question | null {
  if (play.battle.pending === null) return null;
  const hole = onlyHole(play.battle);
  if (hole.kind === "savingThrowOutcome") return savingThrowQuestion(hole);
  if (hole.kind === "concentrationSavingThrow")
    return {
      kind: "concentration",
      dc: Number(hole.dc),
      rollMode: hole.rollMode ?? "normal",
      bonuses: hole.targetBonuses,
    };
  const { damage } = damageQuestion(play);
  return {
    kind: "damage",
    ...areaSave(hole),
    dice: damage.expr.dice,
    dieSize: damage.expr.dieSize,
    damageType: damage.damageType,
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const battle = quintRecordField(state, "qBattle");
  const swarm = quintSwarm(battle);
  const question = quintQuestion(quintField(battle, "question"));
  const leftFeet = numberFromQuintInt(state["qMovementLeft"], "qMovementLeft");
  return {
    hitPoints: {
      caster: quintHitPoints(battle, "caster").hitPoints,
      first: quintHitPoints(battle, "first").hitPoints,
      second: quintHitPoints(battle, "second").hitPoints,
    },
    casterConcentrating: swarm !== null,
    swarms:
      swarm === null
        ? []
        : [numberFromQuintInt(swarm["durationTicks"], "durationTicks")],
    obscuredAreas: swarm === null ? [] : [SWARM_AREA],
    question,
    turn:
      question === null
        ? {
            acting: quintCreature(quintRecordField(battle, "turn")["acting"]),
            castLevels: quintLevels(state["qCastLevels"]),
            reports: quintReports(state["qSavesDue"]),
            movement: {
              leftFeet,
              asksForAreaTerrain: leftFeet > 0 && swarm !== null,
            },
          }
        : null,
    refusal: booleanField(state, "qRefusedMove") ? TOO_LITTLE_MOVEMENT : null,
  };
}

function quintSwarm(battle: QuintRecord): QuintRecord | null {
  const swarm = quintField(battle, "swarm");
  return quintVariantTag(swarm) === "NoInsectPlague"
    ? null
    : quintStateRecord(quintVariantValue(swarm, "InsectPlagueSwarms"));
}

function quintQuestion(raw: unknown): Question | null {
  const tag = quintVariantTag(raw, "question");
  if (tag === "NoInsectPlagueQuestion") return null;
  const asked = quintStateRecord(quintVariantValue(raw, tag));
  const int = (field: string) => numberFromQuintInt(asked[field], field);
  // Nobody here has anything that changes the caster's Concentration save.
  if (tag === "InsectPlagueConcentrationQuestion")
    return {
      kind: "concentration",
      dc: int("dc"),
      rollMode: "normal",
      bonuses: [],
    };
  const save = {
    creature: quintCreature(asked["creature"]),
    trigger: quintTrigger(asked["trigger"]),
  };
  if (tag === "InsectPlagueSaveQuestion")
    return {
      kind: "savingThrow",
      ...save,
      ability: quintVariantMappedValue(
        asked["ability"],
        "ability",
        { InsectPlagueConstitutionSave: "con" },
        "saving throw ability",
      ),
      dc: int("dc"),
      roll: quintSaveRoll(asked["roll"]),
    };
  if (tag === "InsectPlagueDamageQuestion")
    return {
      kind: "damage",
      ...save,
      dice: int("dice"),
      dieSize: int("dieSize"),
      damageType: quintVariantMappedValue(
        asked["damageType"],
        "damageType",
        { InsectPlaguePiercingDamage: "piercing" },
        "damage type",
      ),
    };
  throw new Error(`Unexpected question ${tag}.`);
}

const swarmOver = (hitPoints: Partial<HitPoints> = {}, slotLevel = 5) =>
  afterInsectPlague(
    openedBattle({ caster: 100, first: 40, second: 40, ...hitPoints }),
    slotLevel,
  );

const damageOf = (
  play: ZonePlay,
  report: AreaReport,
  succeeded: boolean,
  [firstDie, otherDice]: readonly [number, number],
) =>
  afterDamageRoll(
    afterSavingThrow(afterReport(play, report), succeeded),
    firstDie,
    otherDice,
  );

const afterRounds = (play: ZonePlay, rounds: number) =>
  afterTurns(play, rounds * 3);

describe("Insect Plague area-hazard MBT parity", TIMEOUT, () => {
  // spells.md:3379 and playing-the-game.md:1174: 5 and three 2s are 11, and
  // half of that is 5.
  it.each([
    [false, 29],
    [true, 35],
  ])(
    "deals 11 to a creature whose save succeeds: %s, and rounds half down",
    (succeeded, left) => {
      const struck = damageOf(
        swarmOver(),
        { creature: "first", trigger: "appears" },
        succeeded,
        [5, 2],
      );
      expect(projection(struck)).toMatchObject({
        hitPoints: { first: left, second: 40 },
        turn: {
          reports: [
            "caster: appears",
            "caster: endsTurn",
            "caster: enters",
            "second: appears",
            "second: enters",
          ],
        },
      });
    },
  );

  // rules-glossary.md:457: half of 23 is 11, and 30 is the highest DC.
  it.each([
    [5, [8, 5], 23, 11],
    [9, [5, 8], 61, 30],
    [9, [10, 10], 80, 30],
  ] as const)(
    "asks the caster of a level %i swarm that rolls %j for its Concentration",
    (slotLevel, roll, damage, dc) => {
      const asked = damageOf(
        swarmOver({}, slotLevel),
        { creature: "caster", trigger: "endsTurn" },
        false,
        roll,
      );
      expect(projection(asked).question).toEqual({
        kind: "concentration",
        dc,
        rollMode: "normal",
        bonuses: [],
      });
      expect(projection(afterConcentrationSave(asked, true))).toMatchObject({
        hitPoints: { caster: 100 - damage },
        swarms: [100],
        casterConcentrating: true,
      });
      expect(projection(afterConcentrationSave(asked, false))).toMatchObject({
        hitPoints: { caster: 100 - damage },
        swarms: [],
        obscuredAreas: [],
        casterConcentrating: false,
      });
    },
  );

  // rules-glossary.md:459: at 0 Hit Points the caster is Incapacitated.
  it("ends when its damage drops the caster to 0 Hit Points", () => {
    const asked = damageOf(
      swarmOver({ caster: 10 }),
      { creature: "caster", trigger: "appears" },
      false,
      [5, 2],
    );
    expect(projection(afterConcentrationSave(asked, true))).toMatchObject({
      hitPoints: { caster: 0 },
      swarms: [],
      obscuredAreas: [],
      casterConcentrating: false,
      turn: { acting: "caster", castLevels: [], reports: [] },
    });
  });

  // rules-glossary.md:455. The new swarm appears, so everybody can save again.
  it("ends when its caster casts another, which has a save of its own", () => {
    const recast = afterInsectPlague(
      afterRounds(
        damageOf(
          swarmOver(),
          { creature: "first", trigger: "appears" },
          true,
          [5, 2],
        ),
        1,
      ),
      6,
    );
    expect(projection(recast)).toMatchObject({
      swarms: [100],
      obscuredAreas: [SWARM_AREA],
    });
    const asked = afterSavingThrow(
      afterReport(recast, { creature: "first", trigger: "appears" }),
      false,
    );
    expect(projection(asked).question).toMatchObject({ dice: 5 });
  });

  // rules-glossary.md:725: 15 feet in the swarm cost 30.
  it("lets nobody go farther than Difficult Terrain allows", () => {
    const move = (areaFeet: number, openFeet: number) =>
      projection(
        afterMovement(swarmOver(), { areaFeet, openFeet, crawls: false }),
      );
    expect(move(15, 5)).toMatchObject({
      refusal: TOO_LITTLE_MOVEMENT,
      turn: { movement: { leftFeet: 30 } },
    });
    expect(move(15, 0)).toMatchObject({
      refusal: null,
      turn: { movement: { leftFeet: 0 } },
    });
  });

  // spells.md:3375 and playing-the-game.md:877. Too long for a random trace.
  it("ends after a hundred rounds", () => {
    const lastRound = afterRounds(swarmOver(), 99);
    expect(projection(lastRound)).toMatchObject({
      swarms: [1],
      casterConcentrating: true,
    });
    expect(projection(afterRounds(lastRound, 1))).toMatchObject({
      swarms: [],
      obscuredAreas: [],
      casterConcentrating: false,
      turn: { acting: "caster", reports: [] },
    });
  });

  it("matches production battles against bounded random MBT traces", async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-insect-plague-area-hazard.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createInsectPlagueDriver(),
      maxSteps: MAX_STEPS,
      stateCheck: stateCheck(quintProjection, (spec, runtime) => {
        expect(runtime).toEqual(spec);
        return true;
      }),
    });
  });
});
