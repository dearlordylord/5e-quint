import { Match, Result } from "effect";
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
import {
  spendSpellAccessResource,
  spendStatBlockSpellInvocationResource,
  type SpellCastResourceSpendResult,
} from "./spells-resolve-resources.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type { LeveledSpellInvocationResource } from "../procedure-execution/spell-invocation-vocabulary.ts";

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

/** Pays for a Reaction spell whose effect is already in `effectedState`. */
export function completeReactionSpellCast(input: {
  readonly effectedState: BattleState;
  readonly errorState: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: RuntimeSpellProcedureExecution & {
    readonly resource: LeveledSpellInvocationResource;
  };
}): BattleResolutionResult {
  return Match.value(input.invocation.resource).pipe(
    Match.whenOr(
      { tag: "spellAccessFreeCast" },
      { tag: "heldItemCharges" },
      (resource) => {
        const resourced = spendSpellAccessResource(
          input.effectedState,
          input.casterId,
          resource,
          input.invocation,
          input.errorState,
        );
        return resourced.tag === "invalid"
          ? resourced
          : {
              tag: "resolved" as const,
              state: resourced.state,
              snapshot: snapshotBattle(resourced.state),
            };
      },
    ),
    Match.when({ tag: "spellSlot" }, (slot) =>
      completeReactionSpellSlotCast({
        effectedState: input.effectedState,
        errorState: input.errorState,
        casterId: input.casterId,
        slot,
      }),
    ),
    Match.when({ tag: "statBlockAtWill" }, (resource) =>
      spendStatBlockSpellInvocationResource(
        input.effectedState,
        input.casterId,
        resource,
        input.errorState,
      ),
    ),
    Match.when({ tag: "statBlockLimited" }, (resource) =>
      spendStatBlockSpellInvocationResource(
        input.effectedState,
        input.casterId,
        resource,
        input.errorState,
      ),
    ),
    Match.exhaustive,
  );
}
