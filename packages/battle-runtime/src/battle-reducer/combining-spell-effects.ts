// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_EFFECTS.COMBINING
//
// Which castings of one spell apply to a creature. RAW:
// .references/srd-5.2.1/spells.md, "Combining Spell Effects": "The effects of
// different spells add together while their durations overlap. In contrast,
// the effects of the same spell cast multiple times don't combine. Instead,
// the most potent effect—such as the highest bonus—from those castings applies
// while their durations overlap. The most recent effect applies if the
// castings are equally potent and their durations overlap."
import {
  sameSpellCombiningKey,
  type SpellCombiningKey,
} from "../procedure-execution/spell-combining-key.ts";

/** An effect that came from a casting of a spell. */
export type SpellCastingEffect = {
  readonly spellCombiningKey: SpellCombiningKey;
};

/**
 * How potent a casting's effect is, for comparing castings of one spell: a
 * larger number is more potent. Equal numbers are equally potent.
 */
export type SpellCastingPotency<Effect> = (effect: Effect) => number;

// Whether an effect applies over another casting of the same spell: it is more
// potent, or as potent and more recent. A creature's effects are in the order
// they began, so a later index is more recent.
function outranksSameSpellCasting<Effect>(
  potency: SpellCastingPotency<Effect>,
  effect: { readonly effect: Effect; readonly index: number },
  other: { readonly effect: Effect; readonly index: number },
): boolean {
  const effectPotency = potency(effect.effect);
  const otherPotency = potency(other.effect);
  return (
    effectPotency > otherPotency ||
    (effectPotency === otherPotency && effect.index > other.index)
  );
}

/**
 * The effects that apply, in the creature's order: every effect of a
 * different spell, and of the castings of one spell only the most potent, or
 * the most recent when equally potent. The castings stay stored, so the one
 * that applies changes when another ends. Pass the effects of one kind, in
 * the order they began.
 */
export function combinedSpellEffects<Effect extends SpellCastingEffect>(
  effects: readonly Effect[],
  potency: SpellCastingPotency<Effect>,
): readonly Effect[] {
  return effects.filter((effect, index) =>
    effects.every(
      (other, otherIndex) =>
        otherIndex === index ||
        !sameSpellCombiningKey(
          effect.spellCombiningKey,
          other.spellCombiningKey,
        ) ||
        outranksSameSpellCasting(
          potency,
          { effect, index },
          { effect: other, index: otherIndex },
        ),
    ),
  );
}

/**
 * Which of two castings of one spell began later: positive when the first
 * did, negative when the second did, zero when the battle can't tell.
 */
export type SpellCastingRecency<Effect> = (
  effect: Effect,
  other: Effect,
) => number;

/**
 * Whether a casting's effect applies over the other castings of the same spell
 * that reach the creature at the same moment: none of them is more potent, or
 * as potent and more recent. Two equally potent castings whose order the
 * battle can't tell don't outrank each other, so either may apply. Pass the
 * other effects only; effects of other spells never stop it.
 */
export function spellCastingEffectApplies<Effect extends SpellCastingEffect>(
  effect: Effect,
  others: readonly Effect[],
  potency: SpellCastingPotency<Effect>,
  recency: SpellCastingRecency<Effect>,
): boolean {
  const effectPotency = potency(effect);
  return others.every((other) => {
    if (
      !sameSpellCombiningKey(effect.spellCombiningKey, other.spellCombiningKey)
    ) {
      return true;
    }
    const otherPotency = potency(other);
    return (
      effectPotency > otherPotency ||
      (effectPotency === otherPotency && recency(other, effect) <= 0)
    );
  });
}
