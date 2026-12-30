// RAW trace: .references/srd-5.2.1/spells.md, "Acid Arrow" and "Hideous
// Laughter"; rules-glossary.md, "Concentration"; character-origins.md,
// "Relentless Endurance"; for the areas, spells.md, "Flaming Sphere", "Moonbeam",
// "Grease", "Combining Spell Effects" and "Find Familiar", and rules-glossary.md,
// "Simultaneous Effects". The model says what is due at the end of a turn and whose
// turn comes next; the driver ends the turn through the battle's own acts.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { initiativeOrder } from "@dnd/shared-algebras/initiative-algebra";
import { expect, it } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  onlyHole,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackDamageDispositionFill,
  battleId,
  characterSeed,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  hitPointState,
  type HitPointState,
} from "./hit-point-state.test-support.ts";
import {
  attack,
  concentrates,
  dice,
  endTurn,
  keeps,
  loses,
  play,
  saves,
} from "./hunt-concentration-table.test-support.ts";
import { conditionsOf, withCat } from "./hunt-areas-table.test-support.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import type { BattleFill, BattleHole } from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  flamingSphereAreaFill,
  moonbeamAreaFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

// In Initiative order.
const burning = combatantId("burning");
const jester = combatantId("jester");
const archers = [combatantId("first-archer"), combatantId("second-archer")];

type Affliction = "Unafflicted" | "Laughing" | "Concentrating";
type SceneStart = {
  readonly hitPoints: number;
  readonly canEndure: boolean;
  readonly arrows: number;
};

const ARROW_HIT = [1, 1, 1, 1];
const HIT_POINT_MAXIMUM = 40;

const caster = (
  id: CombatantId,
  initiative: number,
  spellId: string,
  rest: Partial<Parameters<typeof characterSeed>[0]> = {},
) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: null,
    currentHp: HIT_POINT_MAXIMUM,
    maxHp: HIT_POINT_MAXIMUM,
    classLevels: [{ className: "wizard", level: 3 }],
    spellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [
        { spellLevel: 1, count: 2 },
        { spellLevel: 2, count: 2 },
      ],
    }),
    ...rest,
  });

const cast = (session: BattleRuntimeSession, spellId: string) => {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId &&
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast"
    );
  });
  if (act === undefined) throw new Error(`Expected ${spellId} to be offered.`);
  return act.subject;
};

/** A spell on the burning creature that asks at most for its save, failed. */
const castOnBurning = (
  session: BattleRuntimeSession,
  casterId: CombatantId,
  spellId: "bless" | "hideous_laughter",
) =>
  play(session, cast(session, spellId), {
    spellTargetList: (hole) =>
      spellTargetListFill(hole, casterId, spellId, [burning]),
    savingThrowOutcome: failed,
  }).session;

const failed = (hole: BattleHole) =>
  saves(hole, [{ targetId: burning, succeeded: false }]);

/** The burning creature about to end its turn, as the scene starts it. */
function openingPlay(
  startsWith: Affliction,
  { hitPoints, canEndure, arrows }: SceneStart,
): BattlePlay {
  const trait = unitLibrary.requireUnit("orc_relentless_endurance");
  let session = startBattleSessionRight({
    battleId: battleId("end-turn-due-damage"),
    combatants: [
      caster(burning, 30, "bless", {
        currentHp: hitPoints + arrows * ARROW_HIT.length,
        ...(canEndure
          ? {
              resources: [{ unit: trait }],
              characterUnitRefs: [supportedBattleUnitRef(trait)],
            }
          : {}),
      }),
      caster(jester, 25, "hideous_laughter"),
      ...archers.map((id, index) => caster(id, 20 - index, "acid_arrow")),
    ],
  });
  if (startsWith === "Concentrating")
    session = castOnBurning(session, burning, "bless");
  session = endTurn(session).session;
  if (startsWith === "Laughing")
    session = castOnBurning(session, jester, "hideous_laughter");
  session = endTurn(session).session;
  for (const index of archers.keys()) {
    if (index < arrows)
      session = play(session, cast(session, "acid_arrow"), {
        targetChoice: (hole) => targetFill(hole, burning),
        attackRoll: (hole) => attack(hole, 15),
        rolledDice: (hole) => dice(hole, ARROW_HIT),
        savingThrowOutcome: failed,
        concentrationSavingThrow: keeps,
      }).session;
    session = endTurn(session).session;
  }
  return endTurnBegun(openedPlay(session));
}

/** Two dice, d4 unless said, that add up to the total. */
const twoDice = (total: number, sides = 4) => {
  const low = Math.max(1, total - sides);
  return [low, total - low];
};

type AreaTag = "GreasePatch" | "FirstSphere" | "SecondSphere" | "Moonbeam";
type AreaScene = {
  readonly familiar: boolean;
  readonly hitPoints: number;
  readonly areas: unknown;
  readonly arrows: number;
  readonly lastInRound: boolean;
};

const follower = combatantId("follower");
const secondWizard = combatantId("second-wizard");
const druid = combatantId("druid");
// In the order in which they can be cast: one a turn, two rounds.
const LAID: Readonly<
  Record<AreaTag, { readonly casterId: CombatantId; readonly spellId: string }>
> = {
  GreasePatch: { casterId: jester, spellId: "grease" },
  SecondSphere: { casterId: secondWizard, spellId: "flaming_sphere" },
  Moonbeam: { casterId: druid, spellId: "moonbeam" },
  FirstSphere: { casterId: jester, spellId: "flaming_sphere" },
};
const AREA_TAGS: readonly AreaTag[] = [
  "GreasePatch",
  "SecondSphere",
  "Moonbeam",
  "FirstSphere",
];

/** The turn of a creature that these areas hold, before it ends. */
function playInAreas(scene: AreaScene): BattlePlay {
  const { familiar, hitPoints, lastInRound } = scene;
  // The model shoots none at a Cat: the hit alone would drop it before its turn.
  const arrows = familiar ? 0 : scene.arrows;
  const areas = quintAreas(scene.areas);
  const archer = archers[0]!;
  const owner = combatantId("owner");
  const opened = startBattleSessionRight({
    battleId: battleId("end-turn-in-areas"),
    combatants: [
      casterOf(jester, 30, ["grease", "flaming_sphere"]),
      casterOf(secondWizard, 28, ["flaming_sphere"]),
      casterOf(druid, 26, ["moonbeam"]),
      casterOf(archer, 24, ["acid_arrow"]),
      casterOf(owner, 22, []),
      casterOf(follower, lastInRound ? 21 : 5, []),
      ...(familiar
        ? []
        : [
            casterOf(burning, 10, [], {
              currentHp: hitPoints + arrows * ARROW_HIT.length,
            }),
          ]),
    ],
  });
  let session = familiar ? withCat(opened, owner, burning, 10) : opened;
  for (const area of AREA_TAGS)
    if (areas.includes(area)) session = laid(session, area);
  if (arrows > 0) {
    session = turnOf(session, archer);
    session = play(session, cast(session, "acid_arrow"), {
      targetChoice: (hole) => targetFill(hole, burning),
      attackRoll: (hole) => attack(hole, 15),
      rolledDice: (hole) => dice(hole, ARROW_HIT),
    }).session;
    // It burns at the end of this turn.
    session = endTurn(session).session;
  }
  return openedPlay(turnOf(session, burning));
}

const quintArea = (raw: unknown): AreaTag => {
  const tag = quintVariantTag(raw, "area");
  const area = AREA_TAGS.find((candidate) => candidate === tag);
  if (area === undefined) throw new Error(`Unknown area ${tag}.`);
  return area;
};
const quintAreas = (raw: unknown) => quintSet(raw, "areas").map(quintArea);

const casterOf = (
  id: CombatantId,
  initiative: number,
  spells: readonly string[],
  rest: Partial<Parameters<typeof characterSeed>[0]> = {},
) =>
  caster(id, initiative, "bless", {
    spellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: spells.map(spellRecord),
      spellSlots: [
        { spellLevel: 1, count: 2 },
        { spellLevel: 2, count: 2 },
      ],
    }),
    ...rest,
  });

const turnOf = (initial: BattleRuntimeSession, id: CombatantId) => {
  let session = initial;
  for (const _ of initiativeOrder(initial.state.initiative)) {
    if (currentActorId(session.state) === id) return session;
    session = endTurn(session).session;
  }
  if (currentActorId(session.state) !== id)
    throw new Error(`A whole round has passed without a turn of ${id}.`);
  return session;
};

const areaIdOf = (area: AreaTag) => battleAreaId(`area:${area}`);

function laid(initial: BattleRuntimeSession, area: AreaTag) {
  const { casterId, spellId } = LAID[area];
  const session = turnOf(initial, casterId);
  const areaId = areaIdOf(area);
  return endTurn(
    play(session, cast(session, spellId), {
      spellAreaChoice: (hole) =>
        (area === "Moonbeam" ? moonbeamAreaFill : flamingSphereAreaFill)(
          hole,
          areaId,
        ),
      savingThrowOutcome: (hole) => ({
        kind: hole.kind,
        holeId: hole.holeId,
        value: {
          area: {
            kind: "persistentAreaSaveConditionArea",
            areaId,
            originAnchorId: casterId,
            affectedTargetIds: [],
          },
          outcomes: [],
        },
      }),
    }).session,
  ).session;
}

/** The reports that an area holds the creature as its turn ends. */
const areaReports = ({ session }: BattlePlay) =>
  discoverBattleActs(session).flatMap((act) => {
    const { subject } = act;
    const area =
      subject.actorId === burning &&
      "trigger" in subject &&
      "areaId" in subject &&
      (subject.trigger === "endsTurnInArea" ||
        subject.trigger === "endsTurnWithinFiveFeetOfSphere")
        ? AREA_TAGS.find((tag) => areaIdOf(tag) === subject.areaId)
        : undefined;
    return area === undefined ? [] : [{ area, act }];
  });

function afterArea(
  before: BattlePlay,
  answers: {
    readonly area: AreaTag;
    readonly succeeded: boolean;
    readonly rolled: number;
  },
): BattlePlay {
  const report = areaReports(before).find(({ area }) => area === answers.area);
  if (report === undefined)
    throw new Error(`Expected ${answers.area} to be reported.`);
  let current = begun(before, report.act);
  current = answered(
    current,
    saves(onlyHole(current), [
      { targetId: burning, succeeded: answers.succeeded },
    ]),
  );
  return answers.area === "GreasePatch"
    ? current
    : answered(current, dice(onlyHole(current), twoDice(answers.rolled, 6)));
}

function endTurnBegun(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn");
  if (act === undefined) throw new Error("Expected End Turn to be offered.");
  return begun(play, act);
}

const start = {
  hitPoints: mbtPickSchemas.int,
  canEndure: mbtPickSchemas.bool,
  arrows: mbtPickSchemas.int,
};
const startInAreas = {
  familiar: mbtPickSchemas.bool,
  hitPoints: mbtPickSchemas.int,
  areas: mbtPickSchemas.unknown,
  arrows: mbtPickSchemas.int,
  lastInRound: mbtPickSchemas.bool,
};
const driverSchema = {
  initLaughing: start,
  initConcentrating: start,
  initUnafflicted: start,
  initInAreas: startInAreas,
  doNextScene: start,
  doNextSceneInAreas: startInAreas,
  doAreaActs: {
    area: mbtPickSchemas.unknown,
    succeeded: mbtPickSchemas.bool,
    rolled: mbtPickSchemas.int,
  },
  doNoOtherArea: {},
  doTurnRolls: {
    succeeded: mbtPickSchemas.bool,
    first: mbtPickSchemas.int,
    second: mbtPickSchemas.int,
  },
  doAnswerSave: { succeeded: mbtPickSchemas.bool },
  doAnswerEndurance: { endures: mbtPickSchemas.bool },
} as const;

const roundOf = ({ session }: BattlePlay) =>
  Number(session.state.initiative.round);

const createDriver = () =>
  defineDriver(driverSchema, () => {
    let startsWith: Affliction = "Unafflicted";
    let current: BattlePlay | undefined;
    let endingRound = 0;
    const battle = () => {
      if (current === undefined) throw new Error("Expected an opened battle.");
      return current;
    };
    const opens = (affliction: Affliction) => (scene: SceneStart) => {
      startsWith = affliction;
      current = openingPlay(affliction, scene);
      endingRound = roundOf(current);
    };
    return {
      initLaughing: opens("Laughing"),
      initConcentrating: opens("Concentrating"),
      initUnafflicted: opens("Unafflicted"),
      doNextScene: (scene) => opens(startsWith)(scene),
      initInAreas: (scene) => {
        current = playInAreas(scene);
        endingRound = roundOf(current);
      },
      doNextSceneInAreas: (scene) => {
        current = playInAreas(scene);
        endingRound = roundOf(current);
      },
      doAreaActs: ({ area, succeeded, rolled }) => {
        current = afterArea(battle(), {
          area: quintArea(area),
          succeeded,
          rolled,
        });
      },
      doNoOtherArea: () => {
        current = endTurnBegun(battle());
      },
      doTurnRolls: ({ succeeded, first, second }) => {
        const rolls = [first, second];
        for (const hole of battle().pending?.holes ?? [])
          current = answered(battle(), turnRoll(hole, succeeded, rolls));
      },
      doAnswerSave: ({ succeeded }) => {
        const hole = onlyHole(battle());
        current = answered(
          battle(),
          hole.kind === "savingThrowOutcome"
            ? saves(hole, [{ targetId: burning, succeeded }])
            : (succeeded ? keeps : loses)(hole),
        );
      },
      doAnswerEndurance: ({ endures }) => {
        const hole = askedHole(battle(), "attackDamageDisposition");
        const choice = hole.choices.find(
          ({ kind }) => (kind === "zeroHitPointReplacement") === endures,
        );
        if (choice === undefined)
          throw new Error("Expected the trait to be offered and declinable.");
        current = answered(battle(), attackDamageDispositionFill(hole, choice));
      },
      getState: () => projection(battle(), endingRound),
    };
  });

/** Takes the next of the rolls for each damage. */
function turnRoll(
  hole: BattleHole,
  succeeded: boolean,
  rolls: number[],
): BattleFill {
  if (hole.kind === "savingThrowOutcome")
    return saves(hole, [{ targetId: burning, succeeded }]);
  const roll = rolls.shift();
  if (hole.kind !== "rolledDice" || roll === undefined)
    throw new Error(`Unexpected question at the turn's end: ${hole.kind}.`);
  return dice(hole, twoDice(roll));
}

type Projection =
  | { readonly asks: readonly string[] }
  | {
      /** Whose turn it is: the ending creature's, or the next one's. */
      readonly turn: "ending" | "next";
      /** The rounds since the ending creature's turn. */
      readonly laterRounds: number;
      /** The areas that can still be reported as this turn ends. */
      readonly areas: readonly AreaTag[];
      /** Null once the creature has left the battle. */
      readonly creature: {
        readonly hitPoints: number;
        readonly deathSaves: HitPointState["deathSaves"];
        readonly prone: boolean;
        readonly laughs: boolean;
        readonly concentrates: boolean;
      } | null;
    };

function projection(play: BattlePlay, endingRound: number): Projection {
  const { session, pending } = play;
  if (pending !== null) return { asks: pending.holes.map(({ kind }) => kind) };
  const { combatants, initiative } = session.state;
  const areas = areaReports(play).map(({ area }) => area);
  return {
    turn: currentActorId(session.state) === burning ? "ending" : "next",
    laterRounds: Number(initiative.round) - endingRound,
    areas: AREA_TAGS.filter((area) => areas.includes(area)),
    creature: combatants.has(burning) ? creatureOf(session) : null,
  };
}

function creatureOf(session: BattleRuntimeSession) {
  const creature = requireCombatant(session.state, burning);
  // A Cat makes no Death Saving Throws, so it can't fail any.
  const { hitPoints, deathSaves } =
    creature.origin.kind === "statBlock"
      ? {
          hitPoints: Number(creature.hp),
          deathSaves: { successes: 0, failures: 0 },
        }
      : hitPointState(creature);
  return {
    hitPoints,
    deathSaves,
    prone: conditionsOf(session, burning).includes("prone"),
    // The jester also casts areas, so its Concentration doesn't tell.
    laughs: creature.activeEffects.some(
      (effect) =>
        "sourceCombatantId" in effect && effect.sourceCombatantId === jester,
    ),
    concentrates: concentrates(session, burning),
  };
}

const HOLE_KIND_BY_QUESTION: Readonly<Record<string, BattleHole["kind"]>> = {
  LaughterSave: "savingThrowOutcome",
  ConcentrationSave: "concentrationSavingThrow",
  Endurance: "attackDamageDisposition",
};

function quintProjection(raw: unknown): Projection {
  const scene = quintRecordField(quintStateRecord(raw), "qScene");
  const creature = quintRecordField(scene, "creature");
  const int = (field: string) => numberFromQuintInt(creature[field], field);
  const affliction = quintVariantTag(creature["affliction"], "affliction");
  const question = quintVariantTag(scene["question"], "question");
  if (question === "TurnRolls")
    return {
      asks: [
        ...(affliction === "Laughing" ? ["savingThrowOutcome"] : []),
        ...Array.from(
          { length: numberFromQuintInt(scene["arrows"], "arrows") },
          () => "rolledDice",
        ),
      ],
    };
  if (question === "TurnOver" || question === "AreasDue") {
    const over = question === "TurnOver";
    const areas = over ? [] : quintAreas(scene["areas"]);
    return {
      turn: over ? "next" : "ending",
      laterRounds: over && scene["lastInRound"] === true ? 1 : 0,
      areas: AREA_TAGS.filter((area) => areas.includes(area)),
      creature:
        creature["gone"] === true
          ? null
          : {
              hitPoints: int("hitPoints"),
              deathSaves: { successes: 0, failures: int("deathFailures") },
              // spells.md:3188, "Hideous Laughter": Prone "for the duration".
              prone: creature["prone"] === true || affliction === "Laughing",
              laughs: affliction === "Laughing",
              concentrates: affliction === "Concentrating",
            },
    };
  }
  const kind = HOLE_KIND_BY_QUESTION[question];
  if (kind === undefined) throw new Error(`Unknown question ${question}.`);
  return { asks: [kind] };
}

it.each([
  ["acids on a creature under Hideous Laughter", "initLaughing", "step"],
  ["acids on a concentrating creature", "initConcentrating", "step"],
  [
    "acids on a creature with nothing to lose but Hit Points",
    "initUnafflicted",
    "step",
  ],
  ["areas, then an acid", "initInAreas", "stepInAreas"],
])(
  "the end of a turn follows the model for %s",
  async (_what, init, step) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-end-turn-due-damage.mbt.qnt",
      ),
      init,
      step,
      driver: createDriver(),
      // Each scene takes 2 to 8 steps, and 2 to 5 in areas.
      maxSteps: 32,
      stateCheck: stateCheck(quintProjection, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
