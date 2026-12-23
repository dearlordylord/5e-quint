import { UnitId } from "@dnd/shared/game-facts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { ResourceCount, type HeldOwnedItem } from "@dnd/shared/types";
import {
  HELD_ITEM_LAST_CHARGE_DESTRUCTION,
  ItemChargeActivationIdSchema,
  SharedChargePoolMagicItemMechanicsSchema,
} from "@dnd/surface/surface/schema";
import { Result, Schema } from "effect";
import { BattleRoundSchema } from "./active-effect/round-codec.ts";
import { BattleHoleIdSchema } from "./identity.ts";

const LastChargeDestructionSchema = Schema.Struct({
  kind: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.kind),
  die: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.die),
  destroyOn: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.destroyOn),
});
export type HeldItemLastChargeDestruction =
  typeof LastChargeDestructionSchema.Type;

const poolFacts = {
  definitionId: UnitId,
  mechanics: SharedChargePoolMagicItemMechanicsSchema,
};
const livePoolFields = {
  ...poolFacts,
  lastChargeDestruction: Schema.optionalKey(LastChargeDestructionSchema),
  /**
   * Present when the item requires Attunement its holder lacks: the item keeps
   * its charges, and the holder can't use them. Only a Short Rest attunes, so
   * this lasts the whole battle.
   */
  unattuned: Schema.optionalKey(Schema.Literal(true)),
};
const HeldItemChargePoolInitSchema = Schema.Struct({
  ...livePoolFields,
  remaining: ResourceCount,
});
export type HeldItemChargePoolInit = typeof HeldItemChargePoolInitSchema.Type;

const HeldItemChargePoolSchema = Schema.Union([
  Schema.Struct({
    ...livePoolFields,
    disposition: Schema.Struct({
      kind: Schema.Literal("live"),
      remaining: ResourceCount,
    }),
  }),
  Schema.Struct({
    ...poolFacts,
    lastChargeDestruction: LastChargeDestructionSchema,
    disposition: Schema.Struct({
      kind: Schema.Literal("destroyed"),
      activationId: ItemChargeActivationIdSchema,
      round: BattleRoundSchema,
      preSpendRemaining: ResourceCount,
      result: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.destroyOn),
      holeId: BattleHoleIdSchema,
    }),
  }),
]);
export type HeldItemChargePool = typeof HeldItemChargePoolSchema.Type;
export const equivalentHeldItemChargePools = Schema.toEquivalence(
  HeldItemChargePoolSchema,
);

export function initializeHeldItemChargePool({
  remaining,
  ...pool
}: HeldItemChargePoolInit): HeldItemChargePool {
  return { ...pool, disposition: { kind: "live", remaining } };
}

export function heldItemChargePoolInitIssue(
  heldItem: HeldOwnedItem | undefined,
  pool: HeldItemChargePoolInit | undefined,
): string | null {
  if (pool === undefined) return null;
  if (!Schema.is(HeldItemChargePoolInitSchema)(pool))
    return "Battle held item charge Pool facts are invalid.";
  return heldItemChargePoolIssue(heldItem, initializeHeldItemChargePool(pool));
}

const decodeHeldItemChargePool = Schema.decodeUnknownResult(
  HeldItemChargePoolSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

export function heldItemChargePoolIssue(
  heldItem: HeldOwnedItem | undefined,
  pool: HeldItemChargePool | undefined,
): string | null {
  if (pool === undefined) return null;
  if (heldItem === undefined)
    return "Battle charge Pool is missing its held item binding.";
  if (Result.isFailure(decodeHeldItemChargePool(pool)))
    return "Battle held item charge Pool facts are invalid.";
  const { disposition, mechanics } = pool;
  if (disposition.kind === "live")
    return disposition.remaining > mechanics.pool.cap.uses
      ? "Battle held item balance exceeds its charge Pool cap."
      : null;
  return heldItemDestructionActivationIssue(mechanics, disposition);
}

function heldItemDestructionActivationIssue(
  mechanics: HeldItemChargePool["mechanics"],
  disposition: Extract<
    HeldItemChargePool["disposition"],
    { kind: "destroyed" }
  >,
): string | null {
  const activation = mechanics.activations.find(
    ({ activationId }) => activationId === disposition.activationId,
  );
  return activation !== undefined &&
    activation.phase.effects.length === 1 &&
    activation.chargeCost === disposition.preSpendRemaining
    ? null
    : "Saved Battle held item destruction lacks an admitted last-charge activation.";
}
