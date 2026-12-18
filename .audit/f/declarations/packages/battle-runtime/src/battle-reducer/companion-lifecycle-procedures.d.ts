import type { BattleSubject } from "../battle-subjects.ts";
import type {
  AdmittedActionSpellBattleResolutionInput,
  AdmittedBonusActionSpellBattleResolutionInput,
  BattleFill,
  BattleResolutionInput,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { AdmittedSpawnedCompanionReappearance } from "../companion-admission-state.ts";
import { type SpawnedCompanionWithinCommunicationRangeFact } from "../companion-communication.ts";
import type { CombatantId } from "../identity.ts";
type ResolveAdmittedSpawnedCompanionSpell = (
  input:
    | AdmittedActionSpellBattleResolutionInput
    | AdmittedBonusActionSpellBattleResolutionInput,
) => BattleResolutionResult;
export declare class CompanionLifecycleProcedureExecution {
  private readonly resolveAdmittedSpell;
  private constructor();
  static fromResolver(
    resolver: ResolveAdmittedSpawnedCompanionSpell,
  ): CompanionLifecycleProcedureExecution;
  resolveSpell(
    input:
      | AdmittedActionSpellBattleResolutionInput
      | AdmittedBonusActionSpellBattleResolutionInput,
  ): BattleResolutionResult;
}
export declare function resolveCompanionLifecycleSubject(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "companionLifecycle";
      }
    >
  >,
): BattleResolutionResult;
export declare function resolveAdmittedCompanionReappearanceSubject(input: {
  readonly fills: readonly BattleFill[];
  readonly admission: AdmittedSpawnedCompanionReappearance;
}): BattleResolutionResult;
export declare function resolveSpawnedCompanionSharedSensesSubject(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "spawnedCompanionSharedSenses";
      }
    >
  >,
): BattleResolutionResult;
export declare function shareSpawnedCompanionSenses(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly fact: SpawnedCompanionWithinCommunicationRangeFact;
}): BattleResolutionResult;
export declare function resolveSpawnedCompanionTouchSpellSubject(
  input: BattleResolutionInputForSubject<
    Extract<
      BattleSubject,
      {
        readonly tag: "spawnedCompanionTouchSpellProxy";
      }
    >
  >,
  execution: CompanionLifecycleProcedureExecution,
  reactionCommitment: "uncommitted" | "committed",
): BattleResolutionResult;
export declare function deliverTouchSpellThroughSpawnedCompanion(
  input: {
    readonly state: BattleState;
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "actionSpell" | "bonusActionSpell";
      }
    >;
    readonly fills: BattleResolutionInput["fills"];
    readonly fact: SpawnedCompanionWithinCommunicationRangeFact;
    readonly reactionContinuation: {
      readonly subject: BattleSubject;
      readonly fills: readonly BattleFill[];
    };
  },
  execution: CompanionLifecycleProcedureExecution,
  reactionCommitment: "uncommitted" | "committed",
): BattleResolutionResult;
export {};
