// How a Speed modifier changes Speed, and how it overlaps others from the
// same spell or feature. RAW:
// - .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects
//   of the same spell cast multiple times don't combine. Instead, the most
//   potent effect ... from those castings applies while their durations
//   overlap."
// - .references/srd-5.2.1/equipment.md, "Slow": "you can reduce its Speed by
//   10 feet until the start of your next turn. If the creature is hit more
//   than once by weapons that have this property, the Speed reduction doesn't
//   exceed 10 feet."
// - .references/srd-5.2.1/classes.md, "Hamstring Blow": "The target's Speed
//   is reduced by 15 feet until the start of your next turn. A target can be
//   affected by only one Hamstring Blow at a time—the most recent one."
// - .references/srd-5.2.1/classes.md, "Stunning Strike": "On a successful
//   save, the target's Speed is halved until the start of your next turn".
//   The SRD has no rule for two uses of one feature on the same creature, so
//   each halving applies (ASSUMPTIONS A82).
// - .references/srd-5.2.1/monsters-A-Z.md, Frost Giant, "Great Bow": "and the
//   target's Speed decreases by 10 feet until the end of its next turn." The
//   SRD has no rule for two such hits either, so each applies (ASSUMPTIONS
//   A137).
// - .references/srd-5.2.1/spells.md, "Giant Insect", Web Bolt: "and the
//   target's Speed is reduced to 0 until the start of the insect's next turn."
// - .references/srd-5.2.1/classes.md, "Steady Aim": "your Speed is 0 until
//   the end of the current turn."
import {
  movementFeet,
  type MovementDeltaFeet,
  type MovementFeet,
} from "@dnd/shared/types";
import type { BattleEffectExecutionRef } from "../identity.ts";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import type {
  BattleActiveEffectExpiration,
  BattleSourceTurnActiveEffectExpiration,
} from "./expiration.ts";

/** What a Speed modifier does to a creature's Speed. */
export type SpeedModifierChange =
  | { readonly kind: "delta"; readonly deltaFeet: MovementDeltaFeet }
  | {
      readonly kind: "ratio";
      readonly numerator: number;
      readonly denominator: number;
    }
  | { readonly kind: "zero" };

type SpeedModifierChangeOf<Kind extends SpeedModifierChange["kind"]> = Extract<
  SpeedModifierChange,
  { readonly kind: Kind }
>;

type ExpirationOf<Kind extends BattleActiveEffectExpiration["kind"]> = Extract<
  BattleActiveEffectExpiration,
  { readonly kind: Kind }
>;

/**
 * A spell's Speed modifier: castings of one spell follow Combining Spell
 * Effects, and it lasts as long as the spell's effect.
 */
export type SpellSpeedModifier<
  Change extends SpeedModifierChange = SpeedModifierChange,
> = {
  readonly overlap: {
    readonly kind: "sameSpell";
    readonly spellCombiningKey: SpellCombiningKey;
  };
} & (Change extends { readonly kind: "zero" }
  ? {
      readonly change: Change;
      readonly lethargyConditionEffectRef: BattleEffectExecutionRef;
      readonly expiresAt: ExpirationOf<"endOfTurn">;
    }
  : {
      readonly change: Change;
      readonly expiresAt: BattleActiveEffectExpiration;
    });

/**
 * Weapon Mastery Slow's reduction, until the start of the attacker's next
 * turn. Together, Slow's reductions don't exceed its cap.
 */
export type WeaponMasteryCappedSpeedModifier = {
  readonly change: SpeedModifierChangeOf<"delta">;
  readonly overlap: {
    readonly kind: "reductionCap";
    readonly feature: "weaponMasterySlow";
  };
  readonly expiresAt: ExpirationOf<"startOfTurn">;
};

/**
 * Frost's Chill's reduction, until the start of the Goliath's next turn. Each
 * one applies.
 */
export type FrostsChillSpeedModifier = {
  readonly change: SpeedModifierChangeOf<"delta">;
  readonly overlap: {
    readonly kind: "eachApplies";
    readonly feature: "frostsChill";
  };
  readonly expiresAt: ExpirationOf<"startOfTurn">;
};

/**
 * Hamstring Blow's reduction, until the start of its source's next turn. Only
 * the most recent applies.
 */
export type HamstringBlowSpeedModifier = {
  readonly change: SpeedModifierChangeOf<"delta">;
  readonly overlap: {
    readonly kind: "mostRecentOnly";
    readonly feature: "hamstringBlow";
  };
  readonly expiresAt: BattleSourceTurnActiveEffectExpiration;
};

/**
 * Stunning Strike's halving, until the start of the monk's next turn. Each
 * one applies.
 */
export type StunningStrikeSpeedModifier = {
  readonly change: SpeedModifierChangeOf<"ratio">;
  readonly overlap: {
    readonly kind: "eachApplies";
    readonly feature: "stunningStrike";
  };
  readonly expiresAt: ExpirationOf<"startOfTurn">;
};

/**
 * A stat block attack's decrease, until the end of its target's next turn.
 * Each one applies.
 */
export type StatBlockAttackSpeedModifier = {
  readonly change: SpeedModifierChangeOf<"delta">;
  readonly overlap: {
    readonly kind: "eachApplies";
    readonly feature: "statBlockAttack";
  };
  readonly expiresAt: ExpirationOf<"endOfTurn">;
};

/**
 * A stat block attack's Speed 0, until the start of the attacker's next turn.
 * Each one applies.
 */
export type StatBlockAttackSpeedZeroModifier = {
  readonly change: SpeedModifierChangeOf<"zero">;
  readonly overlap: {
    readonly kind: "eachApplies";
    readonly feature: "statBlockAttackSpeedZero";
  };
  readonly expiresAt: ExpirationOf<"startOfTurn">;
};

/** Steady Aim's Speed 0, until the end of the current turn. */
export type SteadyAimSpeedModifier = {
  readonly change: SpeedModifierChangeOf<"zero">;
  readonly overlap: {
    readonly kind: "mostRecentOnly";
    readonly feature: "steadyAim";
  };
  readonly expiresAt: ExpirationOf<"endOfTurn">;
};

/**
 * A feature's Speed modifier. Each feature has its own change, the overlap its
 * text states, and its own end.
 */
export type FeatureSpeedModifier =
  | WeaponMasteryCappedSpeedModifier
  | FrostsChillSpeedModifier
  | HamstringBlowSpeedModifier
  | StunningStrikeSpeedModifier
  | StatBlockAttackSpeedModifier
  | StatBlockAttackSpeedZeroModifier
  | SteadyAimSpeedModifier;

/** The feature a Speed modifier came from. */
export type SpeedModifierFeature = FeatureSpeedModifier["overlap"]["feature"];

/** The features whose Speed modifiers change Speed by a change of one kind. */
export type SpeedModifierFeatureWithChange<
  Kind extends SpeedModifierChange["kind"],
> = Extract<
  FeatureSpeedModifier,
  { readonly change: { readonly kind: Kind } }
>["overlap"]["feature"];

/** A Speed modifier from a spell or a feature. */
export type SpeedModifier = SpellSpeedModifier | FeatureSpeedModifier;

/** The features whose reductions together don't exceed a cap. */
export type SpeedReductionCapFeature = Extract<
  FeatureSpeedModifier,
  { readonly overlap: { readonly kind: "reductionCap" } }
>["overlap"]["feature"];

/** Slow: "the Speed reduction doesn't exceed 10 feet". */
export const SPEED_REDUCTION_CAP_FEET: Readonly<
  Record<SpeedReductionCapFeature, MovementFeet>
> = { weaponMasterySlow: movementFeet(10) };
