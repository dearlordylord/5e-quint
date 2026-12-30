// Attack damage event projections, reductions, and interruption frames.
// Extracted from dispatcher.ts so attack/reaction modules do not depend on dispatcher arithmetic.

import {
  damageAmount as toDamageAmount,
  type DamageAmount,
} from "@dnd/shared/types";
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY
// KERNEL-COVERAGE: runtime-owner BATTLE.HIT_POINTS.MAXIMUM_DECREASE
import type {
  BattleAttackDamageInterruptionContinuation,
  BattleAttackDamageInterruptionFrame,
  BattleAttackDamageEvent,
  BattleAttackHostSubject,
  BattleAttackRollResult,
  BattleCreatureState,
  BattleState,
  BattleFill,
  BattlePendingAttackDamageReduction,
  BattleReactionModifierChoice,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { CombatantId } from "../identity.ts";
import type { SettledHitPointMaximumDecrease } from "../procedure-execution/spell-execution-vocabulary.ts";
import { attackHitPointMaximumDecrease } from "../statblock-attack-hit-point-maximum-support.ts";
import { FRENZY_DAMAGE_TYPE_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  BRUTAL_STRIKE_DECISION_HOLE_ID,
  TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_ID,
} from "./domain-constants.ts";
import { isSpellEmanationTargetDamageTypeHoleId } from "./spell-emanation-target-damage.ts";
import {
  damageAmountByTypeEntriesToMap,
  entriesAfterProportionalDamageReduction,
  type DamageAmountByTypeEntry,
  damageTakenByTarget,
  type DamageTaken,
  damageTakenWithLinkedAmount,
} from "./damage-helpers.ts";

/**
 * The creature that makes the attack: a familiar for its companion attack, the
 * reacting creature for a Reaction attack (whose subject's actor is the
 * creature whose turn it is), and otherwise the subject's actor.
 */
export function battleAttackHostParticipantId(
  participant: BattleAttackHostSubject,
): CombatantId {
  if (participant.tag === "companionAttack") return participant.familiarId;
  if (participant.tag === "runtimeCommand") return participant.reactorId;
  return participant.actorId;
}

export function attackDamageInterruptionFrame(input: {
  readonly participant: BattleAttackHostSubject;
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly attackResult: BattleAttackRollResult;
  readonly damageInput: BattleAttackDamageEvent;
  readonly critical: boolean;
  readonly continuation: BattleAttackDamageInterruptionContinuation;
}): BattleAttackDamageInterruptionFrame {
  return {
    kind: "attackDamage",
    participant: input.participant,
    target: {
      combatantId: input.targetId,
      spatialFacts: input.targetSpatialFacts,
    },
    attackResult: input.attackResult,
    damageInput: input.damageInput,
    criticalConsequence: input.critical
      ? { kind: "criticalHit" }
      : { kind: "nonCritical" },
    phase: "attackDamage",
    continuation: input.continuation,
  };
}

export function attackDamageEventEntries(
  event: BattleAttackDamageEvent,
): readonly DamageAmountByTypeEntry[] {
  return event.kind === "rolledDamage"
    ? event.damageRollByType
    : event.damageByTypeBeforeTargetAdjustments;
}

/** The attack's damage that the target takes. */
export function attackDamageEventTakenByTarget(
  state: BattleState,
  target: BattleCreatureState,
  event: BattleAttackDamageEvent,
): DamageTaken & { readonly damageAmount: DamageAmount } {
  const taken = damageTakenByTarget(
    state,
    target,
    damageAmountByTypeEntriesToMap(attackDamageEventEntries(event)),
  );
  return { ...taken, damageAmount: toDamageAmount(taken.damageAmount) };
}

export function attackDamageEventAmountForTarget(
  state: BattleState,
  target: BattleCreatureState,
  event: BattleAttackDamageEvent,
): DamageAmount {
  return attackDamageEventTakenByTarget(state, target, event).damageAmount;
}

/**
 * The drain the attack's hit deals with this damage, if it has one, at the
 * damage it measures: all the target takes, or only that of the drain's type
 * (ASSUMPTIONS.md A104).
 */
export function attackDamageEventHitPointMaximumDecrease(
  state: BattleState,
  target: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  event: BattleAttackDamageEvent,
): SettledHitPointMaximumDecrease | undefined {
  const decrease = attackHitPointMaximumDecrease(attack);
  if (decrease === undefined || target === undefined) return undefined;
  return {
    floor: decrease.floor,
    damageTaken:
      decrease.damageType === undefined
        ? attackDamageEventAmountForTarget(state, target, event)
        : damageTakenWithLinkedAmount(
            state,
            target,
            damageAmountByTypeEntriesToMap(attackDamageEventEntries(event)),
            decrease.damageType,
          ).linked,
  };
}

export function attackDamageEventAmountBeforeTargetAdjustments(
  event: BattleAttackDamageEvent,
): DamageAmount {
  return toDamageAmount(
    attackDamageEventEntries(event).reduce(
      (total, entry) => total + entry.amount,
      0,
    ),
  );
}

export function attackDamageEventAfterPendingReductions(
  event: BattleAttackDamageEvent,
  reductions: readonly BattlePendingAttackDamageReduction[],
): BattleAttackDamageEvent {
  return reductions.reduce(
    (current, reduction) =>
      attackDamageEventAfterPendingReduction(current, reduction),
    event,
  );
}

export function attackDamageEventForTargetAfterPendingReductions(
  event: BattleAttackDamageEvent,
  reductions: readonly BattlePendingAttackDamageReduction[],
  recipientId: CombatantId,
): BattleAttackDamageEvent {
  return attackDamageEventAfterPendingReductions(
    event,
    reductions.filter(({ reactorId }) => reactorId === recipientId),
  );
}

export function attackDamageEventWithEntries(
  event: BattleAttackDamageEvent,
  entries: readonly DamageAmountByTypeEntry[],
): BattleAttackDamageEvent {
  return event.kind === "rolledDamage"
    ? { ...event, damageRollByType: entries }
    : { ...event, damageByTypeBeforeTargetAdjustments: entries };
}

export function attackDamageEventAfterPendingReduction(
  event: BattleAttackDamageEvent,
  reduction: BattlePendingAttackDamageReduction,
): BattleAttackDamageEvent {
  const nextEntries = damageAmountByTypeEntriesAfterScalarReduction(
    attackDamageEventEntries(event),
    reduction.reduction.kind,
    reduction.reductionAmount,
  );
  return event.kind === "rolledDamage"
    ? { ...event, damageRollByType: nextEntries }
    : { ...event, damageByTypeBeforeTargetAdjustments: nextEntries };
}

export function damageAmountByTypeEntriesAfterScalarReduction(
  entries: readonly DamageAmountByTypeEntry[],
  reductionKind: BattleReactionModifierChoice["reduction"]["kind"],
  reduction: number,
): readonly DamageAmountByTypeEntry[] {
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const reductionAmount =
    reductionKind === "halfDamage"
      ? total - Math.floor(total / 2)
      : Math.min(total, Math.max(0, reduction));
  return entriesAfterProportionalDamageReduction(entries, reductionAmount);
}

const ATTACK_HIT_REPLAY_FILL_KINDS: ReadonlySet<BattleFill["kind"]> = new Set([
  "targetChoice",
  "targetSpatialFacts",
  "targetingSaveInterdictionOutcome",
  "attackRoll",
  "weaponDropPosition",
]);

/**
 * The attack's answers up to its hit, which a Reaction to the hit resumes from.
 * They include a ward's save that let the attack through, Tactical Master's
 * choice, and a Brutal Strike that was declined, so none is asked for again.
 */
export function attackFillsForAttackHitReplay(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  return fills.filter(
    (fill) =>
      ATTACK_HIT_REPLAY_FILL_KINDS.has(fill.kind) ||
      fillDecidesUnrecordedRollFeature(fill) ||
      (fill.kind === "damageTypeChoice" &&
        (fill.holeId === FRENZY_DAMAGE_TYPE_HOLE_ID ||
          isSpellEmanationTargetDamageTypeHoleId(fill.holeId))),
  );
}

/**
 * Whether the fill is a decision made before the attack roll that the battle
 * state doesn't record. A Brutal Strike that is used is recorded.
 */
function fillDecidesUnrecordedRollFeature(fill: BattleFill): boolean {
  return (
    fill.kind === "unitFeatureDecision" &&
    (fill.holeId === TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_ID ||
      (fill.holeId === BRUTAL_STRIKE_DECISION_HOLE_ID &&
        fill.value === "decline"))
  );
}
