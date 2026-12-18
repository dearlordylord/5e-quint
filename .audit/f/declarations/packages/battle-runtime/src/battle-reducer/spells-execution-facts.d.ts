export declare function spellAttackSequencePartName(): "attack";
export { sameStringSet } from "../same-string-set.ts";
export declare function targetSelectionFromAttachment(
  attachment: Attachment,
): TargetSelection | null;
/**
 * Check that a target-selection projection accounts for every authored field.
 * Profiles provide the keys their execution targeting actually consumes.
 */
export declare function targetSelectionHasOnlyKeys(
  selection: TargetSelection,
  supportedKeys: readonly TargetSelectionKey[],
): boolean;
/**
 * Check that an attachment's authored value accounts for every field it
 * carries. Hole protocol metadata remains outside this projection boundary.
 */
export declare function attachmentValueHasOnlyKeys(
  attachment: Attachment,
  supportedKeys: readonly AttachmentValueKey[],
): boolean;
type DamageAmountProjectionInput = {
  readonly amount: SurfaceDiceAmount;
  readonly spellLevel?: SpellLevel | undefined;
  readonly slotLevel?: SpellSlotLevel | undefined;
  readonly characterLevel?: number | null | undefined;
};
export declare function supportedDamageAmountExpr(
  input: DamageAmountProjectionInput,
): DiceExpr | null;
type CharacterThresholdTierDamageAmount = Extract<
  SurfaceDiceAmount,
  {
    readonly kind: "threshold_tiers";
  }
> & {
  readonly axis: "character";
};
export type SlotLinearDamageAmount = Extract<
  SurfaceDiceAmount,
  {
    readonly kind: "linear_per_level";
  }
> & {
  readonly axis: "slot";
  readonly base: DiceExpr & {
    readonly dieSize: number;
  };
};
export declare function slotLinearDamageAmountExpr(input: {
  readonly amount: SlotLinearDamageAmount;
  readonly spellLevel: SpellLevel;
  readonly slotLevel: SpellSlotLevel;
}): DiceExpr;
export declare function thresholdTierDamageExpr(
  amount: CharacterThresholdTierDamageAmount,
  scalingLevel: CharacterLevel,
): DiceExpr;
/**
 * A cantrip's damage expression with what the caster's features add to the
 * damage it deals (SRD 5.2.1 classes.md: Potent Spellcasting).
 */
export declare function cantripDamageExprWithFeatureBonus(
  expr: DiceExpr,
  cantripScaling:
    | {
        readonly kind: "characterLevel";
        readonly classCantripDamageBonus: number;
      }
    | {
        readonly kind: "noCharacterLevel";
      }
    | undefined,
): DiceExpr;
export declare function diceExprWithDelta(
  base: DiceExpr,
  delta: {
    readonly dice?: number;
    readonly dieSize?: number;
    readonly flat?: number;
  },
): DiceExpr;
import {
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
type DistributiveKeyOf<Value> = Value extends unknown ? keyof Value : never;
type TargetSelectionKey = Extract<DistributiveKeyOf<TargetSelection>, string>;
type AttachmentValue = Extract<
  Attachment,
  {
    readonly kind: "hole";
    readonly value: unknown;
  }
>["value"];
type AttachmentValueKey = Extract<DistributiveKeyOf<AttachmentValue>, string>;
export declare function scalarBuffSpellTargetCount(
  selection: TargetSelection,
  spellLevel: number,
  slotLevel: SpellSlotLevel,
): number | null;
export declare function scalarBuffSpellTargetCountBySlot(
  selection: TargetSelection,
  spellLevel: number,
): ((slotLevel: SpellSlotLevel) => number) | null;
export declare function targetCountBySlot(
  selection: TargetSelection,
  spellLevel: number,
): ((slotLevel: SpellSlotLevel) => number) | null;
export declare function supportedRepeatedEffectCount(
  selection: TargetSelection,
  spellLevel: number,
): ((slotLevel: SpellSlotLevel) => number) | null;
export declare function singleTargetSpellRangeFeet(
  range: Range,
): MovementFeet | null;
