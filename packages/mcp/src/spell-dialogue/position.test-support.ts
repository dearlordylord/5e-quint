// A battle played through the MCP tools, in which a question can be answered in
// several ways: every step is played on a copy of the game.
import {
  BattleFillSchema,
  BattleSubjectSchema,
  type BattleFill,
  type BattleOrdinaryHole,
  type BattlePresentedCheckpointFrontierEnvelope,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "@dnd/battle-runtime";
import { Result, Schema } from "effect";
import { BattleSessionOutputSchema } from "../battle-tool-output.ts";
import { handleResolveBattleActToolCall } from "../battle-tools.ts";
import { CHATGPT_EXECUTION_TOOLS } from "../chatgpt/tool-surface.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
  type McpPlaySessionRoot,
} from "../composition-root.ts";
import { handleToolCall } from "../server.ts";
import { createMcpSessionStore } from "../session-store.ts";

type Said = BattlePresentedCheckpointFrontierEnvelope["frontier"];
type Frontier =
  | Exclude<Said, { readonly kind: "holes" }>
  | Pick<
      Extract<Said, { readonly kind: "holes" }>,
      "kind" | "replaySubject" | "holes"
    >;
export type Question = BattleOrdinaryHole;
export type Act = Extract<Frontier, { readonly kind: "acts" }>["acts"][number];

/**
 * The regular tools show all first questions of an act at once, and it is
 * selected with the first answer. ChatGPT selects it before its first question.
 */
export const SURFACES = ["regular", "chatgpt"] as const;
export type Surface = (typeof SURFACES)[number];

/** Where a battle stands, and what the tools say can be done there. */
export type Position = {
  readonly root: McpPlaySessionRoot;
  readonly surface: Surface;
  readonly frontier: Frontier;
  /** Whether the act that asks can be withdrawn. */
  readonly canCancel: boolean;
  readonly actorId: CombatantId;
  /** Whom the table named last: a save doesn't say who makes it. */
  readonly named: readonly CombatantId[];
};

/** What a tool answered: the battle went on, or why it didn't. */
export type Played = Result.Result<Position, string>;

const services = createMcpApplicationServices();

export function openBattle(session: BattleRuntimeSession): Position {
  const root = createMcpPlaySessionRoot(services);
  Result.getOrThrow(root.sessionStore.storeActiveBattle(session));
  return Result.getOrThrow(
    said(root, "regular", () => handleToolCall(root, "read_battle_state", {})),
  );
}

export const answer = (position: Position, fill: BattleFill): Played =>
  Result.map(sent(position, fill), (next) => ({
    ...next,
    named: namedIn(fill) ?? position.named,
  }));

function namedIn(fill: BattleFill): readonly CombatantId[] | undefined {
  if (fill.kind === "targetChoice") return [fill.value];
  if (fill.kind === "spellTargetList") return fill.value.targetIds;
  if (fill.kind === "spellTargetAllocation")
    return fill.value.allocations.map(({ targetId }) => targetId);
  return undefined;
}

function sent(position: Position, fill: BattleFill): Played {
  const { frontier, surface } = position;
  const encoded = encodedFill(fill);
  if (frontier.kind === "acts") return Result.fail("Nothing is asked.");
  // Nobody's Reaction is declined with this tool on both surfaces here: the
  // regular one also wants the interrupted subject, which only its caller knows.
  if (frontier.kind === "interruptDecision")
    return onCopy(position, (root) =>
      CHATGPT_EXECUTION_TOOLS.decline_reaction.handle(root, { fill: encoded }),
    );
  if (surface === "chatgpt")
    return onCopy(position, (root) =>
      CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
        fill: encoded,
      }),
    );
  return onCopy(position, (root) =>
    handleToolCall(root, "fill_battle_hole", {
      subject: encodedSubject(frontier.replaySubject),
      fill: encoded,
    }),
  );
}

/** Takes the act; its first questions are then open. */
export function take(position: Position, act: Act): Played {
  const { subject, initialHoles } = act;
  const [first, ...others] = initialHoles.filter(isQuestion);
  if (position.surface === "regular" && first !== undefined)
    return Result.succeed({
      ...position,
      frontier: {
        kind: "holes",
        replaySubject: subject,
        holes: [first, ...others],
      },
      canCancel: true,
    });
  return onCopy(position, (root) =>
    handleResolveBattleActToolCall(
      root,
      { subject, reactionSpellTargetFacts: [] },
      position.surface,
    ),
  );
}

const isQuestion = (hole: Act["initialHoles"][number]): hole is Question =>
  hole.kind !== "interruptDecision";

export const endTurn = (position: Position): Played =>
  onCopy(position, (root) =>
    handleToolCall(root, "end_turn", { actorId: position.actorId }),
  );

/** The caster of a readied spell lets it go, if its trigger is what happened. */
export function release(position: Position): Played | undefined {
  const { frontier } = position;
  if (frontier.kind !== "interruptDecision") return undefined;
  for (const { choice } of frontier.choices) {
    if (choice.kind === "reactionModifier") continue;
    const { subject } = choice;
    if (subject.command !== "releaseReadiedSpell") continue;
    const fill = encodedFill({
      kind: "interruptDecision",
      holeId: frontier.decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId: subject.readiedSpellCasterId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: subject.procedureRef,
          fills: [],
        },
      },
    });
    return onCopy(position, (root) =>
      CHATGPT_EXECUTION_TOOLS.release_readied_spell.handle(root, { fill }),
    );
  }
  return undefined;
}

export const actsAt = ({ frontier }: Position): readonly Act[] =>
  frontier.kind === "acts" ? frontier.acts : [];

const encodedFill = (fill: BattleFill) =>
  Schema.encodeSync(BattleFillSchema)(fill);
const encodedSubject = (subject: BattleSubject) =>
  Schema.encodeSync(BattleSubjectSchema)(subject);

function onCopy(
  { root, surface }: Position,
  call: (root: McpPlaySessionRoot) => ReturnType<typeof handleToolCall>,
): Played {
  const copy = {
    ...root,
    sessionStore: createMcpSessionStore({
      statBlockCatalog: root.statBlockCatalog,
      unitLibrary: root.unitLibrary,
      continuation: root.sessionStore.retainContinuation(),
    }),
  };
  return said(copy, surface, () => call(copy));
}

const RefusalSchema = Schema.Union([
  Schema.Struct({ error: Schema.String }),
  Schema.Struct({
    result: Schema.Struct({
      tag: Schema.Literal("invalid"),
      message: Schema.String,
    }),
  }),
]);

/** Reads a tool's answer as its caller does. An internal error is a refusal too. */
function said(
  root: McpPlaySessionRoot,
  surface: Surface,
  call: () => ReturnType<typeof handleToolCall>,
): Played {
  const called = Result.try(call);
  if (Result.isFailure(called))
    return Result.fail(`Internal error: ${String(called.failure)}`);
  const content: unknown = JSON.parse(called.success.content[0].text);
  if (Schema.is(RefusalSchema)(content))
    return Result.fail(
      "error" in content ? content.error : content.result.message,
    );
  const output = Schema.decodeUnknownSync(BattleSessionOutputSchema)(content);
  if (output.envelope === null) throw new Error("No battle is being played.");
  const { checkpoint, frontier } = output.envelope;
  return Result.succeed({
    root,
    surface,
    frontier,
    canCancel: output.actionCancellation.kind === "available",
    actorId: checkpoint.currentActorId,
    named: [],
  });
}
