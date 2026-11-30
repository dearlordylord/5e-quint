// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_CHARGE_HEALING
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-charge-healing
import {
  canSpendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { resourceCount, type HeldOwnedItem } from "@dnd/shared/types";
import { Result } from "effect";

import {
  validateRolledDiceFillForDiceExpr,
  type BattleActDiscoveryCandidate,
  type BattleFill,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleState,
  type BattleTurnResources,
  type BattleUnitFeatureRollHole,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  equivalentHeldItemChargePools,
  type HeldItemChargePool,
} from "../held-item-charge-pool.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { effectiveHeldOwnedItem } from "./character-effective-loadout.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";

type SharedChargePoolMechanics = HeldItemChargePool["mechanics"];
type SharedChargeActivation = SharedChargePoolMechanics["activations"][number];
type HeldItemHealingDice =
  SharedChargeActivation["phase"]["effects"][number]["amount"]["expr"];

export type BattleHeldItemChargeActivationSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "activateHeldItemCharge" }
>;

type HeldChargeActivationAvailability = {
  readonly actor: CharacterBattleCreatureState;
  readonly item: HeldOwnedItem;
  readonly pool: HeldItemChargePool;
};

function heldChargeActivationAvailability(
  state: BattleState,
  actorId: CombatantId,
): HeldChargeActivationAvailability | undefined {
  const actor = state.combatants.get(actorId);
  if (
    !isCharacterBattleCreatureState(actor) ||
    actorId !== currentActorId(state) ||
    state.currentTurnStart !== "started" ||
    !combatantCanTakeActions(actor)
  )
    return undefined;
  if (!heldChargeMagicActionAvailable(state, actorId)) return undefined;
  const item = effectiveHeldOwnedItem(state, actor);
  const pool = actor.origin.heldItemChargePool;
  return item === undefined || pool === undefined
    ? undefined
    : { actor, item, pool };
}

function heldChargeMagicActionAvailable(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  return (
    canSpendAction(state.currentTurnResources, "magic") &&
    !combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  );
}

function affordableActivations(pool: HeldItemChargePool) {
  return pool.mechanics.activations.filter(
    (activation) =>
      activation.chargeCost <= pool.remaining &&
      activation.phase.effects.length === 1,
  );
}

export function heldItemChargeActivationActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const availability = heldChargeActivationAvailability(state, actorId);
  if (availability === undefined) return [];
  const { item, pool } = availability;
  return affordableActivations(pool).map((activation) => ({
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "activateHeldItemCharge",
      instanceId: item.instanceId,
      activationId: activation.activationId,
    },
    initialHoles: [healingRollHole(state, availability, activation)],
  }));
}

function healingRollHole(
  state: BattleState,
  { actor, item, pool }: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
): BattleUnitFeatureRollHole {
  const occurrence = JSON.stringify([
    state.battleId,
    state.initiative.round,
    actor.origin.execution.scopeRef,
    item.instanceId,
    activation.poolId,
    activation.activationId,
    pool.remaining,
  ]);
  const key = `battle:held-item-activation:${occurrence}:healing`;
  const { dice, dieSize, flat } = activation.phase.effects[0].amount.expr;
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Held item self-healing for ${activation.chargeCost} charge(s) (${dice}d${dieSize}${flat === undefined ? "" : ` + ${flat}`})`,
  };
}

export function heldChargePaymentUnchanged(
  baseState: BattleState,
  currentState: BattleState,
  subject: BattleHeldItemChargeActivationSubject,
): boolean {
  const base = heldChargeActivationAvailability(baseState, subject.actorId);
  const current = heldChargeActivationAvailability(
    currentState,
    subject.actorId,
  );
  return (
    base !== undefined &&
    current !== undefined &&
    base.item.instanceId === subject.instanceId &&
    current.item.instanceId === subject.instanceId &&
    base.actor.origin.execution.scopeRef ===
      current.actor.origin.execution.scopeRef &&
    baseState.initiative.round === currentState.initiative.round &&
    equivalentHeldItemChargePools(base.pool, current.pool)
  );
}

export function resolveHeldItemChargeActivation(input: {
  readonly state: BattleState;
  readonly subject: BattleHeldItemChargeActivationSubject;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const { state, subject, fills } = input;
  const available = heldChargeActivationAvailability(state, subject.actorId);
  if (
    available === undefined ||
    available.item.instanceId !== subject.instanceId
  )
    return invalidResult(
      state,
      "staleSubject",
      "The held item is unavailable.",
    );
  const activation = affordableActivations(available.pool).find(
    ({ activationId }) => activationId === subject.activationId,
  );
  if (activation === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "The held item activation is unavailable.",
    );

  const hole = healingRollHole(state, available, activation);
  const [fill] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (
    fills.length !== 1 ||
    fill.kind !== "rolledDice" ||
    fill.holeId !== hole.holeId
  )
    return invalidResult(
      state,
      "invalidFill",
      "The roll does not answer this held item activation.",
    );

  return settleHeldItemActivation(state, available, activation, fill);
}

function settleHeldItemActivation(
  state: BattleState,
  available: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
  fill: BattleRolledDiceFill,
): BattleResolutionResult {
  const expr = activation.phase.effects[0].amount.expr;
  const rollIssue = heldItemHealingRollIssue(fill, expr);
  if (rollIssue !== null) return invalidResult(state, "invalidFill", rollIssue);

  const action = spendActivationResource(state.currentTurnResources, {
    kind: "action",
    action: "magic",
  });
  if (Result.isFailure(action))
    return invalidResult(
      state,
      "staleSubject",
      "The held item Magic action is unavailable.",
    );

  const next = stateAfterHeldItemHealing({
    state,
    actor: available.actor,
    pool: available.pool,
    chargeCost: activation.chargeCost,
    actionResources: action.success,
    healing: rolledDiceTotal(fill.value) + (expr.flat ?? 0),
  });
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}

function stateAfterHeldItemHealing(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly pool: HeldItemChargePool;
  readonly chargeCost: SharedChargeActivation["chargeCost"];
  readonly actionResources: BattleTurnResources;
  readonly healing: number;
}): BattleState {
  const { state, actor, pool, chargeCost, actionResources, healing } = input;
  const debited: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      heldItemChargePool: {
        ...pool,
        remaining: resourceCount(pool.remaining - chargeCost),
      },
    },
  };
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      actor.combatantId,
      applyHpHealing(debited, healing),
    ),
    currentTurnResources: actionResources,
  };
}

function heldItemHealingRollIssue(
  fill: BattleRolledDiceFill,
  expr: HeldItemHealingDice,
): string | null {
  if (
    fill.selectedAttackDamageRiderProcedureRefs !== undefined ||
    fill.weaponDamageDiceRollChoice !== undefined
  )
    return "Attack damage selections do not belong to this held item healing roll.";
  return validateRolledDiceFillForDiceExpr(fill, expr);
}
