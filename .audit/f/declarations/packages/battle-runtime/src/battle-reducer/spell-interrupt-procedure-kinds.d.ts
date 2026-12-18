export declare const TRIGGERED_REACTION_SPELL_PROCEDURE_CANDIDATES: readonly [
  "triggeredArmorDefense",
  "saveGatedDamage",
  "fallingCreatureMitigationReaction",
  "spellCastInterruptionReaction",
];
export type TriggeredReactionSpellProcedureCandidate =
  (typeof TRIGGERED_REACTION_SPELL_PROCEDURE_CANDIDATES)[number];
export declare function isTriggeredReactionSpellInvocation<
  TInvocation extends {
    readonly procedure: string;
    readonly castingTime?: {
      readonly kind: string;
    };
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
  | (Extract<
      TInvocation,
      {
        readonly procedure: "saveGatedDamage";
      }
    > & {
      readonly castingTime: {
        readonly kind: "reaction";
      };
    });
/**
 * The spells cast as a weapon attack hits whose damage joins the attack's (a
 * smite): uses that join the hit's damage, not Reactions.
 */
export declare const ATTACK_HIT_DAMAGE_SPELL_PROCEDURES: readonly [
  "afterHitDamage",
  "afterHitTimedDamageAndSave",
  "afterHitDamageAndIllumination",
];
export type AttackHitDamageSpellProcedure =
  (typeof ATTACK_HIT_DAMAGE_SPELL_PROCEDURES)[number];
/**
 * The spells cast as a weapon attack hits that act on the creature hit
 * (Ensnaring Strike): uses that are things of their own in the hit's order.
 */
export declare const ATTACK_HIT_EFFECT_SPELL_PROCEDURES: readonly [
  "afterHitSaveGatedCondition",
];
export type AttackHitEffectSpellProcedure =
  (typeof ATTACK_HIT_EFFECT_SPELL_PROCEDURES)[number];
/**
 * The spells cast with a Bonus Action as a weapon attack hits: each is either
 * a damage spell or an effect spell, so every one is offered by one of them.
 */
export declare const ATTACK_HIT_BONUS_ACTION_SPELL_PROCEDURES: readonly [
  "afterHitDamage",
  "afterHitTimedDamageAndSave",
  "afterHitDamageAndIllumination",
  "afterHitSaveGatedCondition",
];
export type AttackHitBonusActionSpellProcedure =
  (typeof ATTACK_HIT_BONUS_ACTION_SPELL_PROCEDURES)[number];
export declare function isAttackHitDamageSpellInvocation<
  TInvocation extends {
    readonly procedure: string;
  },
>(
  invocation: TInvocation,
): invocation is Extract<
  TInvocation,
  {
    readonly procedure: AttackHitDamageSpellProcedure;
  }
>;
export declare function isAttackHitEffectSpellInvocation<
  TInvocation extends {
    readonly procedure: string;
  },
>(
  invocation: TInvocation,
): invocation is Extract<
  TInvocation,
  {
    readonly procedure: AttackHitEffectSpellProcedure;
  }
>;
