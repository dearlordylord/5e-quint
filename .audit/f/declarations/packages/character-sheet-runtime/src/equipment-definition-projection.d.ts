import { Result } from "effect";
import type { UnitMechanicsAdmissionIssueDraft } from "@dnd/surface/surface/mechanics-admission";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type {
  ArmorRecord,
  ShieldRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
type SourceFreeEquipmentFacts<Record> = Record extends unknown
  ? Omit<Record, "id" | "kind" | "name" | "provenance">
  : never;
export type CharacterSheetArmorDefinitionFacts =
  SourceFreeEquipmentFacts<ArmorRecord>;
export type CharacterSheetShieldDefinitionFacts =
  SourceFreeEquipmentFacts<ShieldRecord>;
/** Static equipment facts owned and consumed by Character Sheet. */
export type CharacterSheetEquipmentDefinitionProjection =
  | {
      readonly kind: "armor";
      readonly facts: CharacterSheetArmorDefinitionFacts;
    }
  | {
      readonly kind: "shield";
      readonly facts: CharacterSheetShieldDefinitionFacts;
    };
export type CharacterSheetEquipmentDefinitionIssue =
  UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>;
export type CharacterSheetEquipmentDefinitionIssues = readonly [
  CharacterSheetEquipmentDefinitionIssue,
  ...CharacterSheetEquipmentDefinitionIssue[],
];
/**
 * Parse one decoded Surface root into the source-free static facts used by the
 * sheet. Independent semantic failures accumulate before any facts escape.
 */
export declare function projectCharacterSheetEquipmentDefinition(
  unit: UnitRecord,
): Result.Result<
  CharacterSheetEquipmentDefinitionProjection,
  CharacterSheetEquipmentDefinitionIssues
>;
export {};
