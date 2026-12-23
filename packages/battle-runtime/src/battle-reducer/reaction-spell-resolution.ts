import { Result } from "effect";
import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { SpellSlotSelection } from "@dnd/shared-algebras/spell-slot-expenditure-algebra";
import { snapshotBattle } from "./interrupt-execution.ts";
import { invalidResult } from "./result-helpers.ts";
import { expendSpellSlot } from "./spell-effects.ts";
import { markSpellSlotExpendedThisTurn } from "./spell-turn-resources.ts";

export function completeReactionSpellSlotCast(input: {
  readonly effectedState: BattleState;
  readonly errorState: BattleState;
  readonly casterId: CombatantId;
  readonly slot: SpellSlotSelection;
}): BattleResolutionResult {
  const slotted = expendSpellSlot(
    input.effectedState,
    input.casterId,
    input.slot,
  );
  const nextTurnResources = markSpellSlotExpendedThisTurn(
    slotted.currentTurnResources,
    input.casterId,
  );
  if (Result.isFailure(nextTurnResources)) {
    return invalidResult(
      input.errorState,
      "staleSubject",
      "This turn has already expended a Spell Slot.",
    );
  }
  const nextState = {
    ...slotted,
    currentTurnResources: nextTurnResources.success,
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}
