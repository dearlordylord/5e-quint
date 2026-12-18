import type {
  UnitMechanicsAdmissionIssueDraft,
  UnitMechanicsAdmissionResult,
} from "@dnd/surface/surface/mechanics-admission";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import type { UnitRecord, WeaponRecord } from "@dnd/surface/surface/types";
import type {
  WeaponExecutionFactsWithMasteryProperty,
  WeaponExecutionFactsWithoutMasteryProperty,
} from "../character-weapon-execution-schema.ts";
import { type BattleWeaponMasteryProcedureFacts } from "./weapon-mastery.ts";
type WeaponDefinitionAdmissionIssue =
  UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>;
type WeaponMasteryUnit = Extract<
  UnitRecord,
  {
    readonly kind: "mastery";
  }
>;
/**
 * Battle admits a weapon for ordinary use whatever its mastery. Its mastery
 * either has a Battle procedure, whose property the execution facts carry, or
 * it doesn't, and then only a selection of that mastery is refused.
 */
export type AdmittedWeaponDefinition =
  | {
      readonly tag: "admitted";
      readonly masterySupport: "supported";
      readonly facts: WeaponExecutionFactsWithMasteryProperty;
      readonly resolvedMastery: {
        readonly unit: WeaponMasteryUnit;
        readonly procedureFacts: BattleWeaponMasteryProcedureFacts;
      };
    }
  | {
      readonly tag: "admitted";
      readonly masterySupport: "unsupported";
      readonly facts: WeaponExecutionFactsWithoutMasteryProperty;
      readonly resolvedMastery: {
        readonly unit: WeaponMasteryUnit;
        readonly issues: readonly [
          WeaponDefinitionAdmissionIssue,
          ...WeaponDefinitionAdmissionIssue[],
        ];
      };
    };
/**
 * A weapon admission is structurally compatible with the Surface Unit
 * mechanics aggregate while carrying the authored-free execution value that
 * downstream battle composition binds to an equipment identity.
 */
export type WeaponDefinitionAdmission =
  | AdmittedWeaponDefinition
  | Extract<
      UnitMechanicsAdmissionResult,
      {
        readonly tag: "rejected";
      }
    >;
export declare function isWeaponDefinitionUnit(
  unit: UnitRecord,
): unit is WeaponRecord;
/** Admit one decoded weapon definition and its typed mastery reference. */
export declare function admitWeaponDefinition(input: {
  readonly weapon: WeaponRecord;
  readonly unitCatalog: UnitCatalog;
}): WeaponDefinitionAdmission;
export {};
