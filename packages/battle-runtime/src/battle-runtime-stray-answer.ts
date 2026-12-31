// The one owner of the refusal of a stray answer, which no question asks for. For a
// Reaction that is any answer, sent with its choice or later. For any other act it is
// a die that lowers damage (Resistance's d4, Ray of Enfeeblement's d8) or the roll for
// Mirror Image's duplicates. In every act it is also a decision to use Cleave or Horde
// Breaker sent before the attack ahead of it has all its dice.
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { isFollowUpAttackDecisionFill } from "./battle-reducer/attack-hit-answers.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { isLoweringDieRollFill } from "./battle-reducer/damage-helpers.ts";
import { isDuplicateHitInterceptionDuplicateRollFill } from "./battle-reducer/duplicate-hit-interception.ts";
import { battleHoleAcceptsFill } from "./battle-reducer/hole-helpers.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleRuntimeResolutionResult } from "./battle-session-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";

type StrayAnswer =
  | "reactionAnswer"
  | "loweringDie"
  | "duplicatesRoll"
  | "followUpDecision";

const MESSAGES = {
  reactionAnswer: {
    notAsked: "Fills sent with this Reaction must answer its questions.",
    aheadOfReaction:
      "Another Reaction comes before the rest of this one. Send the answers up to it now, and the later ones when they are asked.",
  },
  loweringDie: {
    notAsked:
      "No open question asks for this die that lowers the damage. Send it when the damage asks for it.",
    aheadOfReaction:
      "A Reaction comes before the damage. Send the die that lowers it, Resistance's 1d4 or Ray of Enfeeblement's 1d8, when it is asked.",
  },
  duplicatesRoll: {
    notAsked:
      "No open question asks for this roll for Mirror Image's duplicates. Answer the open question, and send the roll when a hit asks for it.",
    aheadOfReaction:
      "A Reaction comes before this roll for Mirror Image's duplicates. Send the answers up to it now, and the roll when a hit asks for it.",
  },
  followUpDecision: {
    notAsked:
      "No open question asks for this decision about Cleave or Horde Breaker. Answer the open question, and send the decision when it is asked.",
    aheadOfReaction:
      "A Reaction comes before this decision about Cleave or Horde Breaker. Send the answers up to it now, and the decision when it is asked.",
  },
} as const satisfies Record<
  StrayAnswer,
  { readonly notAsked: string; readonly aheadOfReaction: string }
>;

export const STRAY_REACTION_ANSWER_MESSAGE = MESSAGES.reactionAnswer.notAsked;
export const DUPLICATES_ROLL_NOT_ASKED_MESSAGE =
  MESSAGES.duplicatesRoll.notAsked;
export const FOLLOW_UP_DECISION_NOT_ASKED_MESSAGE =
  MESSAGES.followUpDecision.notAsked;
export const FOLLOW_UP_DECISION_AHEAD_OF_REACTION_MESSAGE =
  MESSAGES.followUpDecision.aheadOfReaction;

type AnswersSent = {
  readonly subject: BattleSubject;
  readonly offered: readonly BattleHole[];
  readonly fills: readonly BattleFill[];
  readonly resolution: BattleRuntimeResolutionResult;
  readonly resolveWith: (
    fills: readonly BattleFill[],
  ) => BattleRuntimeResolutionResult;
};
type OpenResolution = Extract<
  BattleRuntimeResolutionResult,
  { readonly tag: "needsHoles" }
>;

/**
 * Why one of these answers is refused, or null if none is stray: without it, the
 * act would stop at exactly the same question or Reaction window. A transaction
 * would keep it and refuse every right answer after it.
 *
 * The first answer to a question listed with the choice, or to one that is open
 * now or was before these answers, is never stray: it may come before the others.
 * Nor are the facts for the attack's own target, which may say nothing. Only a
 * decision to use Cleave or Horde Breaker must keep its place. Once the act is
 * over, nothing is kept.
 */
export function strayAnswerIssue(input: AnswersSent): string | null {
  const { resolution } = input;
  if (resolution.tag !== "needsHoles") return null;
  const stray = strayAnswer(input, resolution);
  if (stray === null) return null;
  return resolution.envelope.frontier.kind === "interruptDecision"
    ? MESSAGES[stray].aheadOfReaction
    : MESSAGES[stray].notAsked;
}

function strayAnswer(
  input: AnswersSent,
  { session, envelope: { frontier } }: OpenResolution,
): StrayAnswer | null {
  if (sendsFollowUpDecisionEarly(input)) return "followUpDecision";
  const { subject, offered, fills, resolveWith } = input;
  const isReaction = isReactionUnderWay(session.state, subject);
  const questions =
    frontier.kind === "holes" ? [...offered, ...frontier.holes] : offered;
  const stop = canonicalStructuralKey(frontier);
  for (const [index, fill] of fills.entries()) {
    const stray = isReaction ? "reactionAnswer" : unaskedRoll(fill);
    if (
      stray !== null &&
      !answersFirst(questions, fills, index) &&
      stopsAt(stop, resolveWith(fills.filter((_, other) => other !== index)))
    )
      return stray;
  }
  return null;
}

/** The rolls that no act may keep when no question asks for them. */
function unaskedRoll(
  fill: BattleFill,
): Extract<StrayAnswer, "loweringDie" | "duplicatesRoll"> | null {
  if (fill.kind !== "rolledDice") return null;
  if (isDuplicateHitInterceptionDuplicateRollFill(fill))
    return "duplicatesRoll";
  return isLoweringDieRollFill(fill) ? "loweringDie" : null;
}

/**
 * Whether the answers before a decision to use Cleave or Horde Breaker don't lead
 * to its question. The decision is where the answers of the attack ahead of it end,
 * so a die of that attack that comes after it would never be found. A Reaction to
 * the damage comes after all those dice, so the decision may wait behind it. That
 * doesn't cover a message that begins with the damaged creature's Concentration
 * save: its decision is accepted here, but isn't kept, and is asked again once the
 * Reaction is over.
 */
function sendsFollowUpDecisionEarly({
  offered,
  fills,
  resolveWith,
}: AnswersSent): boolean {
  return fills.some((fill, index) => {
    if (!isFollowUpAttackDecisionFill(fill)) return false;
    const asks = (questions: readonly BattleHole[]) =>
      questions.some(({ holeId }) => holeId === fill.holeId);
    return index === 0
      ? !asks(offered)
      : !leadsPastDamage(resolveWith(fills.slice(0, index)), asks);
  });
}

/** Whether the act stops at such a question, or at a Reaction to the damage. */
function leadsPastDamage(
  resolution: BattleRuntimeResolutionResult,
  asks: (questions: readonly BattleHole[]) => boolean,
): boolean {
  if (resolution.tag !== "needsHoles") return false;
  const { frontier } = resolution.envelope;
  return frontier.kind === "interruptDecision"
    ? frontier.trigger === "afterDamage"
    : frontier.kind === "holes" && asks(frontier.holes);
}

/** Whether the answer is the first of its kind to one of the questions. */
function answersFirst(
  questions: readonly BattleHole[],
  fills: readonly BattleFill[],
  index: number,
): boolean {
  const fill = fills[index];
  return (
    fill !== undefined &&
    fills.findIndex(
      ({ kind, holeId }) => kind === fill.kind && holeId === fill.holeId,
    ) === index &&
    (areFactsForAttackTarget(fill) ||
      questions.some(
        (hole) =>
          hole.holeId === fill.holeId && battleHoleAcceptsFill(hole, fill),
      ))
  );
}

/** A Reaction attack that has its target asks no question for these. */
const areFactsForAttackTarget = ({ kind, holeId }: BattleFill): boolean =>
  kind === "targetSpatialFacts" && holeId === ATTACK_TARGET_HOLE_ID;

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
