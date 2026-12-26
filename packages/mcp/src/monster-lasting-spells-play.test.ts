import { describe, expect, it } from "vitest";
import { Schema } from "effect";
import {
  failsSave,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { SURFACES, Table } from "./damage-reaction-table.test-support.ts";

async function startsMonsterBattle(table: Table, monster: string) {
  const listed = Schema.decodeUnknownSync(
    Schema.Struct({
      isError: Schema.optionalKey(Schema.Boolean),
      content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
    }),
  )(
    await table.connection.client.callTool({
      name: "list_stat_blocks",
      arguments: {
        query: monster.replace("stat_block_", "").replaceAll("_", " "),
      },
    }),
  );
  expect(listed.isError, listed.content[0].text).not.toBe(true);
  const summary = Schema.decodeUnknownSync(
    Schema.Struct({
      statBlocks: Schema.Array(
        Schema.Struct({
          statBlockId: Schema.String,
          size: Schema.Struct({
            kind: Schema.String,
            options: Schema.optionalKey(Schema.Array(Schema.String)),
          }),
          usesDependOnLair: Schema.Boolean,
        }),
      ),
    }),
  )(JSON.parse(listed.content[0].text)).statBlocks.find(
    ({ statBlockId }) => statBlockId === monster,
  );
  if (summary === undefined)
    throw new Error(`Missing offered monster ${monster}.`);
  const [size] = summary.size.options ?? [];

  const started = await table.call("start_battle", {
    battleId: "battle:monster-lasting-spells",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "statBlock",
        statBlockId: summary.statBlockId,
        ...(summary.size.kind === "alternatives" ? { size } : {}),
        ...(summary.usesDependOnLair ? { inLair: false } : {}),
        combatantId: "caster",
        initiative: 20,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: "ogre",
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  expect(started.refused, started.text).toBe(false);
}

describe.each(SURFACES)("monster lasting spells on %s", (surface) => {
  it.each([
    {
      monster: "stat_block_cloud_giant",
      spell: "Fog Cloud",
      kind: "persistentAreaTraitArea",
      expected: "heavilyObscured",
    },
    {
      monster: "stat_block_mummy_lord",
      spell: "Insect Plague",
      kind: "anchoredPointOriginSphereArea",
      expected: "lightlyObscured",
    },
    {
      monster: "stat_block_drider",
      spell: "Web",
      kind: "pointOriginCubeArea",
      expected: "lightlyObscured",
    },
    {
      monster: "stat_block_drider",
      spell: "Darkness",
      kind: "magicalDarknessArea",
      expected: "magicalDarkness",
    },
  ])(
    "$spell cast by $monster remains an area",
    async ({ monster, spell, kind, expected }) => {
      await Table.open(surface, async (table) => {
        await startsMonsterBattle(table, monster);
        await table.act(
          ({ label }) => label.includes(spell),
          [
            (hole) =>
              hole.kind === "spellAreaChoice"
                ? {
                    value: {
                      kind,
                      ...(kind === "magicalDarknessArea"
                        ? { spellCreatedLightOverlaps: [] }
                        : {}),
                      areaId: "fog",
                      originAnchor: { kind: "tableSelectedPoint" },
                    },
                  }
                : undefined,
          ],
        );
        const state = await table.call("read_battle_state", {});
        expect(state.text).toContain(expected);
        if (spell === "Web") {
          await table.endTurn();
          const acts = await table.acts();
          expect(acts.map(({ label }) => label)).toContain("ogre Enters Web");
          const restrained = await table.act(
            ({ label }) => label === "ogre Starts Its Turn in Web",
            [failsSave("ogre")],
          );
          expect(
            restrained.operation.result.envelope.checkpoint.combatants.find(
              ({ combatantId }) => combatantId === "ogre",
            )?.conditions,
          ).toContain("restrained");
        }
        await table.goesOn();
      });
    },
  );
  it("the Glabrezu's Confusion asks its behavior die and repeat save", async () => {
    await Table.open(surface, async (table) => {
      await startsMonsterBattle(table, "stat_block_glabrezu");
      await table.act(
        ({ label }) => label.includes("Confusion"),
        [
          failsSave("ogre", {
            originAnchorId: "caster",
            affectedTargetIds: ["ogre"],
          }),
        ],
      );
      const turn = await table.act(
        ({ label }) => label === "End Turn",
        [rollsSpellDamage(2)],
      );
      expect(turn.operation.result.envelope.checkpoint.currentActorId).toBe(
        "ogre",
      );
      const acts = await table.acts();
      expect(acts.some(({ label }) => label.includes("Greatclub"))).toBe(false);
      await table.act(
        ({ label }) => label === "End Turn",
        [
          (hole) =>
            hole.kind === "savingThrowOutcome"
              ? {
                  value: {
                    outcomes: [
                      {
                        targetId: "ogre",
                        succeeded: true,
                        d20TestRoll: { tag: "single", naturalD20: 20 },
                      },
                    ],
                  },
                }
              : undefined,
        ],
      );
      await table.goesOn();
    });
  });
  it("the Drider's Faerie Fire makes the outlined Ogre emit dim light", async () => {
    await Table.open(surface, async (table) => {
      await startsMonsterBattle(table, "stat_block_drider");
      await table.act(
        ({ label }) => label.includes("Faerie Fire"),
        [
          failsSave("ogre", {
            originAnchorId: "caster",
            affectedTargetIds: ["ogre"],
          }),
        ],
      );
      const state = await table.call("read_battle_state", {});
      expect(JSON.stringify(state.json)).toContain('"kind":"dim"');
      await table.goesOn();
    });
  });
});
