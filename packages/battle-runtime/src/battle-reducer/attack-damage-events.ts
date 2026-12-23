// Attack damage event projections, reductions, and interruption frames.
// Extracted from dispatcher.ts so attack/reaction modules do not depend on dispatcher arithmetic.

import {
  damageAmount as toDamageAmount,
  type DamageAmount,
} from "@dnd/shared/types";
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY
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
import type { CombatantId } from "../identity.ts";
import { FRENZY_DAMAGE_TYPE_HOLE_ID } from "./battle-runtime-protocol.ts";
import { isSpellEmanationTargetDamageTypeHoleId } from "./spell-emanation-target-damage.ts";
import {
  damageAmountByTypeAfterTargetAdjustments,
  damageAmountByTypeEntriesToMap,
  entriesAfterProportionalDamageReduction,
  type DamageAmountByTypeEntry,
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

export function attackDamageEventAmountForTarget(
  state: BattleState,
  target: BattleCreatureState,
  event: BattleAttackDamageEvent,
): DamageAmount {
  return toDamageAmount(
    damageAmountByTypeAfterTargetAdjustments(
      state,
      target,
      damageAmountByTypeEntriesToMap(attackDamageEventEntries(event)),
    ),
  );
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
 * They include a ward's save that let the attack through, so it isn't asked for
 * again.
 */
export function attackFillsForAttackHitReplay(
  fills: readonly BattleFill[],
  acceptedMasteryReplacement?: Extract<
    BattleFill,
    { readonly kind: "unitFeatureDecision" }
  >,
): readonly BattleFill[] {
  return fills.filter(
    (fill) =>
      ATTACK_HIT_REPLAY_FILL_KINDS.has(fill.kind) ||
      fill === acceptedMasteryReplacement ||
      (fill.kind === "damageTypeChoice" &&
        (fill.holeId === FRENZY_DAMAGE_TYPE_HOLE_ID ||
          isSpellEmanationTargetDamageTypeHoleId(fill.holeId))),
  );
}
