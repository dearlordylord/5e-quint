import {
  battlePendingTransactionView,
  type BattleFill,
} from "@dnd/battle-runtime";
import { Option, Result } from "effect";
import { questionIsOver } from "./battle-question-instance.ts";
import {
  battlePresentationEnvelopeForSession,
  battlePresentationIssueContent,
} from "./battle-tool-payloads.ts";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import { encodedBattleEnvelope } from "./play-session-envelope.ts";
import type { ToolError } from "./schema-codec.ts";
import { errorContent } from "./tool-content.ts";

/**
 * A host sends an answer again when the reply to it was lost. The refusal has the
 * battle as it stands, also when no question is open, so the host goes on from it.
 */
export function questionOverContent(
  root: McpPlaySessionRoot,
  fill: BattleFill,
): ToolError | undefined {
  const { sessionStore } = root;
  const { battleState } = sessionStore;
  if (
    battleState.tag !== "activeBattle" ||
    !questionIsOver(sessionStore, fill.holeId)
  )
    return undefined;
  const battle = battlePresentationEnvelopeForSession(
    root,
    battleState.session,
  );
  if (Result.isFailure(battle))
    return battlePresentationIssueContent(battle.failure);
  const pending = Option.flatMap(
    Option.fromNullishOr(sessionStore.getPendingBattleTransaction()),
    battlePendingTransactionView,
  );
  const goOn = Option.isNone(pending)
    ? "No question is open: go on with an act from battleEnvelope.frontier."
    : "Go on with the open question in battleEnvelope.frontier.";
  return errorContent(
    `This question was already answered, or its action was cancelled. This answer changed nothing. ${goOn}`,
    {
      code: "BATTLE_QUESTION_OVER",
      ...(Option.isNone(pending)
        ? {}
        : { pendingSubject: pending.value.subject }),
      battleEnvelope: encodedBattleEnvelope(battle.success),
    },
  );
}
