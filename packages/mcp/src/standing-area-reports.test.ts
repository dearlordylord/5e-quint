import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { combatantId, type BattleRuntimeSession } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Result, Schema } from "effect";
import { describe, expect, it } from "vitest";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "../../battle-runtime/src/unit-profile-admission.test-support.ts";
import {
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import { EndBattleOutputSchema } from "./battle-tool-output.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { BattleActionCancellationGuidanceSchema } from "./battle-action-cancellation-guidance.ts";
import { decodePrincipalId } from "./play-session-access.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";

const SURFACES = ["regular", "chatgpt"] as const;
type Surface = (typeof SURFACES)[number];
type Json = Readonly<Record<string, unknown>>;

const SAVING_HOST = {
  tag: "authenticated",
  principalId: Result.getOrThrow(decodePrincipalId("principal:areas")),
} as const;

const LOCAL_HOST = { tag: "localProcess" } as const;

const HoleSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
});
const OfferSchema = Schema.Struct({
  label: Schema.String,
  summary: Schema.String,
  subject: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
  initialHoles: Schema.optionalKey(Schema.Array(HoleSchema)),
  otherActorIds: Schema.optionalKey(Schema.Array(Schema.String)),
  readyCalls: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        tool: Schema.String,
        arguments: Schema.Struct({ actKey: Schema.String }),
      }),
    ),
  ),
});
type Offer = typeof OfferSchema.Type;
const BattleSchema = Schema.Struct({
  frontier: Schema.Struct({
    acts: Schema.optionalKey(Schema.Array(OfferSchema)),
    holes: Schema.optionalKey(Schema.Array(HoleSchema)),
  }),
  checkpoint: Schema.Struct({
    combatants: Schema.Array(
      Schema.Struct({ combatantId: Schema.String, hp: Schema.Number }),
    ),
  }),
});
// Only the ChatGPT surface adds `chatGptBattleOperations`, and with it what its
// host acts on.
const PlayedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: BattleSchema,
      actionCancellation: Schema.optionalKey(
        BattleActionCancellationGuidanceSchema,
      ),
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          reason: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      acts: Schema.optionalKey(Schema.Array(OfferSchema)),
      cancellation: Schema.optionalKey(BattleActionCancellationGuidanceSchema),
    }),
  ),
});
const ToolResultSchema = Schema.Struct({
  isError: Schema.optionalKey(Schema.Boolean),
  content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
});

/** A server that saves its sessions there, or one that keeps them in memory. */
async function connect(surface: Surface, databasePath: string | null) {
  const services = createMcpApplicationServices();
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const repository =
    databasePath === null
      ? undefined
      : Result.getOrThrow(
          openSqlitePlaySessionRepository(databasePath, services),
        );
  const host =
    repository === undefined
      ? createDndMcpProtocolServer(services, undefined, {
          toolSurface: surface,
          requestIdentity: LOCAL_HOST,
        })
      : createDndMcpProtocolServer(services, undefined, {
          toolSurface: surface,
          requestIdentity: SAVING_HOST,
          playSessionRepository: repository,
        });
  const client = new Client({ name: "standing-areas", version: "0.1.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    playSessions: host.playSessions,
    close: async () => {
      await client.close();
      await host.server.close();
      repository?.close();
    },
  };
}

/** A host that plays one battle through an MCP client. */
class Table {
  readonly #surface: Surface;
  readonly #databasePath: string | null;
  #live: Awaited<ReturnType<typeof connect>>;
  #playSessionId = "";

  private constructor(
    surface: Surface,
    databasePath: string | null,
    live: Awaited<ReturnType<typeof connect>>,
  ) {
    this.#surface = surface;
    this.#databasePath = databasePath;
    this.#live = live;
  }

  static async #open(
    surface: Surface,
    databasePath: string | null,
    game: (table: Table) => Promise<void>,
  ): Promise<void> {
    const table = new Table(
      surface,
      databasePath,
      await connect(surface, databasePath),
    );
    try {
      const { json } = await table.call("create_play_session", {});
      table.#playSessionId = Schema.decodeUnknownSync(
        Schema.Struct({ playSessionId: PlaySessionIdSchema }),
      )(json).playSessionId;
      await game(table);
    } finally {
      await table.#live.close();
    }
  }

  /** A saved game of these monsters, in this Initiative order. */
  static async withMonsters(
    surface: Surface,
    monsters: readonly (readonly [combatantId: string, statBlockId: string])[],
    game: (table: Table) => Promise<void>,
  ): Promise<void> {
    const directory = await mkdtemp(join(tmpdir(), "standing-areas-"));
    try {
      await Table.#open(
        surface,
        join(directory, "play.sqlite"),
        async (table) => {
          await table.played("start_battle", {
            battleId: "standing-areas",
            initiativeMode: "direct",
            companionAdmissions: [],
            initialCombatants: monsters.map(([id, statBlockId], index) => ({
              kind: "statBlock",
              ammunitionStocks: [],
              statBlockId,
              combatantId: id,
              initiative: 20 - index,
              admissionSource: { kind: "encounterParticipant" },
            })),
          });
          await game(table);
        },
      );
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  }

  /** A game that starts in this battle, which only a server in memory takes. */
  static async withBattle(
    surface: Surface,
    session: BattleRuntimeSession,
    game: (table: Table) => Promise<void>,
    sheets: readonly CharacterSheet[] = [],
  ): Promise<void> {
    await Table.#open(surface, null, async (table) => {
      const dealt = await table.#live.playSessions.run(
        Schema.decodeUnknownSync(PlaySessionIdSchema)(table.#playSessionId),
        LOCAL_HOST,
        (root) => {
          for (const sheet of sheets) {
            root.sessionStore.characters.set({
              tag: "inBattle",
              sheet,
              battleId: session.state.battleId,
            });
          }
          return root.sessionStore.storeActiveBattle(session);
        },
      );
      expect(Result.isSuccess(dealt)).toBe(true);
      await game(table);
    });
  }

  async call(name: string, args: Json) {
    const result = Schema.decodeUnknownSync(ToolResultSchema)(
      await this.#live.client.callTool({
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

  async played(name: string, args: Json) {
    const { refused, text, json } = await this.call(name, args);
    if (refused) throw new Error(`${name}: ${text}`);
    return Schema.decodeUnknownSync(PlayedSchema)(json);
  }

  /** Closes the server and opens a new one on what it saved. */
  async restart(): Promise<void> {
    await this.#live.close();
    this.#live = await connect(this.#surface, this.#databasePath);
  }

  async offers(): Promise<readonly Offer[]> {
    const played = await this.played("discover_battle_acts", {});
    return (
      played.chatGptBattleOperations?.acts ??
      played.operation.result.envelope.frontier.acts?.flatMap(eachReport) ??
      []
    );
  }

  /** What the host is offered about this creature and this spell's area. */
  async reports(spell: string, creature: string): Promise<readonly string[]> {
    return (await this.offers())
      .map(({ label }) => label)
      .filter((label) => label.includes(spell) && label.includes(creature));
  }

  async offer(label: string): Promise<Offer> {
    const offers = await this.offers();
    const offer = offers.find((candidate) => candidate.label === label);
    if (offer === undefined) {
      const labels = offers.map((candidate) => candidate.label).join("; ");
      throw new Error(`${label} isn't among ${labels}.`);
    }
    return offer;
  }

  /** Starts an offer as its surface does; `facts` join the regular subject. */
  start(
    { subject, initialHoles, readyCalls }: Offer,
    answers: Json,
    facts: Json = {},
  ) {
    const [ready] = readyCalls ?? [];
    if (ready !== undefined) {
      return this.call(ready.tool, ready.arguments);
    }
    const [hole] = initialHoles ?? [];
    if (hole === undefined) throw new Error("The act asks for nothing.");
    return this.call("fill_battle_hole", {
      subject: { ...subject, ...facts },
      fill: { ...pick(hole), value: answers[hole.kind] },
    });
  }

  /** Answers whatever a started offer still asks, by the kind of its input. */
  async finish(
    offer: Offer,
    started: Awaited<ReturnType<Table["call"]>>,
    answers: Json,
    facts: Json = {},
  ): Promise<void> {
    let step = started;
    for (;;) {
      const played = step.refused
        ? undefined
        : Schema.decodeUnknownSync(PlayedSchema)(step.json).operation.result;
      if (played?.result?.tag === "resolved") return;
      const [hole] = played?.envelope.frontier.holes ?? [];
      if (played?.result?.tag !== "needsHoles" || hole === undefined) {
        throw new Error(`${offer.label}: ${step.text}`);
      }
      const fill = { ...pick(hole), value: answers[hole.kind] };
      step =
        this.#surface === "chatgpt"
          ? await this.call("provide_battle_input", { fill })
          : await this.call("fill_battle_hole", {
              subject: { ...offer.subject, ...facts },
              fill,
            });
    }
  }

  async act(label: string, answers: Json, facts: Json = {}): Promise<void> {
    const offer = await this.offer(label);
    const started = await this.start(offer, answers, facts);
    await this.finish(offer, started, answers, facts);
  }

  async endTurn(actorId: string): Promise<void> {
    if (this.#surface === "chatgpt") {
      const [ready] = (await this.offer("End Turn")).readyCalls ?? [];
      await this.played("end_turn", { ...ready?.arguments });
      return;
    }
    await this.played("end_turn", { actorId });
  }

  async cancel(): Promise<void> {
    const state = await this.played("read_battle_state", {});
    const cancellation =
      state.chatGptBattleOperations?.cancellation ??
      state.operation.result.actionCancellation;
    if (cancellation?.kind !== "available") {
      throw new Error(
        `The pending action cannot be cancelled: ${JSON.stringify(cancellation)}`,
      );
    }
    const cancelled = await this.call(
      cancellation.tool,
      cancellation.arguments,
    );
    expect(cancelled.refused, cancelled.text).toBe(false);
    expect(cancelled.text).toContain("battleActionCancelled");
  }

  async hp(id: string): Promise<number | undefined> {
    const { envelope } = (await this.played("discover_battle_acts", {}))
      .operation.result;
    return envelope.checkpoint.combatants.find(
      ({ combatantId: candidate }) => candidate === id,
    )?.hp;
  }
}

const FOR_ANOTHER_CREATURE =
  "To report one of otherActorIds instead, send its id as the subject's actorId and as targetId in a saving throw's outcome; leave effectRef and holeId as they are.";

/** The act for its own creature and for each of the others it is open for. */
function eachReport(offer: Offer): readonly Offer[] {
  const { otherActorIds = [], label, summary, subject } = offer;
  return [
    offer,
    ...otherActorIds.map((actorId) => ({
      ...offer,
      label: label.replaceAll(String(subject?.actorId), actorId),
      summary: summary.replaceAll(String(subject?.actorId), actorId),
      subject: { ...subject, actorId },
    })),
  ];
}

/** The one input a call left open. */
function askedBy({ json }: Awaited<ReturnType<Table["call"]>>) {
  const { envelope } =
    Schema.decodeUnknownSync(PlayedSchema)(json).operation.result;
  const [hole] = envelope.frontier.holes ?? [];
  if (hole === undefined) throw new Error("Nothing is asked.");
  return pick(hole);
}

function pick({ kind, holeId }: typeof HoleSchema.Type) {
  return { kind, holeId };
}

const failsSave = (targetId: string) => ({
  outcomes: [{ targetId, succeeded: false, withoutRoll: true }],
});
const rolls = (...results: readonly number[]) => [{ results }];
const wall = (areaId: string) => ({
  spellAreaChoice: {
    kind: "anchoredPointOriginWallArea",
    areaId,
    originAnchor: { kind: "tableSelectedPoint" },
  },
});
const seenSpace = (areaId: string) => ({
  spellAreaChoice: {
    kind: "unoccupiedSpaceOriginEmanationArea",
    areaId,
    casterSightFacts: POINT_IN_PLAIN_VIEW,
  },
});

const CASTER = "unit-profile-spell-caster";
const TARGET = "unit-profile-spell-target";
const BYSTANDER = "bystander";
const HERO_HP = 100;

function heroCasts(
  spellId: string,
  spellLevel: 2 | 3 | 4,
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel, count: 1 }],
    targetHp: HERO_HP,
    targetMaxHp: HERO_HP,
    extraTargetIds: [combatantId(BYSTANDER)],
    extraTargetHp: HERO_HP,
    extraTargetMaxHp: HERO_HP,
  });
}

/** These characters have sheets to return to when their battle ends. */
function standingAreaBattle(spellId: string) {
  return battleOf({
    battleIdText: `battle:later-start-${spellId}`,
    characters: [
      {
        id: CASTER,
        initiative: 20,
        build: levelFiveWizardBuild({ preparedSpells: [unitId(spellId)] }),
      },
      { id: TARGET, initiative: 10, build: legalFighterBuild(5) },
      { id: BYSTANDER, initiative: 5, build: legalFighterBuild(5) },
    ].map(({ id, ...character }) =>
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: combatantId(id),
        ...character,
      }),
    ),
    monsters: [],
  });
}

const insectPlague = (creatures: number) =>
  goblinsAndCaster("insect_plague", 5, creatures);
const wallOfFire = () => goblinsAndCaster("wall_of_fire", 4, 4);

/** The caster, its target and goblins from goblin-10 on. */
function goblinsAndCaster(
  spellId: string,
  spellLevel: 4 | 5,
  creatures: number,
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel, count: 1 }],
    targetHp: HERO_HP,
    targetMaxHp: HERO_HP,
    extraTargetIds: Array.from({ length: creatures - 2 }, (_, index) =>
      combatantId(`goblin-${index + 10}`),
    ),
    extraTargetHp: HERO_HP,
    extraTargetMaxHp: HERO_HP,
  });
}
const LOCUSTS = {
  spellAreaChoice: {
    kind: "anchoredPointOriginSphereArea",
    areaId: "locusts",
    originAnchor: { kind: "tableSelectedPoint" },
  },
};

describe.each(SURFACES)("standing areas on the %s surface", (surface) => {
  it.each([
    ["web", "Web", "pointOriginCubeArea"],
    ["sleet_storm", "Sleet Storm", "anchoredPointOriginCylinderArea"],
    ["stinking_cloud", "Stinking Cloud", "anchoredPointOriginSphereArea"],
  ] as const)(
    "%s waits for a later turn's start and plays to end_battle",
    async (spellId, name, kind) => {
      const { session, sheets } = standingAreaBattle(spellId);
      await Table.withBattle(
        surface,
        session,
        async (table) => {
          await table.act(name, {
            spellAreaChoice: {
              kind,
              areaId: "later-start",
              originAnchor: { kind: "tableSelectedPoint" },
            },
          });
          const reports = await table.reports(name, CASTER);
          expect(reports).toEqual(
            spellId === "stinking_cloud" ? [] : [`${CASTER} Enters ${name}`],
          );
          const offers = await table.offers();
          expect(
            new Set(offers.map(({ label, summary }) => `${label}:${summary}`))
              .size,
          ).toBe(offers.length);
          await table.endTurn(CASTER);
          const label = `${TARGET} Starts Its Turn in ${name}`;
          const offer = await table.offer(label);
          const answers = {
            savingThrowOutcome: {
              outcomes: [
                { targetId: TARGET, succeeded: true, withoutRoll: true },
              ],
            },
          };
          const wrong = {
            savingThrowOutcome: {
              outcomes: [
                { targetId: BYSTANDER, succeeded: true, withoutRoll: true },
              ],
            },
          };
          const started = await table.start(offer, wrong);
          if (surface === "chatgpt") {
            const rejected = await table.call("provide_battle_input", {
              fill: { ...askedBy(started), value: wrong.savingThrowOutcome },
            });
            expect(
              Schema.decodeUnknownSync(PlayedSchema)(rejected.json).operation
                .result.result,
              rejected.text,
            ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
          } else {
            expect(
              Schema.decodeUnknownSync(PlayedSchema)(started.json).operation
                .result.result,
              started.text,
            ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
          }
          await table.cancel();
          await table.act(label, answers);
          expect(await table.reports(name, TARGET)).toEqual([]);
          await table.endTurn(TARGET);
          await table.endTurn(BYSTANDER);
          expect(await table.reports(name, CASTER)).toContain(
            `${CASTER} Starts Its Turn in ${name}`,
          );
          await table.act(`${CASTER} Starts Its Turn in ${name}`, {
            savingThrowOutcome: {
              outcomes: [
                { targetId: CASTER, succeeded: true, withoutRoll: true },
              ],
            },
          });
          const ended = await table.call("end_battle", {});
          expect(ended.refused, ended.text).toBe(false);
          expect(
            Schema.decodeUnknownSync(
              Schema.Struct({
                operation: Schema.Struct({ result: EndBattleOutputSchema }),
              }),
            )(ended.json).operation.result,
          ).toMatchObject({
            endedBattleId: session.state.battleId,
            session: { battleState: { tag: "none" } },
          });
        },
        sheets,
      );
    },
  );

  // SRD 5.2.1 "Wall of Fire"; ASSUMPTIONS.md A152. The Efreeti's is level 7: 8d8.
  it("Wall of Fire burns as it appears, on entry and at the end of a turn, and nobody the table doesn't name", async () => {
    const eightDice = { rolledDice: rolls(2, 2, 2, 2, 2, 2, 2, 2) };
    await Table.withMonsters(
      surface,
      [
        ["efreeti", "stat_block_efreeti"],
        ["ogre", "stat_block_ogre"],
        ["troll", "stat_block_troll"],
      ],
      async (table) => {
        const [ogreHp, trollHp] = [
          Number(await table.hp("ogre")),
          await table.hp("troll"),
        ];
        await table.act("Wall of Fire", wall("fire"));
        await table.restart();

        // The caster's turn: the save as the wall appears, asked across a restart.
        const burned = {
          savingThrowOutcome: failsSave("ogre"),
          ...eightDice,
        };
        const appears = await table.offer("Wall of Fire Appears on ogre");
        const asked = await table.start(appears, burned);
        await table.restart();
        await table.finish(appears, asked, burned);
        expect(await table.hp("ogre")).toBe(ogreHp - 16);
        expect(await table.reports("Wall of Fire", "ogre")).toEqual([
          "ogre Enters Wall of Fire",
        ]);
        await table.endTurn("efreeti");

        // Its own turn: the entry, then the end of the turn, each once.
        expect(await table.reports("Wall of Fire", "ogre")).toEqual([
          "ogre Enters Wall of Fire",
          "ogre Ends Its Turn in Wall of Fire",
        ]);
        const entry = await table.offer("ogre Enters Wall of Fire");
        await table.act("ogre Enters Wall of Fire", eightDice);
        await table.restart();
        expect(await table.hp("ogre")).toBe(ogreHp - 32);
        const again = await table.start(entry, eightDice);
        expect(again.refused).toBe(true);
        expect(again.text).toContain(
          surface === "chatgpt"
            ? "BATTLE_ACT_KEY_NOT_AVAILABLE"
            : "BATTLE_QUESTION_OVER",
        );
        expect(await table.reports("Wall of Fire", "ogre")).toEqual([
          "ogre Ends Its Turn in Wall of Fire",
        ]);
        await table.act("ogre Ends Its Turn in Wall of Fire", eightDice);
        expect(await table.hp("ogre")).toBe(ogreHp - 48);
        expect(await table.reports("Wall of Fire", "ogre")).toEqual([]);
        await table.endTurn("ogre");

        // The troll's turn: it pushes the ogre back in, and stays out itself.
        await table.act("ogre Enters Wall of Fire", eightDice);
        expect(await table.hp("ogre")).toBe(ogreHp - 64);
        await table.endTurn("troll");
        expect(await table.hp("troll")).toBe(trollHp);
      },
    );
  });

  it("tells the host which moment and which creature each report is about", async () => {
    await Table.withMonsters(
      surface,
      [
        ["efreeti", "stat_block_efreeti"],
        ["ogre", "stat_block_ogre"],
        ["troll", "stat_block_troll"],
      ],
      async (table) => {
        await table.act("Wall of Fire", wall("fire"));
        const casting = await table.offers();
        await table.endTurn("efreeti");
        const summaries = [...casting, ...(await table.offers())]
          .filter(({ label }) => /ogre.*Wall|Wall.*ogre/.test(label))
          .map(({ summary }) => summary);
        const others = surface === "regular" ? ` ${FOR_ANOTHER_CREATURE}` : "";
        expect(new Set(summaries)).toEqual(
          new Set([
            `Report that ogre was in Wall of Fire (fire) itself when it appeared this turn.${others}`,
            `Report that ogre entered Wall of Fire (fire) itself for the first time this turn, by its own move or another's.${others}`,
            "Report, before ending the turn, that ogre ends it in Wall of Fire (fire) itself or within 10 feet of its damaging side.",
          ]),
        );
      },
    );
  });

  // SRD 5.2.1 "Guardian of Faith"; ASSUMPTIONS.md A146.
  it("Guardian of Faith hurts an enemy that enters or starts its turn, once a turn, until it has dealt 60", async () => {
    await Table.withBattle(
      surface,
      heroCasts("guardian_of_faith", 4),
      async (table) => {
        const fails = { savingThrowOutcome: failsSave(TARGET) };
        await table.act("Guardian of Faith", seenSpace("guardian"));
        expect(await table.reports("Guardian of Faith", CASTER)).toEqual([]);
        await table.act(`${TARGET} Enters Guardian of Faith`, fails);
        expect(await table.hp(TARGET)).toBe(HERO_HP - 20);
        expect(await table.reports("Guardian of Faith", TARGET)).toEqual([]);
        await table.endTurn(CASTER);

        await table.act(
          `${TARGET} Starts Its Turn in Guardian of Faith`,
          fails,
        );
        expect(await table.hp(TARGET)).toBe(HERO_HP - 40);
        expect(await table.reports("Guardian of Faith", TARGET)).toEqual([]);
        await table.endTurn(TARGET);

        await table.act(`${TARGET} Enters Guardian of Faith`, fails);
        expect(await table.hp(TARGET)).toBe(HERO_HP - 60);
        expect(await table.reports("Guardian of Faith", BYSTANDER)).toEqual([]);
        expect(await table.hp(BYSTANDER)).toBe(HERO_HP);
      },
    );
  });

  // SRD 5.2.1 "Conjure Animals"; ASSUMPTIONS.md A150.
  it("Conjure Animals hurts a creature its pack comes near, once the pack has moved", async () => {
    await Table.withBattle(
      surface,
      heroCasts("conjure_animals", 3),
      async (table) => {
        const near = `Conjure Animals Moves onto ${TARGET}`;
        await table.act("Conjure Animals", seenSpace("pack"));
        expect(await table.reports("Conjure Animals", TARGET)).toEqual([
          `${TARGET} Enters Conjure Animals`,
        ]);
        await table.act("Move", {
          movement: {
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
        });
        await table.act("Move Conjure Animals", {
          movableZoneRepositionMovement: {
            moveFeet: 30,
            casterSightFacts: POINT_IN_PLAIN_VIEW,
          },
        });
        await table.act(near, {
          savingThrowOutcome: failsSave(TARGET),
          rolledDice: rolls(5, 5, 5),
        });
        expect(await table.hp(TARGET)).toBe(HERO_HP - 15);
        expect(await table.reports("Conjure Animals", TARGET)).toEqual([]);
        expect(await table.hp(BYSTANDER)).toBe(HERO_HP);
      },
    );
  });

  // SRD 5.2.1 "Web"; ASSUMPTIONS.md A147.
  it("Web asks a creature pushed into it on another creature's turn, and again as its own turn starts", async () => {
    await Table.withBattle(surface, heroCasts("web", 2), async (table) => {
      const saves = {
        savingThrowOutcome: {
          outcomes: [{ targetId: TARGET, succeeded: true, withoutRoll: true }],
        },
      };
      await table.act("Web", {
        spellAreaChoice: {
          kind: "pointOriginCubeArea",
          areaId: "web",
          originAnchor: { kind: "tableSelectedPoint" },
        },
      });
      await table.act(`${TARGET} Enters Web`, saves);
      expect(await table.reports("Web", TARGET)).toEqual([]);
      expect(await table.reports("Web", BYSTANDER)).toEqual([
        `${BYSTANDER} Enters Web`,
      ]);
      await table.endTurn(CASTER);
      expect(await table.reports("Web", TARGET)).toEqual([
        `${TARGET} Enters Web`,
        `${TARGET} Starts Its Turn in Web`,
      ]);
      await table.act(`${TARGET} Starts Its Turn in Web`, saves);
      expect(await table.reports("Web", TARGET)).toEqual([]);
    });
  });

  // SRD 5.2.1 "Wind Wall"; ASSUMPTIONS.md A155.
  it("Wind Wall hurts a creature only as it appears", async () => {
    await Table.withBattle(
      surface,
      heroCasts("wind_wall", 3),
      async (table) => {
        await table.act("Wind Wall", wall("wind"));
        await table.act(`Wind Wall Appears on ${TARGET}`, {
          savingThrowOutcome: failsSave(TARGET),
          rolledDice: rolls(3, 3, 3, 3),
        });
        expect(await table.hp(TARGET)).toBe(HERO_HP - 12);
        expect(await table.reports("Wind Wall", TARGET)).toEqual([]);
        expect(await table.reports("Wind Wall", BYSTANDER)).toEqual([
          `Wind Wall Appears on ${BYSTANDER}`,
        ]);
        await table.endTurn(CASTER);
        expect(await table.reports("Wind Wall", BYSTANDER)).toEqual([]);
        expect(await table.hp(BYSTANDER)).toBe(HERO_HP);
      },
    );
  });
});

// Every answer carries the reports, so a host pays for them on each call. A
// ChatGPT host picks a report by its own actKey, so it reads one for each.
it.each([
  ["regular", 100],
  ["chatgpt", 600],
] as const)(
  "on the %s surface an area makes one more creature cost at most %i bytes more",
  async (surface, ceiling) => {
    const answerSizes = async (creatures: number) => {
      const sizes: number[] = [];
      await Table.withBattle(
        surface,
        insectPlague(creatures),
        async (table) => {
          const measure = async () => {
            const { text } = await table.call("discover_battle_acts", {});
            sizes.push(Buffer.byteLength(text));
          };
          await measure();
          await table.act("Insect Plague", LOCUSTS);
          await measure();
          await table.endTurn(CASTER);
          await measure();
        },
      );
      return sizes;
    };
    const eleven = await answerSizes(11);
    const [before = 0, castersTurn = 0, nextTurn = 0] = (
      await answerSizes(12)
    ).map((size, index) => size - Number(eleven[index]));
    expect(before).toBeGreaterThan(0);
    expect(castersTurn - before).toBeLessThanOrEqual(ceiling);
    expect(nextTurn - before).toBeLessThanOrEqual(ceiling);
  },
);

// SRD 5.2.1 "Magic Resistance": the efreeti and the imp save with Advantage.
it("offers a regular host one report for the creatures asked the same thing, and takes it for any of them", async () => {
  await Table.withMonsters(
    "regular",
    [
      ["efreeti", "stat_block_efreeti"],
      ["ogre", "stat_block_ogre"],
      ["imp", "stat_block_imp"],
      ["troll", "stat_block_troll"],
    ],
    async (table) => {
      const appearances = async () => {
        const played = await table.played("discover_battle_acts", {});
        const { acts = [] } = played.operation.result.envelope.frontier;
        return acts
          .filter(({ label }) => label.startsWith("Wall of Fire Appears"))
          .map(({ label, otherActorIds }) => [label, otherActorIds]);
      };
      const ogreHp = await table.hp("ogre");
      const trollHp = Number(await table.hp("troll"));
      await table.act("Wall of Fire", wall("fire"));
      expect(await appearances()).toEqual([
        ["Wall of Fire Appears on efreeti", ["imp"]],
        ["Wall of Fire Appears on ogre", ["troll"]],
      ]);

      const burned = {
        savingThrowOutcome: failsSave("troll"),
        rolledDice: rolls(2, 2, 2, 2, 2, 2, 2, 2),
      };
      const troll = await table.offer("Wall of Fire Appears on troll");
      const asked = await table.start(troll, burned);
      await table.restart();
      await table.finish(troll, asked, burned);
      expect(await table.hp("troll")).toBe(trollHp - 16);
      expect(await table.hp("ogre")).toBe(ogreHp);
      expect(await appearances()).toEqual([
        ["Wall of Fire Appears on efreeti", ["imp"]],
        ["Wall of Fire Appears on ogre", undefined],
      ]);
    },
  );
});

// The caster's id is also part of the area's effectRef, and so of the holeId.
it("tells a regular host which fields name another creature in a report the caster leads", async () => {
  await Table.withBattle("regular", insectPlague(4), async (table) => {
    await table.act("Insect Plague", LOCUSTS);
    const appears = await table.offer(`Insect Plague Appears on ${CASTER}`);
    const casterHp = await table.hp(CASTER);
    expect(appears.otherActorIds).toEqual([TARGET, "goblin-10", "goblin-11"]);
    expect(appears.summary).toContain(FOR_ANOTHER_CREATURE);
    expect(JSON.stringify(appears.initialHoles)).toContain(CASTER);

    const stung = {
      savingThrowOutcome: failsSave("goblin-10"),
      rolledDice: rolls(2, 2, 2, 2),
    };
    const goblin = { actorId: "goblin-10" };
    const asked = await table.start(appears, stung, goblin);
    await table.finish(appears, asked, stung, goblin);
    expect(await table.hp("goblin-10")).toBe(HERO_HP - 8);
    expect(await table.hp(CASTER)).toBe(casterHp);
  });
});

// A ChatGPT host answers with a holeId and names no creature.
it("refuses a ChatGPT host one creature's damage again while another's is asked", async () => {
  await Table.withBattle("chatgpt", insectPlague(4), async (table) => {
    await table.act("Insect Plague", LOCUSTS);
    const fails = async (creature: string) => {
      const appears = await table.offer(`Insect Plague Appears on ${creature}`);
      const save = askedBy(await table.start(appears, {}));
      const failed = await table.call("provide_battle_input", {
        fill: { ...save, value: failsSave(creature) },
      });
      return { fill: { ...askedBy(failed), value: rolls(9, 9, 9, 9) } };
    };
    const tensDamage = await fails("goblin-10");
    await table.played("provide_battle_input", tensDamage);
    expect(await table.hp("goblin-10")).toBe(HERO_HP - 36);

    const elevensDamage = await fails("goblin-11");
    const again = await table.call("provide_battle_input", tensDamage);
    expect(again.refused).toBe(true);
    expect(again.text).toContain("BATTLE_QUESTION_OVER");
    await table.played("provide_battle_input", elevensDamage);
    expect(await table.hp("goblin-10")).toBe(HERO_HP - 36);
    expect(await table.hp("goblin-11")).toBe(HERO_HP - 36);
  });
});

// A creature that enters the wall takes the damage without a save: the damage is
// the first question, and the answer names no creature.
it("refuses a ChatGPT host the damage of one creature's entry again while another's is asked, that turn or the next", async () => {
  await Table.withBattle("chatgpt", wallOfFire(), async (table) => {
    await table.act("Wall of Fire", wall("fire"));
    const enters = async (creature: string) => {
      const entry = await table.offer(`${creature} Enters Wall of Fire`);
      const damage = askedBy(await table.start(entry, {}));
      return { fill: { ...damage, value: rolls(2, 2, 2, 2, 2) } };
    };
    const tensDamage = await enters("goblin-10");
    await table.played("provide_battle_input", tensDamage);
    for (const hpLeft of [HERO_HP - 10, HERO_HP - 20]) {
      const elevensDamage = await enters("goblin-11");
      const again = await table.call("provide_battle_input", tensDamage);
      expect(again.refused).toBe(true);
      expect(again.text).toContain("BATTLE_QUESTION_OVER");
      await table.played("provide_battle_input", elevensDamage);
      expect(await table.hp("goblin-11")).toBe(hpLeft);
      expect(await table.hp("goblin-10")).toBe(HERO_HP - 10);
      if (hpLeft === HERO_HP - 10) await table.endTurn(CASTER);
    }
  });
});

// Each report's reply lists the reports that are left. A list from before another
// report was answered names questions that are over, whatever they ask first.
it("takes each report from the latest list, and refuses one from an older list", async () => {
  await Table.withBattle("regular", insectPlague(4), async (table) => {
    await table.act("Insect Plague", LOCUSTS);
    const appearsOn = async (creature: string) =>
      table.offer(`Insect Plague Appears on ${creature}`);
    const listed = await appearsOn("goblin-11");
    for (const creature of ["goblin-10", "goblin-11", TARGET]) {
      const stung = {
        savingThrowOutcome: failsSave(creature),
        rolledDice: rolls(2, 2, 2, 2),
      };
      if (creature === "goblin-11") {
        const fromTheOldList = await table.start(listed, stung);
        expect(fromTheOldList.refused).toBe(true);
        expect(fromTheOldList.text).toContain("BATTLE_QUESTION_OVER");
        expect(await table.hp(creature)).toBe(HERO_HP);
      }
      const appears = await appearsOn(creature);
      await table.finish(appears, await table.start(appears, stung), stung);
      expect(await table.hp(creature)).toBe(HERO_HP - 8);
    }
  });
  await Table.withBattle("regular", wallOfFire(), async (table) => {
    await table.act("Wall of Fire", wall("fire"));
    const burned = { rolledDice: rolls(2, 2, 2, 2, 2) };
    const ten = await table.offer("goblin-10 Enters Wall of Fire");
    const eleven = await table.offer("goblin-11 Enters Wall of Fire");
    expect(eleven.initialHoles).toEqual(ten.initialHoles);
    await table.finish(ten, await table.start(ten, burned), burned);
    const fromTheOldList = await table.start(eleven, burned);
    expect(fromTheOldList.refused).toBe(true);
    expect(fromTheOldList.text).toContain("BATTLE_QUESTION_OVER");
    expect(await table.hp("goblin-11")).toBe(HERO_HP);
    await table.act("goblin-11 Enters Wall of Fire", burned);
    expect(await table.hp("goblin-11")).toBe(HERO_HP - 10);
  });
});

// ASSUMPTIONS.md A107.
// A regular host names the question it answers, so it can take the id of the
// report beside it. That answer must not start this report: the battle could
// never finish it.
it.each([
  ["Enters Wall of Fire", "Wall of Fire Appears on goblin-10"],
  ["Wall of Fire Appears on", "goblin-10 Enters Wall of Fire"],
])(
  "refuses a report the question of the one beside it, and then takes the right answer: %s",
  async (moment, beside) => {
    await Table.withBattle("regular", wallOfFire(), async (table) => {
      await table.act("Wall of Fire", wall("fire"));
      const label = moment.startsWith("Wall")
        ? `${moment} goblin-10`
        : `goblin-10 ${moment}`;
      const answers = {
        savingThrowOutcome: failsSave("goblin-10"),
        rolledDice: rolls(1, 1, 1, 1, 1),
      };
      const offer = await table.offer(label);
      const { initialHoles = [] } = await table.offer(beside);

      const wrong = await table.start({ ...offer, initialHoles }, answers);
      expect(wrong.refused).toBe(true);
      expect(wrong.text).toContain("BATTLE_FILL_HOLE_MISMATCH");
      expect(await table.hp("goblin-10")).toBe(HERO_HP);

      await table.act(label, answers);
      expect(await table.hp("goblin-10")).toBe(HERO_HP - 5);
      await table.endTurn(CASTER);
    });
  },
);

it("asks a regular host whether another casting of the spell holds the creature too", async () => {
  await Table.withMonsters(
    "regular",
    [
      ["first", "stat_block_efreeti"],
      ["second", "stat_block_efreeti"],
      ["ogre", "stat_block_ogre"],
    ],
    async (table) => {
      const ogreHp = Number(await table.hp("ogre"));
      for (const caster of ["first", "second"]) {
        await table.act("Wall of Fire", wall(`${caster}-fire`));
        await table.endTurn(caster);
      }
      const [first, second] = (await table.offers()).filter(
        ({ label }) => label === "ogre Enters Wall of Fire",
      );
      const { effectRef } = Schema.decodeUnknownSync(
        Schema.Struct({
          areaMembershipTrigger: Schema.Struct({
            areaId: Schema.Literal("second-fire"),
            effectRef: Schema.String,
          }),
        }),
      )(second?.subject).areaMembershipTrigger;
      if (first === undefined) throw new Error("Expected two walls' reports.");
      const answers = { rolledDice: rolls(2, 2, 2, 2, 2, 2, 2, 2) };
      const unanswered = await table.start(first, answers);
      expect(unanswered.text).toContain("supply sameSpellAreaMembership");
      const facts = {
        sameSpellAreaMembership: [{ effectRef, holdsSaver: false }],
      };
      await table.finish(
        first,
        await table.start(first, answers, facts),
        answers,
        facts,
      );
      expect(await table.hp("ogre")).toBe(ogreHp - 16);
    },
  );
});
