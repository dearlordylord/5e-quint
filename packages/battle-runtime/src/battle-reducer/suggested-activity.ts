// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SUGGESTED_ACTIVITY
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-suggested-activity
// The end of a charm whose target did what was suggested to it. The words of the
// suggestion and how the creature pursues it stay with the table, so the table
// reports the completion: "if the suggested activity can be completed in a shorter
// time, the spell ends for the target upon completing it" (SRD 5.2.1 "Suggestion").
import { isConditionEndedByCastersSide } from "../active-effect/condition-ledger.ts";
import type { ConditionActiveEffect } from "../active-effect/types.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleActiveEffect,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { removeConditionEffectFromTarget } from "./spell-condition-effects-helpers.ts";

/** The table's report, for each creature that still pursues a suggestion. */
export function completeSuggestedActivityActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants].flatMap(([targetId, combatant]) =>
    combatant.activeEffects.filter(endsWithSuggestedActivity).map((effect) => ({
      subject: {
        tag: "runtimeCommand" as const,
        actorId,
        command: "completeSuggestedActivity" as const,
        effectRef: effect.effectRef,
        targetId,
      },
      initialHoles: [],
    })),
  );
}

export function resolveCompleteSuggestedActivity(
  input: BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "completeSuggestedActivity";
      }
    >;
  },
): BattleResolutionResult {
  const { state, subject, fills } = input;
  if (fills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "A completed suggested activity accepts no fills.",
    );
  }
  const isPursuing = state.combatants
    .get(subject.targetId)
    ?.activeEffects.some(
      (effect) =>
        effect.effectRef === subject.effectRef &&
        endsWithSuggestedActivity(effect),
    );
  return isPursuing === true
    ? resolvedResult(
        removeConditionEffectFromTarget(
          state,
          subject.targetId,
          subject.effectRef,
        ),
      )
    : invalidResult(
        state,
        "staleSubject",
        "The creature no longer pursues that suggestion.",
      );
}

function endsWithSuggestedActivity(
  effect: BattleActiveEffect,
): effect is ConditionActiveEffect {
  return (
    isConditionEndedByCastersSide(effect) &&
    effect.end.escape.alsoEndsWhen === "suggestedActivityCompleted"
  );
}
