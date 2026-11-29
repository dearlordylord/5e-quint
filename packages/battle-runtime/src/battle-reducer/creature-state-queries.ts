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
import type { OngoingFeatureSpeedGrant } from "../unit-feature-execution-constants.ts";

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

/**
 * The speeds the combatant's active ongoing features grant (Draconic Flight).
 * A feature that a condition or worn armor has already ended grants none.
 */
export function activeOngoingFeatureSpeedGrants(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly OngoingFeatureSpeedGrant[] {
  return [
    ...activeOngoingFeatureOccurrencesForCombatant(state, combatant).keys(),
  ].flatMap(
    (key) =>
      ongoingFeatureProfileForSourceKey(combatant, key)?.speedGrants ?? [],
  );
}
