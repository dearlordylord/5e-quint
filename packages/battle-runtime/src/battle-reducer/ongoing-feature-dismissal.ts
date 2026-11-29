// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-fly-speed-grant
import type { CombatantId } from "../identity.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
  OngoingFeatureSourceKey,
} from "../battle-state-execution.ts";
import {
  activeOngoingFeatureOccurrencesForCombatant,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-queries.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type EndOngoingFeatureSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "endOngoingFeature" }
>;

/** The actor's active ongoing features it can end without an action. */
function dismissibleOngoingFeatures(
  state: BattleState,
  actor: BattleCreatureState,
): readonly OngoingFeatureSourceKey[] {
  return [
    ...activeOngoingFeatureOccurrencesForCombatant(state, actor).keys(),
  ].filter((sourceKey) => {
    const lifecycle = ongoingFeatureProfileForSourceKey(
      actor,
      sourceKey,
    )?.lifecycle;
    return lifecycle?.kind === "fixedDuration" && lifecycle.endsAtWill;
  });
}

/** Ending each ongoing feature the actor can dismiss (Draconic Flight). */
export function endOngoingFeatureActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) return [];
  return dismissibleOngoingFeatures(state, actor).map((procedureRef) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "endOngoingFeature" as const,
      procedureRef,
    },
    initialHoles: [],
  }));
}

/** Ends an ongoing feature its bearer dismisses, with no action. */
export function resolveEndOngoingFeatureCommand(
  input: BattleResolutionInputForSubject<EndOngoingFeatureSubject>,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Ending an ongoing feature does not accept fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const actor = input.state.combatants.get(input.subject.actorId);
  if (
    actor === undefined ||
    !dismissibleOngoingFeatures(input.state, actor).includes(
      input.subject.procedureRef,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The ongoing feature can no longer be ended.",
    );
  }
  const activeOngoingFeatureOccurrences = new Map(
    actor.activeOngoingFeatureOccurrences,
  );
  activeOngoingFeatureOccurrences.delete(input.subject.procedureRef);
  return resolvedResult({
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.subject.actorId, {
      ...actor,
      activeOngoingFeatureOccurrences,
    }),
  });
}
