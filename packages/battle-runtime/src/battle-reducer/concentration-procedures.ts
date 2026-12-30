// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-CONCENTRATION-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_CONCENTRATION
import * as Option from "effect/Option";
import * as Result from "effect/Result";
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN

import type { CombatantId } from "../identity.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
  BattleConcentration,
} from "../battle-state-execution.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import { longCastingCompletionResource } from "./long-casting-readiness.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";

/** Replace the prior source when a validated Concentration casting begins. */
export function startBattleConcentration(
  state: BattleState,
  actorId: CombatantId,
  concentration: BattleConcentration,
): Result.Result<BattleState, "missingActor"> {
  const ended = breakBattleConcentration(state, actorId);
  const actor = ended.combatants.get(actorId);
  if (actor === undefined) return Result.fail("missingActor");
  return Result.succeed({
    ...ended,
    combatants: new Map(ended.combatants).set(actorId, {
      ...actor,
      concentration,
    }),
  });
}

/**
 * The battle in which a casting goes on. "You lose Concentration on an effect
 * the moment you start casting a spell that requires Concentration"
 * (rules-glossary.md:455), so whatever the casting asks and rolls already meets
 * a battle without the old spell. A longer casting ended it as it started, and
 * holds its own Concentration until it is complete.
 */
export function stateAfterConcentrationCastingStarts(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleState {
  const concentration = state.combatants.get(casterId)?.concentration ?? null;
  return concentration !== null &&
    invocation.spellRuleFacts.duration.kind === "concentration" &&
    spellInvocationIsSpellcasting(invocation) &&
    !movesStandingLights(invocation) &&
    Option.isNone(longCastingCompletionResource(state, casterId, invocation))
    ? breakBattleConcentration(state, casterId)
    : state;
}

/** Dancing Lights' Bonus Action moves the lights of a casting already made. */
function movesStandingLights(
  invocation: BattleExecutableSpellInvocation,
): boolean {
  return (
    invocation.procedure === "movableLightManifestation" &&
    invocation.operation === "reposition"
  );
}

type EndConcentrationSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "endConcentration" }
>;

export function resolveEndConcentrationCommand(
  input: BattleResolutionInputForSubject<EndConcentrationSubject>,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "End Concentration does not accept fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const actor = input.state.combatants.get(input.subject.actorId);
  if (actor === undefined || actor.concentration === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "End Concentration is no longer available.",
    );
  }
  return resolvedResult(
    breakBattleConcentration(input.state, input.subject.actorId),
  );
}
