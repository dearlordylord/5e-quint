import { UnitId } from "@dnd/shared/game-facts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { ResourceCount, type HeldOwnedItem } from "@dnd/shared/types";
import {
  HELD_ITEM_LAST_CHARGE_DESTRUCTION,
  ItemChargeActivationIdSchema,
  SharedChargePoolMagicItemMechanicsSchema,
  SpellcastingChargePoolMagicItemMechanicsSchema,
} from "@dnd/surface/surface/schema";
import { Result, Schema } from "effect";
import { BattleRoundSchema } from "./active-effect/round-codec.ts";
import { heldItemActivationOutcome } from "./held-item-activation-outcome.ts";
import { BattleHoleIdSchema } from "./identity.ts";

const LastChargeDestructionSchema = Schema.Struct({
  kind: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.kind),
  die: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.die),
  destroyOn: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.destroyOn),
});
export type HeldItemLastChargeDestruction =
  typeof LastChargeDestructionSchema.Type;

const activationPoolFacts = {
  definitionId: UnitId,
  mechanics: SharedChargePoolMagicItemMechanicsSchema,
};
const spellcastingPoolFacts = {
  definitionId: UnitId,
  mechanics: SpellcastingChargePoolMagicItemMechanicsSchema,
};
const intactPoolFields = {
  lastChargeDestruction: Schema.optionalKey(LastChargeDestructionSchema),
  /**
   * Present when the item requires Attunement its holder lacks: the item keeps
   * its charges, and the holder can't use them. Only a Short Rest attunes, so
   * this lasts the whole battle.
   */
  unattuned: Schema.optionalKey(Schema.Literal(true)),
};
const HeldItemChargePoolInitSchema = Schema.Struct({
  definitionId: UnitId,
  mechanics: Schema.Union([
    SharedChargePoolMagicItemMechanicsSchema,
    SpellcastingChargePoolMagicItemMechanicsSchema,
  ]),
  ...intactPoolFields,
  remaining: ResourceCount,
});
export type HeldItemChargePoolInit = typeof HeldItemChargePoolInitSchema.Type;

const LiveDispositionSchema = Schema.Struct({
  kind: Schema.Literal("live"),
  remaining: ResourceCount,
});
const destructionRollFields = {
  kind: Schema.Literal("destroyed"),
  round: BattleRoundSchema,
  result: Schema.Literal(HELD_ITEM_LAST_CHARGE_DESTRUCTION.destroyOn),
  holeId: BattleHoleIdSchema,
};

const HeldItemActivationPoolSchema = Schema.Union([
  Schema.Struct({
    ...activationPoolFacts,
    ...intactPoolFields,
    disposition: LiveDispositionSchema,
  }),
  Schema.Struct({
    ...activationPoolFacts,
    lastChargeDestruction: LastChargeDestructionSchema,
    disposition: Schema.Struct({
      ...destructionRollFields,
      activationId: ItemChargeActivationIdSchema,
      preSpendRemaining: ResourceCount,
    }),
  }),
]);
export type HeldItemActivationPool = typeof HeldItemActivationPoolSchema.Type;

const HeldItemSpellcastingPoolSchema = Schema.Union([
  Schema.Struct({
    ...spellcastingPoolFacts,
    ...intactPoolFields,
    disposition: LiveDispositionSchema,
  }),
  Schema.Struct({
    ...spellcastingPoolFacts,
    ...intactPoolFields,
    lastChargeDestruction: LastChargeDestructionSchema,
    /** A spell took the last charge, and the item's destruction roll is owed. */
    disposition: Schema.Struct({ kind: Schema.Literal("lastChargeSpent") }),
  }),
  Schema.Struct({
    ...spellcastingPoolFacts,
    lastChargeDestruction: LastChargeDestructionSchema,
    disposition: Schema.Struct(destructionRollFields),
  }),
]);
export type HeldItemSpellcastingPool =
  typeof HeldItemSpellcastingPoolSchema.Type;

const HeldItemChargePoolSchema = Schema.Union([
  HeldItemActivationPoolSchema,
  HeldItemSpellcastingPoolSchema,
]);
export type HeldItemChargePool = typeof HeldItemChargePoolSchema.Type;
export const equivalentHeldItemChargePools = Schema.toEquivalence(
  HeldItemChargePoolSchema,
);

export function isHeldItemActivationPool(
  pool: HeldItemChargePool,
): pool is HeldItemActivationPool {
  return pool.mechanics.family === "shared_charge_pool";
}

export function isHeldItemSpellcastingPool(
  pool: HeldItemChargePool,
): pool is HeldItemSpellcastingPool {
  return pool.mechanics.family === "spellcasting_charge_pool";
}

/** A pool whose item is still there. */
type IntactHeldItemChargePool = Exclude<
  HeldItemChargePool,
  { readonly disposition: { readonly kind: "destroyed" } }
>;

export function isIntactHeldItemPool(
  pool: HeldItemChargePool,
): pool is IntactHeldItemChargePool {
  return pool.disposition.kind !== "destroyed";
}

export function initializeHeldItemChargePool({
  remaining,
  mechanics,
  ...facts
}: HeldItemChargePoolInit): HeldItemChargePool {
  const pool = { ...facts, disposition: { kind: "live", remaining } } as const;
  return mechanics.family === "shared_charge_pool"
    ? { ...pool, mechanics }
    : { ...pool, mechanics };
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
  const { disposition } = pool;
  if (disposition.kind === "live")
    return disposition.remaining > pool.mechanics.pool.cap.uses
      ? "Battle held item balance exceeds its charge Pool cap."
      : null;
  return isHeldItemActivationPool(pool)
    ? heldItemDestructionActivationIssue(pool)
    : null;
}

function heldItemDestructionActivationIssue({
  mechanics,
  disposition,
}: HeldItemActivationPool): string | null {
  if (disposition.kind !== "destroyed") return null;
  const activation = mechanics.activations.find(
    ({ activationId }) => activationId === disposition.activationId,
  );
  return activation !== undefined &&
    heldItemActivationOutcome(activation) !== undefined &&
    activation.chargeCost === disposition.preSpendRemaining
    ? null
    : "Saved Battle held item destruction lacks an admitted last-charge activation.";
}
