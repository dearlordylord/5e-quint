import { type MovementFeet as MovementFeetType } from "@dnd/shared/types";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { EffectAtom } from "@dnd/surface/surface/types";
import type { SupportedSpellInvocation } from "../../battle-state-execution.ts";
import {
  SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES,
  type SpellEmanationAuraMemberGrant,
} from "../../procedure-execution/spell-procedure-execution.ts";
import { type SpellProcedureDeclaration } from "./profile.ts";
import {
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type SpellEmanationAuraSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "spellEmanationAura";
  }
>;
export declare const SPELL_EMANATION_AURA_FAILED_FACTS: readonly [
  "castingTime",
  "duration",
  "durationTicks",
];
type SpellEmanationAuraFailedFact =
  (typeof SPELL_EMANATION_AURA_FAILED_FACTS)[number];
type SpellEmanationAuraAdmissionIssue = SpellProcedureAdmissionIssue<
  "spellEmanationAura",
  SpellEmanationAuraFailedFact,
  SpellMechanicsBranchPath
>;
type DamageAmount = Extract<
  EffectAtom,
  {
    readonly kind: "damage";
  }
>["amount"];
type OriginAttackHitDamageGrant = Extract<
  SpellEmanationAuraMemberGrant,
  {
    readonly kind: "originAttackHitDamage";
  }
>;
type SpellEmanationAuraMemberGrantFact =
  | Exclude<
      SpellEmanationAuraMemberGrant,
      {
        readonly kind: "originAttackHitDamage";
      }
    >
  | {
      readonly kind: "originAttackHitDamage";
      readonly damage: {
        readonly amount: DamageAmount;
        readonly damageTypeChoices: OriginAttackHitDamageGrant["damage"]["damageTypeChoices"];
      };
    };
type SpellEmanationAuraMechanicsFacts = SpellProcedureMechanicsFacts & {
  readonly radiusFeet: MovementFeetType;
  readonly originRole: (typeof SPELL_EMANATION_AURA_GRANTING_ORIGIN_ROLES)[number];
  readonly memberGrants: readonly [
    SpellEmanationAuraMemberGrantFact,
    ...SpellEmanationAuraMemberGrantFact[],
  ];
};
export declare const spellEmanationAuraProfile: SpellProcedureDeclaration<
  "spellEmanationAura",
  SpellEmanationAuraSpellInvocation,
  SpellEmanationAuraMechanicsFacts,
  SpellEmanationAuraAdmissionIssue
>;
export {};
