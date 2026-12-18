import type { CreatureTypeProtectionPolicy } from "@dnd/shared/creature-type-protection";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { Duration, SpellLevel } from "@dnd/surface/surface/types";
import type { CreatureTypeProtectionSpellInvocation } from "../../battle-state-execution.ts";
import { type SpellCanonicalDurationValue } from "./spell-mechanics-admission.ts";
import { type SpellProcedureDeclaration } from "./profile.ts";
type ProtectionDuration = Extract<
  Duration,
  {
    readonly kind: "concentration";
  }
> & {
  readonly upTo: SpellCanonicalDurationValue;
};
type ProtectionFacts =
  | {
      readonly kind: "targetedActivation";
      readonly level: SpellLevel;
      readonly duration: ProtectionDuration;
      readonly policy: CreatureTypeProtectionPolicy;
    }
  | {
      readonly kind: "selfOngoingWard";
      readonly level: SpellLevel;
      readonly duration: ProtectionDuration;
      readonly policy: CreatureTypeProtectionPolicy;
    };
export declare const CREATURE_TYPE_PROTECTION_FAILED_FACTS: readonly [
  "castingTime",
  "range",
  "duration",
  "phase",
  "phaseCount",
  "attachment",
  "targetSelection",
  "effect",
  "effectCount",
  "operation",
  "operationCount",
];
type FailedFact = (typeof CREATURE_TYPE_PROTECTION_FAILED_FACTS)[number];
type MechanicsIssue = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
declare function issueResult(issue: MechanicsIssue): {
  failedFact: FailedFact;
  mechanicsPath: SpellMechanicsBranchPath;
  tag: "spellProcedureAdmissionIssue";
  procedure: "creatureTypeProtection";
  message: string;
};
export declare const creatureTypeProtectionProfile: SpellProcedureDeclaration<
  "creatureTypeProtection",
  CreatureTypeProtectionSpellInvocation,
  ProtectionFacts,
  ReturnType<typeof issueResult>
>;
export {};
