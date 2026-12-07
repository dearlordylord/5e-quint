import type {
  BattleFill,
  BattleHoleId,
  BattleSpellCastReactionFact,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-runtime-protocol.ts";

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

function isSpellCastReactionFact(
  fact: BattleTargetSpatialFact,
): fact is BattleSpellCastReactionFact {
  return fact.kind === "spellCastInterruptionTriggerCasterVisibleWithinRange";
}
