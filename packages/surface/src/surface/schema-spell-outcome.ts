import { Schema } from "effect";

import { exactOptional } from "./schema-helpers.ts";
import { SpellLevelSchema } from "./schema-spell.ts";
import {
  SURFACE_ATTACK_TARGET_KINDS,
  SURFACE_SPELL_OUTCOME_EVENTS,
} from "./surface-vocabulary.ts";

// Spell Outcome Triggers: when a feature fires on the outcome of one of its
// owner's spells against one target. Potent Cantrip names two: "When you cast
// a cantrip at a creature and you miss with the attack roll or the target
// succeeds on a saving throw against the cantrip".

/** Every named facet must hold. */
export const SpellOutcomeFilterSchema = Schema.Struct({
  spellLevel: exactOptional(SpellLevelSchema),
  target: exactOptional(Schema.Literals(SURFACE_ATTACK_TARGET_KINDS)),
}).check(Schema.isMinProperties(1));

/**
 * When a feature fires on a spell's outcome: the outcome, and the spells it
 * fires for. A trigger with no filter fires for every spell of its owner's at
 * that outcome.
 */
export const SpellOutcomeTriggerSchema = Schema.Struct({
  kind: Schema.Literal("spell_outcome"),
  on: Schema.Literals(SURFACE_SPELL_OUTCOME_EVENTS),
  filter: exactOptional(SpellOutcomeFilterSchema),
});
