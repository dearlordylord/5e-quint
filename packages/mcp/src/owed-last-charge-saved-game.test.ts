// A spell that takes an item's last charge leaves a d20 to roll before the
// turn ends (held-item-spell-destruction.ts). A game saved before that roll
// opens again, and storage that holds one still opens for everybody.
import { copiedFill } from "./shown-question.test-support.ts";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  BattleHoleSchema,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { spellTargetAllocationFill } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  chargedItemActs,
  chargedItemSaveFill,
} from "../../battle-runtime/src/held-charged-item.test-support.ts";
import { spellTargetFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  chargePool,
  chargedItemBattle,
  enemyId,
  failsInConeOf,
  heldItem,
  holderId,
  itemCasts,
  nonCaster,
  orders,
  outcome,
  roll,
  targetsEnemy,
  wizard,
  type Holding,
} from "../../character-battle-runtime/src/charged-item-sdk.test-support.ts";
import {
  characterSheet,
  lifeDomainClericBuild,
  requireHoleFromList,
  savingThrowOutcomeFill,
  type FixtureBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { BattleResolutionOutputSchema } from "./battle-tool-output.ts";
import {
  createMcpApplicationServices,
  type McpPlaySessionRoot,
} from "./composition-root.ts";
import { encodeContinuationGraph } from "./continuation-graph.ts";
import {
  decodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import { decodeDiceSeed } from "./dice-sampling-service.ts";
import { decodePrincipalId } from "./play-session-access.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";

type Answer = (holes: readonly BattleHole[]) => BattleFill;
type Sheet = ReturnType<typeof characterSheet>["sheet"];

/** Whether the sheet has the history of its creation, which a saved game keeps. */
const canBeSaved = (sheet: Sheet): sheet is CharacterSheet =>
  sheet.build.development !== undefined;

const requestIdentity = {
  tag: "authenticated",
  principalId: Result.getOrThrow(decodePrincipalId("principal:last-charge")),
} as const;

const Operation = Schema.Struct({
  operation: Schema.Struct({ result: BattleResolutionOutputSchema }),
});

const ReadOperation = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({ frontier: Schema.Unknown }),
    }),
  }),
});

/** A server on this storage, which reads the game back for every call. */
async function serverOn(path: string) {
  const services = createMcpApplicationServices();
  const repository = Result.getOrThrow(
    openSqlitePlaySessionRepository(path, services),
  );
  const host = createDndMcpProtocolServer(services, undefined, {
    toolSurface: "regular",
    requestIdentity,
    playSessionRepository: repository,
  });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "owed-last-charge", version: "1.0.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    host,
    async close() {
      await client.close();
      await host.server.close();
      repository.close();
    },
  };
}

/** A saved game in which these characters fight, the first of them acting. */
async function savedBattle(sheets: readonly Sheet[]) {
  const directory = await mkdtemp(join(tmpdir(), "owed-last-charge-"));
  const path = join(directory, "games.sqlite");
  let server = await serverOn(path);
  const created = await server.client.callTool({
    name: "create_play_session",
    arguments: {},
  });
  const { playSessionId } = Schema.decodeUnknownSync(
    Schema.Struct({ playSessionId: PlaySessionIdSchema }),
  )(created.structuredContent);

  const inRoot = async <Value>(read: (root: McpPlaySessionRoot) => Value) =>
    Result.getOrThrow(
      await server.host.playSessions.run(playSessionId, requestIdentity, read),
    ).value;
  const call = (name: string, args: Record<string, unknown> = {}) =>
    server.client.callTool({ name, arguments: { playSessionId, ...args } });
  const accepted = async (name: string, args?: Record<string, unknown>) => {
    const response = await call(name, args);
    expect(response.isError, JSON.stringify(response.content)).not.toBe(true);
    return response;
  };
  const game = {
    call,
    accepted,
    inRoot,
    battle: () =>
      inRoot(({ sessionStore: { battleSession } }) => {
        assert(battleSession !== null);
        return battleSession;
      }),
    /** Answers the act's holes in turn. */
    async take(
      {
        subject,
        initialHoles,
      }: Pick<AvailableBattleAct, "subject" | "initialHoles">,
      answers: readonly Answer[],
    ) {
      let holes: readonly BattleHole[] = initialHoles;
      for (const answer of answers) {
        const read = Schema.decodeUnknownSync(ReadOperation)(
          (await accepted("read_battle_state")).structuredContent,
        );
        const response = await accepted("fill_battle_hole", {
          subject,
          fill: copiedFill(
            read.operation.result.envelope.frontier,
            answer(holes),
          ),
        });
        const { frontier } = Schema.decodeUnknownSync(Operation)(
          response.structuredContent,
        ).operation.result.envelope;
        holes =
          frontier.kind === "holes"
            ? Schema.decodeUnknownSync(Schema.Array(BattleHoleSchema))(
                frontier.holes,
              )
            : [];
      }
    },
    async restartServer() {
      await server.close();
      server = await serverOn(path);
    },
    async close() {
      await server.close();
      await rm(directory, { force: true, recursive: true });
    },
  };
  await inRoot(({ sessionStore: { characters } }) => {
    for (const sheet of sheets) {
      assert(canBeSaved(sheet));
      characters.set(sheet);
    }
  });
  await accepted("start_battle", {
    battleId: "battle:owed-last-charge",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: sheets.map(({ characterId }, index) => ({
      kind: "characterSession",
      characterId,
      combatantId: index === 0 ? holderId : enemyId,
      ammunitionStocks: [],
      initiative: 20 - index,
    })),
  });
  return game;
}

type Game = Awaited<ReturnType<typeof savedBattle>>;

const holderSheet = (
  build: FixtureBuild,
  holding: Holding,
  currentHp?: number,
) =>
  chargedItemBattle(
    build,
    holding,
    currentHp === undefined ? {} : { currentHp },
  ).sheet;

const enemySheet = () =>
  characterSheet({
    characterIdText: "character:wand-enemy",
    combatantId: enemyId,
    build: nonCaster(),
    initiative: 10,
  }).sheet;

const attuned = (item: string, charges = 1): Holding => ({
  item,
  charges,
  attuned: true,
});
const MAGIC_MISSILES: Holding = {
  item: "magic_item_wand_of_magic_missiles",
  charges: 1,
};

const darts: Answer = (holes) =>
  spellTargetAllocationFill(
    requireHoleFromList(holes, "spellTargetAllocation"),
    [{ targetId: enemyId, count: 3 }],
    holderId,
  );

const inSphere =
  (targetId: typeof holderId): Answer =>
  (holes) => ({
    kind: "savingThrowOutcome",
    holeId: requireHoleFromList(holes, "savingThrowOutcome").holeId,
    value: {
      area: {
        kind: "pointOriginSphereSaveDamageArea",
        originAnchor: { kind: "combatant", combatantId: targetId },
        affectedTargetIds: [targetId],
        objectIgnitionFacts: [],
      },
      outcomes: [{ targetId, succeeded: false, withoutRoll: true }],
    },
  });

const eightDice = (face: number) => roll(Array<number>(8).fill(face));

/** Every published item whose spells can leave the roll owed. */
const owners: readonly {
  readonly name: string;
  readonly holder: () => Sheet;
  readonly spellId: string;
  readonly answers: readonly Answer[];
  readonly face: 1 | 20;
}[] = [
  {
    name: "Wand of Magic Missiles",
    holder: () => holderSheet(nonCaster(), MAGIC_MISSILES),
    spellId: "magic_missile",
    answers: [darts, roll([1, 1, 1])],
    face: 1,
  },
  {
    name: "Wand of Fireballs",
    holder: () =>
      holderSheet(wizard(), attuned("magic_item_wand_of_fireballs")),
    spellId: "fireball",
    answers: [inSphere(enemyId), eightDice(1)],
    face: 20,
  },
  {
    name: "Wand of Fireballs that kills its holder, whose Attunement ends",
    holder: () =>
      holderSheet(wizard(), attuned("magic_item_wand_of_fireballs"), 1),
    spellId: "fireball",
    answers: [inSphere(holderId), eightDice(6)],
    face: 1,
  },
  {
    name: "Wand of Lightning Bolts",
    holder: () =>
      holderSheet(wizard(), attuned("magic_item_wand_of_lightning_bolts")),
    spellId: "lightning_bolt",
    answers: [failsInConeOf(holderId), eightDice(1)],
    face: 20,
  },
  {
    name: "Wand of Fear",
    holder: () => holderSheet(wizard(), attuned("magic_item_wand_of_fear")),
    spellId: "command",
    answers: [
      targetsEnemy("command"),
      orders("grovel"),
      (holes) =>
        savingThrowOutcomeFill(
          requireHoleFromList(holes, "savingThrowOutcome"),
          [outcome(true)],
        ),
    ],
    face: 1,
  },
  {
    name: "Staff of Healing",
    holder: () =>
      holderSheet(
        lifeDomainClericBuild(5),
        attuned("magic_item_staff_of_healing"),
        10,
      ),
    spellId: "cure_wounds",
    answers: [
      (holes) =>
        spellTargetFill(
          requireHoleFromList(holes, "targetChoice"),
          "cure_wounds",
          holderId,
          holderId,
        ),
      roll([1, 1]),
    ],
    face: 20,
  },
];

async function itemCast(game: Game, spellId: string) {
  const cast = itemCasts(await game.battle()).find(
    ({ invocation }) => invocation.spellId === spellId,
  );
  if (cast === undefined) throw new Error(`Expected ${spellId} from the item.`);
  return cast.act;
}

async function owedRoll(game: Game) {
  const act = discoverBattleActs(await game.battle()).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "rollHeldItemDestruction",
  );
  if (act === undefined) throw new Error("Expected the item's roll.");
  return act;
}

/** The charges of the item on the holder's sheet once the battle is over. */
async function chargesAfterBattle(game: Game, { characterId }: Sheet) {
  await game.accepted("end_battle");
  return game.inRoot(({ sessionStore: { characters } }) => {
    const sheet = characters.get(characterId);
    assert(sheet?.tag === "available");
    return sheet.build.equipment.owned.flatMap((item) =>
      item.kind === "itemInstance" && item.instanceId === heldItem.instanceId
        ? [Number(item.remaining)]
        : [],
    );
  });
}

const chargesLeftBy = { 1: [], 20: [0] } as const;

test.each(owners)(
  "$name: a game saved before the d20 opens again, and a $face settles it",
  async ({ holder, spellId, answers, face }) => {
    const sheet = holder();
    const game = await savedBattle([sheet, enemySheet()]);
    try {
      await game.take(await itemCast(game, spellId), answers);
      await game.restartServer();
      expect(chargePool(await game.battle())).toEqual({
        kind: "lastChargeSpent",
      });

      const early = await game.call("end_battle");
      expect(early.isError).toBe(true);
      expect(JSON.stringify(early.content)).toContain(
        "until the held item's last-charge destruction roll is made",
      );

      await game.take(await owedRoll(game), [roll([face])]);
      expect(await chargesAfterBattle(game, sheet)).toEqual(
        chargesLeftBy[face],
      );
    } finally {
      await game.close();
    }
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

// Its d20 is part of the ray, so nothing is owed after it.
test(
  "control: a Wand of Paralysis's last charge",
  async () => {
    const sheet = holderSheet(
      wizard(),
      attuned("magic_item_wand_of_paralysis"),
    );
    const game = await savedBattle([sheet, enemySheet()]);
    try {
      const [ray] = chargedItemActs(await game.battle());
      if (ray === undefined) throw new Error("Expected the wand's ray.");
      const save = chargedItemSaveFill(ray.hole, enemyId, { succeeded: true });
      await game.take({ ...ray, initialHoles: [ray.hole] }, [
        () => save,
        roll([20]),
      ]);
      await game.restartServer();
      expect(await chargesAfterBattle(game, sheet)).toEqual([0]);
    } finally {
      await game.close();
    }
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test(
  "a saved game whose item can't owe the roll is refused",
  async () => {
    const sheet = holderSheet(nonCaster(), MAGIC_MISSILES);
    const game = await savedBattle([sheet, enemySheet()]);
    try {
      await game.take(await itemCast(game, "magic_missile"), [
        darts,
        roll([1, 1, 1]),
      ]);
      await game.inRoot((root) => {
        const seed = Result.getOrThrow(
          decodeDiceSeed(["12345678", "87654321", "11223344", "55667788"]),
        );
        const saved = Result.getOrThrow(retainPlaySessionContinuation(root));
        /** Loads the game after this change to the opening sheet's copy. */
        const loadedWith = (change: {
          readonly remaining?: number;
          readonly definitionId?: string;
        }) =>
          decodePlaySessionContinuation(
            root,
            seed,
            Result.getOrThrow(
              parseContinuationGraph(
                JSON.parse(
                  JSON.stringify(
                    Result.getOrThrow(
                      encodeContinuationGraph(root, {
                        ...saved,
                        characters: saved.characters.map((character) =>
                          character.tag !== "inBattle" ||
                          character.sheet.characterId !== sheet.characterId
                            ? character
                            : {
                                ...character,
                                sheet: {
                                  ...character.sheet,
                                  build: {
                                    ...character.sheet.build,
                                    equipment: {
                                      ...character.sheet.build.equipment,
                                      owned:
                                        character.sheet.build.equipment.owned.map(
                                          (item) =>
                                            item.kind === "itemInstance"
                                              ? { ...item, ...change }
                                              : item,
                                        ),
                                    },
                                  },
                                },
                              },
                        ),
                      }),
                    ),
                  ),
                ),
              ),
            ),
          );
        expect(Result.isSuccess(loadedWith({}))).toBe(true);
        for (const change of [
          // The copy had no charge to spend, or is another wand.
          { remaining: 0 },
          { definitionId: "magic_item_wand_of_fireballs" },
        ])
          expect(loadedWith(change)).toMatchObject({
            _tag: "Failure",
            failure: expect.stringContaining(
              "Saved Battle item ownership is contradictory",
            ),
          });
      });
    } finally {
      await game.close();
    }
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);
