import type { EffectAtom } from "@dnd/surface/surface/types";

type SaveDamageAmount = Extract<
  EffectAtom,
  { readonly kind: "damage" }
>["amount"];

/**
 * Damage that grows by whole dice of the base's size for each slot level above
 * the spell's.
 */
export type SlotScaledDiceAmount = Extract<
  SaveDamageAmount,
  { readonly kind: "linear_per_level" }
>;

/**
 * Whether a spell's damage grows by whole dice, and nothing else, for each
 * slot level above the spell's: the record may name the spell's level or the
 * first higher one.
 */
export function isSlotScaledWholeDice(
  amount: SaveDamageAmount,
  level: number,
): amount is SlotScaledDiceAmount {
  if (amount.kind !== "linear_per_level") return false;
  return (
    amount.axis === "slot" &&
    (amount.startingAtLevel === level ||
      amount.startingAtLevel === level + 1) &&
    hasOnlyWholeDice(amount)
  );
}

// Whole dice of one size and nothing else: the base rolls some dice of a real
// die, and no flat or modifier term is added.
function hasOnlyWholeDice(amount: SlotScaledDiceAmount): boolean {
  const { base, perLevel } = amount;
  return (
    base.dice > 0 &&
    base.dieSize > 1 &&
    [
      base.flat,
      base.spellcastingMod,
      base.abilityModifier,
      perLevel?.flat,
      perLevel?.dieSize,
    ].every((modifier) => modifier === undefined) &&
    (perLevel?.dice ?? 0) > 0
  );
}

/** Whether two amounts that {@link isSlotScaledWholeDice} admits are the same. */
export function sameSlotScaledWholeDice(
  amount: SlotScaledDiceAmount,
  other: SlotScaledDiceAmount,
): boolean {
  return (
    amount.startingAtLevel === other.startingAtLevel &&
    amount.base.dice === other.base.dice &&
    amount.base.dieSize === other.base.dieSize &&
    amount.perLevel?.dice === other.perLevel?.dice
  );
}
