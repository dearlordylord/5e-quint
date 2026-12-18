import { type ThresholdTierPointRange } from "@dnd/surface/surface/types";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
type MakeStableInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "makeStable";
  }
>;
type MakeStableRangeFeet = ThresholdTierPointRange["feet"] & {
  readonly axis: "character";
};
type MakeStableRange = Omit<ThresholdTierPointRange, "feet"> & {
  readonly feet: MakeStableRangeFeet;
};
type MakeStableMechanicsFacts = {
  readonly range: MakeStableRange;
};
export declare const MAKE_STABLE_FAILED_FACTS: readonly [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "castingTime",
  "phase",
  "phaseCount",
  "phaseOrder",
  "attachment",
  "effects",
  "effect",
];
type MakeStableFailedFact = (typeof MAKE_STABLE_FAILED_FACTS)[number];
type MakeStableMechanicsIssue = {
  readonly failedFact: MakeStableFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
declare function makeStableMechanicsIssueResult(
  issue: MakeStableMechanicsIssue,
): {
  readonly tag: "spellProcedureAdmissionIssue";
  readonly procedure: "makeStable";
  readonly failedFact: MakeStableFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
  readonly message: string;
};
export declare const makeStableProfile: SpellProcedureDeclaration<
  "makeStable",
  MakeStableInvocation,
  MakeStableMechanicsFacts,
  ReturnType<typeof makeStableMechanicsIssueResult>
>;
export {};
