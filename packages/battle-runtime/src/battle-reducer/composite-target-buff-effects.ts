// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive magic-item.owned-consumable-effects
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
import type { AttackOnceOrDashDisengageHideUtilizeActionRestriction } from "@dnd/shared-algebras/action-economy-algebra";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";

/** What a buff of Haste's kind does while it lasts, without its aftermath. */
export type CompositeTargetBuff = {
  readonly speedRatio: {
    readonly numerator: number;
    readonly denominator: number;
  };
  readonly armorClassBonus: number;
  readonly savingThrowAdvantage: {
    readonly ability: "dex";
    readonly mode: "advantage";
  };
  readonly actionRestriction: AttackOnceOrDashDisengageHideUtilizeActionRestriction;
};

/**
 * The buff's active effects, with the fields that say where they come from and
 * how long they last. A casting and an item that gives the spell's effect both
 * take them from here.
 */
export function compositeTargetBuffEffects<Fields extends object>(
  spellCombiningKey: SpellCombiningKey,
  buff: CompositeTargetBuff,
  fields: Fields,
) {
  const { speedRatio, armorClassBonus, savingThrowAdvantage } = buff;
  return {
    speedRatio: {
      kind: "speedModifier" as const,
      change: {
        kind: "ratio" as const,
        numerator: speedRatio.numerator,
        denominator: speedRatio.denominator,
      },
      overlap: { kind: "sameSpell" as const, spellCombiningKey },
      ...fields,
    },
    armorClassBonus: {
      kind: "spellArmorClassBonus" as const,
      spellCombiningKey,
      bonus: armorClassBonus,
      negatesRepeatedDamageAllocation: false as const,
      ...fields,
    },
    dexteritySavingThrowAdvantage: {
      kind: "savingThrowRollMode" as const,
      ability: savingThrowAdvantage.ability,
      mode: savingThrowAdvantage.mode,
      ...fields,
    },
    grantedActionResource: {
      kind: "spellGrantedActionResource" as const,
      spellCombiningKey,
      restriction: buff.actionRestriction,
      ...fields,
    },
  };
}
