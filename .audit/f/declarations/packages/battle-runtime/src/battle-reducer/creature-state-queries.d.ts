import { type CombatantConditionsBattle } from "./combatant-conditions.ts";
import { type UnitFeatureProcedureExecution } from "../character-execution-queries.ts";
import type {
  ActiveOngoingFeatureOccurrence,
  BattleCreatureState,
  BattleState,
  CharacterBattleCreatureState,
  OngoingFeatureSourceKey,
} from "../battle-state-execution.ts";
import type { BoundCharacterWeaponAttackActionOption } from "../battle-action-options.ts";
import type {
  OngoingFeatureAbilityCheckRollMode,
  OngoingFeatureSizeSetting,
  OngoingFeatureSpeedGrant,
} from "../unit-feature-execution-constants.ts";
export declare function isCharacterBattleCreatureState(
  actor: BattleCreatureState | undefined,
): actor is CharacterBattleCreatureState;
/**
 * Every weapon attack Battle bound for the character, one per owned weapon:
 * its hand slots' weapons, then its other owned weapons.
 */
export declare function characterBoundWeaponAttacks(
  actor: CharacterBattleCreatureState,
): readonly BoundCharacterWeaponAttackActionOption[];
export declare function ongoingFeatureProfileForSourceKey(
  combatant: BattleCreatureState,
  key: OngoingFeatureSourceKey,
): Extract<
  UnitFeatureProcedureExecution,
  {
    readonly kind: "ongoingFeature";
  }
> | null;
export declare function activeOngoingFeatureOccurrencesForCombatant(
  state: BattleState,
  combatant: BattleCreatureState,
): ReadonlyMap<OngoingFeatureSourceKey, ActiveOngoingFeatureOccurrence>;
type OngoingFeatureProfile = Extract<
  UnitFeatureProcedureExecution,
  {
    readonly kind: "ongoingFeature";
  }
>;
/**
 * Whether a Wild Shape form sets the feature aside: a species trait's feature
 * ends when its bearer takes a form (ASSUMPTIONS.md A77).
 */
export declare function ongoingFeatureSetAsideByWildShape(
  state: CombatantConditionsBattle,
  profile: Pick<OngoingFeatureProfile, "wildShapeRetention">,
  combatant: BattleCreatureState,
): boolean;
/** The speeds the combatant's active ongoing features grant (Draconic Flight). */
export declare function activeOngoingFeatureSpeedGrants(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureSpeedGrant[];
/**
 * The size the combatant's active ongoing feature gives it (Large Form). Only
 * Large Form sets a size, and it is active at most once, so at most one size
 * is set; the result doesn't depend on the order the features started in.
 */
export declare function activeOngoingFeatureSizeSetting(
  state: BattleState,
  combatant: BattleCreatureState,
): OngoingFeatureSizeSetting | null;
/** The check roll modes the combatant's active ongoing features give it. */
export declare function activeOngoingFeatureAbilityCheckRollModes(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureAbilityCheckRollMode[];
/** The Speed increases of the combatant's active ongoing features. */
export declare function activeOngoingFeatureSpeedBonusFeet(
  state: BattleState,
  combatant: BattleCreatureState,
): number;
export {};
