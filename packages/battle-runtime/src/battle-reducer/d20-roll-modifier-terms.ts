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
// checks") and "Enthrall" ("a −10 penalty to Wisdom (Perception) checks").
import { Match } from "effect";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { Skill } from "@dnd/surface/surface/types";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleD20RollModifierTerm,
} from "../battle-state-execution.ts";
import type { BattleD20RollModifierKind } from "./domain-constants.ts";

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

function reachesRoll(
  effect: BattleActiveEffect,
  roll: D20RollModifierRoll,
): effect is D20RollModifierEffect {
  return (
    effect.kind === "d20RollModifier" &&
    effect.on.includes(roll.kind) &&
    skillFilterMatches(effect, roll)
  );
}

/**
 * Every roll modifier effect on the roller that reaches this roll, each as its
 * own term. Two castings of the same spell on one creature stay two terms:
 * RAW gives the benefit once ("Combining Spell Effects"), but an active effect
 * carries no same-spell fact yet.
 */
export function d20RollModifierTerms(
  roller: BattleCreatureState,
  roll: D20RollModifierRoll,
): readonly BattleD20RollModifierTerm[] {
  return roller.activeEffects.flatMap((effect) =>
    reachesRoll(effect, roll)
      ? [
          {
            sourceCombatantId: effect.sourceCombatantId,
            sourceProcedureRef: effect.sourceProcedureRef,
            delta: effect.delta,
          },
        ]
      : [],
  );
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
