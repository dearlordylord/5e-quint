import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type { CharacterBattleClassLevels } from "../character-class-level.ts";
import type { BattleResourcePoolExecutionRef } from "../identity.ts";
export declare const MONK_FOCUS_OPTION_PROCEDURE_KINDS: readonly [
  "bonusActionUnarmedStrikeSequence",
  "bonusActionDefensiveModes",
  "bonusActionMobilityModes",
];
export type MonkFocusOptionProcedureKind =
  (typeof MONK_FOCUS_OPTION_PROCEDURE_KINDS)[number];
export type MonkFocusResourceFacts = {
  readonly kind: "useCount";
  readonly cap: {
    readonly kind: "linearPerClassLevel";
    readonly className: "monk";
    readonly base: 2;
    readonly perLevel: 1;
    readonly startingAtLevel: 2;
  };
  readonly resetCadence: "shortOrLongRest";
};
export type MonkFocusSaveDcFacts = {
  readonly kind: "classFeatureAbilitySaveDc";
  readonly base: 8;
  readonly ability: "wis";
  readonly includesProficiencyBonus: true;
};
export type MonkFocusOptionProcedureFacts =
  | {
      readonly kind: "bonusActionUnarmedStrikeSequence";
      readonly focusPointCost: 1;
      readonly strikeCount: 2;
    }
  | {
      readonly kind: "bonusActionDefensiveModes";
      readonly freeAction: "disengage";
      readonly focusPointCost: 1;
      readonly focusActions: readonly ["disengage", "dodge"];
    }
  | {
      readonly kind: "bonusActionMobilityModes";
      readonly freeAction: "dash";
      readonly focusPointCost: 1;
      readonly focusActions: readonly ["disengage", "dash"];
      readonly jumpDistanceMultiplier: {
        readonly multiplier: 2;
        readonly expires: "endOfTurn";
      };
    };
export type MonkFocusProcedureFacts = {
  readonly kind: "monkFocusBattleOptions";
  readonly effectSaveDc: MonkFocusSaveDcFacts;
  readonly flurryOfBlows: Extract<
    MonkFocusOptionProcedureFacts,
    {
      readonly kind: "bonusActionUnarmedStrikeSequence";
    }
  >;
  readonly patientDefense: Extract<
    MonkFocusOptionProcedureFacts,
    {
      readonly kind: "bonusActionDefensiveModes";
    }
  >;
  readonly stepOfTheWind: Extract<
    MonkFocusOptionProcedureFacts,
    {
      readonly kind: "bonusActionMobilityModes";
    }
  >;
};
type MonkFocusRootPathEvidence<
  BranchKind extends "useCountResource" | "restResetCadence" | "saveDc",
> = {
  readonly disposition: "consumed";
  readonly branch: {
    readonly kind: BranchKind;
  };
  readonly mechanicsPath: UnitMechanicsPath;
};
type MonkFocusOptionIdentityEvidence<
  ProcedureKind extends MonkFocusOptionProcedureKind,
> = {
  readonly disposition: "unowned";
  readonly branch: {
    readonly kind: "optionIdentity";
    readonly procedureKind: ProcedureKind;
  };
  readonly mechanicsPath: UnitMechanicsPath;
};
type MonkFocusOptionExecutionEvidence<
  ProcedureKind extends MonkFocusOptionProcedureKind,
> = {
  readonly disposition: "consumed";
  readonly branch: {
    readonly kind: "optionExecution";
    readonly procedureKind: ProcedureKind;
  };
  readonly mechanicsPath: UnitMechanicsPath;
};
export type MonkFocusProcedureEvidence = readonly [
  MonkFocusRootPathEvidence<"useCountResource">,
  MonkFocusRootPathEvidence<"restResetCadence">,
  MonkFocusRootPathEvidence<"saveDc">,
  MonkFocusOptionIdentityEvidence<"bonusActionUnarmedStrikeSequence">,
  MonkFocusOptionExecutionEvidence<"bonusActionUnarmedStrikeSequence">,
  MonkFocusOptionIdentityEvidence<"bonusActionDefensiveModes">,
  MonkFocusOptionExecutionEvidence<"bonusActionDefensiveModes">,
  MonkFocusOptionIdentityEvidence<"bonusActionMobilityModes">,
  MonkFocusOptionExecutionEvidence<"bonusActionMobilityModes">,
];
export type MonkFocusPathEvidence = MonkFocusProcedureEvidence[number];
export type AdmittedMonkFocusProcedure = {
  readonly binding: {
    readonly tag: "required";
    readonly requirements: {
      readonly resource: {
        readonly kind: "sameSourceUseCountResource";
      };
      readonly classLevel: {
        readonly kind: "canonicalClassLevel";
        readonly className: "monk";
      };
    };
  };
  readonly resource: MonkFocusResourceFacts;
  readonly facts: MonkFocusProcedureFacts;
  readonly evidence: MonkFocusProcedureEvidence;
};
export declare const MONK_FOCUS_ADMISSION_FAILED_FACTS: readonly [
  "unsupportedUseCountResource",
  "unsupportedResetCadence",
  "unsupportedSaveDc",
  "unsupportedOptionTiming",
  "unexpectedOptionCount",
  "unsupportedOptionProcedure",
  "duplicateOptionProcedureKind",
  "missingOptionProcedureKind",
];
export type MonkFocusAdmissionFailedFact =
  (typeof MONK_FOCUS_ADMISSION_FAILED_FACTS)[number];
type MonkFocusProcedureAdmissionIssueBase = {
  readonly tag: "monkFocusProcedureAdmissionIssue";
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
type MonkFocusRootAdmissionFailedFact = Exclude<
  MonkFocusAdmissionFailedFact,
  | "unsupportedOptionProcedure"
  | "duplicateOptionProcedureKind"
  | "missingOptionProcedureKind"
>;
export type MonkFocusProcedureAdmissionIssue =
  | (MonkFocusProcedureAdmissionIssueBase & {
      readonly failedFact: MonkFocusRootAdmissionFailedFact;
      readonly procedureKind?: never;
    })
  | (MonkFocusProcedureAdmissionIssueBase & {
      readonly failedFact: "unsupportedOptionProcedure";
    })
  | (MonkFocusProcedureAdmissionIssueBase & {
      readonly failedFact:
        | "unsupportedOptionProcedure"
        | "duplicateOptionProcedureKind"
        | "missingOptionProcedureKind";
      readonly procedureKind: MonkFocusOptionProcedureKind;
    });
export type MonkFocusProcedureAdmission =
  | {
      readonly tag: "notBattleOwned";
    }
  | {
      readonly tag: "admitted";
      readonly source: {
        readonly unitId: AuthoredUnitSource["id"];
      };
      readonly procedure: AdmittedMonkFocusProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<MonkFocusProcedureAdmissionIssue>;
    };
export declare function admitMonkFocusProcedure(
  unit: AuthoredUnitSource,
): MonkFocusProcedureAdmission;
export type MonkFocusProcedureBindingInput = {
  readonly resourcePoolRefsByUnitId: ReadonlyMap<
    AuthoredUnitSource["id"],
    BattleResourcePoolExecutionRef
  >;
  readonly classLevels: CharacterBattleClassLevels;
};
export declare const MONK_FOCUS_BINDING_ISSUE_REASONS: readonly [
  "sameSourceResourceMissing",
  "canonicalMonkClassLevelMissing",
];
export type MonkFocusBindingIssueReason =
  (typeof MONK_FOCUS_BINDING_ISSUE_REASONS)[number];
export type MonkFocusProcedureBindingIssue = {
  readonly tag: "monkFocusProcedureBindingIssue";
  readonly reason: MonkFocusBindingIssueReason;
  readonly message: string;
};
export type ReadyMonkFocusProcedure = {
  readonly binding: "ready";
  readonly source: {
    readonly kind: "resourcePool";
    readonly resourcePoolRef: BattleResourcePoolExecutionRef;
  };
  readonly facts: MonkFocusProcedureFacts;
};
export type MonkFocusProcedureBinding =
  | {
      readonly tag: "bound";
      readonly procedure: ReadyMonkFocusProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<MonkFocusProcedureBindingIssue>;
    };
export declare function bindMonkFocusProcedure(
  admitted: {
    readonly sourceUnitId: AuthoredUnitSource["id"];
    readonly procedure: AdmittedMonkFocusProcedure;
  },
  input: MonkFocusProcedureBindingInput,
): MonkFocusProcedureBinding;
export {};
