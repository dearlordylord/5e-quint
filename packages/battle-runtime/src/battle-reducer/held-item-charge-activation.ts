// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_CHARGE_HEALING BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-charge-healing magic-item.held-last-charge-destruction
import {
  canSpendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  resourceCount,
  type HeldOwnedItem,
  type ResourceCount,
} from "@dnd/shared/types";
import type { DiceExpr } from "@dnd/surface/surface/types";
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
import type { BattleId, CombatantId } from "../identity.ts";
import {
  equivalentHeldItemChargePools,
  type HeldItemChargePool,
  type HeldItemLastChargeDestruction,
} from "../held-item-charge-pool.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { effectiveHeldOwnedItem } from "./character-effective-loadout.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { healingDiceTotal } from "./healing-dice.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";

type SharedChargePoolMechanics = HeldItemChargePool["mechanics"];
type SharedChargeActivation = SharedChargePoolMechanics["activations"][number];

export type BattleHeldItemChargeActivationSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "activateHeldItemCharge" }
>;

export function isHeldChargeActivationSubject(
  subject: BattleSubject,
): subject is BattleHeldItemChargeActivationSubject {
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "activateHeldItemCharge"
  );
}

export function heldChargeActivationSubmissionIssue(
  subject: BattleSubject,
  fills: readonly BattleFill[],
): string | null {
  return isHeldChargeActivationSubject(subject) && fills.length > 1
    ? "Answer only the current held item roll."
    : null;
}

type HeldChargeActivationAvailability = {
  readonly actor: CharacterBattleCreatureState;
  readonly item: HeldOwnedItem;
  readonly pool: HeldItemChargePool;
  readonly remaining: ResourceCount;
};

function heldChargeActivationAvailability(
  state: BattleState,
  actorId: CombatantId,
): HeldChargeActivationAvailability | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  if (!heldChargeMagicActionAvailable(state, actorId, actor)) return undefined;
  const item = effectiveHeldOwnedItem(state, actor);
  const pool = actor.origin.heldItemChargePool;
  if (item === undefined || pool?.disposition.kind !== "live") return undefined;
  if ("unattuned" in pool) return undefined;
  return { actor, item, pool, remaining: pool.disposition.remaining };
}

function heldChargeMagicActionAvailable(
  state: BattleState,
  actorId: CombatantId,
  actor: CharacterBattleCreatureState,
): boolean {
  return (
    actorId === currentActorId(state) &&
    state.currentTurnStart === "started" &&
    combatantCanTakeActions(state, actor) &&
    canSpendAction(state.currentTurnResources, "magic") &&
    !combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  );
}

function affordableActivations({
  pool,
  remaining,
}: HeldChargeActivationAvailability) {
  return pool.mechanics.activations.filter(
    (activation) =>
      activation.chargeCost <= remaining &&
      activation.phase.effects.length === 1,
  );
}

export function heldItemChargeActivationActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const availability = heldChargeActivationAvailability(state, actorId);
  if (availability === undefined) return [];
  const { item } = availability;
  return affordableActivations(availability).map((activation) => ({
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

function heldChargeRollKey(input: {
  readonly battleId: BattleId;
  readonly round: BattleState["initiative"]["round"];
  readonly origin: CharacterBattleCreatureState["origin"];
  readonly instanceId: HeldOwnedItem["instanceId"];
  readonly poolId: SharedChargePoolMechanics["pool"]["poolId"];
  readonly activationId: SharedChargeActivation["activationId"];
  readonly remaining: ResourceCount;
  readonly phase: "healing" | "destruction";
}): string {
  const occurrence = JSON.stringify([
    input.battleId,
    input.round,
    input.origin.execution.scopeRef,
    input.instanceId,
    input.poolId,
    input.activationId,
    input.remaining,
  ]);
  return `battle:held-item-activation:${occurrence}:${input.phase}`;
}

function currentHeldChargeRollKey(
  state: BattleState,
  { actor, item, remaining }: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
  phase: "healing" | "destruction",
): string {
  return heldChargeRollKey({
    battleId: state.battleId,
    round: state.initiative.round,
    origin: actor.origin,
    instanceId: item.instanceId,
    poolId: activation.poolId,
    activationId: activation.activationId,
    remaining,
    phase,
  });
}

export function heldChargeDestructionOccurrenceMatches(
  battleId: BattleId,
  origin: CharacterBattleCreatureState["origin"],
  item: HeldOwnedItem,
  pool: HeldItemChargePool,
): boolean {
  const { disposition } = pool;
  return (
    disposition.kind !== "destroyed" ||
    disposition.holeId ===
      heldChargeRollKey({
        battleId,
        round: disposition.round,
        origin,
        instanceId: item.instanceId,
        poolId: pool.mechanics.pool.poolId,
        activationId: disposition.activationId,
        remaining: disposition.preSpendRemaining,
        phase: "destruction",
      })
  );
}

function healingRollHole(
  state: BattleState,
  available: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
): BattleUnitFeatureRollHole {
  const key = currentHeldChargeRollKey(state, available, activation, "healing");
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
    heldChargePaymentFactsMatch(base, current) &&
    baseState.initiative.round === currentState.initiative.round &&
    equivalentHeldItemChargePools(base.pool, current.pool)
  );
}

function heldChargePaymentFactsMatch(
  base: HeldChargeActivationAvailability,
  current: HeldChargeActivationAvailability,
): boolean {
  return (
    base.item.hand === current.item.hand &&
    base.actor.hp === current.actor.hp &&
    base.actor.origin.execution.scopeRef ===
      current.actor.origin.execution.scopeRef
  );
}

type HeldChargeResolutionInput = {
  readonly state: BattleState;
  readonly subject: BattleHeldItemChargeActivationSubject;
  readonly fills: readonly BattleFill[];
};

export function resolveHeldItemChargeActivation(
  input: HeldChargeResolutionInput,
): BattleResolutionResult {
  const { state, subject } = input;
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
  const activation = affordableActivations(available).find(
    ({ activationId }) => activationId === subject.activationId,
  );
  if (activation === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "The held item activation is unavailable.",
    );

  return resolveHeldItemChargeRolls(input, available, activation);
}

function resolveHeldItemChargeRolls(
  input: HeldChargeResolutionInput,
  available: HeldChargeActivationAvailability,
  activation: SharedChargeActivation,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const hole = healingRollHole(state, available, activation);
  const [fill, destructionFill, ...extraFills] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (extraFills.length !== 0 || !answersHeldChargeRoll(fill, hole))
    return invalidResult(
      state,
      "invalidFill",
      "The roll does not answer this held item activation.",
    );

  const expr = activation.phase.effects[0].amount.expr;
  const rollIssue = heldItemRollIssue(fill, expr);
  if (rollIssue !== null) return invalidResult(state, "invalidFill", rollIssue);

  const healing =
    healingDiceTotal(available.actor, fill, expr) + (expr.flat ?? 0);
  return resolveHeldChargeSpend({
    state,
    subject,
    available,
    activation,
    destructionFill,
    healing,
  });
}

function resolveHeldChargeSpend(input: {
  readonly state: BattleState;
  readonly subject: BattleHeldItemChargeActivationSubject;
  readonly available: HeldChargeActivationAvailability;
  readonly activation: SharedChargeActivation;
  readonly destructionFill: BattleFill | undefined;
  readonly healing: number;
}): BattleResolutionResult {
  const { state, subject, available, activation, destructionFill, healing } =
    input;
  const nextRemaining = resourceCount(
    available.remaining - activation.chargeCost,
  );
  const policy = available.pool.lastChargeDestruction;
  if (nextRemaining === 0 && policy !== undefined) {
    return resolveLastChargeRoll({
      state,
      subject,
      available,
      activation,
      policy,
      destructionFill,
      healing,
    });
  }
  if (destructionFill !== undefined)
    return invalidResult(
      state,
      "invalidFill",
      "This activation does not ask for a destruction roll.",
    );

  return settleHeldItemActivation(
    state,
    available.actor,
    {
      ...available.pool,
      disposition: { kind: "live", remaining: nextRemaining },
    },
    healing,
  );
}

function resolveLastChargeRoll(input: {
  readonly state: BattleState;
  readonly subject: BattleHeldItemChargeActivationSubject;
  readonly available: HeldChargeActivationAvailability;
  readonly activation: SharedChargeActivation;
  readonly policy: HeldItemLastChargeDestruction;
  readonly destructionFill: BattleFill | undefined;
  readonly healing: number;
}): BattleResolutionResult {
  const {
    state,
    subject,
    available,
    activation,
    policy,
    destructionFill,
    healing,
  } = input;
  const key = currentHeldChargeRollKey(
    state,
    available,
    activation,
    "destruction",
  );
  const hole: BattleUnitFeatureRollHole = {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Held item last-charge destruction (1d${policy.die})`,
  };
  if (destructionFill === undefined)
    return needsHolesResult(state, subject, [hole]);
  if (!answersHeldChargeRoll(destructionFill, hole))
    return invalidResult(
      state,
      "invalidFill",
      "The roll does not answer this last-charge destruction check.",
    );
  const issue = heldItemRollIssue(destructionFill, {
    dice: 1,
    dieSize: policy.die,
  });
  if (issue !== null) return invalidResult(state, "invalidFill", issue);

  const poolFacts = { ...available.pool, lastChargeDestruction: policy };
  const pool: HeldItemChargePool =
    rolledDiceTotal(destructionFill.value) === policy.destroyOn
      ? {
          ...poolFacts,
          disposition: {
            kind: "destroyed",
            activationId: activation.activationId,
            round: state.initiative.round,
            preSpendRemaining: available.remaining,
            result: policy.destroyOn,
            holeId: hole.holeId,
          },
        }
      : {
          ...poolFacts,
          disposition: { kind: "live", remaining: resourceCount(0) },
        };
  return settleHeldItemActivation(state, available.actor, pool, healing);
}

function settleHeldItemActivation(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  pool: HeldItemChargePool,
  healing: number,
): BattleResolutionResult {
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
    actor,
    pool,
    actionResources: action.success,
    healing,
  });
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}

function stateAfterHeldItemHealing(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly pool: HeldItemChargePool;
  readonly actionResources: BattleTurnResources;
  readonly healing: number;
}): BattleState {
  const { state, actor, pool, actionResources, healing } = input;
  const debited: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      heldItemChargePool: pool,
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

function answersHeldChargeRoll(
  fill: BattleFill,
  hole: BattleUnitFeatureRollHole,
): fill is BattleRolledDiceFill {
  return fill.kind === "rolledDice" && fill.holeId === hole.holeId;
}

function heldItemRollIssue(
  fill: BattleRolledDiceFill,
  expr: DiceExpr,
): string | null {
  if (fill.weaponDamageDiceRollChoice !== undefined)
    return "Attack damage selections do not belong to this held item roll.";
  return validateRolledDiceFillForDiceExpr(fill, expr);
}
