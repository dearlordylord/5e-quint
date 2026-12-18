import { type PerceptionGatedAttackRollDefenseSpellInvocation } from "../../battle-state-execution.ts";
import type { Duration, SpellLevel } from "@dnd/surface/surface/types";
import type { SpellProcedureDeclaration } from "./profile.ts";
import { type SpellCanonicalDurationValue } from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
type PerceptionGatedAttackRollDefenseDuration = Extract<
  Duration,
  {
    readonly kind: "concentration";
  }
> & {
  readonly upTo: SpellCanonicalDurationValue & {
    readonly unit: "minute";
    readonly amount: 1;
  };
};
type PerceptionGatedAttackRollDefenseMechanicsFacts = {
  readonly level: SpellLevel;
  readonly duration: PerceptionGatedAttackRollDefenseDuration;
};
export declare const PERCEPTION_GATED_ATTACK_ROLL_DEFENSE_FAILED_FACTS: readonly [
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
type PerceptionGatedAttackRollDefenseFailedFact =
  (typeof PERCEPTION_GATED_ATTACK_ROLL_DEFENSE_FAILED_FACTS)[number];
type PerceptionGatedAttackRollDefenseMechanicsIssue = {
  readonly failedFact: PerceptionGatedAttackRollDefenseFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
declare function perceptionGatedAttackRollDefenseIssueResult(
  issue: PerceptionGatedAttackRollDefenseMechanicsIssue,
): {
  readonly tag: "spellProcedureAdmissionIssue";
  readonly procedure: "perceptionGatedAttackRollDefense";
  readonly failedFact: PerceptionGatedAttackRollDefenseFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
  readonly message: string;
};
export declare const perceptionGatedAttackRollDefenseProfile: SpellProcedureDeclaration<
  "perceptionGatedAttackRollDefense",
  PerceptionGatedAttackRollDefenseSpellInvocation,
  PerceptionGatedAttackRollDefenseMechanicsFacts,
  ReturnType<typeof perceptionGatedAttackRollDefenseIssueResult>
>;
export {};
