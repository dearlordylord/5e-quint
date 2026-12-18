import type { ClassLevel, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import type { CharacterBattleClassLevels } from "../character-class-level.ts";
import type { BattleResourcePoolExecutionRef } from "../identity.ts";
/** The class whose level the reroll adds, as the record names it. */
type FailedSavingThrowRerollBonusClassName =
  FailedSavingThrowRerollMechanics["reroll"]["bonus"]["className"];
export type FailedSavingThrowRerollProcedureFacts = {
  readonly kind: "failedSavingThrowReroll";
  readonly savingThrow: {
    readonly trigger: "failedSavingThrow";
    readonly reroll: {
      readonly use: "newRoll";
      readonly bonus: {
        readonly kind: "classLevel";
        readonly className: FailedSavingThrowRerollBonusClassName;
      };
    };
  };
};
export type FailedSavingThrowRerollUseCountResourceProjection = {
  readonly kind: "use_count";
  readonly cap: {
    readonly kind: "threshold_tiers";
    readonly axis: "class";
    readonly base: 1;
    readonly tiers: readonly [
      {
        readonly atLevel: 13;
        readonly value: 2;
      },
      {
        readonly atLevel: 17;
        readonly value: 3;
      },
    ];
  };
  readonly resetCadence: {
    readonly kind: "long_rest";
  };
};
export type FailedSavingThrowRerollBindingRequirements = {
  readonly resource: {
    readonly kind: "sameSourceUseCountResource";
  };
  readonly classLevel: {
    readonly kind: "canonicalClassLevel";
    readonly className: FailedSavingThrowRerollBonusClassName;
  };
};
export type AdmittedFailedSavingThrowRerollProcedure = {
  readonly binding: {
    readonly tag: "required";
    readonly requirements: FailedSavingThrowRerollBindingRequirements;
  };
  readonly facts: FailedSavingThrowRerollProcedureFacts;
  readonly resource: FailedSavingThrowRerollUseCountResourceProjection;
  readonly evidence: {
    readonly consumed: readonly [UnitMechanicsPath];
    readonly unowned: readonly [];
  };
};
export type FailedSavingThrowRerollProcedureAdmissionIssue = {
  readonly tag: "failedSavingThrowRerollProcedureAdmissionIssue";
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
export type FailedSavingThrowRerollProcedureAdmission =
  | {
      readonly tag: "notBattleOwned";
    }
  | {
      readonly tag: "admitted";
      readonly source: {
        readonly unitId: AuthoredUnitSource["id"];
      };
      readonly procedure: AdmittedFailedSavingThrowRerollProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<FailedSavingThrowRerollProcedureAdmissionIssue>;
    };
type FailedSavingThrowRerollMechanics = Extract<
  Extract<
    AuthoredUnitSource,
    {
      readonly kind: "class_feature";
    }
  >["mechanics"],
  {
    readonly family: "failed_saving_throw_reroll";
  }
>;
export declare function admitFailedSavingThrowRerollProcedure(
  unit: AuthoredUnitSource,
): FailedSavingThrowRerollProcedureAdmission;
export type FailedSavingThrowRerollProcedureBindingInput = {
  readonly resourcePoolRefsByUnitId: ReadonlyMap<
    AuthoredUnitSource["id"],
    BattleResourcePoolExecutionRef
  >;
  readonly classLevels: CharacterBattleClassLevels;
};
export type FailedSavingThrowRerollProcedureBindingIssueReason =
  | "sameSourceResourceMissing"
  | "canonicalClassLevelMissing";
export type FailedSavingThrowRerollProcedureBindingIssue = {
  readonly tag: "failedSavingThrowRerollProcedureBindingIssue";
  readonly reason: FailedSavingThrowRerollProcedureBindingIssueReason;
  readonly message: string;
};
export type ReadyFailedSavingThrowRerollProcedure = {
  readonly binding: "ready";
  readonly execution: {
    readonly kind: "failedSavingThrowReroll";
    readonly savingThrow: {
      readonly trigger: "failedSavingThrow";
      readonly reroll: {
        readonly use: "newRoll";
        readonly bonus: {
          readonly kind: "classLevel";
          readonly className: FailedSavingThrowRerollBonusClassName;
          readonly level: ClassLevel;
        };
      };
      readonly spends: {
        readonly resourcePoolRef: BattleResourcePoolExecutionRef;
        readonly amount: 1;
      };
    };
  };
};
export type FailedSavingThrowRerollProcedureBinding =
  | {
      readonly tag: "bound";
      readonly procedure: ReadyFailedSavingThrowRerollProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<FailedSavingThrowRerollProcedureBindingIssue>;
    };
export declare function bindFailedSavingThrowRerollProcedure(
  admitted: {
    readonly sourceUnitId: AuthoredUnitSource["id"];
    readonly facts: FailedSavingThrowRerollProcedureFacts;
  },
  input: FailedSavingThrowRerollProcedureBindingInput,
): FailedSavingThrowRerollProcedureBinding;
export {};
