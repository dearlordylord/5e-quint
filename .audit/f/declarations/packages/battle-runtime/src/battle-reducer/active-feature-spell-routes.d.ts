import type {
  AdmittedBattleResolutionInput,
  BattleActDiscoveryCandidate,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type {
  BattleReducerRouteEvent,
  BattleReducerRouteEvents,
} from "./reducer-route-protocol.ts";
export declare function activeFeatureSpellSaveDcRouteEvents(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
}): BattleReducerRouteEvents | undefined;
export declare function activeFeatureSpellAttackRollModeDiscoveryRouteEvents(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
): readonly BattleReducerRouteEvent[];
export declare function activeFeatureSpellAttackRollModeResolutionRouteEvents(
  input: AdmittedBattleResolutionInput,
  result: BattleResolutionResult,
): readonly BattleReducerRouteEvent[];
