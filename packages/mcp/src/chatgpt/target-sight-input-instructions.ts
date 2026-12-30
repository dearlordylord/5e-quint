import type { BattleHole } from "@dnd/battle-runtime";
import { Match } from "effect";

/** A spell's targets take the facts of their spellTarget entries. */
function factsField(hole: BattleHole): string {
  return hole.kind === "spellTargetList" ||
    hole.kind === "spellTargetAllocation" ||
    ("spellTargetSpatialFactRequest" in hole &&
      hole.spellTargetSpatialFactRequest !== undefined)
    ? "targetSightFacts, with distanceFeet,"
    : "sightFacts";
}

/** Whose sight a choice of creature turns on, and when the table must place it. */
export function targetSightInstructions(hole: BattleHole): readonly string[] {
  if (!("targetSightRequest" in hole) || hole.targetSightRequest === undefined)
    return [];
  const { kind, sightFactsRequiredFor } = hole.targetSightRequest;
  const required =
    sightFactsRequiredFor.length === 0
      ? ""
      : ` They are required for ${sightFactsRequiredFor.join(", ")}.`;
  return [
    Match.value(kind).pipe(
      Match.when(
        "actorSeesTarget",
        () =>
          `The acting creature must see each chosen target. When distance, cover, the sight line, light or obscurement could stop it, state the table's ${factsField(hole)} for the target on that target's own spatialFacts entry.${required}`,
      ),
      Match.when(
        "targetSeesOrHearsActor",
        () =>
          `The chosen target must see or hear the acting creature. The target's range entry is always required. When the target hears the acting creature, add one entry matching targetHearingFactRequest with the target's targetId, and no sightFacts are needed. Otherwise, when distance, cover, the sight line, light or obscurement could stop the target from seeing the acting creature, state the table's sightFacts for the acting creature on that range entry.${required}`,
      ),
      Match.exhaustive,
    ),
  ];
}
