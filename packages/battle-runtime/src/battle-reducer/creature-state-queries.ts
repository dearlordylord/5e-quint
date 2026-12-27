import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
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
import {
  combatantActiveDruidWildShape,
  combatantWearingArmorCategory,
} from "./creature-state-leaves.ts";
import type { BoundCharacterWeaponAttackActionOption } from "../battle-action-options.ts";
import type {
  OngoingFeatureAbilityRollMode,
  OngoingFeatureSenseGrant,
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
          hasCondition(combatantConditions(state, combatant), condition),
        ) &&
        !profile.lifecycle.earlyEndArmorCategories.some((category) =>
          combatantWearingArmorCategory(state, combatant, category),
        ) &&
        !ongoingFeatureSetAsideByWildShape(state, profile, combatant)
      );
    }),
  );
}

type OngoingFeatureProfile = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "ongoingFeature" }
>;

/**
 * Whether a Wild Shape form sets the feature aside: a species trait's feature
 * ends when its bearer takes a form (ASSUMPTIONS.md A77).
 */
export function ongoingFeatureSetAsideByWildShape(
  state: CombatantConditionsBattle,
  profile: Pick<OngoingFeatureProfile, "wildShapeRetention">,
  combatant: BattleCreatureState,
): boolean {
  return (
    profile.wildShapeRetention === "setAside" &&
    combatantActiveDruidWildShape(state, combatant) !== null
  );
}

/**
 * The profiles of the combatant's active ongoing features. A feature that a
 * condition, worn armor or a Wild Shape form has already ended is not active.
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

/** The senses the combatant's active ongoing features grant (Stonecunning). */
export function activeOngoingFeatureSenseGrants(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureSenseGrant[] {
  return activeOngoingFeatureProfiles(state, combatant).flatMap(
    (profile) => profile.senseGrants ?? [],
  );
}

/**
 * The size the combatant's active ongoing feature gives it (Large Form). Only
 * Large Form sets a size, and it is active at most once, so at most one size
 * is set; the result doesn't depend on the order the features started in.
 */
export function activeOngoingFeatureSizeSetting(
  state: BattleState,
  combatant: BattleCreatureState,
): OngoingFeatureSizeSetting | null {
  const sizes = new Set(
    activeOngoingFeatureProfiles(state, combatant).flatMap((profile) =>
      profile.sizeSetting === undefined ? [] : [profile.sizeSetting.size],
    ),
  );
  const [size] = sizes;
  return sizes.size === 1 && size !== undefined ? { size } : null;
}

/** The check roll modes the combatant's active ongoing features give it. */
export function activeOngoingFeatureAbilityCheckRollModes(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureAbilityRollMode[] {
  return activeOngoingFeatureProfiles(state, combatant).flatMap(
    (profile) => profile.abilityCheckRollModes,
  );
}

/** The saving throw roll modes the combatant's active ongoing features give it. */
export function activeOngoingFeatureSavingThrowRollModes(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureAbilityRollMode[] {
  return activeOngoingFeatureProfiles(state, combatant).flatMap(
    (profile) => profile.savingThrowRollModes,
  );
}

/** The Speed increases of the combatant's active ongoing features. */
export function activeOngoingFeatureSpeedBonusFeet(
  state: BattleState,
  combatant: BattleCreatureState,
): number {
  return activeOngoingFeatureProfiles(state, combatant)
    .flatMap((profile) => profile.speedBonuses)
    .reduce((total, bonus) => total + Number(bonus.deltaFeet), 0);
}
