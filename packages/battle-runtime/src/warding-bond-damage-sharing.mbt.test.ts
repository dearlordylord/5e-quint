// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";

import {
  MBT_TEST_TIMEOUT_MS,
  booleanField,
  defineDriver,
  focusedMbtMaxSteps,
  mbtPickSchemas,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintStateRecord,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  deathSavingThrowFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleTargetSpatialFact } from "./battle-state-execution.ts";
import {
  combatantId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  linkedDefenseResistanceDamageShareUnitId as wardingBondId,
  poisonSprayUnitId,
  spellCasterId as sourceId,
  spellTargetId as wardId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const rivalId = combatantId("warding-bond-rival-caster");
const attackerId = combatantId("warding-bond-attacker");
const bystanderId = combatantId("warding-bond-bystander");

const RIVAL_TARGET_IDS = {
  ward: wardId,
  source: sourceId,
  bystander: bystanderId,
} as const;
type RivalTarget = keyof typeof RIVAL_TARGET_IDS;

const MAX_STEPS = 6;
/** Enough for a cast in every step of the longest trace. */
const WARDING_BOND_SLOTS = [
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
] as const;
const HIT_POINT_MAXIMUM = 40;
/** The spell's range for keeping the bond. */
const CONNECTION_RANGE_FEET = 60;
/** How far the table says a creature is from the caster who bonds with it. */
const CAST_DISTANCE_FEET = movementFeet(CONNECTION_RANGE_FEET);
const SEPARATION_NOT_SHOWN_REFUSAL =
  "Linked defense separation requires a table fact that the connected creatures are beyond 60 feet.";

type Opening = {
  readonly sourceHitPoints: number;
  readonly rivalHitPoints: number;
  readonly wardHitPoints: number;
  readonly bondPresent: boolean;
};

const driverSchema = {
  init: {
    sourceHitPoints: mbtPickSchemas.int,
    rivalHitPoints: mbtPickSchemas.int,
    wardHitPoints: mbtPickSchemas.int,
    bondPresent: mbtPickSchemas.bool,
  },
  doDamageWard: { incomingDamage: mbtPickSchemas.int },
  doMeasureDistance: { distanceFeet: mbtPickSchemas.int },
  doRivalCast: {
    target: mbtPickSchemas.stringLiteral("ward", "source", "bystander"),
  },
  step: {},
} as const;

function createWardingBondDriver() {
  return defineDriver(driverSchema, () => {
    let session: BattleRuntimeSession | undefined;
    const current = () => {
      if (session === undefined) throw new Error("Expected an opened battle.");
      return session;
    };
    return {
      init: (opening) => {
        session = openedBattle(opening);
      },
      doDamageWard: ({ incomingDamage }) => {
        session = afterPoisonSprayOnWard(current(), incomingDamage);
      },
      doMeasureDistance: ({ distanceFeet }) => {
        session = afterDistanceMeasured(current(), distanceFeet);
      },
      doRivalCast: ({ target }) => {
        session = afterWardingBondCast(
          current(),
          rivalId,
          RIVAL_TARGET_IDS[target],
        );
      },
      step: () => {},
      getState: () => projection(current()),
    };
  });
}

function openedBattle(opening: Opening): BattleRuntimeSession {
  const battle = spellBattle({
    preparedSpells: [spellRecord(wardingBondId)],
    spellSlots: WARDING_BOND_SLOTS,
    casterHp: opening.sourceHitPoints,
    casterMaxHp: HIT_POINT_MAXIMUM,
    targetHp: opening.wardHitPoints,
    targetMaxHp: HIT_POINT_MAXIMUM,
    extraTargetIds: [rivalId, attackerId, bystanderId],
    extraTargetHp: opening.rivalHitPoints,
    extraTargetMaxHp: HIT_POINT_MAXIMUM,
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(poisonSprayUnitId)],
      preparedSpells: [spellRecord(wardingBondId)],
      spellSlots: WARDING_BOND_SLOTS,
    }),
  });
  return opening.bondPresent
    ? afterWardingBondCast(battle, sourceId, wardId)
    : battle;
}

function afterWardingBondCast(
  battle: BattleRuntimeSession,
  casterId: CombatantId,
  targetId: CombatantId,
): BattleRuntimeSession {
  const { session, act } = turnOffering(battle, casterId, wardingBondId);
  return settled(session, act.subject, (hole) => castFill(hole, targetId));
}

/** States about the target only the facts that the question asks for. */
function castFill(hole: BattleHole, targetId: CombatantId): BattleFill {
  if (hole.kind !== "targetChoice") throw unexpectedQuestion(hole);
  const {
    spellTargetSpatialFactRequest: asked,
    linkedEffectFactRequests: bondRequests = [],
  } = hole;
  const spellFacts: BattleTargetSpatialFact[] = [];
  if (asked !== undefined) {
    const { casterId, sourceProcedureRef } = asked;
    const about = { casterId, targetId, sourceProcedureRef };
    spellFacts.push({ kind: "spellTarget", ...about });
    if (asked.requiresKnownWillingTarget)
      spellFacts.push({ kind: "spellTargetKnownWilling", ...about });
  }
  const bondFacts = bondRequests.map((request): BattleTargetSpatialFact => {
    const { casterId, sourceProcedureRef } = request;
    const about = { casterId, targetId, sourceProcedureRef };
    return request.kind === "linkedEffectCreaturesDistance"
      ? { kind: request.kind, ...about, distanceFeet: CAST_DISTANCE_FEET }
      : { kind: request.kind, ...about };
  });
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [...spellFacts, ...bondFacts],
  };
}

function afterPoisonSprayOnWard(
  battle: BattleRuntimeSession,
  incomingDamage: number,
): BattleRuntimeSession {
  const { session, act } = turnOffering(battle, attackerId, poisonSprayUnitId);
  const roll =
    incomingDamage === 0
      ? { total: 1, naturalD20: 1 }
      : { total: 25, naturalD20: 15 };
  return settled(session, act.subject, (hole) => {
    if (hole.kind === "targetChoice")
      return spellTargetFill(hole, poisonSprayUnitId, attackerId, wardId);
    if (hole.kind === "attackRoll") {
      return attackRollFill(hole, {
        ...roll,
        ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
      });
    }
    if (hole.kind === "rolledDice")
      return damageRollFillWithGroups(hole, [[incomingDamage]]);
    throw unexpectedQuestion(hole);
  });
}

/** Without a bond the battle offers no act that asks for the distance. */
function afterDistanceMeasured(
  battle: BattleRuntimeSession,
  distanceFeet: number,
): BattleRuntimeSession {
  const act = discoverBattleActs(battle).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "linkedDefenseResistanceDamageShareSeparation",
  );
  if (act === undefined) return battle;
  const asked = submit(battle, null, act.subject, []);
  if (asked.tag !== "needsHoles")
    throw new Error(`Expected the distance question, got ${asked.tag}.`);
  const answered = submit(
    asked.resolution.session,
    asked.transaction,
    act.subject,
    [distanceFill(onlyHole(asked), distanceFeet)],
  );
  if (answered.tag === "settled") return answered.session;
  if (answered.tag !== "invalid")
    throw new Error(`Expected an answer or a refusal, got ${answered.tag}.`);
  // Within range the battle refuses the answer and the bond holds.
  const { reason, message } = answered.resolution;
  if (
    distanceFeet > CONNECTION_RANGE_FEET ||
    reason !== "invalidFill" ||
    message !== SEPARATION_NOT_SHOWN_REFUSAL
  )
    throw new Error(
      `Unexpected refusal of ${distanceFeet} feet (${reason}): ${message}`,
    );
  return answered.resolution.session;
}

function distanceFill(hole: BattleHole, distanceFeet: number): BattleFill {
  if (hole.kind !== "targetSpatialFacts" || !("linkedEffectSeparation" in hole))
    throw unexpectedQuestion(hole);
  const { casterId, targetId, sourceProcedureRef } =
    hole.linkedEffectSeparation;
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    spatialFacts: [
      {
        kind: "linkedEffectCreaturesDistance",
        casterId,
        targetId,
        sourceProcedureRef,
        distanceFeet: movementFeet(distanceFeet),
      },
    ],
  };
}

/** Ends turns until the battle offers the spell on the caster's own turn. */
function turnOffering(
  battle: BattleRuntimeSession,
  casterId: CombatantId,
  spellId: string,
): {
  readonly session: BattleRuntimeSession;
  readonly act: AvailableBattleAct;
} {
  let session = battle;
  for (let turn = 0; turn <= battle.state.combatants.size + 1; turn += 1) {
    const act =
      currentActorId(session.state) === casterId
        ? maybeSpellAct({ session, spellId })
        : undefined;
    if (act !== undefined) return { session, act };
    session = afterTurnBoundary(session);
  }
  throw new Error(`Expected ${spellId} on a turn of ${casterId}.`);
}

/** A battle that opens on a creature at 0 Hit Points first starts its turn. */
function afterTurnBoundary(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      (subject.command === "endTurn" || subject.command === "startTurn"),
  );
  if (act === undefined) throw new Error("Expected a turn to end or start.");
  return settled(session, act.subject, (hole) => {
    if (hole.kind !== "deathSavingThrow") throw unexpectedQuestion(hole);
    return deathSavingThrowFill(hole, 10);
  });
}

type SettlementInput = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Settlement = ReturnType<typeof settleBattleRuntimeTransaction>;

function submit(
  session: BattleRuntimeSession,
  transaction: SettlementInput["transaction"],
  subject: BattleSubject,
  fills: readonly BattleFill[],
): Settlement {
  return settleBattleRuntimeTransaction({
    session,
    transaction,
    operation: { kind: "ordinarySubject", subject, fills },
  });
}

/** Answers the questions the battle asks, one at a time, until it settles. */
function settled(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  answer: (hole: BattleHole) => BattleFill,
): BattleRuntimeSession {
  let result = submit(session, null, subject, []);
  while (result.tag === "needsHoles") {
    result = submit(result.resolution.session, result.transaction, subject, [
      answer(onlyHole(result)),
    ]);
  }
  if (result.tag === "settled") return result.session;
  throw new Error(
    result.tag === "invalid"
      ? `Refused: ${result.resolution.message}`
      : `Defect: ${JSON.stringify(result.issue)}`,
  );
}

function onlyHole({
  resolution,
}: Extract<Settlement, { readonly tag: "needsHoles" }>): BattleHole {
  const { frontier } = resolution.envelope;
  if (frontier.kind !== "holes" || frontier.holes.length !== 1)
    throw new Error(`Expected one question, got ${JSON.stringify(frontier)}.`);
  return frontier.holes[0];
}

const unexpectedQuestion = ({ kind }: BattleHole) =>
  new Error(`Unexpected question: ${kind}.`);

type Projection = {
  readonly sourceHitPoints: number;
  readonly rivalHitPoints: number;
  readonly wardHitPoints: number;
  /** Whose bonds the ward has, one entry for each. */
  readonly wardBondCasters: readonly CombatantId[];
};

function projection({ state }: BattleRuntimeSession): Projection {
  const hitPoints = (id: CombatantId) => Number(requireCombatant(state, id).hp);
  return {
    sourceHitPoints: hitPoints(sourceId),
    rivalHitPoints: hitPoints(rivalId),
    wardHitPoints: hitPoints(wardId),
    wardBondCasters: requireCombatant(state, wardId).activeEffects.flatMap(
      (effect) =>
        effect.kind === "linkedDefenseResistanceDamageShare"
          ? [effect.sourceCombatantId]
          : [],
    ),
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const int = (field: string) => numberFromQuintInt(state[field], field);
  return {
    sourceHitPoints: int("qSourceHitPoints"),
    rivalHitPoints: int("qRivalHitPoints"),
    wardHitPoints: int("qWardHitPoints"),
    wardBondCasters: [
      ...(booleanField(state, "qSourceBondPresent") ? [sourceId] : []),
      ...(booleanField(state, "qRivalBondPresent") ? [rivalId] : []),
    ],
  };
}

const bonded = (hitPoints: Partial<Opening> = {}) =>
  openedBattle({
    sourceHitPoints: 12,
    rivalHitPoints: 12,
    wardHitPoints: 12,
    bondPresent: true,
    ...hitPoints,
  });

describe("Warding Bond damage-sharing MBT parity", () => {
  it("deals the source the damage the ward takes after Resistance", () => {
    expect(projection(afterPoisonSprayOnWard(bonded(), 9))).toEqual({
      sourceHitPoints: 8,
      rivalHitPoints: 12,
      wardHitPoints: 8,
      wardBondCasters: [sourceId],
    });
  });

  it("neither halves nor shares damage without a bond", () => {
    const unbonded = bonded({ bondPresent: false });
    expect(projection(afterPoisonSprayOnWard(unbonded, 9))).toEqual({
      sourceHitPoints: 12,
      rivalHitPoints: 12,
      wardHitPoints: 3,
      wardBondCasters: [],
    });
  });

  it("ends when the shared damage drops the source to 0 Hit Points", () => {
    const dropped = afterPoisonSprayOnWard(bonded({ sourceHitPoints: 4 }), 9);
    expect(projection(dropped)).toMatchObject({
      sourceHitPoints: 0,
      wardHitPoints: 8,
      wardBondCasters: [],
    });
  });

  it("stays when the damage drops the ward to 0 Hit Points", () => {
    const dropped = afterPoisonSprayOnWard(bonded({ wardHitPoints: 4 }), 9);
    expect(projection(dropped)).toMatchObject({
      sourceHitPoints: 8,
      wardHitPoints: 0,
      wardBondCasters: [sourceId],
    });
  });

  it.each([
    [60, [sourceId]],
    [61, []],
  ])("at %i feet apart leaves the bonds %j", (distanceFeet, casters) => {
    const measured = afterDistanceMeasured(bonded(), distanceFeet);
    expect(projection(measured).wardBondCasters).toEqual(casters);
  });

  it.each<[RivalTarget, readonly CombatantId[]]>([
    ["ward", [rivalId]],
    ["source", []],
    ["bystander", [sourceId]],
  ])(
    "after a rival casts it on the %s leaves the bonds %j",
    (target, casters) => {
      const recast = afterWardingBondCast(
        bonded(),
        rivalId,
        RIVAL_TARGET_IDS[target],
      );
      expect(projection(recast).wardBondCasters).toEqual(casters);
    },
  );

  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-warding-bond-damage-sharing.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createWardingBondDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(MAX_STEPS),
        stateCheck: stateCheck(quintProjection, (runtime, quint) => {
          expect(runtime).toEqual(quint);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
