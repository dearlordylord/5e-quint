import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import { type ConditionLedgerCreature } from "./active-effect/condition-ledger.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import type { BattleCreatureState } from "./battle-state-execution.ts";

export { BATTLE_WITHOUT_AURAS } from "./battle-reducer/combatant-conditions.ts";

type TestConditionCreature = ConditionLedgerCreature &
  Pick<BattleCreatureState, "combatantId">;

/** A creature's conditions, or `undefined` when the battle has no such creature. */
export function optionalCombatantConditions(
  creature: TestConditionCreature | undefined,
): ConditionState | undefined {
  return creature === undefined
    ? undefined
    : combatantConditions(BATTLE_WITHOUT_AURAS, creature);
}

/** A creature with its conditions alongside, for matching a creature's whole state in a test. */
export function withDerivedConditions<Creature extends TestConditionCreature>(
  creature: Creature | undefined,
): (Creature & { readonly conditions: ConditionState }) | undefined {
  return creature === undefined
    ? undefined
    : {
        ...creature,
        conditions: combatantConditions(BATTLE_WITHOUT_AURAS, creature),
      };
}
