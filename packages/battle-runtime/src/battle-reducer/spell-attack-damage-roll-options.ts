// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import {
  spellAttackDamagePayloadIsResolved,
  type BattleCreatureState,
  type BattleRolledDiceFill,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution as RuntimeSpellProcedure } from "../character-execution.ts";
import {
  selectedSpellDamageRollAbilityModifierAdditions,
  spellDamageRollAbilityModifierOptions,
  type BattleSpellDamageRollAbilityModifierOption,
} from "./spell-damage-roll-ability-modifier.ts";

/**
 * The ability modifiers the caster's features can add to the one damage roll
 * of a cast spell attack: its initial damage roll, while its damage type is
 * settled. A repeated attack of a spell's lasting effect isn't a cast.
 */
export function spellAttackDamageRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  invocation: RuntimeSpellProcedure,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  return invocation.procedure === "spellAttackDamage" &&
    invocation.access.tag !== "spellEffect" &&
    spellAttackDamagePayloadIsResolved(invocation.damage)
    ? spellDamageRollAbilityModifierOptions(caster, invocation.spellRuleFacts, [
        invocation.damage.damageType,
      ])
    : null;
}

/**
 * The amounts the ability modifiers the caster added give a spell attack's
 * damage roll, or why the roll's Empowered Spell reroll (whose issue the
 * damage-roll owner checks first) or added modifiers don't match what the
 * roll offered. Cast and released spell attacks share it.
 */
export function spellAttackDamageRollOptionsResolution(input: {
  readonly empoweredRerollIssue: string | null;
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: RuntimeSpellProcedure;
  readonly damageRoll: BattleRolledDiceFill;
}): ReturnType<typeof selectedSpellDamageRollAbilityModifierAdditions> {
  if (input.empoweredRerollIssue !== null) {
    return { tag: "invalid", message: input.empoweredRerollIssue };
  }
  const offered: readonly BattleSpellDamageRollAbilityModifierOption[] =
    spellAttackDamageRollAbilityModifierOptions(
      input.caster,
      input.invocation,
    ) ?? [];
  return selectedSpellDamageRollAbilityModifierAdditions(
    offered,
    input.damageRoll,
  );
}
