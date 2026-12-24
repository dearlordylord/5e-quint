// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.AUTOMATIC_MAGIC_DEFENSE
//
// Whether a spell's attack roll hits a creature. A weapon attack that a spell
// makes or empowers (True Strike) rolls as an attack with the weapon instead
// (ASSUMPTIONS.md A153).
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Rakshasa", "Greater Magic
// Resistance": "The rakshasa automatically succeeds on saving throws against
// spells and other magical effects, and the attack rolls of spells
// automatically miss it."
import { attackRollHits } from "@dnd/shared-algebras/attack-roll-algebra";
import type { AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleCreatureState } from "../battle-state-execution.ts";

/**
 * Whether a spell's attack roll hits the target. A miss that is automatic is a
 * miss on a natural 20 too.
 */
export function spellAttackRollHits(
  { origin }: BattleCreatureState,
  roll: AttackRollResult,
  targetArmorClass: number,
): boolean {
  const spellAttacksMiss =
    origin.kind === "statBlock" && origin.mechanics.automaticMagicDefense;
  return !spellAttacksMiss && attackRollHits(roll, targetArmorClass);
}
