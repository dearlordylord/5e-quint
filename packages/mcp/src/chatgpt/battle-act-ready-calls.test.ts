import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Result, Schema } from "effect";
import { describe, expect, it } from "vitest";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  fireballUnitId,
  unitLibrary,
} from "../../../battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "../../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import {
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  monksFocusResource,
  combatantId,
  rangerFavoredEnemyResource,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testUnarmedStrikeDieAttack,
  unitLibrary,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  casterClass,
  twoClassCaster,
} from "../../../battle-runtime/src/two-class-spellcasting.test-support.ts";
import { createDndMcpProtocolServer } from "../protocol-server.ts";
import { PlaySessionIdSchema } from "../play-session.ts";
import { ChatGptBattleGuidanceSchema } from "./battle-guidance-schema.ts";
import type { McpToolSurface } from "../mcp-tool-surface.ts";
import {
  discoverBattleActs,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { classLevel } from "@dnd/shared/types";

const ResponseSchema = Schema.Struct({
  chatGptBattleOperations: ChatGptBattleGuidanceSchema,
});
const DiscoveredActsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          acts: Schema.Array(
            Schema.Struct({ label: Schema.String, summary: Schema.String }),
          ),
        }),
      }),
    }),
  }),
});
async function withBattle(
  session: BattleRuntimeSession,
  run: (fixture: {
    client: Client;
    playSessionId: typeof PlaySessionIdSchema.Type;
    read: () => Promise<typeof ChatGptBattleGuidanceSchema.Type>;
    snapshot: () => Promise<unknown>;
    createOther: () => Promise<typeof PlaySessionIdSchema.Type>;
  }) => Promise<void>,
  toolSurface: McpToolSurface = "chatgpt",
) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(undefined, undefined, {
    toolSurface,
    requestIdentity: { tag: "localProcess" },
  });
  const client = new Client({ name: "act-key-protocol", version: "0.1.0" });
  try {
    await host.server.connect(serverTransport);
    await client.connect(clientTransport);
    async function createOther() {
      const created = await client.callTool({
        name: "create_play_session",
        arguments: {},
      });
      const { playSessionId } = Schema.decodeUnknownSync(
        Schema.Struct({ playSessionId: PlaySessionIdSchema }),
      )(created.structuredContent);
      const installed = await host.playSessions.run(
        playSessionId,
        { tag: "localProcess" },
        (root) => root.sessionStore.storeActiveBattle(session),
      );
      expect(Result.isSuccess(installed)).toBe(true);
      return playSessionId;
    }
    const playSessionId = await createOther();
    await run({
      client,
      playSessionId,
      createOther,
      async read() {
        const result = await client.callTool({
          name: "read_battle_state",
          arguments: { playSessionId },
        });
        return Schema.decodeUnknownSync(ResponseSchema)(
          result.structuredContent,
        ).chatGptBattleOperations;
      },
      async snapshot() {
        const result = await host.playSessions.run(
          playSessionId,
          { tag: "localProcess" },
          (root) => root.sessionStore.snapshot(),
        );
        if (Result.isFailure(result)) throw new Error("Expected owned session");
        return result.success.value;
      },
    });
  } finally {
    await Promise.allSettled([client.close(), host.server.close()]);
  }
}
function wizardBattle() {
  return spellBattle({
    preparedSpells: [spellRecord(fireballUnitId)],
    casterClassLevels: [{ className: "wizard", level: 5 }],
    spellSlots: [{ spellLevel: 3, count: 1 }],
  });
}
/** A Monk 6 with Empowered Strikes and no weapon, on its turn. */
function empoweredMonkBattle() {
  const martialArts = unitLibrary.requireUnit("monk_martial_arts");
  return startBattleSessionRight({
    battleId: battleId("empowered-monk-ready-calls"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "monk", level: 6 }],
        attack: null,
        selectedLoadout: {},
        unarmedStrike: {
          ...testUnarmedStrikeDieAttack(),
          alternateDamageType: "force",
        },
        resources: [monksFocusResource({ usesRemaining: 6 })],
        unitFeatures: [
          characterBattleFeatureInitForTest(martialArts, [
            { className: "monk", level: classLevel(6) },
          ]),
        ],
        characterUnitRefs: [supportedBattleUnitRef(martialArts)],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}
/** The same Monk with its Flurry of Blows begun. */
function empoweredFlurryBattle() {
  const session = empoweredMonkBattle();
  const flurry = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "monkFocusOption" && subject.option === "flurryOfBlows",
  );
  if (flurry === undefined) throw new Error("Expected Flurry of Blows");
  const begun = resolveBattleRuntimeSubject({
    session,
    subject: flurry.subject,
    fills: [],
  });
  if (begun.tag !== "resolved") throw new Error("Expected a begun Flurry");
  return begun.session;
}
const UNARMED_STRIKE_TEXTS = {
  turn: ["bludgeoning", "force"].map((type) => [
    "Attack",
    `Take the Attack action with Unarmed Strike (${type}).`,
  ]),
  bonusAction: ["bludgeoning", "force"].map((type) => [
    `Martial Arts Bonus Unarmed Strike (${type})`,
    `Use Martial Arts Bonus Unarmed Strike (${type}).`,
  ]),
  flurry: ["bludgeoning", "force"].map((type) => [
    `Flurry of Blows Unarmed Strike (${type})`,
    `Use Flurry of Blows Unarmed Strike (${type}).`,
  ]),
};
const EMPOWERED_BATTLES = [
  {
    name: "before Flurry of Blows",
    battle: empoweredMonkBattle,
    texts: [...UNARMED_STRIKE_TEXTS.turn, ...UNARMED_STRIKE_TEXTS.bonusAction],
  },
  {
    name: "after Flurry of Blows",
    battle: empoweredFlurryBattle,
    texts: [...UNARMED_STRIKE_TEXTS.turn, ...UNARMED_STRIKE_TEXTS.flurry],
  },
];
function unarmedStrikeTexts(
  acts: readonly { readonly label: string; readonly summary: string }[],
) {
  return acts.flatMap(({ label, summary }) =>
    /Unarmed Strike(?: \((?:bludgeoning|force)\))?\.$/u.test(summary)
      ? [[label, summary]]
      : [],
  );
}
describe("Unarmed Strikes with a choice of damage types through MCP", () => {
  it.each(EMPOWERED_BATTLES)(
    "ChatGPT ready calls name the damage type of each strike $name",
    async ({ battle, texts }) => {
      await withBattle(battle(), async ({ client, playSessionId, read }) => {
        const guidance = await read();
        if (guidance.kind !== "acts") throw new Error("Expected Acts");
        expect(unarmedStrikeTexts(guidance.acts)).toEqual(texts);
        const force = guidance.acts.find(
          (act) => act.kind === "ready" && act.summary === texts.at(-1)?.[1],
        );
        if (force?.kind !== "ready") throw new Error("Expected a Force strike");
        const chosen = await client.callTool({
          name: force.readyCalls[0].tool,
          arguments: { playSessionId, ...force.readyCalls[0].arguments },
        });
        expect(JSON.stringify(chosen)).toContain('"attackDamageType":"force"');
      });
    },
  );

  it.each(EMPOWERED_BATTLES)(
    "discover_battle_acts names the damage type of each strike $name",
    async ({ battle, texts }) => {
      await withBattle(
        battle(),
        async ({ client, playSessionId }) => {
          const discovered = await client.callTool({
            name: "discover_battle_acts",
            arguments: { playSessionId },
          });
          const { operation } = Schema.decodeUnknownSync(DiscoveredActsSchema)(
            discovered.structuredContent,
          );
          expect(
            unarmedStrikeTexts(operation.result.envelope.frontier.acts),
          ).toEqual(texts);
        },
        "regular",
      );
    },
  );
});
describe("Opaque Act selection through MCP", () => {
  it("copies a short Fireball key, rejects public subjects and foreign keys, and rejects the old key after cancellation", async () => {
    await withBattle(
      wizardBattle(),
      async ({ client, playSessionId, read, snapshot, createOther }) => {
        const guidance = await read();
        if (guidance.kind !== "acts") throw new Error("Expected Acts");
        const offered = guidance.acts.find(
          (act) => act.kind === "ready" && act.label.includes("Fireball"),
        );
        if (offered?.kind !== "ready") throw new Error("Expected Fireball");
        const call = offered.readyCalls.find(
          (call) => call.tool === "cast_spell",
        );
        if (!call) throw new Error("Expected cast_spell");
        expect(call.arguments.actKey).toMatch(/^act:[0-9a-f]{32}$/u);
        expect(JSON.stringify(call.arguments)).not.toContain("procedureRef");
        const before = await snapshot();
        for (const invalid of [
          {
            subject: {
              tag: "actionSpell",
              actorId: "synthetic-caster",
              procedureRef: "invented",
              mode: { tag: "cast" },
            },
          },
          { ...call.arguments, subject: {} },
          { actKey: "act:" + "0".repeat(32) },
        ]) {
          const rejected = await client.callTool({
            name: "cast_spell",
            arguments: { playSessionId, ...invalid },
          });
          expect(JSON.stringify(rejected)).toMatch(
            /INVALID_ARGUMENTS|BATTLE_ACT_KEY_NOT_AVAILABLE/u,
          );
          expect(await snapshot()).toEqual(before);
        }
        const foreignId = await createOther();
        const foreign = await client.callTool({
          name: "cast_spell",
          arguments: { playSessionId: foreignId, ...call.arguments },
        });
        expect(JSON.stringify(foreign)).toContain(
          "BATTLE_ACT_KEY_NOT_AVAILABLE",
        );
        const wrongTool = await client.callTool({
          name: "dash",
          arguments: { playSessionId, ...call.arguments },
        });
        expect(JSON.stringify(wrongTool)).toContain(
          "CHATGPT_TOOL_OPERATION_MISMATCH",
        );
        expect(await snapshot()).toEqual(before);
        const selected = await client.callTool({
          name: call.tool,
          arguments: { playSessionId, ...call.arguments },
        });
        const pending = Schema.decodeUnknownSync(ResponseSchema)(
          selected.structuredContent,
        ).chatGptBattleOperations;
        if (
          pending.kind !== "ordinaryContinuation" ||
          pending.cancellation.kind !== "available"
        )
          throw new Error("Expected cancellable Fireball inputs");
        expect(JSON.stringify(selected)).toContain("savingThrowOutcome");
        const cancelled = await client.callTool({
          name: pending.cancellation.tool,
          arguments: { playSessionId, ...pending.cancellation.arguments },
        });
        expect(cancelled.isError).not.toBe(true);
        expect(await snapshot()).toEqual(before);
        const stale = await client.callTool({
          name: call.tool,
          arguments: { playSessionId, ...call.arguments },
        });
        expect(JSON.stringify(stale)).toContain("BATTLE_ACT_KEY_NOT_AVAILABLE");
        const rediscovered = await read();
        if (rediscovered.kind !== "acts")
          throw new Error("Expected restored Acts");
        const next = rediscovered.acts.find(
          (act) => act.kind === "ready" && act.label.includes("Fireball"),
        );
        if (next?.kind !== "ready")
          throw new Error("Expected current Fireball");
        expect(next.readyCalls[0].arguments.actKey).not.toBe(
          call.arguments.actKey,
        );
        const resumed = await client.callTool({
          name: next.readyCalls[0].tool,
          arguments: { playSessionId, ...next.readyCalls[0].arguments },
        });
        expect(JSON.stringify(resumed)).toContain("savingThrowOutcome");
      },
    );
  });
  it("distinguishes a goblin's melee and ranged keys by canonical summaries", async () => {
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-ready-goblin"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        characterSeed({ initiative: 10 }),
      ],
    });
    await withBattle(session, async ({ client, playSessionId, read }) => {
      const guidance = await read();
      if (guidance.kind !== "acts") throw new Error("Expected Acts");
      const keys = new Set<string>();
      for (const weapon of ["Scimitar", "Shortbow"]) {
        const act = guidance.acts.find(
          (act) => act.kind === "ready" && act.summary.includes(weapon),
        );
        if (act?.kind !== "ready") throw new Error(`Expected ${weapon}`);
        expect(act.label).toBe("Attack");
        keys.add(act.readyCalls[0].arguments.actKey);
      }
      expect(keys.size).toBe(2);
      const bow = guidance.acts.find(
        (act) => act.kind === "ready" && act.summary.includes("Shortbow"),
      );
      if (bow?.kind !== "ready") throw new Error("Expected bow");
      const result = await client.callTool({
        name: "attack",
        arguments: { playSessionId, ...bow.readyCalls[0].arguments },
      });
      expect(JSON.stringify(result)).toContain("needsHoles");
    });
  });
});

describe("Castings of one spell through MCP", () => {
  /** The summaries of the acts with that label, as a ChatGPT host reads them. */
  async function summariesOf(session: BattleRuntimeSession, label: string) {
    let summaries: readonly string[] = [];
    await withBattle(session, async ({ read }) => {
      const guidance = await read();
      if (guidance.kind !== "acts") throw new Error("Expected Acts");
      summaries = guidance.acts.flatMap((act) =>
        act.label === label ? [act.summary] : [],
      );
    });
    return summaries;
  }

  it("names the class and the slot level a two-class caster casts through", async () => {
    const spells = { preparedSpells: [spellRecord("hideous_laughter")] };
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("cleric", 1, spells),
        casterClass("wizard", 3, spells),
        {},
        {
          spellSlots: [
            { spellLevel: 1, count: 2 },
            { spellLevel: 2, count: 1 },
          ],
        },
      ),
    );
    expect(await summariesOf(session, "Hideous Laughter")).toEqual(
      ["Cleric", "Wizard"].flatMap((className) =>
        [1, 2].map(
          (level) =>
            `Use Hideous Laughter. ${className} spell. Level ${level} Spell Slot.`,
        ),
      ),
    );
  });

  it("tells a Spell Slot from a Pact Slot", async () => {
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("sorcerer", 3, {
          preparedSpells: [spellRecord("burning_hands")],
        }),
        casterClass("warlock", 2),
        {},
        {
          spellSlots: [
            { slotPool: "spellcasting", spellLevel: 1, count: 2 },
            { slotPool: "pactMagic", spellLevel: 1, count: 1 },
          ],
        },
      ),
    );
    expect(await summariesOf(session, "Burning Hands")).toEqual([
      "Use Burning Hands. Sorcerer spell. Level 1 Spell Slot.",
      "Use Burning Hands. Sorcerer spell. Level 1 Pact Slot.",
    ]);
  });

  it("tells a feature's free casting from one with a Spell Slot", async () => {
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("ranger", 1),
        casterClass("wizard", 3),
        { resources: [rangerFavoredEnemyResource()] },
        {
          featurePreparedSpells: [
            {
              sourceUnitId: unitLibrary.requireUnit("ranger_favored_enemy").id,
              spell: spellRecord("hunters_mark"),
            },
          ],
        },
      ),
    );
    expect(new Set(await summariesOf(session, "Hunter's Mark"))).toEqual(
      new Set([
        "Use Hunter's Mark. Ranger spell. Free casting, no Spell Slot.",
        "Use Hunter's Mark. Ranger spell. Level 1 Spell Slot.",
      ]),
    );
  });

  it("names a single-class caster's slot level only where it can choose one", async () => {
    const spell = { preparedSpells: [spellRecord(fireballUnitId)] };
    const casterClassLevels = [{ className: "wizard", level: 5 }] as const;
    expect(
      await summariesOf(
        spellBattle({
          ...spell,
          casterClassLevels,
          spellSlots: [
            { spellLevel: 3, count: 1 },
            { spellLevel: 4, count: 1 },
          ],
        }),
        "Fireball",
      ),
    ).toEqual([
      "Use Fireball. Level 3 Spell Slot.",
      "Use Fireball. Level 4 Spell Slot.",
    ]);
    expect(await summariesOf(wizardBattle(), "Fireball")).toEqual([
      "Use Fireball.",
    ]);
  });
});

describe("Table reports through MCP", () => {
  const heroId = combatantId("report-hero");
  const allyId = combatantId("report-ally");
  const traitCreatureId = combatantId("report-trait-creature");
  /** The record, Medium where it leaves the size to the table. */
  function statBlock(id: string) {
    const record = assertStatBlockForTest(statBlockCatalog, statBlockId(id));
    return {
      ...record,
      statBlock: { ...record.statBlock, size: "medium" as const },
    };
  }

  function reportBattle(statBlockName: string) {
    return startBattleSessionRight({
      battleId: battleId("synthetic-table-reports"),
      combatants: [
        characterSeed({
          combatantId: heroId,
          initiative: 20,
          classLevels: [{ className: "paladin", level: 6 }],
          characterUnitRefs: [
            supportedBattleUnitRef(
              unitLibrary.requireUnit("paladin_aura_of_protection"),
            ),
          ],
        }),
        statBlockCreatureInit({
          combatantId: traitCreatureId,
          statBlock: statBlock(statBlockName),
          initiative: 15,
        }),
        statBlockCreatureInit({ combatantId: allyId, initiative: 10 }),
      ],
    });
  }

  type ReportTool = "report_light_exposure" | "report_aura_members";
  async function withReports(
    statBlockName: string,
    run: (table: {
      act: (
        tool: ReportTool,
        about: string,
      ) => Promise<{
        readonly summary: string;
        readonly requiredArguments: readonly string[];
      }>;
      report: (
        tool: ReportTool,
        about: string,
        facts: Readonly<Record<string, unknown>>,
      ) => Promise<string>;
      snapshot: () => Promise<unknown>;
    }) => Promise<void>,
  ) {
    await withBattle(
      reportBattle(statBlockName),
      async ({ client, playSessionId, read, snapshot }) => {
        async function offered(tool: ReportTool, about: string) {
          const guidance = await read();
          if (guidance.kind !== "acts") throw new Error("Expected Acts");
          const acts = guidance.acts.flatMap((act) =>
            act.kind === "tableFactsRequired" &&
            act.routing.tools.includes(tool) &&
            act.summary.includes(about)
              ? [act]
              : [],
          );
          const [act] = acts;
          if (act === undefined || acts.length !== 1)
            throw new Error(`Expected one ${tool} Act about ${about}.`);
          return act;
        }
        await run({
          act: offered,
          snapshot,
          async report(tool, about, facts) {
            const act = await offered(tool, about);
            const result = await client.callTool({
              name: tool,
              arguments: { playSessionId, ...act.arguments, ...facts },
            });
            return JSON.stringify(result);
          },
        });
      },
    );
  }

  it("records whether a creature is in the light its trait names", async () => {
    await withReports(
      "stat_block_kobold_warrior",
      async ({ act, report, snapshot }) => {
        const about = `${traitCreatureId} is in sunlight`;
        const tool = "report_light_exposure";
        expect(await act(tool, about)).toMatchObject({
          summary: `Report whether ${about}. Last report: it isn't.`,
          requiredArguments: ["inLight"],
        });
        const before = await snapshot();
        for (const facts of [
          {},
          { inLight: "yes" },
          { inLight: true, memberIds: [] },
          { inLight: true, light: "brightLight" },
        ]) {
          expect(await report(tool, about, facts)).toContain(
            "INVALID_ARGUMENTS",
          );
          expect(await snapshot()).toEqual(before);
        }
        expect(await report(tool, about, { inLight: true })).not.toContain(
          "INVALID",
        );
        expect((await act(tool, about)).summary).toContain(
          "Last report: it is.",
        );
        await report(tool, about, { inLight: false });
        expect((await act(tool, about)).summary).toContain(
          "Last report: it isn't.",
        );
      },
    );
  });

  it.each([
    { statBlockName: "stat_block_goblin_warrior", originId: heroId },
    {
      statBlockName: "stat_block_hobgoblin_captain",
      originId: traitCreatureId,
    },
  ])(
    "records who is in the aura of $originId",
    async ({ statBlockName, originId }) => {
      await withReports(statBlockName, async ({ act, report, snapshot }) => {
        const about = `of ${originId} reaches`;
        const tool = "report_aura_members";
        const offered = await act(tool, about);
        expect(offered.requiredArguments).toEqual(["memberIds"]);
        expect(offered.summary).toBe(
          `Report which creatures the ${originId === heroId ? "Aura of Protection" : "aura"} ${about}. Last report: none.`,
        );
        const before = await snapshot();
        for (const facts of [{}, { inLight: true }]) {
          expect(await report(tool, about, facts)).toContain(
            "INVALID_ARGUMENTS",
          );
        }
        expect(
          await report(tool, about, { memberIds: ["not-in-the-battle"] }),
        ).toContain("missingCombatant");
        expect(await snapshot()).toEqual(before);
        await report(tool, about, { memberIds: [allyId] });
        expect((await act(tool, about)).summary).toContain(
          `Last report: ${allyId}.`,
        );
        await report(tool, about, { memberIds: [] });
        expect((await act(tool, about)).summary).toContain(
          "Last report: none.",
        );
      });
    },
  );
});
