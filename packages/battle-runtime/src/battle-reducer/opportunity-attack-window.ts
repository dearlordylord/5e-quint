import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  BattleInterruptCheckpointInput,
  BattleResolutionResult,
  BattleResolvedMovement,
  BattleState,
} from "../battle-state-execution.ts";
import { maybeOpenInterruptWindow } from "./interrupt-execution.ts";
import { opportunityAttackThreatsForMovement } from "./movement-speed.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { invalidResult } from "./result-helpers.ts";

/**
 * Opens the Reaction window for the Opportunity Attacks a movement provokes, or
 * refuses the movement when the table hasn't said enough to tell whether a
 * reactor sees the mover. `null` when no creature can make one.
 */
export function openOpportunityAttackWindow(input: {
  /** The state a refused movement leaves in place. */
  readonly state: BattleState;
  /** The state the window opens on, with what granted the movement spent. */
  readonly windowState: BattleState;
  readonly movement: BattleResolvedMovement;
  readonly continuation: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "opportunityAttack" }
  >["continuation"];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
}): BattleResolutionResult | null {
  if (input.handledInterruptTrigger === "opportunityAttack") return null;
  const provoked = opportunityAttackThreatsForMovement(
    input.windowState,
    input.movement,
    input.battleObserverSenses,
  );
  if (provoked.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", provoked.message);
  }
  if (provoked.threats.length === 0) return null;
  return maybeOpenInterruptWindow(
    input.windowState,
    {
      trigger: "opportunityAttack",
      moverId: input.movement.moverId,
      threats: provoked.threats,
      continuation: input.continuation,
    },
    input.handledInterruptTrigger,
  );
}
