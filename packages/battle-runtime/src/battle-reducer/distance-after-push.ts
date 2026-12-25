// How far apart a hit leaves its attacker and target when it pushed the target
// before its damage: a Reaction to that damage attacks across this distance.
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleAfterDamageEvent,
  BattleShovePushOutcome,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { reportedDistanceBetween } from "./damage-taken-reaction-trigger-match.ts";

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
  const beforeFeet = distanceBeforePush(hit);
  return pushedFeet === null || beforeFeet === null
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
    ? moves.reduce((sum, { disposition }) => sum + disposition.distanceFeet, 0)
    : null;
}

function distanceBeforePush({
  attackerId,
  targetId,
  facts,
  distanceBeforeFeet,
}: HitThatPushes): number | null {
  for (const fact of facts) {
    const distance = reportedDistanceBetween(fact, attackerId, targetId);
    if (distance !== null) return distance;
  }
  return distanceBeforeFeet ?? null;
}
