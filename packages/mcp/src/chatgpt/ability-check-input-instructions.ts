import type { BattleHole } from "@dnd/battle-runtime";

/**
 * What a check's roller needs to know to make it with another ability (SRD
 * 5.2.1 classes.md: Primal Knowledge).
 */
export function abilityCheckAbilityInstructions(
  hole: BattleHole,
): readonly string[] {
  if (
    !("abilitySubstitutions" in hole) ||
    hole.abilitySubstitutions === undefined
  )
    return [];
  return hole.abilitySubstitutions.map(
    ({ ability, rollMode }) =>
      `The roller can make this check with ${ability} instead of its own ability. Then add the ${ability} modifier, keep the same skill's Proficiency Bonus or Expertise, and use the ${rollMode ?? "normal"} roll mode, not the hole's rollMode. A modifier that names the check's own ability, such as +10 to Dexterity (Stealth) checks, doesn't apply to it. Ask whoever plays the roller which ability it uses, and answer the check as usual.`,
  );
}
