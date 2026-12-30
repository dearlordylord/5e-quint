// Resolves first aid for a dying or a knocked-out creature. The policy module
// quotes the rules.
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";
import type {
  BattleResolutionInputForSubject,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { abilityCheckFill } from "./attack-resolution.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import {
  availableTending,
  TENDING_DC,
  tendingSkillCheck,
} from "./tend-fallen-creature-policy.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type TendFallenCreatureResolutionInput = BattleResolutionInputForSubject<
  Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "tendFallenCreature" }
  >
>;

export function resolveTendFallenCreature(
  input: TendFallenCreatureResolutionInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { actorId, targetId } = subject;
  const tending = availableTending(state, actorId, targetId);
  if (tending === null) {
    return invalidResult(
      state,
      "staleSubject",
      "First aid needs a dying or a knocked-out creature.",
    );
  }
  const { hole, stateAfterCheck } = tendingSkillCheck(state, actorId, targetId);
  const check = abilityCheckFill(input, fills, hole.holeId, "First aid");
  if (check.tag === "invalid") {
    return invalidResult(state, "invalidFill", check.message);
  }
  if (check.value === undefined) {
    return needsHolesResult(state, subject, [hole]);
  }
  const { value, spatialFacts = [] } = check.value;
  if (
    !spatialFacts.some(
      (fact) =>
        fact.kind === "fallenCreatureHelperWithin5Feet" &&
        fact.actorId === actorId &&
        fact.targetId === targetId,
    )
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A creature that gives first aid must be within 5 feet of the other by table-supplied fact.",
    );
  }
  const spent = spendAction(state.currentTurnResources, "help");
  /* v8 ignore start -- @preserve -- Defensive internal guard: dispatcher standard-action resource admission rejects an exhausted Action before routing Help here. */
  if (Result.isFailure(spent)) {
    return invalidResult(state, "staleSubject", "Help is no longer available.");
  }
  /* v8 ignore stop -- @preserve */
  const afterCheck = {
    ...stateAfterCheck,
    currentTurnResources: spent.success,
  };
  return resolvedResult(
    value.total >= TENDING_DC
      ? battleWithCreature(afterCheck, tending.creature)
      : afterCheck,
  );
}
