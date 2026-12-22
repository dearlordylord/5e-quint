import type {
  BattleFrightenedSourceSightFactsHole,
  BattleHole,
} from "@dnd/battle-runtime";

export function isFrightenedSourceSightFactsHole(
  hole: BattleHole,
): hole is BattleFrightenedSourceSightFactsHole {
  return (
    hole.kind === "targetSpatialFacts" && "frightenedSourceSightRequest" in hole
  );
}

/** What a Frightened creature's roll or movement needs to know of its fear. */
export function frightenedSourceInputInstructions(
  hole: BattleHole,
): readonly string[] {
  if (hole.kind === "movement")
    return hole.frightenedSourceIds === undefined
      ? []
      : [
          `${hole.actorId} is Frightened of ${hole.frightenedSourceIds.join(", ")} and can't willingly move closer. Add one frightenedSourceApproaches entry for each, with movesCloser true if any part of the whole route, every speed segment included, brings ${hole.actorId} closer to it; such a route is refused.${hole.brutalStrikeForcefulBlow === undefined ? "" : " Put the entries on the movement value itself, and none on additionalSpeedSegments."}`,
        ];
  if (
    !("frightenedSourceSightRequest" in hole) ||
    hole.frightenedSourceSightRequest === undefined
  )
    return [];
  const { observerId, sourceIds } = hole.frightenedSourceSightRequest;
  const fact = `${observerId} is Frightened of ${sourceIds.join(", ")}, and has Disadvantage while one of them is within its line of sight. Add one frightenedSourceSight entry to spatialFacts for each, with the table's sightFacts from ${observerId} to it.`;
  return isFrightenedSourceSightFactsHole(hole)
    ? [`${fact} Supply no other entry.`]
    : [
        `${fact} When one of them is the chosen target and its spatialFacts entry states distanceFeet, the fact for it can be left out, unless you say that ${observerId} can't see it without targetSightFacts.`,
      ];
}
