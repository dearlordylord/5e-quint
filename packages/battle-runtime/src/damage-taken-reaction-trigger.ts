import { Schema } from "effect";
import { MovementFeet, movementFeet } from "@dnd/shared/types";
import type { ReactionTrigger } from "@dnd/surface/surface/types";

/**
 * A Reaction's "you take damage from a creature" trigger, read from its record:
 * the damage source must be within `rangeFeet` of the reactor and, when
 * `requiresVisibleSource`, seen by it (Retaliation: within 5 feet; Hellish
 * Rebuke: a creature you can see within 60 feet).
 */
export type DamageTakenReactionTrigger = {
  readonly kind: "takesDamageFromCreature";
  readonly rangeFeet: MovementFeet;
  readonly requiresVisibleSource: boolean;
};

/** Persisted shape of {@link DamageTakenReactionTrigger}. */
export const DamageTakenReactionTriggerSchema = Schema.Struct({
  kind: Schema.Literal("takesDamageFromCreature"),
  rangeFeet: MovementFeet,
  requiresVisibleSource: Schema.Boolean,
});

/**
 * Reads a record's Reaction trigger as a damage-taken trigger. Null when the
 * trigger is another event, or names no range the table can report.
 */
export function damageTakenReactionTrigger(
  trigger: ReactionTrigger,
): DamageTakenReactionTrigger | null {
  if (
    trigger.kind !== "takes_damage_from_creature" ||
    trigger.rangeFeet === undefined
  ) {
    return null;
  }
  return {
    kind: "takesDamageFromCreature",
    rangeFeet: movementFeet(trigger.rangeFeet),
    requiresVisibleSource: trigger.requiresVisibleCreature === true,
  };
}
