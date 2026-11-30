// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.ROLL_MODIFIER_TERMS
//
// The roll modifier effects that reach one D20 Test, as the hole shows them.
// Each attack roll, saving throw and ability check hole asks this module, so
// the table, which rolls the dice and supplies the total or the outcome,
// can't miss a term.
// RAW: .references/srd-5.2.1/spells.md, "Bless" ("Whenever a target makes an
// attack roll or a saving throw before the spell ends, the target adds 1d4 to
// the attack roll or save"), "Bane" ("must subtract 1d4 from the attack roll
// or save"), "Guidance" ("adds 1d4 to any ability check using the chosen
// skill"), "Pass without Trace" ("a +10 bonus to Dexterity (Stealth)
// checks") and "Enthrall" ("a −10 penalty to Wisdom (Perception) checks");
// "Combining Spell Effects" for castings of one spell; rules-glossary.md,
// "Exhaustion [Condition]" for the roller's Exhaustion.
import { Match } from "effect";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { Skill } from "@dnd/surface/surface/types";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleD20RollModifierDiceRoll,
  BattleD20RollModifierEffectTerm,
  BattleD20RollModifierTerm,
} from "../battle-state-execution.ts";
import type { BattleD20RollModifierKind } from "./domain-constants.ts";
import { sameSpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import { exhaustionD20TestPenalty } from "./exhaustion.ts";

/** The D20 Test a roll modifier effect may reach. */
export type D20RollModifierRoll =
  | { readonly kind: Exclude<BattleD20RollModifierKind, "ability_check"> }
  | {
      readonly kind: "ability_check";
      /** The check's skill, when it uses one. */
      readonly skill?: Skill;
    };

type D20RollModifierEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "d20RollModifier" }
>;

// A modifier with a skill reaches only checks with that skill. A skill choice
// is made when the spell is cast, so an effect in the battle never holds one.
function skillFilterMatches(
  effect: D20RollModifierEffect,
  roll: D20RollModifierRoll,
): boolean {
  return Match.value(effect.skillFilter).pipe(
    Match.when({ kind: "none" }, () => true),
    Match.when(
      { kind: "fixed" },
      ({ skill }) => roll.kind === "ability_check" && roll.skill === skill,
    ),
    Match.when({ kind: "choice" }, () => false),
    Match.exhaustive,
  );
}

function isD20RollModifierEffect(
  effect: BattleActiveEffect,
): effect is D20RollModifierEffect {
  return effect.kind === "d20RollModifier";
}

function reachesRoll(
  effect: D20RollModifierEffect,
  roll: D20RollModifierRoll,
): boolean {
  return effect.on.includes(roll.kind) && skillFilterMatches(effect, roll);
}

// How potent a term is, as twice the magnitude of its average: a flat amount,
// or the average of its dice. Doubling keeps a die's half in whole numbers.
function doubledPotency(effect: D20RollModifierEffect): number {
  return "amount" in effect.delta
    ? 2 * effect.delta.amount
    : effect.delta.dice * (effect.delta.dieSize + 1);
}

// Whether an effect applies over another casting of the same spell: it is more
// potent, or as potent and more recent. A creature's effects are in the order
// they began, so a later index is more recent.
function outranksSameSpellCasting(
  effect: { readonly effect: D20RollModifierEffect; readonly index: number },
  other: { readonly effect: D20RollModifierEffect; readonly index: number },
): boolean {
  const potency = doubledPotency(effect.effect);
  const otherPotency = doubledPotency(other.effect);
  return (
    potency > otherPotency ||
    (potency === otherPotency && effect.index > other.index)
  );
}

// RAW: "the effects of the same spell cast multiple times don't combine.
// Instead, the most potent effect ... applies ... The most recent effect
// applies if the castings are equally potent and their durations overlap".
// Effects of different spells all apply. Castings combine before any roll is
// matched, so a casting that applies stops an equally potent earlier one
// whatever rolls each reaches (ASSUMPTIONS A79). The castings stay stored, so
// the one that applies changes when another ends.
function combinedSpellEffects(
  effects: readonly D20RollModifierEffect[],
): readonly D20RollModifierEffect[] {
  return effects.filter((effect, index) =>
    effects.every(
      (other, otherIndex) =>
        otherIndex === index ||
        !sameSpellCombiningKey(
          effect.spellCombiningKey,
          other.spellCombiningKey,
        ) ||
        outranksSameSpellCasting(
          { effect, index },
          { effect: other, index: otherIndex },
        ),
    ),
  );
}

// RAW: .references/srd-5.2.1/rules-glossary.md, "Exhaustion [Condition]":
// "When you make a D20 Test, the roll is reduced by 2 times your Exhaustion
// level."
function exhaustionTerms(
  roller: BattleCreatureState,
): readonly BattleD20RollModifierTerm[] {
  const amount = exhaustionD20TestPenalty(roller.exhaustionLevel);
  return amount === undefined
    ? []
    : [
        {
          source: "exhaustion",
          delta: { kind: "fixedNumber", sign: "-", amount },
        },
      ];
}

/**
 * The terms the roller's roll modifier effects give this roll: each effect
 * that applies and reaches it as its own term. Of the castings of one spell,
 * only the most potent applies, or the most recent when equally potent
 * ("Combining Spell Effects").
 */
export function d20RollModifierEffectTerms(
  roller: BattleCreatureState,
  roll: D20RollModifierRoll,
): readonly BattleD20RollModifierEffectTerm[] {
  return combinedSpellEffects(
    roller.activeEffects.filter(isD20RollModifierEffect),
  )
    .filter((effect) => reachesRoll(effect, roll))
    .map((effect) => ({
      source: "rollModifierEffect",
      sourceCombatantId: effect.sourceCombatantId,
      sourceProcedureRef: effect.sourceProcedureRef,
      delta: effect.delta,
    }));
}

/**
 * The terms that reach this roll of the roller's: its effects' terms, then
 * its Exhaustion, which reaches every D20 Test.
 */
export function d20RollModifierTerms(
  roller: BattleCreatureState,
  roll: D20RollModifierRoll,
): readonly BattleD20RollModifierTerm[] {
  return [
    ...d20RollModifierEffectTerms(roller, roll),
    ...exhaustionTerms(roller),
  ];
}

/**
 * The `d20RollModifiers` a hole for the roller's roll carries: present only
 * when a term reaches the roll. An absent roller has none.
 */
export function d20RollModifierHoleField(
  roller: BattleCreatureState | undefined,
  roll: D20RollModifierRoll,
): {
  readonly d20RollModifiers?: ReadonlyNonEmptyArray<BattleD20RollModifierTerm>;
} {
  const [first, ...rest] =
    roller === undefined ? [] : d20RollModifierTerms(roller, roll);
  return first === undefined ? {} : { d20RollModifiers: [first, ...rest] };
}

/**
 * The fixed number a term always adds or subtracts, if it has one: a flat
 * amount, or dice of size 1. A term with real dice has no fixed number.
 */
export function d20RollModifierTermFixedNumber(
  term: BattleD20RollModifierTerm,
): number | undefined {
  const magnitude =
    "amount" in term.delta
      ? term.delta.amount
      : term.delta.dieSize === 1
        ? term.delta.dice
        : undefined;
  if (magnitude === undefined) return undefined;
  return term.delta.sign === "-" ? -magnitude : magnitude;
}

/** The signed number a set of terms adds, or why the dice given don't fit. */
export type D20RollModifierTermsTotal =
  | { readonly tag: "total"; readonly total: number }
  | { readonly tag: "invalid"; readonly issue: string };

function sameTermSource(
  term: BattleD20RollModifierTerm,
  roll: BattleD20RollModifierDiceRoll,
): boolean {
  return (
    term.source === "rollModifierEffect" &&
    term.sourceCombatantId === roll.sourceCombatantId &&
    term.sourceProcedureRef === roll.sourceProcedureRef
  );
}

function diceTermTotal(
  term: BattleD20RollModifierEffectTerm & {
    readonly delta: { readonly dice: number; readonly dieSize: number };
  },
  rolls: readonly BattleD20RollModifierDiceRoll[],
): number | undefined {
  const matching = rolls.filter((roll) => sameTermSource(term, roll));
  const [roll] = matching;
  if (
    roll === undefined ||
    matching.length !== 1 ||
    roll.results.length !== term.delta.dice ||
    roll.results.some((result) => result > term.delta.dieSize)
  ) {
    return undefined;
  }
  const sum = roll.results.reduce((total, result) => total + result, 0);
  return term.delta.sign === "-" ? -sum : sum;
}

/**
 * What a roll's terms add when the engine judges the roll: each fixed number,
 * and the dice the roller rolled for each other term, given once per term
 * with as many faces as the term has dice and none above its die size.
 */
export function d20RollModifierTermsTotal(
  terms: readonly BattleD20RollModifierTerm[],
  rolls: readonly BattleD20RollModifierDiceRoll[],
): D20RollModifierTermsTotal {
  const diceTerms = terms.filter(
    (term) => d20RollModifierTermFixedNumber(term) === undefined,
  );
  const everyRollHasATerm = rolls.every((roll) =>
    diceTerms.some((term) => sameTermSource(term, roll)),
  );
  const totals = terms.map(
    (term) =>
      d20RollModifierTermFixedNumber(term) ??
      (term.source === "rollModifierEffect" && "dieSize" in term.delta
        ? diceTermTotal({ ...term, delta: term.delta }, rolls)
        : undefined),
  );
  return everyRollHasATerm && totals.every((total) => total !== undefined)
    ? {
        tag: "total",
        total: totals.reduce<number>((sum, total) => sum + (total ?? 0), 0),
      }
    : {
        tag: "invalid",
        issue:
          "Give one dice roll for each roll modifier term with dice, with one face per die from 1 to its size.",
      };
}
