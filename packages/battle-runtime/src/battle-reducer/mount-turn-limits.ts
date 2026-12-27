// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.MOUNTED_COMBAT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
//
// What the effects on a directed mount leave of its turn, which it takes on
// its rider's (ASSUMPTIONS.md A213). The turn's resources are the rider's, so
// these limits read the mount's own turn.
import type { BattleState } from "../battle-state-execution.ts";
import type { BattleDirectedRide } from "./mounted-combat.ts";
import { combatantHasSaveGatedTurnConstraintBundle } from "./save-gated-turn-constraint-turn-resources.ts";
import { turnRestrictionInEffect } from "./turn-action-bar.ts";

export type MountTurnPart = "move" | "action" | "bonusAction";

/**
 * Whether the mount can still do this with its turn: at most one action and one
 * Bonus Action, neither while Stinking Cloud's condition holds it, one of the
 * two under Slow, and one of all three under Abjure Foes.
 */
export function mountTurnHasLeft(
  state: BattleState,
  { mount, turn }: BattleDirectedRide,
  part: MountTurnPart,
): boolean {
  const done = {
    move: Number(mount.movementSpentFeet) > 0,
    action: turn.actionTaken,
    bonusAction: turn.bonusActionTaken,
  } as const satisfies Record<MountTurnPart, boolean>;
  const anotherDone = (parts: readonly MountTurnPart[]): boolean =>
    parts.some((other) => other !== part && done[other]);
  if (
    turnRestrictionInEffect(state, mount, "moveActionOrBonusAction") &&
    anotherDone(["move", "action", "bonusAction"])
  )
    return false;
  return (
    part === "move" ||
    (!done[part] &&
      !turnRestrictionInEffect(state, mount, "noActionOrBonusAction") &&
      !(
        combatantHasSaveGatedTurnConstraintBundle(state, mount) &&
        anotherDone(["action", "bonusAction"])
      ))
  );
}
