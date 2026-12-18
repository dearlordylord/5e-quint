import type { Ability, Condition } from "@dnd/shared/types";
import type {
  AdmittedBattleResolutionInput,
  BattleActDiscoveryCandidate,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleReducerRouteEvent,
  BattleReducerRouteEvents,
} from "./reducer-route-protocol.ts";
export declare function passiveProjectionRouteForDiscoveredAct(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
): BattleReducerRouteEvents | undefined;
export declare function passiveProjectionRouteForResolution(
  input: AdmittedBattleResolutionInput,
  result: BattleResolutionResult,
): BattleReducerRouteEvents | undefined;
export declare function passiveDamageAdjustmentRouteForSpellDiscovery(
  state: BattleState,
): readonly BattleReducerRouteEvent[];
export declare function passiveDamageAdjustmentRouteForSpellDamageResolution(
  input: AdmittedBattleResolutionInput,
  result: BattleResolutionResult,
): readonly BattleReducerRouteEvent[];
export declare function passiveSavingThrowRollModeRouteEvents(input: {
  readonly state: BattleState;
  readonly ability: Ability;
  readonly condition?: Condition;
}): BattleReducerRouteEvents | undefined;
