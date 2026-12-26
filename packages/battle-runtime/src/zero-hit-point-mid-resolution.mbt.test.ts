// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
//
// RAW trace: the Quint core battle-runtime-zero-hit-point-mid-resolution.qnt
// names the SRD lines.
//
// The one-step replay of the route spec stays beside the model. The table that
// it once ran with is an ordinary test, zero-hit-point-mid-resolution.test.ts.
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  booleanField,
  decodeReducerRoute,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintList,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  concentrationSavingThrowFill,
  deathSavingThrowFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  battleReducerStartRouteEvent,
  combatantId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./index.ts";
import {
  eldritchBlastUnitId,
  shieldOfFaithUnitId,
  spellCasterId as sourceId,
  spellTargetId as blasterId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeBonusSpellAct,
  maybeSpellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  observeZeroHitPointMidResolutionPublicRoute,
  type ZeroHitPointRouteProjection,
  zeroHitPointRouteSurfaceByTag,
} from "./zero-hit-point-mid-resolution.test-support.ts";

const allyId = combatantId("shielded-ally");
/** In Initiative order. */
const ACTOR_IDS = {
  SourceActs: sourceId,
  BlasterActs: blasterId,
  AllyActs: allyId,
} as const;
const TARGET_IDS = { source: sourceId, ally: allyId } as const;
type Target = keyof typeof TARGET_IDS;
const TARGET_BY_QUINT_TAG = {
  ShieldSource: "source",
  ShieldedAlly: "ally",
} as const satisfies Readonly<Record<string, Target>>;

const MAX_STEPS = 24;
const HIT_POINT_MAXIMUM = 20;
const SPELL_ATTACK_BONUS = 5;
const SHIELD_SLOTS = 4;
const BEAMS_BY_BLASTER_LEVEL: Readonly<Record<number, number>> = {
  5: 2,
  11: 3,
};

type SettlementInput = Parameters<typeof settleBattleRuntimeTransaction>[0];

/** The battle, and the question it waits on. */
type Play = {
  readonly session: BattleRuntimeSession;
  readonly beams: number;
  readonly asked: {
    readonly transaction: SettlementInput["transaction"];
    readonly subject: BattleSubject;
    readonly holes: readonly BattleHole[];
  } | null;
};

const driverSchema = {
  init: {
    sourceHitPoints: mbtPickSchemas.int,
    allyHitPoints: mbtPickSchemas.int,
    blasterLevel: mbtPickSchemas.int,
  },
  doCastShield: {},
  doAimBeams: {
    first: mbtPickSchemas.unknown,
    second: mbtPickSchemas.unknown,
    third: mbtPickSchemas.unknown,
  },
  doRollAttack: { naturalD20: mbtPickSchemas.int },
  doRollDamage: { face: mbtPickSchemas.int },
  doSaveConcentration: { succeeded: mbtPickSchemas.bool },
  doEndTurn: { deathSaveD20: mbtPickSchemas.int },
  doStartTurn: { deathSaveD20: mbtPickSchemas.int },
} as const;

function createBeamDriver() {
  return defineDriver(driverSchema, () => {
    let play: Play | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: (opening) => {
        play = openedBattle(opening);
      },
      doCastShield: () => {
        play = afterShieldCast(current());
      },
      doAimBeams: ({ first, second, third }) => {
        play = afterAim(current(), [first, second, third].map(quintTarget));
      },
      doRollAttack: ({ naturalD20 }) => {
        play = afterAttackRoll(current(), naturalD20);
      },
      doRollDamage: ({ face }) => {
        play = afterDamageRoll(current(), face);
      },
      doSaveConcentration: ({ succeeded }) => {
        play = afterConcentrationSave(current(), succeeded);
      },
      doEndTurn: ({ deathSaveD20 }) => {
        play = afterTurnBoundary(current(), "endTurn", deathSaveD20);
      },
      doStartTurn: ({ deathSaveD20 }) => {
        play = afterTurnBoundary(current(), "startTurn", deathSaveD20);
      },
      getState: () => projection(current()),
    };
  });
}

function openedBattle({
  sourceHitPoints,
  allyHitPoints,
  blasterLevel,
}: {
  readonly sourceHitPoints: number;
  readonly allyHitPoints: number;
  readonly blasterLevel: number;
}): Play {
  const beams = BEAMS_BY_BLASTER_LEVEL[blasterLevel];
  if (beams === undefined)
    throw new Error(`Unexpected blaster level ${blasterLevel}.`);
  return {
    session: spellBattle({
      preparedSpells: [spellRecord(shieldOfFaithUnitId)],
      spellSlots: [{ spellLevel: 1, count: SHIELD_SLOTS }],
      casterHp: sourceHitPoints,
      casterMaxHp: HIT_POINT_MAXIMUM,
      targetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord(eldritchBlastUnitId)],
        preparedSpells: [],
      }),
      targetClassLevels: [{ className: "wizard", level: blasterLevel }],
      extraTargetIds: [allyId],
      extraTargetHp: allyHitPoints,
      extraTargetMaxHp: HIT_POINT_MAXIMUM,
    }),
    beams,
    asked: null,
  };
}

function afterShieldCast(play: Play): Play {
  const act = shieldAct(play);
  if (act === undefined) throw new Error("Expected Shield of Faith.");
  const asked = begun(play, act);
  return answered(
    asked,
    spellTargetFill(
      question(asked, "targetChoice"),
      shieldOfFaithUnitId,
      sourceId,
      allyId,
    ),
  );
}

const shieldAct = ({ session }: Play) =>
  maybeBonusSpellAct({ session, spellId: shieldOfFaithUnitId });

/** Aims as many of the picks as the blaster has beams. */
function afterAim(play: Play, picks: readonly Target[]): Play {
  const act = maybeSpellAct({
    session: play.session,
    spellId: eldritchBlastUnitId,
  });
  if (act === undefined) throw new Error("Expected Eldritch Blast.");
  return picks
    .slice(0, play.beams)
    .reduce(
      (asked, target) =>
        answered(
          asked,
          spellTargetFill(
            question(asked, "targetChoice"),
            eldritchBlastUnitId,
            blasterId,
            TARGET_IDS[target],
          ),
        ),
      begun(play, act),
    );
}

function afterAttackRoll(play: Play, naturalD20: number): Play {
  const hole = question(play, "attackRoll");
  return answered(
    play,
    attackRollFill(hole, {
      total: naturalD20 + SPELL_ATTACK_BONUS,
      naturalD20,
      rollMode: rollModeOf(hole),
    }),
  );
}

/** The state check has compared it with the model's before the roll. */
const rollModeOf = ({
  rollMode = "normal",
}: Extract<BattleHole, { readonly kind: "attackRoll" }>): RollMode => rollMode;

/** One die, or two for the Critical Hit that the battle names. */
function afterDamageRoll(play: Play, face: number): Play {
  const hole = question(play, "rolledDice");
  return answered(
    play,
    damageRollFillWithGroups(hole, [
      Array.from({ length: criticalHit(hole) ? 2 : 1 }, () => face),
    ]),
  );
}

function criticalHit(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
): boolean {
  if (!("critical" in hole)) throw unexpectedQuestion([hole]);
  return hole.critical;
}

function afterConcentrationSave(play: Play, succeeded: boolean): Play {
  return answered(
    play,
    concentrationSavingThrowFill(
      question(play, "concentrationSavingThrow"),
      succeeded,
    ),
  );
}

/** Rolls the Death Saving Throw only if the battle asks for one. */
function afterTurnBoundary(
  play: Play,
  boundary: TurnBoundary,
  deathSaveD20: number,
): Play {
  const act = turnBoundaryAct(play, boundary);
  if (act === undefined) throw new Error(`Expected the act ${boundary}.`);
  const ended = begun(play, act);
  return ended.asked === null
    ? ended
    : answered(
        ended,
        deathSavingThrowFill(question(ended, "deathSavingThrow"), deathSaveD20),
      );
}

type TurnBoundary = "endTurn" | "startTurn";

const turnBoundaryAct = ({ session }: Play, boundary: TurnBoundary) =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === boundary,
  );

function begun(play: Play, { subject }: AvailableBattleAct): Play {
  if (play.asked !== null) throw unexpectedQuestion(play.asked.holes);
  return submitted(play, null, subject, []);
}

function answered(play: Play, fill: BattleFill): Play {
  if (play.asked === null) throw new Error("Expected a question.");
  const { transaction, subject } = play.asked;
  return submitted(play, transaction, subject, [fill]);
}

function submitted(
  play: Play,
  transaction: SettlementInput["transaction"],
  subject: BattleSubject,
  fills: readonly BattleFill[],
): Play {
  const result = settleBattleRuntimeTransaction({
    session: play.session,
    transaction,
    operation: { kind: "ordinarySubject", subject, fills },
  });
  if (result.tag === "settled")
    return { ...play, session: result.session, asked: null };
  if (result.tag !== "needsHoles")
    throw new Error(
      result.tag === "invalid"
        ? `Refused: ${result.resolution.message}`
        : `Defect: ${JSON.stringify(result.issue)}`,
    );
  const { frontier } = result.resolution.envelope;
  if (frontier.kind !== "holes")
    throw new Error(`Unexpected Reaction window: ${JSON.stringify(frontier)}.`);
  return {
    ...play,
    session: result.resolution.session,
    asked: { transaction: result.transaction, subject, holes: frontier.holes },
  };
}

/** The first question of the kind: a beam can also be aimed at an object. */
function question<Kind extends BattleHole["kind"]>(
  { asked }: Play,
  kind: Kind,
): Extract<BattleHole, { readonly kind: Kind }> {
  const hole = asked?.holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) throw unexpectedQuestion(asked?.holes ?? []);
  return hole;
}

const unexpectedQuestion = (holes: readonly BattleHole[]) =>
  new Error(
    `Unexpected questions: ${holes.map(({ kind }) => kind).join(", ") || "none"}.`,
  );

type RollMode = "advantage" | "disadvantage" | "normal";

type CreatureProjection = {
  readonly hitPoints: number;
  readonly unconscious: boolean;
  readonly deathSaves:
    | "stable"
    | "dead"
    | { readonly successes: number; readonly failures: number };
};

type Projection =
  | { readonly question: "attackRoll"; readonly rollMode: RollMode }
  | { readonly question: "concentrationSavingThrow"; readonly dc: number }
  | { readonly question: "rolledDice"; readonly critical: boolean }
  | {
      readonly question: null;
      readonly acting: keyof typeof ACTOR_IDS;
      readonly source: CreatureProjection;
      readonly ally: CreatureProjection;
      readonly sourceConcentrating: boolean;
      readonly allyArmorClassBonuses: readonly number[];
      readonly shieldOffered: boolean;
      readonly turnToStart: boolean;
    };

/** Between two beams the battle shows only its question. */
function projection(play: Play): Projection {
  if (play.asked !== null) {
    const { holes } = play.asked;
    const [hole] = holes;
    if (holes.length !== 1 || hole === undefined)
      throw unexpectedQuestion(holes);
    if (hole.kind === "rolledDice")
      return { question: hole.kind, critical: criticalHit(hole) };
    if (hole.kind === "attackRoll")
      return { question: hole.kind, rollMode: rollModeOf(hole) };
    if (hole.kind === "concentrationSavingThrow")
      return { question: hole.kind, dc: Number(hole.dc) };
    throw unexpectedQuestion(holes);
  }
  const { state } = play.session;
  const actorId = currentActorId(state);
  const acting = (["SourceActs", "BlasterActs", "AllyActs"] as const).find(
    (name) => ACTOR_IDS[name] === actorId,
  );
  if (acting === undefined) throw new Error(`Unexpected actor ${actorId}.`);
  return {
    question: null,
    acting,
    source: creatureProjection(play, "source"),
    ally: creatureProjection(play, "ally"),
    sourceConcentrating:
      requireCombatant(state, sourceId).concentration !== null,
    allyArmorClassBonuses: requireCombatant(
      state,
      allyId,
    ).activeEffects.flatMap((effect) =>
      effect.kind === "spellArmorClassBonus" ? [effect.bonus] : [],
    ),
    shieldOffered: shieldAct(play) !== undefined,
    turnToStart: turnBoundaryAct(play, "startTurn") !== undefined,
  };
}

function creatureProjection(
  { session }: Play,
  target: Target,
): CreatureProjection {
  const creature = requireCombatant(session.state, TARGET_IDS[target]);
  const { zeroHpLifecycle } = creature;
  if (zeroHpLifecycle.policy !== "usesDeathSavingThrows")
    throw new Error("Expected a creature that makes Death Saving Throws.");
  const { deathSaves } = zeroHpLifecycle;
  return {
    hitPoints: Number(creature.hp),
    unconscious:
      combatantConditions(BATTLE_WITHOUT_AURAS, creature).unconscious === true,
    deathSaves:
      deathSaves.tag === "dying"
        ? {
            successes: Number(deathSaves.deathSaves.successes),
            failures: Number(deathSaves.deathSaves.failures),
          }
        : deathSaves.tag,
  };
}

const quintTarget = (raw: unknown): Target =>
  quintVariantMappedValue(raw, "target", TARGET_BY_QUINT_TAG, "beam target");

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const asked = quintField(state, "qQuestion");
  const tag = quintVariantTag(asked, "qQuestion");
  if (tag === "BeamAttackRoll")
    return { question: "attackRoll", rollMode: quintRollMode(asked) };
  if (tag === "SourceConcentrationSave") {
    const { dc } = quintStateRecord(quintVariantValue(asked, tag));
    return {
      question: "concentrationSavingThrow",
      dc: numberFromQuintInt(dc, "dc"),
    };
  }
  if (tag === "BeamDamageRoll") {
    const hit = quintStateRecord(quintVariantValue(asked, tag));
    return {
      question: "rolledDice",
      critical: booleanField(hit, "critical"),
    };
  }
  const beams = quintRecordField(state, "qBeams");
  return {
    question: null,
    acting: quintVariantMappedValue(
      state["qActing"],
      "qActing",
      {
        SourceActs: "SourceActs",
        BlasterActs: "BlasterActs",
        AllyActs: "AllyActs",
      } as const,
      "acting creature",
    ),
    source: quintCreature(quintRecordField(beams, "source")),
    ally: quintCreature(quintRecordField(beams, "ally")),
    sourceConcentrating: booleanField(beams, "shieldUp"),
    allyArmorClassBonuses: quintList(
      state["qAllyArmorClassBonuses"],
      "qAllyArmorClassBonuses",
    ).map((bonus) => numberFromQuintInt(bonus, "qAllyArmorClassBonuses")),
    shieldOffered: booleanField(state, "qShieldOffered"),
    turnToStart: booleanField(state, "qTurnToStart"),
  };
}

function quintRollMode(beamAttackRoll: unknown): RollMode {
  const { mode: result } = quintStateRecord(
    quintVariantValue(beamAttackRoll, "BeamAttackRoll"),
  );
  const { mode } = quintStateRecord(
    quintVariantValue(result, "AttackRollModeResolved"),
  );
  return quintVariantMappedValue(
    mode,
    "mode",
    {
      NormalD20TestRoll: "normal",
      AdvantageD20TestRoll: "advantage",
      DisadvantageD20TestRoll: "disadvantage",
    } as const,
    "roll mode",
  );
}

function quintCreature(
  creature: Readonly<Record<string, unknown>>,
): CreatureProjection {
  const vitals = quintRecordField(creature, "vitals");
  const lifecycle = quintField(creature, "deathSavingThrows");
  const tag = quintVariantTag(lifecycle, "deathSavingThrows");
  return {
    hitPoints: numberFromQuintInt(vitals["hitPoints"], "hitPoints"),
    unconscious: booleanField(vitals, "unconscious"),
    deathSaves:
      tag === "Dying"
        ? quintDeathSaves(quintStateRecord(quintVariantValue(lifecycle, tag)))
        : quintVariantMappedValue(
            lifecycle,
            "deathSavingThrows",
            { Stable: "stable", Dead: "dead" } as const,
            "Death Saving Throws",
          ),
  };
}

const quintDeathSaves = (saves: Readonly<Record<string, unknown>>) => ({
  successes: numberFromQuintInt(saves["successes"], "successes"),
  failures: numberFromQuintInt(saves["failures"], "failures"),
});

const routeDriverSchema = {
  init: {},
  doResolveEldritchBlast: {},
} as const;

const zeroHitPointRouteStateCheck = stateCheck(
  normalizeZeroHitPointRouteQuintState,
  compareZeroHitPointRouteStates,
);

describe("zero-Hit-Point mid-resolution MBT parity", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-zero-hit-point-mid-resolution.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createBeamDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "observes the copied zero-Hit-Point qRoute through public reducer entrypoints",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-zero-hit-point-mid-resolution.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createZeroHitPointRouteReplayDriver(),
        maxSteps: 1,
        stateCheck: zeroHitPointRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createZeroHitPointRouteReplayDriver() {
  return defineDriver(routeDriverSchema, () => {
    let projection = initialZeroHitPointRouteProjection();
    return {
      init: () => {
        projection = initialZeroHitPointRouteProjection();
      },
      doResolveEldritchBlast: () => {
        projection = observeZeroHitPointMidResolutionPublicRoute();
      },
      getState: () => projection,
    };
  });
}

function initialZeroHitPointRouteProjection(): ZeroHitPointRouteProjection {
  return {
    surface: "fresh",
    route: [battleReducerStartRouteEvent()],
  };
}

function normalizeZeroHitPointRouteQuintState(
  raw: unknown,
): ZeroHitPointRouteProjection {
  const state = quintStateRecord(raw);
  return {
    surface: quintVariantMappedValue(
      quintField(state, "qSurface"),
      "qSurface",
      zeroHitPointRouteSurfaceByTag,
      "zero-Hit-Point route surface",
    ),
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareZeroHitPointRouteStates(
  runtime: ZeroHitPointRouteProjection,
  quint: ZeroHitPointRouteProjection,
): boolean {
  expect(runtime).toStrictEqual(quint);
  return true;
}
