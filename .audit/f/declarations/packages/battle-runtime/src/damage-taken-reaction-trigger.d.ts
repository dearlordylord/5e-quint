import { Schema } from "effect";
import { MovementFeet } from "@dnd/shared/types";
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
export declare const DamageTakenReactionTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"takesDamageFromCreature">;
  readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
  readonly requiresVisibleSource: Schema.Boolean;
}>;
