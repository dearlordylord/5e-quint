// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.UNHINDERED_MOVEMENT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-unhindered-movement
//
// SRD 5.2.1, spells.md, "Freedom of Movement": "the target can spend 5 feet of
// movement to automatically escape from nonmagical restraints, such as
// manacles or a creature imposing the Grappled condition on it." A grapple is
// the only such restraint a battle holds.
import { canSpendMovement } from "@dnd/shared-algebras/action-economy-algebra";
import type { MovementFeet } from "@dnd/shared/types";

import { unhinderedMovementEffect } from "../active-effect/unhindered-movement.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "./creature-state-leaves.ts";
import { battleMovementBudgetForActor } from "./movement-speed.ts";

/** The battle once a grappled creature escaped, and what that cost it. */
export type GrappleMovementEscape = {
  readonly state: BattleState;
  readonly costFeet: MovementFeet;
};

/**
 * The escape the actor can buy with movement now. Grappled holds its Speed at
 * 0, so the cost comes from the movement it has left without the grapple
 * (ASSUMPTIONS A113).
 */
export function grappleMovementEscape(
  state: BattleState,
  actorId: CombatantId,
): GrappleMovementEscape | null {
  const actor = state.combatants.get(actorId);
  const costFeet =
    actor === undefined || zeroHpLifecycleIsTerminal(actor)
      ? undefined
      : unhinderedMovementEffect(actor)?.restraintEscapeCostFeet;
  const grapples = state.grapples.filter(
    ({ targetId }) => targetId !== actorId,
  );
  if (
    costFeet === undefined ||
    grapples.length === state.grapples.length ||
    !canSpendMovement(state.currentTurnResources)
  ) {
    return null;
  }
  const escaped = { ...state, grapples };
  return battleMovementBudgetForActor(escaped, actorId).speedKinds.some(
    ({ remainingFeet }) => Number(remainingFeet) >= Number(costFeet),
  )
    ? { state: escaped, costFeet }
    : null;
}
