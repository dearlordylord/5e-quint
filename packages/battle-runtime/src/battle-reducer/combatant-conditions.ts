// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura-member-grant
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-condition-immunity
// A combatant's conditions in the battle: what its own facts give it, less
// the conditions the auras it benefits from and the magic items it wears make
// it immune to.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Immunity": "If you have
// Immunity to a damage type or a condition, it doesn't affect you in any
// way."; classes.md, Paladin, "Aura of Courage": "If a Frightened ally enters
// the aura, that condition has no effect on that ally while there."
import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import {
  combatantConditionsUnderImmunities,
  conditionEffectHasCharmedConsequences,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
} from "../battle-state-execution.ts";
import {
  emanationAuraConditionImmunities,
  type EmanationAuraBattle,
} from "./emanation-aura-membership.ts";
import type { BattleObjectCustodyQuery } from "./object-custody-queries.ts";
import { wornItemConditionImmunitiesInEffect } from "./worn-items.ts";

/**
 * The battle facts a combatant's conditions derive from. Custody says whether
 * a worn magic item is still on its wearer.
 */
export type CombatantConditionsBattle = EmanationAuraBattle &
  BattleObjectCustodyQuery;

/**
 * Battle facts with no auras, and nothing on the ground: what a creature's
 * conditions read apart from the battle around it.
 */
export const BATTLE_WITHOUT_AURAS: CombatantConditionsBattle = {
  combatants: new Map(),
  emanationAuraMembers: [],
  objectCustody: new Map(),
};

// The conditions the auras the combatant benefits from and the magic items it
// wears make it immune to.
function auraAndWornItemConditionImmunities(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly Condition[] {
  return [
    ...emanationAuraConditionImmunities(battle, creature.combatantId),
    ...wornItemConditionImmunitiesInEffect(battle, creature),
  ];
}

/**
 * The combatant's conditions: its standalone conditions and those its active
 * effects give, less those an effect, an active aura it benefits from, or a
 * magic item it wears makes it immune to.
 */
export function combatantConditions(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
): ConditionState {
  return combatantConditionsUnderImmunities(
    creature,
    auraAndWornItemConditionImmunities(battle, creature),
  );
}

/**
 * Whether this effect's Charmed also gives the combatant the Incapacitated
 * condition and a Speed of 0: not while an effect or an active aura makes it
 * immune to Charmed.
 */
export function combatantConditionEffectHasCharmedConsequences(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
  effect: BattleActiveEffect,
): boolean {
  return conditionEffectHasCharmedConsequences(
    creature,
    auraAndWornItemConditionImmunities(battle, creature),
    effect,
  );
}
