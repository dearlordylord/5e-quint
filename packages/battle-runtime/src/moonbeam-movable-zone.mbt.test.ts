// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-moonbeam-movable-zone
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE
//
// Plays Moonbeam in production battles. The rules and their lines in the SRD
// stand in battle-runtime-moonbeam-movable-zone.qnt, with what is left out.
import { describe, expect, it } from "vitest";
import { statBlockId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";

import { onlyHole, openedPlay } from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { combatantShapeShiftingSuppressed } from "./battle-reducer/shape-shifting.ts";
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
  characterSeed,
  startBattleSessionRight,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  activeDruidWildShapeForm,
  battleId,
  discoverBattleActs,
  type BattleSubject,
} from "./index.ts";
import {
  afterCast,
  afterConcentrationSave,
  afterDamageRoll,
  afterMoveDistance,
  afterSavingThrow,
  answered,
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
import {
  moonbeamUnitId,
  statBlockCatalog,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { moonbeamAreaFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const MAX_STEPS = 30;
const TIMEOUT = { timeout: MBT_TEST_TIMEOUT_MS };
const HIT_POINT_MAXIMUM = 100;
const SLOT_LEVELS = [2, 3, 4, 9] as const;
const BEAST_FORMS = [
  "stat_block_rat",
  "stat_block_riding_horse",
  "stat_block_lizard",
  "stat_block_cat",
] as const;

const CREATURE_BY_QUINT_TAG = {
  MoonbeamCaster: "caster",
  MoonbeamDruid: "first",
  MoonbeamBystander: "second",
} as const satisfies Readonly<Record<string, Creature>>;
/** The only trigger of a save that the battle offers (issue #1186). */
const ENDS_TURN = "endsTurnInArea";
const TOO_FAR = {
  reason: "invalidFill",
  message:
    "Movable zone reposition movement distance exceeds the spell's maximum.",
} as const;

const driverSchema = {
  init: {
    casterHitPoints: mbtPickSchemas.int,
    druidHitPoints: mbtPickSchemas.int,
    bystanderHitPoints: mbtPickSchemas.int,
    calm: mbtPickSchemas.bool,
  },
  doCast: { slotLevel: mbtPickSchemas.int },
  doBeginMove: {},
  doAnswerMove: { moveFeet: mbtPickSchemas.int },
  doEndTurnInBeam: {},
  doAnswerSavingThrow: { succeeded: mbtPickSchemas.bool },
  doAnswerDamage: {
    firstDie: mbtPickSchemas.int,
    otherDice: mbtPickSchemas.int,
  },
  doAnswerConcentration: { succeeded: mbtPickSchemas.bool },
  doTakeBeastForm: {},
  doLeaveBeastForm: {},
  doDruidLeavesBeam: {},
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function createMoonbeamDriver() {
  return defineDriver(driverSchema, () => {
    let play: ZonePlay | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: ({ casterHitPoints, druidHitPoints, bystanderHitPoints }) => {
        play = openedBattle({
          caster: casterHitPoints,
          first: druidHitPoints,
          second: bystanderHitPoints,
        });
      },
      doCast: ({ slotLevel }) => {
        play = afterMoonbeam(current(), slotLevel);
      },
      doBeginMove: () => {
        play = begunCommand(current(), "movableZoneReposition");
      },
      doAnswerMove: ({ moveFeet }) => {
        play = afterMoveDistance(current(), moveFeet);
      },
      doEndTurnInBeam: () => {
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
      doTakeBeastForm: () => {
        play = afterBeastForm(current());
      },
      doLeaveBeastForm: () => {
        play = begun(
          current(),
          wildShapeAct(current(), "dismiss"),
          "leave the Beast form",
        );
      },
      doDruidLeavesBeam: () => {
        play = begunCommand(current(), "persistentAreaSaveDamageExit");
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

function openedBattle(hitPoints: HitPoints): ZonePlay {
  const creature = (which: Creature, initiative: number) => ({
    combatantId: CREATURE_IDS[which],
    displayName: which,
    initiative,
    attack: null,
    currentHp: hitPoints[which],
    maxHp: HIT_POINT_MAXIMUM,
  });
  const session = startBattleSessionRight({
    battleId: battleId("moonbeam-movable-zone-mbt"),
    combatants: [
      characterSeed({
        ...creature("caster", 20),
        classLevels: [{ className: "druid", level: 3 }],
        spellcasting: {
          ...wizardSpellcasting({
            preparedSpells: [spellRecord(moonbeamUnitId)],
            spellSlots: SLOT_LEVELS.map((spellLevel) => ({
              spellLevel,
              count: 1,
            })),
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "druid",
            abilityModifier: 3,
          },
        },
      }),
      characterSeed({
        ...creature("first", 10),
        classLevels: [{ className: "druid", level: 2 }],
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
        druidWildShapeAvailableForms: BEAST_FORMS.map((form) =>
          assertStatBlockForTest(statBlockCatalog, statBlockId(form)),
        ),
      }),
      characterSeed(creature("second", 5)),
    ],
  });
  return { battle: openedPlay(session), refusal: null };
}

const afterMoonbeam = (play: ZonePlay, slotLevel: number) =>
  afterCast(play, moonbeamUnitId, slotLevel, moonbeamAreaFill);

const wildShapeAct = (
  { battle }: ZonePlay,
  action: Extract<BattleSubject, { readonly tag: "druidWildShape" }>["action"],
) =>
  discoverBattleActs(battle.session).find(
    ({ subject }) =>
      subject.tag === "druidWildShape" && subject.action === action,
  );

/** The Druid carries nothing, so the question about equipment decides nothing. */
function afterBeastForm(play: ZonePlay): ZonePlay {
  const asked = begun(
    play,
    wildShapeAct(play, "assumeForm"),
    "take a Beast form",
  );
  const hole = onlyHole(asked.battle);
  if (hole.kind !== "wildShapeEquipmentDisposition")
    throw new Error(`Unexpected question: ${hole.kind}.`);
  expect(hole.candidates).toEqual([]);
  return answered(asked, {
    kind: hole.kind,
    holeId: hole.holeId,
    value: { formLimbs: { kind: "cannotHandleObjects" }, choices: [] },
  });
}

/** What the battle offers between two questions. */
type Offers = {
  readonly castLevels: readonly number[];
  readonly moveBeam: boolean;
  /** Whose turn can be reported to end in the Cylinder. */
  readonly endsTurnInBeam: readonly Creature[];
  readonly takeBeastForm: boolean;
  readonly leaveBeastForm: boolean;
  /** Whether the beam holds the Druid, whose turn it is, in true form. */
  readonly druidLeavesBeam: boolean;
};

type Projection = {
  readonly creatures: Readonly<Record<Creature, CreatureHitPoints>>;
  readonly casterConcentrating: boolean;
  readonly druidInBeastForm: boolean;
  /** The rounds that each beam still lasts. */
  readonly beams: readonly number[];
  readonly question: ZoneQuestion | null;
  /** Whose turn it is, and what is offered. Null at a question. */
  readonly turn: { readonly acting: Creature; readonly offers: Offers } | null;
  readonly refusal: ZonePlay["refusal"];
};

function projection(play: ZonePlay): Projection {
  const { state } = play.battle.session;
  const question = askedQuestion(play);
  return {
    creatures: {
      caster: creatureHitPoints(play, "caster"),
      first: creatureHitPoints(play, "first"),
      second: creatureHitPoints(play, "second"),
    },
    casterConcentrating: casterConcentrates(play),
    druidInBeastForm:
      activeDruidWildShapeForm(
        state,
        requireCombatant(state, CREATURE_IDS.first),
      ) !== null,
    beams: zoneDurations(play),
    question,
    turn:
      question === null
        ? {
            acting: creatureOf(currentActorId(state)),
            offers: offers(play),
          }
        : null,
    refusal: play.refusal,
  };
}

const offers = (play: ZonePlay): Offers => ({
  castLevels: castLevelsOffered(play, moonbeamUnitId, SLOT_LEVELS),
  moveBeam: commandActs(play, "movableZoneReposition").length > 0,
  endsTurnInBeam: commandActs(play, "movableZoneSave").map(({ subject }) => {
    expect(subject.trigger).toBe(ENDS_TURN);
    return creatureOf(subject.actorId);
  }),
  takeBeastForm: wildShapeAct(play, "assumeForm") !== undefined,
  leaveBeastForm: wildShapeAct(play, "dismiss") !== undefined,
  druidLeavesBeam: commandActs(play, "persistentAreaSaveDamageExit").length > 0,
});

const quintCreature = (raw: unknown): Creature =>
  quintVariantMappedValue(raw, "creature", CREATURE_BY_QUINT_TAG, "creature");

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const battle = quintRecordField(state, "qBattle");
  const beam = quintBeam(battle);
  const question = quintQuestion(quintField(battle, "question"));
  const acting = quintCreature(battle["acting"]);
  return {
    creatures: {
      caster: quintHitPoints(battle, "caster"),
      first: quintHitPoints(battle, "druid"),
      second: quintHitPoints(battle, "bystander"),
    },
    casterConcentrating: beam !== null,
    druidInBeastForm: booleanField(battle, "inBeastForm"),
    beams:
      beam === null
        ? []
        : [numberFromQuintInt(beam["durationTicks"], "durationTicks")],
    question,
    turn:
      question === null
        ? {
            acting,
            offers: {
              castLevels: quintSet(state["qCastLevels"], "qCastLevels")
                .map((level) => numberFromQuintInt(level, "qCastLevels"))
                .sort((left, right) => left - right),
              moveBeam: booleanField(state, "qCanMove"),
              endsTurnInBeam: booleanField(state, "qEndsTurnInBeam")
                ? [acting]
                : [],
              takeBeastForm: booleanField(state, "qCanTakeBeastForm"),
              leaveBeastForm: booleanField(state, "qCanLeaveBeastForm"),
              druidLeavesBeam:
                acting === "first" && beam !== null
                  ? booleanField(beam, "holdsDruidInTrueForm")
                  : false,
            },
          }
        : null,
    refusal: booleanField(state, "qRefusedTooFar") ? TOO_FAR : null,
  };
}

function quintBeam(battle: QuintRecord): QuintRecord | null {
  const beam = quintField(battle, "beam");
  return quintVariantTag(beam) === "NoMoonbeam"
    ? null
    : quintStateRecord(quintVariantValue(beam, "MoonbeamShines"));
}

function quintQuestion(raw: unknown): ZoneQuestion | null {
  const tag = quintVariantTag(raw, "question");
  if (tag === "NoMoonbeamQuestion") return null;
  const asked = quintStateRecord(quintVariantValue(raw, tag));
  const int = (field: string) => numberFromQuintInt(asked[field], field);
  if (tag === "MoonbeamMovementQuestion")
    return { kind: "movement", maxMoveFeet: int("maxMoveFeet") };
  if (tag === "MoonbeamConcentrationQuestion")
    return { kind: "concentration", dc: int("dc") };
  const save = {
    creature: quintCreature(asked["creature"]),
    trigger: ENDS_TURN,
  };
  if (tag === "MoonbeamSaveQuestion")
    return {
      kind: "savingThrow",
      ...save,
      ability: quintVariantMappedValue(
        asked["ability"],
        "ability",
        { MoonbeamConstitutionSave: "con" },
        "saving throw ability",
      ),
      dc: int("dc"),
      roll: quintSaveRoll(asked["roll"]),
    };
  if (tag === "MoonbeamDamageQuestion")
    return {
      kind: "damage",
      ...save,
      dice: int("dice"),
      dieSize: int("dieSize"),
      damageType: quintVariantMappedValue(
        asked["damageType"],
        "damageType",
        { MoonbeamRadiantDamage: "radiant" },
        "damage type",
      ),
    };
  throw new Error(`Unexpected question ${tag}.`);
}

describe("Moonbeam movable zone MBT parity", TIMEOUT, () => {
  // spells.md:3976 and playing-the-game.md:1174: half of 9 is 4.
  it.each([
    [false, 31],
    [true, 36],
  ])(
    "deals 9 to a creature whose save succeeds: %s, and rounds half down",
    (succeeded, left) => {
      const save = begunCommand(
        begunCommand(
          afterMoonbeam(openedBattle({ caster: 40, first: 40, second: 40 }), 2),
          "endTurn",
        ),
        "movableZoneSave",
      );
      const struck = afterDamageRoll(afterSavingThrow(save, succeeded), 4, 5);
      expect(projection(struck)).toMatchObject({
        creatures: { first: { hitPoints: left, temporaryHitPoints: 0 } },
        turn: { acting: "second" },
      });
    },
  );

  // rules-glossary.md:457: half of 23 is 11, and half of 61 is 30.
  it.each([
    [3, [3, 10], 23, 11],
    [9, [7, 6], 55, 27],
    [9, [5, 7], 61, 30],
    [9, [10, 10], 90, 30],
  ] as const)(
    "asks the caster of a level %i beam that rolls %j for its Concentration",
    (slotLevel, [firstDie, otherDice], damage, dc) => {
      const save = begunCommand(
        afterMoonbeam(
          openedBattle({ caster: 100, first: 40, second: 40 }),
          slotLevel,
        ),
        "movableZoneSave",
      );
      const asked = afterDamageRoll(
        afterSavingThrow(save, false),
        firstDie,
        otherDice,
      );
      expect(projection(asked).question).toEqual({ kind: "concentration", dc });
      expect(projection(afterConcentrationSave(asked, true))).toMatchObject({
        creatures: { caster: { hitPoints: 100 - damage } },
        casterConcentrating: true,
      });
    },
  );

  // spells.md:3976. About half of the random runs never get this far.
  it("holds a reverted Druid in true form until they leave", () => {
    const beastInBeam = afterBeastForm(
      begunCommand(
        afterMoonbeam(openedBattle({ caster: 40, first: 40, second: 40 }), 2),
        "endTurn",
      ),
    );
    const reverted = afterDamageRoll(
      afterSavingThrow(begunCommand(beastInBeam, "movableZoneSave"), false),
      4,
      5,
    );
    const nextTurn = begunCommand(begunCommand(reverted, "endTurn"), "endTurn");
    expect(projection(nextTurn)).toMatchObject({
      druidInBeastForm: false,
      turn: {
        acting: "first",
        offers: { takeBeastForm: false, druidLeavesBeam: true },
      },
    });
    const left = begunCommand(nextTurn, "persistentAreaSaveDamageExit");
    expect(projection(left)).toMatchObject({
      turn: {
        acting: "first",
        offers: { takeBeastForm: true, druidLeavesBeam: false },
      },
    });
    expect(projection(afterBeastForm(left)).druidInBeastForm).toBe(true);
  });

  // spells.md:3976 makes no exception for a creature that the damage drops.
  it("holds a Druid whom the failed save drops to 0 Hit Points", () => {
    const beastInBeam = afterBeastForm(
      begunCommand(
        afterMoonbeam(openedBattle({ caster: 40, first: 5, second: 40 }), 2),
        "endTurn",
      ),
    );
    const dropped = afterDamageRoll(
      afterSavingThrow(begunCommand(beastInBeam, "movableZoneSave"), false),
      10,
      10,
    );
    expect(projection(dropped)).toMatchObject({
      creatures: { first: { hitPoints: 0 } },
      druidInBeastForm: false,
    });
    expect(
      combatantShapeShiftingSuppressed(
        dropped.battle.session.state,
        CREATURE_IDS.first,
      ),
    ).toBe(true);
  });

  // spells.md:3973 and playing-the-game.md:877. Too long for a random trace.
  it("ends after ten rounds", () => {
    const round = (play: ZonePlay) =>
      begunCommand(
        begunCommand(begunCommand(play, "endTurn"), "endTurn"),
        "endTurn",
      );
    let play = afterMoonbeam(
      openedBattle({ caster: 40, first: 40, second: 40 }),
      2,
    );
    for (let rounds = 1; rounds < 10; rounds += 1) play = round(play);
    expect(projection(play)).toMatchObject({
      beams: [1],
      casterConcentrating: true,
    });
    expect(projection(round(play))).toMatchObject({
      beams: [],
      casterConcentrating: false,
      turn: { acting: "caster", offers: { moveBeam: false } },
    });
  });

  it("matches production battles against bounded random MBT traces", async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-moonbeam-movable-zone.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createMoonbeamDriver(),
      maxSteps: MAX_STEPS,
      stateCheck: stateCheck(quintProjection, (spec, runtime) => {
        expect(runtime).toEqual(spec);
        return true;
      }),
    });
  });
});
