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
import type { SpellCastResourceSpendResult } from "./spells-resolve-resources.ts";

type ReactionSpellSlotCast = {
  readonly effectedState: BattleState;
  readonly errorState: BattleState;
  readonly casterId: CombatantId;
  readonly slot: SpellSlotSelection;
};

export function expendReactionSpellSlot(
  input: ReactionSpellSlotCast,
): SpellCastResourceSpendResult {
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
  return {
    tag: "resolved",
    state: { ...slotted, currentTurnResources: nextTurnResources.success },
  };
}

/** For a Reaction spell that ends with its spend. */
export function completeReactionSpellSlotCast(
  input: ReactionSpellSlotCast,
): BattleResolutionResult {
  const spent = expendReactionSpellSlot(input);
  return spent.tag === "invalid"
    ? spent
    : { ...spent, snapshot: snapshotBattle(spent.state) };
}
