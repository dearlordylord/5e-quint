import type { BattleHole } from "@dnd/battle-runtime";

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
  return hole.kind === "frightenedSourceSight"
    ? [
        `${hole.rollerId} is Frightened of ${hole.sourceIds.join(", ")}. Answer this exact roll with one sourceFacts entry per source, naming sourceId and the table's spatial facts. Accepted facts cannot be changed during replay.`,
      ]
    : [];
}
