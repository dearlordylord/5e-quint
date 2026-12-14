// RAW: .references/srd-5.2.1/classes.md "Potent Cantrip": "When you cast a
// cantrip at a creature and you miss with the attack roll or the target
// succeeds on a saving throw against the cantrip". This module owns whether
// one outcome of a spell against one target matches such a trigger; each
// feature still owns what it does once it fires.
import {
  ATTACK_TARGET_KINDS,
  type AttackTargetKind,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { SpellLevelSchema } from "@dnd/surface/surface/schema";
import { Schema } from "effect";

/**
 * The outcomes of one of its owner's spells against one target that a
 * feature's trigger can name: the spell's attack roll misses, or the target
 * succeeds on its saving throw against the spell.
 */
export const SPELL_OUTCOME_EVENTS = [
  "attackMissed",
  "savingThrowSucceeded",
] as const;
export type SpellOutcomeEvent = (typeof SPELL_OUTCOME_EVENTS)[number];

/** A spell's own level; a cantrip's is 0. */
export type SpellOutcomeSpellLevel = typeof SpellLevelSchema.Type;

/**
 * The spells a trigger fires for. Every facet it names must hold; a facet it
 * leaves out doesn't constrain the spell, so a filter that names none fires
 * for every spell.
 */
export type SpellOutcomeFilter = {
  readonly spellLevel?: SpellOutcomeSpellLevel;
  readonly target?: AttackTargetKind;
};

/** When a feature fires on a spell's outcome: the outcome, and the spells. */
export type SpellOutcomeTrigger = {
  readonly on: SpellOutcomeEvent;
  readonly filter: SpellOutcomeFilter;
};

/** Persisted shape of {@link SpellOutcomeTrigger}. */
export const SpellOutcomeTriggerSchema = Schema.Struct({
  on: Schema.Literals(SPELL_OUTCOME_EVENTS),
  filter: Schema.Struct({
    spellLevel: Schema.optionalKey(SpellLevelSchema),
    target: Schema.optionalKey(Schema.Literals(ATTACK_TARGET_KINDS)),
  }),
});

/** The facts of one spell outcome that a filter reads. */
export type SpellOutcomeFacts = {
  readonly spellLevel: SpellOutcomeSpellLevel;
  readonly target: AttackTargetKind;
};

/** Whether every facet the filter names holds for the spell outcome. */
export function spellOutcomeFilterMatches(
  filter: SpellOutcomeFilter,
  facts: SpellOutcomeFacts,
): boolean {
  return (
    (filter.spellLevel === undefined ||
      filter.spellLevel === facts.spellLevel) &&
    (filter.target === undefined || filter.target === facts.target)
  );
}

/** Whether the trigger fires at this outcome of this spell. */
export function spellOutcomeTriggerFires(
  trigger: SpellOutcomeTrigger,
  event: SpellOutcomeEvent,
  facts: SpellOutcomeFacts,
): boolean {
  return (
    trigger.on === event && spellOutcomeFilterMatches(trigger.filter, facts)
  );
}
