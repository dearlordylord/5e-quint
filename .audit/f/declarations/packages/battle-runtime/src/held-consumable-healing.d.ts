import type { HeldOwnedItem } from "@dnd/shared/types";
import { Schema } from "effect";
import type {
  HeldItemChargePool,
  HeldItemChargePoolInit,
} from "./held-item-charge-pool.ts";
declare const HeldConsumableHealingInitSchema: Schema.Struct<{
  definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
  mechanics: Schema.Struct<{
    readonly family: Schema.Literal<"consumable_healing">;
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"bonus_action">;
    }>;
    readonly recipient: Schema.Struct<{
      readonly kind: Schema.Literal<"drink_or_administer">;
      readonly administerRangeFeet: Schema.Literal<5>;
      readonly requirement: Schema.Literal<"swallow">;
    }>;
    readonly amount: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly expr: Schema.Struct<{
        readonly dice: Schema.Number;
        readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
        readonly flat: Schema.optionalKey<Schema.Int>;
      }>;
    }>;
  }>;
}>;
export type HeldConsumableHealingInit =
  typeof HeldConsumableHealingInitSchema.Type;
declare const HeldConsumableHealingSchema: Schema.Struct<{
  readonly definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly mechanics: Schema.Struct<{
    readonly family: Schema.Literal<"consumable_healing">;
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"bonus_action">;
    }>;
    readonly recipient: Schema.Struct<{
      readonly kind: Schema.Literal<"drink_or_administer">;
      readonly administerRangeFeet: Schema.Literal<5>;
      readonly requirement: Schema.Literal<"swallow">;
    }>;
    readonly amount: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly expr: Schema.Struct<{
        readonly dice: Schema.Number;
        readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
        readonly flat: Schema.optionalKey<Schema.Int>;
      }>;
    }>;
  }>;
  readonly disposition: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"intact">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"consumed">;
        readonly round: Schema.brand<
          Schema.brand<Schema.Number, "PositiveInteger">,
          "Round"
        >;
      }>,
    ]
  >;
}>;
export type HeldConsumableHealing = typeof HeldConsumableHealingSchema.Type;
export declare function initializeHeldConsumableHealing(
  init: HeldConsumableHealingInit | undefined,
): HeldConsumableHealing | undefined;
export declare function heldConsumableHealingIssue(
  heldItem: HeldOwnedItem | undefined,
  chargePool: HeldItemChargePoolInit | HeldItemChargePool | undefined,
  consumable: HeldConsumableHealingInit | HeldConsumableHealing | undefined,
  boundary: "initial" | "retained",
): string | null;
export {};
