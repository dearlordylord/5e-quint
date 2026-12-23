// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_HEALING BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS BATTLE.ITEM.OWNED_CONSUMABLE_RESTORATION BATTLE.ITEM.OWNED_CONSUMABLE_POISON
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-healing magic-item.owned-consumable-effects magic-item.owned-consumable-restoration magic-item.owned-consumable-poison
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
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
import { characterHeldConsumableProcedureRef } from "../character-execution-queries.ts";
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
import { NO_EXHAUSTION_LEVEL } from "./exhaustion.ts";
import {
  creatureWithPotionEffect,
  invalidPotionFill,
  potionOutcomeResult,
  stateWithCreature,
  type HeldPotionSubject,
  type PotionOutcomeInput,
  type PotionOutcomeResolution,
} from "./held-potion-outcome.ts";
import { resolvePotionPoison } from "./held-potion-poison.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictedByMagicSuppressionEmanation,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { battleAfterConditionRemoval } from "./spell-condition-effects-helpers.ts";

type HealingOutcome = Extract<HeldConsumableOutcome, { kind: "healing" }>;
type TimedEffectsOutcome = Extract<
  HeldConsumableOutcome,
  { kind: "timedEffects" }
>;

type RestorationOutcome = Extract<
  HeldConsumableOutcome,
  { kind: "restoration" }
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
  phase: string,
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

function potionHealingRollHole(
  { holeKey }: PotionOutcomeInput,
  { amount }: HealingOutcome,
): BattleUnitFeatureRollHole {
  const key = holeKey("healing");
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
  const [recipientFill, ...outcomeFills] = fills;
  if (recipientFill === undefined)
    return needsHolesResult(state, subject, [recipientHole]);
  const recipient = chosenRecipientFromFill(
    state,
    recipientHole,
    recipientFill,
  );
  if (recipient === undefined)
    return invalidResult(
      state,
      "invalidFill",
      "Choose a creature that swallows this potion in range.",
    );
  return resolveSwallowedPotion(
    input,
    available,
    recipient.combatantId,
    outcomeFills,
  );
}

/** Uses the potion up, and gives the creature that swallowed it what it does. */
function resolveSwallowedPotion(
  {
    state,
    subject,
  }: { readonly state: BattleState; readonly subject: HeldPotionSubject },
  available: AvailableHeldPotion,
  recipientId: CombatantId,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  const used = stateAfterPotionUse(state, available);
  const recipient = used?.combatants.get(recipientId);
  if (used === undefined || recipient === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "The potion's Bonus Action is unavailable.",
    );
  const resolution = resolvePotionOutcome(
    {
      opening: state,
      used,
      subject,
      recipient,
      fills,
      holeKey: (phase) =>
        heldPotionHoleKey(state, available, phase, recipientId),
    },
    available,
  );
  return resolution.tag === "ok"
    ? {
        tag: "resolved",
        state: resolution.state,
        snapshot: snapshotBattle(resolution.state),
      }
    : resolution.result;
}

function resolvePotionOutcome(
  input: PotionOutcomeInput,
  { actor, item, consumable }: AvailableHeldPotion,
): PotionOutcomeResolution {
  const sourceProcedureRef = characterHeldConsumableProcedureRef(
    actor.origin.execution,
    item.instanceId,
  );
  if (sourceProcedureRef === undefined)
    return potionOutcomeResult(
      invalidResult(
        input.opening,
        "staleSubject",
        "The held potion has no procedure in this battle.",
      ),
    );
  return Match.value(consumable.outcome).pipe(
    Match.when({ kind: "healing" }, (outcome) =>
      resolvePotionHealing(input, outcome),
    ),
    Match.when({ kind: "timedEffects" }, (outcome) =>
      resolvePotionTimedEffects(input, outcome, sourceProcedureRef),
    ),
    Match.when({ kind: "restoration" }, (outcome) =>
      resolvePotionRestoration(input, outcome),
    ),
    Match.when({ kind: "poison" }, (outcome) =>
      resolvePotionPoison({ ...input, outcome, sourceProcedureRef }),
    ),
    Match.exhaustive,
  );
}

function resolvePotionHealing(
  input: PotionOutcomeInput,
  outcome: HealingOutcome,
): PotionOutcomeResolution {
  const { opening, used, subject, recipient, fills } = input;
  const rollHole = potionHealingRollHole(input, outcome);
  const [rollFill, ...extraFills] = fills;
  if (rollFill === undefined)
    return potionOutcomeResult(needsHolesResult(opening, subject, [rollHole]));
  if (extraFills.length > 0)
    return invalidPotionFill(input, "This potion asks for one healing roll.");
  const healing = rolledPotionHealing(rollFill, rollHole, outcome, recipient);
  return Result.isFailure(healing)
    ? invalidPotionFill(input, healing.failure)
    : {
        tag: "ok",
        state: stateWithCreature(
          used,
          recipient.combatantId,
          applyHpHealing(recipient, healing.success),
        ),
      };
}

function potionWithoutQuestions(
  input: PotionOutcomeInput,
  state: () => BattleState,
): PotionOutcomeResolution {
  return input.fills.length > 0
    ? invalidPotionFill(
        input,
        "This potion asks only for the creature that swallows it.",
      )
    : { tag: "ok", state: state() };
}

function resolvePotionTimedEffects(
  input: PotionOutcomeInput,
  { durationTicks, effects }: TimedEffectsOutcome,
  sourceProcedureRef: BattleActiveEffectSource["sourceProcedureRef"],
): PotionOutcomeResolution {
  const { used, subject, recipient } = input;
  return potionWithoutQuestions(input, () =>
    stateWithCreature(
      used,
      recipient.combatantId,
      effects.reduce(
        (current, effect) =>
          creatureWithTimedEffect(current, effect, {
            sourceCombatantId: subject.actorId,
            sourceProcedureRef,
            expiresAt: { kind: "duration", durationTicks },
          }),
        recipient,
      ),
    ),
  );
}

/** Ends the potion's conditions and Exhaustion on the creature, whatever gave them. */
function resolvePotionRestoration(
  input: PotionOutcomeInput,
  { conditions, allExhaustion }: RestorationOutcome,
): PotionOutcomeResolution {
  const { used, recipient } = input;
  const { combatantId } = recipient;
  return potionWithoutQuestions(input, () =>
    conditions.reduce(
      (state, condition) =>
        battleAfterConditionRemoval(state, combatantId, condition),
      allExhaustion
        ? stateWithCreature(used, combatantId, {
            ...recipient,
            exhaustionLevel: NO_EXHAUSTION_LEVEL,
          })
        : used,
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
      creatureWithPotionEffect(creature, { ...grant, ...fields }),
    ),
    Match.when({ kind: "d20RollModifier" }, (modifier) =>
      creatureWithPotionEffect(creature, {
        ...modifier,
        skillFilter: { kind: "none" },
        ...fields,
      }),
    ),
    Match.when({ kind: "invisibleUntilTargetAction" }, () =>
      creatureWithPotionEffect(creature, {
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
      creatureWithPotionEffect(creature, {
        kind: "specialSpeedGrant",
        ...(speedKind === "fly"
          ? { speedKind, hover: true }
          : { speedKind, hover: false }),
        speed: { kind: "equalToSpeed" },
        ...fields,
      }),
    ),
    Match.when({ kind: "climbingCheckAdvantage" }, (advantage) =>
      creatureWithPotionEffect(creature, { ...advantage, ...fields }),
    ),
    Match.when({ kind: "abilityScoreFloor" }, (floor) =>
      creatureWithPotionEffect(creature, { ...floor, ...fields }),
    ),
    Match.exhaustive,
  );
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

/** The battle once the potion's Bonus Action is spent and the copy is used up. */
function stateAfterPotionUse(
  state: BattleState,
  { actor, item, consumable }: AvailableHeldPotion,
): BattleState | undefined {
  const action = spendActivationResource(state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(action)) return undefined;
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
  return battleStateWithObjectCustody(
    {
      ...stateWithCreature(state, actor.combatantId, consumed),
      currentTurnResources: action.success,
    },
    actor.combatantId,
    heldItemBattleObjectId(actor.origin.execution.scopeRef, item.instanceId),
    null,
  );
}
