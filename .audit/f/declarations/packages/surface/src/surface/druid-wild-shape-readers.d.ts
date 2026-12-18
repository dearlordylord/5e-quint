import type {
  ClassFeatureRecord,
  ShapeShiftFormSource,
  UnitRecord,
  UseCountResource,
} from "./types.ts";
import { druidWildShapeDurationHoursForClassLevel } from "@dnd/shared/wild-shape";
export { druidWildShapeDurationHoursForClassLevel };
export type DruidWildShapeFeatureRecord = ClassFeatureRecord & {
  readonly className: "druid";
  readonly mechanics: Extract<
    ClassFeatureRecord["mechanics"],
    {
      readonly family: "activation";
    }
  > & {
    readonly resource: UseCountResource;
    readonly resetCadence: {
      readonly kind: "partial_short_full_long";
      readonly shortRestRefill: number;
    };
    readonly duration: {
      readonly kind: "timed";
      readonly value: {
        readonly kind: "half_class_level_rounded_down_hours";
      };
    };
  };
};
export type DruidWildShapeActivationMechanics = Extract<
  ClassFeatureRecord["mechanics"],
  {
    readonly family: "activation";
  }
>;
export type DruidWildShapeActivationPhase =
  DruidWildShapeActivationMechanics["phases"][number];
export type DruidWildShapeKnownFormsRoster = Extract<
  ShapeShiftFormSource,
  {
    readonly kind: "known_forms_roster";
  }
>;
export declare function isDruidWildShapeFeatureRecord(
  unit: UnitRecord,
): unit is DruidWildShapeFeatureRecord;
export declare function druidWildShapeKnownFormRosterFromPhase(
  phase: DruidWildShapeActivationPhase | undefined,
): DruidWildShapeKnownFormsRoster | undefined;
