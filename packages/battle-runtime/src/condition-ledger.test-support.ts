import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import {
  combatantConditions,
  type ConditionLedgerCreature,
} from "./active-effect/condition-ledger.ts";

/** A creature's conditions, or `undefined` when the battle has no such creature. */
export function optionalCombatantConditions(
  creature: ConditionLedgerCreature | undefined,
): ConditionState | undefined {
  return creature === undefined ? undefined : combatantConditions(creature);
}

/** A creature with its conditions alongside, for matching a creature's whole state in a test. */
export function withDerivedConditions<Creature extends ConditionLedgerCreature>(
  creature: Creature | undefined,
): (Creature & { readonly conditions: ConditionState }) | undefined {
  return creature === undefined
    ? undefined
    : { ...creature, conditions: combatantConditions(creature) };
}
