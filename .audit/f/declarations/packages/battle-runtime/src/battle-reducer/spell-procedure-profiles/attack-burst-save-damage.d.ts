import type { AdmittedSpellFacts } from "./profile.ts";
import { type AttackBurstSaveDamageInvocation } from "../spells-profiles-attack-damage.ts";
import type {
  Ability,
  DamageType,
  DcSource,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
type ActivationSpellMechanics = Extract<
  SpellMechanics,
  {
    readonly family: "activation";
  }
>;
type AttackBurstAttackPhase = Extract<
  ActivationSpellMechanics["phases"][number],
  {
    readonly kind: "attack_roll";
  }
>;
type AttackBurstSavePhase = Extract<
  ActivationSpellMechanics["phases"][number],
  {
    readonly kind: "save_gate";
  }
>;
type AttackBurstSaveDamageMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly targeting: AttackBurstSaveDamageInvocation["targeting"];
  readonly attackKind: AttackBurstSaveDamageInvocation["attackKind"];
  readonly damageAmount: Extract<
    AttackBurstAttackPhase["onHit"][number],
    {
      readonly kind: "damage";
    }
  >["amount"];
  readonly damageType: DamageType;
  readonly burstAbility: Ability;
  readonly burstDc: DcSource;
  readonly burstTargeting: AttackBurstSaveDamageInvocation["burst"]["targeting"];
  readonly burstDamageAmount: Extract<
    AttackBurstSavePhase["onFail"],
    {
      readonly kind: "damage";
    }
  >["amount"];
  readonly burstDamageType: DamageType;
};
export declare const ATTACK_BURST_SAVE_DAMAGE_FAILED_FACTS: readonly [
  "level",
  "castingTime",
  "duration",
  "range",
  "phaseCount",
  "phaseOrder",
  "attackAttachment",
  "burstAttachment",
  "attackKind",
  "hitDamage",
  "missDamage",
  "burstAbility",
  "burstDc",
  "burstSuccess",
  "burstDamage",
  "damageAmount",
  "burstDamageAmount",
];
type AttackBurstSaveDamageFailedFact =
  (typeof ATTACK_BURST_SAVE_DAMAGE_FAILED_FACTS)[number];
type AttackBurstSaveDamageMechanicsIssue = {
  readonly failedFact: AttackBurstSaveDamageFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
declare function attackBurstSaveDamageIssueResult(
  issue: AttackBurstSaveDamageMechanicsIssue,
): {
  readonly tag: "spellProcedureAdmissionIssue";
  readonly procedure: "attackBurstSaveDamage";
  readonly failedFact: AttackBurstSaveDamageFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
  readonly message: string;
};
declare function admitAttackBurstSaveDamageMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "attackBurstSaveDamage",
  AttackBurstSaveDamageMechanicsFacts,
  AttackBurstSaveDamageInvocation,
  ReturnType<typeof attackBurstSaveDamageIssueResult>
>;
export declare const attackBurstSaveDamageProfile: SpellProcedureDeclaration<
  "attackBurstSaveDamage",
  AttackBurstSaveDamageInvocation,
  AdmittedSpellFacts<typeof admitAttackBurstSaveDamageMechanics>
>;
export {};
