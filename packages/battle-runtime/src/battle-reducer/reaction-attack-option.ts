import { Match } from "effect";
import type { BoundSupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { attackActionOptionsForReaction } from "./attack-damage-apply.ts";
import {
  meleeWeaponOrUnarmedStrikeOptionForReactor,
  opportunityAttackOptionForReactor,
} from "./movement-speed.ts";
import { readiedAttackOption } from "./ready.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

export type ReactionAttackSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command:
      | "opportunityAttack"
      | "retaliationAttack"
      | "releaseReadiedAttack";
  }
>;

/** The attack that a Reaction makes, also once what gave it has ended. */
export function reactionAttackOption(
  state: BattleState,
  subject: ReactionAttackSubject,
): BoundSupportedAttackActionOption | undefined {
  return (
    availableReactionAttackOption(state, subject) ??
    subjectContinuationPhaseFor(state, subject).acceptedAttack
  );
}

function availableReactionAttackOption(
  state: BattleState,
  subject: ReactionAttackSubject,
): BoundSupportedAttackActionOption | undefined {
  return Match.value(subject).pipe(
    Match.when({ command: "retaliationAttack" }, (reaction) =>
      meleeWeaponOrUnarmedStrikeOptionForReactor(
        state,
        reaction.reactorId,
        reaction.targetId,
        reaction,
      ),
    ),
    Match.when({ command: "opportunityAttack" }, (reaction) =>
      opportunityAttackOptionForReactor(
        state,
        reaction.reactorId,
        reaction.targetId,
        reaction,
      ),
    ),
    Match.when({ command: "releaseReadiedAttack" }, (reaction) =>
      readiedAttackOption(
        state,
        reaction.reactorId,
        reaction.targetId,
        reaction.procedureRef,
        attackActionOptionsForReaction(state, reaction, reaction.reactorId),
      ),
    ),
    Match.exhaustive,
  );
}
