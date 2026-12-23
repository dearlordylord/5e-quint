import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_HEALING BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-healing magic-item.owned-consumable-effects
import {
  canSpendBonusAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { HeldOwnedItem } from "@dnd/shared/types";
import { Match, Result } from "effect";
import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleActDiscoveryCandidate,
  type BattleConsumableRecipientFill,
  type BattleConsumableRecipientHole,
  type BattleCreatureState,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type BattleUnitFeatureRollHole,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { characterHeldConsumableProcedureRef } from "../character-execution-queries.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  type BattleActiveEffectOccurrenceTemplate,
} from "../effect-execution-ref.ts";
import type {
  HeldConsumable,
  HeldConsumableOutcome,
  HeldConsumableTimedEffect,
} from "../held-consumable.ts";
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
import { applyHpHealing, applyTemporaryHitPoints } from "./damage-apply.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictedByMagicSuppressionEmanation,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";

type HeldPotionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "consumeHeldPotion";
  }
>;

type HealingOutcome = Extract<HeldConsumableOutcome, { kind: "healing" }>;
type TimedEffectsOutcome = Extract<
  HeldConsumableOutcome,
  { kind: "timedEffects" }
>;

type AvailableHeldPotion = {
  readonly actor: CharacterBattleCreatureState;
  readonly item: HeldOwnedItem;
  readonly consumable: HeldConsumable;
};

function canUseHeldPotion(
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

function availableHeldPotion(
  state: BattleState,
  actorId: CombatantId,
): AvailableHeldPotion | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor) || !canUseHeldPotion(state, actor))
    return undefined;

  const item = effectiveHeldOwnedItem(state, actor);
  const consumable = actor.origin.heldConsumable;
  return item === undefined || consumable?.disposition.kind !== "intact"
    ? undefined
    : { actor, item, consumable };
}

function heldPotionHoleKey(
  state: BattleState,
  { actor, item }: AvailableHeldPotion,
  phase: "recipient" | "healing",
  recipientId?: CombatantId,
): string {
  return `battle:held-potion:${JSON.stringify([
    state.battleId,
    state.initiative.round,
    actor.origin.execution.scopeRef,
    item.instanceId,
    phase,
    recipientId,
  ])}`;
}

function heldPotionRecipientHole(
  state: BattleState,
  available: AvailableHeldPotion,
): BattleConsumableRecipientHole {
  const key = heldPotionHoleKey(state, available, "recipient");
  return {
    kind: "consumableRecipient",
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
    administerRangeFeet: available.consumable.administerRangeFeet,
  };
}

function heldPotionRollHole(
  state: BattleState,
  available: AvailableHeldPotion,
  { amount }: HealingOutcome,
  recipientId: CombatantId,
): BattleUnitFeatureRollHole {
  const key = heldPotionHoleKey(state, available, "healing", recipientId);
  const { dice, dieSize, flat } = amount;
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Potion healing (${dice}d${dieSize}${flat === undefined ? "" : ` + ${flat}`})`,
  };
}

export function heldPotionActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const available = availableHeldPotion(state, actorId);
  if (available === undefined) return [];
  return [
    {
      subject: {
        tag: "runtimeCommand",
        actorId,
        command: "consumeHeldPotion",
        instanceId: available.item.instanceId,
      },
      initialHoles: [heldPotionRecipientHole(state, available)],
    },
  ];
}

function chosenRecipient(
  state: BattleState,
  hole: BattleConsumableRecipientHole,
  { recipient, swallowed }: BattleConsumableRecipientFill["value"],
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

export function resolveHeldPotion(input: {
  readonly state: BattleState;
  readonly subject: HeldPotionSubject;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const { state, subject, fills } = input;
  const available = availableHeldPotion(state, subject.actorId);
  if (
    available === undefined ||
    available.item.instanceId !== subject.instanceId
  )
    return invalidResult(
      state,
      "staleSubject",
      "The held potion is unavailable.",
    );

  const recipientHole = heldPotionRecipientHole(state, available);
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

  const { outcome } = available.consumable;
  return outcome.kind === "healing"
    ? resolvePotionHealing(input, available, outcome, recipient, rollFill)
    : resolvePotionTimedEffects(input, available, outcome, recipient, rollFill);
}

function resolvePotionHealing(
  {
    state,
    subject,
  }: { readonly state: BattleState; readonly subject: HeldPotionSubject },
  available: AvailableHeldPotion,
  outcome: HealingOutcome,
  recipient: BattleCreatureState,
  rollFill: BattleFill | undefined,
): BattleResolutionResult {
  const rollHole = heldPotionRollHole(
    state,
    available,
    outcome,
    recipient.combatantId,
  );
  if (rollFill === undefined)
    return needsHolesResult(state, subject, [rollHole]);

  const healing = rolledPotionHealing(rollFill, rollHole, outcome, recipient);
  if (Result.isFailure(healing))
    return invalidResult(state, "invalidFill", healing.failure);
  return settleHeldPotion(state, available, recipient, (creature) =>
    applyHpHealing(creature, healing.success),
  );
}

function resolvePotionTimedEffects(
  { state }: { readonly state: BattleState },
  available: AvailableHeldPotion,
  { durationTicks, effects }: TimedEffectsOutcome,
  recipient: BattleCreatureState,
  extraFill: BattleFill | undefined,
): BattleResolutionResult {
  if (extraFill !== undefined)
    return invalidResult(
      state,
      "invalidFill",
      "This potion asks only for the creature that swallows it.",
    );
  const { actor, item } = available;
  const sourceProcedureRef = characterHeldConsumableProcedureRef(
    actor.origin.execution,
    item.instanceId,
  );
  if (sourceProcedureRef === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "The held potion has no procedure in this battle.",
    );
  return settleHeldPotion(state, available, recipient, (creature) =>
    effects.reduce(
      (current, effect) =>
        creatureWithTimedEffect(current, effect, {
          sourceCombatantId: actor.combatantId,
          sourceProcedureRef,
          expiresAt: { kind: "duration", durationTicks },
        }),
      creature,
    ),
  );
}

type TimedEffectFields = BattleActiveEffectSource & {
  readonly expiresAt: {
    readonly kind: "duration";
    readonly durationTicks: TimedEffectsOutcome["durationTicks"];
  };
};

function creatureWithTimedEffect(
  creature: BattleCreatureState,
  effect: HeldConsumableTimedEffect,
  fields: TimedEffectFields,
): BattleCreatureState {
  return Match.value(effect).pipe(
    Match.when({ kind: "temporaryHitPoints" }, ({ amount }) =>
      applyTemporaryHitPoints(creature, amount),
    ),
    Match.when({ kind: "damageResistance" }, (grant) =>
      creatureWithActiveEffect(creature, { ...grant, ...fields }),
    ),
    Match.when({ kind: "d20RollModifier" }, (modifier) =>
      creatureWithActiveEffect(creature, {
        ...modifier,
        skillFilter: { kind: "none" },
        ...fields,
      }),
    ),
    Match.when({ kind: "invisibleUntilTargetAction" }, () =>
      creatureWithActiveEffect(creature, {
        kind: "condition",
        conditions: ["invisible"],
        end: { kind: "targetAction" },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        ...fields,
      }),
    ),
    Match.when({ kind: "speedEqualToSpeed" }, ({ speedKind }) =>
      creatureWithActiveEffect(creature, {
        kind: "specialSpeedGrant",
        ...(speedKind === "fly"
          ? { speedKind, hover: true }
          : { speedKind, hover: false }),
        speed: { kind: "equalToSpeed" },
        ...fields,
      }),
    ),
    Match.when({ kind: "climbingCheckAdvantage" }, (advantage) =>
      creatureWithActiveEffect(creature, { ...advantage, ...fields }),
    ),
    Match.when({ kind: "abilityScoreFloor" }, (floor) =>
      creatureWithActiveEffect(creature, { ...floor, ...fields }),
    ),
    Match.exhaustive,
  );
}

function creatureWithActiveEffect(
  creature: BattleCreatureState,
  effect: BattleActiveEffectOccurrenceTemplate,
): BattleCreatureState {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: creature,
    effect,
  });
  return battleCreatureWithSpellActiveEffects(allocation.owner, [
    ...allocation.owner.activeEffects,
    allocation.effect,
  ]);
}

function chosenRecipientFromFill(
  state: BattleState,
  hole: BattleConsumableRecipientHole,
  fill: BattleFill,
): BattleCreatureState | undefined {
  return fill.kind === "consumableRecipient" && fill.holeId === hole.holeId
    ? chosenRecipient(state, hole, fill.value)
    : undefined;
}

function rolledPotionHealing(
  fill: BattleFill,
  hole: BattleUnitFeatureRollHole,
  { amount }: HealingOutcome,
  recipient: BattleCreatureState,
): Result.Result<number, string> {
  if (
    fill.kind !== "rolledDice" ||
    fill.holeId !== hole.holeId ||
    fill.weaponDamageDiceRollChoice !== undefined
  )
    return Result.fail("The roll does not answer this potion's healing.");
  const issue = validateRolledDiceFillForDiceExpr(fill, amount);
  return issue === null
    ? Result.succeed(
        healingDiceTotal(recipient, fill, amount) + (amount.flat ?? 0),
      )
    : Result.fail(issue);
}

function settleHeldPotion(
  state: BattleState,
  available: AvailableHeldPotion,
  recipient: BattleCreatureState,
  takeEffect: (recipient: BattleCreatureState) => BattleCreatureState,
): BattleResolutionResult {
  const { actor, item, consumable } = available;
  const action = spendActivationResource(state.currentTurnResources, {
    kind: "bonusAction",
  });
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
      heldConsumable: {
        ...consumable,
        disposition: { kind: "consumed", round: state.initiative.round },
      },
    },
  };
  const affected = takeEffect(
    recipient.combatantId === actor.combatantId ? consumed : recipient,
  );
  const next = battleStateWithObjectCustody(
    {
      ...state,
      combatants: new Map(state.combatants)
        .set(actor.combatantId, consumed)
        .set(recipient.combatantId, affected),
      currentTurnResources: action.success,
    },
    actor.combatantId,
    heldItemBattleObjectId(actor.origin.execution.scopeRef, item.instanceId),
    null,
  );
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}
