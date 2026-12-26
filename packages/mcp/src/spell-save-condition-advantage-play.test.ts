import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Json,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { touches } from "./nowhere-to-go-battle.test-support.ts";

const CASTER = "caster";
const TARGET = "target";
const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        kind: Schema.Literal("available"),
        tool: Schema.Literal("cancel_battle_action"),
        arguments: JsonSchema,
      }),
    }),
  }),
});
const ModesSchema = Schema.Struct({
  targetRollModes: Schema.Array(
    Schema.Struct({ targetId: Schema.String, rollMode: Schema.String }),
  ),
});

const CASES = [
  {
    spell: "Hypnotic Pattern",
    spellId: "hypnotic_pattern",
    caster: "wizard9",
    species: "species_elf",
    mode: "advantage",
  },
  {
    spell: "Contagion",
    spellId: "contagion",
    caster: "cleric",
    species: "species_dwarf",
    mode: "advantage",
  },
  {
    spell: "Hold Person",
    spellId: "hold_person",
    caster: "cleric",
    species: "species_elf",
    mode: "normal",
  },
] as const;
type Case = (typeof CASES)[number];

async function startsBattle(table: Table, { caster, spellId, species }: Case) {
  await createsCaster(table, caster, { name: CASTER, alsoPrefers: [spellId] });
  await createsCaster(table, "wizard", { name: TARGET, species });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:trait-spell-save",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [CASTER, TARGET].map((id, index) => ({
      kind: "characterSession",
      characterId: `character:draft%3A${id}`,
      combatantId: id,
      initiative: 20 - index,
      ammunitionStocks: [],
    })),
  });
  expect(refused, text).toBe(false);
}

async function opensSave(table: Table, { spell }: Case) {
  await expect(
    table.act(
      castsSpell(spell),
      spell === "Hypnotic Pattern"
        ? []
        : [(hole) => touches(TARGET)(hole) ?? castsAt(TARGET)(hole)],
    ),
  ).rejects.toThrow("Nobody answers");
  const opened = await table.played("read_battle_state", {});
  const hole = opened.operation.result.envelope.frontier.holes?.find(
    ({ kind }) => kind === "savingThrowOutcome",
  );
  if (hole === undefined) throw new Error("Expected the offered spell save.");
  return hole;
}

function saveAnswer(hole: Json, spell: string, roll: Json): Json {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      ...(spell === "Hypnotic Pattern"
        ? {
            area: {
              kind: "saveGatedAreaControlArea",
              originAnchorId: TARGET,
              affectedTargetIds: [TARGET],
              cubeSideFeet: 30,
              affectedCreatureWitnesses: [
                { targetId: TARGET, inCube: true, canSeePattern: true },
              ],
            },
          }
        : {}),
      outcomes: [{ targetId: TARGET, succeeded: true, d20TestRoll: roll }],
    },
  };
}

// character-origins.md:172,229. Hypnotic Pattern (spells.md:3255) applies
// Charmed, Contagion (:1313) Poisoned, and Hold Person (:3204) Paralyzed.
describe.each(SURFACES)("a species' spell save on %s", (surface) => {
  it.each(CASES)("$species saves against $spell", async (scenario) => {
    await Table.open(surface, async (table) => {
      await startsBattle(table, scenario);
      const hole = await opensSave(table, scenario);
      const projected = Schema.decodeUnknownSync(ModesSchema)(
        hole,
      ).targetRollModes.find(({ targetId }) => targetId === TARGET)?.rollMode;
      expect(projected ?? "normal").toBe(scenario.mode);
      const correctRoll =
        scenario.mode === "advantage"
          ? { tag: "multiple", first: 2, second: 20, rollMode: "advantage" }
          : { tag: "single", naturalD20: 20 };
      const wrongRolls =
        scenario.mode === "advantage"
          ? [
              { tag: "single", naturalD20: 20 },
              {
                tag: "multiple",
                first: 2,
                second: 20,
                rollMode: "disadvantage",
              },
              { tag: "multiple", first: 2, second: 21, rollMode: "advantage" },
            ]
          : [{ tag: "multiple", first: 2, second: 20, rollMode: "advantage" }];
      for (const wrong of wrongRolls) {
        const refused = await table.tries(
          saveAnswer(hole, scenario.spell, wrong),
        );
        expect(refused.refused, refused.text).toBe(true);
      }
      const { actionCancellation } = Schema.decodeUnknownSync(
        CancellationSchema,
      )((await table.call("read_battle_state", {})).json).operation.result;
      const cancelled = await table.call(
        actionCancellation.tool,
        actionCancellation.arguments,
      );
      expect(cancelled.refused, cancelled.text).toBe(false);
      await table.endTurn();
      await table.endTurn();

      const retried = await opensSave(table, scenario);
      const saved = await table.answer(
        undefined,
        saveAnswer(retried, scenario.spell, correctRoll),
      );
      expect(saved.operation.result.result?.tag).toBe("resolved");
      expect(
        saved.operation.result.envelope.checkpoint.combatants.find(
          ({ combatantId }) => combatantId === TARGET,
        )?.conditions,
      ).toEqual([]);
      await table.goesOn();
    });
  });
});
