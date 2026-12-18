import type { AdmittedSpellFacts } from "./profile.ts";
import type { ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import { movementFeet } from "@dnd/shared/types";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
type TemporaryAbilityCheckRollModeInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "temporaryAbilityCheckRollMode";
  }
>;
type TemporaryAbilityCheckRollModeMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly durationTicks: ElapsedTimeTicks;
  readonly rangeFeet: ReturnType<typeof movementFeet>;
  readonly selectedMode: TemporaryAbilityCheckRollModeInvocation["selectedMode"];
  readonly concurrentDurationModeLimit: TemporaryAbilityCheckRollModeInvocation["concurrentDurationModeLimit"];
};
declare const TEMPORARY_ABILITY_CHECK_ROLL_MODE_FAILED_FACTS: readonly [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "durationValue",
  "durationEnding",
  "castingTime",
  "attachment",
  "concurrentEffectLimit",
  "mode",
  "effect",
];
type TemporaryAbilityCheckRollModeFailedFact =
  (typeof TEMPORARY_ABILITY_CHECK_ROLL_MODE_FAILED_FACTS)[number];
type TemporaryAbilityCheckRollModeMechanicsIssue = SpellProcedureAdmissionIssue<
  "temporaryAbilityCheckRollMode",
  TemporaryAbilityCheckRollModeFailedFact,
  SpellMechanicsBranchPath
>;
type TemporaryAbilityCheckRollModeMechanicsInspection =
  SpellProcedureMechanicsInspection<
    "temporaryAbilityCheckRollMode",
    TemporaryAbilityCheckRollModeMechanicsFacts,
    TemporaryAbilityCheckRollModeInvocation,
    TemporaryAbilityCheckRollModeMechanicsIssue
  >;
declare function admitTemporaryAbilityCheckRollModeMechanics(
  source: SpellMechanicsAdmissionSource,
): TemporaryAbilityCheckRollModeMechanicsInspection;
export declare const temporaryAbilityCheckRollModeProfile: SpellProcedureDeclaration<
  "temporaryAbilityCheckRollMode",
  TemporaryAbilityCheckRollModeInvocation,
  AdmittedSpellFacts<typeof admitTemporaryAbilityCheckRollModeMechanics>
>;
export {};
