import type { BattleHole } from "@dnd/battle-runtime";

export function attackDiceInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind !== "attackRoll" || hole.rollMode === undefined) return [];
  return [
    `The current attack roll mode is ${hole.rollMode}. Normal uses one natural d20; advantage/disadvantage uses two ordered natural d20 faces with that rollMode. Include the total after the attack bonus. Optional feature activations can change the mode; choose them before rolling.`,
  ];
}

export function damageDiceInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind !== "rolledDice" || !("damageDice" in hole)) return [];
  return [
    "Use exactly damageDice.groups in order as the groups for roll_dice, then return each group's natural faces in value[].results. These counts already include critical-hit doubling and the damage riders this hit gets (required ones and optional ones taken at the hit), and already leave out the Sneak Attack dice a chosen Cunning Strike effect removes: do not double them again, remove dice yourself, or add modifiers to faces.",
    "If a fill is rejected, repair it using the existing sampled faces; inspect the current request before drawing any missing dice. A rejected fill is not permission to reroll the pending damage.",
  ];
}

export function candidateDiceInstructions(hole: BattleHole): readonly string[] {
  if (
    hole.kind !== "rolledDice" ||
    !("weaponDamageDiceRollChoiceProcedureRefs" in hole) ||
    hole.weaponDamageDiceRollChoiceProcedureRefs === undefined
  )
    return [];
  return [
    "The weapon damage dice-roll choice was taken at the hit, so supply its two candidate rolls and selected candidate together. The extra candidate rolls apply to the base weapon component; return the selected candidate as that component's value group and retain both candidates' actual faces.",
  ];
}

export function heroicInspirationDamageInstructions(
  hole: BattleHole,
): readonly string[] {
  return [
    ...(hole.kind === "heroicInspirationDamageDieDecision"
      ? [
          "Choose keep to use the accepted damage roll. To reroll one die, copy that die’s groupIndex and dieIndex from the offered dice. Wait for the replacement roll request before rolling.",
        ]
      : []),
    ...(hole.kind === "heroicInspirationDamageDieReplacement"
      ? [
          `Roll one d${hole.dieSize} and submit its natural face as the value. Use that face even if it is lower or unchanged.`,
        ]
      : []),
  ];
}
