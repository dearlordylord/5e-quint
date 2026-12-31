import type { BattleHole } from "@dnd/battle-runtime";
import { Match } from "effect";

type D20RollModifierTerm = NonNullable<
  Extract<BattleHole, { readonly kind: "attackRoll" }>["d20RollModifiers"]
>[number];

function d20RollModifierDeltaText(delta: D20RollModifierTerm["delta"]): string {
  return "amount" in delta
    ? `${delta.sign}${delta.amount}`
    : `${delta.sign}${delta.dice}d${delta.dieSize}`;
}

function d20RollModifierTermText(term: D20RollModifierTerm): string {
  return Match.value(term).pipe(
    Match.discriminatorsExhaustive("source")({
      rollModifierEffect: ({ delta }) => d20RollModifierDeltaText(delta),
      exhaustion: ({ delta }) =>
        `${d20RollModifierDeltaText(delta)} (Exhaustion)`,
      emanationAura: ({ delta }) => `${d20RollModifierDeltaText(delta)} (aura)`,
      wornItem: ({ delta }) =>
        `${d20RollModifierDeltaText(delta)} (worn magic item)`,
    }),
  );
}

/**
 * The table's instructions for the roll modifier terms that reach a hole:
 * Bless, Bane, Guidance and the like, which the table rolls and adds, the
 * roller's Exhaustion, and the bonus of an aura or a worn magic item.
 */
export function d20RollModifierInstructions(
  hole: BattleHole,
): readonly string[] {
  const rollTerms =
    "d20RollModifiers" in hole && hole.d20RollModifiers !== undefined
      ? hole.d20RollModifiers
      : [];
  const saveTerms =
    "targetBonuses" in hole
      ? hole.targetBonuses.flatMap((bonus) =>
          bonus.kind === "rollModifier" ? [bonus] : [],
        )
      : [];
  const termsText = rollTerms.map(d20RollModifierTermText).join(", ");
  return [
    ...(rollTerms.length === 0
      ? []
      : [
          hole.kind === "deathSavingThrow"
            ? `Roll modifier terms reach this Death Saving Throw: ${termsText}. Keep value as the d20's face. For each term with dice larger than d1, give one d20RollModifierDice entry with one face per die and what names the term: its sourceCombatantId and sourceProcedureRef, or its effectRef; the engine adds the terms and judges the save.`
            : `Roll modifier terms reach this roll: ${termsText}. Roll each term's dice and apply each signed modifier once when determining the result.`,
        ]),
    ...(saveTerms.length === 0
      ? []
      : [
          "Each rollModifier entry in targetBonuses is a roll modifier term on that target, from an effect, its Exhaustion, an aura or a worn magic item: roll its dice and add or subtract it, with any fixed amount, before deciding succeeded.",
        ]),
  ];
}
