// A host that plays a battle in which creatures react to damage, through an MCP
// client on either surface.
import { setTimeout as delay } from "node:timers/promises";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { type BattleRuntimeSession } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { Option, Result, Schema } from "effect";
import { expect } from "vitest";
import type {
  McpApplicationServices,
  McpPlaySessionRoot,
} from "./composition-root.ts";
import {
  ActSchema,
  OtherSubjectPendingSchema,
  PlayedSchema,
  TakesReactionSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { declines, isPassable } from "./reaction-pass.test-support.ts";
import {
  expectSavedGameOpens,
  expectSavedShape,
} from "./saved-game-shape.test-support.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import { connected, type Surface } from "./surface-connection.test-support.ts";
import { PlayObserver, type Difference } from "./table-plays.test-support.ts";
import {
  PreparedAnswers,
  type Answer,
  type Json,
} from "./damage-reaction-prepared-answers.test-support.ts";

export {
  ifAsked,
  type Answer,
  type Json,
} from "./damage-reaction-prepared-answers.test-support.ts";

export { SURFACES } from "./surface-connection.test-support.ts";
export const BARBARIAN = "barbarian";
export const OGRE = "ogre";
export const SECOND_OGRE = "second-ogre";
export const SATYR = "satyr";
export const FIGHTER = "fighter";
export const MONK = "monk";
export const RANGER = "ranger";
export const DRAGONBORN = "dragonborn";

export const CASTER = "caster";
export const WARLOCK = "warlock";

/** A battle, and the saved sheets its characters return to when it ends. */
export type Battle = {
  readonly session: BattleRuntimeSession;
  readonly sheets: readonly CharacterSheet[];
};

/** The tool with which a ChatGPT host takes a Reaction that lowers this. */
const REDUCTION_TOOLS = {
  attackDamageReduction: "reduce_attack_damage",
  attackRollReduction: "reduce_attack_roll",
  damageRollReduction: "reduce_damage_roll",
  fallDamageReduction: "reduce_fall_damage",
} as const;

const RequestRateRefusalSchema = Schema.Struct({
  details: Schema.Struct({
    code: Schema.Literal("PLAY_SESSION_LIMIT_EXCEEDED"),
    reason: Schema.Literal("requestRateExceeded"),
    retryAfterSeconds: Schema.Number.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
    ),
  }),
});

type LocalConnection = Awaited<ReturnType<typeof connected>>;
type ClientConnection = Pick<LocalConnection, "client" | "plays" | "close">;

/** A host that plays one battle through an MCP client. */
const dealt =
  (battle: Battle, game: (table: Table) => Promise<void>) =>
  async (table: Table): Promise<void> => {
    await table.deal(battle);
    await game(table);
  };

export class Table {
  readonly #surface: Surface;
  readonly #databasePath: string | undefined;
  readonly #applicationServices: McpApplicationServices | undefined;
  #connection: LocalConnection | ClientConnection;
  #playSessionId = "";
  #opensEveryGame = false;
  #waitsForRequestWindow = false;
  /** What a regular host is playing, which it names with each answer. */
  #subject: Json | undefined;

  private constructor(
    surface: Surface,
    connection: LocalConnection | ClientConnection,
    databasePath?: string,
    applicationServices?: McpApplicationServices,
  ) {
    this.#surface = surface;
    this.#connection = connection;
    this.#databasePath = databasePath;
    this.#applicationServices = applicationServices;
  }

  static async play(
    surface: Surface,
    battle: Battle,
    game: (table: Table) => Promise<void>,
  ): Promise<void> {
    await Table.open(surface, dealt(battle, game));
  }

  /** Plays on a server that saves each call's game, so it can be reopened. */
  static async playSaved(
    surface: Surface,
    battle: Battle,
    game: (table: Table) => Promise<void>,
  ): Promise<void> {
    await Table.openSaved(surface, dealt(battle, game));
  }

  /** Like `open`, on a server that saves each call's game, so it can be reopened. */
  static async openSaved(
    surface: Surface,
    game: (table: Table) => Promise<void>,
  ): Promise<void> {
    await inSavedPlayDirectory((databasePath) =>
      Table.open(surface, game, databasePath),
    );
  }

  /** Plays a game that starts with no battle, as a table starts from creation. */
  static async open(
    surface: Surface,
    game: (table: Table) => Promise<void>,
    databasePath?: string,
    applicationServices?: McpApplicationServices,
  ): Promise<void> {
    const connection = await connected(
      surface,
      databasePath,
      applicationServices,
    );
    const table = new Table(
      surface,
      connection,
      databasePath,
      applicationServices,
    );
    try {
      await table.#createPlaySession();
      await game(table);
    } finally {
      await table.#connection.close();
    }
  }

  /** Plays through an external host whose process the caller owns. */
  static async throughClient<A>(
    surface: Surface,
    client: Client,
    game: (table: Table) => Promise<A>,
    playSessionId?: string,
  ): Promise<A> {
    const table = new Table(surface, {
      client,
      plays: new PlayObserver(surface),
      close: () => client.close(),
    });
    if (playSessionId === undefined) await table.#createPlaySession();
    else
      table.#playSessionId =
        Schema.decodeUnknownSync(PlaySessionIdSchema)(playSessionId);
    return game(table);
  }

  async #createPlaySession(): Promise<void> {
    const { json } = await this.call("create_play_session", {});
    this.#playSessionId = Schema.decodeUnknownSync(
      Schema.Struct({ playSessionId: PlaySessionIdSchema }),
    )(json).playSessionId;
  }

  /** Puts a battle on the table, with the sheets of its characters. */
  async deal({ session, sheets }: Battle): Promise<void> {
    this.#connection.plays.prepared();
    const stored = await this.#run(({ sessionStore }) => {
      for (const sheet of sheets) {
        const { battleId } = session.state;
        sessionStore.characters.set({ tag: "inBattle", sheet, battleId });
      }
      return sessionStore.storeActiveBattle(session);
    });
    expect(Result.isSuccess(stored)).toBe(true);
  }

  /** Reaches into the game past the tools. */
  #run<A>(operation: (root: McpPlaySessionRoot) => A) {
    if (!("host" in this.#connection))
      throw new Error("This table plays through an external host.");
    return this.#connection.host.playSessions.run(
      Schema.decodeUnknownSync(PlaySessionIdSchema)(this.#playSessionId),
      this.#connection.requestIdentity,
      operation,
    );
  }

  /** Stops the server, and starts another that opens the saved game. */
  async reopen(): Promise<void> {
    if (this.#databasePath === undefined) throw new Error("Not a saved game.");
    await this.#connection.close();
    const { plays } = this.#connection;
    this.#connection = {
      ...(await connected(
        this.#surface,
        this.#databasePath,
        this.#applicationServices,
      )),
      plays,
    };
  }

  /** The client, and the play session its calls go to. */
  get connection(): {
    readonly client: Client;
    readonly playSessionId: string;
  } {
    return {
      client: this.#connection.client,
      playSessionId: this.#playSessionId,
    };
  }

  /**
   * From here on, the game that each call leads to has to open again. Both
   * surfaces save the same game, and each opening takes a second or more, so
   * only the regular one does it.
   */
  opensEveryGame(): void {
    this.#opensEveryGame = this.#surface === "regular";
  }

  /** Waits for the delay stated by the tool before repeating a rate-limited call. */
  waitsForRequestWindow(): void {
    this.#waitsForRequestWindow = true;
  }

  async call(name: string, args: Json) {
    let result = await this.#request(name, args);
    if (this.#waitsForRequestWindow && result.refused) {
      const limited = Schema.decodeUnknownOption(RequestRateRefusalSchema)(
        result.json,
      );
      if (Option.isSome(limited)) {
        await delay(limited.value.details.retryAfterSeconds * 1_000);
        result = await this.#request(name, args);
      }
    }
    // A server that saves each call's game checks it itself.
    if (
      this.#playSessionId !== "" &&
      this.#databasePath === undefined &&
      "host" in this.#connection
    )
      await this.#run((root) => expectSavedShape(root, name));
    if (this.#opensEveryGame)
      await this.#run((root) => expectSavedGameOpens(root, name));
    if (!result.refused)
      this.#connection.plays.answered(name, args, result.json);
    return result;
  }

  async #request(name: string, args: Json) {
    const result = Schema.decodeUnknownSync(
      Schema.Struct({
        isError: Schema.optionalKey(Schema.Boolean),
        content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
      }),
    )(
      await this.#connection.client.callTool({
        name,
        arguments:
          this.#playSessionId === ""
            ? args
            : { playSessionId: this.#playSessionId, ...args },
      }),
    );
    const [{ text }] = result.content;
    const json: unknown = JSON.parse(text);
    return { refused: result.isError === true, text, json };
  }

  /** Says which profiles of its claim the record's act has played. */
  actPlayed(unitId: string, profileIds: readonly string[]): void {
    this.#connection.plays.actPlayed(unitId, profileIds);
  }

  /** Says that the record's act needed a fact which no tool had asked for. */
  volunteered(unitId: string): void {
    this.#connection.plays.volunteered(unitId);
  }

  /** Puts a record that has no act of its own on record, by what it changes. */
  shows(difference: Difference): void {
    this.#connection.plays.shows(difference);
  }

  async played(name: string, args: Json): Promise<Played> {
    const { refused, text, json } = await this.call(name, args);
    if (refused) throw new Error(`${name}: ${text}`);
    return Schema.decodeUnknownSync(PlayedSchema)(json);
  }

  async acts() {
    const played = await this.played("discover_battle_acts", {});
    return (
      played.chatGptBattleOperations?.acts ??
      played.operation.result.envelope.frontier.acts ??
      []
    );
  }

  /** Sends an answer to an open question as this surface does. */
  async answer(replaySubject: Json | undefined, fill: Json): Promise<Played> {
    this.#subject = replaySubject ?? this.#subject;
    const { refused, text, json } = await this.tries(fill);
    if (refused) throw new Error(`answer: ${text}`);
    return Schema.decodeUnknownSync(PlayedSchema)(json);
  }

  /**
   * Sends an answer that may be wrong, and returns what the tools say to it.
   * A refusal that names a pending Reaction or interrupted window sends the
   * answer there.
   */
  async tries(fill: Json) {
    if (this.#surface === "chatgpt")
      return this.call("provide_battle_input", { fill });
    const sent = await this.call("fill_battle_hole", {
      subject: this.#subject,
      fill,
    });
    if (!sent.refused || !Schema.is(OtherSubjectPendingSchema)(sent.json))
      return sent;
    this.#subject = sent.json.operation.result.details.pendingSubject;
    return this.call("fill_battle_hole", { subject: this.#subject, fill });
  }

  /**
   * Takes the act and answers what it asks, until it is resolved or a Reaction
   * is offered.
   */
  async act(
    match: (act: typeof ActSchema.Type) => boolean,
    answers: readonly Answer[],
  ): Promise<Played> {
    const acts = await this.acts();
    const act = acts.find(match);
    if (act === undefined) {
      throw new Error(
        `Not among ${acts.map(({ summary }) => summary).join("; ")}`,
      );
    }
    const prepared = new PreparedAnswers(answers);
    const [ready] = act.readyCalls ?? [];
    if (this.#surface === "chatgpt") {
      if (ready === undefined) throw new Error(`${act.label} has no call.`);
      return this.#settle(
        await this.played(ready.tool, ready.arguments),
        prepared,
      );
    }
    this.#subject = act.subject;
    const { subject, initialHoles = [] } = act;
    return this.#settle(
      initialHoles.length === 0
        ? await this.played("resolve_battle_act", { subject })
        : await this.answer(subject, prepared.to(initialHoles)),
      prepared,
    );
  }

  settle(started: Played, answers: readonly Answer[]): Promise<Played> {
    return this.#settle(started, new PreparedAnswers(answers));
  }

  /** Fails if something that the play prepared to say wasn't asked. */
  async #settle(started: Played, prepared: PreparedAnswers): Promise<Played> {
    const played = await this.#answers(started, prepared);
    prepared.expectAllAsked();
    return played;
  }

  /** Answers the questions until the act is resolved or a Reaction is offered. */
  async #answers(started: Played, prepared: PreparedAnswers): Promise<Played> {
    let played = started;
    let lastStep = "";
    for (;;) {
      const { envelope, result } = played.operation.result;
      const { frontier } = envelope;
      if (result?.tag === "invalid") throw new Error(JSON.stringify(result));
      if (frontier.kind !== "holes") return played;
      const fill = prepared.to(frontier.holes ?? []);
      const step = JSON.stringify([frontier.holes, fill]);
      if (step === lastStep) throw new Error(`Asked again after ${step}`);
      lastStep = step;
      played = await this.answer(frontier.replaySubject, fill);
    }
  }

  /** Takes the first Reaction of this kind that is offered. */
  async react(
    offered: Played,
    command: string,
    answers: readonly Answer[],
  ): Promise<Played> {
    const { decisionHole, choices, replaySubject } =
      offered.operation.result.envelope.frontier;
    const subject = choices
      ?.map(({ choice }) => choice?.subject)
      .find((candidate) => candidate?.command === command);
    if (decisionHole === undefined || subject === undefined) {
      throw new Error(`${command} isn't offered.`);
    }
    const {
      tag: _tag,
      actorId: _actorId,
      reactorId,
      readiedSpellCasterId,
      readiedMovementActorId,
      targetId,
      distanceFeet: _distanceFeet,
      command: kind,
      ...selection
    } = subject;
    const fill = {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId:
          reactorId ?? readiedSpellCasterId ?? readiedMovementActorId,
        choice:
          kind === "castTriggeredReactionSpell" ||
          kind === "releaseReadiedSpell"
            ? { kind, procedureRef: selection.procedureRef, fills: [] }
            : kind === "releaseReadiedMovement"
              ? { kind, fills: [] }
              : kind === "releaseReadiedAttack"
                ? {
                    kind,
                    targetId,
                    procedureRef: selection.procedureRef,
                    fills: [],
                  }
                : { kind, selection, fills: [] },
      },
    };
    const ready = offered.chatGptBattleOperations?.readyCalls?.find((call) =>
      Schema.is(TakesReactionSchema)(call.arguments)
        ? call.arguments.fill.value.choice.kind === command
        : false,
    );
    return this.settle(
      this.#surface === "chatgpt"
        ? await this.played(ready?.tool ?? "attack", ready?.arguments ?? {})
        : await this.answer(replaySubject, fill),
      answers,
    );
  }

  /**
   * A creature lowers the attack's damage or its roll, or the damage of its
   * fall, with its Reaction, by these dice.
   */
  async reduces(
    offered: Played,
    modifierKind: keyof typeof REDUCTION_TOOLS,
    responderId: string,
    results: readonly number[],
    answers: readonly Answer[],
  ): Promise<Played> {
    const { decisionHole, choices, replaySubject } =
      offered.operation.result.envelope.frontier;
    const choice = choices
      ?.map((offer) => offer.choice)
      .find((candidate) => candidate?.modifier?.kind === modifierKind);
    if (decisionHole === undefined || choice?.modifier === undefined)
      throw new Error(`No ${modifierKind} is offered.`);
    const fill = {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: choice.modifier.procedureRef,
          modifierKind,
          fills: (choice.initialHoles ?? []).map(({ kind, holeId }) => ({
            kind,
            holeId,
            value: [{ results }],
          })),
        },
      },
    };
    return this.settle(
      this.#surface === "chatgpt"
        ? await this.played(REDUCTION_TOOLS[modifierKind], { fill })
        : await this.answer(replaySubject, fill),
      answers,
    );
  }

  /**
   * Nobody takes the Reactions to the attack, and the table answers what
   * follows, until another creature is offered its Opportunity Attack.
   */
  async passes(offered: Played, answers: readonly Answer[]): Promise<Played> {
    const prepared = new PreparedAnswers(answers);
    let played = offered;
    while (isPassable(played))
      played = await this.#answers(
        await declines(this, this.#surface, played),
        prepared,
      );
    prepared.expectAllAsked();
    return played;
  }

  /** Nobody takes the one Reaction that is offered, and the table answers what follows. */
  async passesOnce(
    offered: Played,
    answers: readonly Answer[],
  ): Promise<Played> {
    return this.settle(await declines(this, this.#surface, offered), answers);
  }

  /** This creature doesn't take the Reaction that is offered. */
  declinesFor(offered: Played, responderId: string): Promise<Played> {
    return declines(this, this.#surface, offered, responderId);
  }

  async endTurn(): Promise<void> {
    await this.act(({ label }) => label === "End Turn", []);
  }

  /** The table can go on: this turn ends, and then the battle does. */
  async goesOn(): Promise<void> {
    await this.endTurn();
    const { refused, text } = await this.call("end_battle", {});
    if (refused) throw new Error(`end_battle: ${text}`);
  }
}

/** The answers a play prepared, and which of them a question asked for. */
export const casts =
  (spell: string) =>
  ({ label, summary }: typeof ActSchema.Type): boolean =>
    `${label} ${summary}`.includes(spell);

/** Whether the creature still has its Reaction. */
export const reactionIsAvailable = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.reactionAvailable;

/** The creature's Hit Points. */
export const hitPointsOf = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.hp;

export const offeredCommands = (played: Played): readonly unknown[] =>
  (played.operation.result.envelope.frontier.choices ?? []).map(
    ({ choice }) => choice?.subject?.command,
  );

/** What of the character's own the battle can spend: its limited uses and Heroic Inspiration. */
export const spendableOf = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.origin;
