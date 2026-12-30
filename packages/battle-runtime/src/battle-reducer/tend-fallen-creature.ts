// Resolves first aid for a dying or a knocked-out creature. The policy module
// quotes the rules.
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";
import type {
  BattleFill,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { abilityCheckFill } from "./attack-resolution.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import {
  availableTending,
  begunTendingResult,
  TENDING_DC,
  tendingSkillCheck,
  tendingTargetHole,
  type Tending,
  type TendingResult,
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
  const { targetId } = input.subject;
  return targetId === undefined
    ? resolveReadiedTending(input)
    : resolveTending(input, targetId, input.fills);
}

/** First aid that was readied asks whom it is for once it is released. */
function resolveReadiedTending(
  input: TendFallenCreatureResolutionInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const hole = tendingTargetHole(state, subject.actorId);
  const [choice, ...checkFills] = fills;
  if (choice === undefined) {
    return hole.choices.length === 0
      ? nobodyNeedsTending(state)
      : needsHolesResult(state, subject, [hole]);
  }
  return choice.kind === "targetChoice" && choice.holeId === hole.holeId
    ? resolveTending(input, choice.value, checkFills)
    : invalidResult(
        state,
        "invalidFill",
        "Readied Help first takes the creature to help.",
      );
}

function resolveTending(
  input: TendFallenCreatureResolutionInput,
  targetId: CombatantId,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  const { state, subject } = input;
  const { actorId } = subject;
  const tending = availableTending(state, actorId, targetId);
  const purpose =
    begunTendingResult(state, subject, targetId) ?? tending?.result;
  if (purpose === undefined) return nobodyNeedsTending(state);
  const { hole, stateAfterCheck } = tendingSkillCheck(
    state,
    actorId,
    targetId,
    purpose,
  );
  const check = abilityCheckFill(input, fills, hole.holeId, "First aid");
  if (check.tag === "invalid") {
    return invalidResult(state, "invalidFill", check.message);
  }
  if (check.value === undefined) {
    return needsHolesResult(state, subject, [hole]);
  }
  return tended(
    state,
    stateAfterCheck,
    check.value.value.total >= TENDING_DC
      ? tendingForPurpose(tending, purpose)
      : null,
  );
}

/**
 * A Reaction can have changed the creature since the check began. A check made to
 * wake it doesn't stabilize it (A221).
 */
const tendingForPurpose = (
  tending: Tending | null,
  purpose: TendingResult,
): Tending | null => (tending?.result === purpose ? tending : null);

/** The action is spent, and what the check did for the creature is done. */
function tended(
  state: BattleState,
  stateAfterCheck: BattleState,
  done: Tending | null,
): BattleResolutionResult {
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
    done === null ? afterCheck : battleWithCreature(afterCheck, done.creature),
  );
}

const nobodyNeedsTending = (state: BattleState): BattleResolutionResult =>
  invalidResult(
    state,
    "staleSubject",
    "First aid needs a dying or a knocked-out creature.",
  );
