import type {
  BattleInterruptCheckpoint,
  BattleInterruptedProcedure,
  BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { interruptCheckpointFrame } from "./interrupt-execution.ts";
import {
  checkpointWithAcceptedSubjectReplayEvidence,
  interruptedProcedureSubject,
} from "./subject-continuation-phase.ts";

// A spell can be cast as a part of another subject: a familiar's delivery, or a
// readied spell's release. The spell resolves under its own subject, but the
// battle knows, asks and goes on with its owner only. So whatever the spell
// leaves waiting belongs to the owner.

/** The window with the owner as the work it interrupted, if the part was that. */
export function windowWithWorkOwner(
  frame: BattleInterruptCheckpoint,
  part: BattleSubject,
  owner: BattleSubject,
): BattleInterruptCheckpoint | undefined {
  if (!isSpellWindow(frame) || !sameBattleSubject(workOwner(frame), part))
    return undefined;
  const next = reowned(frame, owner);
  copyInterruptCheckpointIdentity(frame, next);
  return next;
}

const workOwner = ({ continuation }: SpellWindow): BattleSubject =>
  continuation.subject;

const reowned = <Window extends SpellWindow>(
  frame: Window,
  owner: BattleSubject,
): Window => ({
  ...frame,
  continuation: { ...frame.continuation, subject: owner },
});

/** A window that a spell left waiting. */
type SpellWindow = BattleInterruptCheckpoint & {
  readonly continuation: SpellWork;
};

const isSpellWindow = (
  frame: BattleInterruptCheckpoint,
): frame is SpellWindow => isSpellWork(frame.continuation);

type SpellWork = Extract<
  BattleInterruptedProcedure,
  | {
      readonly kind:
        | "resolved"
        | "afterDamageSequence"
        | "movementThenAfterDamageSequence";
    }
  | {
      readonly kind: "replay";
      readonly glyphStoredSpellReleaseReplay?: never;
    }
>;

/**
 * What can be left of a spell: its replay, or what follows its damage. A Glyph
 * of Warding's stored spell is nobody's part.
 */
const isSpellWork = (work: BattleInterruptedProcedure): work is SpellWork =>
  (work.kind === "replay" &&
    work.glyphStoredSpellReleaseReplay === undefined) ||
  work.kind === "resolved" ||
  work.kind === "afterDamageSequence" ||
  work.kind === "movementThenAfterDamageSequence";

/** The battle with what is remembered of `from`'s rolls and source given to `to`. */
export function stateWithEvidenceOwner(
  state: BattleState,
  from: BattleSubject,
  to: BattleSubject,
): BattleState {
  const phase = state.subjectResolutionPhase;
  return phase.kind === "subjectContinuation" &&
    sameBattleSubject(phase.subject, from)
    ? { ...state, subjectResolutionPhase: { ...phase, subject: to } }
    : state;
}

/** The battle with the window that `part` opened waiting for `owner` instead. */
export function stateWithTopWindowOwner(
  state: BattleState,
  part: BattleSubject,
  owner: BattleSubject,
): BattleState {
  const top = state.interruptStack.at(-1);
  if (top?.kind !== "interruptCheckpoint") return state;
  const frame = windowWithWorkOwner(top.frame, part, owner);
  return frame === undefined ? state : stateWithTopWindow(state, frame);
}

/**
 * The battle with what is remembered of `part`'s rolls given to its owner, and
 * kept with the window that `part` opened for the owner.
 */
export function stateWithPartsEvidence(
  state: BattleState,
  part: BattleSubject,
  owner: BattleSubject,
): BattleState {
  const handed = stateWithEvidenceOwner(state, part, owner);
  const top = handed.interruptStack.at(-1);
  return handed === state ||
    top?.kind !== "interruptCheckpoint" ||
    !sameBattleSubject(
      interruptedProcedureSubject(top.frame.continuation),
      owner,
    )
    ? handed
    : stateWithTopWindow(
        handed,
        checkpointWithAcceptedSubjectReplayEvidence(handed, top.frame, {}),
      );
}

const stateWithTopWindow = (
  state: BattleState,
  frame: BattleInterruptCheckpoint,
): BattleState => ({
  ...state,
  interruptStack: [
    ...state.interruptStack.slice(0, -1),
    interruptCheckpointFrame(frame),
  ],
});
