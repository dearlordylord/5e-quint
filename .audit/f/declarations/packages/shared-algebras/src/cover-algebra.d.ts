import type { Ability } from "@dnd/shared/game-facts";
import type {
  BonusCoverType,
  CoverType,
  RuledCoverType,
} from "@dnd/shared/types";
/** A degree of cover that still lets an attack or a spell target directly. */
export type DirectTargetCover = Exclude<CoverType, "total">;
/** The bonus Half Cover and Three-Quarters Cover add to a target's AC. */
export type CoverArmorClassBonus = 0 | 2 | 5;
/**
 * Whether a target behind the given cover can be targeted directly. Total Cover
 * prevents it; any other degree is narrowed for the AC bonus.
 */
export type CoverTargeting =
  | {
      readonly tag: "targetable";
      readonly cover: DirectTargetCover;
    }
  | {
      readonly tag: "totalCover";
    };
export declare function coverTargeting(cover: CoverType): CoverTargeting;
/**
 * The degree narrowed for an attack, or null when Total Cover prevents it. A
 * target fact without a degree is one the table ruled no cover for, so it is
 * narrowed to no cover.
 */
export declare function directTargetCover(
  cover: CoverType | undefined,
): DirectTargetCover | null;
/**
 * The bonus Half Cover and Three-Quarters Cover each give, to AC and to
 * Dexterity saving throws alike.
 */
export declare const COVER_BONUS_BY_DEGREE: {
  readonly half: 2;
  readonly threeQuarters: 5;
};
export declare const COVER_BONUSES: readonly [2, 5];
export type CoverBonus = (typeof COVER_BONUSES)[number];
export type CoverBenefit = {
  readonly [Degree in BonusCoverType]: {
    readonly cover: Degree;
    readonly bonus: (typeof COVER_BONUS_BY_DEGREE)[Degree];
  };
}[BonusCoverType];
export declare function coverBenefit(cover: BonusCoverType): CoverBenefit;
export declare function coverBonus(cover: BonusCoverType): CoverBonus;
/**
 * The degree of a target's cover that adds a bonus, or null when the target
 * has no cover.
 */
export declare function bonusCover(
  cover: DirectTargetCover,
): BonusCoverType | null;
export declare function coverArmorClassBonus(
  cover: DirectTargetCover,
): CoverArmorClassBonus;
/**
 * Whether cover can add to a saving throw of this ability. Cover's bonus is to
 * AC and Dexterity saving throws, so only a Dexterity save benefits.
 */
export declare function savingThrowBenefitsFromCover(ability: Ability): boolean;
/**
 * Whether an effect lets its saving throw take the target's cover.
 * - available: a Dexterity save adds the bonus of the target's cover.
 * - denied: the target gains no benefit from Half Cover or Three-Quarters
 *   Cover for the save, as Sacred Flame says.
 */
export declare const SAVE_COVER_BENEFITS: readonly ["available", "denied"];
export type SaveCoverBenefit = (typeof SAVE_COVER_BENEFITS)[number];
/** The AC an attack roll must meet against a target behind the given cover. */
export declare function armorClassBehindCover(
  armorClass: number,
  cover: DirectTargetCover,
): number;
/**
 * A target fact's cover field for a measured degree: the degree when there is
 * some cover, and no field when there is none.
 */
export declare function ruledCoverField(cover: CoverType): {
  readonly cover?: RuledCoverType;
};
