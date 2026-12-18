import {
  PositiveInteger,
  type MovementFeet as MovementFeetType,
} from "@dnd/shared/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type {
  SpellProcedureDeclaration,
  SynthesizedSpellProcedureDeclaration,
} from "./profile.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
} from "./spell-mechanics-admission.ts";
type SpellCreatedHeldObjectInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "spellCreatedHeldObject";
  }
>;
declare const SPELL_CREATED_HELD_OBJECT_DURATION_MINUTES_VALUE = 10;
type SpellCreatedHeldObjectDurationMinutes = PositiveInteger &
  typeof SPELL_CREATED_HELD_OBJECT_DURATION_MINUTES_VALUE;
type SpellCreatedHeldObjectDuration = {
  readonly kind: "concentration";
  readonly upTo: SpellCanonicalDurationValue & {
    readonly amount: SpellCreatedHeldObjectDurationMinutes;
    readonly unit: "minute";
  };
};
type SpellCreatedHeldObjectFacts =
  SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
    readonly level: 2;
    readonly duration: SpellCreatedHeldObjectDuration;
    readonly light: {
      readonly brightRadiusFeet: MovementFeetType;
      readonly dimAdditionalFeet: MovementFeetType;
    };
    readonly attack: {
      readonly attackKind: "melee_spell_attack";
      readonly rangeFeet: MovementFeetType;
      readonly damageType: "fire";
      readonly baseDice: 3;
      readonly dieSize: 6;
      readonly additionalDicePerSlotLevel: 1;
      readonly scalingStartsAtLevel: 2;
    };
  };
declare const SPELL_CREATED_HELD_OBJECT_FAILED_FACTS: readonly [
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
  "heldObjectLifecycle",
  "operationCount",
  "illuminationOperation",
  "attackOperation",
  "attackDamage",
  "attackDisposition",
  "authoredConditionalMechanics",
];
type SpellCreatedHeldObjectFailedFact =
  (typeof SPELL_CREATED_HELD_OBJECT_FAILED_FACTS)[number];
type SpellCreatedHeldObjectIssue = SpellProcedureAdmissionIssue<
  "spellCreatedHeldObject",
  SpellCreatedHeldObjectFailedFact,
  UnitMechanicsPath
>;
export declare const spellCreatedHeldObjectProfile: SpellProcedureDeclaration<
  "spellCreatedHeldObject",
  SpellCreatedHeldObjectInvocation,
  SpellCreatedHeldObjectFacts,
  SpellCreatedHeldObjectIssue
>;
export declare const spellCreatedHeldObjectAttackProfile: SynthesizedSpellProcedureDeclaration<"spellCreatedHeldObjectAttack">;
export declare const spellCreatedHeldObjectReEvokeProfile: SynthesizedSpellProcedureDeclaration<"spellCreatedHeldObjectReEvoke">;
export {};
