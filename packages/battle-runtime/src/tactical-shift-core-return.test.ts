import { Result } from "effect";
import { expect, test, vi } from "vitest";
import {
  battleActUnitPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  settleBattleRuntimeTransactionWithProcedure,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFill,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFill,
  resource,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testMovementPath,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleFrontierInterruptDecisionForState } from "./battle-session-execution.ts";
import type { BattleFill, BattleState } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { combatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import { spikeGrowthUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  movementHazardTerrainAsAsked,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const druidId = combatantId("shift-spike-druid");
const wizardId = combatantId("shift-ray-wizard");
const fighterId = combatantId("shift-fighter");
const rayImplementationId = "lab1349/tactical-shift-core-ray";

const coreRay: BattleProcedureRoute["resolve"] = ({
  input,
  interruptRouteOptions,
}) => {
  const { subject } = input;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "releaseReadiedSpell"
  ) {
    throw new Error("Expected the admitted Ready Ray.");
  }
  return resolveCoreReadiedSpell({ ...input, subject }, interruptRouteOptions);
};

function ordinary(subject: BattleSubject, ...fills: BattleFill[]) {
  return { kind: "ordinarySubject" as const, subject, fills };
}

function requireSettled(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "settled") {
    throw new Error(
      `Expected the act to settle, got ${result.tag}: ${result.resolution.tag === "invalid" ? result.resolution.message : ""}`,
    );
  }
  return result;
}

function act(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  ...fills: BattleFill[]
) {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: ordinary(subject, ...fills),
  });
}

function answer(
  pending: BattleRuntimeTransactionResult,
  subject: BattleSubject,
  ...fills: BattleFill[]
) {
  return settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(pending),
    operation: ordinary(subject, ...fills),
  });
}

function endTurn(session: BattleRuntimeSession, actorId: typeof fighterId) {
  const end = findAct(session, {
    tag: "runtimeCommand",
    command: "endTurn",
    actorId,
  });
  return requireSettled(act(session, end.subject)).session;
}

function secondWindUses(session: BattleRuntimeSession) {
  const fighter = requireCombatant(session.state, fighterId);
  const pool = session.context.characters
    .get(fighterId)
    ?.resourceOwnership.find(({ unit }) => unit.id === "fighter_second_wind");
  if (fighter.origin.kind !== "character" || pool === undefined) {
    throw new Error("Expected the Fighter's Second Wind.");
  }
  return fighter.origin.resources.find(
    ({ resourcePoolRef }) => resourcePoolRef === pool.resourcePoolRef,
  )?.usesRemaining;
}

function startFighterTurn() {
  const initial = startBattleSessionRight({
    battleId: battleId("tactical-shift-spike-core-ray"),
    combatants: [
      characterSeed({
        combatantId: druidId,
        displayName: "Druid",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "druid", level: 3 }],
        d20Statistics: testCharacterD20Statistics({ wis: 16 }),
        spellcasting: wizardSpellcasting({
          className: "druid",
          cantrips: [],
          preparedSpells: [spellRecord(spikeGrowthUnitId)],
          spellSlots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 2 },
          ],
        }),
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 15,
        attack: null,
        classLevels: [{ className: "wizard", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ int: 16 }),
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Fighter",
        initiative: 10,
        attack: null,
        classLevels: [{ className: "fighter", level: 5 }],
        currentHp: 22,
        maxHp: 40,
        resources: [resource()],
        characterUnitRefs: [
          supportedBattleUnitRef(
            unitLibrary.requireUnit("fighter_tactical_shift"),
          ),
        ],
      }),
    ],
  });
  const cast = spellAct({
    session: initial,
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  const grown = requireSettled(
    act(
      initial,
      cast.subject,
      spikeGrowthAreaFill(findHole(cast.initialHoles, "spellAreaChoice")),
    ),
  );
  const wizardTurn = endTurn(grown.session, druidId);
  // The Wizard sees the thorns injure the Fighter.
  const ready = findAct(wizardTurn, {
    tag: "actionSpell",
    actorId: wizardId,
    invocation: cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    mode: { tag: "ready", trigger: "afterDamage" },
  });
  const readied = requireSettled(act(wizardTurn, ready.subject));
  const session = endTurn(readied.session, wizardId);
  expect(snapshotBattle(session.state).currentActorId).toBe(fighterId);
  expect(secondWindUses(session)).toBe(3);
  expect(
    requireCombatant(session.state, wizardId).concentration,
  ).not.toBeNull();
  const druid = requireCombatant(session.state, druidId);
  const spike = druid.activeEffects.find(
    (effect) =>
      effect.kind === "areaMovementDistanceDamage" &&
      effect.sourceProcedureRef === cast.subject.procedureRef,
  );
  if (spike?.kind !== "areaMovementDistanceDamage") {
    throw new Error("Expected the area from the Druid's actual cast.");
  }
  expect(druid.concentration).not.toBeNull();
  return { session, spike };
}

function fighterState(state: BattleState) {
  const fighter = requireCombatant(state, fighterId);
  return {
    hp: fighter.hp,
    movementSpentFeet: fighter.movementSpentFeet,
    speed: effectiveWalkSpeed(state, fighter),
  };
}

function openSpikeRoll({
  session,
  spike,
}: ReturnType<typeof startFighterTurn>) {
  const secondWind = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      battleActUnitPresentation(candidate)?.unitId === "fighter_second_wind",
  );
  if (secondWind === undefined)
    throw new Error("Expected offered Second Wind.");
  const { subject, initialHoles } = secondWind;
  const healing = act(
    session,
    subject,
    damageRollFill(findHole(initialHoles, "rolledDice"), 3),
  );
  const use = answer(
    healing,
    subject,
    unitFeatureDecisionFill(
      transactionHoleForTest(healing, "unitFeatureDecision"),
      "use",
    ),
  );
  const order = answer(
    use,
    subject,
    unitFeatureDecisionFill(
      transactionHoleForTest(use, "unitFeatureDecision"),
      "moveFirst",
    ),
  );
  const movement = transactionHoleForTest(order, "movement");
  expect(movement.movementBudgetFeet).toBe(15);
  const moved = answer(
    order,
    subject,
    movementFill(movement, {
      path: testMovementPath({
        distanceFeet: 5,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: movementHazardTerrainAsAsked(movement, {
        areaId: spike.areaId,
        damageDistanceFeet: 5,
      }),
    }),
  );
  const spikeRoll = transactionHoleForTest(moved, "rolledDice");
  expect(spikeRoll).toMatchObject({
    critical: false,
    areaMovementDistanceDamage: {
      targetId: fighterId,
      sourceCombatantId: druidId,
      areaId: spike.areaId,
      distanceFeet: 5,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
    },
  });
  expect(fighterState(moved.resolution.session.state)).toEqual({
    hp: 22,
    movementSpentFeet: 0,
    speed: 30,
  });
  return answer(moved, subject, damageRollFillWithGroups(spikeRoll, [[2, 2]]));
}

test("a restored Core Ray returns to the pending Tactical Shift healing after Spike Growth damage", () => {
  const spikeDamage = openSpikeRoll(startFighterTurn());
  const state = spikeDamage.resolution.session.state;
  const frame = currentInterruptCheckpoint(state);
  expect({
    tag: spikeDamage.tag,
    frontier: spikeDamage.resolution.envelope.frontier.kind,
    trigger: frame?.trigger ?? null,
    ...fighterState(state),
  }).toEqual({
    tag: "needsHoles",
    frontier: "interruptDecision",
    trigger: "afterDamage",
    hp: 18,
    movementSpentFeet: 0,
    speed: 30,
  });
  expect(frame).toMatchObject({
    damageResult: {
      sourceId: druidId,
      targetId: fighterId,
      amount: 4,
      hpLoss: 4,
    },
  });
  expect(frame).not.toHaveProperty("damageResult.hit");
  expect(snapshotBattle(state).turn.bonusActionQuotaAvailable).toBe(false);
  expect(secondWindUses(spikeDamage.resolution.session)).toBe(2);
  const decision = battleFrontierInterruptDecisionForState(state);
  const choice = decision?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "releaseReadiedSpell" &&
      candidate.subject.readiedSpellCasterId === wizardId,
  );
  if (
    decision?.trigger !== "afterDamage" ||
    choice?.kind !== "nestedProcedure"
  ) {
    throw new Error(
      "Expected the Wizard's admitted damage-triggered Ready Ray.",
    );
  }
  const ray = choice.subject;
  if (ray.tag !== "runtimeCommand" || ray.command !== "releaseReadiedSpell") {
    throw new Error("Expected the offered Ready Ray subject.");
  }
  const resolve = vi.fn(coreRay);
  const release = settleBattleRuntimeTransactionWithProcedure({
    ...transactionNextAnswerForTest(spikeDamage),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: ray.procedureRef,
          fills: [],
        },
      }),
    },
    procedure: { subject: ray, implementationId: rayImplementationId, resolve },
  });
  const target = transactionHoleForTest(release, "targetChoice");
  const targeted = answer(
    release,
    ray,
    spellTargetFill(target, "ray_of_frost", wizardId, fighterId),
  );
  const attack = transactionHoleForTest(targeted, "attackRoll");
  expect(resolve).toHaveBeenCalled();
  const pending = transactionNextAnswerForTest(targeted);
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      new Map([[rayImplementationId, resolve]]),
    ),
  );
  if (restored.transaction === null)
    throw new Error("Expected a pending Ray after restore.");
  expect(restored.session.state).toEqual(pending.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(
      restored.transaction,
      restored.session,
    ),
  ).toEqual({ tag: "valid", envelope: targeted.resolution.envelope });
  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: ordinary(
      ray,
      attackRollFill(attack, { total: 15.5, naturalD20: 15 }),
    ),
  });
  if (refused.tag !== "invalid" || refused.transaction === null) {
    throw new Error(
      `Expected the bad Ray roll to leave a retry, got ${refused.tag}.`,
    );
  }
  expect(refused.resolution.session.state).toEqual(restored.session.state);
  expect(
    battlePendingTransactionEnvelopeForSession(
      refused.transaction,
      refused.resolution.session,
    ),
  ).toEqual({ tag: "valid", envelope: targeted.resolution.envelope });
  resolve.mockClear();
  const rolled = settleBattleRuntimeTransaction({
    session: refused.resolution.session,
    transaction: refused.transaction,
    operation: ordinary(
      ray,
      attackRollFill(attack, {
        total: 15 + Number(attack.attackBonus),
        naturalD20: 15,
      }),
    ),
  });
  expect(resolve).toHaveBeenCalled();
  expect({
    tag: rolled.tag,
    frontier: rolled.resolution.envelope.frontier.kind,
    ...fighterState(rolled.resolution.session.state),
  }).toEqual({
    tag: "needsHoles",
    frontier: "holes",
    hp: 18,
    movementSpentFeet: 0,
    speed: 30,
  });
  const rayDamage = transactionHoleForTest(rolled, "rolledDice");
  const settled = requireSettled(
    answer(rolled, ray, damageRollFill(rayDamage, 3)),
  );
  const final = settled.session;
  expect(fighterState(final.state)).toEqual({
    hp: 23,
    movementSpentFeet: 0,
    speed: 20,
  });
  expect(settled.resolution.movements).toEqual([
    expect.objectContaining({ moverId: fighterId, movementCostFeet: 10 }),
  ]);
  expect(snapshotBattle(final.state).turn.bonusActionQuotaAvailable).toBe(
    false,
  );
  expect(secondWindUses(final)).toBe(2);
  expect(final.state.interruptStack).toEqual([]);
  const wizard = requireCombatant(final.state, wizardId);
  expect(wizard).toMatchObject({
    reactionAvailable: false,
    concentration: null,
  });
  expect(final.state.readiedSpells.has(wizardId)).toBe(false);
  expect(requireCombatant(final.state, druidId).concentration).not.toBeNull();
  expect(
    findAct(final, {
      tag: "runtimeCommand",
      command: "move",
      actorId: fighterId,
    }).initialHoles,
  ).toContainEqual(
    expect.objectContaining({ kind: "movement", movementBudgetFeet: 20 }),
  );
  const ended = endTurn(final, fighterId);
  expect(snapshotBattle(ended.state).currentActorId).toBe(druidId);
  expect(fighterState(ended.state)).toMatchObject({ hp: 23, speed: 20 });
  expect(secondWindUses(ended)).toBe(2);
});

test("an ordinary Move through Spike Growth offers the Wizard's readied Ray", () => {
  const { session, spike } = startFighterTurn();
  const { subject, initialHoles } = findAct(session, {
    tag: "runtimeCommand",
    command: "move",
    actorId: fighterId,
  });
  const movement = findHole(initialHoles, "movement");
  expect(movement.movementBudgetFeet).toBe(30);
  const moved = act(
    session,
    subject,
    movementFill(movement, {
      path: testMovementPath({
        distanceFeet: 5,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: movementHazardTerrainAsAsked(movement, {
        areaId: spike.areaId,
        damageDistanceFeet: 5,
      }),
    }),
  );
  const spikeRoll = transactionHoleForTest(moved, "rolledDice");
  expect(spikeRoll.areaMovementDistanceDamage).toMatchObject({
    targetId: fighterId,
    sourceCombatantId: druidId,
    areaId: spike.areaId,
    distanceFeet: 5,
    damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
  });
  const damaged = answer(
    moved,
    subject,
    damageRollFillWithGroups(spikeRoll, [[2, 2]]),
  );
  const state = damaged.resolution.session.state;
  const frame = currentInterruptCheckpoint(state);
  expect({
    tag: damaged.tag,
    frontier: damaged.resolution.envelope.frontier.kind,
    trigger: frame?.trigger ?? null,
    ...fighterState(state),
  }).toMatchObject({
    tag: "needsHoles",
    frontier: "interruptDecision",
    trigger: "afterDamage",
    hp: 18,
    speed: 30,
  });
  expect(frame?.damageResult).toMatchObject({
    sourceId: druidId,
    targetId: fighterId,
    amount: 4,
    hpLoss: 4,
  });
  expect(frame).not.toHaveProperty("damageResult.hit");
  expect(battleFrontierInterruptDecisionForState(state)?.choices).toContainEqual(
    expect.objectContaining({
      kind: "nestedProcedure",
      subject: expect.objectContaining({
        tag: "runtimeCommand",
        command: "releaseReadiedSpell",
        readiedSpellCasterId: wizardId,
      }),
    }),
  );
});
