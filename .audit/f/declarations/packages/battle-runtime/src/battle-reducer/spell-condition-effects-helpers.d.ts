import type {
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectShakerReach,
} from "../active-effect/types.ts";
import type { Condition } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
} from "../identity.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattlePossessionAttemptDisposition,
  BattleProtectionRelevantEffectSavingThrowOutcomeHole,
  BattleSavingThrowOutcomeValue,
  BattleState,
} from "../battle-state-execution.ts";
type ProtectionRelevantEffect =
  | ConditionActiveEffectEndingBy<"repeatSave">
  | Extract<
      BattleActiveEffect,
      {
        readonly kind: "possession";
      }
    >;
export type SpellConcentrationEffectSource = {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
export declare function spellConcentrationEffectSourceFromEffect(
  effect: BattleActiveEffect,
): SpellConcentrationEffectSource | null;
export type BattlePossessionAttemptInput = {
  readonly state: BattleState;
  readonly sourceCombatantId: CombatantId;
  readonly targetId: CombatantId;
};
export declare function battleCreatureAfterConditionRemoval(
  combatant: BattleCreatureState,
  condition: Condition,
): BattleCreatureState;
export declare function battleAfterConditionRemoval(
  state: BattleState,
  targetId: CombatantId,
  condition: Condition,
): BattleState;
export declare function battleAfterEndingConditionContributions(
  state: BattleState,
  targetId: CombatantId,
  conditions: readonly Condition[],
): BattleState;
export declare function concentrationSpellEffectSourcesDirectlyApplyingCondition(
  combatant: BattleCreatureState,
  condition: Condition,
): readonly SpellConcentrationEffectSource[];
export declare function conditionApplicationPreventedByCreatureTypeProtection(
  state: BattleState,
  sourceCombatantId: CombatantId,
  target: BattleCreatureState,
  condition: Condition,
): boolean;
export declare function combatantActiveConditionImmunities(
  target: BattleCreatureState,
): readonly Condition[];
/**
 * Whether a feature's Immunity keeps the condition from the creature: an
 * active Ongoing Feature augment, or an Emanation aura the creature benefits
 * from. Immunity means the condition "doesn't affect you in any way", so it is
 * never stored; one the creature already had is suppressed by the condition
 * ledger instead.
 */
export declare function conditionApplicationPreventedByFeatureImmunity(
  state: BattleState,
  target: BattleCreatureState,
  condition: Condition,
): boolean;
export declare function conditionApplicationPreventedByConditionImmunity(
  state: BattleState,
  target: BattleCreatureState,
  condition: Condition,
): boolean;
export declare function resolveBattlePossessionAttempt({
  state,
  sourceCombatantId,
  targetId,
}: BattlePossessionAttemptInput): BattlePossessionAttemptDisposition;
export declare function protectionRelevantEffectSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: ProtectionRelevantEffect,
): BattleProtectionRelevantEffectSavingThrowOutcomeHole;
export declare function protectionRelevantEffects(
  combatant: BattleCreatureState,
): readonly ProtectionRelevantEffect[];
export declare function protectionRelevantEffectsForTarget(
  state: BattleState,
  targetId: CombatantId,
): readonly ProtectionRelevantEffect[];
export declare function applyProtectionRelevantEffectSaveOutcome(
  state: BattleState,
  targetId: CombatantId,
  effect: ProtectionRelevantEffect,
  succeeded: boolean,
): BattleState;
export declare function validateProtectionRelevantEffectSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null;
/** A condition effect that the creature, or another, can escape. */
export type EscapableConditionEffect = ConditionActiveEffectEndingBy<"escape">;
export declare function spellRestraintEffects(
  state: BattleState,
  combatantId: CombatantId,
): readonly EscapableConditionEffect[];
export type SpellRestraintEffectEntry = {
  readonly targetId: CombatantId;
  readonly effect: EscapableConditionEffect;
};
export declare function spellRestraintEffectEntries(
  state: BattleState,
): readonly SpellRestraintEffectEntry[];
export declare function spellRestraintEffectFor(
  state: BattleState,
  combatantId: CombatantId,
  effectRef: BattleEffectExecutionRef,
): EscapableConditionEffect | undefined;
export declare function removeConditionEffect(
  state: BattleState,
  combatantId: CombatantId,
  effect: ConditionActiveEffect,
): BattleState;
/**
 * The creatures another creature can shake out of a condition effect that
 * needs its shaker to be where this reach says.
 */
export declare function conditionShakeTargetChoices(
  state: BattleState,
  actorId: CombatantId,
  shakerReach: ConditionEffectShakerReach,
): readonly CombatantId[];
/**
 * Ends the condition effects a creature is shaken out of: those that need
 * their shaker to be where this reach says, or every one that a shake or
 * damage ends when the creature takes damage.
 */
export declare function removeShakeEndedConditionEffectsFromTarget(
  state: BattleState,
  targetId: CombatantId,
  ending: ConditionEffectShakerReach | "damage",
): BattleState;
/** Ends one condition effect on a target; the spell's concentration ends with its last effect. */
export declare function removeConditionEffectFromTarget(
  state: BattleState,
  targetId: CombatantId,
  effectRef: BattleEffectExecutionRef,
): BattleState;
export declare function combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  source: SpellConcentrationEffectSource,
): ReadonlyMap<CombatantId, BattleCreatureState>;
export declare function combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  sources: readonly SpellConcentrationEffectSource[],
): ReadonlyMap<CombatantId, BattleCreatureState>;
export {};
