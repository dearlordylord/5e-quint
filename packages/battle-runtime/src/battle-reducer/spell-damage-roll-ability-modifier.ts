import {
  abilityModifier,
  abilityScoreToMod,
  Index,
  type AbilityModifier,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability } from "@dnd/surface/surface/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import {
  spellAttackDamagePayloadIsResolved,
  type BattleCreatureState,
  type BattleRolledDiceFill,
} from "../battle-state-execution.ts";
import { spellDamageRollAbilityModifierBindings } from "../character-execution-queries.ts";
import type { RuntimeSpellProcedureExecution as RuntimeSpellProcedure } from "../character-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { spellDamageRerollUnsupportedIssue } from "./spell-reroll-issues.ts";

/**
 * A feature's ability modifier the caster can add to one damage roll of a
 * spell they cast that deals the feature's damage type: "you can add your
 * Charisma modifier to one damage roll of that spell" (SRD 5.2.1 classes.md:
 * Elemental Affinity). The spell's damage roll is the hole's rolled dice group
 * at `groupIndex`; any of the spell's own damage rolls qualifies once the
 * spell deals the type, so Ice Storm offers its Bludgeoning roll as well as
 * its Cold roll.
 */
export type BattleSpellDamageRollAbilityModifierOption = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly groupIndex: Index;
  readonly label: string;
  readonly ability: Ability;
  /** The feature's damage type, which the spell deals. */
  readonly damageType: DamageType;
  readonly abilityModifier: AbilityModifier;
};

/** A modifier the caster adds to the spell's damage roll at `groupIndex`. */
export type BattleSpellDamageRollAbilityModifierFill = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly groupIndex: Index;
};

/** An amount the caster's modifiers add to one of the spell's damage rolls. */
export type SpellDamageRollAbilityModifierAddition = {
  readonly groupIndex: Index;
  readonly amount: number;
};

export const SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE =
  "Spell damage roll ability modifiers are not available for this damage-roll owner.";

/** Rejects added ability modifiers on a damage roll that doesn't offer them. */
export function spellDamageRollAbilityModifierUnsupportedIssue(
  damageRoll: Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">,
): string | null {
  return damageRoll.spellDamageRollAbilityModifiers === undefined
    ? null
    : SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE;
}

/**
 * The modifiers the caster can add to one damage roll of a spell whose own
 * damage rolls are of the given types, in roll order: each feature whose
 * damage type the spell deals offers every one of the spell's damage rolls.
 */
export function spellDamageRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  spellDamageRollTypes: readonly DamageType[],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null {
  if (caster?.origin.kind !== "character") return null;
  const abilityScores = caster.origin.d20Statistics.abilityScores;
  const options = spellDamageRollAbilityModifierBindings(
    caster.origin.execution,
  ).flatMap(({ procedureRef, modifier }) =>
    spellDamageRollTypes.includes(modifier.damageType)
      ? spellDamageRollTypes.map((rollDamageType, groupIndex) => ({
          procedureRef,
          groupIndex: Index(groupIndex),
          label: `Add ${modifier.ability.toUpperCase()} modifier to the ${rollDamageType} damage roll`,
          ability: modifier.ability,
          damageType: modifier.damageType,
          abilityModifier: abilityModifier(
            abilityScoreToMod(abilityScores[modifier.ability]),
          ),
        }))
      : [],
  );
  return isReadonlyArrayNonEmpty(options) ? options : null;
}

/**
 * The amounts the caster's chosen modifiers add to the spell's damage rolls,
 * or why the choice doesn't match the modifiers the roll offered. Each
 * feature's modifier is added to one damage roll at most once.
 */
export function selectedSpellDamageRollAbilityModifierAdditions(
  offered: readonly BattleSpellDamageRollAbilityModifierOption[],
  damageRoll: Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">,
):
  | {
      readonly tag: "additions";
      readonly additions: readonly SpellDamageRollAbilityModifierAddition[];
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    } {
  const selected = damageRoll.spellDamageRollAbilityModifiers ?? [];
  const procedureRefs = selected.map((fill) => fill.procedureRef);
  if (new Set(procedureRefs).size !== procedureRefs.length) {
    return {
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    };
  }
  const additions: SpellDamageRollAbilityModifierAddition[] = [];
  for (const fill of selected) {
    const option = offered.find(
      (candidate) =>
        candidate.procedureRef === fill.procedureRef &&
        candidate.groupIndex === fill.groupIndex,
    );
    if (option === undefined) {
      return {
        tag: "invalid",
        message: "The spell damage roll doesn't offer that ability modifier.",
      };
    }
    additions.push({
      groupIndex: option.groupIndex,
      amount: option.abilityModifier,
    });
  }
  return { tag: "additions", additions };
}

/** The flat bonus the additions give the spell's damage roll at `groupIndex`. */
function additionAmountForGroup(
  additions: readonly SpellDamageRollAbilityModifierAddition[],
  groupIndex: number,
): number {
  return additions
    .filter((addition) => addition.groupIndex === groupIndex)
    .reduce((total, addition) => total + addition.amount, 0);
}

/** A damage roll's expression with a flat bonus added. */
function withFlatBonus<D extends { readonly expr: { readonly flat?: number } }>(
  damage: D,
  bonus: number,
): D {
  return bonus === 0
    ? damage
    : {
        ...damage,
        expr: { ...damage.expr, flat: (damage.expr.flat ?? 0) + bonus },
      };
}

/**
 * The spell's damage with the caster's chosen ability modifiers added to its
 * damage rolls' flat bonuses: a spell attack's one roll, an attack sequence
 * part's roll, or an area save's primary or additional damage roll. A
 * Critical Hit doubles only the dice.
 */
export function spellDamageWithRollAbilityModifiers<
  I extends RuntimeSpellProcedure,
>(
  invocation: I,
  additions: readonly SpellDamageRollAbilityModifierAddition[],
): I {
  if (additions.length === 0) return invocation;
  if (invocation.procedure === "spellAttackDamage") {
    // The procedure guard establishes the spell attack damage member, and the
    // spread changes only its damage expression's flat bonus; object spread
    // loses that generic correlation, so the assertion restates it.
    return {
      ...invocation,
      damage: withFlatBonus(
        invocation.damage,
        additionAmountForGroup(additions, 0),
      ),
    } as I;
  }
  if (invocation.procedure === "spellAttackSequence") {
    // As above: the guard establishes the attack sequence member, and the
    // spread changes only the part's damage roll flat bonus.
    return {
      ...invocation,
      damage: withFlatBonus(
        invocation.damage,
        additionAmountForGroup(additions, 0),
      ),
    } as I;
  }
  if (invocation.procedure === "saveGatedDamage") {
    // As above: the guard establishes the area save member, and the spread
    // changes only its damage rolls' flat bonuses.
    return {
      ...invocation,
      damage: withFlatBonus(
        invocation.damage,
        additionAmountForGroup(additions, 0),
      ),
      additionalDamageComponents: invocation.additionalDamageComponents.map(
        (component, index) =>
          withFlatBonus(
            component,
            additionAmountForGroup(additions, index + 1),
          ),
      ),
    } as I;
  }
  return invocation;
}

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
    ? spellDamageRollAbilityModifierOptions(caster, [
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

/**
 * Rejects the spell damage roll options, an Empowered Spell reroll or added
 * ability modifiers, on a damage roll that offers neither.
 */
export function spellDamageRollOptionsUnsupportedIssue(
  damageRoll: Pick<
    BattleRolledDiceFill,
    "spellDamageReroll" | "spellDamageRollAbilityModifiers"
  >,
): string | null {
  return (
    spellDamageRerollUnsupportedIssue(damageRoll) ??
    spellDamageRollAbilityModifierUnsupportedIssue(damageRoll)
  );
}
