// How a Speed modifier changes Speed, and how it overlaps others from the
// same spell or feature. RAW:
// - .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects
//   of the same spell cast multiple times don't combine. Instead, the most
//   potent effect ... from those castings applies while their durations
//   overlap."
// - .references/srd-5.2.1/equipment.md, "Slow": "If the creature is hit more
//   than once by weapons that have this property, the Speed reduction doesn't
//   exceed 10 feet."
// - .references/srd-5.2.1/classes.md, "Hamstring Blow": "A target can be
//   affected by only one Hamstring Blow at a time—the most recent one."
// - .references/srd-5.2.1/classes.md, "Stunning Strike": "On a successful
//   save, the target's Speed is halved". The SRD has no rule for two uses of
//   one feature on the same creature, so each halving applies.
import type { MovementDeltaFeet, MovementFeet } from "@dnd/shared/types";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";

/** What a Speed modifier does to a creature's Speed. */
export type SpeedModifierChange =
  | { readonly kind: "delta"; readonly deltaFeet: MovementDeltaFeet }
  | {
      readonly kind: "ratio";
      readonly numerator: number;
      readonly denominator: number;
    }
  | { readonly kind: "zero" };

/** The features that make Speed modifiers, each overlapping only its own. */
export const SPEED_MODIFIER_FEATURES = [
  "weaponMasterySlow",
  "hamstringBlow",
  "stunningStrike",
  "steadyAim",
] as const;
export type SpeedModifierFeature = (typeof SPEED_MODIFIER_FEATURES)[number];

/**
 * How a Speed modifier overlaps the others from the same spell or feature:
 * castings of one spell follow Combining Spell Effects, a feature follows the
 * policy its text states, and each modifier of a feature whose text states
 * none applies.
 */
export type SpeedModifierOverlap =
  | {
      readonly kind: "sameSpell";
      readonly spellCombiningKey: SpellCombiningKey;
    }
  | {
      readonly kind: "mostRecentOnly";
      readonly feature: SpeedModifierFeature;
    }
  | {
      readonly kind: "reductionCap";
      readonly feature: SpeedModifierFeature;
      readonly capFeet: MovementFeet;
    }
  | {
      readonly kind: "eachApplies";
      readonly feature: SpeedModifierFeature;
    };

/**
 * A Speed modifier's change, with how it overlaps the others of its spell or
 * feature. Only a reduction in feet can be capped.
 */
export type SpeedModifier =
  | {
      readonly change: SpeedModifierChange;
      readonly overlap: Exclude<
        SpeedModifierOverlap,
        { readonly kind: "reductionCap" }
      >;
    }
  | {
      readonly change: Extract<SpeedModifierChange, { readonly kind: "delta" }>;
      readonly overlap: Extract<
        SpeedModifierOverlap,
        { readonly kind: "reductionCap" }
      >;
    };
