import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput,
  AttackBattleResolutionInput,
  BattleInterruptRouteOptions,
  BattleAttackHostSubject,
  BattleFill,
  BattleResolutionResult,
  BattleResolutionInputForSubject,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";

export type BattleAttackContinuationResolutionInput = {
  readonly state: BattleState;
  readonly subject: BattleAttackHostSubject;
  readonly firstTargetId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
  readonly fills: readonly BattleFill[];
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
};

export type BattleAttackResolvers = {
  readonly resolveAttack: (
    input: AttackBattleResolutionInput,
  ) => BattleResolutionResult;
  readonly resolveWeaponMasteryCleaveContinuation: (
    input: BattleAttackContinuationResolutionInput & {
      readonly cleaveSource: "primary" | "hordeBreaker";
    },
  ) => BattleResolutionResult;
  readonly resolveHuntersPreyHordeBreakerContinuation: (
    input: BattleAttackContinuationResolutionInput,
  ) => BattleResolutionResult;
};

export type BattleAttackRouteResolvers = BattleAttackResolvers & {
  readonly resolveMonkFocusFlurryOfBlowsStrike: (
    input: AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput,
  ) => BattleResolutionResult;
  readonly resolvePactOfTheChainFamiliarReactionAttack: (
    input: BattleResolutionInputForSubject<
      Extract<
        import("../battle-subjects.ts").BattleSubject,
        { readonly tag: "companionAttack" }
      >
    > &
      BattleInterruptRouteOptions,
  ) => BattleResolutionResult;
};

export function resolveAttackFollowUpContinuations(
  attackResolvers: Pick<
    BattleAttackResolvers,
    | "resolveWeaponMasteryCleaveContinuation"
    | "resolveHuntersPreyHordeBreakerContinuation"
  >,
  input: BattleAttackContinuationResolutionInput & {
    readonly primaryHit: boolean;
  },
): BattleResolutionResult {
  if (!input.primaryHit) {
    return attackResolvers.resolveHuntersPreyHordeBreakerContinuation(input);
  }
  return attackResolvers.resolveWeaponMasteryCleaveContinuation({
    ...input,
    cleaveSource: "primary",
  });
}
