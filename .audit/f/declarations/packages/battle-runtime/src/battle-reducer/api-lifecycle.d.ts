import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleStartInput,
  StartBattle,
} from "../battle-start-protocol.ts";
import { type BattleCreatureInit } from "../battle-init.ts";
import { type BattleRuntimeSession } from "../battle-runtime-context.ts";
import { CombatantId } from "../identity.ts";
import type { BattleUnitSupportProfileIssue } from "../unit-feature-support.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
/**
 * The battle without these combatants. Removing an aura's Paladin ends its
 * cover of the creatures it shielded, so a stored Incapacitated it suppressed
 * ends their Concentration and grapples.
 */
export declare function removeBattleCombatants(
  input: Parameters<typeof removeCombatantsFromBattle>[0],
): ReturnType<typeof removeCombatantsFromBattle>;
import type {
  BattleCreatureState,
  BattleState,
  BattleStateInitIssue,
  BattleStateInitLeafIssue,
} from "../battle-state-execution.ts";
import type {
  BattleInitializationIssue,
  BattleInitializationIssueFact,
  BattleInitializationIssueFacts,
  BattleInitializationLeafIssue,
} from "../battle-initialization-issue.ts";
export declare function battleStateInitIssueFromAdmissionIssues(
  issues: ReadonlyNonEmptyArray<
    BattleStateInitLeafIssue | BattleUnitSupportProfileIssue
  >,
): Result.Result<never, BattleStateInitIssue>;
declare const InitialInitiativeSetupBrand: unique symbol;
declare const InitialInitiativeSetupOpen: unique symbol;
declare const InitialInitiativeSetupHasConsumedSwap: unique symbol;
declare const InitialInitiativeSetupConsumeSwap: unique symbol;
declare const InitialInitiativeSetupFinish: unique symbol;
declare class InitialInitiativeSetupWorkflow {
  #private;
  readonly [InitialInitiativeSetupBrand] = true;
  constructor(session: BattleRuntimeSession);
  retainContinuation(): InitialInitiativeContinuation;
  static restore(
    continuation: InitialInitiativeContinuation,
  ): InitialInitiativeSetupWorkflow;
  get state(): BattleState;
  get [InitialInitiativeSetupOpen](): boolean;
  [InitialInitiativeSetupHasConsumedSwap](sourceId: CombatantId): boolean;
  [InitialInitiativeSetupConsumeSwap](
    sourceId: CombatantId,
    state: BattleState,
  ): void;
  [InitialInitiativeSetupFinish](): BattleRuntimeSession;
}
export declare function battleInitializationIssueLeaves(
  issue: BattleInitializationIssue,
): ReadonlyNonEmptyArray<BattleInitializationLeafIssue>;
export declare function battleInitializationIssueMessage(
  issue: BattleInitializationIssue,
): string;
export declare function battleInitializationIssueFactFields(
  facts: BattleInitializationIssueFacts,
): BattleInitializationIssueFact;
export type InitialInitiativeSetup = InitialInitiativeSetupWorkflow;
export type InitialInitiativeContinuation = {
  readonly session: BattleRuntimeSession;
  readonly consumedSwapSources: readonly CombatantId[];
  readonly open: boolean;
};
export declare function retainInitialInitiativeSetup(
  setup: InitialInitiativeSetup,
): InitialInitiativeContinuation;
export declare function restoreInitialInitiativeSetup(
  continuation: InitialInitiativeContinuation,
): InitialInitiativeSetup;
export type { BattleStartInput } from "../battle-start-protocol.ts";
export declare function startBattleWithInitialInitiativeSetup(
  input: BattleStartInput,
): Result.Result<InitialInitiativeSetup, BattleInitializationIssue>;
/**
 * Close initial-initiative setup. The opening turn hasn't started: the
 * public `finishInitialInitiativeSetup` starts it, now that no swap can change
 * the first participant.
 */
export declare function closeInitialInitiativeSetup(
  setup: InitialInitiativeSetup,
): BattleRuntimeSession;
/** The roll mode of the combatant's Initiative, from the check collector. */
export declare function requiredInitiativeRollModeForCombatant(
  state: BattleState,
  combatantId: CombatantId,
): AttackRollMode | undefined;
/**
 * Admit a battle's combatants and establish Initiative without starting the
 * first participant's turn. Companions can still join before that turn starts;
 * `startBattleOpeningTurn` then starts it. `startBattle` does both at once.
 */
export declare const admitBattle: StartBattle;
type InitialInitiativeCombatant = Pick<
  BattleCreatureState,
  "combatantId" | "initiative"
>;
type InitialInitiativeIssue = Extract<
  BattleInitializationLeafIssue,
  {
    readonly kind: "initialCombatantOrderMissing" | "initialInitiativeInvalid";
  }
>;
export declare function createInitialInitiativeForCombatants(input: {
  readonly combatants: readonly InitialInitiativeCombatant[];
  readonly initialCombatantOrder?: ReadonlyMap<CombatantId, number>;
  readonly emptyRosterMessage: string;
}): Result.Result<BattleState["initiative"], InitialInitiativeIssue>;
export type InitiativeSwapCandidateWitness =
  | {
      readonly tag: "notAlly";
    }
  | {
      readonly tag: "unwillingAlly";
    }
  | {
      readonly tag: "willingAlly";
    };
export declare function applyInitiativeSwap(input: {
  readonly setup: InitialInitiativeSetup;
  readonly sourceId: CombatantId;
  readonly candidateId: CombatantId;
  readonly candidateWitness: InitiativeSwapCandidateWitness;
}): Result.Result<void, BattleStateInitIssue>;
type AddBattleCombatantInput = {
  readonly state: BattleState;
  readonly combatant: BattleCreatureInit;
  readonly tieOrderIndex?: number;
  readonly ownerPath?: readonly (string | number)[];
};
export declare function addBattleCombatant(
  input: AddBattleCombatantInput,
): Result.Result<BattleState, BattleInitializationIssue>;
export declare function addBattleRuntimeCombatant(input: {
  readonly session: BattleRuntimeSession;
  readonly combatant: BattleCreatureInit;
  readonly tieOrderIndex?: number;
  readonly ownerPath?: readonly (string | number)[];
}): Result.Result<BattleRuntimeSession, BattleInitializationIssue>;
export declare function removeBattleRuntimeCombatants(input: {
  readonly session: BattleRuntimeSession;
  readonly combatantIds: readonly CombatantId[];
}): Result.Result<BattleRuntimeSession, BattleStateInitIssue>;
