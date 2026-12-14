import { movementFeet } from "@dnd/shared/types";
import type { ReactionTrigger } from "@dnd/surface/surface/types";
import type { DamageTakenReactionTrigger } from "./damage-taken-reaction-trigger.ts";

/**
 * Reads a record's Reaction trigger as a damage-taken trigger. Null when the
 * trigger is another event, or names no whole positive range in feet that the
 * table can report.
 */
export function damageTakenReactionTrigger(
  trigger: ReactionTrigger,
): DamageTakenReactionTrigger | null {
  if (
    trigger.kind !== "takes_damage_from_creature" ||
    trigger.rangeFeet === undefined ||
    !Number.isInteger(trigger.rangeFeet) ||
    trigger.rangeFeet <= 0
  ) {
    return null;
  }
  return {
    kind: "takesDamageFromCreature",
    rangeFeet: movementFeet(trigger.rangeFeet),
    requiresVisibleSource: trigger.requiresVisibleCreature === true,
  };
}
