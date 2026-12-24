import type { CharacterHeldItemProcedure } from "./character-execution-vocabulary.ts";
import type {
  HeldItemChargePool,
  HeldItemChargePoolInit,
} from "./held-item-charge-pool.ts";
import type { HeldConsumable, HeldConsumableInit } from "./held-consumable.ts";

/**
 * The procedure of its own that the item in hand needs as the source of its
 * effects, if any: a spell cast from an item has the spell's.
 */
export function heldItemProcedureKind(held: {
  readonly heldConsumable?: HeldConsumable | HeldConsumableInit | undefined;
  readonly heldItemChargePool?:
    | HeldItemChargePool
    | HeldItemChargePoolInit
    | undefined;
}): CharacterHeldItemProcedure["kind"] | undefined {
  if (held.heldConsumable !== undefined) return "heldConsumable";
  return held.heldItemChargePool?.mechanics.family === "shared_charge_pool"
    ? "heldChargedItem"
    : undefined;
}
