import { type BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { CombatantId } from "../identity.ts";
import type {
  BattleInterruptFrame,
  BattleInterruptDecisionHole,
  BattleInterruptCheckpoint,
  BattleInterruptDecisionFrontier,
  BattleSnapshot,
  BattleState,
  BattleTurnSnapshot,
} from "../battle-state-execution.ts";
export declare function battleSnapshotProjection(state: BattleState): {
  readonly snapshot: BattleSnapshot;
};
export declare function snapshotBattle(state: BattleState): BattleSnapshot;
export declare function battleTurnSnapshot(
  state: BattleState,
): BattleTurnSnapshot;
export declare function interruptDecisionFrontier(
  state: BattleState,
): BattleInterruptDecisionFrontier | null;
export declare function isTableFallResolutionFrame(
  frame: BattleInterruptFrame | null,
): frame is Extract<
  BattleInterruptFrame,
  {
    readonly kind:
      | "grantedFlightEndFallCleanup"
      | "fallDamageLandingMitigation";
  }
>;
export declare function currentInterruptFrame(
  state: BattleState,
): BattleInterruptFrame | null;
export declare function currentInterruptCheckpoint(
  state: BattleState,
): BattleInterruptCheckpoint | null;
export declare function interruptDecisionHole(
  frame: BattleInterruptCheckpoint,
): BattleInterruptDecisionHole;
export declare function interruptTriggerLabel(
  trigger: BattleInterruptTrigger,
): string;
export declare function unofferedEligibleResponders(
  frame: BattleInterruptCheckpoint,
): readonly CombatantId[];
