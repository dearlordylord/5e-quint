import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import type { CharacterBattleResourceExecutionFacts } from "../character-battle-resource-execution.ts";
import {
  type AdmittedDruidWildShapeProcedure,
  type DruidWildShapeProcedureAdmissionIssue,
} from "./druid-wild-shape.ts";
import {
  type AdmittedFailedSavingThrowRerollProcedure,
  type FailedSavingThrowRerollProcedureAdmissionIssue,
} from "./failed-saving-throw-reroll.ts";
import {
  type AdmittedMonkFocusProcedure,
  type MonkFocusProcedureAdmissionIssue,
} from "./monk-focus.ts";
export type ResourceFeatureAdmissionIssue =
  | FailedSavingThrowRerollProcedureAdmissionIssue
  | DruidWildShapeProcedureAdmissionIssue
  | MonkFocusProcedureAdmissionIssue;
export type UnboundResourceFeatureProcedure =
  | {
      readonly kind: "failedSavingThrowReroll";
      readonly admitted: AdmittedFailedSavingThrowRerollProcedure;
    }
  | {
      readonly kind: "druidWildShape";
      readonly admitted: AdmittedDruidWildShapeProcedure;
    }
  | {
      readonly kind: "monkFocus";
      readonly admitted: AdmittedMonkFocusProcedure;
    };
export type AdmittedResourceFeature = {
  readonly sourceUnitId: AuthoredUnitSource["id"];
  readonly procedure: UnboundResourceFeatureProcedure;
};
export declare function resourceFeatureExecutionFacts(
  procedure: UnboundResourceFeatureProcedure,
): CharacterBattleResourceExecutionFacts;
export type ResourceFeatureAdmission =
  | {
      readonly tag: "notBattleOwned";
    }
  | {
      readonly tag: "rejected";
      readonly issues: ReadonlyNonEmptyArray<ResourceFeatureAdmissionIssue>;
    }
  | ({
      readonly tag: "admitted";
    } & AdmittedResourceFeature);
export declare function admitResourceFeature(
  unit: AuthoredUnitSource,
): ResourceFeatureAdmission;
