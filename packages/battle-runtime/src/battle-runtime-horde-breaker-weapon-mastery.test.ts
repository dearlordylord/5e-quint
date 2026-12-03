// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-mastery-slow
import { expect, test } from "vitest";
import { Result } from "effect";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
} from "./battle-runtime-transaction.ts";
import type {
  BattleFill,
  BattleWeaponMasteryDamageOutcome,
} from "./battle-state-execution.ts";
import { battleObjectId } from "./identity.ts";
import {
  HORDE_HIT,
  hordeBreakerWeaponAttack,
  primaryWeaponAttackWithHordeBreaker,
} from "./horde-breaker-weapon-mastery.test-support.ts";
import { combatantConditions } from "./active-effect/condition-ledger.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  damageRollFillWithGroups,
  goblinId,
  hasCondition,
  interruptDecisionFill,
  reactionModifierChoice,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  rolledDiceGroup,
  savingThrowOutcomeFill,
  skeletonId,
  targetFill,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  wizardId,
} from "./battle-runtime.test-support.ts";

test("a Greataxe miss offers Horde Breaker and the follow-up hit enables Cleave", () => {
  const { resolve, subject, targetedHorde } = hordeBreakerWeaponAttack({
    weaponId: "weapon_greataxe",
    masteryId: "mastery_cleave",
  });
  const roll = requireHole(resolve(targetedHorde), "attackRoll");
  const hit = [...targetedHorde, attackRollFill(roll, HORDE_HIT)];
  const damage = requireHole(resolve(hit), "rolledDice");
  const hordeDamage = [...hit, damageRollFillWithGroups(damage, [[2]])];
  const cleave = requireHole(resolve(hordeDamage), "unitFeatureDecision");
  expect(cleave.label).toBe("Use Cleave");
  expect(
    resolve([
      ...targetedHorde,
      attackRollFill(roll, { total: 1, naturalD20: 1 }),
      unitFeatureDecisionFill(cleave, "use"),
    ]),
  ).toMatchObject({
    tag: "invalid",
    message: "Cleave fills require an eligible Horde Breaker hit.",
  });
  const use = [...hordeDamage, unitFeatureDecisionFill(cleave, "use")];
  const target = requireHole(resolve(use), "targetChoice");
  expect(target.choices).toContain(wizardId);
  expect(target.choices).not.toContain(skeletonId);
  const targetSelection = attackExecutionSelectionForSubjectForTest(subject);
  const adjacentTo = (firstTargetId: typeof skeletonId) =>
    targetFill(target, wizardId, [
      attackTargetSpatialFact(subject.actorId, wizardId, targetSelection),
      {
        kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
        attackerId: subject.actorId,
        firstTargetId,
        secondTargetId: wizardId,
      },
    ]);
  expect(resolve([...use, adjacentTo(goblinId)])).toMatchObject({
    tag: "invalid",
  });
  const targetedCleave = [...use, adjacentTo(skeletonId)];
  const cleaveRoll = requireHole(resolve(targetedCleave), "attackRoll");
  const cleaveHit = [...targetedCleave, attackRollFill(cleaveRoll, HORDE_HIT)];
  const cleaveDamage = requireHole(resolve(cleaveHit), "rolledDice");
  const complete = requireResolved(
    resolve([...cleaveHit, damageRollFillWithGroups(cleaveDamage, [[2]])]),
  );
  expect(
    complete.state.currentTurnResources
      .weaponMasteryCleaveAttackersUsedThisTurn,
  ).toEqual([subject.actorId]);
  expect(
    complete.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
  ).toHaveLength(1);
});

test("a saved Horde Breaker hit enables Cleave after a Reaction prevents all damage", () => {
  const { session, subject, resolve, targetedHorde } = hordeBreakerWeaponAttack(
    {
      weaponId: "weapon_greataxe",
      masteryId: "mastery_cleave",
      reaction: true,
    },
  );
  const roll = requireHole(resolve(targetedHorde), "attackRoll");
  const hit = [...targetedHorde, attackRollFill(roll, HORDE_HIT)];
  const damage = requireHole(resolve(hit), "rolledDice");
  const attackFills = [...hit, damageRollFillWithGroups(damage, [[1]])];
  const reopen = (
    current: typeof session,
    transaction: BattlePendingTransaction | null,
  ) => {
    const archive = retainBattleRuntimeContinuation(current, transaction);
    if (Result.isFailure(archive)) throw new Error(archive.failure);
    const restored = restoreBattleRuntimeContinuation(archive.success);
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    return restored.success;
  };
  let currentSession = session;
  let transaction: BattlePendingTransaction | null = null;
  for (const fill of attackFills) {
    const result = settleBattleRuntimeTransaction({
      session: currentSession,
      transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
    if (result.tag !== "needsHoles")
      throw new Error("Expected the Horde Breaker transaction to remain open.");
    currentSession = result.resolution.session;
    transaction = result.transaction;
  }
  const saved = reopen(currentSession, transaction);
  const frontier = battleFrontierInterruptDecisionForState(saved.session.state);
  if (frontier === null || frontier.trigger !== "attackDamage")
    throw new Error("Expected the saved Horde Breaker damage Reaction.");
  const reduction = reactionModifierChoice(
    frontier.choices,
    "Cutting Words",
    "damageRollReduction",
  );
  const [reductionHole] = reduction.initialHoles;
  if (reductionHole === undefined)
    throw new Error("Expected the reduction roll.");
  const resumed = settleBattleRuntimeTransaction({
    ...saved,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(frontier.decisionHole, {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: reduction.modifier.procedureRef,
          modifierKind: "damageRollReduction",
          fills: [
            {
              kind: "rolledDice",
              holeId: reductionHole.holeId,
              value: [rolledDiceGroup([6])],
            },
          ],
        },
      }),
    },
  });
  if (
    resumed.tag !== "needsHoles" ||
    resumed.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected Cleave after zero damage.");
  const cleave = resumed.resolution.envelope.frontier.holes.find(
    (hole) => hole.kind === "unitFeatureDecision",
  );
  expect(cleave?.label).toBe("Use Cleave");
  if (cleave === undefined) throw new Error("Expected the Cleave decision.");
  const pending = reopen(resumed.resolution.session, resumed.transaction);
  const settled = settleBattleRuntimeTransaction({
    ...pending,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [unitFeatureDecisionFill(cleave, "decline")],
    },
  });
  if (settled.tag !== "settled")
    throw new Error("Expected Cleave decline to settle.");
  expect(settled.session.state.combatants.get(skeletonId)?.hp).toBe(10);
  expect(
    settled.session.state.currentTurnResources
      .huntersPreyHordeBreakerUsedThisTurn,
  ).toHaveLength(1);
  expect(
    settled.session.state.currentTurnResources
      .weaponMasteryCleaveAttackersUsedThisTurn,
  ).toEqual([]);
});

test.each(["use", "decline"] as const)(
  "a primary Greataxe hit follows Cleave %s with Horde Breaker",
  (choice) => {
    const { resolve, subject, selection, beforePrimary, primaryRoll } =
      primaryWeaponAttackWithHordeBreaker({
        weaponId: "weapon_greataxe",
        masteryId: "mastery_cleave",
      });
    const primaryHit = [
      ...beforePrimary,
      attackRollFill(primaryRoll, HORDE_HIT),
    ];
    const damage = requireHole(resolve(primaryHit), "rolledDice");
    const firstDamage = [
      ...primaryHit,
      damageRollFillWithGroups(damage, [[2]]),
    ];
    const cleave = requireHole(resolve(firstDamage), "unitFeatureDecision");
    expect(cleave.label).toBe("Use Cleave");
    const decided = [...firstDamage, unitFeatureDecisionFill(cleave, choice)];
    const afterCleave =
      choice === "decline"
        ? resolve(decided)
        : (() => {
            const target = requireHole(resolve(decided), "targetChoice");
            const targeted = [
              ...decided,
              targetFill(target, wizardId, [
                attackTargetSpatialFact(subject.actorId, wizardId, selection),
                {
                  kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
                  attackerId: subject.actorId,
                  firstTargetId: goblinId,
                  secondTargetId: wizardId,
                },
              ]),
            ];
            const roll = requireHole(resolve(targeted), "attackRoll");
            const hit = [...targeted, attackRollFill(roll, HORDE_HIT)];
            const damage = requireHole(resolve(hit), "rolledDice");
            return resolve([...hit, damageRollFillWithGroups(damage, [[2]])]);
          })();
    expect(requireHole(afterCleave, "unitFeatureDecision").label).toBe(
      "Use Horde Breaker",
    );
  },
);

test("Horde Breaker uses its own Tactical Master choice and the shared Slow damage outcome", () => {
  const {
    resolve,
    subject,
    beforePrimary,
    primaryRoll,
    hordeStart,
    targetedHorde,
  } = hordeBreakerWeaponAttack({
    weaponId: "weapon_club",
    masteryId: "mastery_slow",
    tactical: true,
  });
  const tactical = requireHole(resolve(targetedHorde), "unitFeatureDecision");
  expect(tactical.label).toBe("Tactical Master mastery replacement");
  expect(tactical.holeId).not.toBe(beforePrimary[1]?.holeId);
  const tacticalDecline = unitFeatureDecisionFill(tactical, "decline");
  expect(resolve([...hordeStart, tacticalDecline])).toMatchObject({
    tag: "invalid",
  });
  const qualified = [...targetedHorde, tacticalDecline];
  const roll = requireHole(resolve(qualified), "attackRoll");
  expect(roll.holeId).not.toBe(primaryRoll.holeId);
  const hit = [...qualified, attackRollFill(roll, HORDE_HIT)];
  const damage = requireHole(resolve(hit), "rolledDice");
  const pending = resolve([...hit, damageRollFillWithGroups(damage, [[1]])]);
  const slow = requireHole(pending, "triggeredUseDecision");
  expect(slow).toMatchObject({
    label: "Use Slow",
    point: { attackRollHoleId: roll.holeId, outcome: "attackDamageDealt" },
  });
  expect(pending.state.combatants.get(goblinId)?.hp).toBe(10);
  expect(pending.state.combatants.get(skeletonId)?.hp).toBe(6);
  expect(
    resolve([...targetedHorde, triggeredUseDecisionFill(slow, "use")]),
  ).toMatchObject({ tag: "invalid" });
  const answer = (choice: "use" | "decline") =>
    requireResolved(
      resolveBattleSubject({
        state: pending.state,
        subject,
        fills: [triggeredUseDecisionFill(slow, choice)],
      }),
    );
  expect(
    answer("use").state.combatants.get(skeletonId)?.activeEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "speedModifier",
      overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
    }),
  );
  const declined = answer("decline");
  expect(declined.state.combatants.get(skeletonId)?.activeEffects).toEqual([]);
  expect(declined.state.combatants.get(skeletonId)?.hp).toBe(6);
  expect(
    declined.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
  ).toHaveLength(1);
});

test("Horde Breaker offers Topple at its own hit and rejects the use on a miss", () => {
  const { resolve, targetedHorde } = hordeBreakerWeaponAttack({
    weaponId: "weapon_quarterstaff",
    masteryId: "mastery_topple",
  });
  const roll = requireHole(resolve(targetedHorde), "attackRoll");
  const hit = [...targetedHorde, attackRollFill(roll, HORDE_HIT)];
  const topple = requireHole(resolve(hit), "triggeredUseDecision");
  expect(topple).toMatchObject({
    label: "Use Topple",
    point: { attackRollHoleId: roll.holeId, outcome: "attackHit" },
  });
  const use = triggeredUseDecisionFill(topple, "use");
  expect(resolve([...targetedHorde, use])).toMatchObject({ tag: "invalid" });
  expect(
    resolve([
      ...targetedHorde,
      attackRollFill(roll, { total: 1, naturalD20: 1 }),
      use,
    ]),
  ).toMatchObject({ tag: "invalid" });
  const save = requireHole(resolve([...hit, use]), "savingThrowOutcome");
  const failedSave = savingThrowOutcomeFill(save, [
    { targetId: skeletonId, succeeded: false, withoutRoll: true },
  ]);
  const prefix = [...hit, use, failedSave];
  const damage = requireHole(resolve(prefix), "rolledDice");
  const applied = requireResolved(
    resolve([...prefix, damageRollFillWithGroups(damage, [[1]])]),
  );
  const toppled = applied.state.combatants.get(skeletonId);
  if (toppled === undefined)
    throw new Error("Expected the Horde Breaker target.");
  expect(hasCondition(combatantConditions(toppled), "prone")).toBe(true);
});

test("Horde Breaker retains its accepted Push across the damage Reaction", () => {
  const { resolve, targetedHorde, pushDisposition } = hordeBreakerWeaponAttack({
    weaponId: "weapon_club",
    masteryId: "mastery_slow",
    tactical: true,
    reaction: true,
    push: true,
  });
  const tactical = requireHole(resolve(targetedHorde), "unitFeatureDecision");
  const qualified = [
    ...targetedHorde,
    unitFeatureDecisionFill(tactical, "push"),
  ];
  const roll = requireHole(resolve(qualified), "attackRoll");
  const hit = [...qualified, attackRollFill(roll, HORDE_HIT)];
  const push = requireHole(resolve(hit), "triggeredUseDecision");
  expect(push).toMatchObject({
    label: "Use Push",
    point: { attackRollHoleId: roll.holeId, outcome: "attackHit" },
  });
  const prefix = [...hit, triggeredUseDecisionFill(push, "use")];
  const damage = requireHole(resolve(prefix), "rolledDice");
  const pending = resolve([...prefix, damageRollFillWithGroups(damage, [[1]])]);
  if (
    pending.tag !== "needsHoles" ||
    pending.frontier.kind !== "interruptDecision"
  )
    throw new Error(
      "Expected a damage Reaction after Horde Breaker accepts Push.",
    );
  expect(pending.frontier.trigger).toBe("attackDamage");
  expect(pending.state.combatants.get(skeletonId)?.hp).toBe(10);
  const settled = requireResolved(
    resolveBattleInterrupt({
      state: pending.state,
      fill: interruptDecisionFill(pending.frontier.decisionHole, {
        kind: "decline",
        responderId: wizardId,
      }),
    }),
  );
  expect(settled.shovePushes).toEqual([
    { targetId: skeletonId, disposition: pushDisposition },
  ]);
  expect(settled.state.combatants.get(skeletonId)?.hp).toBe(6);
});

test("Horde Breaker restores the pending Slow choice with its paid attack and same damage", () => {
  const { resolve, session, subject, targetedHorde } = hordeBreakerWeaponAttack(
    {
      weaponId: "weapon_club",
      masteryId: "mastery_slow",
      reaction: true,
    },
  );
  const roll = requireHole(resolve(targetedHorde), "attackRoll");
  const hit = [...targetedHorde, attackRollFill(roll, HORDE_HIT)];
  const damage = requireHole(resolve(hit), "rolledDice");
  const attackFills = [...hit, damageRollFillWithGroups(damage, [[1]])];
  let currentSession = session;
  let transaction: BattlePendingTransaction | null = null;
  for (const fill of attackFills) {
    const result = settleBattleRuntimeTransaction({
      session: currentSession,
      transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
    if (result.tag !== "needsHoles")
      throw new Error("Expected the Horde Breaker transaction to remain open.");
    currentSession = result.resolution.session;
    transaction = result.transaction;
  }
  const frontier = battleFrontierInterruptDecisionForState(
    currentSession.state,
  );
  if (frontier === null) throw new Error("Expected a damage Reaction.");
  expect(frontier.trigger).toBe("attackDamage");
  const interrupted = retainBattleRuntimeContinuation(
    currentSession,
    transaction,
  );
  if (Result.isFailure(interrupted)) throw new Error(interrupted.failure);
  const reopened = restoreBattleRuntimeContinuation(interrupted.success);
  if (Result.isFailure(reopened)) throw new Error(reopened.failure);
  const reopenedFrontier = battleFrontierInterruptDecisionForState(
    reopened.success.session.state,
  );
  if (reopenedFrontier === null)
    throw new Error("Expected the saved damage Reaction.");
  const pending = settleBattleRuntimeTransaction({
    ...reopened.success,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(reopenedFrontier.decisionHole, {
        kind: "decline",
        responderId: wizardId,
      }),
    },
  });
  if (pending.tag !== "needsHoles")
    throw new Error("Expected Slow after Horde Breaker damage.");
  const { session: resumed, envelope } = pending.resolution;
  if (envelope.frontier.kind !== "holes")
    throw new Error("Expected a durable Slow choice.");
  const slow = envelope.frontier.holes.find(
    (hole) => hole.kind === "triggeredUseDecision",
  );
  if (slow === undefined) throw new Error("Expected the Slow decision.");
  expect(slow.point).toEqual({
    attackRollHoleId: roll.holeId,
    outcome: "attackDamageDealt",
  });
  expect(resumed.state.combatants.get(skeletonId)?.hp).toBe(6);
  const archive = retainBattleRuntimeContinuation(resumed, pending.transaction);
  if (Result.isFailure(archive)) throw new Error(archive.failure);
  const retained = archive.success;
  const restored = restoreBattleRuntimeContinuation(retained);
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  type HordeSource = Extract<
    BattleWeaponMasteryDamageOutcome,
    { readonly grantedBy: "additionalWeaponAttack" }
  >;
  const substituteHordeSource = (
    substitute: (source: HordeSource) => HordeSource,
  ) => ({
    ...retained,
    sessions: retained.sessions.map((entry) => ({
      ...entry,
      state: {
        ...entry.state,
        interruptStack: entry.state.interruptStack.map((frame) => {
          if (frame.kind !== "attackDamageContinuationWeaponMastery")
            return frame;
          const { continuation } = frame;
          const facts = continuation.continuation;
          const source = facts.weaponMasteryDamageOutcome;
          if (source.grantedBy !== "additionalWeaponAttack") return frame;
          return {
            ...frame,
            continuation: {
              ...continuation,
              continuation: {
                ...facts,
                weaponMasteryDamageOutcome: substitute(source),
              },
            },
          };
        }),
      },
    })),
  });
  expect(
    restoreBattleRuntimeContinuation(
      substituteHordeSource((source) => ({
        ...source,
        hordeBreakerProcedureRef: battleProcedureExecutionRefForTest(
          "unpaid-horde-binding",
        ),
      })),
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure:
      "Saved attack damage mastery requires its owning rolled weapon attack.",
  });
  expect(
    restoreBattleRuntimeContinuation(
      substituteHordeSource((source) => ({
        ...source,
        attack: {
          ...source.attack,
          weaponObjectId: battleObjectId("substituted-horde-weapon"),
        },
      })),
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure:
      "Saved pending Battle transaction differs from its replayed predecessor.",
  });
  const settlement = settleBattleRuntimeTransaction({
    ...restored.success,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [triggeredUseDecisionFill(slow, "use")],
    },
  });
  if (settlement.tag !== "settled")
    throw new Error("Expected restored Slow to complete.");
  expect(settlement.session.state.combatants.get(skeletonId)?.hp).toBe(6);
  expect(
    settlement.session.state.currentTurnResources
      .huntersPreyHordeBreakerUsedThisTurn,
  ).toHaveLength(1);
});

test("Horde Breaker applies authored Sap immediately to the second target", () => {
  const { resolve, targetedHorde } = hordeBreakerWeaponAttack({
    weaponId: "weapon_longsword",
    masteryId: "mastery_sap",
  });
  const roll = requireHole(resolve(targetedHorde), "attackRoll");
  const hit = [...targetedHorde, attackRollFill(roll, HORDE_HIT)];
  const damage = requireHole(resolve(hit), "rolledDice");
  const settled = requireResolved(
    resolve([...hit, damageRollFillWithGroups(damage, [[1]])]),
  );
  expect(settled.state.combatants.get(goblinId)?.activeEffects).toEqual([]);
  expect(
    settled.state.combatants.get(skeletonId)?.activeEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "nextAttackRollBySelf",
      mode: "disadvantage",
    }),
  );
});
