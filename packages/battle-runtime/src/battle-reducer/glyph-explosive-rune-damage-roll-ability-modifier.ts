// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import type { DamageType } from "@dnd/shared/types";
import type { SpellSchool } from "@dnd/surface/surface/types";

import type {
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { characterCastingSourceForProcedure } from "./spell-save-dc.ts";
import {
  additionAmountForGroup,
  selectedSpellDamageRollAbilityModifierAdditions,
  spellDamageRollAbilityModifierOptions,
  type SpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import { spellDamageRerollUnsupportedIssue } from "./spell-reroll-issues.ts";

/**
 * A triggered explosive rune's damage roll: Glyph of Warding's caster, its
 * school and the damage type chosen when the glyph was created.
 */
export type GlyphExplosiveRuneDamageRollSource = {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly school: SpellSchool;
  readonly damageType: DamageType;
};

/**
 * The modifiers the glyph's caster can add to the rune's damage roll: those
 * of features whose filter admits Glyph of Warding (Elemental Affinity when
 * the rune deals the ancestry's type; never Empowered Evocation, Glyph of
 * Warding being an Abjuration spell). The glyph has no castable procedure in
 * battle, so the filter reads the school from the admitted spell and the
 * class Spellcasting from the source its save DC also reads. The rune is the
 * casting's one damage roll, and the glyph ends when it triggers, so no use is
 * recorded for a later roll.
 */
export function glyphExplosiveRuneDamageRollAbilityModifierOptions(
  state: BattleState,
  source: GlyphExplosiveRuneDamageRollSource,
): SpellDamageRollAbilityModifierOptions {
  const caster = state.combatants.get(source.sourceCombatantId);
  if (!isCharacterBattleCreatureState(caster)) return null;
  const castingSource = characterCastingSourceForProcedure(
    caster,
    source.sourceProcedureRef,
  );
  // A character casting through spell access alone has no class Spellcasting,
  // so no class feature that adds a modifier.
  if (castingSource?.tag !== "classSpellcasting") return null;
  return spellDamageRollAbilityModifierOptions(
    caster,
    { school: source.school, castingSource },
    [source.damageType],
  );
}

/**
 * The amount the modifiers the rune's damage roll fill names add to it, or
 * why the fill doesn't match the roll: a modifier it doesn't offer, or an
 * Empowered Spell reroll, which no casting of the rune offers.
 */
export function glyphExplosiveRuneDamageRollAbilityModifierAmount(
  state: BattleState,
  source: GlyphExplosiveRuneDamageRollSource,
  damageRoll: Pick<
    BattleRolledDiceFill,
    "spellDamageReroll" | "spellDamageRollAbilityModifiers"
  >,
):
  | { readonly tag: "amount"; readonly amount: number }
  | { readonly tag: "invalid"; readonly message: string } {
  const reroll = spellDamageRerollUnsupportedIssue(damageRoll);
  if (reroll !== null) return { tag: "invalid", message: reroll };
  const additions = selectedSpellDamageRollAbilityModifierAdditions(
    glyphExplosiveRuneDamageRollAbilityModifierOptions(state, source) ?? [],
    damageRoll,
  );
  return additions.tag === "invalid"
    ? additions
    : { tag: "amount", amount: additionAmountForGroup(additions.additions, 0) };
}
