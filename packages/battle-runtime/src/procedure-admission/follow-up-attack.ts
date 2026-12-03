import { movementFeet } from "@dnd/shared/types";
import type { FollowUpAttack as AuthoredFollowUpAttack } from "@dnd/surface/surface/types";
import type {
  BattleFollowUpAttack,
  FollowUpAttackDamageAbilityModifier,
  FollowUpAttackRange,
  FollowUpAttackTargetBound,
} from "../unit-feature-execution-constants.ts";

const FOLLOW_UP_ATTACK_RANGE_BY_AUTHORED_RANGE = {
  melee: "melee",
  any: "any",
} as const satisfies Record<
  AuthoredFollowUpAttack["attackRange"],
  FollowUpAttackRange
>;

const FOLLOW_UP_ATTACK_TARGET_BOUND_BY_AUTHORED_BOUND = {
  your_reach: "yourReach",
  weapon_range: "weaponRange",
} as const satisfies Record<
  AuthoredFollowUpAttack["target"]["alsoWithin"],
  FollowUpAttackTargetBound
>;

const FOLLOW_UP_ATTACK_DAMAGE_ABILITY_MODIFIER_BY_AUTHORED_MODIFIER = {
  added: "added",
  negative_only: "negativeOnly",
} as const satisfies Record<
  AuthoredFollowUpAttack["damageAbilityModifier"],
  FollowUpAttackDamageAbilityModifier
>;

/** An authored follow-up attack in the runtime's vocabulary. */
export function battleFollowUpAttack(
  authored: AuthoredFollowUpAttack,
): BattleFollowUpAttack {
  return {
    weapon: "sameWeapon",
    attackRange: FOLLOW_UP_ATTACK_RANGE_BY_AUTHORED_RANGE[authored.attackRange],
    target: {
      kind: "differentCreatureNearFirstTarget",
      withinFeetOfFirstTarget: movementFeet(
        authored.target.withinFeetOfFirstTarget,
      ),
      alsoWithin:
        FOLLOW_UP_ATTACK_TARGET_BOUND_BY_AUTHORED_BOUND[
          authored.target.alsoWithin
        ],
      notAttackedThisTurn: authored.target.notAttackedThisTurn,
    },
    damageAbilityModifier:
      FOLLOW_UP_ATTACK_DAMAGE_ABILITY_MODIFIER_BY_AUTHORED_MODIFIER[
        authored.damageAbilityModifier
      ],
  };
}

/**
 * Whether a follow-up attack's target and range are the ones a host target
 * fact answers for. The host decides the target's distances, so a use is
 * admitted only when its follow-up attack asks the question its target fact
 * answers.
 */
export function followUpAttackAsksTargetFact(
  followUpAttack: BattleFollowUpAttack,
  targetFact: FollowUpAttackTargetFactQuestion,
): boolean {
  return (
    followUpAttack.attackRange === targetFact.attackRange &&
    followUpAttack.target.withinFeetOfFirstTarget ===
      targetFact.target.withinFeetOfFirstTarget &&
    followUpAttack.target.alsoWithin === targetFact.target.alsoWithin &&
    followUpAttack.target.notAttackedThisTurn ===
      targetFact.target.notAttackedThisTurn
  );
}

/** The follow-up attack target question a host target fact answers. */
export type FollowUpAttackTargetFactQuestion = Pick<
  BattleFollowUpAttack,
  "attackRange" | "target"
>;

/**
 * What the host's `cleaveSecondTargetWithin5FeetOfFirstTarget` fact answers:
 * a melee attack's second target within 5 feet of the first and within the
 * attacker's reach.
 */
export const CLEAVE_SECOND_TARGET_FACT_QUESTION = {
  attackRange: "melee",
  target: {
    kind: "differentCreatureNearFirstTarget",
    withinFeetOfFirstTarget: movementFeet(5),
    alsoWithin: "yourReach",
    notAttackedThisTurn: false,
  },
} as const satisfies FollowUpAttackTargetFactQuestion;

/**
 * What the host's `hordeBreakerSecondTargetEligible` fact answers: a second
 * target within 5 feet of the first, within the weapon's range, and not
 * attacked this turn.
 */
export const HORDE_BREAKER_SECOND_TARGET_FACT_QUESTION = {
  attackRange: "any",
  target: {
    kind: "differentCreatureNearFirstTarget",
    withinFeetOfFirstTarget: movementFeet(5),
    alsoWithin: "weaponRange",
    notAttackedThisTurn: true,
  },
} as const satisfies FollowUpAttackTargetFactQuestion;
