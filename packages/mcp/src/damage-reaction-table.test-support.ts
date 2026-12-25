// A host that plays a battle in which creatures react to damage, through an MCP
// client on either surface.
import { type BattleRuntimeSession } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { Result, Schema } from "effect";
import { expect } from "vitest";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import {
  ActSchema,
  OtherSubjectPendingSchema,
  PlayedSchema,
  TakesReactionSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { expectSavedShape } from "./saved-game-shape.test-support.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import { connected, type Surface } from "./surface-connection.test-support.ts";
import type { Difference } from "./table-plays.test-support.ts";

export { SURFACES } from "./surface-connection.test-support.ts";
export type Json = Readonly<Record<string, unknown>>;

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

/** What the table answers to a question, or nothing if it isn't asked that. */
export type Answer = {
  (hole: Json): Json | undefined;
  /** Whether it still waits for its question. By default, until it is used once. */
  readonly isWaiting?: () => boolean;
};

/** An answer to a question that needn't come. */
export const ifAsked = (answer: Answer): Answer =>
  Object.assign((hole: Json) => answer(hole), { isWaiting: () => false });

/** A battle, and the saved sheets its characters return to when it ends. */
export type Battle = {
  readonly session: BattleRuntimeSession;
  readonly sheets: readonly CharacterSheet[];
};

/** The tool with which a ChatGPT host takes a Reaction that lowers this. */
const REDUCTION_TOOLS = {
  attackDamageReduction: "reduce_attack_damage",
  attackRollReduction: "reduce_attack_roll",
} as const;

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
  #connection: Awaited<ReturnType<typeof connected>>;
  #playSessionId = "";
  /** What a regular host is playing, which it names with each answer. */
  #subject: Json | undefined;
  #failsOnUnaskedAnswers = false;

  private constructor(
    surface: Surface,
    connection: Awaited<ReturnType<typeof connected>>,
    databasePath?: string,
  ) {
    this.#surface = surface;
    this.#connection = connection;
    this.#databasePath = databasePath;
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
  ): Promise<void> {
    const connection = await connected(surface, databasePath);
    const table = new Table(surface, connection, databasePath);
    try {
      await table.#createPlaySession();
      await game(table);
    } finally {
      await table.#connection.close();
    }
  }

  async #createPlaySession(): Promise<void> {
    const { json } = await this.call("create_play_session", {});
    this.#playSessionId = Schema.decodeUnknownSync(
      Schema.Struct({ playSessionId: PlaySessionIdSchema }),
    )(json).playSessionId;
  }

  /**
   * From now on, an answer that a play prepared and no question asks for fails
   * the play. New plays call this first.
   */
  failOnUnaskedAnswers(): void {
    this.#failsOnUnaskedAnswers = true;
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
      ...(await connected(this.#surface, this.#databasePath)),
      plays,
    };
  }

  async call(name: string, args: Json) {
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
    // A server that saves each call's game checks it itself.
    if (this.#playSessionId !== "" && this.#databasePath === undefined)
      await this.#run((root) => expectSavedShape(root, name));
    const [{ text }] = result.content;
    const json: unknown = JSON.parse(text);
    const refused = result.isError === true;
    if (!refused) this.#connection.plays.answered(name, args, json);
    return { refused, text, json };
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
    if (this.#surface === "chatgpt")
      return this.played("provide_battle_input", { fill });
    const subject = replaySubject ?? this.#subject;
    this.#subject = subject;
    const { refused, json } = await this.call("fill_battle_hole", {
      subject,
      fill,
    });
    // A window of what a finished Reaction interrupted: the refusal names it.
    if (refused && Schema.is(OtherSubjectPendingSchema)(json))
      this.#subject = json.operation.result.details.pendingSubject;
    return refused
      ? this.played("fill_battle_hole", { subject: this.#subject, fill })
      : Schema.decodeUnknownSync(PlayedSchema)(json);
  }

  /** Sends an answer that may be wrong, and returns what the tools say to it. */
  async tries(fill: Json) {
    return this.#surface === "chatgpt"
      ? this.call("provide_battle_input", { fill })
      : this.call("fill_battle_hole", { subject: this.#subject, fill });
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

  async #settle(started: Played, prepared: PreparedAnswers): Promise<Played> {
    let played = started;
    let lastStep = "";
    for (;;) {
      const { envelope, result } = played.operation.result;
      const { frontier } = envelope;
      if (result?.tag === "invalid") throw new Error(JSON.stringify(result));
      if (frontier.kind !== "holes") {
        if (this.#failsOnUnaskedAnswers) prepared.expectAllAsked();
        return played;
      }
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
        responderId: reactorId ?? readiedSpellCasterId,
        choice:
          kind === "castTriggeredReactionSpell" ||
          kind === "releaseReadiedSpell"
            ? { kind, procedureRef: selection.procedureRef, fills: [] }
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
   * A creature lowers the attack's damage or its roll with its Reaction, by
   * these dice.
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
    const { decisionHole, replaySubject } =
      offered.operation.result.envelope.frontier;
    if (
      decisionHole === undefined ||
      decisionHole.trigger === "opportunityAttack"
    )
      return offered;
    const fill = {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "decline",
        responderId: decisionHole.eligibleResponders[0],
      },
    };
    const declined =
      this.#surface === "chatgpt"
        ? await this.played("decline_reaction", { fill })
        : await this.answer(replaySubject, fill);
    return this.passes(await this.settle(declined, answers), answers);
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
class PreparedAnswers {
  readonly #answers: readonly Answer[];
  readonly #used = new Set<Answer>();
  readonly #asked: unknown[] = [];

  constructor(answers: readonly Answer[]) {
    this.#answers = answers;
  }

  to(holes: readonly Json[]): Json {
    for (const hole of holes) {
      for (const answer of this.#answers) {
        const fill = answer(hole);
        if (fill !== undefined) {
          this.#used.add(answer);
          this.#asked.push(hole.kind);
          return { kind: hole.kind, holeId: hole.holeId, ...fill };
        }
      }
    }
    throw new Error(`Nobody answers ${JSON.stringify(holes)}`);
  }

  expectAllAsked(): void {
    const unasked = this.#answers.flatMap((answer, index) =>
      (answer.isWaiting?.() ?? !this.#used.has(answer)) ? [index + 1] : [],
    );
    if (unasked.length > 0)
      throw new Error(
        `Nobody asked for answer ${unasked.join(", ")} of ${this.#answers.length}, only for ${this.#asked.join(", ")}`,
      );
  }
}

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
