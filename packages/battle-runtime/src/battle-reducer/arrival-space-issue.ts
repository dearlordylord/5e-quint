// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-self-teleport
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SELF_TELEPORT_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
import type {
  BattleTeleportDestinationFact,
  BattleTeleportDestinationHole,
} from "../battle-state-execution.ts";

/** Why the space that the table names isn't one that the question asks for. */
export function arrivalSpaceIssue(
  hole: BattleTeleportDestinationHole,
  destination: BattleTeleportDestinationFact,
): string | null {
  if (
    destination.kind !== hole.destinationKind ||
    destination.actorId !== hole.actorId ||
    destination.sourceProcedureRef !== hole.sourceProcedureRef
  )
    return "The destination must be the one that the question asks for.";
  return destination.distanceFeet > 0 &&
    destination.distanceFeet <= hole.maxDistanceFeet
    ? null
    : `The destination must be another space within ${hole.maxDistanceFeet} feet.`;
}
