// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import type {
  BattleCreatureState,
  BattleRolledDiceFill,
} from "../battle-state-execution.ts";
import {
  spellDamageRollAbilityModifierOptions,
  spellDamageRollAbilityModifierResolution,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import type { SpellCurseDamageRider } from "../active-effect/types.ts";
import {
  resolveSpellDamageRollWithCurses,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import {
  spellDamageHole,
  validateSpellDamageFill,
  type RuntimeExecutableDamageSpellProcedure,
} from "./spells-damage-fills.ts";

/** An area or single-target save spell's damage, cast or cast as a Reaction. */
export type SaveGatedDamageRollInvocation = Extract<
  RuntimeExecutableDamageSpellProcedure,
  { readonly procedure: "saveGatedDamage" }
>;

/**
 * The ability modifiers the caster's features can add to one of a save
 * spell's damage rolls: Fireball's one roll, either of Ice Storm's, or a
 * Reaction spell's (Hellish Rebuke) roll.
 */
export function saveGatedDamageRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  invocation: SaveGatedDamageRollInvocation,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  return spellDamageRollAbilityModifierOptions(
    caster,
    invocation.spellRuleFacts,
    [
      invocation.damage.damageType,
      ...invocation.additionalDamageComponents.map(
        (component) => component.damageType,
      ),
    ],
  );
}

/**
 * The save spell's damage roll hole, with the modifiers it offers and the
 * caster's curses on the creatures it damages.
 */
export function saveGatedDamageRollHole(
  caster: BattleCreatureState | undefined,
  invocation: SaveGatedDamageRollInvocation,
  curseRiders: readonly SpellCurseDamageRider[],
): ReturnType<typeof spellDamageHole> {
  const hole = spellDamageHole(invocation);
  const modifiers = saveGatedDamageRollAbilityModifierOptions(
    caster,
    invocation,
  );
  return withSpellCurseDamageRiders(
    withSpellDamageRollAbilityModifierOptions(hole, modifiers),
    curseRiders,
  );
}

/**
 * The save spell's damage with the ability modifiers the caster added to its
 * damage rolls, or why the damage roll fill doesn't match its hole. The one
 * roll applies to every creature and object the spell damages; a curse's dice
 * apply to its creature alone.
 */
export function saveGatedDamageRollResolution<
  I extends SaveGatedDamageRollInvocation,
>(
  caster: BattleCreatureState | undefined,
  invocation: I,
  damageRoll: BattleRolledDiceFill,
  curseRiders: readonly SpellCurseDamageRider[],
) {
  return resolveSpellDamageRollWithCurses(damageRoll, curseRiders, (ownRoll) =>
    spellDamageRollAbilityModifierResolution({
      offered:
        saveGatedDamageRollAbilityModifierOptions(caster, invocation) ?? [],
      damageRoll: ownRoll,
      invocation,
      validateRolledDamage: (rolledDamage) =>
        validateSpellDamageFill(rolledDamage, invocation, false),
    }),
  );
}
