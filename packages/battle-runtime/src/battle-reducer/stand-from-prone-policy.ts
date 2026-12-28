import { isConditionActiveEffect } from "../active-effect/condition-ledger.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";

import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  effectiveWalkSpeed,
  halfSpeedRoundedDown,
  movementLeftToStandUp,
} from "./movement-speed.ts";

export function standFromProneCostFeet(
  state: BattleState,
  actorId: CombatantId,
): number | null {
  const actor = state.combatants.get(actorId);
  if (
    actor === undefined ||
    !hasCondition(combatantConditions(state, actor), "prone")
  ) {
    return null;
  }
  if (
    actor.activeEffects.some(
      (effect) =>
        isConditionActiveEffect(effect) &&
        effect.turnRestriction?.kind === "cannotEndProneOnItself",
    )
  ) {
    return null;
  }
  const cost = Number(halfSpeedRoundedDown(effectiveWalkSpeed(state, actor)));
  const remaining = movementLeftToStandUp(state, actor);
  return cost <= 0 || Number(remaining) < cost ? null : cost;
}
