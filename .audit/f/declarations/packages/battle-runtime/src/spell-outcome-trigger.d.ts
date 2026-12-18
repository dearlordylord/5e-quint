import { type AttackTargetKind } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { SpellLevelSchema } from "@dnd/surface/surface/schema";
import { Schema } from "effect";
/**
 * The outcomes of one of its owner's spells against one target that a
 * feature's trigger can name: the spell's attack roll misses, or the target
 * succeeds on its saving throw against the spell.
 */
export declare const SPELL_OUTCOME_EVENTS: readonly [
  "attackMissed",
  "savingThrowSucceeded",
];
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
export declare const SpellOutcomeTriggerSchema: Schema.Struct<{
  readonly on: Schema.Literals<
    readonly ["attackMissed", "savingThrowSucceeded"]
  >;
  readonly filter: Schema.Struct<{
    readonly spellLevel: Schema.optionalKey<
      Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
    >;
    readonly target: Schema.optionalKey<
      Schema.Literals<readonly ["creature", "object"]>
    >;
  }>;
}>;
/** The facts of one spell outcome that a filter reads. */
export type SpellOutcomeFacts = {
  readonly spellLevel: SpellOutcomeSpellLevel;
  readonly target: AttackTargetKind;
};
/** Whether the trigger fires at this outcome of this spell. */
export declare function spellOutcomeTriggerFires(
  trigger: SpellOutcomeTrigger,
  event: SpellOutcomeEvent,
  facts: SpellOutcomeFacts,
): boolean;
