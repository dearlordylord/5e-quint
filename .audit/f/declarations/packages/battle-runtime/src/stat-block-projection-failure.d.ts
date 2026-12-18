import type { StatBlockId } from "@dnd/shared/game-facts";
import type { ReadonlyNonEmptyArray, Size } from "@dnd/shared/types";
import type {
  StatBlockProcedureOrdinal,
  StatBlockProcedureResourceOrdinal,
} from "@dnd/surface/surface/stat-block-types";
import type { StatBlockProcedureSection } from "./procedure-execution/stat-block-procedure-sections.ts";
import type { StatBlockRuntimeResourceParseFailure } from "./stat-block-execution-state.ts";
export type BattleStatBlockUnsupportedProcedureBinding = {
  readonly section: StatBlockProcedureSection;
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
};
export type BattleStatBlockInvalidResourceDeclaration = {
  readonly ordinal: StatBlockProcedureResourceOrdinal;
  readonly reason: StatBlockRuntimeResourceParseFailure;
};
export type BattleStatBlockProjectionScalarFailureReason =
  | "nonLiteralSize"
  | "unresolvedGmSpeedChoice"
  | "unsupportedFormRestrictedSpeed"
  | "unsupportedQualifiedConditionImmunity"
  | "unsupportedLairConditionalLegendaryActionUses";
export type BattleStatBlockProjectionFailure =
  | {
      readonly tag: "battleStatBlockProjectionFailure";
      readonly reason: BattleStatBlockProjectionScalarFailureReason;
      readonly procedureOrdinal?: never;
      readonly section?: never;
    }
  | {
      readonly tag: "battleStatBlockProjectionFailure";
      readonly reason: "invalidSizeSelection";
      readonly statBlockId: StatBlockId;
      readonly selectedSize: Size;
      readonly availableSizes: ReadonlyNonEmptyArray<Size>;
      readonly procedureOrdinal?: never;
      readonly section?: never;
    }
  | {
      readonly tag: "battleStatBlockProjectionFailure";
      readonly reason: "inapplicableSizeSelection";
      readonly statBlockId: StatBlockId;
      readonly selectedSize: Size;
      readonly authoredSize: Size;
      readonly procedureOrdinal?: never;
      readonly section?: never;
    }
  | {
      readonly tag: "battleStatBlockProjectionFailure";
      readonly reason: "invalidResourceLimit";
      readonly issues: ReadonlyNonEmptyArray<BattleStatBlockInvalidResourceDeclaration>;
      readonly procedureOrdinal?: never;
      readonly section?: never;
    }
  | {
      readonly tag: "battleStatBlockProjectionFailure";
      readonly reason: "unsupportedProcedureBinding";
      readonly issues: ReadonlyNonEmptyArray<BattleStatBlockUnsupportedProcedureBinding>;
      readonly procedureOrdinal?: never;
      readonly section?: never;
    };
export declare function battleStatBlockProjectionFailureMessage(
  failure: BattleStatBlockProjectionFailure,
  prefix?: string,
): string;
