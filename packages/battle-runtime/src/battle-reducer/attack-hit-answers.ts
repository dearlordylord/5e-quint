// The one owner of which answers belong to which hit of an attack that Cleave or
// Horde Breaker follows: the first attack's, Cleave's or Horde Breaker's. A die of
// Ray of Enfeeblement names its hit's damage roll in its hole. A Concentration save
// and a die of Resistance name only a creature, which two hits can both damage, so
// they belong to the hit whose turn it was: the first attack's come before the
// first decision to use Cleave or Horde Breaker, and those of a second attack from
// its own decision to the next. What is left for after a Reaction, and what each
// attack reads, is told here.
import type { BattleFill } from "../battle-state-execution.ts";
import { followUpAttackDamageHoleIdentity } from "./attack-roll.ts";
import {
  isSourceDamageRollPenaltyRollFill,
  isSpellDamageReductionRollFill,
  sourceDamageRollPenaltyRollFillMatchesDamageRoll,
} from "./damage-helpers.ts";
import {
  HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID,
} from "./domain-constants.ts";
import { isHeroicInspirationDamageFill } from "./heroic-inspiration-weapon-damage.ts";
import {
  FOLLOW_UP_ATTACK_PROCEDURES,
  type FollowUpAttackProcedure,
} from "./triggered-use-stage.ts";

type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;
type ConcentrationSaveFill = Extract<
  BattleFill,
  { readonly kind: "concentrationSavingThrow" }
>;

const DECISION_HOLE_IDS = {
  weaponMasteryCleave: WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID,
  huntersPreyHordeBreaker: HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID,
} as const satisfies Record<FollowUpAttackProcedure, BattleFill["holeId"]>;

/** The second attack that this answer decides on, or null for any other answer. */
function followUpAttackDecided(
  fill: BattleFill,
): FollowUpAttackProcedure | null {
  return fill.kind === "unitFeatureDecision"
    ? (FOLLOW_UP_ATTACK_PROCEDURES.find(
        (procedure) => DECISION_HOLE_IDS[procedure] === fill.holeId,
      ) ?? null)
    : null;
}

/** Whether to use Cleave or Horde Breaker: the first attack's answers end here. */
export const isFollowUpAttackDecisionFill = (fill: BattleFill): boolean =>
  followUpAttackDecided(fill) !== null;

/** The answers from before the first decision to use Cleave or Horde Breaker. */
function answersBeforeFollowUpAttacks(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const start = fills.findIndex(isFollowUpAttackDecisionFill);
  return start === -1 ? fills : fills.slice(0, start);
}

/** The answers from a second attack's decision to the next such decision. */
function answersInFollowUpAttack(
  fills: readonly BattleFill[],
  procedure: FollowUpAttackProcedure,
): readonly BattleFill[] {
  const start = fills.findIndex(
    (fill) => followUpAttackDecided(fill) === procedure,
  );
  return start === -1
    ? []
    : answersBeforeFollowUpAttacks(fills.slice(start + 1));
}

/** The second attack whose damage this Ray of Enfeeblement die lowers. */
const followUpAttackOfPenaltyDie = (
  fill: RolledDiceFill,
): FollowUpAttackProcedure | undefined =>
  FOLLOW_UP_ATTACK_PROCEDURES.find((procedure) =>
    sourceDamageRollPenaltyRollFillMatchesDamageRoll(
      fill,
      followUpAttackDamageHoleIdentity(procedure).holeId,
    ),
  );

/** The Ray of Enfeeblement dice of the first attack's damage, or of a redirect of it. */
export function firstAttackPenaltyDice(
  fills: readonly BattleFill[],
): readonly RolledDiceFill[] {
  return fills.filter(
    (fill): fill is RolledDiceFill =>
      fill.kind === "rolledDice" &&
      isSourceDamageRollPenaltyRollFill(fill) &&
      followUpAttackOfPenaltyDie(fill) === undefined,
  );
}

export function firstAttackConcentrationSaves(
  fills: readonly BattleFill[],
): readonly ConcentrationSaveFill[] {
  return answersBeforeFollowUpAttacks(fills).filter(
    (fill) => fill.kind === "concentrationSavingThrow",
  );
}

/**
 * The answers without the Resistance dice from after the first decision to use
 * Cleave or Horde Breaker, which are not the first attack's.
 */
export function withoutFollowUpAttackReductionDice(
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const first = new Set(answersBeforeFollowUpAttacks(fills));
  return fills.filter(
    (fill) =>
      first.has(fill) ||
      fill.kind !== "rolledDice" ||
      !isSpellDamageReductionRollFill(fill),
  );
}

/**
 * The answers left once the first attack's damage is dealt, for what follows it.
 * `kept` are those that the suspended work already has: once a decision to use
 * Cleave or Horde Breaker is among them, the first attack takes no more.
 */
export function answersAfterFirstAttackDamage(
  fills: readonly BattleFill[],
  kept: readonly BattleFill[] = [],
): readonly BattleFill[] {
  const spent = new Set<BattleFill>([
    ...firstAttackPenaltyDice(fills),
    ...(kept.some(isFollowUpAttackDecisionFill)
      ? []
      : firstAttackConcentrationSaves(fills)),
  ]);
  return fills.filter(
    (fill) => !spent.has(fill) && !isHeroicInspirationDamageFill(fill),
  );
}

/**
 * What a second attack reads: without the Ray dice and saves of the other second
 * attack, if the answers decide on it. A die or save that is nobody's stays, to be
 * refused.
 */
export function answersForFollowUpAttack(
  fills: readonly BattleFill[],
  procedure: FollowUpAttackProcedure,
): readonly BattleFill[] {
  const others = new Set(
    FOLLOW_UP_ATTACK_PROCEDURES.filter(
      (other) =>
        other !== procedure &&
        fills.some((fill) => followUpAttackDecided(fill) === other),
    ).flatMap((other) => [
      ...answersInFollowUpAttack(fills, other).filter(
        (fill) => fill.kind === "concentrationSavingThrow",
      ),
      ...fills.filter(
        (fill) =>
          fill.kind === "rolledDice" &&
          followUpAttackOfPenaltyDie(fill) === other,
      ),
    ]),
  );
  return fills.filter((fill) => !others.has(fill));
}

/** The dice rolled in a second attack's turn, among them its target's Resistance die. */
export function diceInFollowUpAttack(
  fills: readonly BattleFill[],
  procedure: FollowUpAttackProcedure,
): readonly RolledDiceFill[] {
  return answersInFollowUpAttack(fills, procedure).filter(
    (fill) => fill.kind === "rolledDice",
  );
}
