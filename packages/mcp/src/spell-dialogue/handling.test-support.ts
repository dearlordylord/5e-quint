// How the table goes about a question, whoever asks it.
import type { BattleFill } from "@dnd/battle-runtime";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { Match } from "effect";
import type { Question } from "./position.test-support.ts";

export type Handling =
  /**
   * Each of these can be the truth at some table, whatever is there: a roll, a
   * listed choice, a report. The engine has to take every one of them.
   */
  | {
      readonly about: "anything";
      readonly answers: ReadonlyNonEmptyArray<BattleFill>;
      /** The answers lead to different plays, so each is played to its end. */
      readonly branches?: true;
      /** Nobody is there: the engine takes this, or the act can be withdrawn. */
      readonly nobody?: BattleFill;
    }
  /**
   * Somebody or something has to be there. `fits` are answers for when it is,
   * the engine has to take one, and each one where the question lists its
   * choices. `ruledOut` are answers for when it isn't: too
   * far, behind Total Cover, no room. `offered` are those of them that the
   * question itself offers, so the engine has to take every one.
   */
  | {
      readonly about: "world";
      readonly fits: ReadonlyNonEmptyArray<BattleFill>;
      readonly ruledOut: readonly BattleFill[];
      readonly offered: readonly BattleFill[];
    }
  /** No spell played here asks this. If one does, the table has to learn it. */
  | { readonly about: "notAskedHere" };

/** Whether the question says how to answer that nobody and nothing is there. */
export function saysNobody(
  question: Question,
  openTogether: readonly Question[],
): boolean {
  if ("acceptsNotTaken" in question && question.acceptsNotTaken === true)
    return true;
  return Match.value(question).pipe(
    Match.discriminators("kind")({
      targetChoice: (choice) =>
        choice.acceptsDecline === true ||
        endsReaction(choice.attack) ||
        endsReaction(choice.spellTargetSpatialFactRequest) ||
        (choice.spellLeapTargetSpatialFactRequest !== undefined &&
          openTogether.some((other) => "noLeapTargetRequest" in other)),
      objectTargetChoice: ({ spellObjectTargetSpatialFactRequest }) =>
        endsReaction(spellObjectTargetSpatialFactRequest),
      spellTargetAllocation: ({ spellTargetSpatialFactRequest }) =>
        endsReaction(spellTargetSpatialFactRequest),
      spellTargetList: ({ spellTargetSpatialFactRequest }) =>
        endsReaction(spellTargetSpatialFactRequest),
    }),
    Match.orElse(() => false),
  );
}

/** A release whose target can't be reached any more ends with that answer. */
export const endsReaction = (request: object | undefined): boolean =>
  request !== undefined &&
  "endsReactionIfImpossible" in request &&
  request.endsReactionIfImpossible === true;
