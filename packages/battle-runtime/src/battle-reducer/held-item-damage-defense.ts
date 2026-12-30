// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_ITEM_RESISTANCE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-damage-resistance
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { DamageType } from "@dnd/shared/types";
import { chargedItemHolderResistances } from "@dnd/surface/surface/schema";

import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { effectiveHeldOwnedItem } from "./character-effective-loadout.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";

/**
 * Whether the magic item in the creature's hand gives it Resistance to the
 * damage. It does so without any charges left too, until the item is destroyed
 * or leaves the hand, or its holder's Attunement ends. RAW:
 * rules-glossary.md, "Unconscious": "you drop whatever you're holding"; and
 * spells.md, "Antimagic Field": "Magical properties of magic items don't work
 * inside the aura".
 */
export function heldItemResistsDamageType(
  state: BattleState,
  creature: BattleCreatureState,
  damageType: DamageType,
): boolean {
  if (creature.origin.kind !== "character") return false;
  const { heldItemChargePool: pool } = creature.origin;
  return (
    pool !== undefined &&
    !("unattuned" in pool) &&
    chargedItemHolderResistances(pool.mechanics).includes(damageType) &&
    effectiveHeldOwnedItem(state, creature) !== undefined &&
    !hasCondition(combatantConditions(state, creature), "unconscious") &&
    !combatantInsideActiveMagicSuppressionEmanation(state, creature.combatantId)
  );
}
