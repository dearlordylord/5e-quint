import type { BattleHole } from "@dnd/battle-runtime";

type D20RollModifierDelta = NonNullable<
  Extract<BattleHole, { readonly kind: "attackRoll" }>["d20RollModifiers"]
>[number]["delta"];

function d20RollModifierDeltaText(delta: D20RollModifierDelta): string {
  return "amount" in delta
    ? `${delta.sign}${delta.amount}`
    : `${delta.sign}${delta.dice}d${delta.dieSize}`;
}

/**
 * The table's instructions for the roll modifier terms that reach a hole:
 * Bless, Bane, Guidance and the like, which the table rolls and adds.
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
  const termsText = rollTerms
    .map((term) => d20RollModifierDeltaText(term.delta))
    .join(", ");
  return [
    ...(rollTerms.length === 0
      ? []
      : [
          hole.kind === "deathSavingThrow"
            ? `Roll modifier effects reach this Death Saving Throw: ${termsText}. Keep value as the d20's face. For each term with dice, give one d20RollModifierDice entry with the term's sourceCombatantId and sourceProcedureRef and one face per die; the engine adds the terms and judges the save.`
            : `Roll modifier effects reach this roll: ${termsText}. Roll each term's dice and add or subtract it, with any fixed amount, in the total you supply.`,
        ]),
    ...(saveTerms.length === 0
      ? []
      : [
          "Each rollModifier entry in targetBonuses is a roll modifier effect on that target: roll its dice and add or subtract it, with any fixed amount, before deciding succeeded.",
        ]),
  ];
}
