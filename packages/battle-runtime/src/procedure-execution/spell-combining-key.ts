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

/** The combining key of a spell record, projected at spell admission. */
export function spellCombiningKey(spellId: UnitId): SpellCombiningKey {
  return SpellCombiningKeySchema.make(spellId);
}

/** Whether two spell effects come from the same spell. */
export function sameSpellCombiningKey(
  left: SpellCombiningKey,
  right: SpellCombiningKey,
): boolean {
  return left === right;
}
