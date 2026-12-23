import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import {
  decodeCreatureImmunityDeclarationSync,
  decodeStatBlockRecordSync,
} from "@dnd/surface/surface/schema";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { srdUnitCollection } from "@dnd/surface/surface/unit-catalog";
import { SrdUnitRecordSchema } from "@dnd/surface/surface/schema";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { contentToolDefinitions, statBlockSummary } from "./content-tools.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";
import { battleToolWireArgs } from "../test-support/battle-tool-wire-args.ts";
import { StartBattleOutputSchema } from "./battle-tool-output.ts";

const CatalogUnitListSchema = Schema.Struct({
  unitsByKind: Schema.Record(
    Schema.String,
    Schema.Array(Schema.Struct({ id: Schema.String })),
  ),
});

const StatBlockListSchema = Schema.Struct({
  statBlocks: Schema.Array(Schema.Struct({ statBlockId: Schema.String })),
  nextOffset: Schema.NullOr(Schema.Number),
});
const StatBlockSummaryListSchema = Schema.Struct({
  statBlocks: Schema.Array(
    Schema.Struct({
      statBlockId: Schema.String,
      size: Schema.Union([
        Schema.Struct({ kind: Schema.Literal("fixed"), size: Schema.String }),
        Schema.Struct({
          kind: Schema.Literal("alternatives"),
          options: Schema.Array(Schema.String),
        }),
      ]),
    }),
  ),
  next: Schema.String,
});

function payload(response: ReturnType<typeof handleToolCall>): unknown {
  return jsonContentPayload(response);
}

const UnitDetailOutputSchema = Schema.Struct({
  unitRecordJson: Schema.String,
});

function unitDetailPayload(response: ReturnType<typeof handleToolCall>) {
  const encoded = Schema.decodeUnknownSync(UnitDetailOutputSchema)(
    payload(response),
  ).unitRecordJson;
  return Schema.decodeUnknownSync(SrdUnitRecordSchema)(JSON.parse(encoded));
}

describe("MCP Stat Block summaries", () => {
  test("projects authored names and ordered procedure summaries", () => {
    const root = createMcpPlaySessionRoot();
    const base = assertStatBlockForTest(
      root.statBlockCatalog,
      statBlockId("stat_block_goblin_warrior"),
    );
    const firstAction = base.statBlock.actions?.[0];
    if (firstAction === undefined) {
      throw new Error("Goblin Warrior fixture must have an action");
    }
    const summary = statBlockSummary({
      ...base,
      id: statBlockId("stat_block_synthetic_summary"),
      name: "Synthetic Summary Creature",
      statBlock: {
        ...base.statBlock,
        actions: [
          {
            kind: "textOnly",
            procedureOrdinal: firstAction.procedureOrdinal,
            name: "Unmodeled Roar",
            description: "A synthetic procedure retained for presentation.",
            reason: "unsupported_procedure_family",
            resourceRefs: { kind: "none" },
          },
        ],
        creatureType: "beast",
        immunities: decodeCreatureImmunityDeclarationSync({
          conditions: ["poisoned"],
        }),
        resistances: {
          kind: "choose_one_from",
          options: ["cold", "fire"],
        },
      },
    });

    expect(summary).toMatchObject({
      armorClass: 15,
      attacks: [],
      conditionImmunities: ["poisoned"],
      creatureType: "beast",
      damageImmunities: [],
      damageResistanceChoices: ["cold", "fire"],
      damageResistances: [],
      hitPoints: 10,
      initiativeModifier: 2,
      name: "Synthetic Summary Creature",
      orderedProcedures: expect.arrayContaining([
        expect.objectContaining({
          section: "action",
          procedureOrdinal: 1,
          kind: "textOnly",
          name: "Unmodeled Roar",
          reason: "unsupported_procedure_family",
          resourceRefs: { kind: "none" },
        }),
      ]),
      statBlockId: "stat_block_synthetic_summary",
    });
  });

  test.each([
    [
      "stat_block_guard",
      {
        attackName: "Spear",
        reachFeet: 5,
        normalRangeFeet: 20,
        longRangeFeet: 60,
        thrownWeapon: { kind: "gear", item: "Spear", quantity: 1 },
      },
    ],
    [
      "stat_block_salamander",
      {
        attackName: "Flame Spear",
        reachFeet: 5,
        normalRangeFeet: 20,
        longRangeFeet: 60,
        thrownWeapon: { kind: "returns", to: "hand" },
      },
    ],
    [
      "stat_block_mage",
      {
        attackName: "Arcane Burst",
        reachFeet: 5,
        normalRangeFeet: 120,
        longRangeFeet: 120,
      },
    ],
    [
      "stat_block_bugbear_warrior",
      {
        attackName: "Light Hammer",
        advantageWhen: "target_is_grappled_by_source",
        reachFeet: 10,
        normalRangeFeet: 20,
        longRangeFeet: 60,
        thrownWeapon: { kind: "gear", item: "Light Hammer", quantity: 3 },
      },
    ],
  ])("summarises %s's Melee or Ranged attack", (id, attack) => {
    const { statBlockCatalog } = createMcpPlaySessionRoot();
    const { attacks } = statBlockSummary(
      assertStatBlockForTest(statBlockCatalog, statBlockId(id)),
    );

    expect(
      attacks.filter(({ attackType }) => attackType === "melee_or_ranged"),
    ).toEqual([
      {
        attackType: "melee_or_ranged",
        attackBonus: expect.any(Number),
        onHit: expect.any(Array),
        ...attack,
      },
    ]);
  });

  test("exposes authored alternative Sizes before battle admission", () => {
    const root = createMcpPlaySessionRoot();
    const bandit = assertStatBlockForTest(
      root.statBlockCatalog,
      statBlockId("stat_block_bandit"),
    );

    expect(statBlockSummary(bandit).size).toEqual({
      kind: "alternatives",
      options: ["medium", "small"],
    });
  });

  test("says whose uses depend on the lair", () => {
    const root = createMcpPlaySessionRoot();
    const usesDependOnLair = (id: string) =>
      statBlockSummary(
        assertStatBlockForTest(root.statBlockCatalog, statBlockId(id)),
      ).usesDependOnLair;
    expect(usesDependOnLair("stat_block_lich")).toBe(true);
    expect(usesDependOnLair("stat_block_balor")).toBe(false);
    expect(usesDependOnLair("stat_block_bandit")).toBe(false);
  });

  test("lists, discovers, and starts each Bandit Size alternative", () => {
    for (const size of ["medium", "small"] as const) {
      const root = createMcpPlaySessionRoot();
      const listed = Schema.decodeUnknownSync(StatBlockSummaryListSchema)(
        payload(handleToolCall(root, "list_stat_blocks", { query: "Bandit" })),
      );
      const bandit = listed.statBlocks.find(
        (summary) => summary.statBlockId === "stat_block_bandit",
      );
      expect(bandit?.size).toEqual({
        kind: "alternatives",
        options: ["medium", "small"],
      });
      if (bandit === undefined || bandit.size.kind !== "alternatives") {
        throw new Error(
          "list_stat_blocks must expose Bandit Size alternatives",
        );
      }
      expect(bandit.size.options).toContain(size);

      const started = Schema.decodeUnknownSync(StartBattleOutputSchema)(
        payload(
          handleToolCall(
            root,
            "start_battle",
            battleToolWireArgs("start_battle", {
              battleId: `battle:bandit-${size}`,
              initiativeMode: "direct",
              initialCombatants: [
                {
                  kind: "statBlock",
                  statBlockId: "stat_block_bandit",
                  combatantId: "bandit",
                  initiative: 10,
                  admissionSource: { kind: "encounterParticipant" },
                  size,
                  ammunitionStocks: [{ ammunition: "bolt", remaining: 20 }],
                },
              ],
              companionAdmissions: [],
            }),
          ),
        ),
      );
      expect(started.envelope).not.toBeNull();
      expect(started.session.battleState).toMatchObject({
        tag: "activeBattle",
        battleId: `battle:bandit-${size}`,
      });
    }
  });
});

describe("MCP installed SRD catalog tools", () => {
  test("publish stateless presence-only contracts", () => {
    const catalogDefinitions = contentToolDefinitions.filter(
      (definition) => definition.name !== "describe_mcp_workflow",
    );

    for (const definition of catalogDefinitions) {
      expect(definition.description).toMatch(
        /catalog presence|catalog detail/i,
      );
      expect(definition.inputSchema.properties).not.toHaveProperty(
        "playSessionId",
      );
      expect(JSON.stringify(definition.outputSchema)).not.toMatch(
        /"supported"/,
      );
    }
  });

  test("lists every canonical installed SRD Unit and Stat Block", () => {
    const root = createMcpPlaySessionRoot();
    const units = Schema.decodeUnknownSync(CatalogUnitListSchema)(
      payload(handleToolCall(root, "list_catalog_units", {})),
    );
    const statBlockIds: string[] = [];
    let offset: number | null = 0;
    do {
      const page = Schema.decodeUnknownSync(StatBlockListSchema)(
        payload(handleToolCall(root, "list_stat_blocks", { offset })),
      );
      statBlockIds.push(
        ...page.statBlocks.map(({ statBlockId }) => statBlockId),
      );
      offset = page.nextOffset;
    } while (offset !== null);

    expect(
      Object.values(units.unitsByKind)
        .flat()
        .map(({ id }) => id)
        .sort(),
    ).toEqual(srdUnitCollection.units.map(({ id }) => id).sort());
    expect(statBlockIds.sort()).toEqual(
      srdStatBlockCollection.statBlocks.map(({ id }) => id).sort(),
    );
  });

  test("inspects one canonical installed Unit without claiming executability", () => {
    const root = createMcpPlaySessionRoot();
    const installed = srdUnitCollection.units.find(
      (unit) => unit.id === "message",
    );
    expect(installed).toBeDefined();

    expect(
      payload(
        handleToolCall(root, "inspect_catalog_unit", {
          unitId: "   ",
        }),
      ),
    ).toMatchObject({
      details: { code: "INVALID_ARGUMENTS" },
    });
    expect(
      unitDetailPayload(
        handleToolCall(root, "inspect_catalog_unit", {
          unitId: "message",
        }),
      ),
    ).toEqual(installed);
    expect(
      payload(
        handleToolCall(root, "inspect_catalog_unit", {
          unitId: "synthetic_missing_unit",
        }),
      ),
    ).toEqual({
      error: "Unknown installed SRD Unit: synthetic_missing_unit",
      details: {
        code: "UNKNOWN_CATALOG_UNIT",
        unitId: "synthetic_missing_unit",
        recovery:
          "Call list_catalog_units and retry with one returned Unit id.",
      },
    });
  });

  test("retains nested spellcasting group resource references", () => {
    const root = createMcpPlaySessionRoot();
    const base = assertStatBlockForTest(
      root.statBlockCatalog,
      statBlockId("stat_block_goblin_warrior"),
    );
    const restriction = {
      authoredExpression: "restricted to the synthetic invoker",
      deltas: [{ kind: "target_limit", target: "self" }],
    } as const;
    const summary = statBlockSummary(
      decodeStatBlockRecordSync({
        ...base,
        id: statBlockId("stat_block_synthetic_spellcasting_summary"),
        name: "Synthetic Spellcasting Creature",
        provenance: {
          kind: "synthetic-test",
          section: "mcp-spellcasting-summary",
        },
        statBlock: {
          ...base.statBlock,
          actions: [
            {
              kind: "executable",
              procedureOrdinal: 1,
              procedure: {
                kind: "spellcasting",
                name: "Synthetic Spellcasting",
                ability: "int",
                groups: [
                  {
                    kind: "limited",
                    resourceRefs: { kind: "some", ordinals: [1] },
                    spells: [
                      {
                        spellId: "magic_missile",
                        count: 2,
                        castAtLevel: 3,
                        restriction,
                      },
                      { spellId: "shield" },
                    ],
                  },
                ],
              },
              resourceRefs: { kind: "none" },
            },
          ],
          resources: [
            {
              ordinal: 1,
              ownership: "shared",
              limit: { kind: "daily", uses: 1 },
            },
          ],
        },
      }),
    );

    expect(summary.orderedProcedures).toEqual(
      expect.arrayContaining([
        {
          section: "action",
          procedureOrdinal: 1,
          kind: "executable",
          procedureKind: "spellcasting",
          name: "Synthetic Spellcasting",
          resourceRefs: { kind: "none" },
          spellcastingGroups: [
            {
              kind: "limited",
              resourceRefs: { kind: "some", ordinals: [1] },
              spells: [
                {
                  spellId: "magic_missile",
                  count: 2,
                  castAtLevel: 3,
                  restriction,
                },
                { spellId: "shield" },
              ],
            },
          ],
        },
      ]),
    );

    const spellcastingProcedure = summary.orderedProcedures.find(
      (procedure) =>
        procedure.kind === "executable" &&
        procedure.procedureKind === "spellcasting",
    );
    if (
      spellcastingProcedure?.kind !== "executable" ||
      spellcastingProcedure.procedureKind !== "spellcasting"
    ) {
      throw new Error("Expected spellcasting procedure summary.");
    }
    const [spellcastingGroup] = spellcastingProcedure.spellcastingGroups ?? [];
    if (spellcastingGroup === undefined) {
      throw new Error("Expected spellcasting group summary.");
    }
    const [completeSpell, minimalSpell] = spellcastingGroup.spells;
    expect(completeSpell).toEqual({
      spellId: "magic_missile",
      count: 2,
      castAtLevel: 3,
      restriction,
    });
    expect(minimalSpell).toEqual({ spellId: "shield" });
    expect(minimalSpell).not.toHaveProperty("count");
    expect(minimalSpell).not.toHaveProperty("castAtLevel");
    expect(minimalSpell).not.toHaveProperty("restriction");
  });
});

describe("read-only Stat Block inspection", () => {
  test("reads the canonical record without selecting it and rejects Unit ids", () => {
    const root = createMcpPlaySessionRoot();
    const before = root.sessionStore.snapshot();
    const statBlock = srdStatBlockCollection.statBlocks.find(
      ({ id }) => id === "stat_block_giant_vulture",
    );
    if (statBlock === undefined)
      throw new Error("Expected installed Stat Block");
    const detail = Schema.decodeUnknownSync(
      Schema.Struct({
        statBlockRecordJson: Schema.String,
      }),
    )(
      payload(
        handleToolCall(root, "inspect_stat_block", {
          statBlockId: statBlock.id,
        }),
      ),
    );
    expect(JSON.parse(detail.statBlockRecordJson)).toEqual(statBlock);
    expect(root.sessionStore.snapshot()).toEqual(before);
    expect(
      payload(
        handleToolCall(root, "inspect_stat_block", { statBlockId: "message" }),
      ),
    ).toMatchObject({
      details: {
        code: "UNKNOWN_STAT_BLOCK",
        recovery: expect.stringContaining("list_stat_blocks"),
      },
    });
    expect(
      payload(
        handleToolCall(root, "inspect_catalog_unit", { unitId: statBlock.id }),
      ),
    ).toMatchObject({ details: { code: "UNKNOWN_CATALOG_UNIT" } });
    expect(
      contentToolDefinitions.find((tool) => tool.name === "inspect_stat_block")
        ?.annotations.readOnlyHint,
    ).toBe(true);
  });
});
