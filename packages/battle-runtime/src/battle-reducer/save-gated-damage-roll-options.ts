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

/** The save spell's damage roll hole, with the modifiers it offers. */
export function saveGatedDamageRollHole(
  caster: BattleCreatureState | undefined,
  invocation: SaveGatedDamageRollInvocation,
): ReturnType<typeof spellDamageHole> {
  const hole = spellDamageHole(invocation);
  const modifiers = saveGatedDamageRollAbilityModifierOptions(
    caster,
    invocation,
  );
  return withSpellDamageRollAbilityModifierOptions(hole, modifiers);
}

/**
 * The save spell's damage with the ability modifiers the caster added to its
 * damage rolls, or why the damage roll fill doesn't match its hole. The one
 * roll applies to every creature and object the spell damages.
 */
export function saveGatedDamageRollResolution<
  I extends SaveGatedDamageRollInvocation,
>(
  caster: BattleCreatureState | undefined,
  invocation: I,
  damageRoll: BattleRolledDiceFill,
):
  | { readonly tag: "invalid"; readonly message: string }
  | { readonly tag: "resolved"; readonly invocation: I } {
  return spellDamageRollAbilityModifierResolution({
    offered:
      saveGatedDamageRollAbilityModifierOptions(caster, invocation) ?? [],
    damageRoll,
    invocation,
    validateRolledDamage: (rolledDamage) =>
      validateSpellDamageFill(rolledDamage, invocation, false),
  });
}
