import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";
export type AtomicClassFeatureProcedureFacts = Extract<
  UnitFeatureProcedureExecution,
  {
    readonly kind:
      | "acrobaticMovement"
      | "bonusActionDelegatedStandardActions"
      | "d20TestDieMinimum";
  }
>;
declare const DELEGATED_STANDARD_ACTIONS_FAILED_FACTS: readonly [
  "unsupportedActivationCost",
  "unsupportedSleightOfHandAbilityCheck",
  "unsupportedSleightOfHandOperations",
  "unsupportedObjectUseActions",
];
export type DelegatedStandardActionsFailedFact =
  (typeof DELEGATED_STANDARD_ACTIONS_FAILED_FACTS)[number];
declare const ACROBATIC_MOVEMENT_FAILED_FACTS: readonly [
  "unsupportedEquipmentCondition",
  "unsupportedMovementTiming",
  "unsupportedVerticalSurfaceTraversal",
  "unsupportedLiquidTraversal",
];
export type AcrobaticMovementFailedFact =
  (typeof ACROBATIC_MOVEMENT_FAILED_FACTS)[number];
export type AtomicClassFeatureProcedureAdmissionIssue =
  | {
      readonly tag: "atomicClassFeatureProcedureAdmissionIssue";
      readonly procedure: "bonusActionDelegatedStandardActions";
      readonly failedFact: DelegatedStandardActionsFailedFact;
      readonly mechanicsPath: UnitMechanicsPath;
      readonly message: string;
    }
  | {
      readonly tag: "atomicClassFeatureProcedureAdmissionIssue";
      readonly procedure: "acrobaticMovement";
      readonly failedFact: AcrobaticMovementFailedFact;
      readonly mechanicsPath: UnitMechanicsPath;
      readonly message: string;
    };
export type AdmittedAtomicClassFeatureProcedure = {
  readonly binding: "ready";
  readonly facts: AtomicClassFeatureProcedureFacts;
  readonly evidence: {
    readonly consumed: readonly [UnitMechanicsPath];
    readonly unowned: readonly [];
  };
};
export type AtomicClassFeatureProcedureAdmission =
  | {
      readonly tag: "notBattleOwned";
    }
  | {
      readonly tag: "admitted";
      readonly procedure: AdmittedAtomicClassFeatureProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<AtomicClassFeatureProcedureAdmissionIssue>;
    };
export declare function admitAtomicClassFeatureProcedure(
  unit: AuthoredUnitSource,
): AtomicClassFeatureProcedureAdmission;
export {};
