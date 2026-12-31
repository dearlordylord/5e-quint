import type {
  BattleInterruptCheckpoint,
  BattleInterruptedProcedure,
  BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { interruptCheckpointFrame } from "./interrupt-execution.ts";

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
  const next = reowned(frame, part, owner);
  if (next !== undefined) copyInterruptCheckpointIdentity(frame, next);
  return next;
}

function reowned(
  frame: BattleInterruptCheckpoint,
  part: BattleSubject,
  owner: BattleSubject,
): BattleInterruptCheckpoint | undefined {
  // Neither window is about a spell that is cast as a part.
  if (
    frame.trigger === "attackDamage" ||
    frame.trigger === "abilityCheckSucceeded"
  )
    return undefined;
  if (frame.trigger === "attackHit") {
    const { continuation } = frame;
    return isSpellWork(continuation) && isWorkOf(continuation, part)
      ? { ...frame, continuation: { ...continuation, subject: owner } }
      : undefined;
  }
  const { continuation } = frame;
  return isSpellWork(continuation) && isWorkOf(continuation, part)
    ? { ...frame, continuation: { ...continuation, subject: owner } }
    : undefined;
}

const isWorkOf = (work: SpellWork, part: BattleSubject): boolean =>
  sameBattleSubject(work.subject, part);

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
  return frame === undefined
    ? state
    : {
        ...state,
        interruptStack: [
          ...state.interruptStack.slice(0, -1),
          interruptCheckpointFrame(frame),
        ],
      };
}
