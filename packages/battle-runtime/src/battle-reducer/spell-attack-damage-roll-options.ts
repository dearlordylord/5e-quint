// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import {
  spellAttackDamagePayloadIsResolved,
  type BattleCreatureState,
  type BattleRolledDiceFill,
  type BattleState,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution as RuntimeSpellProcedure } from "../character-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  laterSpellDamageRollAbilityModifierOptions,
  spatialMeleeSpellAttackProxyDamageRollSource,
} from "./spell-damage-roll-ability-modifier-uses.ts";
import {
  selectedSpellDamageRollAbilityModifierAdditions,
  spellDamageRollAbilityModifierOptions,
  spellDamageWithRollAbilityModifiers,
  type BattleSpellDamageRollAbilityModifierOption,
  type SpellDamageRollAbilityModifierAddition,
  type SpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import { spellDamageRerollUnsupportedIssue } from "./spell-reroll-issues.ts";
import { withSpellAttackRiderDamageRollAbilityModifierOptions } from "./spell-attack-rider-damage-roll-ability-modifier.ts";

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
 * The ability modifiers a spell attack's damage roll offers on the caster's
 * own turn: a cast spell attack's
 * ({@link spellAttackDamageRollAbilityModifierOptions}), Spiritual Weapon's
 * attack as it is cast, and the force's later attacks, each of which offers
 * the modifiers its casting hasn't used on an earlier roll (ASSUMPTIONS.md
 * A95).
 */
export function castOrRepeatedSpellAttackDamageRollAbilityModifierOptions(
  state: BattleState,
  casterId: CombatantId,
  invocation: RuntimeSpellProcedure,
): SpellDamageRollAbilityModifierOptions {
  const caster = state.combatants.get(casterId);
  if (invocation.procedure !== "spatialMeleeSpellAttackProxy") {
    return spellAttackDamageRollAbilityModifierOptions(caster, invocation);
  }
  return invocation.operation === "createAndAttack"
    ? spellDamageRollAbilityModifierOptions(caster, invocation.spellRuleFacts, [
        invocation.damage.damageType,
      ])
    : laterSpellDamageRollAbilityModifierOptions(
        state,
        spatialMeleeSpellAttackProxyDamageRollSource(invocation.activeEffect),
        invocation.damage.damageType,
      );
}

/**
 * The amounts the ability modifiers the caster added give a spell attack's
 * damage roll, or why the roll's Empowered Spell reroll (whose issue the
 * damage-roll owner checks first) or added modifiers don't match what the
 * roll offered. Cast and released spell attacks share it.
 */
export function spellAttackDamageRollOptionsResolution(input: {
  readonly empoweredRerollIssue: string | null;
  readonly offered: SpellDamageRollAbilityModifierOptions;
  readonly damageRoll: BattleRolledDiceFill;
  /** The modifiers the hit's rider rolls offer, as the hole offered them. */
  readonly riderOptions?: readonly BattleSpellDamageRollAbilityModifierOption[];
}): ReturnType<typeof selectedSpellDamageRollAbilityModifierAdditions> {
  if (input.empoweredRerollIssue !== null) {
    return { tag: "invalid", message: input.empoweredRerollIssue };
  }
  return selectedSpellDamageRollAbilityModifierAdditions(
    withSpellAttackRiderDamageRollAbilityModifierOptions(
      input.offered,
      input.riderOptions ?? [],
    ) ?? [],
    input.damageRoll,
  );
}

/**
 * The spell's damage with the ability modifiers the caster added to a spell
 * attack's damage roll that offers no Empowered Spell reroll (an attack
 * against an object, or a readied spell's release), or why the roll's options
 * don't match its hole. Both owners share it, so a rule change reaches both.
 */
export function spellAttackDamageWithRollOptionsWithoutReroll<
  I extends RuntimeSpellProcedure,
>(
  caster: BattleCreatureState | undefined,
  invocation: I,
  damageRoll: BattleRolledDiceFill,
  riderOptions?: readonly BattleSpellDamageRollAbilityModifierOption[],
):
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "resolved";
      readonly invocation: I;
      /** Every amount by roll group, a rider's group's included. */
      readonly additions: readonly SpellDamageRollAbilityModifierAddition[];
    } {
  const additions = spellAttackDamageRollOptionsResolution({
    empoweredRerollIssue: spellDamageRerollUnsupportedIssue(damageRoll),
    offered: spellAttackDamageRollAbilityModifierOptions(caster, invocation),
    damageRoll,
    ...(riderOptions === undefined ? {} : { riderOptions }),
  });
  return additions.tag === "invalid"
    ? additions
    : {
        tag: "resolved",
        invocation: spellDamageWithRollAbilityModifiers(
          invocation,
          additions.additions,
        ),
        additions: additions.additions,
      };
}
