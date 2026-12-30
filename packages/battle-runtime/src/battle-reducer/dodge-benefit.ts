import { combatantConditions } from "./combatant-conditions.ts";
import { incapacitatedOrDead } from "../zero-hp-lifecycle.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { effectiveWalkSpeed } from "./movement-speed-facts.ts";

export function hasDodgeBenefit(
  state: BattleState,
  target: BattleCreatureState,
): boolean {
  return (
    target.dodging &&
    !incapacitatedOrDead(target, combatantConditions(state, target)) &&
    Number(effectiveWalkSpeed(state, target)) > 0
  );
}
