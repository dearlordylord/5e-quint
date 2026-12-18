import { type AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { AdmittedSpellFacts } from "./profile.ts";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import {
  type DamageDieSize,
  type PositiveInteger as PositiveIntegerType,
} from "@dnd/shared/types";
import type { ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import type { SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsInspection,
  type SpellProcedureAdmissionIssue,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
type WeaponDamageRiderInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "weaponDamageRider";
  }
>;
type WeaponDamageRiderDamageProjection = {
  readonly dice: PositiveIntegerType & 1;
  readonly dieSize: DamageDieSize & 4;
};
type WeaponDamageRiderMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly durationTicks: ElapsedTimeTicks;
  readonly damage: WeaponDamageRiderDamageProjection;
  readonly trigger: AttackOutcomeTrigger;
};
declare const WEAPON_DAMAGE_RIDER_FAILED_FACTS: readonly [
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
  "operationCount",
  "damageEffect",
  "damageAmount",
];
type WeaponDamageRiderFailedFact =
  (typeof WEAPON_DAMAGE_RIDER_FAILED_FACTS)[number];
type WeaponDamageRiderAdmissionIssue = SpellProcedureAdmissionIssue<
  "weaponDamageRider",
  WeaponDamageRiderFailedFact,
  SpellMechanicsBranchPath
>;
type WeaponDamageRiderMechanicsInspection = SpellProcedureMechanicsInspection<
  "weaponDamageRider",
  WeaponDamageRiderMechanicsFacts,
  WeaponDamageRiderInvocation,
  WeaponDamageRiderAdmissionIssue
>;
declare function admitWeaponDamageRiderMechanics(
  source: SpellMechanicsAdmissionSource,
): WeaponDamageRiderMechanicsInspection;
export declare const weaponDamageRiderProfile: SpellProcedureDeclaration<
  "weaponDamageRider",
  WeaponDamageRiderInvocation,
  AdmittedSpellFacts<typeof admitWeaponDamageRiderMechanics>
>;
export {};
