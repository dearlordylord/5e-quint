import { type ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import {
  MovementFeet,
  type DamageDieSize,
  type PositiveInteger as PositiveIntegerType,
} from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import { type SpellProcedureAdmissionIssue } from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
type ObjectContactDamageInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "objectContactDamage";
  }
>;
type ObjectContactDamageRepeatInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "objectContactDamageRepeat";
  }
>;
type ObjectContactDamageDamageProjection = {
  readonly baseDice: PositiveIntegerType & 2;
  readonly dieSize: DamageDieSize & 8;
  readonly perSlotDice: PositiveIntegerType & 1;
  readonly startingAtLevel: PositiveIntegerType & 3;
};
type ObjectContactDamageMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly rangeFeet: MovementFeet;
  readonly durationTicks: ElapsedTimeTicks;
  readonly damage: ObjectContactDamageDamageProjection;
  readonly damageType: Extract<DamageType, "fire">;
};
declare const OBJECT_CONTACT_DAMAGE_FAILED_FACTS: readonly [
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
  "initialAttachment",
  "initialEffect",
  "operationCount",
  "repeatOperation",
  "repeatTrigger",
  "repeatPredicate",
  "repeatEffect",
  "damageAmount",
];
type ObjectContactDamageFailedFact =
  (typeof OBJECT_CONTACT_DAMAGE_FAILED_FACTS)[number];
type ObjectContactDamageAdmissionIssue = SpellProcedureAdmissionIssue<
  "objectContactDamage",
  ObjectContactDamageFailedFact,
  SpellMechanicsBranchPath
>;
type ObjectContactDamageRepeatAdmissionIssue = SpellProcedureAdmissionIssue<
  "objectContactDamageRepeat",
  ObjectContactDamageFailedFact,
  SpellMechanicsBranchPath
>;
export declare const objectContactDamageProfile: SpellProcedureDeclaration<
  "objectContactDamage",
  ObjectContactDamageInvocation,
  ObjectContactDamageMechanicsFacts,
  ObjectContactDamageAdmissionIssue
>;
export declare const objectContactDamageRepeatProfile: SpellProcedureDeclaration<
  "objectContactDamageRepeat",
  ObjectContactDamageRepeatInvocation,
  ObjectContactDamageMechanicsFacts,
  ObjectContactDamageRepeatAdmissionIssue
>;
export {};
