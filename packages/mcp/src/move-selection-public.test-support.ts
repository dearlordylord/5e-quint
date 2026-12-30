// A game in which a creature leaves an Ogre's reach through Spike Growth, on a
// server whose deployment gives the damage of a Move to the shared Core.
import assert from "node:assert/strict";
import { combatantId } from "@dnd/battle-runtime";
import {
  rebuildCharacterSheet,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { expect } from "vitest";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { resolveNonHitDamage } from "../../battle-runtime/src/non-hit-damage.ts";
import {
  characterSheet as preparedSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
  type McpPlaySessionRoot,
} from "./composition-root.ts";
import { rollsTwos } from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import { Table, type Answer } from "./damage-reaction-table.test-support.ts";
import { generatedDiceSeed } from "./dice-sampling-service.ts";
import { movesBy } from "./movement-answers.test-support.ts";
import { takesWith } from "./opportunity-attack-choice.test-support.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import {
  connect,
  CORE_RAY_IMPLEMENTATION,
  rayResolver,
  recordFrom,
  value,
} from "./selected-ray-mcp.test-support.ts";
import {
  createRow,
  savedSceneRecord,
} from "./selected-ray-publication.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
import {
  DRUID,
  WIZARD_A,
  creature,
  dice,
  envelope,
  placesSpikes,
  rayWizard,
  reply,
  spikeDruid,
} from "./two-core-rays-public.test-support.ts";

export const MOVER = combatantId("move-selection-mover");
export const OGRE = combatantId("move-selection-ogre");
const MOVE_IMPLEMENTATION = "lab1349/scoped-non-hit-move/v1";

type MoveDamageDeployment = NonNullable<
  McpPlaySessionRoot["moveDamageDeployment"]
>;
type DamageRequest = {
  readonly sourceId: string;
  readonly targetId: string;
  readonly amount: number;
};

/** The server's services, and each damage request that reached the callee. */
export type Deployed = {
  readonly services: ReturnType<typeof createMcpApplicationServices>;
  readonly requests: DamageRequest[];
};

function deployedWith(
  requests: DamageRequest[],
  moveDamageDeployment?: MoveDamageDeployment,
): Deployed {
  return {
    requests,
    services: createMcpApplicationServices({
      ...(moveDamageDeployment === undefined ? {} : { moveDamageDeployment }),
      selectOfferedInterruptProcedure: (subject) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "releaseReadiedSpell" &&
        subject.readiedSpellCasterId === WIZARD_A
          ? CORE_RAY_IMPLEMENTATION
          : undefined,
      battleProcedureDependencies: new Map([
        [
          CORE_RAY_IMPLEMENTATION,
          rayResolver(() => false, resolveCoreReadiedSpell),
        ],
      ]),
    }),
  };
}

/** No implementation is selected for the damage of a Move. */
export const nativeMoves = (): Deployed => deployedWith([]);

/** The selected implementation applies the damage, or refuses every request. */
export function selectedMoves(answer: "accepts" | "refuses"): Deployed {
  const requests: DamageRequest[] = [];
  return deployedWith(requests, {
    implementationId: MOVE_IMPLEMENTATION,
    dependencies: new Map([
      [
        MOVE_IMPLEMENTATION,
        (request, host) => {
          requests.push(request);
          return answer === "refuses"
            ? { tag: "rejected" }
            : resolveNonHitDamage(request, host);
        },
      ],
    ]),
  });
}

/** Puts a Wizard 5 with 22 Hit Points and no Temporary Hit Points on record. */
function installMover(root: McpPlaySessionRoot) {
  const { unitLibrary } = root;
  const { sheet } = preparedSheet({
    characterIdText: "character:move-selection-mover",
    combatantId: MOVER,
    initiative: 10,
    unitLibrary,
    build: levelFiveWizardBuild({ preparedSpells: [unitId("magic_missile")] }),
  });
  const mover = value(
    rebuildCharacterSheet({
      characterId: sheet.characterId,
      build: sheet.build,
      currentHp: Hp(22),
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
    }),
    "prepare the mover at 22 HP",
  );
  const hasCreationHistory = (
    candidate: typeof mover,
  ): candidate is CharacterSheet => candidate.build.development !== undefined;
  assert(hasCreationHistory(mover), "Expected a serializable character sheet");
  root.sessionStore.characters.set(mover);
  return mover.characterId;
}

type PlaySessionId = ReturnType<typeof savedSceneRecord>["playSessionId"];

async function serve(
  surface: Surface,
  path: string,
  { services }: Deployed,
  id: PlaySessionId,
) {
  const repository = value(
    openSqlitePlaySessionRepository(path, services),
    "open the saved game",
  );
  const connection = await connect(surface, services, repository);
  const table = await Table.throughClient(
    surface,
    connection.client,
    (opened) => Promise.resolve(opened),
    id,
  );
  return {
    table,
    record: () => recordFrom(repository, id),
    close: async () => {
      await connection.close();
      repository.close();
    },
  };
}

export type MoveGame = {
  readonly surface: Surface;
  /** The host that serves the game now. */
  readonly table: () => Table;
  readonly record: () => ReturnType<typeof recordFrom>;
  /** Stops the server, runs `between`, and opens the same database again. */
  readonly reopen: (between: () => void) => Promise<Played>;
  /** What opening the closed database answers to a server with no Move deployment. */
  readonly openedWithoutDependency: () => string;
  /** Takes the step, and returns the damage requests that it made. */
  readonly requestsDuring: (
    step: () => Promise<Played>,
  ) => Promise<{ readonly played: Played; readonly requests: DamageRequest[] }>;
  readonly characterIds: {
    readonly druid: string;
    readonly wizard: string;
    readonly mover: string;
  };
};

/**
 * Plays to the mover's turn: the Druid has cast Spike Growth, the Wizard has
 * readied Ray of Frost for damage, and the Ogre stands beside the mover.
 */
export async function playMoveGame(
  surface: Surface,
  deployed: Deployed,
  game: (moveGame: MoveGame) => Promise<void>,
): Promise<void> {
  await inSavedPlayDirectory(async (path) => {
    const seed = generatedDiceSeed();
    const root = createMcpPlaySessionRoot(deployed.services, undefined, seed);
    const mover = installMover(root);
    const row = savedSceneRecord(root, seed);
    const rows = value(
      openSqlitePlaySessionRepository(path, deployed.services),
      "open the database for the mover",
    );
    createRow(rows, row);
    rows.close();

    let host = await serve(surface, path, deployed, row.playSessionId);
    try {
      const { table } = host;
      const druid = await createsCharacter(table, spikeDruid);
      const wizard = await createsCharacter(table, rayWizard);
      await startsBattle(table, { druid, wizard, mover });
      await game({
        surface,
        table: () => host.table,
        record: () => host.record(),
        characterIds: { druid, wizard, mover },
        reopen: async (between) => {
          await host.close();
          between();
          host = await serve(surface, path, deployed, row.playSessionId);
          return host.table.played("read_battle_state", {});
        },
        openedWithoutDependency: () => {
          const opened = openSqlitePlaySessionRepository(
            path,
            nativeMoves().services,
          );
          if (Result.isFailure(opened)) return JSON.stringify(opened.failure);
          opened.success.close();
          return "opened";
        },
        requestsDuring: async (step) => {
          const before = deployed.requests.length;
          const played = await step();
          return { played, requests: deployed.requests.slice(before) };
        },
      });
    } finally {
      await host.close();
    }
  });
}

async function startsBattle(
  table: Table,
  { druid, wizard, mover }: MoveGame["characterIds"],
): Promise<void> {
  const character = (
    characterId: string,
    id: typeof DRUID,
    initiative: number,
  ) => ({
    kind: "characterSession",
    characterId,
    combatantId: id,
    initiative,
    ammunitionStocks: [],
  });
  await table.played("start_battle", {
    battleId: "battle:move-selection-public",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(druid, DRUID, 20),
      character(wizard, WIZARD_A, 15),
      character(mover, MOVER, 10),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 5,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  await table.act(({ label }) => label === "Spike Growth", [placesSpikes]);
  await table.endTurn();
  await table.act(
    ({ summary }) => summary === "Ready Ray of Frost for damage.",
    [],
  );
  await table.endTurn();
}

const crossesSpikes = movesBy(
  "areaDifficultTerrain",
  { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
  ({ kind, sources }) => {
    const [spikes] = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
      sources,
    );
    assert(spikes?.areaId === "spikes");
    return { kind, sources: [{ ...spikes, damageDistanceFeet: 5 }] };
  },
);

const MovementFillSchema = Schema.Struct({ value: JsonSchema });
const ReactorsSchema = Schema.Struct({
  opportunityAttackReactors: Schema.Array(JsonSchema),
});

const leavesOgreThroughSpikes: Answer = (hole) => {
  if (hole.kind !== "movement") return undefined;
  expect(
    Schema.decodeUnknownSync(ReactorsSchema)(hole).opportunityAttackReactors,
  ).toContainEqual(
    expect.objectContaining({ reactorId: OGRE, reachesFeet: [5] }),
  );
  const { value: movement } = Schema.decodeUnknownSync(MovementFillSchema)(
    crossesSpikes(hole),
  );
  return {
    value: {
      ...movement,
      provokedOpportunityAttacks: [{ reactorId: OGRE, distanceFeet: 5 }],
    },
  };
};

/**
 * The mover moves 5 feet through the spikes. The table answers only the
 * movement question, so the game waits at the next one.
 */
export async function startsCrossing(
  { surface, table: at }: MoveGame,
  leaving: "ogreReach" | "nobody",
): Promise<Played> {
  const table = at();
  const movement =
    leaving === "ogreReach" ? leavesOgreThroughSpikes : crossesSpikes;
  const act = (await table.acts()).find(({ label }) => label === "Move");
  assert(act, "Expected a Move");
  if (surface === "chatgpt") {
    const [ready] = act.readyCalls ?? [];
    assert(ready, "Move has no call");
    const asked = await table.played(ready.tool, ready.arguments);
    return reply(table, asked, "movement", movement);
  }
  const hole = act.initialHoles?.find(({ kind }) => kind === "movement");
  assert(hole, "Move asks for no movement");
  return table.answer(act.subject, {
    ...movement(hole),
    kind: "movement",
    holeId: hole.holeId,
  });
}

/** 2 + 2 Piercing damage for 5 feet of Spike Growth. */
export const spikesRollFour: Answer = (hole) => {
  if (hole.kind !== "rolledDice") return undefined;
  expect(hole.areaMovementDistanceDamage).toMatchObject({
    sourceCombatantId: DRUID,
    targetId: MOVER,
    areaId: "spikes",
    distanceFeet: 5,
    damage: { expr: { dice: 2, dieSize: 4 }, damageType: "piercing" },
  });
  return dice([2, 2]);
};

export function expectOffer(
  played: Played,
  trigger: string,
  responderId: string,
): void {
  expect(envelope(played).frontier.decisionHole).toMatchObject({
    trigger,
    eligibleResponders: [responderId],
  });
}

/**
 * The creature doesn't take the Reaction. A regular host that has just
 * reconnected doesn't know what is being played, so it names the offer, and the
 * refusal tells it.
 */
export function passes(
  { surface, table }: MoveGame,
  offered: Played,
  responderId: string,
): Promise<Played> {
  const { decisionHole, choices, replaySubject } = envelope(offered).frontier;
  assert(decisionHole, "No Reaction is offered");
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: { kind: "decline", responderId },
  };
  return surface === "chatgpt"
    ? table().played("decline_reaction", { fill })
    : table().answer(replaySubject ?? choices?.[0]?.choice?.subject, fill);
}

/** Natural 15 + 6. */
const ogreHits: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? {
        value: {
          total: 21,
          d20TestRoll: { tag: "single", naturalD20: 15 },
        },
      }
    : undefined;

/**
 * The Ogre hits with its Greatclub for 2 + 2 + 4. The mover doesn't cast
 * Shield, and the Wizard lets this damage pass and keeps the Ray.
 */
export async function ogreStrikes(
  game: MoveGame,
  hpAfter: number,
): Promise<Played> {
  const hit = await takesWith(game.table(), game.surface, "Greatclub", [
    ogreHits,
  ]);
  expectOffer(hit, "attackHit", MOVER);
  const struck = await game
    .table()
    .settle(await passes(game, hit, MOVER), [rollsTwos]);
  expectOffer(struck, "afterDamage", WIZARD_A);
  expect(creature(struck, MOVER).hp).toBe(hpAfter);
  return passes(game, struck, WIZARD_A);
}
