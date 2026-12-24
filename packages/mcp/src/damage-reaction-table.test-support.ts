// A host that plays a battle in which creatures react to damage, through an MCP
// client on either surface.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { type BattleRuntimeSession } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { Result, Schema } from "effect";
import { expect } from "vitest";
import { createMcpApplicationServices } from "./composition-root.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";

export const SURFACES = ["regular", "chatgpt"] as const;
type Surface = (typeof SURFACES)[number];
export type Json = Readonly<Record<string, unknown>>;

const LOCAL_HOST = { tag: "localProcess" } as const;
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

export const JsonSchema = Schema.Record(Schema.String, Schema.Unknown);
const ReadyCallSchema = Schema.Struct({
  tool: Schema.String,
  arguments: JsonSchema,
});
const ActSchema = Schema.Struct({
  label: Schema.String,
  summary: Schema.String,
  subject: Schema.optionalKey(JsonSchema),
  initialHoles: Schema.optionalKey(Schema.Array(JsonSchema)),
  readyCalls: Schema.optionalKey(Schema.Array(ReadyCallSchema)),
});
const PlayedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          kind: Schema.String,
          acts: Schema.optionalKey(Schema.Array(ActSchema)),
          replaySubject: Schema.optionalKey(JsonSchema),
          holes: Schema.optionalKey(Schema.Array(JsonSchema)),
          decisionHole: Schema.optionalKey(
            Schema.Struct({
              holeId: Schema.String,
              trigger: Schema.String,
              eligibleResponders: Schema.Array(Schema.String),
            }),
          ),
          choices: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                choice: Schema.optionalKey(
                  Schema.Struct({
                    subject: Schema.optionalKey(JsonSchema),
                    modifier: Schema.optionalKey(JsonSchema),
                    initialHoles: Schema.optionalKey(Schema.Array(JsonSchema)),
                  }),
                ),
              }),
            ),
          ),
        }),
        checkpoint: Schema.Struct({
          currentActorId: Schema.String,
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              hp: Schema.Number,
              reactionAvailable: Schema.Boolean,
              movement: Schema.Struct({ speedFeet: Schema.Number }),
              origin: Schema.Struct({
                heroicInspiration: Schema.optionalKey(
                  Schema.Struct({ tag: Schema.String }),
                ),
                resources: Schema.optionalKey(Schema.Array(JsonSchema)),
              }),
            }),
          ),
          turn: Schema.Struct({
            weaponMasteryCleaveAttackersUsedThisTurn: Schema.Array(
              Schema.String,
            ),
            huntersPreyHordeBreakerUsedThisTurn: Schema.Array(JsonSchema),
          }),
        }),
      }),
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      acts: Schema.optionalKey(Schema.Array(ActSchema)),
      readyCalls: Schema.optionalKey(Schema.Array(ReadyCallSchema)),
    }),
  ),
});
type Played = typeof PlayedSchema.Type;
/** What the table answers to a question, or nothing if it isn't asked that. */
export type Answer = (hole: Json) => Json | undefined;

const TakesReactionSchema = Schema.Struct({
  fill: Schema.Struct({
    value: Schema.Struct({ choice: Schema.Struct({ kind: Schema.String }) }),
  }),
});

const OtherSubjectPendingSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ pendingSubject: JsonSchema }),
    }),
  }),
});

/** A battle, and the saved sheets its characters return to when it ends. */
export type Battle = {
  readonly session: BattleRuntimeSession;
  readonly sheets: readonly CharacterSheet[];
};

const ATTACK_REDUCTION = "attackDamageReduction";

/** A host that plays one battle through an MCP client. */
export class Table {
  readonly #surface: Surface;
  readonly #client: Client;
  #playSessionId = "";
  /** What a regular host is playing, which it names with each answer. */
  #subject: Json | undefined;

  private constructor(surface: Surface, client: Client) {
    this.#surface = surface;
    this.#client = client;
  }

  static async play(
    surface: Surface,
    { session, sheets }: Battle,
    game: (table: Table) => Promise<void>,
  ): Promise<void> {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const host = createDndMcpProtocolServer(
      createMcpApplicationServices(),
      undefined,
      { toolSurface: surface, requestIdentity: LOCAL_HOST },
    );
    const client = new Client({ name: "retaliation", version: "0.1.0" });
    await host.server.connect(serverTransport);
    await client.connect(clientTransport);
    const table = new Table(surface, client);
    try {
      const { json } = await table.call("create_play_session", {});
      table.#playSessionId = Schema.decodeUnknownSync(
        Schema.Struct({ playSessionId: PlaySessionIdSchema }),
      )(json).playSessionId;
      const dealt = await host.playSessions.run(
        Schema.decodeUnknownSync(PlaySessionIdSchema)(table.#playSessionId),
        LOCAL_HOST,
        ({ sessionStore }) => {
          for (const sheet of sheets) {
            const { battleId } = session.state;
            sessionStore.characters.set({ tag: "inBattle", sheet, battleId });
          }
          return sessionStore.storeActiveBattle(session);
        },
      );
      expect(Result.isSuccess(dealt)).toBe(true);
      await game(table);
    } finally {
      await client.close();
      await host.server.close();
    }
  }

  async call(name: string, args: Json) {
    const result = Schema.decodeUnknownSync(
      Schema.Struct({
        isError: Schema.optionalKey(Schema.Boolean),
        content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
      }),
    )(
      await this.#client.callTool({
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
    const [ready] = act.readyCalls ?? [];
    if (this.#surface === "chatgpt") {
      if (ready === undefined) throw new Error(`${act.label} has no call.`);
      return this.settle(
        await this.played(ready.tool, ready.arguments),
        answers,
      );
    }
    this.#subject = act.subject;
    const { subject, initialHoles = [] } = act;
    return this.settle(
      initialHoles.length === 0
        ? await this.played("resolve_battle_act", { subject })
        : await this.answer(subject, answered(initialHoles, answers)),
      answers,
    );
  }

  async settle(started: Played, answers: readonly Answer[]): Promise<Played> {
    let played = started;
    for (;;) {
      const { envelope, result } = played.operation.result;
      const { frontier } = envelope;
      if (result?.tag === "invalid") throw new Error(JSON.stringify(result));
      if (frontier.kind !== "holes") return played;
      played = await this.answer(
        frontier.replaySubject,
        answered(frontier.holes ?? [], answers),
      );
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
      targetId: _targetId,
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

  /** The creature hit lowers the damage with its Reaction, by these dice. */
  async reducesDamage(
    offered: Played,
    responderId: string,
    results: readonly number[],
    answers: readonly Answer[],
  ): Promise<Played> {
    const { decisionHole, choices, replaySubject } =
      offered.operation.result.envelope.frontier;
    const choice = choices
      ?.map((offer) => offer.choice)
      .find((candidate) => candidate?.modifier?.kind === ATTACK_REDUCTION);
    if (decisionHole === undefined || choice?.modifier === undefined)
      throw new Error("No damage reduction is offered.");
    const fill = {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: choice.modifier.procedureRef,
          modifierKind: ATTACK_REDUCTION,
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
        ? await this.played("reduce_attack_damage", { fill })
        : await this.answer(replaySubject, fill),
      answers,
    );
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

function answered(holes: readonly Json[], answers: readonly Answer[]): Json {
  for (const hole of holes) {
    for (const answer of answers) {
      const fill = answer(hole);
      if (fill !== undefined) {
        return { kind: hole.kind, holeId: hole.holeId, ...fill };
      }
    }
  }
  throw new Error(`Nobody answers ${JSON.stringify(holes)}`);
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
