import type { SupportedSpellInvocation } from "../../battle-state-execution.ts";
import {
  type AdmittedSpellFacts,
  type SpellProcedureDeclaration,
} from "./profile.ts";
import {
  spellDurationTicksFromCanonicalValue,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
declare const PROCEDURE = "spellDamageZeroHitPointProtection";
type Invocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: typeof PROCEDURE;
  }
>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly durationTicks: ReturnType<
    typeof spellDurationTicksFromCanonicalValue
  >;
};
declare function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
>;
export declare const spellDamageZeroHitPointProtectionProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>
>;
export {};
