// The one owner of the refusal of a stray answer: one that came with the choice
// of a Reaction and answers no question of it.
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { tableFactsSaidBy } from "./asked-table-facts.ts";
import { battleHoleAcceptsFill } from "./battle-reducer/hole-helpers.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleRuntimeResolutionResult } from "./battle-session-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";

export const STRAY_REACTION_ANSWER_MESSAGE =
  "Fills sent with this Reaction must answer its questions.";

/**
 * Whether one of these answers is stray: without it, the Reaction would stop at
 * exactly the same question or Reaction window. A transaction would keep it and
 * refuse every right answer after it.
 *
 * An answer to a question listed with the choice, or to one that is open now, is
 * never stray: it may come before the others. The facts of the table have a
 * check of their own. Once the Reaction is over, nothing is kept.
 */
export function sendsStrayReactionAnswer(input: {
  readonly reaction: BattleSubject;
  readonly offered: readonly BattleHole[];
  readonly fills: readonly BattleFill[];
  readonly resolution: BattleRuntimeResolutionResult;
  readonly resolveWith: (
    fills: readonly BattleFill[],
  ) => BattleRuntimeResolutionResult;
}): boolean {
  const { reaction, offered, fills, resolution, resolveWith } = input;
  if (
    resolution.tag !== "needsHoles" ||
    !isReactionUnderWay(resolution.session.state, reaction)
  )
    return false;
  const { frontier } = resolution.envelope;
  const questions =
    frontier.kind === "holes" ? [...offered, ...frontier.holes] : offered;
  const stop = canonicalStructuralKey(frontier);
  return fills.some(
    (fill, index) =>
      !answersFirst(questions, fills, index) &&
      tableFactsSaidBy(fill).length === 0 &&
      stopsAt(stop, resolveWith(fills.filter((_, other) => other !== index))),
  );
}

/** Whether the answer is the first of its kind to one of the questions. */
function answersFirst(
  questions: readonly BattleHole[],
  fills: readonly BattleFill[],
  index: number,
): boolean {
  const answers = ({ kind, holeId }: BattleFill) =>
    kind === fills[index]?.kind && holeId === fills[index]?.holeId;
  return (
    fills.findIndex(answers) === index &&
    questions.some(
      (hole) =>
        fills[index] !== undefined &&
        hole.holeId === fills[index].holeId &&
        battleHoleAcceptsFill(hole, fills[index]),
    )
  );
}

const stopsAt = (
  stop: string,
  resolution: BattleRuntimeResolutionResult,
): boolean =>
  resolution.tag === "needsHoles" &&
  canonicalStructuralKey(resolution.envelope.frontier) === stop;

const isReactionUnderWay = (
  { interruptStack }: BattleState,
  reaction: BattleSubject,
): boolean =>
  interruptStack.some(
    (entry) =>
      entry.kind === "interruptCheckpoint" &&
      entry.frame.activeInterrupt !== undefined &&
      sameBattleSubject(entry.frame.activeInterrupt.subject, reaction),
  );
