import type { AdmittedSpellFacts } from "./profile.ts";
import type { SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
type DirectConditionRemovalInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "directConditionRemoval";
  }
>;
type DirectConditionRemovalRange = Extract<
  SpellDefinitionRuleFacts["range"],
  {
    readonly kind: "touch";
  }
>;
type DirectConditionRemovalDuration = Extract<
  SpellDefinitionRuleFacts["duration"],
  {
    readonly kind: "instantaneous";
  }
>;
type DirectConditionRemovalMechanicsFacts = Omit<
  SpellDefinitionRuleFacts,
  "range" | "duration"
> & {
  readonly range: DirectConditionRemovalRange;
  readonly duration: DirectConditionRemovalDuration;
  readonly conditionChoices: DirectConditionRemovalInvocation["conditionChoices"];
};
export declare const DIRECT_CONDITION_REMOVAL_FAILED_FACTS: readonly [
  "level",
  "school",
  "castingTime",
  "range",
  "duration",
  "phaseCount",
  "phaseOrder",
  "attachment",
  "effects",
  "condition",
];
type DirectConditionRemovalFailedFact =
  (typeof DIRECT_CONDITION_REMOVAL_FAILED_FACTS)[number];
type DirectConditionRemovalMechanicsIssue = {
  readonly failedFact: DirectConditionRemovalFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
declare function directConditionRemovalIssueResult(
  issue: DirectConditionRemovalMechanicsIssue,
): {
  readonly tag: "spellProcedureAdmissionIssue";
  readonly procedure: "directConditionRemoval";
  readonly failedFact: DirectConditionRemovalFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
  readonly message: string;
};
declare function admitDirectConditionRemovalMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "directConditionRemoval",
  DirectConditionRemovalMechanicsFacts,
  DirectConditionRemovalInvocation,
  ReturnType<typeof directConditionRemovalIssueResult>
>;
export declare const directConditionRemovalProfile: SpellProcedureDeclaration<
  "directConditionRemoval",
  DirectConditionRemovalInvocation,
  AdmittedSpellFacts<typeof admitDirectConditionRemovalMechanics>
>;
export {};
