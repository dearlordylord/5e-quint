import type { BattleSpellCastReactionFact } from "../battle-state-execution.ts";
import type { BattleFillAfterTurnConstraintSomaticSpellFailureOutcome } from "./save-gated-turn-constraint-runtime.ts";
export type WeaponAttackOverrideFillInput = {
  readonly reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[];
};
export type WeaponAttackOverrideFillInputParseResult =
  | {
      readonly tag: "parsed";
      readonly input: WeaponAttackOverrideFillInput;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function parseWeaponAttackOverrideFillInput(
  fills: readonly BattleFillAfterTurnConstraintSomaticSpellFailureOutcome[],
): WeaponAttackOverrideFillInputParseResult;
