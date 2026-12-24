import type { DamageType } from "@dnd/surface/surface/types";
import type {
  CharacterUnarmedStrikeActionOption,
  CharacterWeaponAttackActionOption,
  StatBlockAttackActionOption,
} from "../battle-action-options.ts";
import { attackExecutionAbility } from "../battle-action-options.ts";
import type {
  CharacterBattleCreatureState,
  OngoingFeatureSourceKey,
} from "../battle-state-execution.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";
import { ongoingFeatureProfileForSourceKey } from "./creature-state-queries.ts";

const RAGE_RESISTANCE_DAMAGE_TYPES = [
  "bludgeoning",
  "piercing",
  "slashing",
] as const satisfies ReadonlyArray<DamageType>;

type OngoingFeatureProfile = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "ongoingFeature" }
>;

export type ActiveRageDamageBonusForFrenzy = {
  readonly sourceKey: OngoingFeatureSourceKey;
  readonly damageBonus: number;
};

export function ongoingFeatureProfileIsRageForFrenzy(
  profile: OngoingFeatureProfile,
): boolean {
  return (
    profile.concentrationEffect === "breakAndPrevent" &&
    profile.actionRestrictions.includes("spellcasting") &&
    RAGE_RESISTANCE_DAMAGE_TYPES.every((damageType) =>
      profile.resistances.includes(damageType),
    ) &&
    profile.damageModifiers.length > 0
  );
}

export function ongoingFeatureProfileIsRecklessAttackForFrenzy(
  profile: OngoingFeatureProfile,
): boolean {
  return (
    hasRecklessAttackLifecycle(profile) &&
    hasNoRecklessAttackActionOverrides(profile) &&
    hasNoRecklessAttackFormOverrides(profile) &&
    hasRecklessAttackRollRiders(profile.rollModifiers)
  );
}

function hasRecklessAttackLifecycle(profile: OngoingFeatureProfile): boolean {
  const { lifecycle } = profile;
  return (
    profile.activationTrigger === "firstAttackRoll" &&
    !profile.spendsUse &&
    lifecycle.kind === "turnBoundary" &&
    lifecycle.initialExpiration === "startOfNextTurn" &&
    lifecycle.earlyEndConditions.length === 0 &&
    lifecycle.earlyEndArmorCategories.length === 0
  );
}

function hasNoRecklessAttackActionOverrides(
  profile: OngoingFeatureProfile,
): boolean {
  return (
    profile.concentrationEffect === undefined &&
    profile.actionRestrictions.length === 0 &&
    profile.spellModifiers.length === 0 &&
    profile.damageModifiers.length === 0 &&
    profile.abilityCheckRollModes.length === 0 &&
    profile.savingThrowRollModes.length === 0
  );
}

function hasNoRecklessAttackFormOverrides(
  profile: OngoingFeatureProfile,
): boolean {
  return (
    profile.resistances.length === 0 &&
    profile.speedGrants.length === 0 &&
    profile.sizeSetting === undefined &&
    profile.speedBonuses.length === 0 &&
    profile.wildShapeRetention === "retained"
  );
}

function hasRecklessAttackRollRiders(
  rollModifiers: OngoingFeatureProfile["rollModifiers"],
): boolean {
  return (
    rollModifiers.length === 2 &&
    rollModifiers.some(
      (modifier) =>
        modifier.affects === "selfRoll" &&
        modifier.mode === "advantage" &&
        modifier.on === "attackRoll" &&
        modifier.abilityFilter?.length === 1 &&
        modifier.abilityFilter[0] === "str",
    ) &&
    rollModifiers.some(
      (modifier) =>
        modifier.affects === "rollsAgainstSelf" &&
        modifier.mode === "advantage" &&
        modifier.on === "attackRoll" &&
        modifier.abilityFilter === undefined,
    )
  );
}

export function activeRageSourceKeysForFrenzy(
  attacker: CharacterBattleCreatureState,
): readonly OngoingFeatureSourceKey[] {
  return [...attacker.activeOngoingFeatureOccurrences.keys()].filter((key) => {
    const profile = ongoingFeatureProfileForSourceKey(attacker, key);
    return (
      profile?.kind === "ongoingFeature" &&
      ongoingFeatureProfileIsRageForFrenzy(profile)
    );
  });
}

export function activeRageDamageBonusForFrenzy(
  attacker: CharacterBattleCreatureState,
  attack:
    | CharacterWeaponAttackActionOption
    | CharacterUnarmedStrikeActionOption
    | StatBlockAttackActionOption,
): ActiveRageDamageBonusForFrenzy | null {
  const bonuses = activeRageSourceKeysForFrenzy(attacker).flatMap(
    (key): readonly ActiveRageDamageBonusForFrenzy[] => {
      const profile = ongoingFeatureProfileForSourceKey(attacker, key);
      if (
        profile?.kind !== "ongoingFeature" ||
        !ongoingFeatureProfileIsRageForFrenzy(profile)
      ) {
        return [];
      }
      return profile.damageModifiers.flatMap((modifier) =>
        attackAbilityMatchesDamageModifier(attack, modifier)
          ? [{ sourceKey: key, damageBonus: modifier.amount }]
          : [],
      );
    },
  );
  return bonuses.length === 1 ? (bonuses[0] ?? null) : null;
}

function attackAbilityMatchesDamageModifier(
  attack:
    | CharacterWeaponAttackActionOption
    | CharacterUnarmedStrikeActionOption
    | StatBlockAttackActionOption,
  modifier: OngoingFeatureProfile["damageModifiers"][number],
): boolean {
  const attackAbility = attackExecutionAbility(attack);
  const abilityMatches =
    modifier.abilityFilter === undefined ||
    (attackAbility !== undefined &&
      attackAbility !== "spellcasting" &&
      modifier.abilityFilter.includes(attackAbility));
  return (
    abilityMatches &&
    (modifier.weaponUsageFilter === undefined ||
      (attack.kind === "weapon" &&
        modifier.weaponUsageFilter === attack.weapon.usage))
  );
}
