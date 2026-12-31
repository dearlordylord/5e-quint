// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.touch-healing-pool
// Lay On Hands, SRD 5.2.1 classes.md: "As a Bonus Action, you can touch a
// creature (which could be yourself) and draw power from the pool of healing
// to restore a number of Hit Points to that creature, up to the maximum amount
// remaining in the pool."
import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { resourceCount, type Condition } from "@dnd/shared/types";
import * as Result from "effect/Result";
import {
  characterBattleResourceIsPointPool,
  spendCharacterPointPoolResource,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  CharacterBattleCreatureState,
  UnitFeatureBattleResolutionInput,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { applyHpHealing, hitPointRegainPrevented } from "./damage-apply.ts";
import { effectiveHitPointMaximum } from "./hit-point-maximum.ts";
import { livingCombatantIdsReachableBy } from "./enclosing-barrier.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { battleAfterConditionRemoval } from "./spell-condition-effects-helpers.ts";
import {
  healingPoolTouchHole,
  healingPoolTouchHoleId,
  type MechanicalUnitFeature,
} from "./unit-feature-discovery.ts";

type HealingPoolTouchFill = Extract<
  BattleFill,
  { readonly kind: "healingPoolTouch" }
>;

export function resolveTouchHealingPoolUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: MechanicalUnitFeature<"touchHealingPool">,
): BattleResolutionResult {
  const spentBonusAction = spendActivationResource(
    input.state.currentTurnResources,
    { kind: "bonusAction" },
  );
  if (
    !characterBattleResourceIsPointPool(resource) ||
    resource.pointsRemaining <= 0 ||
    Result.isFailure(spentBonusAction)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Lay On Hands is no longer available for the current actor.",
    );
  }
  const fill = healingPoolTouchFill(input.fills, input.subject.procedureRef);
  if (fill.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", fill.message);
  }
  if (fill.value === undefined) {
    return needsHolesResult(input.state, input.subject, [
      healingPoolTouchHole(
        input.state,
        actor.combatantId,
        resource,
        input.subject.procedureRef,
        unitFeature,
      ),
    ]);
  }
  const touch = fill.value;
  const issue = healingPoolTouchIssue({
    state: input.state,
    actor,
    sourceProcedureRef: input.subject.procedureRef,
    pointsRemaining: Number(resource.pointsRemaining),
    unitFeature,
    fill: touch,
  });
  if (issue.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", issue.message);
  }
  const spentPoints = spendCharacterPointPoolResource({
    resource,
    points: resourceCount(issue.points),
  });
  /* v8 ignore start -- @preserve -- The touch was checked against the points left just above. */
  if (Result.isFailure(spentPoints)) {
    return invalidResult(
      input.state,
      "invalidFill",
      spentPoints.failure.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const nextActor: BattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === resource.resourcePoolRef
          ? spentPoints.success
          : candidate,
      ),
    },
  };
  const afterSpend: BattleState = {
    ...input.state,
    currentTurnResources: spentBonusAction.success,
    combatants: new Map(input.state.combatants).set(
      actor.combatantId,
      nextActor,
    ),
  };
  return resolvedResult(healingPoolTouchApplied(afterSpend, touch.value));
}

function healingPoolTouchApplied(
  state: BattleState,
  touch: HealingPoolTouchFill["value"],
): BattleState {
  const cleansed = healingPoolTouchConditionsEnded(state, touch);
  const target = cleansed.combatants.get(touch.targetId);
  /* v8 ignore start -- @preserve -- The target was checked to be in the battle above. */
  if (target === undefined) return state;
  /* v8 ignore stop -- @preserve */
  return {
    ...cleansed,
    combatants: new Map(cleansed.combatants).set(
      touch.targetId,
      applyHpHealing(cleansed, target, Number(touch.hitPoints)),
    ),
  };
}

/**
 * The battle once the touch has ended its conditions, before it heals. The
 * player whose turn it is orders the two (rules-glossary.md, "Simultaneous
 * Effects"), so a Poisoned that stops healing ends first (Bearded Devil).
 */
function healingPoolTouchConditionsEnded(
  state: BattleState,
  touch: HealingPoolTouchFill["value"],
): BattleState {
  return touch.removeConditions.reduce(
    (current, condition) =>
      battleAfterConditionRemoval(current, touch.targetId, condition),
    state,
  );
}

function healingPoolTouchFill(
  fills: readonly BattleFill[],
  procedureRef: BattleProcedureExecutionRef,
):
  | { readonly tag: "ok"; readonly value: HealingPoolTouchFill | undefined }
  | { readonly tag: "invalid"; readonly message: string } {
  let touch: HealingPoolTouchFill | undefined;
  for (const fill of fills) {
    if (
      fill.kind !== "healingPoolTouch" ||
      fill.holeId !== healingPoolTouchHoleId(procedureRef)
    ) {
      return {
        tag: "invalid",
        message: `Fill ${fill.kind} does not answer the Lay On Hands question.`,
      };
    }
    if (touch !== undefined) {
      return {
        tag: "invalid",
        message: "The Lay On Hands question was answered twice.",
      };
    }
    touch = fill;
  }
  return { tag: "ok", value: touch };
}

type TouchIssue = { readonly tag: "invalid"; readonly message: string };

/** Why the touch can't happen, or the points it spends from the pool. */
function healingPoolTouchIssue(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly pointsRemaining: number;
  readonly unitFeature: MechanicalUnitFeature<"touchHealingPool">;
  readonly fill: HealingPoolTouchFill;
}): { readonly tag: "ok"; readonly points: number } | TouchIssue {
  const target = touchedCreature(input);
  if (target.tag === "invalid") return target;
  const removals = conditionRemovalsAsked(
    input.unitFeature,
    input.fill.value.removeConditions,
  );
  if (removals.tag === "invalid") return removals;
  const points = removals.removals.reduce(
    (total, removal) => total + removal.points,
    Number(input.fill.value.hitPoints),
  );
  const issue = touchAmountIssue({
    state: input.state,
    target: target.creature,
    touch: input.fill.value,
    points,
    pointsRemaining: input.pointsRemaining,
    removals: removals.removals,
  });
  return issue ?? { tag: "ok", points };
}

/** The creature touched: the Paladin, or one the table says is within reach. */
function touchedCreature(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly unitFeature: MechanicalUnitFeature<"touchHealingPool">;
  readonly fill: HealingPoolTouchFill;
}):
  | { readonly tag: "ok"; readonly creature: BattleCreatureState }
  | TouchIssue {
  const { state, actor, unitFeature, fill } = input;
  const { targetId } = fill.value;
  const target = state.combatants.get(targetId);
  if (
    target === undefined ||
    !livingCombatantIdsReachableBy(state, actor.combatantId).includes(targetId)
  ) {
    return invalid(
      "Lay On Hands must touch a creature in this battle that isn't dead.",
    );
  }
  const withinReach =
    targetId === actor.combatantId ||
    fill.spatialFacts.some(
      (fact) =>
        fact.kind === "unitFeatureTargetWithinRange" &&
        fact.actorId === actor.combatantId &&
        fact.targetId === targetId &&
        fact.sourceProcedureRef === input.sourceProcedureRef &&
        fact.rangeFeet === unitFeature.rangeFeet,
    );
  return withinReach
    ? { tag: "ok", creature: target }
    : invalid(
        `Lay On Hands touches the creature: give the table's fact that it is within ${unitFeature.rangeFeet} feet.`,
      );
}

type ConditionRemoval = {
  readonly condition: Condition;
  readonly points: number;
};

/** The pool cost of each condition the table asks the touch to end. */
function conditionRemovalsAsked(
  unitFeature: MechanicalUnitFeature<"touchHealingPool">,
  conditions: readonly Condition[],
):
  | { readonly tag: "ok"; readonly removals: readonly ConditionRemoval[] }
  | TouchIssue {
  const removals: ConditionRemoval[] = [];
  for (const condition of conditions) {
    const removal = unitFeature.conditionRemovals.find(
      (candidate) => candidate.condition === condition,
    );
    if (removal === undefined) {
      return invalid(`Lay On Hands can't end ${conditionName(condition)}.`);
    }
    if (removals.some((chosen) => chosen.condition === condition)) {
      return invalid(
        `Lay On Hands names ${conditionName(condition)} more than once.`,
      );
    }
    removals.push({ condition, points: Number(removal.points) });
  }
  return { tag: "ok", removals };
}

function touchAmountIssue(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly touch: HealingPoolTouchFill["value"];
  readonly points: number;
  readonly pointsRemaining: number;
  readonly removals: readonly ConditionRemoval[];
}): TouchIssue | null {
  if (input.points > input.pointsRemaining) {
    return invalid(
      `This touch costs ${input.points} points, and the pool of healing has ${input.pointsRemaining} Hit Points left.`,
    );
  }
  const cleansed = healingPoolTouchConditionsEnded(input.state, input.touch);
  const hitPointsIssue = restoredHitPointsIssue(
    cleansed,
    cleansed.combatants.get(input.touch.targetId) ?? input.target,
    Number(input.touch.hitPoints),
  );
  if (hitPointsIssue !== null) return hitPointsIssue;
  const conditions = combatantConditions(input.state, input.target);
  const absent = input.removals.find(
    (removal) => !hasCondition(conditions, removal.condition),
  );
  if (absent !== undefined) {
    return invalid(`The creature isn't ${conditionName(absent.condition)}.`);
  }
  return input.points < 1
    ? invalid(
        "Lay On Hands must spend at least 1 point: restore Hit Points or end a condition.",
      )
    : null;
}

/** Restoring more Hit Points than the creature can regain would waste the pool, as the sheet's Lay On Hands refuses. */
function restoredHitPointsIssue(
  state: BattleState,
  target: BattleCreatureState,
  hitPoints: number,
): TouchIssue | null {
  if (hitPoints > 0 && hitPointRegainPrevented(state, target)) {
    return invalid(
      "The creature can't regain Hit Points now, so Lay On Hands can restore none.",
    );
  }
  const missing = Number(effectiveHitPointMaximum(target)) - Number(target.hp);
  return hitPoints > missing
    ? invalid(
        `The creature is missing ${missing} Hit Points, so Lay On Hands can restore at most ${missing}.`,
      )
    : null;
}

function invalid(message: string): TouchIssue {
  return { tag: "invalid", message };
}

export function conditionName(condition: Condition): string {
  return `${condition.charAt(0).toUpperCase()}${condition.slice(1)}`;
}
