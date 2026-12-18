import type {
  ActionSpellBattleResolutionInput,
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BonusActionDashSpellBattleResolutionInput,
  BonusActionSpellBattleResolutionInput,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { SpellMetamagicApplicationFact } from "./metamagic-support.ts";
export { turnConstraintSomaticSpellFailureOutcomeHole } from "./save-gated-turn-constraint-facts.ts";
export {
  battleStateWithReconciledCurrentActorTurnConstraint,
  combatantHasSaveGatedTurnConstraintAttackCap,
  combatantHasSaveGatedTurnConstraintBundle,
  saveGatedTurnConstraintActionOrBonusActionTurnResources,
} from "./save-gated-turn-constraint-turn-resources.ts";
type SaveGatedSomaticSpellFailureSubject =
  | ActionSpellBattleResolutionInput["subject"]
  | BonusActionSpellBattleResolutionInput["subject"]
  | BonusActionDashSpellBattleResolutionInput["subject"];
export type BattleFillAfterTurnConstraintSomaticSpellFailureOutcome = Exclude<
  BattleFill,
  {
    readonly kind: "turnConstraintSomaticSpellFailureOutcome";
  }
>;
type TurnConstraintSomaticSpellFailureResolution =
  | {
      readonly tag: "continue";
      readonly fills: readonly BattleFillAfterTurnConstraintSomaticSpellFailureOutcome[];
    }
  | BattleResolutionResult;
export declare function resolveSaveGatedTurnConstraintSomaticSpellFailure(input: {
  readonly state: BattleState;
  readonly castingState: BattleState;
  readonly subject: SaveGatedSomaticSpellFailureSubject;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly fills: readonly BattleFill[];
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): TurnConstraintSomaticSpellFailureResolution;
export declare function fillsAfterTurnConstraintSomaticSpellFailureOutcome(
  fills: readonly BattleFill[],
): readonly BattleFillAfterTurnConstraintSomaticSpellFailureOutcome[];
