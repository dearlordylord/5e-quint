import type { CharacterBattleLoadoutRef } from "./character-creature-execution-facts.ts";
import type { CharacterHeldItemProcedure } from "./character-execution-vocabulary.ts";
import type {
  HeldItemChargePool,
  HeldItemChargePoolInit,
} from "./held-item-charge-pool.ts";
import type { HeldConsumable, HeldConsumableInit } from "./held-consumable.ts";

type ItemHolder = {
  readonly selectedLoadout: Pick<
    CharacterBattleLoadoutRef,
    "heldItem" | "wornItems"
  >;
  readonly heldConsumable?: HeldConsumable | HeldConsumableInit | undefined;
  readonly heldItemChargePool?:
    | HeldItemChargePool
    | HeldItemChargePoolInit
    | undefined;
};

/** The character's items that are a source of effects of their own. */
export function characterItemProcedures(
  character: ItemHolder,
): readonly CharacterHeldItemProcedure[] {
  const { heldItem, wornItems = [] } = character.selectedLoadout;
  const kind = heldItemProcedureKind(character);
  return [
    ...(kind === undefined || heldItem === undefined
      ? []
      : [{ kind, instanceId: heldItem.instanceId }]),
    ...wornItems.flatMap(({ instanceId, benefits }) =>
      benefits.some((benefit) => benefit.kind === "thrownDetonation")
        ? [{ kind: "wornChargedItem" as const, instanceId }]
        : [],
    ),
  ];
}

/**
 * The procedure of its own that the item in hand needs as the source of its
 * effects, if any: a spell cast from an item has the spell's.
 */
function heldItemProcedureKind(
  held: ItemHolder,
): CharacterHeldItemProcedure["kind"] | undefined {
  if (held.heldConsumable !== undefined) return "heldConsumable";
  return held.heldItemChargePool?.mechanics.family === "shared_charge_pool"
    ? "heldChargedItem"
    : undefined;
}
