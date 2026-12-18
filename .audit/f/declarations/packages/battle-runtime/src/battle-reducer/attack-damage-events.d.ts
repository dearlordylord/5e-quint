import { type DamageAmount } from "@dnd/shared/types";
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
import { type DamageAmountByTypeEntry } from "./damage-helpers.ts";
/**
 * The creature that makes the attack: a familiar for its companion attack, the
 * reacting creature for a Reaction attack (whose subject's actor is the
 * creature whose turn it is), and otherwise the subject's actor.
 */
export declare function battleAttackHostParticipantId(
  participant: BattleAttackHostSubject,
): CombatantId;
export declare function attackDamageInterruptionFrame(input: {
  readonly participant: BattleAttackHostSubject;
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly attackResult: BattleAttackRollResult;
  readonly damageInput: BattleAttackDamageEvent;
  readonly critical: boolean;
  readonly continuation: BattleAttackDamageInterruptionContinuation;
}): BattleAttackDamageInterruptionFrame;
export declare function attackDamageEventEntries(
  event: BattleAttackDamageEvent,
): readonly DamageAmountByTypeEntry[];
export declare function attackDamageEventAmountForTarget(
  state: BattleState,
  target: BattleCreatureState,
  event: BattleAttackDamageEvent,
): DamageAmount;
export declare function attackDamageEventAmountBeforeTargetAdjustments(
  event: BattleAttackDamageEvent,
): DamageAmount;
export declare function attackDamageEventAfterPendingReductions(
  event: BattleAttackDamageEvent,
  reductions: readonly BattlePendingAttackDamageReduction[],
): BattleAttackDamageEvent;
export declare function attackDamageEventWithEntries(
  event: BattleAttackDamageEvent,
  entries: readonly DamageAmountByTypeEntry[],
): BattleAttackDamageEvent;
export declare function attackDamageEventAfterPendingReduction(
  event: BattleAttackDamageEvent,
  reduction: BattlePendingAttackDamageReduction,
): BattleAttackDamageEvent;
export declare function damageAmountByTypeEntriesAfterScalarReduction(
  entries: readonly DamageAmountByTypeEntry[],
  reductionKind: BattleReactionModifierChoice["reduction"]["kind"],
  reduction: number,
): readonly DamageAmountByTypeEntry[];
export declare function attackFillsForAttackHitReplay(
  fills: readonly BattleFill[],
  acceptedMasteryReplacement?: Extract<
    BattleFill,
    {
      readonly kind: "unitFeatureDecision";
    }
  >,
): readonly BattleFill[];
