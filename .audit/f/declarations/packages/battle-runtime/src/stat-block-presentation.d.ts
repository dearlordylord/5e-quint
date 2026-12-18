import type { SupportedAttackActionOption } from "./battle-action-options.ts";
import type {
  AttackPresentationJoinIssue,
  BattleState,
} from "./battle-state-execution.ts";
import {
  type BattleStatBlockPresentationSource,
  type BattleRuntimeContext,
} from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
import { Result } from "effect";
import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { StatBlockProjectionIssue } from "./stat-block-execution-state.ts";
import type { StatBlockExecutionState } from "./stat-block-execution-state.ts";
import type { StatBlockProcedurePresentationJoinIssue } from "./stat-block-presentation-contract.ts";
export type StatBlockProcedurePresentation =
  import("./battle-runtime-context.ts").BattleStatBlockProcedurePresentation;
export type StatBlockPresentationAdmission = {
  readonly execution: StatBlockExecutionState;
  /** Missing authored context is a valid boundary state with no labels to join. */
  readonly presentation?: BattleStatBlockPresentationSource;
};
export type StatBlockProcedurePresentationResult = Result.Result<
  readonly StatBlockProcedurePresentation[],
  ReadonlyNonEmptyArray<StatBlockProcedurePresentationJoinIssue>
>;
export declare function statBlockProjectionIssuesForActor(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
): readonly StatBlockProjectionIssue[] | null;
export declare function battleCreaturePresentationDisplayName(
  state: BattleState,
  context: BattleRuntimeContext,
  combatantId: CombatantId,
): string | null;
export declare function statBlockProcedurePresentations(
  admission: StatBlockPresentationAdmission,
): StatBlockProcedurePresentationResult;
export declare function attackActionOptionPresentationName(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): Result.Result<string, AttackPresentationJoinIssue>;
export declare function statBlockProcedurePresentationsForActor(
  state: BattleState,
  context: BattleRuntimeContext,
  actorId: CombatantId,
): StatBlockProcedurePresentationResult | null;
