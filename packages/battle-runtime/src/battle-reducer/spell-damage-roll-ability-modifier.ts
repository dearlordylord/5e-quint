// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import {
  abilityModifier,
  abilityScoreToMod,
  Index,
  type AbilityModifier,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability } from "@dnd/surface/surface/types";
import { Match } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleCreatureState,
  BattleRolledDiceFill,
} from "../battle-state-execution.ts";
import {
  spellDamageRollAbilityModifierBindings,
  type SpellDamageRollAbilityModifier,
} from "../character-execution-queries.ts";
import type { RuntimeSpellProcedureExecution as RuntimeSpellProcedure } from "../character-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import type { SpellRuleExecutionFacts } from "../procedure-execution/spell-rule-facts.ts";
import { spellDamageRerollUnsupportedIssue } from "./spell-reroll-issues.ts";

/**
 * A feature's ability modifier the caster can add to one damage roll of a
 * spell they cast that the feature's filter admits: "you can add your
 * Charisma modifier to one damage roll of that spell" (SRD 5.2.1 classes.md:
 * Elemental Affinity; Empowered Evocation for Intelligence). The spell's
 * damage roll is the hole's rolled dice group at `groupIndex`; any of the
 * spell's own damage rolls qualifies once the filter admits the spell, so Ice
 * Storm offers its Bludgeoning roll as well as its Cold roll.
 */
export type BattleSpellDamageRollAbilityModifierOption = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly groupIndex: Index;
  /**
   * The casting whose damage roll the group is, when it isn't the hole's own
   * spell: another spell's extra damage riding on this spell attack's hit
   * (Hex, Conjure Minor Elementals). The modifier is that casting's use.
   */
  readonly riderSourceProcedureRef?: BattleProcedureExecutionRef;
  readonly label: string;
  readonly ability: Ability;
  readonly abilityModifier: AbilityModifier;
};

/** A modifier the caster adds to the spell's damage roll at `groupIndex`. */
export type BattleSpellDamageRollAbilityModifierFill = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly groupIndex: Index;
  /** The rider casting the offered option names, echoed. */
  readonly riderSourceProcedureRef?: BattleProcedureExecutionRef;
};

/** Whether the modifier goes on another casting's rider roll. */
export function isRiderSpellDamageRollAbilityModifier(modifier: {
  readonly riderSourceProcedureRef?: BattleProcedureExecutionRef;
}): boolean {
  return modifier.riderSourceProcedureRef !== undefined;
}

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

/** The spell facts a modifier's filter reads: its school and casting source. */
export type SpellDamageRollAbilityModifierSpellFacts = Pick<
  SpellRuleExecutionFacts,
  "school" | "castingSource"
>;

/**
 * Whether a feature's filter admits the cast spell: it deals the damage type
 * (Elemental Affinity), or it is of the school and cast through the class's
 * Spellcasting feature (Empowered Evocation's "Wizard spell from the
 * Evocation school"; a spell from another source, such as a feat's, isn't
 * that class's spell).
 */
function spellDamageRollAbilityModifierAdmitsSpell(
  filter: SpellDamageRollAbilityModifier["spellFilter"],
  spell: SpellDamageRollAbilityModifierSpellFacts,
  spellDamageTypes: readonly DamageType[],
): boolean {
  return Match.value(filter).pipe(
    Match.discriminatorsExhaustive("kind")({
      dealsDamageType: ({ damageType }) =>
        spellDamageTypes.includes(damageType),
      classSpellSchool: ({ className, school }) =>
        spell.school === school &&
        spell.castingSource.tag === "classSpellcasting" &&
        spell.castingSource.className === className,
    }),
  );
}

/**
 * The modifiers the caster can add to one damage roll of a spell, offered on
 * the rolls of one damage roll hole in roll order: each feature whose filter
 * admits the spell offers every one of those rolls. A spell whose rolls come
 * in separate holes (Ice Knife's attack and burst) names all its damage types
 * in `spellDamageTypes`.
 */
export function spellDamageRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  spell: SpellDamageRollAbilityModifierSpellFacts,
  rollDamageTypes: readonly DamageType[],
  spellDamageTypes: readonly DamageType[] = rollDamageTypes,
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null {
  // The filter reads the damage type the spell deals after Transmuted Spell
  // (ASSUMPTIONS.md A95).
  if (caster?.origin.kind !== "character") return null;
  const abilityScores = characterAbilityScores(caster.origin);
  const options = spellDamageRollAbilityModifierBindings(
    caster.origin.execution,
  ).flatMap(({ procedureRef, modifier }) =>
    spellDamageRollAbilityModifierAdmitsSpell(
      modifier.spellFilter,
      spell,
      spellDamageTypes,
    )
      ? rollDamageTypes.map((rollDamageType, groupIndex) => ({
          procedureRef,
          groupIndex: Index(groupIndex),
          label: `Add ${modifier.ability.toUpperCase()} modifier to the ${rollDamageType} damage roll`,
          ability: modifier.ability,
          abilityModifier: abilityModifier(
            abilityScoreToMod(abilityScores[modifier.ability]),
          ),
        }))
      : [],
  );
  return isReadonlyArrayNonEmpty(options) ? options : null;
}

/** The modifiers a damage roll offers: none, or at least one. */
export type SpellDamageRollAbilityModifierOptions =
  ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null;

/** A damage roll hole with the modifiers it offers, if any. */
export function withSpellDamageRollAbilityModifierOptions<
  Hole extends {
    readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  },
>(hole: Hole, modifiers: SpellDamageRollAbilityModifierOptions): Hole {
  return modifiers === null
    ? hole
    : { ...hole, spellDamageRollAbilityModifiers: modifiers };
}

/**
 * The options a feature's modifier hasn't already taken: a spell's later
 * damage roll hole (a later attack of a sequence, Ice Knife's burst) doesn't
 * offer a modifier an earlier damage roll of the same cast took.
 */
export function spellDamageRollAbilityModifierOptionsNotTaken(
  options: readonly BattleSpellDamageRollAbilityModifierOption[] | null,
  earlierDamageRolls: readonly (
    | Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">
    | undefined
  )[],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null {
  return spellDamageRollAbilityModifierOptionsWithoutFeatures(
    options,
    earlierDamageRolls.flatMap((damageRoll) =>
      (damageRoll?.spellDamageRollAbilityModifiers ?? [])
        .filter((modifier) => !isRiderSpellDamageRollAbilityModifier(modifier))
        .map((modifier) => modifier.procedureRef),
    ),
  );
}

/**
 * The options whose feature isn't among the taken ones: each feature's
 * modifier goes on one damage roll of a casting.
 */
export function spellDamageRollAbilityModifierOptionsWithoutFeatures(
  options: readonly BattleSpellDamageRollAbilityModifierOption[] | null,
  takenFeatureRefs: readonly BattleSpellDamageRollAbilityModifierOption["procedureRef"][],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null {
  const taken = new Set(takenFeatureRefs);
  const remaining = (options ?? []).filter(
    (option) => !taken.has(option.procedureRef),
  );
  return isReadonlyArrayNonEmpty(remaining) ? remaining : null;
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
  // Each casting takes a feature's modifier once: the hole's own spell, and
  // each rider casting on its own.
  const uses = selected.map(
    (fill) => `${fill.procedureRef}\u0000${fill.riderSourceProcedureRef ?? ""}`,
  );
  if (new Set(uses).size !== uses.length) {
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
        candidate.groupIndex === fill.groupIndex &&
        candidate.riderSourceProcedureRef === fill.riderSourceProcedureRef,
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
export function additionAmountForGroup(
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
 * One damage roll with the chosen modifiers that address its roll group
 * (`groupIndex` in its hole) added to its flat bonus. A Critical Hit doubles
 * only the dice.
 */
export function spellDamageRollWithAbilityModifiers<
  D extends { readonly expr: { readonly flat?: number } },
>(
  damage: D,
  additions: readonly SpellDamageRollAbilityModifierAddition[],
  groupIndex: number,
): D {
  return withFlatBonus(damage, additionAmountForGroup(additions, groupIndex));
}

/**
 * The spell's damage with the caster's chosen ability modifiers added to its
 * damage rolls' flat bonuses: a spell attack's one roll, an attack
 * sequence part's, attack-burst attack's, chained attack's or Spiritual
 * Weapon attack's roll, or an area save's primary or additional damage roll.
 * A Critical Hit doubles only the dice.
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
      damage: spellDamageRollWithAbilityModifiers(
        invocation.damage,
        additions,
        0,
      ),
    } as I;
  }
  if (
    invocation.procedure === "spellAttackSequence" ||
    invocation.procedure === "attackBurstSaveDamage" ||
    invocation.procedure === "chainedSpellAttackDamage" ||
    invocation.procedure === "spatialMeleeSpellAttackProxy"
  ) {
    // As above: the guard establishes the attack sequence, attack-burst,
    // chained attack or Spiritual Weapon member, and the spread changes only
    // its attack's damage roll flat bonus.
    return {
      ...invocation,
      damage: spellDamageRollWithAbilityModifiers(
        invocation.damage,
        additions,
        0,
      ),
    } as I;
  }
  if (invocation.procedure === "saveGatedDamage") {
    // As above: the guard establishes the area save member, and the spread
    // changes only its damage rolls' flat bonuses.
    return {
      ...invocation,
      damage: spellDamageRollWithAbilityModifiers(
        invocation.damage,
        additions,
        0,
      ),
      additionalDamageComponents: invocation.additionalDamageComponents.map(
        (component, index) =>
          spellDamageRollWithAbilityModifiers(component, additions, index + 1),
      ),
    } as I;
  }
  return invocation;
}

/** A damage roll fill without the ability modifiers its owner checks. */
export type SpellDamageRollFillWithoutAbilityModifiers = Omit<
  BattleRolledDiceFill,
  "spellDamageRollAbilityModifiers"
>;

/**
 * The spell's damage with the ability modifiers the caster added to its roll,
 * or why the damage roll fill doesn't match its hole. The damage-roll owner
 * offers the modifiers and validates the rest of the fill: its shared
 * validation checks the rolled dice and rejects the choices it doesn't offer.
 */
export function spellDamageRollAbilityModifierResolution<
  I extends RuntimeSpellProcedure,
>(input: {
  readonly offered: readonly BattleSpellDamageRollAbilityModifierOption[];
  readonly damageRoll: BattleRolledDiceFill;
  readonly invocation: I;
  readonly validateRolledDamage: (
    rolledDamage: SpellDamageRollFillWithoutAbilityModifiers,
  ) => string | null;
  /** Adds the amounts to the roll's damage; by default the spell's rolls. */
  readonly applyAdditions?: (
    invocation: I,
    additions: readonly SpellDamageRollAbilityModifierAddition[],
  ) => I;
}):
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "resolved";
      readonly invocation: I;
      /** Every amount by roll group, a rider's group's included. */
      readonly additions: readonly SpellDamageRollAbilityModifierAddition[];
    } {
  const additions = spellDamageRollAbilityModifierAdditionsResolution(input);
  if (additions.tag === "invalid") return additions;
  return {
    tag: "resolved",
    invocation: (input.applyAdditions ?? spellDamageWithRollAbilityModifiers)(
      input.invocation,
      additions.additions,
    ),
    additions: additions.additions,
  };
}

/**
 * The amounts the modifiers a damage roll fill names add to its rolls, or why
 * the fill doesn't match its hole: a modifier it doesn't offer, or rolled
 * damage the owner's validation rejects.
 */
export function spellDamageRollAbilityModifierAdditionsResolution(input: {
  readonly offered: readonly BattleSpellDamageRollAbilityModifierOption[];
  readonly damageRoll: BattleRolledDiceFill;
  readonly validateRolledDamage: (
    rolledDamage: SpellDamageRollFillWithoutAbilityModifiers,
  ) => string | null;
}):
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "additions";
      readonly additions: readonly SpellDamageRollAbilityModifierAddition[];
    } {
  const additions = selectedSpellDamageRollAbilityModifierAdditions(
    input.offered,
    input.damageRoll,
  );
  if (additions.tag === "invalid") return additions;
  const { spellDamageRollAbilityModifiers: _modifiers, ...rolledDamage } =
    input.damageRoll;
  const validation = input.validateRolledDamage(rolledDamage);
  if (validation !== null) {
    return { tag: "invalid", message: validation };
  }
  return additions;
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
