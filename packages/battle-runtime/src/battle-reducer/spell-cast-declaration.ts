import type {
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { stateAfterConcentrationCastingStarts } from "./concentration-procedures.ts";
import { revealHidden } from "./hole-helpers.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";
import { battleStateAfterTargetActionEarlyEndForActor } from "./targeting-save-interdiction.ts";

type SpellCasting = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
};

/** A Verbal component gives a hidden caster away. */
export function stateAfterVerbalComponent({
  state,
  casterId,
  invocation,
}: SpellCasting): BattleState {
  return spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.components.verbal
    ? revealHidden(state, casterId)
    : state;
}

/** The battle that everything after the start of a casting reads. */
export function stateAfterCastingStarts(casting: SpellCasting): BattleState {
  return stateAfterConcentrationCastingStarts(
    stateAfterVerbalComponent(casting),
    casting.casterId,
    casting.invocation,
  );
}

/**
 * What a casting asks before it is paid for is only a question, asked of the
 * battle as it was. When the start of the casting ends a Fly, the fall that
 * follows the casting is already on the stack, and would make a checkpoint of
 * that question that nothing but the fall can answer.
 */
export function castingQuestionAskedOf(
  battle: BattleState,
  result: BattleResolutionResult,
): BattleResolutionResult {
  return result.tag === "needsHoles" &&
    result.frontier.kind === "holes" &&
    result.checkpointBoundary === undefined &&
    battle.interruptStack.length === 0 &&
    result.state.interruptStack.length > 0 &&
    result.state.interruptStack.every(
      ({ kind }) => kind === "grantedFlightEndFallCleanup",
    )
    ? { ...result, state: battle, snapshot: snapshotBattle(battle) }
    : result;
}

export function stateAfterSpellCastDeclared(
  casting: SpellCasting,
): BattleState {
  return stateAfterCastingStarts({
    ...casting,
    state: battleStateAfterTargetActionEarlyEndForActor(
      casting.state,
      casting.casterId,
    ),
  });
}
