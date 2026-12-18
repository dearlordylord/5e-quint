import {
  type WeaponAttackOverrideDamageDieFacts,
  type WeaponAttackOverrideInvocation,
} from "../../weapon-attack-override-admission.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
type WeaponAttackOverrideProfile = SpellProcedureDeclaration<
  "weaponAttackOverride",
  WeaponAttackOverrideInvocation,
  WeaponAttackOverrideMechanicsFacts,
  WeaponAttackOverrideAdmissionIssue
>;
type WeaponAttackOverrideMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly durationValue: SpellCanonicalDurationValue;
  readonly damageDie: WeaponAttackOverrideDamageDieFacts;
};
declare const WEAPON_ATTACK_OVERRIDE_FAILED_FACTS: readonly [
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
  "operation",
  "overrideEffect",
  "damageDie",
];
type WeaponAttackOverrideFailedFact =
  (typeof WEAPON_ATTACK_OVERRIDE_FAILED_FACTS)[number];
type WeaponAttackOverrideAdmissionIssue = SpellProcedureAdmissionIssue<
  "weaponAttackOverride",
  WeaponAttackOverrideFailedFact,
  SpellMechanicsBranchPath
>;
export declare const weaponAttackOverrideProfile: WeaponAttackOverrideProfile;
export {};
