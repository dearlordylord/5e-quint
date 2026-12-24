import type {
  BattleFill,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { reportedDistanceBetween } from "./damage-taken-reaction-trigger-match.ts";

type SpatialFactOfFill = NonNullable<
  Extract<BattleFill, { readonly spatialFacts?: unknown }>["spatialFacts"]
>[number];

type ReactionTriggerFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind:
      | "damageSourceWithinReactionRange"
      | "spellCasterWithinReactionRange";
  }
>;

type DamageSourceWithinReactionRangeFact = Extract<
  ReactionTriggerFact,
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
    if (!reportsReactionTrigger(fact)) continue;
    const key = reactionSpatialFactKey(fact);
    if (witnessed.has(key)) {
      return "Reaction spatial facts must contain at most one witness for each trigger, reactor, source creature, procedure, and range.";
    }
    witnessed.add(key);
    const contradiction = reactionTriggerContradiction(fact, fill.spatialFacts);
    if (contradiction !== null) return contradiction;
  }
  return null;
}

function reportsReactionTrigger(
  fact: SpatialFactOfFill,
): fact is ReactionTriggerFact {
  return (
    fact.kind === "damageSourceWithinReactionRange" ||
    fact.kind === "spellCasterWithinReactionRange"
  );
}

/** Why the answer's other facts rule out the report of a damage source, or null. */
function reactionTriggerContradiction(
  fact: ReactionTriggerFact,
  answered: readonly SpatialFactOfFill[],
): string | null {
  if (fact.kind !== "damageSourceWithinReactionRange") return null;
  for (const reported of answered) {
    const contradiction =
      distanceContradiction(reported, fact) ??
      sightContradiction(reported, fact);
    if (contradiction !== null) return contradiction;
  }
  return null;
}

/** The two creatures are reported further apart than the Reaction's range. */
function distanceContradiction(
  reported: SpatialFactOfFill,
  { reactorId, damageSourceId, rangeFeet }: DamageSourceWithinReactionRangeFact,
): string | null {
  const distanceFeet =
    reported.kind === "attackTargetDistance" || reported.kind === "spellTarget"
      ? reportedDistanceBetween(reported, reactorId, damageSourceId)
      : null;
  return distanceFeet !== null && distanceFeet > rangeFeet
    ? `${damageSourceId} is reported ${distanceFeet} feet from ${reactorId}, so it can't be within ${rangeFeet} feet of it too. Correct the distance, or leave the damageSourceWithinReactionRange fact out.`
    : null;
}

/** The reactor is reported both unable and able to see the damage source. */
function sightContradiction(
  reported: SpatialFactOfFill,
  {
    reactorId,
    damageSourceId,
    reactorCanSeeSource,
  }: DamageSourceWithinReactionRangeFact,
): string | null {
  return reported.kind === "attackTargetCannotSeeAttacker" &&
    reported.attackerId === damageSourceId &&
    reported.targetId === reactorId &&
    reactorCanSeeSource
    ? `${reactorId} is reported unable to see ${damageSourceId}, so reactorCanSeeSource can't be true. Correct one of the two facts.`
    : null;
}

function reactionSpatialFactKey(fact: ReactionTriggerFact): string {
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
