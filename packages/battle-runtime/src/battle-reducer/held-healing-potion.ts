// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_HEALING
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-healing
import {
  activationResourceCostFromSurfaceKind,
  canSpendBonusAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { movementFeet, type HeldOwnedItem } from "@dnd/shared/types";
import { Result } from "effect";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleActDiscoveryCandidate,
  type BattleConsumableHealingRecipientFill,
  type BattleConsumableHealingRecipientHole,
  type BattleCreatureState,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type BattleUnitFeatureRollHole,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { HeldConsumableHealing } from "../held-consumable-healing.ts";
import type { CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { battleStateWithObjectCustody } from "./battle-object-lifecycle.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  effectiveHeldOwnedItem,
  heldItemBattleObjectId,
} from "./character-effective-loadout.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { healingDiceTotal } from "./healing-dice.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictedByMagicSuppressionEmanation,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";

type HeldHealingPotionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "consumeHeldHealingPotion";
  }
>;

type AvailableHeldHealingPotion = {
  readonly actor: CharacterBattleCreatureState;
  readonly item: HeldOwnedItem;
  readonly consumable: HeldConsumableHealing;
};

function canUseHeldHealingPotion(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): boolean {
  return (
    actor.combatantId === currentActorId(state) &&
    state.currentTurnStart === "started" &&
    combatantCanTakeActions(state, actor) &&
    canSpendBonusAction(state.currentTurnResources) &&
    !combatantInsideActiveMagicSuppressionEmanation(state, actor.combatantId)
  );
}

function availableHeldHealingPotion(
  state: BattleState,
  actorId: CombatantId,
): AvailableHeldHealingPotion | undefined {
  const actor = state.combatants.get(actorId);
  if (
    !isCharacterBattleCreatureState(actor) ||
    !canUseHeldHealingPotion(state, actor)
  )
    return undefined;

  const item = effectiveHeldOwnedItem(state, actor);
  const consumable = actor.origin.heldConsumableHealing;
  return item === undefined || consumable?.disposition.kind !== "intact"
    ? undefined
    : { actor, item, consumable };
}

function heldHealingPotionHoleKey(
  state: BattleState,
  { actor, item }: AvailableHeldHealingPotion,
  phase: "recipient" | "healing",
  recipientId?: CombatantId,
): string {
  return `battle:held-healing-potion:${JSON.stringify([
    state.battleId,
    state.initiative.round,
    actor.origin.execution.scopeRef,
    item.instanceId,
    phase,
    recipientId,
  ])}`;
}

function heldHealingPotionRecipientHole(
  state: BattleState,
  available: AvailableHeldHealingPotion,
): BattleConsumableHealingRecipientHole {
  const key = heldHealingPotionHoleKey(state, available, "recipient");
  return {
    kind: "consumableHealingRecipient",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label:
      "Drink the potion or administer it to another creature that swallows it",
    actorId: available.actor.combatantId,
    choices: combatantsOnBattlefield(state)
      .filter(
        (combatant) =>
          !zeroHpLifecycleIsTerminal(combatant) &&
          !magicalEffectTargetsInterdictedByMagicSuppressionEmanation({
            state,
            source: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
            targetIds: [combatant.combatantId],
          }),
      )
      .map((combatant) => combatant.combatantId),
    administerRangeFeet: movementFeet(
      available.consumable.mechanics.recipient.administerRangeFeet,
    ),
  };
}

function heldHealingPotionRollHole(
  state: BattleState,
  available: AvailableHeldHealingPotion,
  recipientId: CombatantId,
): BattleUnitFeatureRollHole {
  const key = heldHealingPotionHoleKey(
    state,
    available,
    "healing",
    recipientId,
  );
  const { dice, dieSize, flat } = available.consumable.mechanics.amount.expr;
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Potion healing (${dice}d${dieSize}${flat === undefined ? "" : ` + ${flat}`})`,
  };
}

export function heldHealingPotionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const available = availableHeldHealingPotion(state, actorId);
  if (available === undefined) return [];
  return [
    {
      subject: {
        tag: "runtimeCommand",
        actorId,
        command: "consumeHeldHealingPotion",
        instanceId: available.item.instanceId,
      },
      initialHoles: [heldHealingPotionRecipientHole(state, available)],
    },
  ];
}

function chosenRecipient(
  state: BattleState,
  hole: BattleConsumableHealingRecipientHole,
  { recipient, swallowed }: BattleConsumableHealingRecipientFill["value"],
) {
  if (!swallowed) return undefined;
  if (recipient.kind === "drink") return state.combatants.get(hole.actorId);
  if (
    recipient.targetId === hole.actorId ||
    recipient.distanceFeet < 0 ||
    recipient.distanceFeet > hole.administerRangeFeet ||
    !hole.choices.includes(recipient.targetId)
  )
    return undefined;
  return state.combatants.get(recipient.targetId);
}

export function resolveHeldHealingPotion(input: {
  readonly state: BattleState;
  readonly subject: HeldHealingPotionSubject;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const { state, subject, fills } = input;
  const available = availableHeldHealingPotion(state, subject.actorId);
  if (
    available === undefined ||
    available.item.instanceId !== subject.instanceId
  )
    return invalidResult(
      state,
      "staleSubject",
      "The held potion is unavailable.",
    );

  const recipientHole = heldHealingPotionRecipientHole(state, available);
  const [recipientFill, rollFill, ...extraFills] = fills;
  if (recipientFill === undefined)
    return needsHolesResult(state, subject, [recipientHole]);
  const recipient = chosenRecipientFromFill(
    state,
    recipientHole,
    recipientFill,
  );
  if (recipient === undefined || extraFills.length > 0)
    return invalidResult(
      state,
      "invalidFill",
      "Choose a creature that swallows this potion in range.",
    );

  const rollHole = heldHealingPotionRollHole(
    state,
    available,
    recipient.combatantId,
  );
  if (rollFill === undefined)
    return needsHolesResult(state, subject, [rollHole]);

  const healing = rolledPotionHealing(
    rollFill,
    rollHole,
    available.consumable,
    recipient,
  );
  if (Result.isFailure(healing))
    return invalidResult(state, "invalidFill", healing.failure);
  return settleHeldHealingPotion(state, available, recipient, healing.success);
}

function chosenRecipientFromFill(
  state: BattleState,
  hole: BattleConsumableHealingRecipientHole,
  fill: BattleFill,
): BattleCreatureState | undefined {
  return fill.kind === "consumableHealingRecipient" &&
    fill.holeId === hole.holeId
    ? chosenRecipient(state, hole, fill.value)
    : undefined;
}

function rolledPotionHealing(
  fill: BattleFill,
  hole: BattleUnitFeatureRollHole,
  consumable: HeldConsumableHealing,
  recipient: BattleCreatureState,
): Result.Result<number, string> {
  if (
    fill.kind !== "rolledDice" ||
    fill.holeId !== hole.holeId ||
    fill.weaponDamageDiceRollChoice !== undefined
  )
    return Result.fail("The roll does not answer this potion's healing.");
  const expr = consumable.mechanics.amount.expr;
  const issue = validateRolledDiceFillForDiceExpr(fill, expr);
  return issue === null
    ? Result.succeed(healingDiceTotal(recipient, fill, expr) + (expr.flat ?? 0))
    : Result.fail(issue);
}

function settleHeldHealingPotion(
  state: BattleState,
  available: AvailableHeldHealingPotion,
  recipient: BattleCreatureState,
  healing: number,
): BattleResolutionResult {
  const { actor, item, consumable } = available;
  const action = spendActivationResource(
    state.currentTurnResources,
    activationResourceCostFromSurfaceKind(
      consumable.mechanics.activationCost.kind,
    ),
  );
  if (Result.isFailure(action))
    return invalidResult(
      state,
      "staleSubject",
      "The potion's Bonus Action is unavailable.",
    );

  const consumed: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      heldConsumableHealing: {
        ...consumable,
        disposition: { kind: "consumed", round: state.initiative.round },
      },
    },
  };
  const healed = applyHpHealing(
    recipient.combatantId === actor.combatantId ? consumed : recipient,
    healing,
  );
  const next = battleStateWithObjectCustody(
    {
      ...state,
      combatants: new Map(state.combatants)
        .set(actor.combatantId, consumed)
        .set(recipient.combatantId, healed),
      currentTurnResources: action.success,
    },
    actor.combatantId,
    heldItemBattleObjectId(actor.origin.execution.scopeRef, item.instanceId),
    null,
  );
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}
