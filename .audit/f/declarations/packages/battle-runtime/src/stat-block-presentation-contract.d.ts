import type { StatBlockProcedureOrdinal } from "@dnd/surface/surface/stat-block-types";
import { type StatBlockProcedureSection } from "./procedure-execution/stat-block-procedure-sections.ts";
export declare const STAT_BLOCK_ACTION_PROJECTION_SECTIONS: readonly [
  "actions",
  "bonusActions",
  "reactions",
  "legendaryActions",
];
export type StatBlockActionProjectionSection = StatBlockProcedureSection;
export declare const STAT_BLOCK_PROCEDURE_PRESENTATION_KINDS: readonly [
  "attack",
  "multiattack",
  "bonusActionOption",
  "spellcasting",
  "textOnly",
];
export type StatBlockProcedurePresentationKind =
  (typeof STAT_BLOCK_PROCEDURE_PRESENTATION_KINDS)[number];
export type StatBlockAuthoredProcedurePresentationKind = Exclude<
  StatBlockProcedurePresentationKind,
  "textOnly"
>;
export declare const STAT_BLOCK_EXECUTABLE_PROCEDURE_KINDS: readonly [
  "attack",
  "multiattack",
  "bonusActionOption",
  "spellcasting",
];
export type StatBlockExecutableProcedureKind =
  (typeof STAT_BLOCK_EXECUTABLE_PROCEDURE_KINDS)[number];
export type StatBlockProcedurePresentationJoinIssue =
  | {
      readonly tag: "statBlockProcedurePresentationJoinIssue";
      readonly reason: "missingPresentation";
      readonly section: StatBlockActionProjectionSection;
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly executionKind: StatBlockExecutableProcedureKind;
    }
  | {
      readonly tag: "statBlockProcedurePresentationJoinIssue";
      readonly reason: "presentationKindMismatch";
      readonly section: StatBlockActionProjectionSection;
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly executionKind: StatBlockExecutableProcedureKind;
      readonly presentationKind: StatBlockProcedurePresentationKind;
    };
