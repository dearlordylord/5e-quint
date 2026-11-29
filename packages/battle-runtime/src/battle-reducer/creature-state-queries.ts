import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterUnitProcedure,
  type UnitFeatureProcedureExecution,
} from "../character-execution-queries.ts";
import type {
  ActiveOngoingFeatureOccurrence,
  BattleCreatureState,
  BattleState,
  CharacterBattleCreatureState,
  OngoingFeatureSourceKey,
} from "../battle-state-execution.ts";
import { combatantWearingArmorCategory } from "./creature-state-leaves.ts";
import type { BoundCharacterWeaponAttackActionOption } from "../battle-action-options.ts";
import type {
  OngoingFeatureAbilityCheckRollMode,
  OngoingFeatureSizeSetting,
  OngoingFeatureSpeedGrant,
} from "../unit-feature-execution-constants.ts";

export function isCharacterBattleCreatureState(
  actor: BattleCreatureState | undefined,
): actor is CharacterBattleCreatureState {
  return actor?.origin.kind === "character";
}

/**
 * Every weapon attack Battle bound for the character, one per owned weapon:
 * its hand slots' weapons, then its other owned weapons.
 */
export function characterBoundWeaponAttacks(
  actor: CharacterBattleCreatureState,
): readonly BoundCharacterWeaponAttackActionOption[] {
  const { attack, offHandAttack, otherOwnedWeaponAttacks } = actor.origin;
  return [
    ...(attack === null ? [] : [attack]),
    ...(offHandAttack === undefined ? [] : [offHandAttack]),
    ...otherOwnedWeaponAttacks,
  ];
}

export function ongoingFeatureProfileForSourceKey(
  combatant: BattleCreatureState,
  key: OngoingFeatureSourceKey,
): Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "ongoingFeature" }
> | null {
  if (!isCharacterBattleCreatureState(combatant)) return null;
  const procedure = characterUnitProcedure(
    combatant.origin.execution,
    key,
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  );
  return procedure?.kind === "unitFeature" &&
    procedure.execution.kind === "ongoingFeature"
    ? procedure.execution
    : null;
}

export function activeOngoingFeatureOccurrencesForCombatant(
  state: BattleState,
  combatant: BattleCreatureState,
): ReadonlyMap<OngoingFeatureSourceKey, ActiveOngoingFeatureOccurrence> {
  return new Map(
    [...combatant.activeOngoingFeatureOccurrences].filter(([key]) => {
      const profile = ongoingFeatureProfileForSourceKey(combatant, key);
      return (
        profile !== null &&
        !profile.lifecycle.earlyEndConditions.some((condition) =>
          hasCondition(combatant.conditions, condition),
        ) &&
        !profile.lifecycle.earlyEndArmorCategories.some((category) =>
          combatantWearingArmorCategory(state, combatant, category),
        )
      );
    }),
  );
}

type OngoingFeatureProfile = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "ongoingFeature" }
>;

/**
 * The profiles of the combatant's active ongoing features. A feature that a
 * condition or worn armor has already ended is not active.
 */
function activeOngoingFeatureProfiles(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureProfile[] {
  return [
    ...activeOngoingFeatureOccurrencesForCombatant(state, combatant).keys(),
  ].flatMap((key) => ongoingFeatureProfileForSourceKey(combatant, key) ?? []);
}

/** The speeds the combatant's active ongoing features grant (Draconic Flight). */
export function activeOngoingFeatureSpeedGrants(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureSpeedGrant[] {
  return activeOngoingFeatureProfiles(state, combatant).flatMap(
    (profile) => profile.speedGrants,
  );
}

/** The size the combatant's active ongoing feature gives it (Large Form). */
export function activeOngoingFeatureSizeSetting(
  state: BattleState,
  combatant: BattleCreatureState,
): OngoingFeatureSizeSetting | null {
  return (
    activeOngoingFeatureProfiles(state, combatant)
      .flatMap((profile) => profile.sizeSettings)
      .at(0) ?? null
  );
}

/** The check roll modes the combatant's active ongoing features give it. */
export function activeOngoingFeatureAbilityCheckRollModes(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureAbilityCheckRollMode[] {
  return activeOngoingFeatureProfiles(state, combatant).flatMap(
    (profile) => profile.abilityCheckRollModes,
  );
}

/** The Speed increases of the combatant's active ongoing features. */
export function activeOngoingFeatureSpeedBonusFeet(
  state: BattleState,
  combatant: BattleCreatureState,
): number {
  return activeOngoingFeatureProfiles(state, combatant)
    .flatMap((profile) => profile.speedBonuses)
    .reduce((total, bonus) => total + bonus.deltaFeet, 0);
}
