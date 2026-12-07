import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

export const SPELL_CAST_REACTION_FACTS_HOLE_ID = holeId(
  "battle:spell-cast:reaction-facts",
);
export const SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE = holeInstanceKey(
  "battle:spell-cast:reaction-facts",
);

/**
 * The table's facts for the Reaction window on a spell cast as an attack hits
 * (a smite), kept apart from the facts for the casting that made the attack
 * (True Strike's), since each casting's window asks its own.
 */
export const ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID = holeId(
  "battle:attack-hit-spell-cast:reaction-facts",
);
export const ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE =
  holeInstanceKey("battle:attack-hit-spell-cast:reaction-facts");
