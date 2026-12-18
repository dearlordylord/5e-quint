import { movementFeet } from "@dnd/shared/types";
import type { DamageType, DiceExpr } from "@dnd/surface/surface/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type RepeatedDamageAllocationInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "repeatedDamageAllocation";
  }
>;
declare const REPEATED_DAMAGE_ALLOCATION_BASE_EFFECT_COUNT: 3;
declare const REPEATED_DAMAGE_ALLOCATION_BASE_SLOT_LEVEL: 1;
declare const REPEATED_DAMAGE_ALLOCATION_EFFECTS_PER_SLOT_LEVEL: 1;
type RepeatedDamageAllocationMechanicsFacts = SpellProcedureMechanicsFacts & {
  readonly rangeFeet: ReturnType<typeof movementFeet>;
  readonly repeatedEffectCount: {
    readonly base: typeof REPEATED_DAMAGE_ALLOCATION_BASE_EFFECT_COUNT;
    readonly baseLevel: typeof REPEATED_DAMAGE_ALLOCATION_BASE_SLOT_LEVEL;
    readonly perSlotAboveBase: typeof REPEATED_DAMAGE_ALLOCATION_EFFECTS_PER_SLOT_LEVEL;
  };
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
};
declare const REPEATED_DAMAGE_ALLOCATION_FAILED_FACTS: readonly [
  "mechanics",
  "level",
  "school",
  "castingTime",
  "range",
  "components",
  "duration",
  "phaseCount",
  "phase",
  "attachment",
  "selection",
  "repeatedEffectCount",
  "damageEffect",
  "damageAmount",
  "damageType",
];
type RepeatedDamageAllocationFailedFact =
  (typeof REPEATED_DAMAGE_ALLOCATION_FAILED_FACTS)[number];
type RepeatedDamageAllocationAdmissionIssue = SpellProcedureAdmissionIssue<
  "repeatedDamageAllocation",
  RepeatedDamageAllocationFailedFact,
  UnitMechanicsPath
>;
export declare const repeatedDamageAllocationProfile: SpellProcedureDeclaration<
  "repeatedDamageAllocation",
  RepeatedDamageAllocationInvocation,
  RepeatedDamageAllocationMechanicsFacts,
  RepeatedDamageAllocationAdmissionIssue
>;
export {};
