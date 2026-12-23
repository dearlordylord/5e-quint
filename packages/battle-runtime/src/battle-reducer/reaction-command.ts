// The table owns whether a Reaction follows a command, and whether the link
// reaches across the current plane. Battle owns the active source and costs.
import type {
  BattleReactionCommand,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantCanTakeReactions } from "./creature-state-execution.ts";
import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";

export function reactionCommandsForResponder(
  state: BattleState,
  responderId: CombatantId,
): readonly BattleReactionCommand[] {
  return (state.combatants.get(responderId)?.activeEffects ?? []).flatMap(
    (effect) =>
      isConditionActiveEffectEndingBy(effect, "damageSave") &&
      effect.end.commandReactionCost === "controllerReaction" &&
      effect.conditions.includes("charmed") &&
      effect.sourceCombatantId !== responderId
        ? [
            {
              controllerId: effect.sourceCombatantId,
              sourceProcedureRef: effect.sourceProcedureRef,
            },
          ]
        : [],
  );
}

export function reactionCommandIssue(
  state: BattleState,
  responderId: CombatantId,
  command: BattleReactionCommand | undefined,
): string | null {
  if (command === undefined) return null;
  if (
    !reactionCommandsForResponder(state, responderId).some(
      (available) =>
        available.controllerId === command.controllerId &&
        available.sourceProcedureRef === command.sourceProcedureRef,
    )
  )
    return "The commanded Reaction must name an active controller and source on its responder.";
  const controller = state.combatants.get(command.controllerId);
  return controller === undefined ||
    !combatantCanTakeReactions(state, controller)
    ? "The controller cannot currently take the Reaction needed to command this Reaction."
    : null;
}
