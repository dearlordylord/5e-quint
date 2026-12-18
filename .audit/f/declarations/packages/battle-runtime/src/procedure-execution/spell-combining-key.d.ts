import type { UnitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
/** Schema of a {@link SpellCombiningKey}. */
export declare const SpellCombiningKeySchema: Schema.brand<
  Schema.String,
  "SpellCombiningKey"
>;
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
export declare function spellAdmissionIdentity(spell: {
  readonly id: UnitId;
  readonly name: string;
}): SpellAdmissionIdentity;
/** Whether two spell effects come from the same spell. */
export declare function sameSpellCombiningKey(
  left: SpellCombiningKey,
  right: SpellCombiningKey,
): boolean;
