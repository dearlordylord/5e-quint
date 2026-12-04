import { UnitId } from "@dnd/shared/game-facts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import type { HeldOwnedItem } from "@dnd/shared/types";
import { ConsumableHealingMagicItemMechanicsSchema } from "@dnd/surface/surface/schema";
import { Result, Schema } from "effect";
import type {
  HeldItemChargePool,
  HeldItemChargePoolInit,
} from "./held-item-charge-pool.ts";
import { BattleRoundSchema } from "./active-effect/round-codec.ts";

const heldConsumableHealingFields = {
  definitionId: UnitId,
  mechanics: ConsumableHealingMagicItemMechanicsSchema,
};

const HeldConsumableHealingInitSchema = Schema.Struct(
  heldConsumableHealingFields,
);
export type HeldConsumableHealingInit =
  typeof HeldConsumableHealingInitSchema.Type;

const HeldConsumableHealingSchema = Schema.Struct({
  ...heldConsumableHealingFields,
  disposition: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("intact") }),
    Schema.Struct({
      kind: Schema.Literal("consumed"),
      round: BattleRoundSchema,
    }),
  ]),
});
export type HeldConsumableHealing = typeof HeldConsumableHealingSchema.Type;

export function initializeHeldConsumableHealing(
  init: HeldConsumableHealingInit | undefined,
): HeldConsumableHealing | undefined {
  return init === undefined
    ? undefined
    : { ...init, disposition: { kind: "intact" } };
}

const decodeHeldConsumableHealingInit = Schema.decodeUnknownResult(
  HeldConsumableHealingInitSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

const decodeHeldConsumableHealing = Schema.decodeUnknownResult(
  HeldConsumableHealingSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

export function heldConsumableHealingIssue(
  heldItem: HeldOwnedItem | undefined,
  chargePool: HeldItemChargePoolInit | HeldItemChargePool | undefined,
  consumable: HeldConsumableHealingInit | HeldConsumableHealing | undefined,
  boundary: "initial" | "retained",
): string | null {
  if (consumable === undefined) return null;
  if (heldItem === undefined || chargePool !== undefined)
    return "Battle consumable healing requires an exclusive held item binding.";
  return Result.isFailure(
    boundary === "initial"
      ? decodeHeldConsumableHealingInit(consumable)
      : decodeHeldConsumableHealing(consumable),
  )
    ? "Battle held consumable healing facts are invalid."
    : null;
}
