import { UnitId } from "@dnd/shared/game-facts";
import { ResourceCount, type HeldOwnedItem } from "@dnd/shared/types";
import { SharedChargePoolMagicItemMechanicsSchema } from "@dnd/surface/surface/schema";
import { Schema } from "effect";

const HeldItemChargePoolSchema = Schema.Struct({
  definitionId: UnitId,
  mechanics: SharedChargePoolMagicItemMechanicsSchema,
  remaining: ResourceCount,
});
export type HeldItemChargePool = typeof HeldItemChargePoolSchema.Type;
export const equivalentHeldItemChargePools = Schema.toEquivalence(
  HeldItemChargePoolSchema,
);
export function heldItemChargePoolIssue(
  heldItem: HeldOwnedItem | undefined,
  pool: HeldItemChargePool | undefined,
): string | null {
  if (pool === undefined) return null;
  if (heldItem === undefined)
    return "Battle charge Pool is missing its held item binding.";
  if (!Schema.is(HeldItemChargePoolSchema)(pool))
    return "Battle held item charge Pool facts are invalid.";
  if (pool.remaining > pool.mechanics.pool.cap.uses)
    return "Battle held item balance exceeds its charge Pool cap.";
  return null;
}
