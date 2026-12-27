import type { BattleSubject } from "@dnd/battle-runtime";
import { Result } from "effect";
import type { McpPlaySessionRoot } from "../composition-root.ts";
import type { PlaySessionId } from "../play-session.ts";
import { type ToolError } from "../schema-codec.ts";
import { decodeToolArgs } from "../schema-codec.ts";
import { errorContent } from "../tool-content.ts";
import { battleActSelections } from "./battle-act-selection.ts";
import {
  ChatGptBattlePublicArgsSchema,
  type ChatGptBattlePublicInitialArgsSchema,
  ChatGptBattleExecutionArgsSchema,
  type ChatGptBattleExecutionArgs,
} from "./battle-execution-schema.ts";
import { chatGptBattleSubjectExposure } from "./battle-operation-routing.ts";
import type { ChatGptBattleOperationToolName } from "./protocol-operation.ts";
import {
  reportedTableFactFor,
  subjectWithReportedFacts,
} from "./reported-table-facts.ts";

export function resolvePublicBattleSelection(
  root: McpPlaySessionRoot,
  playSessionId: PlaySessionId,
  name: ChatGptBattleOperationToolName,
  input: unknown,
): Result.Result<ChatGptBattleExecutionArgs, ToolError> {
  const decoded = decodeToolArgs(ChatGptBattlePublicArgsSchema, input, name);
  if (Result.isFailure(decoded)) return Result.fail(decoded.failure);
  const args = decoded.success;
  if ("fill" in args) return Result.succeed(args);
  const subject = subjectForActKey(root, playSessionId, name, args);
  if (Result.isFailure(subject)) return Result.fail(subject.failure);
  return decodeToolArgs(
    ChatGptBattleExecutionArgsSchema,
    {
      subject: subject.success,
      ...(args.reactionSpellTargetFacts === undefined
        ? {}
        : {
            reactionSpellTargetFacts: args.reactionSpellTargetFacts,
          }),
    },
    name,
  );
}

/** The offered subject an Act key names, with the table's report in it. */
function subjectForActKey(
  root: McpPlaySessionRoot,
  playSessionId: PlaySessionId,
  name: ChatGptBattleOperationToolName,
  args: typeof ChatGptBattlePublicInitialArgsSchema.Type,
): Result.Result<BattleSubject, ToolError> {
  const battle = root.sessionStore.battleState;
  if (battle.tag !== "activeBattle")
    return Result.fail(
      errorContent("This operation requires an active Battle.", {
        code: "NO_ACTIVE_BATTLE",
      }),
    );
  const selection = battleActSelections(root, playSessionId).find(
    (candidate) => candidate.actKey === args.actKey,
  );
  if (selection === undefined)
    return Result.fail(
      errorContent(
        "The Act key is not offered by this Play Session's current frontier. Rediscover available Acts.",
        { code: "BATTLE_ACT_KEY_NOT_AVAILABLE" },
      ),
    );
  const route = chatGptBattleSubjectExposure(
    battle.session.state,
    selection.subject,
  );
  if (Result.isFailure(route)) return Result.fail(route.failure);
  if (!route.success.tools.some((tool) => tool === name))
    return Result.fail(
      errorContent("The selected Act belongs to another named ChatGPT tool.", {
        code: "CHATGPT_TOOL_OPERATION_MISMATCH",
        requestedTool: name,
        allowedTools: route.success.tools,
      }),
    );
  return subjectWithReportedFacts(
    name,
    selection.subject,
    args,
    reportedTableFactFor(name, battle.session.state, selection.subject),
  );
}
