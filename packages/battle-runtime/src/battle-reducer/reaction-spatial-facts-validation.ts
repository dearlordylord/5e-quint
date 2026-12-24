import type {
  BattleFill,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { reportedDistanceBetween } from "./damage-taken-reaction-trigger-match.ts";

type SpatialFactOfFill = NonNullable<
  Extract<BattleFill, { readonly spatialFacts?: unknown }>["spatialFacts"]
>[number];

type DamageSourceWithinReactionRangeFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "damageSourceWithinReactionRange" }
>;

/**
 * One authoritative observation per Reaction trigger, creature pair, procedure
 * and range, and none that the attack's own distance or sight contradicts.
 */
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
    if (fact.kind === "damageSourceWithinReactionRange") {
      for (const reported of fill.spatialFacts) {
        const contradiction = damageSourceReportContradiction(reported, fact);
        if (contradiction !== null) return contradiction;
      }
    }
  }
  return null;
}

/** Why another report of the same two creatures rules this one out, or null. */
function damageSourceReportContradiction(
  reported: SpatialFactOfFill,
  fact: DamageSourceWithinReactionRangeFact,
): string | null {
  const { reactorId, damageSourceId, rangeFeet } = fact;
  const distanceFeet =
    reported.kind === "attackTargetDistance" || reported.kind === "spellTarget"
      ? reportedDistanceBetween(reported, reactorId, damageSourceId)
      : null;
  if (distanceFeet !== null && distanceFeet > rangeFeet) {
    return `${damageSourceId} is reported ${distanceFeet} feet from ${reactorId}, so it can't be within ${rangeFeet} feet of it too. Correct the distance, or leave the damageSourceWithinReactionRange fact out.`;
  }
  return reported.kind === "attackTargetCannotSeeAttacker" &&
    reported.attackerId === damageSourceId &&
    reported.targetId === reactorId &&
    fact.reactorCanSeeSource
    ? `${reactorId} is reported unable to see ${damageSourceId}, so reactorCanSeeSource can't be true. Correct one of the two facts.`
    : null;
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
