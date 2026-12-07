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
  return fill.spatialFacts.every(isSpellCastReactionFact)
    ? { tag: "ok", facts: fill.spatialFacts }
    : {
        tag: "invalid",
        message:
          "Spell-cast Reaction trigger facts must describe interrupted-caster visibility.",
      };
}

/**
 * The table's facts for the Reaction window on a casting at a weapon attack's
 * hit, from the attack's fills, for the hit's work after its damage, whose
 * fills the attack's fill set no longer reads: undefined until asked.
 */
export function attackHitSpellCastReactionFactsFromFills(
  fills: readonly BattleFill[],
):
  | {
      readonly tag: "ok";
      readonly facts: readonly BattleSpellCastReactionFact[] | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  for (const fill of fills) {
    const parsed = parseSpellCastReactionFactsFill(
      fill,
      ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
    );
    if (parsed.tag !== "notSpellCastReactionFactsFill") return parsed;
  }
  return { tag: "ok", facts: undefined };
}

function isSpellCastReactionFact(
  fact: BattleTargetSpatialFact,
): fact is BattleSpellCastReactionFact {
  return fact.kind === "spellCastInterruptionTriggerCasterVisibleWithinRange";
}
