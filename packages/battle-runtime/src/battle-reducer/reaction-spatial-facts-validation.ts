import type {
  BattleFill,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";

/** One authoritative observation per Reaction trigger, creature pair, procedure and range. */
export function reactionSpatialFactsFillIssue(fill: BattleFill): string | null {
  if (!("spatialFacts" in fill) || fill.spatialFacts === undefined) return null;
  const witnessed = new Set<string>();
  for (const fact of fill.spatialFacts) {
    if (
      fact.kind !== "damageSourceWithinReactionRange" &&
      fact.kind !== "spellCasterWithinReactionRange"
    )
      continue;
    const key = reactionSpatialFactKey(fact);
    if (witnessed.has(key)) {
      return "Reaction spatial facts must contain at most one witness for each trigger, reactor, source creature, procedure, and range.";
    }
    witnessed.add(key);
  }
  return null;
}

function reactionSpatialFactKey(
  fact: Extract<
    BattleTargetSpatialFact,
    {
      readonly kind:
        | "damageSourceWithinReactionRange"
        | "spellCasterWithinReactionRange";
    }
  >,
): string {
  return JSON.stringify([
    fact.kind,
    fact.reactorId,
    fact.kind === "damageSourceWithinReactionRange"
      ? fact.damageSourceId
      : fact.casterId,
    fact.sourceProcedureRef,
    fact.rangeFeet,
  ]);
}
