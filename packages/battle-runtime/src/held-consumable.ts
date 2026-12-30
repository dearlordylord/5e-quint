import { AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema } from "@dnd/shared-algebras/action-economy-algebra";
import {
  PositiveElapsedTimeTicksSchema,
  TIME_SPAN_UNITS,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { CONDITIONS, UnitId } from "@dnd/shared/game-facts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import {
  AbilityScore,
  DifficultyClass,
  MovementFeet,
  type HeldOwnedItem,
} from "@dnd/shared/types";
import { AbilitySchema, DamageTypeSchema } from "@dnd/surface/surface/schema";
import { Result, Schema } from "effect";
import { BattleRoundSchema } from "./active-effect/round-codec.ts";
import { BattleD20RollModifierDeltaSchema } from "./battle-reducer/codec-building-blocks.ts";
import { BATTLE_D20_ROLL_MODIFIER_KINDS } from "./battle-reducer/domain-constants.ts";
import type {
  HeldItemChargePool,
  HeldItemChargePoolInit,
} from "./held-item-charge-pool.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";

const PositiveWholeNumberSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
);

/** One lasting effect an item gives whoever takes it. */
const HeldConsumableTimedEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("damageResistance"),
    damageType: DamageTypeSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("temporaryHitPoints"),
    amount: PositiveWholeNumberSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("d20RollModifier"),
    /** The spell whose effect this is: it doesn't combine with a casting. */
    spellCombiningKey: SpellCombiningKeySchema,
    on: Schema.NonEmptyArray(Schema.Literals(BATTLE_D20_ROLL_MODIFIER_KINDS)),
    delta: BattleD20RollModifierDeltaSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("invisibleUntilTargetAction"),
  }),
  Schema.Struct({
    /** A speed equal to the creature's Speed. One that flies can hover. */
    kind: Schema.Literal("speedEqualToSpeed"),
    speedKind: Schema.Literals(["climb", "fly"]),
  }),
  Schema.Struct({ kind: Schema.Literal("climbingCheckAdvantage") }),
  Schema.Struct({
    kind: Schema.Literal("abilityScoreFloor"),
    ability: Schema.Literal("str"),
    score: AbilityScore,
  }),
  Schema.Struct({
    /** One size larger or smaller, with what that does to Strength and hits. */
    kind: Schema.Literal("creatureSizeChange"),
    direction: Schema.Literals(["increase", "decrease"]),
  }),
  Schema.Struct({
    /** Everything Haste does while it lasts. */
    kind: Schema.Literal("compositeTargetBuff"),
    spellCombiningKey: SpellCombiningKeySchema,
    speedRatio: Schema.Struct({
      numerator: PositiveWholeNumberSchema,
      denominator: PositiveWholeNumberSchema,
    }),
    armorClassBonus: PositiveWholeNumberSchema,
    savingThrowAdvantage: Schema.Struct({
      ability: Schema.Literal("dex"),
      mode: Schema.Literal("advantage"),
    }),
    actionRestriction:
      AttackOnceOrDashDisengageHideUtilizeActionRestrictionSchema,
  }),
  Schema.Struct({
    /** Gaseous Form, which its creature can end with a Bonus Action. */
    kind: Schema.Literal("mistCloudForm"),
    hoverSpeedFeet: MovementFeet,
    damageResistances: Schema.NonEmptyArray(DamageTypeSchema),
    conditionImmunities: Schema.NonEmptyArray(Schema.Literals(CONDITIONS)),
    savingThrowAdvantages: Schema.NonEmptyArray(AbilitySchema),
  }),
]);
export type HeldConsumableTimedEffect =
  typeof HeldConsumableTimedEffectSchema.Type;

const RolledAmountSchema = Schema.Struct({
  dice: PositiveWholeNumberSchema,
  dieSize: PositiveWholeNumberSchema,
  flat: Schema.optionalKey(Schema.Int),
});

const HeldConsumableDurationSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    ticks: PositiveElapsedTimeTicksSchema,
  }),
  Schema.Struct({
    /** Rolled when somebody takes the item: "for 1d4 hours". */
    kind: Schema.Literal("rolled"),
    amount: Schema.Struct({
      dice: PositiveWholeNumberSchema,
      dieSize: PositiveWholeNumberSchema,
    }),
    unit: Schema.Literals(TIME_SPAN_UNITS),
  }),
]);
export type HeldConsumableDuration = typeof HeldConsumableDurationSchema.Type;

const HeldConsumableOutcomeSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("healing"),
    amount: RolledAmountSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("timedEffects"),
    duration: HeldConsumableDurationSchema,
    effects: Schema.NonEmptyArray(HeldConsumableTimedEffectSchema),
  }),
  Schema.Struct({
    /** What the item ends on whoever takes it. */
    kind: Schema.Literal("restoration"),
    conditions: Schema.Array(Schema.Literals(CONDITIONS)),
    allExhaustion: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("poison"),
    damage: Schema.Struct({
      amount: RolledAmountSchema,
      damageType: DamageTypeSchema,
    }),
    savingThrow: Schema.Struct({
      ability: AbilitySchema,
      dc: DifficultyClass,
    }),
    /** The condition a failed save gives, and for how long. */
    condition: Schema.Literal("poisoned"),
    durationTicks: PositiveElapsedTimeTicksSchema,
  }),
]);
export type HeldConsumableOutcome = typeof HeldConsumableOutcomeSchema.Type;

/**
 * How near the holder must be to administer an item. SRD 5.2.1 equipment.md,
 * "Potion of Healing": "administer it to another creature within 5 feet of
 * yourself". The general rule for potions names no distance.
 */
const AdministerRangeFeetSchema = MovementFeet.pipe(
  Schema.check(Schema.isBetween({ minimum: 5, maximum: 5 })),
);

const heldConsumableFields = {
  definitionId: UnitId,
  administerRangeFeet: AdministerRangeFeetSchema,
  outcome: HeldConsumableOutcomeSchema,
};

const HeldConsumableInitSchema = Schema.Struct(heldConsumableFields);
/**
 * What one copy of an item in hand does when its holder drinks it or
 * administers it, as Battle runs it.
 */
export type HeldConsumableInit = typeof HeldConsumableInitSchema.Type;

const HeldConsumableSchema = Schema.Struct({
  ...heldConsumableFields,
  disposition: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("intact") }),
    Schema.Struct({
      kind: Schema.Literal("consumed"),
      round: BattleRoundSchema,
    }),
  ]),
});
export type HeldConsumable = typeof HeldConsumableSchema.Type;

export function initializeHeldConsumable(
  init: HeldConsumableInit | undefined,
): HeldConsumable | undefined {
  return init === undefined
    ? undefined
    : { ...init, disposition: { kind: "intact" } };
}

const decodeHeldConsumableInit = Schema.decodeUnknownResult(
  HeldConsumableInitSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

const decodeHeldConsumable = Schema.decodeUnknownResult(
  HeldConsumableSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

export function heldConsumableIssue(
  heldItem: HeldOwnedItem | undefined,
  chargePool: HeldItemChargePoolInit | HeldItemChargePool | undefined,
  consumable: HeldConsumableInit | HeldConsumable | undefined,
  boundary: "initial" | "retained",
): string | null {
  if (consumable === undefined) return null;
  if (heldItem === undefined || chargePool !== undefined)
    return "A Battle held consumable requires an exclusive held item binding.";
  return Result.isFailure(
    boundary === "initial"
      ? decodeHeldConsumableInit(consumable)
      : decodeHeldConsumable(consumable),
  )
    ? "Battle held consumable facts are invalid."
    : null;
}
