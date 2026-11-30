// The fact that two spell effects come from the same spell. RAW:
// .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects of
// the same spell cast multiple times don't combine. Instead, the most potent
// effect ... from those castings applies while their durations overlap."
//
// Spell admission projects the key once from the spell record's identity.
// Execution only asks whether two keys are equal: it never reads a key's value
// or dispatches on it.
import type { UnitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";

/** Schema of a {@link SpellCombiningKey}. */
export const SpellCombiningKeySchema = Schema.String.pipe(
  Schema.brand("SpellCombiningKey"),
);

/** Which spell a spell effect came from, for comparing two effects only. */
export type SpellCombiningKey = typeof SpellCombiningKeySchema.Type;

/**
 * A spell's identity as spell admission keeps it: the record's id and name,
 * and the combining key projected from that id.
 */
export type SpellAdmissionIdentity = {
  readonly id: UnitId;
  readonly name: string;
  /**
   * Which spell this is, for "Combining Spell Effects": projected from `id`
   * here only, so execution compares two spells' effects without reading ids.
   */
  readonly spellCombiningKey: SpellCombiningKey;
};

/**
 * The identity spell admission keeps for a spell record. Every admission
 * source takes its combining key from here, so the key always names the
 * spell its `id` names.
 */
export function spellAdmissionIdentity(spell: {
  readonly id: UnitId;
  readonly name: string;
}): SpellAdmissionIdentity {
  return {
    id: spell.id,
    name: spell.name,
    spellCombiningKey: SpellCombiningKeySchema.make(spell.id),
  };
}

/** Whether two spell effects come from the same spell. */
export function sameSpellCombiningKey(
  left: SpellCombiningKey,
  right: SpellCombiningKey,
): boolean {
  return left === right;
}
