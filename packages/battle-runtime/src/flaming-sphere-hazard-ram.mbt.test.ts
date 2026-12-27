// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-flaming-sphere-hazard-ram
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
//
// Plays Flaming Sphere in production battles. The rules and their lines in the
// SRD stand in battle-runtime-flaming-sphere-hazard-ram.qnt, with what is left
// out.
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import { openedPlay } from "./battle-play.test-support.ts";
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
import {
  afterCast,
  afterConcentrationSave,
  afterDamageRoll,
  afterMoveDistance,
  afterSavingThrow,
  askedQuestion,
  begun,
  begunCommand,
  casterConcentrates,
  castLevelsOffered,
  commandActs,
  CREATURE_IDS,
  creatureHitPoints,
  creatureOf,
  quintHitPoints,
  quintSaveRoll,
  zoneDurations,
  type Creature,
  type CreatureHitPoints,
  type HitPoints,
  type QuintRecord,
  type ZonePlay,
  type ZoneQuestion,
} from "./movable-zone-play.test-support.ts";
import { flamingSphereUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { flamingSphereAreaFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const MAX_STEPS = 30;
const TIMEOUT = { timeout: MBT_TEST_TIMEOUT_MS };
const HIT_POINT_MAXIMUM = 100;
const SLOT_LEVELS = [2, 3, 4, 9] as const;

const CREATURE_BY_QUINT_TAG = {
  FlamingSphereCaster: "caster",
  FlamingSphereFirstCreature: "first",
  FlamingSphereSecondCreature: "second",
} as const satisfies Readonly<Record<string, Creature>>;
const TRIGGER_BY_QUINT_TAG = {
  FlamingSphereEndsTurnNear: "endsTurnWithinFiveFeetOfSphere",
  FlamingSphereRolledInto: "rammedBySphere",
} as const;
const TOO_FAR = {
  free: {
    reason: "invalidFill",
    message:
      "Movable zone reposition movement distance exceeds the spell's maximum.",
  },
  into: {
    reason: "invalidFill",
    message: "Movable zone ram movement distance exceeds the spell's maximum.",
  },
} as const;

const driverSchema = {
  init: {
    casterHitPoints: mbtPickSchemas.int,
    firstHitPoints: mbtPickSchemas.int,
    secondHitPoints: mbtPickSchemas.int,
    calm: mbtPickSchemas.bool,
  },
  doCast: { slotLevel: mbtPickSchemas.int },
  doBeginRoll: {},
  doBeginRollInto: { creature: mbtPickSchemas.unknown },
  doAnswerMove: { moveFeet: mbtPickSchemas.int },
  doEndTurnNear: {},
  doAnswerSavingThrow: { succeeded: mbtPickSchemas.bool },
  doAnswerDamage: {
    firstDie: mbtPickSchemas.int,
    otherDice: mbtPickSchemas.int,
  },
  doAnswerConcentration: { succeeded: mbtPickSchemas.bool },
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function createFlamingSphereDriver() {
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
        play = afterFlamingSphere(current(), slotLevel);
      },
      doBeginRoll: () => {
        play = begunCommand(current(), "movableZoneReposition");
      },
      doBeginRollInto: ({ creature }) => {
        play = begunRollInto(current(), quintCreature(creature));
      },
      doAnswerMove: ({ moveFeet }) => {
        play = afterMoveDistance(current(), moveFeet);
      },
      doEndTurnNear: () => {
        play = begunCommand(current(), "movableZoneSave");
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
      preparedSpells: [spellRecord(flamingSphereUnitId)],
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

const afterFlamingSphere = (play: ZonePlay, slotLevel: number) =>
  afterCast(play, flamingSphereUnitId, slotLevel, flamingSphereAreaFill);

const begunRollInto = (play: ZonePlay, creature: Creature) =>
  begun(
    play,
    commandActs(play, "movableZoneRam").find(
      ({ subject }) => creatureOf(subject.targetId) === creature,
    )?.act,
    `roll into ${creature}`,
  );

/** What the battle offers between two questions. */
type Offers = {
  readonly castLevels: readonly number[];
  readonly roll: boolean;
  readonly rollInto: readonly Creature[];
  /** Whose turn can be reported to end near the sphere. */
  readonly endsTurnNear: readonly Creature[];
};

type Projection = {
  readonly creatures: Readonly<Record<Creature, CreatureHitPoints>>;
  readonly casterConcentrating: boolean;
  /** The rounds that each sphere still lasts. */
  readonly spheres: readonly number[];
  readonly question: ZoneQuestion | null;
  /** Whose turn it is, and what is offered. Null at a question. */
  readonly turn: { readonly acting: Creature; readonly offers: Offers } | null;
  readonly refusal: ZonePlay["refusal"];
};

function projection(play: ZonePlay): Projection {
  const question = askedQuestion(play);
  return {
    creatures: {
      caster: creatureHitPoints(play, "caster"),
      first: creatureHitPoints(play, "first"),
      second: creatureHitPoints(play, "second"),
    },
    casterConcentrating: casterConcentrates(play),
    spheres: zoneDurations(play),
    question,
    turn:
      question === null
        ? {
            acting: creatureOf(currentActorId(play.battle.session.state)),
            offers: offers(play),
          }
        : null,
    refusal: play.refusal,
  };
}

const offers = (play: ZonePlay): Offers => ({
  castLevels: castLevelsOffered(play, flamingSphereUnitId, SLOT_LEVELS),
  roll: commandActs(play, "movableZoneReposition").length > 0,
  rollInto: commandActs(play, "movableZoneRam")
    .map(({ subject }) => creatureOf(subject.targetId))
    .sort(),
  endsTurnNear: commandActs(play, "movableZoneSave").map(({ subject }) => {
    expect(subject.trigger).toBe(
      TRIGGER_BY_QUINT_TAG.FlamingSphereEndsTurnNear,
    );
    return creatureOf(subject.actorId);
  }),
});

const quintCreature = (raw: unknown): Creature =>
  quintVariantMappedValue(raw, "creature", CREATURE_BY_QUINT_TAG, "creature");

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const battle = quintRecordField(state, "qBattle");
  const sphere = quintSphere(battle);
  const rawQuestion = quintField(battle, "question");
  const question = quintQuestion(rawQuestion);
  const acting = quintCreature(battle["acting"]);
  const canMove = booleanField(state, "qCanMove");
  return {
    creatures: {
      caster: quintHitPoints(battle, "caster"),
      first: quintHitPoints(battle, "first"),
      second: quintHitPoints(battle, "second"),
    },
    casterConcentrating: sphere !== null,
    spheres:
      sphere === null
        ? []
        : [numberFromQuintInt(sphere["durationTicks"], "durationTicks")],
    question,
    turn:
      question === null
        ? {
            acting,
            offers: {
              castLevels: quintSet(state["qCastLevels"], "qCastLevels")
                .map((level) => numberFromQuintInt(level, "qCastLevels"))
                .sort((left, right) => left - right),
              roll: canMove,
              rollInto: canMove ? ["caster", "first", "second"] : [],
              endsTurnNear: booleanField(state, "qEndsTurnNear")
                ? [acting]
                : [],
            },
          }
        : null,
    refusal: booleanField(state, "qRefusedTooFar")
      ? quintRefusal(rawQuestion)
      : null,
  };
}

/** The refused distance is still asked for. */
function quintRefusal(question: unknown): ZonePlay["refusal"] {
  const { movement } = quintStateRecord(
    quintVariantValue(question, "FlamingSphereMovementQuestion"),
  );
  return quintVariantTag(movement) === "FlamingSphereRollsFree"
    ? TOO_FAR.free
    : TOO_FAR.into;
}

function quintSphere(battle: QuintRecord): QuintRecord | null {
  const sphere = quintField(battle, "sphere");
  return quintVariantTag(sphere) === "NoFlamingSphere"
    ? null
    : quintStateRecord(quintVariantValue(sphere, "FlamingSphereBurns"));
}

function quintQuestion(raw: unknown): ZoneQuestion | null {
  const tag = quintVariantTag(raw, "question");
  if (tag === "NoFlamingSphereQuestion") return null;
  const asked = quintStateRecord(quintVariantValue(raw, tag));
  const int = (field: string) => numberFromQuintInt(asked[field], field);
  if (tag === "FlamingSphereMovementQuestion")
    return { kind: "movement", maxMoveFeet: int("maxMoveFeet") };
  if (tag === "FlamingSphereConcentrationQuestion")
    return { kind: "concentration", dc: int("dc") };
  const save = {
    creature: quintCreature(asked["creature"]),
    trigger: quintVariantMappedValue(
      asked["trigger"],
      "trigger",
      TRIGGER_BY_QUINT_TAG,
      "trigger",
    ),
  };
  if (tag === "FlamingSphereSaveQuestion")
    return {
      kind: "savingThrow",
      ...save,
      ability: quintVariantMappedValue(
        asked["ability"],
        "ability",
        { FlamingSphereDexteritySave: "dex" },
        "saving throw ability",
      ),
      dc: int("dc"),
      roll: quintSaveRoll(asked["roll"]),
    };
  if (tag === "FlamingSphereDamageQuestion")
    return {
      kind: "damage",
      ...save,
      dice: int("dice"),
      dieSize: int("dieSize"),
      damageType: quintVariantMappedValue(
        asked["damageType"],
        "damageType",
        { FlamingSphereFireDamage: "fire" },
        "damage type",
      ),
    };
  throw new Error(`Unexpected question ${tag}.`);
}

/** A level 2 sphere on the turn of its casting, whose caster has 40. */
const burningSphere = () =>
  afterFlamingSphere(openedBattle({ caster: 40, first: 40, second: 40 }), 2);

const rolledInto = (creature: Creature) =>
  afterMoveDistance(begunRollInto(burningSphere(), creature), 30);

describe("Flaming Sphere hazard/ram MBT parity", TIMEOUT, () => {
  // spells.md:2526 and playing-the-game.md:1174: half of 9 is 4.
  it.each([
    [false, 31],
    [true, 36],
  ])(
    "deals 9 to a creature whose save succeeds: %s, and rounds half down",
    (succeeded, left) => {
      const nearSphere = begunCommand(
        begunCommand(burningSphere(), "endTurn"),
        "movableZoneSave",
      );
      for (const save of [nearSphere, rolledInto("first")])
        expect(
          creatureHitPoints(
            afterDamageRoll(afterSavingThrow(save, succeeded), 4, 5),
            "first",
          ),
        ).toEqual({ hitPoints: left, temporaryHitPoints: 0 });
    },
  );

  // rules-glossary.md:457: half of 23 is 11.
  it("asks for Concentration with half of odd damage, rounded down", () => {
    const save = afterMoveDistance(
      begunRollInto(
        afterFlamingSphere(
          openedBattle({ caster: 40, first: 40, second: 40 }),
          4,
        ),
        "caster",
      ),
      30,
    );
    const asked = afterDamageRoll(afterSavingThrow(save, false), 5, 6);
    expect(projection(asked).question).toEqual({
      kind: "concentration",
      dc: 11,
    });
  });

  // spells.md:2526-2528 has no limit of one save a turn, unlike Moonbeam.
  it("burns its caster twice in one turn", () => {
    const burned = (save: ZonePlay) =>
      afterConcentrationSave(
        afterDamageRoll(afterSavingThrow(save, false), 1, 1),
        true,
      );
    const twice = burned(
      begunCommand(burned(rolledInto("caster")), "movableZoneSave"),
    );
    expect(projection(twice)).toMatchObject({
      creatures: { caster: { hitPoints: 36 } },
      casterConcentrating: true,
      turn: { acting: "first" },
    });
  });

  // rules-glossary.md:453 and 457: the sphere goes out with the Concentration.
  it.each([
    [
      "the damage breaks its caster's Concentration",
      31,
      () =>
        afterConcentrationSave(
          afterDamageRoll(afterSavingThrow(rolledInto("caster"), false), 4, 5),
          false,
        ),
    ],
    [
      "its caster ends Concentration",
      40,
      () => begunCommand(burningSphere(), "endConcentration"),
    ],
  ])("goes out when %s", (_, casterHitPoints, wentOut) => {
    expect(projection(wentOut())).toMatchObject({
      creatures: { caster: { hitPoints: casterHitPoints } },
      casterConcentrating: false,
      spheres: [],
      turn: {
        acting: "caster",
        offers: { roll: false, rollInto: [], endsTurnNear: [] },
      },
    });
  });

  // spells.md:2524 and playing-the-game.md:877. Too long for a random trace.
  it("ends after ten rounds", () => {
    const round = (play: ZonePlay) =>
      begunCommand(
        begunCommand(begunCommand(play, "endTurn"), "endTurn"),
        "endTurn",
      );
    let play = burningSphere();
    for (let rounds = 1; rounds < 10; rounds += 1) play = round(play);
    expect(projection(play)).toMatchObject({
      spheres: [1],
      casterConcentrating: true,
    });
    expect(projection(round(play))).toMatchObject({
      spheres: [],
      casterConcentrating: false,
      turn: { acting: "caster", offers: { roll: false, rollInto: [] } },
    });
  });

  it("matches production battles against bounded random MBT traces", async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-flaming-sphere-hazard-ram.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createFlamingSphereDriver(),
      maxSteps: MAX_STEPS,
      stateCheck: stateCheck(quintProjection, (spec, runtime) => {
        expect(runtime).toEqual(spec);
        return true;
      }),
    });
  });
});
