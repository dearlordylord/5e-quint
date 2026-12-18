import type { AdmittedSpellFacts } from "./profile.ts";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
type ConditionRemovalProtectionSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "conditionRemovalProtection";
  }
>;
type ConditionRemovalProtectionMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly range: Extract<
    SpellDefinitionRuleFacts["range"],
    {
      readonly kind: "touch";
    }
  >;
  readonly duration: Extract<
    SpellDefinitionRuleFacts["duration"],
    {
      readonly kind: "timed";
    }
  > & {
    readonly value: SpellCanonicalDurationValue;
  };
  readonly durationTicks: ElapsedTimeTicks;
  readonly protection: {
    readonly condition: "poisoned";
    readonly damageType: "poison";
  };
};
export declare const CONDITION_REMOVAL_PROTECTION_FAILED_FACTS: readonly [
  "level",
  "castingTime",
  "range",
  "duration",
  "durationExtension",
  "durationEnding",
  "phaseCount",
  "attachment",
  "effects",
  "conditionRemoval",
  "conditionSaveRollMode",
  "damageResistance",
];
type ConditionRemovalProtectionFailedFact =
  (typeof CONDITION_REMOVAL_PROTECTION_FAILED_FACTS)[number];
type ConditionRemovalProtectionIssue = {
  readonly failedFact: ConditionRemovalProtectionFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
type ConditionRemovalProtectionInspection = SpellProcedureMechanicsInspection<
  "conditionRemovalProtection",
  ConditionRemovalProtectionMechanicsFacts,
  ConditionRemovalProtectionSpellInvocation,
  ReturnType<typeof conditionRemovalProtectionIssueResult>
>;
declare function conditionRemovalProtectionIssueResult(
  issue: ConditionRemovalProtectionIssue,
): {
  tag: "spellProcedureAdmissionIssue";
  procedure: "conditionRemovalProtection";
  failedFact:
    | "attachment"
    | "castingTime"
    | "conditionRemoval"
    | "conditionSaveRollMode"
    | "damageResistance"
    | "duration"
    | "durationEnding"
    | "durationExtension"
    | "effects"
    | "level"
    | "phaseCount"
    | "range";
  mechanicsPath: SpellMechanicsBranchPath;
  message: string;
};
declare function admitConditionRemovalProtectionMechanics(
  source: SpellMechanicsAdmissionSource,
): ConditionRemovalProtectionInspection;
export declare const conditionRemovalProtectionProfile: SpellProcedureDeclaration<
  "conditionRemovalProtection",
  ConditionRemovalProtectionSpellInvocation,
  AdmittedSpellFacts<typeof admitConditionRemovalProtectionMechanics>
>;
export {};
