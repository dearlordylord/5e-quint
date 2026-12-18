import type {
  BattleInterruptRouteOptions,
  BattleResolutionResult,
  BattleResolutionInputForSubject,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
export { combatantHasPactOfTheChainSpawnedCompanion } from "./companion-reaction-feature-facts.ts";
export type PactOfTheChainFamiliarAttackSubject = Extract<
  BattleSubject,
  {
    readonly tag: "companionAttack";
  }
>;
export type PactOfTheChainFamiliarReactionAttackSubjectInput =
  BattleResolutionInputForSubject<PactOfTheChainFamiliarAttackSubject> &
    BattleInterruptRouteOptions;
export declare function resolvePactOfTheChainFamiliarReactionAttack(
  input: PactOfTheChainFamiliarReactionAttackSubjectInput,
): BattleResolutionResult;
