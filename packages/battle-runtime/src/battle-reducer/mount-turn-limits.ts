// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.MOUNTED_COMBAT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
//
// What the effects on a directed mount leave of its turn, which it takes on
// its rider's (ASSUMPTIONS.md A213). The battle's turn resources are the
// rider's, so the mount's are worked out from what it has done, under the same
// limits as any creature's: Slow, Stinking Cloud and Abjure Foes.
import {
  canSpendAction,
  canSpendBonusAction,
  canSpendMovement,
} from "@dnd/shared-algebras/action-economy-algebra";
import type {
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import { INITIAL_TURN_RESOURCES } from "./battle-runtime-protocol.ts";
import type { BattleDirectedRide } from "./mounted-combat.ts";
import { saveGatedTurnConstraintActionOrBonusActionTurnResources } from "./save-gated-turn-constraint-turn-resources.ts";
import { restrictedTurnResources } from "./turn-action-bar.ts";

const PART_IS_LEFT = {
  move: canSpendMovement,
  // Each of the three that a mount can take is an ordinary action.
  action: (resources) => canSpendAction(resources, "dash"),
  bonusAction: canSpendBonusAction,
} as const satisfies Record<
  string,
  (resources: BattleTurnResources) => boolean
>;

export type MountTurnPart = keyof typeof PART_IS_LEFT;

/** Whether the mount can still do this with its turn. */
export function mountTurnHasLeft(
  state: BattleState,
  { mount, turn }: BattleDirectedRide,
  part: MountTurnPart,
): boolean {
  const resources: BattleTurnResources = {
    ...INITIAL_TURN_RESOURCES,
    actionResources: turn.actionTaken
      ? []
      : INITIAL_TURN_RESOURCES.actionResources,
    actionTakenThisTurn: turn.actionTaken,
    currentHasBonusAction: !turn.bonusActionTaken,
  };
  return PART_IS_LEFT[part](
    restrictedTurnResources(
      state,
      saveGatedTurnConstraintActionOrBonusActionTurnResources(
        state,
        resources,
        mount,
      ),
      mount,
    ),
  );
}
