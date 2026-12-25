import { battleActSelections } from "./battle-act-selection.ts";
import { actsWithCastingSummaries } from "./casting-act-summaries.ts";
import type { PlaySessionId } from "../play-session.ts";
import {
  INITIAL_INITIATIVE_GUIDANCE_TOOLS,
  type ChatGptReactionSelectionSchema,
  type ChatGptBattleGuidance,
} from "./battle-guidance-schema.ts";
export type { ChatGptBattleGuidance } from "./battle-guidance-schema.ts";
import {
  battlePendingTransactionReplaySessionForSession,
  presentBattleActs,
  type BattleState,
  type BattleHole,
  type BattleSubject,
} from "@dnd/battle-runtime";
import { Match, Result, type Schema } from "effect";
import { errorContent } from "../tool-content.ts";
import type { ToolError } from "../schema-codec.ts";
import { battleActionCancellationGuidance } from "../battle-action-cancellation-guidance.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";
import type { McpPlaySessionRoot } from "../composition-root.ts";
import { battleMechanicsEnvelopeForSession } from "../battle-tool-payloads.ts";
import { readyBattleInterruptCalls } from "./battle-interrupt-call-guidance.ts";
import { chatGptBattleSubjectExposure } from "./battle-operation-routing.ts";
import {
  reportedTableFactFor,
  sameSpellAreaRivalsOf,
} from "./reported-table-facts.ts";
import {
  CHATGPT_OPERATION_EXPOSURE,
  CHATGPT_ORDINARY_BATTLE_CONTINUATION,
  type ChatGptToolName,
} from "./operation-tool-plan.ts";

function operationRouting(
  route: Result.Result<
    { readonly tools: readonly ChatGptToolName[] },
    ToolError
  >,
) {
  return Result.isFailure(route)
    ? { kind: "unavailable" as const, issue: route.failure }
    : { kind: "available" as const, tools: route.success.tools };
}
function reactionChoiceRouting(
  state: BattleState,
  choice: Schema.Schema.Type<typeof ChatGptReactionSelectionSchema>,
) {
  return Match.value(choice).pipe(
    Match.when({ kind: "reactionModifier" }, ({ modifier }) =>
      operationRouting(
        Result.succeed(
          CHATGPT_OPERATION_EXPOSURE.reactionModifiers[modifier.kind],
        ),
      ),
    ),
    Match.when({ kind: "nestedProcedure" }, ({ subject }) =>
      operationRouting(chatGptBattleSubjectExposure(state, subject)),
    ),
    Match.exhaustive,
  );
}
function routingTools(
  routing: ReturnType<typeof operationRouting>,
): readonly ChatGptToolName[] {
  return Match.value(routing).pipe(
    Match.when({ kind: "available" }, (value) => value.tools),
    Match.when({ kind: "unavailable" }, () => []),
    Match.exhaustive,
  );
}

/** Whether a movement takes facts about its route that no fixed example has. */
function movementNeedsRouteFacts(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
): boolean {
  return (
    hole.brutalStrikeForcefulBlow !== undefined ||
    hole.carriedCreature !== undefined ||
    hole.frightenedSourceIds !== undefined ||
    hole.factRequests.some((request) => "required" in request)
  );
}

export function battleMovementInputGuidance(
  subject: BattleSubject,
  hole: BattleHole,
) {
  if (
    subject.tag !== "runtimeCommand" ||
    (subject.command !== "move" &&
      subject.command !== "releaseReadiedMovement") ||
    hole.kind !== "movement" ||
    movementNeedsRouteFacts(hole) ||
    hole.movementBudgetFeet < 5 ||
    !hole.speedKinds.some(
      (speed) => speed.kind === "walk" && speed.movementBudgetFeet >= 5,
    )
  )
    return [];
  return [
    {
      example: {
        kind: "movement",
        holeId: hole.holeId,
        value: {
          speedKind: "walk",
          path: [
            {
              distanceFeet: 5,
              activity: "ordinary",
              difficultTerrain: "none",
              movesCloserThroughDirectionalArea: false,
              draggedGrappledTargetIds: [],
            },
          ],
          provokedOpportunityAttacks: [],
        },
      },
      instructions: [
        "Submit example as fill to provide_battle_input for a 5-foot walk only when the table confirms the mover walks 5 feet outside Difficult Terrain and no opportunity attacks are provoked.",
        "List in provokedOpportunityAttacks each reach that the walk leaves of each creature in hole.opportunityAttackReactors, except of one that wouldn't attack the mover, such as its ally. Use [] when that leaves nothing to list, and always when opportunityAttackReactors is empty. Adjust speedKind and the path segments for the actual movement: each segment's distance, activity, Difficult Terrain and dragged Grappled creatures. The battle derives the movement cost from the path.",
      ],
    },
  ] as const;
}

export function chatGptBattleGuidance(
  root: McpPlaySessionRoot,
  playSessionId: PlaySessionId,
): ChatGptBattleGuidance {
  const battle = root.sessionStore.battleState;
  if (battle.tag === "none") return { kind: "noBattle" } as const;
  if (battle.tag === "initialInitiativeSetup")
    return {
      kind: "initialInitiativeSetup",
      tools: INITIAL_INITIATIVE_GUIDANCE_TOOLS,
    } as const;
  const envelope = battleMechanicsEnvelopeForSession(root, battle.session);
  const selections = battleActSelections(root, playSessionId);
  return Match.value(envelope.frontier).pipe(
    Match.when({ kind: "acts" }, (frontier) => ({
      kind: "acts" as const,
      acts: actsWithCastingSummaries(
        presentBattleActs(battle.session, frontier.acts),
      ).map((act) => {
        const selection = selections.find(
          (candidate) =>
            JSON.stringify(candidate.subject) === JSON.stringify(act.subject),
        );
        if (selection === undefined)
          throw new Error(
            "Presented Act must retain its canonical frontier selection.",
          );
        const route = chatGptBattleSubjectExposure(
          battle.session.state,
          act.subject,
        );
        if (Result.isFailure(route))
          return {
            kind: "unavailable" as const,
            label: act.label,
            summary: act.summary,
            subject: act.subject,
            issue: route.failure,
          };
        const [firstTool, ...otherTools] = route.success.tools;
        const { state } = battle.session;
        const reportedFact = reportedTableFactFor(
          firstTool,
          state,
          act.subject,
        );
        if (reportedFact !== undefined)
          return {
            kind: "tableFactsRequired" as const,
            label: act.label,
            summary: act.summary,
            arguments: { actKey: selection.actKey },
            routing: { kind: "available" as const, tools: route.success.tools },
            requiredArguments: [reportedFact] as const,
            ...(reportedFact === "sameSpellAreaMembership"
              ? { otherCastings: sameSpellAreaRivalsOf(state, act.subject) }
              : {}),
          };
        return {
          kind: "ready" as const,
          label: act.label,
          summary: act.summary,
          readyCalls: [
            { tool: firstTool, arguments: { actKey: selection.actKey } },
            ...otherTools.map((tool) => ({
              tool,
              arguments: { actKey: selection.actKey },
            })),
          ] as const,
        };
      }),
    })),
    Match.when({ kind: "holes" }, (frontier) => {
      const transaction = root.sessionStore.getPendingBattleTransaction();
      const replay =
        transaction === null
          ? null
          : battlePendingTransactionReplaySessionForSession(
              transaction,
              battle.session,
            );
      const route =
        replay?.tag === "valid"
          ? Result.succeed(CHATGPT_ORDINARY_BATTLE_CONTINUATION)
          : Result.fail(
              errorContent(
                "The pending Battle transaction cannot identify its initiating operation.",
                { code: "BATTLE_TRANSACTION_DEFECT", issue: replay },
              ),
            );
      return {
        kind: "ordinaryContinuation" as const,
        inputs: frontier.holes.flatMap(battleInputGuidance),
        movementInputs: frontier.holes.flatMap((hole) =>
          battleMovementInputGuidance(frontier.replaySubject, hole),
        ),
        cancellation: battleActionCancellationGuidance(root, battle.session),
        subject: frontier.replaySubject,
        routing: operationRouting(route),
      };
    }),
    Match.when({ kind: "interruptDecision" }, (frontier) => ({
      kind: "reactionDecision" as const,
      declineTool: "decline_reaction" as const,
      readyCalls: readyBattleInterruptCalls(battle.session.state, frontier),
      choices: frontier.choices.map(
        ({ initialHoles: _initialHoles, ...selection }) => ({
          selection,
          routing: reactionChoiceRouting(battle.session.state, selection),
        }),
      ),
    })),
    Match.exhaustive,
  );
}

export function chatGptBattleGuidanceTools(
  guidance: ChatGptBattleGuidance,
): readonly ChatGptToolName[] {
  return Match.value(guidance).pipe(
    Match.when({ kind: "noBattle" }, () => []),
    Match.when({ kind: "initialInitiativeSetup" }, (value) => value.tools),
    Match.when({ kind: "acts" }, (value) =>
      value.acts.flatMap((act) =>
        Match.value(act).pipe(
          Match.when({ kind: "ready" }, (value) =>
            value.readyCalls.map((call) => call.tool),
          ),
          Match.when({ kind: "tableFactsRequired" }, (value) =>
            routingTools(value.routing),
          ),
          Match.when({ kind: "unavailable" }, () => []),
          Match.exhaustive,
        ),
      ),
    ),
    Match.when({ kind: "ordinaryContinuation" }, (value) => [
      ...routingTools(value.routing),
      ...(value.cancellation.kind === "available"
        ? [value.cancellation.tool]
        : []),
    ]),
    Match.when({ kind: "reactionDecision" }, (value) => [
      value.declineTool,
      ...value.choices.flatMap((choice) => routingTools(choice.routing)),
    ]),
    Match.exhaustive,
  );
}
