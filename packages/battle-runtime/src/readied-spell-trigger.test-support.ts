// SRD 5.2.1 Ready (rules-glossary.md:1206): "When the trigger occurs, you can
// either take your Reaction right after the trigger finishes or ignore the
// trigger." A test of what a released spell does needs its trigger to occur
// first, and nothing else to be going on.
import { maybeOpenInterruptWindow } from "./battle-reducer/interrupt-execution.ts";
import type { BattleInterruptProcedureChoice } from "./battle-state-execution.ts";
import {
  battleFrontierInterruptDecisionForState,
  interruptDecisionFill,
  requireNeedsHoles,
  resolveBattleInterrupt,
} from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { type BattleState, type CombatantId } from "./index.ts";

type Release = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
> & {
  readonly subject: { readonly command: "releaseReadiedSpell" };
};

/** The readied-spell trigger that {@link releasedAtFailedSave} sets off. */
export const FAILED_SAVE = "saveFailed" as const;

/**
 * The creature whose turn it is fails a saving throw that has no more to do,
 * and `casterId` takes its Reaction to release the spell it readied for that:
 * the battle as it asks the release its first question, the release's subject
 * and the questions it was offered with.
 */
export function releasedAtFailedSave(
  state: BattleState,
  casterId: CombatantId,
) {
  const actorId = currentActorId(state);
  const opened = maybeOpenInterruptWindow(
    state,
    {
      trigger: FAILED_SAVE,
      targetId: actorId,
      continuation: {
        kind: "resolved",
        subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
      },
    },
    undefined,
  );
  const window =
    opened === null
      ? null
      : battleFrontierInterruptDecisionForState(opened.state);
  const choice = window?.choices.find(
    (offered): offered is Release =>
      offered.kind === "nestedProcedure" &&
      offered.subject.command === "releaseReadiedSpell" &&
      offered.subject.readiedSpellCasterId === casterId,
  );
  if (opened === null || window === null || choice === undefined)
    throw new Error("No spell is readied for a failed save.");
  const asked = requireNeedsHoles(
    resolveBattleInterrupt({
      state: opened.state,
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "resolve",
        responderId: casterId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    }),
  );
  return {
    state: asked.state,
    subject: choice.subject,
    initialHoles: choice.initialHoles,
  };
}
