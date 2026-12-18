import {
  Index,
  type AbilityModifier,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability } from "@dnd/surface/surface/types";
import type {
  BattleCreatureState,
  BattleRolledDiceFill,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution as RuntimeSpellProcedure } from "../character-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import type { SpellRuleExecutionFacts } from "../procedure-execution/spell-rule-facts.ts";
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
  readonly label: string;
  readonly ability: Ability;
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
export declare const SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE =
  "Spell damage roll ability modifiers are not available for this damage-roll owner.";
/** Rejects added ability modifiers on a damage roll that doesn't offer them. */
export declare function spellDamageRollAbilityModifierUnsupportedIssue(
  damageRoll: Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">,
): string | null;
/** The spell facts a modifier's filter reads: its school and casting source. */
export type SpellDamageRollAbilityModifierSpellFacts = Pick<
  SpellRuleExecutionFacts,
  "school" | "castingSource"
>;
/**
 * The modifiers the caster can add to one damage roll of a spell, offered on
 * the rolls of one damage roll hole in roll order: each feature whose filter
 * admits the spell offers every one of those rolls. A spell whose rolls come
 * in separate holes (Ice Knife's attack and burst) names all its damage types
 * in `spellDamageTypes`.
 */
export declare function spellDamageRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  spell: SpellDamageRollAbilityModifierSpellFacts,
  rollDamageTypes: readonly DamageType[],
  spellDamageTypes?: readonly DamageType[],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null;
/** The modifiers a damage roll offers: none, or at least one. */
export type SpellDamageRollAbilityModifierOptions =
  ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null;
/** A damage roll hole with the modifiers it offers, if any. */
export declare function withSpellDamageRollAbilityModifierOptions<
  Hole extends {
    readonly spellDamageRollAbilityModifiers?: ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption>;
  },
>(hole: Hole, modifiers: SpellDamageRollAbilityModifierOptions): Hole;
/**
 * The options a feature's modifier hasn't already taken: a spell's later
 * damage roll hole (a later attack of a sequence, Ice Knife's burst) doesn't
 * offer a modifier an earlier damage roll of the same cast took.
 */
export declare function spellDamageRollAbilityModifierOptionsNotTaken(
  options: readonly BattleSpellDamageRollAbilityModifierOption[] | null,
  earlierDamageRolls: readonly (
    | Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">
    | undefined
  )[],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null;
/**
 * The options whose feature isn't among the taken ones: each feature's
 * modifier goes on one damage roll of a casting.
 */
export declare function spellDamageRollAbilityModifierOptionsWithoutFeatures(
  options: readonly BattleSpellDamageRollAbilityModifierOption[] | null,
  takenFeatureRefs: readonly BattleSpellDamageRollAbilityModifierOption["procedureRef"][],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null;
/**
 * The amounts the caster's chosen modifiers add to the spell's damage rolls,
 * or why the choice doesn't match the modifiers the roll offered. Each
 * feature's modifier is added to one damage roll at most once.
 */
export declare function selectedSpellDamageRollAbilityModifierAdditions(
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
    };
/** The flat bonus the additions give the spell's damage roll at `groupIndex`. */
export declare function additionAmountForGroup(
  additions: readonly SpellDamageRollAbilityModifierAddition[],
  groupIndex: number,
): number;
/**
 * One damage roll with the chosen modifiers that address its roll group
 * (`groupIndex` in its hole) added to its flat bonus. A Critical Hit doubles
 * only the dice.
 */
export declare function spellDamageRollWithAbilityModifiers<
  D extends {
    readonly expr: {
      readonly flat?: number;
    };
  },
>(
  damage: D,
  additions: readonly SpellDamageRollAbilityModifierAddition[],
  groupIndex: number,
): D;
/**
 * The spell's damage with the caster's chosen ability modifiers added to its
 * damage rolls' flat bonuses: a spell attack's one roll, an attack
 * sequence part's, attack-burst attack's or chained attack's roll, or an area
 * save's primary or additional damage roll. A Critical Hit doubles only the
 * dice.
 */
export declare function spellDamageWithRollAbilityModifiers<
  I extends RuntimeSpellProcedure,
>(
  invocation: I,
  additions: readonly SpellDamageRollAbilityModifierAddition[],
): I;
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
export declare function spellDamageRollAbilityModifierResolution<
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
  | {
      readonly tag: "invalid";
      readonly message: string;
    }
  | {
      readonly tag: "resolved";
      readonly invocation: I;
    };
/**
 * The amounts the modifiers a damage roll fill names add to its rolls, or why
 * the fill doesn't match its hole: a modifier it doesn't offer, or rolled
 * damage the owner's validation rejects.
 */
export declare function spellDamageRollAbilityModifierAdditionsResolution(input: {
  readonly offered: readonly BattleSpellDamageRollAbilityModifierOption[];
  readonly damageRoll: BattleRolledDiceFill;
  readonly validateRolledDamage: (
    rolledDamage: SpellDamageRollFillWithoutAbilityModifiers,
  ) => string | null;
}):
  | {
      readonly tag: "invalid";
      readonly message: string;
    }
  | {
      readonly tag: "additions";
      readonly additions: readonly SpellDamageRollAbilityModifierAddition[];
    };
/**
 * Rejects the spell damage roll options, an Empowered Spell reroll or added
 * ability modifiers, on a damage roll that offers neither.
 */
export declare function spellDamageRollOptionsUnsupportedIssue(
  damageRoll: Pick<
    BattleRolledDiceFill,
    "spellDamageReroll" | "spellDamageRollAbilityModifiers"
  >,
): string | null;
