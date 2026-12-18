import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type LinkedDefenseResistanceDamageShareSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type LinkedDefenseResistanceDamageShareFacts = SpellProcedureMechanicsFacts & {
  readonly durationTicks: ElapsedTimeTicks;
};
declare const LINKED_DEFENSE_RESISTANCE_DAMAGE_SHARE_FAILED_FACTS: readonly [
  "mechanics",
  "level",
  "school",
  "range",
  "components",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "castingTime",
  "attachment",
  "initialPhase",
  "authoredConditionalMechanics",
  "operationCount",
  "armorClassOperation",
  "savingThrowOperation",
  "resistanceOperation",
  "damageShareOperation",
];
type LinkedDefenseResistanceDamageShareFailedFact =
  (typeof LINKED_DEFENSE_RESISTANCE_DAMAGE_SHARE_FAILED_FACTS)[number];
type LinkedDefenseResistanceDamageShareIssue = SpellProcedureAdmissionIssue<
  "linkedDefenseResistanceDamageShare",
  LinkedDefenseResistanceDamageShareFailedFact,
  UnitMechanicsPath
>;
export declare const linkedDefenseResistanceDamageShareProfile: SpellProcedureDeclaration<
  "linkedDefenseResistanceDamageShare",
  LinkedDefenseResistanceDamageShareSpellInvocation,
  LinkedDefenseResistanceDamageShareFacts,
  LinkedDefenseResistanceDamageShareIssue
>;
export {};
