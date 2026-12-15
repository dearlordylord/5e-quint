// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.class-cantrip-damage-modifier
export function spellAttackSequencePartName(): "attack" {
  return "attack";
}

export { sameStringSet } from "../same-string-set.ts";

export function targetSelectionFromAttachment(
  attachment: Attachment,
): TargetSelection | null {
  return attachment.kind === "hole" && attachment.value.kind === "target"
    ? attachment.value.selection
    : null;
}

/**
 * Check that a target-selection projection accounts for every authored field.
 * Profiles provide the keys their execution targeting actually consumes.
 */
export function targetSelectionHasOnlyKeys(
  selection: TargetSelection,
  supportedKeys: readonly TargetSelectionKey[],
): boolean {
  return Object.keys(selection).every((key) =>
    supportedKeys.some((supportedKey) => supportedKey === key),
  );
}

/**
 * Check that an attachment's authored value accounts for every field it
 * carries. Hole protocol metadata remains outside this projection boundary.
 */
export function attachmentValueHasOnlyKeys(
  attachment: Attachment,
  supportedKeys: readonly AttachmentValueKey[],
): boolean {
  const value = attachment.kind === "hole" ? attachment.value : attachment;
  return Object.keys(value).every((key) =>
    supportedKeys.some((supportedKey) => supportedKey === key),
  );
}

type DamageAmountProjectionInput = {
  readonly amount: SurfaceDiceAmount;
  readonly spellLevel?: SpellLevel | undefined;
  readonly slotLevel?: SpellSlotLevel | undefined;
  readonly characterLevel?: number | null | undefined;
};

export function supportedDamageAmountExpr(
  input: DamageAmountProjectionInput,
): DiceExpr | null {
  const { amount } = input;
  if (input.characterLevel === null) {
    const base = characterScalingBaseDamage(amount);
    if (base !== null) return base;
  }
  if (amount.kind === "fixed") return amount.expr;
  if (
    isCharacterThresholdTierDamageAmount(amount) &&
    isCharacterLevel(input.characterLevel)
  ) {
    return thresholdTierDamageExpr(amount, input.characterLevel);
  }
  if (
    amount.kind === "threshold_tiers_exploding_max_die" &&
    amount.axis === "character" &&
    input.characterLevel !== undefined &&
    input.characterLevel !== null
  ) {
    const characterLevel = input.characterLevel;
    return amount.tiers.reduce<DiceExpr>(
      (expr: DiceExpr, tier: ExplodingMaxDieThresholdTier): DiceExpr =>
        characterLevel >= tier.atLevel
          ? diceExprWithDelta(expr, { dice: tier.dice })
          : expr,
      { dice: amount.baseDice, dieSize: amount.dieSize },
    );
  }
  if (isSlotScalingDamageInput(input)) {
    return slotLinearDamageAmountExpr(input);
  }
  return null;
}

function characterScalingBaseDamage(
  amount: SurfaceDiceAmount,
): DiceExpr | null {
  if (amount.kind === "threshold_tiers" && amount.axis === "character")
    return amount.base;
  if (
    amount.kind === "threshold_tiers_exploding_max_die" &&
    amount.axis === "character"
  )
    return { dice: amount.baseDice, dieSize: amount.dieSize };
  return null;
}

function isSlotScalingDamageInput(
  input: DamageAmountProjectionInput,
): input is DamageAmountProjectionInput & {
  readonly amount: SlotLinearDamageAmount;
  readonly spellLevel: SpellLevel;
  readonly slotLevel: SpellSlotLevel;
} {
  return (
    isSlotLinearDamageAmount(input.amount) &&
    input.spellLevel !== undefined &&
    input.slotLevel !== undefined &&
    (input.amount.startingAtLevel === input.spellLevel ||
      input.amount.startingAtLevel === input.spellLevel + 1)
  );
}

type CharacterThresholdTierDamageAmount = Extract<
  SurfaceDiceAmount,
  { readonly kind: "threshold_tiers" }
> & { readonly axis: "character" };

export type SlotLinearDamageAmount = Extract<
  SurfaceDiceAmount,
  { readonly kind: "linear_per_level" }
> & {
  readonly axis: "slot";
  readonly base: DiceExpr & { readonly dieSize: number };
};

function isSlotLinearDamageAmount(
  amount: SurfaceDiceAmount,
): amount is SlotLinearDamageAmount {
  return (
    amount.kind === "linear_per_level" &&
    amount.axis === "slot" &&
    amount.base.dieSize !== undefined
  );
}

export function slotLinearDamageAmountExpr(input: {
  readonly amount: SlotLinearDamageAmount;
  readonly spellLevel: SpellLevel;
  readonly slotLevel: SpellSlotLevel;
}): DiceExpr {
  const { amount } = input;
  const firstIncreasedSlot = amount.startingAtLevel === input.spellLevel + 1;
  const slotDelta = Math.max(
    0,
    Number(input.slotLevel) -
      amount.startingAtLevel +
      (firstIncreasedSlot ? 1 : 0),
  );
  return {
    dice: amount.base.dice + (amount.perLevel?.dice ?? 0) * slotDelta,
    dieSize: amount.base.dieSize,
    ...optionalProperty("flat", amount.base.flat),
  };
}

function isCharacterThresholdTierDamageAmount(
  amount: SurfaceDiceAmount,
): amount is CharacterThresholdTierDamageAmount {
  return amount.kind === "threshold_tiers" && amount.axis === "character";
}

function isCharacterLevel(
  value: number | null | undefined,
): value is CharacterLevel {
  return (
    value !== undefined &&
    value !== null &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 20
  );
}

export function thresholdTierDamageExpr(
  amount: CharacterThresholdTierDamageAmount,
  scalingLevel: CharacterLevel,
): DiceExpr {
  return amount.tiers.reduce(
    (expr, tier) =>
      scalingLevel >= tier.atLevel
        ? diceExprWithDelta(expr, tier.override)
        : expr,
    amount.base,
  );
}

/**
 * A cantrip's damage expression with what the caster's features add to the
 * damage it deals (SRD 5.2.1 classes.md: Potent Spellcasting).
 */
export function cantripDamageExprWithFeatureBonus(
  expr: DiceExpr,
  cantripScaling:
    | {
        readonly kind: "characterLevel";
        readonly classCantripDamageBonus: number;
      }
    | { readonly kind: "noCharacterLevel" }
    | undefined,
): DiceExpr {
  const bonus =
    cantripScaling?.kind === "characterLevel"
      ? cantripScaling.classCantripDamageBonus
      : 0;
  return bonus === 0 ? expr : { ...expr, flat: (expr.flat ?? 0) + bonus };
}

export function diceExprWithDelta(
  base: DiceExpr,
  delta: {
    readonly dice?: number;
    readonly dieSize?: number;
    readonly flat?: number;
  },
): DiceExpr {
  return {
    dice: delta.dice ?? base.dice,
    dieSize: delta.dieSize ?? base.dieSize,
    ...((delta.flat ?? base.flat) === undefined
      ? {}
      : { flat: delta.flat ?? base.flat }),
  };
}
import { optionalProperty } from "../optional-property.ts";
import {
  movementFeet,
  type CharacterLevel,
  type MovementFeet,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import type {
  Attachment,
  DiceAmount as SurfaceDiceAmount,
  DiceExpr,
  Range,
  SpellLevel,
  TargetSelection,
} from "@dnd/surface/surface/types";
import { isFixedDistancePointRange } from "@dnd/surface/surface/types";

type DistributiveKeyOf<Value> = Value extends unknown ? keyof Value : never;
type TargetSelectionKey = Extract<DistributiveKeyOf<TargetSelection>, string>;
type AttachmentValue = Extract<
  Attachment,
  { readonly kind: "hole"; readonly value: unknown }
>["value"];
type AttachmentValueKey = Extract<DistributiveKeyOf<AttachmentValue>, string>;

type ExplodingMaxDieThresholdTier = {
  readonly atLevel: number;
  readonly dice: number;
};

export function scalarBuffSpellTargetCount(
  selection: TargetSelection,
  spellLevel: number,
  slotLevel: SpellSlotLevel,
): number | null {
  const countBySlot = targetCountBySlot(selection, spellLevel);
  return countBySlot === null ? null : countBySlot(slotLevel);
}

export function scalarBuffSpellTargetCountBySlot(
  selection: TargetSelection,
  spellLevel: number,
): ((slotLevel: SpellSlotLevel) => number) | null {
  return targetCountBySlot(selection, spellLevel);
}

export function targetCountBySlot(
  selection: TargetSelection,
  spellLevel: number,
): ((slotLevel: SpellSlotLevel) => number) | null {
  if (selection.mode === "one") return () => 1;
  if (selection.mode !== "choose_up_to" || selection.count === undefined) {
    return null;
  }
  const count = selection.count;
  if (typeof count === "number") return () => count;
  if (count.kind !== "linear") return null;
  const baseLevel = count.baseLevel ?? spellLevel;
  return (slotLevel) =>
    count.base +
    Math.max(0, Number(slotLevel) - baseLevel) * count.perSlotAboveBase;
}

export function supportedRepeatedEffectCount(
  selection: TargetSelection,
  spellLevel: number,
): ((slotLevel: SpellSlotLevel) => number) | null {
  if (selection.mode !== "choose_up_to" || selection.repeatsAllowed !== true) {
    return null;
  }
  const count = selection.count;
  if (typeof count === "number") return () => count;
  if (count.kind !== "linear") return null;
  const baseLevel = count.baseLevel ?? spellLevel;
  return (slotLevel) =>
    count.base +
    Math.max(0, Number(slotLevel) - baseLevel) * count.perSlotAboveBase;
}

export function singleTargetSpellRangeFeet(range: Range): MovementFeet | null {
  if (isFixedDistancePointRange(range)) {
    return movementFeet(range.feet);
  }
  return range.kind === "touch" ? movementFeet(5) : null;
}
