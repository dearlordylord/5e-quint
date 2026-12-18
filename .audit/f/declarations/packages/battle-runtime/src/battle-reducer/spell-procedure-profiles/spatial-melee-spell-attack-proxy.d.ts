import type {
  DamageType,
  DiceAmount,
  DiceExpr,
  DiceExprDelta,
} from "@dnd/surface/surface/types";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import { MovementFeet } from "../codec-building-blocks.ts";
import { type SpellCanonicalDurationValue } from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
type SpatialMeleeSpellAttackProxyAttackProxyInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "spatialMeleeSpellAttackProxy";
    readonly operation: "createAndAttack";
  }
>;
type SpatialMeleeSpellAttackProxyRepeatAttackInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "spatialMeleeSpellAttackProxy";
    readonly operation: "repositionAndAttack";
  }
>;
type SpatialMeleeSpellAttackProxyInvocation =
  | SpatialMeleeSpellAttackProxyAttackProxyInvocation
  | SpatialMeleeSpellAttackProxyRepeatAttackInvocation;
type LinearPerLevelDiceAmount = Extract<
  DiceAmount,
  {
    readonly kind: "linear_per_level";
  }
>;
declare const SPATIAL_MELEE_SPELL_ATTACK_PROXY_BASE_SLOT_LEVEL = 2;
declare const SPATIAL_MELEE_SPELL_ATTACK_PROXY_DAMAGE_DICE = 1;
declare const SPATIAL_MELEE_SPELL_ATTACK_PROXY_DAMAGE_DIE_SIZE = 8;
type SupportedSpatialMeleeSpellAttackProxyDamageAmount =
  LinearPerLevelDiceAmount & {
    readonly axis: "slot";
    readonly base: DiceExpr & {
      readonly dice: typeof SPATIAL_MELEE_SPELL_ATTACK_PROXY_DAMAGE_DICE;
      readonly dieSize: typeof SPATIAL_MELEE_SPELL_ATTACK_PROXY_DAMAGE_DIE_SIZE;
      readonly flat?: undefined;
      readonly spellcastingMod: true;
      readonly abilityModifier?: undefined;
    };
    readonly perLevel: DiceExprDelta & {
      readonly dice: typeof SPATIAL_MELEE_SPELL_ATTACK_PROXY_DAMAGE_DICE;
      readonly dieSize: typeof SPATIAL_MELEE_SPELL_ATTACK_PROXY_DAMAGE_DIE_SIZE;
      readonly flat?: undefined;
    };
    readonly startingAtLevel: typeof SPATIAL_MELEE_SPELL_ATTACK_PROXY_BASE_SLOT_LEVEL;
  };
type SpatialMeleeSpellAttackProxyMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly durationValue: SpellCanonicalDurationValue;
  readonly rangeFeet: MovementFeet;
  readonly forceReachFeet: MovementFeet;
  readonly repeatMoveMaxFeet: MovementFeet;
  readonly damageAmount: SupportedSpatialMeleeSpellAttackProxyDamageAmount;
  readonly attackKind: "melee_spell_attack";
  readonly damageType: Extract<DamageType, "force">;
};
declare const SPATIAL_MELEE_SPELL_ATTACK_PROXY_FAILED_FACTS: readonly [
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
  "initialAttack",
  "initialDamage",
  "initialMiss",
  "operationCount",
  "operation",
  "operationEffect",
  "repositionEffect",
  "repeatAttack",
  "repeatDamage",
  "repeatMiss",
  "damageAmount",
];
type SpatialMeleeSpellAttackProxyFailedFact =
  (typeof SPATIAL_MELEE_SPELL_ATTACK_PROXY_FAILED_FACTS)[number];
type SpatialMeleeSpellAttackProxyMechanicsIssue = {
  readonly failedFact: SpatialMeleeSpellAttackProxyFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
declare function spatialMeleeSpellAttackProxyIssueResult(
  issue: SpatialMeleeSpellAttackProxyMechanicsIssue,
): {
  tag: "spellProcedureAdmissionIssue";
  procedure: "spatialMeleeSpellAttackProxy";
  failedFact:
    | "attachment"
    | "castingTime"
    | "components"
    | "damageAmount"
    | "duration"
    | "durationEnding"
    | "durationExtension"
    | "durationValue"
    | "initialAttack"
    | "initialDamage"
    | "initialMiss"
    | "initialPhase"
    | "level"
    | "operation"
    | "operationCount"
    | "operationEffect"
    | "range"
    | "repeatAttack"
    | "repeatDamage"
    | "repeatMiss"
    | "repositionEffect"
    | "school";
  mechanicsPath: SpellMechanicsBranchPath;
  message: string;
};
export declare const spatialMeleeSpellAttackProxyProfile: SpellProcedureDeclaration<
  "spatialMeleeSpellAttackProxy",
  SpatialMeleeSpellAttackProxyInvocation,
  SpatialMeleeSpellAttackProxyMechanicsFacts,
  ReturnType<typeof spatialMeleeSpellAttackProxyIssueResult>
>;
export {};
