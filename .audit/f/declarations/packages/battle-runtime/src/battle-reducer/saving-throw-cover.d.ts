import type { BonusCoverType } from "@dnd/shared/types";
import type {
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleHole,
  BattleSavingThrowBonusProjection,
  BattleSpellSaveCover,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
/**
 * Whether a saving throw hole lets cover add to the save.
 * - noCoverBenefit: cover adds nothing, because the save isn't a Dexterity
 *   save or the effect gives no benefit from Half Cover or Three-Quarters
 *   Cover for it.
 * - coverBenefit: each target adds the bonus of its degree of cover against
 *   the effect.
 */
export declare const SAVING_THROW_COVER_RULINGS: readonly [
  "noCoverBenefit",
  "coverBenefit",
];
export type SavingThrowCoverRuling =
  (typeof SAVING_THROW_COVER_RULINGS)[number];
type SavingThrowOutcomeHole = Extract<
  BattleHole,
  {
    readonly kind: "savingThrowOutcome";
  }
>;
type SavingThrowOutcomeFill = Extract<
  BattleFill,
  {
    readonly kind: "savingThrowOutcome";
  }
>;
/** Selected targets and the complete evidence used to admit them. */
export type SpellSaveTargetSelection = {
  readonly targetIds: readonly CombatantId[];
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
};
/** Whether this saving throw hole lets cover add to the save. */
export declare function savingThrowCoverRuling(
  hole: Pick<SavingThrowOutcomeHole, "ability"> & {
    readonly saveCover?: BattleSpellSaveCover;
  },
): SavingThrowCoverRuling;
/** The flat bonus a target adds to a Dexterity save for its degree of cover. */
export declare function coverSavingThrowFlatBonus(
  targetId: CombatantId,
  cover: BonusCoverType,
): Extract<
  BattleSavingThrowBonusProjection,
  {
    readonly kind: "cover";
  }
>;
/** Project cover from the same admission that makes each spell target legal. */
export declare function spellTargetSaveCover(input: {
  readonly ruling: SavingThrowCoverRuling;
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly targetSelection: SpellSaveTargetSelection | undefined;
}): {
  readonly ruledTargetIds: readonly CombatantId[];
  readonly flatBonuses: readonly Extract<
    BattleSavingThrowBonusProjection,
    {
      readonly kind: "cover";
    }
  >[];
};
/**
 * Why a saving throw fill's outcome cover doesn't answer its hole, or null. A
 * covered outcome needs a hole that lets cover add to the save, and a target
 * whose cover the hole didn't already take from its spell's targeting.
 */
export declare function savingThrowOutcomeCoverIssue(input: {
  readonly fill: SavingThrowOutcomeFill;
  readonly hole: SavingThrowOutcomeHole;
}): string | null;
export {};
