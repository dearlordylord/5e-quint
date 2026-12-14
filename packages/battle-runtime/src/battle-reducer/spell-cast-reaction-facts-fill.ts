import { reactionSpatialFactsFillIssue } from "./reaction-spatial-facts-validation.ts";
import type {
  BattleFill,
  BattleHoleId,
  BattleSpellCastReactionFact,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
} from "./battle-runtime-protocol.ts";

/**
 * The table's facts for the Reaction window on a casting (who can see its
 * caster, for Counterspell), when `fill` answers the spell-cast Reaction facts
 * hole (`holeId`: the ordinary casting's, unless a hit's casting asks its own).
 */
export function parseSpellCastReactionFactsFill(
  fill: BattleFill,
  holeId: BattleHoleId = SPELL_CAST_REACTION_FACTS_HOLE_ID,
):
  | { readonly tag: "notSpellCastReactionFactsFill" }
  | {
      readonly tag: "ok";
      readonly facts: readonly BattleSpellCastReactionFact[];
    }
  | { readonly tag: "invalid"; readonly message: string } {
  if (fill.kind !== "targetSpatialFacts" || fill.holeId !== holeId) {
    return { tag: "notSpellCastReactionFactsFill" };
  }
  const reactionFactsIssue = reactionSpatialFactsFillIssue(fill);
  if (reactionFactsIssue !== null)
    return { tag: "invalid", message: reactionFactsIssue };
  return fill.spatialFacts.every(isSpellCastReactionFact)
    ? { tag: "ok", facts: fill.spatialFacts }
    : {
        tag: "invalid",
        message:
          "Spell-cast Reaction trigger facts must describe interrupted-caster visibility.",
      };
}

/** Why a second fill of a hit's spell-cast Reaction facts hole is refused. */
export const ATTACK_HIT_SPELL_CAST_REACTION_FACTS_FILLED_TWICE_MESSAGE =
  "The Reaction facts for a spell cast at the hit were filled twice.";

/**
 * The table's facts for the Reaction window on a casting at a weapon attack's
 * hit, from the attack's fills, for the hit's work after its damage, whose
 * fills the attack's fill set no longer reads: undefined until asked, and
 * invalid when filled twice.
 */
export function attackHitSpellCastReactionFactsFromFills(
  fills: readonly BattleFill[],
):
  | {
      readonly tag: "ok";
      readonly facts: readonly BattleSpellCastReactionFact[] | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const [parsed, ...others] = fills.flatMap((fill) => {
    const facts = parseSpellCastReactionFactsFill(
      fill,
      ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
    );
    return facts.tag === "notSpellCastReactionFactsFill" ? [] : [facts];
  });
  // The hole is asked once, as the attack's fill set parses it.
  if (others.length > 0) {
    return {
      tag: "invalid",
      message: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_FILLED_TWICE_MESSAGE,
    };
  }
  return parsed ?? { tag: "ok", facts: undefined };
}

function isSpellCastReactionFact(
  fact: BattleTargetSpatialFact,
): fact is BattleSpellCastReactionFact {
  return fact.kind === "spellCasterWithinReactionRange";
}
