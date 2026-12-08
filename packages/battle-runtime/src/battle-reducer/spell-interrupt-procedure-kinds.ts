export const TRIGGERED_REACTION_SPELL_PROCEDURE_CANDIDATES = [
  "triggeredArmorDefense",
  "saveGatedDamage",
  "fallingCreatureMitigationReaction",
  "spellCastInterruptionReaction",
] as const;
export type TriggeredReactionSpellProcedureCandidate =
  (typeof TRIGGERED_REACTION_SPELL_PROCEDURE_CANDIDATES)[number];

export function isTriggeredReactionSpellInvocation<
  TInvocation extends {
    readonly procedure: string;
    readonly castingTime?: { readonly kind: string };
  },
>(
  invocation: TInvocation,
): invocation is
  | Extract<
      TInvocation,
      {
        readonly procedure: Exclude<
          TriggeredReactionSpellProcedureCandidate,
          "saveGatedDamage"
        >;
      }
    >
  | (Extract<TInvocation, { readonly procedure: "saveGatedDamage" }> & {
      readonly castingTime: { readonly kind: "reaction" };
    }) {
  if (invocation.procedure === "saveGatedDamage") {
    return invocation.castingTime?.kind === "reaction";
  }
  return (
    invocation.procedure === "triggeredArmorDefense" ||
    invocation.procedure === "fallingCreatureMitigationReaction" ||
    invocation.procedure === "spellCastInterruptionReaction"
  );
}

/**
 * The spells cast as a weapon attack hits whose damage joins the attack's (a
 * smite): uses that join the hit's damage, not Reactions.
 */
export const ATTACK_HIT_DAMAGE_SPELL_PROCEDURES = [
  "afterHitDamage",
  "afterHitTimedDamageAndSave",
  "afterHitDamageAndIllumination",
] as const;
export type AttackHitDamageSpellProcedure =
  (typeof ATTACK_HIT_DAMAGE_SPELL_PROCEDURES)[number];

/**
 * The spells cast as a weapon attack hits that act on the creature hit
 * (Ensnaring Strike): uses that are things of their own in the hit's order.
 */
export const ATTACK_HIT_EFFECT_SPELL_PROCEDURES = [
  "afterHitSaveGatedCondition",
] as const;
export type AttackHitEffectSpellProcedure =
  (typeof ATTACK_HIT_EFFECT_SPELL_PROCEDURES)[number];

/**
 * The spells cast with a Bonus Action as a weapon attack hits: each is either
 * a damage spell or an effect spell, so every one is offered by one of them.
 */
export const ATTACK_HIT_BONUS_ACTION_SPELL_PROCEDURES = [
  ...ATTACK_HIT_DAMAGE_SPELL_PROCEDURES,
  ...ATTACK_HIT_EFFECT_SPELL_PROCEDURES,
] as const;
export type AttackHitBonusActionSpellProcedure =
  (typeof ATTACK_HIT_BONUS_ACTION_SPELL_PROCEDURES)[number];

export function isAttackHitDamageSpellInvocation<
  TInvocation extends { readonly procedure: string },
>(
  invocation: TInvocation,
): invocation is Extract<
  TInvocation,
  { readonly procedure: AttackHitDamageSpellProcedure }
> {
  return ATTACK_HIT_DAMAGE_SPELL_PROCEDURES.some(
    (procedure) => procedure === invocation.procedure,
  );
}

export function isAttackHitEffectSpellInvocation<
  TInvocation extends { readonly procedure: string },
>(
  invocation: TInvocation,
): invocation is Extract<
  TInvocation,
  { readonly procedure: AttackHitEffectSpellProcedure }
> {
  return ATTACK_HIT_EFFECT_SPELL_PROCEDURES.some(
    (procedure) => procedure === invocation.procedure,
  );
}
