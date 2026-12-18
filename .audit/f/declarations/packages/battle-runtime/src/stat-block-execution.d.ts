import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import type { BattleState } from "./battle-state-execution.ts";
import type { BattleStatBlockProjectionFailure } from "./stat-block-projection-failure.ts";
import {
  NonNegativeInteger,
  type PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { Result } from "effect";
import type { StatBlockProcedureResourceOrdinal } from "@dnd/surface/surface/stat-block-types";
import { type SupportedStatBlockBonusActionStandardAction } from "./battle-reducer/battle-runtime-protocol.ts";
import type { BattleStatBlockCombatantSource } from "./stat-block-combatant-admission.ts";
import type { BattleDruidWildShapeKnownFormRuntime } from "./druid-wild-shape-known-form-runtime.ts";
import {
  type BattleStatBlockProcedureExecutionRef,
  type BattleId,
  BattleStatBlockExecutionScopeRef,
  type BattleExecutionScopeOrdinal,
  type CombatantId,
} from "./identity.ts";
import {
  type BattleStatBlockClosedResourceGraph,
  type BattleStatBlockExecutionSource,
  type BattleStatBlockRuntimeProcedure,
  type BattleStatBlockRuntimeResource,
  type StatBlockExecutionState,
  type StatBlockExecutionAdmission,
  type StatBlockExecutionSnapshot,
} from "./stat-block-execution-state.ts";
export * from "./stat-block-execution-state.ts";
type BattleStatBlockClosedExecutionSource =
  | BattleStatBlockCombatantSource
  | BattleDruidWildShapeKnownFormRuntime;
type RestoredStatBlockExecutionSource<
  TStatBlock extends BattleStatBlockExecutionSource,
> = Omit<
  BattleStatBlockClosedResourceGraph<TStatBlock>,
  "legendaryActionUses"
> &
  BattleStatBlockExecutionSource;
type RestoredStatBlockExecutionAdmission<
  TStatBlock extends BattleStatBlockExecutionSource,
> = StatBlockExecutionAdmission<RestoredStatBlockExecutionSource<TStatBlock>>;
export type StatBlockExecutionRestoreIssue = {
  readonly tag: "invalidStatBlockExecutionSnapshot";
  readonly restorationIndex: NonNegativeInteger;
  readonly scopeRef: BattleStatBlockExecutionScopeRef;
  readonly reason:
    | "invalidResourceCount"
    | "invalidLegendaryActionUses"
    | "procedureBindingsMismatch"
    | "resourcePoolsMismatch";
};
type AllocatedStatBlockExecution = {
  readonly execution: StatBlockExecutionState;
  readonly procedureRefs: ReadonlyMap<
    | AdmittedAttackOccurrence
    | AdmittedUnarmedStrikeOccurrence
    | AdmittedMultiattackOccurrence
    | AdmittedBonusActionOccurrence
    | AdmittedSpellcastingOccurrence,
    BattleStatBlockProcedureExecutionRef
  >;
};
export type AdmittedAttackOccurrence = {
  readonly kind: "attack";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "attack";
    }
  >["procedureOrdinal"];
  readonly section: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "attack";
    }
  >["section"];
  readonly attack: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "attack";
    }
  >["attack"];
  readonly traitAttackRollModes?: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "attack";
    }
  >["traitAttackRollModes"];
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
};
export type AdmittedUnarmedStrikeOccurrence = {
  readonly kind: "unarmedStrike";
  readonly attack: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "attack";
    }
  >["attack"];
};
export type AdmittedMultiattackOccurrence = {
  readonly kind: "multiattack";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "multiattack";
    }
  >["procedureOrdinal"];
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
  readonly dispatches: ReadonlyNonEmptyArray<{
    readonly attack: AdmittedAttackOccurrence;
    readonly procedureOrdinal: Extract<
      BattleStatBlockRuntimeProcedure,
      {
        readonly kind: "multiattack";
      }
    >["dispatches"][number]["procedureOrdinal"];
    readonly count: PositiveInteger;
  }>;
};
export type AdmittedBonusActionOccurrence = {
  readonly kind: "bonusActionOption";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "bonusActionOption";
    }
  >["procedureOrdinal"];
  readonly standardActions: ReadonlyNonEmptyArray<SupportedStatBlockBonusActionStandardAction>;
  readonly resourceRefs: readonly StatBlockProcedureResourceOrdinal[];
};
export type AdmittedSpellcastingOccurrence = {
  readonly kind: "spellcasting";
  readonly procedureOrdinal: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "spellcasting";
    }
  >["procedureOrdinal"];
  readonly section: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "spellcasting";
    }
  >["section"];
  readonly ability: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "spellcasting";
    }
  >["ability"];
  readonly spellSaveDc?: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "spellcasting";
    }
  >["spellSaveDc"];
  readonly spellAttackBonus?: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "spellcasting";
    }
  >["spellAttackBonus"];
  readonly components?: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "spellcasting";
    }
  >["components"];
  readonly groups: Extract<
    BattleStatBlockRuntimeProcedure,
    {
      readonly kind: "spellcasting";
    }
  >["groups"];
};
export type AdmittedStatBlockOccurrences = {
  readonly legendaryActionUses?: PositiveInteger;
  readonly attacks: readonly AdmittedAttackOccurrence[];
  readonly unarmedStrike: AdmittedUnarmedStrikeOccurrence;
  readonly multiattacks: readonly AdmittedMultiattackOccurrence[];
  readonly bonusActions: readonly AdmittedBonusActionOccurrence[];
  readonly spellcastings: readonly AdmittedSpellcastingOccurrence[];
  readonly resources: readonly BattleStatBlockRuntimeResource[];
};
export declare function statBlockExecutionAdmissionCohort<
  TStatBlock extends BattleStatBlockClosedExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  statBlocks: readonly [TStatBlock],
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
): {
  readonly admissions: readonly [StatBlockExecutionAdmission<TStatBlock>];
  readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
};
export declare function statBlockExecutionAdmissionCohort<
  TStatBlock extends BattleStatBlockClosedExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  statBlocks: readonly TStatBlock[],
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
): {
  readonly admissions: readonly StatBlockExecutionAdmission<TStatBlock>[];
  readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
};
export type StatBlockPresentationAllocation = {
  readonly occurrences: AdmittedStatBlockOccurrences;
  readonly procedureRefs: AllocatedStatBlockExecution["procedureRefs"];
};
export declare function statBlockPresentationAllocation<
  TStatBlock extends BattleStatBlockClosedExecutionSource,
>(
  admission: Pick<
    StatBlockExecutionAdmission<TStatBlock>,
    "statBlock" | "execution"
  >,
): StatBlockPresentationAllocation;
export type StatBlockExecutionRestoration<
  TStatBlock extends BattleStatBlockExecutionSource =
    BattleStatBlockExecutionSource,
> = {
  readonly statBlock: TStatBlock;
  readonly snapshot: StatBlockExecutionSnapshot;
};
export declare function restoreStatBlockExecutionAdmissions<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  restorations: readonly [StatBlockExecutionRestoration<TStatBlock>],
): Result.Result<
  readonly [RestoredStatBlockExecutionAdmission<TStatBlock>],
  ReadonlyNonEmptyArray<StatBlockExecutionRestoreIssue>
>;
export declare function restoreStatBlockExecutionAdmissions<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  restorations: readonly StatBlockExecutionRestoration<TStatBlock>[],
): Result.Result<
  readonly RestoredStatBlockExecutionAdmission<TStatBlock>[],
  ReadonlyNonEmptyArray<StatBlockExecutionRestoreIssue>
>;
export declare function restoreStatBlockExecutionAdmission<
  TStatBlock extends BattleStatBlockExecutionSource,
>(
  battleId: BattleId,
  combatantId: CombatantId,
  statBlock: TStatBlock,
  snapshot: StatBlockExecutionSnapshot,
): Result.Result<
  RestoredStatBlockExecutionAdmission<TStatBlock>,
  StatBlockExecutionRestoreIssue
>;
/** Re-admit catalog-backed spell facts before trusting a persisted execution. */
export declare function restoreAuthoredStatBlockExecutionAdmission(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly statBlock: StatBlockRecord;
  readonly unitCatalog: UnitCatalog;
  readonly snapshot: StatBlockExecutionSnapshot;
}): Result.Result<
  RestoredStatBlockExecutionAdmission<BattleStatBlockExecutionSource>,
  | StatBlockExecutionRestoreIssue
  | BattleStatBlockProjectionFailure
  | "missingStatBlockActor"
  | "admissionPlanMismatch"
>;
