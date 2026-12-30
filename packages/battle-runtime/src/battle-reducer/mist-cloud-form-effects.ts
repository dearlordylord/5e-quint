// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIST_CLOUD_FORM BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mist-cloud-form magic-item.owned-consumable-effects
import type { Ability, Condition } from "@dnd/shared/game-facts";
import type {
  DamageType,
  MovementFeet,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { MistCloudFormDismissal } from "../active-effect/types.ts";
import { mapReadonlyNonEmptyArray } from "../readonly-non-empty-array.ts";

/** What a misty form gives. Its Fly Speed hovers. */
export type MistCloudFormBenefits = {
  readonly hoverSpeedFeet: MovementFeet;
  readonly damageResistances: ReadonlyNonEmptyArray<DamageType>;
  readonly conditionImmunities: ReadonlyNonEmptyArray<Condition>;
  readonly savingThrowAdvantages: ReadonlyNonEmptyArray<Ability>;
};

/**
 * The form's active effects, with the fields that say where they come from and
 * how long they last. A casting and an item that gives the spell's effect both
 * take them from here.
 */
export function mistCloudFormEffects<
  Dismissal extends MistCloudFormDismissal,
  Fields extends object,
>(
  {
    hoverSpeedFeet,
    damageResistances,
    conditionImmunities,
    savingThrowAdvantages,
  }: MistCloudFormBenefits,
  dismissal: Dismissal,
  fields: Fields,
) {
  return {
    form: { ...fields, kind: "mistCloudForm" as const, dismissal },
    flySpeed: {
      ...fields,
      kind: "specialSpeedGrant" as const,
      speedKind: "fly" as const,
      speed: { kind: "fixed" as const, speedFeet: hoverSpeedFeet },
      hover: true as const,
    },
    damageResistances: mapReadonlyNonEmptyArray(
      damageResistances,
      (damageType) => ({
        ...fields,
        kind: "damageResistance" as const,
        damageType,
      }),
    ),
    conditionImmunities: mapReadonlyNonEmptyArray(
      conditionImmunities,
      (condition) => ({
        ...fields,
        kind: "conditionImmunity" as const,
        condition,
      }),
    ),
    savingThrowAdvantages: mapReadonlyNonEmptyArray(
      savingThrowAdvantages,
      (ability) => ({
        ...fields,
        kind: "savingThrowRollMode" as const,
        ability,
        mode: "advantage" as const,
      }),
    ),
  };
}
