import type { BattleProcedureExecutionRef } from "../identity.ts";
import { type DifficultyClass } from "@dnd/shared/types";
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
export declare function spellSaveDcForCaster(
  state: BattleState,
  casterId: CombatantId,
  sourceProcedureRef?: BattleProcedureExecutionRef,
): DifficultyClass | null;
