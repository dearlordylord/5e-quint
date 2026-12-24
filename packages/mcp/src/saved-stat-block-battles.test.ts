import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { srdSurface } from "@dnd/surface/surface/surface-catalog";
import type { SrdStatBlockRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { afterEach, describe, expect, test } from "vitest";

import { goblinId } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { monster } from "../../battle-runtime/src/stat-block-attack-rider.test-support.ts";
import {
  acceptancePlaySessionId,
  attackRollFill,
  attackSubjectFromActs,
  attackTargetFill,
  battleActByLabel,
  battleCombatant,
  callTool,
  createAndFinalizeElfWizardTwo,
  expectToolError,
  get,
  jsonObjectArrayAt,
  resultHole,
  retainAcceptancePlaySessionAccess,
  rolledDiceFill,
  singleInitialHoleOfKind,
  statBlockCombatant,
  testCharacterId,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import { statBlockSummary } from "./content-tools.ts";
import { generatedDiceSeed } from "./dice-sampling-service.ts";
import { decodePrincipalId } from "./play-session-access.ts";
import {
  decodePlaySessionContinuation,
  encodePlaySessionContinuation,
} from "./play-session-continuation-codec.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";
import { handleToolCall } from "./server.ts";

const services = createMcpApplicationServices();

/** Every Stat Block that no battle can start with yet. */
const REFUSED = [
  "stat_block_adult_black_dragon",
  "stat_block_adult_blue_dragon",
  "stat_block_adult_brass_dragon",
  "stat_block_adult_bronze_dragon",
  "stat_block_adult_copper_dragon",
  "stat_block_adult_gold_dragon",
  "stat_block_adult_green_dragon",
  "stat_block_adult_red_dragon",
  "stat_block_adult_silver_dragon",
  "stat_block_adult_white_dragon",
  "stat_block_ancient_black_dragon",
  "stat_block_ancient_blue_dragon",
  "stat_block_ancient_brass_dragon",
  "stat_block_ancient_bronze_dragon",
  "stat_block_ancient_copper_dragon",
  "stat_block_ancient_gold_dragon",
  "stat_block_ancient_green_dragon",
  "stat_block_ancient_red_dragon",
  "stat_block_ancient_silver_dragon",
  "stat_block_ancient_white_dragon",
  "stat_block_ankheg",
  "stat_block_archmage",
  "stat_block_assassin",
  "stat_block_behir",
  "stat_block_black_dragon_wyrmling",
  "stat_block_blue_dragon_wyrmling",
  "stat_block_brass_dragon_wyrmling",
  "stat_block_bronze_dragon_wyrmling",
  "stat_block_chimera",
  "stat_block_copper_dragon_wyrmling",
  "stat_block_gold_dragon_wyrmling",
  "stat_block_green_dragon_wyrmling",
  "stat_block_hell_hound",
  "stat_block_ice_mephit",
  "stat_block_iron_golem",
  "stat_block_magma_mephit",
  "stat_block_red_dragon_wyrmling",
  "stat_block_silver_dragon_wyrmling",
  "stat_block_spy",
  "stat_block_swarm_of_insects",
  "stat_block_vampire_familiar",
  "stat_block_werebear",
  "stat_block_wereboar",
  "stat_block_weretiger",
  "stat_block_werewolf",
  "stat_block_white_dragon_wyrmling",
  "stat_block_winter_wolf",
  "stat_block_young_black_dragon",
  "stat_block_young_blue_dragon",
  "stat_block_young_brass_dragon",
  "stat_block_young_bronze_dragon",
  "stat_block_young_copper_dragon",
  "stat_block_young_gold_dragon",
  "stat_block_young_green_dragon",
  "stat_block_young_red_dragon",
  "stat_block_young_silver_dragon",
  "stat_block_young_white_dragon",
];

type Outcome =
  | { readonly tag: "opensAgain" }
  | { readonly tag: "refused" }
  | { readonly tag: "startBreaks" }
  | { readonly tag: "unreadable"; readonly message: string };

/** Starts a battle with the Stat Block, saves it and opens it again. */
function savedAndOpenedAgain(record: SrdStatBlockRecord): Outcome {
  const root = createMcpPlaySessionRoot(services);
  const start = () =>
    handleToolCall(root, "start_battle", {
      battleId: "battle:saved-stat-block",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [combatantWithItsChoices(record)],
    });
  const started = Result.try(start);
  if (Result.isFailure(started)) return { tag: "startBreaks" };
  if ("isError" in started.success) return { tag: "refused" };
  const opened = Result.flatMap(encodePlaySessionContinuation(root), (saved) =>
    decodePlaySessionContinuation(services, generatedDiceSeed(), saved),
  );
  if (Result.isFailure(opened))
    return { tag: "unreadable", message: opened.failure };
  expect(handleToolCall(opened.success, "read_battle_state", {})).toEqual(
    handleToolCall(root, "read_battle_state", {}),
  );
  return { tag: "opensAgain" };
}

function combatantWithItsChoices(record: SrdStatBlockRecord) {
  const { statBlock: _statBlock, ...init } = monster(
    record.id.replace("stat_block_", ""),
    goblinId,
    20,
  );
  const [chosenDamageType] = statBlockSummary(record).damageResistanceChoices;
  return {
    kind: "statBlock",
    statBlockId: record.id,
    combatantId: init.combatantId,
    initiative: init.initiative,
    ammunitionStocks: init.ammunitionStocks,
    inLair: init.inLair,
    ...("size" in init ? { size: init.size } : {}),
    ...(chosenDamageType === undefined ? {} : { chosenDamageType }),
    admissionSource: { kind: "encounterParticipant" },
  };
}

test("a saved battle opens again with every Stat Block that can start one", () => {
  const outcomes = srdSurface.statBlocks.map((record) => ({
    id: record.id,
    outcome: savedAndOpenedAgain(record),
  }));
  const idsWith = (tag: Outcome["tag"]) =>
    outcomes
      .flatMap(({ id, outcome }) => (outcome.tag === tag ? [id] : []))
      .sort();

  expect(
    outcomes.filter(({ outcome }) => outcome.tag === "unreadable"),
  ).toEqual([]);
  expect(idsWith("refused")).toEqual(REFUSED);
  // The two forms of her Dancing Lights share one procedure reference.
  expect(idsWith("startBreaks")).toEqual(["stat_block_green_hag"]);
});

type Arguments = Parameters<typeof callTool>[2];
type Table = {
  readonly client: () => Client;
  /** Calls the tool, then restarts a server that saves its Play Sessions. */
  readonly play: (name: string, args: Arguments) => ReturnType<typeof callTool>;
};

const openTables: (() => Promise<unknown>)[] = [];
afterEach(async () => {
  await Promise.all(openTables.splice(0).map((close) => close()));
});

async function connected(databasePath?: string) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const repository =
    databasePath === undefined
      ? undefined
      : Result.getOrThrow(
          openSqlitePlaySessionRepository(databasePath, services),
        );
  const { server } =
    repository === undefined
      ? createDndMcpProtocolServer(services)
      : createDndMcpProtocolServer(services, undefined, {
          playSessionRepository: repository,
          requestIdentity: {
            tag: "authenticated",
            principalId: Result.getOrThrow(
              decodePrincipalId("principal:saved-stat-block-battles"),
            ),
          },
        });
  const client = new Client({ name: "saved-battles", version: "0.1.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    close: async () => {
      await Promise.allSettled([client.close(), server.close()]);
      repository?.close();
    },
  };
}

async function openTable(server: "saved" | "in-memory"): Promise<Table> {
  const directory =
    server === "saved"
      ? await mkdtemp(join(tmpdir(), "dnd-saved-stat-block-battles-"))
      : undefined;
  const databasePath =
    directory === undefined
      ? undefined
      : join(directory, "play-sessions.sqlite");
  let connection = await connected(databasePath);
  openTables.push(async () => {
    await connection.close();
    if (directory !== undefined)
      await rm(directory, { force: true, recursive: true });
  });
  return {
    client: () => connection.client,
    play: async (name, args) => {
      const result = await callTool(connection.client, name, args);
      if (databasePath !== undefined) {
        const playSessionId = await acceptancePlaySessionId(connection.client);
        await connection.close();
        connection = await connected(databasePath);
        retainAcceptancePlaySessionAccess(connection.client, { playSessionId });
      }
      return result;
    },
  };
}

const startWith = (
  { play }: Table,
  statBlockIds: Readonly<Record<string, string>>,
) =>
  play("start_battle", {
    battleId: "battle:saved-monsters",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: Object.entries(statBlockIds).map(([id, slug], index) =>
      statBlockCombatant(id, `stat_block_${slug}`, 20 - index, []),
    ),
  });

/** The monster hits the target at 5 feet; the damage dice show `dice`. */
async function hit(
  { play }: Table,
  started: Arguments,
  attack: {
    readonly name: string;
    readonly targetId: string;
    readonly dice: readonly number[];
    readonly isRanged?: boolean;
  },
) {
  const subject = attackSubjectFromActs(started, "monster", attack.name);
  const target = attackTargetFill(subject, attack.targetId);
  await play("fill_battle_hole", {
    subject,
    fill: {
      ...target,
      spatialFacts: [
        ...target.spatialFacts,
        ...(attack.isRanged === true
          ? [
              {
                kind: "rangedAttackEnemyProximity",
                attackerId: "monster",
                procedureRef: subject.procedureRef,
                enemies: [],
              },
            ]
          : []),
      ],
    },
  });
  const rolled = await play("fill_battle_hole", {
    subject,
    fill: attackRollFill(20, 15),
  });
  const damaged = await play("fill_battle_hole", {
    subject,
    fill: rolledDiceFill(resultHole(rolled, "rolledDice").holeId, [
      attack.dice,
    ]),
  });
  return { subject, damaged };
}

const hpOf = (payload: Arguments, combatantId: string) =>
  battleCombatant(payload, combatantId).hp;

describe("a battle whose server restarts after every call", () => {
  test.each([
    {
      slug: "fire_elemental",
      attack: { name: "Burn", dice: [3, 3] },
      hp: { hit: 59, afterFire: 56 },
    },
    {
      slug: "barbed_devil",
      attack: { name: "Hurl Flame", dice: [1, 1, 1, 1, 1], isRanged: true },
      hp: { hit: 63 },
    },
  ])("plays the hit of $slug to its end", async (played) => {
    const table = await openTable("saved");
    const started = await startWith(table, {
      monster: played.slug,
      ogre: "ogre",
    });
    const { damaged } = await hit(table, started, {
      ...played.attack,
      targetId: "ogre",
    });
    expect(get(damaged, "result.tag")).toBe("resolved");
    expect(hpOf(damaged, "ogre")).toBe(played.hp.hit);

    const turn = await table.play("end_turn", { actorId: "monster" });
    if (played.hp.afterFire === undefined) {
      expect(get(turn, "envelope.frontier.kind")).toBe("acts");
      return;
    }
    const burned = await table.play("fill_battle_hole", {
      subject: get(turn, "envelope.frontier.replaySubject"),
      fill: rolledDiceFill(resultHole(turn, "rolledDice").holeId, [[3]]),
    });
    expect(hpOf(burned, "ogre")).toBe(played.hp.afterFire);
  });
});

describe("a creature with the Bearded Devil's wound", () => {
  test.each(["saved", "in-memory"] as const)(
    "is stanched by a helper on the %s server",
    async (server) => {
      const table = await openTable(server);
      const started = await startWith(table, {
        monster: "bearded_devil",
        ogre: "ogre",
        helper: "ape",
      });
      const { subject, damaged } = await hit(table, started, {
        name: "Infernal Glaive",
        targetId: "ogre",
        dice: [2],
      });
      await table.play("fill_battle_hole", {
        subject,
        fill: {
          kind: "savingThrowOutcome",
          holeId: resultHole(damaged, "savingThrowOutcome").holeId,
          value: {
            outcomes: [
              {
                targetId: "ogre",
                succeeded: false,
                d20TestRoll: { tag: "single", naturalD20: 2 },
              },
            ],
          },
        },
      });
      const loss = await table.play("end_turn", { actorId: "monster" });
      const wounded = await table.play("fill_battle_hole", {
        subject: get(loss, "envelope.frontier.replaySubject"),
        fill: rolledDiceFill(resultHole(loss, "rolledDice").holeId, [[4]]),
      });
      expect(hpOf(wounded, "ogre")).toBe(59);

      const helping = await table.play("end_turn", { actorId: "ogre" });
      const stanch = battleActByLabel(helping, "Stanch Wound");
      if (stanch === undefined) throw new Error("Expected Stanch Wound.");
      const check = singleInitialHoleOfKind(stanch, "abilityCheck");
      const withinReach = {
        kind: "woundStancherWithin5Feet",
        actorId: "helper",
        targetId: "ogre",
      };
      expect(check.helperReachRequest).toEqual(withinReach);
      const stanched = await table.play("fill_battle_hole", {
        subject: stanch.subject,
        fill: {
          kind: "abilityCheck",
          holeId: check.holeId,
          value: {
            total: 12,
            d20TestRoll: { tag: "single", naturalD20: 11 },
          },
          spatialFacts: [withinReach],
        },
      });
      expect(get(stanched, "result.tag")).toBe("resolved");

      await table.play("end_turn", { actorId: "helper" });
      const nextTurn = await table.play("end_turn", { actorId: "monster" });
      expect(get(nextTurn, "envelope.frontier.kind")).toBe("acts");
      expect(hpOf(nextTurn, "ogre")).toBe(59);
    },
  );
});

describe("a question of a battle with a monster that casts spells", () => {
  test.each([
    { slug: "couatl", attack: "Bite" },
    { slug: "planetar", attack: "Radiant Sword" },
  ])("leaves the other tools working for $slug", async (caster) => {
    const table = await openTable("in-memory");
    const started = await startWith(table, {
      monster: caster.slug,
      ogre: "ogre",
    });
    const subject = attackSubjectFromActs(started, "monster", caster.attack);
    await table.play("fill_battle_hole", {
      subject,
      fill: attackTargetFill(subject, "ogre"),
    });

    expect(await callTool(table.client(), "list_characters", {})).toMatchObject(
      { characters: [] },
    );
    expect(
      await expectToolError(table.client(), "end_battle", {}),
    ).toMatchObject({ details: { code: "BATTLE_FILLS_PENDING" } });
  });
});

describe("Shield against a Multiattack on a server that restarts after every call", () => {
  test.each([
    // The Bite still hits and the Claw then misses the raised Armor Class.
    {
      slug: "brown_bear",
      attacks: ["Bite", "Claw"],
      over: 5,
      dice: [1],
      lost: 4,
    },
    {
      slug: "lich",
      attacks: ["Paralyzing Touch", "Paralyzing Touch"],
      over: 4,
    },
  ])("lasts for the attacks the $slug has left", async (played) => {
    const { over, dice, lost = 0 } = played;
    const [first = "", second = ""] = played.attacks;
    const table = await openTable("saved");
    await createAndFinalizeElfWizardTwo(table.client(), "wizard");
    const started = await table.play("start_battle", {
      battleId: "battle:shield-against-a-multiattack",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          ...statBlockCombatant("monster", `stat_block_${played.slug}`, 20, []),
          inLair: false,
        },
        {
          kind: "characterSession",
          ammunitionStocks: [],
          characterId: testCharacterId("wizard"),
          combatantId: "wizard",
          initiative: 10,
        },
      ],
    });
    const before = hpOf(started, "wizard");
    const armorClass = Number(battleCombatant(started, "wizard").armorClass);
    const attacked = async (acts: Arguments, name: string, total: number) => {
      const subject = attackSubjectFromActs(acts, "monster", name);
      await table.play("fill_battle_hole", {
        subject,
        fill: attackTargetFill(subject, "wizard"),
      });
      const rolled = await table.play("fill_battle_hole", {
        subject,
        fill: attackRollFill(total, 10),
      });
      return { subject, rolled };
    };

    const multiattack = battleActByLabel(started, "Multiattack");
    if (multiattack === undefined) throw new Error("Expected Multiattack.");
    const opened = await table.play("resolve_battle_act", {
      subject: multiattack.subject,
    });
    const { subject, rolled } = await attacked(
      opened,
      first,
      armorClass + over,
    );
    const [offered] = jsonObjectArrayAt(rolled, "envelope.frontier.choices");
    const cast = await table.play("fill_battle_hole", {
      subject,
      fill: {
        kind: "interruptDecision",
        holeId: get(rolled, "envelope.frontier.decisionHole.holeId"),
        value: {
          kind: "resolve",
          responderId: "wizard",
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: get(offered, "choice.subject.procedureRef"),
            fills: [],
          },
        },
      },
    });
    const resolved =
      dice === undefined
        ? cast
        : await table.play("fill_battle_hole", {
            subject,
            fill: rolledDiceFill(resultHole(cast, "rolledDice").holeId, [dice]),
          });
    expect(get(resolved, "result.tag")).toBe("resolved");
    expect(hpOf(resolved, "wizard")).toBe(Number(before) - lost);
    expect(battleCombatant(resolved, "wizard").armorClass).toBe(armorClass + 5);

    const next = await attacked(resolved, second, armorClass + 4);
    expect(get(next.rolled, "result.tag")).toBe("resolved");
    expect(hpOf(next.rolled, "wizard")).toBe(Number(before) - lost);
  });
});
