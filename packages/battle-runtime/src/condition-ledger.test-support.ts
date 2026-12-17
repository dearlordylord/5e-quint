import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
export { BATTLE_WITHOUT_AURAS } from "./battle-reducer/combatant-conditions.ts";
import { type ConditionLedgerCreature } from "./active-effect/condition-ledger.ts";
import { combatantConditionsApartFromAuras } from "./active-effect/condition-ledger.ts";

/** A creature's conditions, or `undefined` when the battle has no such creature. */
export function optionalCombatantConditions(
  creature: ConditionLedgerCreature | undefined,
): ConditionState | undefined {
  return creature === undefined
    ? undefined
    : combatantConditionsApartFromAuras(creature);
}

/** A creature with its conditions alongside, for matching a creature's whole state in a test. */
export function withDerivedConditions<Creature extends ConditionLedgerCreature>(
  creature: Creature | undefined,
): (Creature & { readonly conditions: ConditionState }) | undefined {
  return creature === undefined
    ? undefined
    : { ...creature, conditions: combatantConditionsApartFromAuras(creature) };
}
