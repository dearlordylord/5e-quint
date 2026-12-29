// How far apart pushes straight away leave an attacker and its target: for the
// rest of the hit, for a Reaction to its damage and for the cast's next attack.
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import type {
  BattleAfterDamageEvent,
  BattleShovePushOutcome,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { reportedDistanceBetween } from "./damage-taken-reaction-trigger-match.ts";

/** Where nobody stated how far apart two creatures are, they are beside each other. */
export const LEAST_DISTANCE_BETWEEN_CREATURES_FEET = 5;

type HitThatPushes = {
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly facts: readonly BattleTargetSpatialFact[];
  /** The hit's pushes and pulls before its damage. */
  readonly pushes: readonly BattleShovePushOutcome[];
  /** The creatures the hit's uses moved before its damage. */
  readonly relocatedCreatureIds: Iterable<CombatantId>;
  /** The distance before the push when no fact states one. */
  readonly distanceBeforeFeet?: number;
};

/**
 * The reported distance and the pushes straight away added up. It isn't known,
 * and left out, without a push or when a creature moved any other way: a pull, a
 * blocked push, or an attacker that followed (Forceful Blow).
 */
export function distanceAfterPushField(
  hit: HitThatPushes,
): Pick<BattleAfterDamageEvent, "distanceAfterPushFeet"> {
  const pushedFeet = feetPushedStraightAway(hit);
  const beforeFeet = distanceBeforePush(hit) ?? hit.distanceBeforeFeet;
  return pushedFeet === null || beforeFeet === undefined
    ? {}
    : { distanceAfterPushFeet: movementFeet(beforeFeet + pushedFeet) };
}

function feetPushedStraightAway({
  attackerId,
  targetId,
  pushes,
  relocatedCreatureIds,
}: HitThatPushes): number | null {
  const moves = pushes.filter((push) => push.targetId === targetId);
  const attackerStayed = ![...relocatedCreatureIds].includes(attackerId);
  return attackerStayed &&
    moves.length > 0 &&
    moves.every(({ disposition }) => disposition.kind === "pushed")
    ? feetPushedAway(targetId, moves)
    : null;
}

/** The feet these pushes moved this creature straight away. */
export function feetPushedAway(
  targetId: CombatantId,
  pushes: readonly BattleShovePushOutcome[],
): number {
  return pushes.reduce(
    (sum, push) =>
      push.targetId === targetId && push.disposition.kind === "pushed"
        ? sum + push.disposition.distanceFeet
        : sum,
    0,
  );
}

/** The distance the attack's facts report, if any does. */
export function distanceBeforePush({
  attackerId,
  targetId,
  facts,
}: Pick<HitThatPushes, "attackerId" | "targetId" | "facts">):
  | MovementFeet
  | undefined {
  for (const fact of facts) {
    const distance = reportedDistanceBetween(fact, attackerId, targetId);
    if (distance !== null) return distance;
  }
  return undefined;
}

/** A spell's facts about its target, from where these pushes left the target. */
export function spellTargetFactsAfterPushes(
  facts: readonly BattleTargetSpatialFact[],
  targetId: CombatantId,
  pushes: readonly BattleShovePushOutcome[],
): readonly BattleTargetSpatialFact[] {
  const pushedFeet = feetPushedAway(targetId, pushes);
  if (pushedFeet === 0) return facts;
  return facts.map((fact) =>
    fact.kind === "spellTarget" &&
    fact.targetId === targetId &&
    fact.distanceFeet !== undefined
      ? { ...fact, distanceFeet: movementFeet(fact.distanceFeet + pushedFeet) }
      : fact,
  );
}
