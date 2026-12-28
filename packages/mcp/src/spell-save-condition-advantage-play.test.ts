import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  PlayedSchema,
} from "./damage-reaction-played.test-support.ts";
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
      actionCancellation: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("available"),
          tool: Schema.Literal("cancel_battle_action"),
          arguments: JsonSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("unavailable"),
          reason: Schema.String,
        }),
      ]),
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

async function opensSave(
  table: Table,
  { spell }: Case,
  surface: (typeof SURFACES)[number],
) {
  const beforeSave = (hole: Json) =>
    hole.kind === "abilityChoice"
      ? { value: "wis" }
      : (touches(TARGET)(hole) ?? castsAt(TARGET)(hole));
  let beforeCast = (await table.played("read_battle_state", {})).operation
    .result.envelope.checkpoint;
  const open = async () => {
    beforeCast = (await table.played("read_battle_state", {})).operation.result
      .envelope.checkpoint;
    const act = (await table.acts()).find(castsSpell(spell));
    if (act === undefined) throw new Error(`Expected offered ${spell}.`);
    if (surface === "regular") {
      const save = act.initialHoles?.find(
        ({ kind }) => kind === "savingThrowOutcome",
      );
      if (save !== undefined)
        return { kind: "offered" as const, hole: save, subject: act.subject };
      for (const hole of act.initialHoles ?? []) {
        const fill = beforeSave(hole);
        if (fill !== undefined)
          return {
            kind: "selected" as const,
            played: await table.answer(act.subject, {
              kind: hole.kind,
              holeId: hole.holeId,
              ...fill,
            }),
          };
      }
      throw new Error(`Expected an offered initial ${spell} question.`);
    }
    const [ready] = act.readyCalls ?? [];
    if (ready === undefined) throw new Error(`Expected offered ${spell} call.`);
    return {
      kind: "selected" as const,
      played: await table.played(ready.tool, ready.arguments),
    };
  };
  const initial = await open();
  if (initial.kind === "offered") return { ...initial, beforeCast };
  let selected = initial.played;
  const { actionCancellation } = Schema.decodeUnknownSync(CancellationSchema)(
    (await table.call("read_battle_state", {})).json,
  ).operation.result;
  if (actionCancellation.kind === "available") {
    const cancelled = await table.call(
      actionCancellation.tool,
      actionCancellation.arguments,
    );
    expect(cancelled.refused).toBe(false);
    expect(
      (await table.played("read_battle_state", {})).operation.result.envelope
        .checkpoint.combatants,
    ).toEqual(beforeCast.combatants);
    await table.endTurn();
    await table.endTurn();
    const reopened = await open();
    if (reopened.kind === "offered") return { ...reopened, beforeCast };
    selected = reopened.played;
  } else {
    expect(actionCancellation.reason).toBe("revealedDefense");
  }
  await expect(table.settle(selected, [beforeSave])).rejects.toThrow(
    "Nobody answers",
  );
  const opened = await table.played("read_battle_state", {});
  const hole = opened.operation.result.envelope.frontier.holes?.find(
    ({ kind }) => kind === "savingThrowOutcome",
  );
  if (hole === undefined) throw new Error("Expected the offered spell save.");
  return {
    hole,
    subject: opened.operation.result.envelope.frontier.replaySubject,
    beforeCast,
  };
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
// Charmed, Contagion (:1313) Poisoned, and Hold Person (:3207) Paralyzed.
describe.each(SURFACES)("a species' spell save on %s", (surface) => {
  it.each(CASES)("$species saves against $spell", async (scenario) => {
    await Table.open(surface, async (table) => {
      await startsBattle(table, scenario);
      let { hole, subject, beforeCast } = await opensSave(
        table,
        scenario,
        surface,
      );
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
      const beforeWrong = (await table.played("read_battle_state", {}))
        .operation.result.envelope.checkpoint.combatants;
      for (const wrong of wrongRolls) {
        const refused = await table.call(
          surface === "chatgpt" ? "provide_battle_input" : "fill_battle_hole",
          {
            ...(surface === "regular" ? { subject } : {}),
            fill: saveAnswer(hole, scenario.spell, wrong),
          },
        );
        if (!refused.refused) {
          const result = Schema.decodeUnknownSync(PlayedSchema)(refused.json)
            .operation.result.result;
          expect(result?.tag, result?.message).toBe("invalid");
        }
        expect(
          (await table.played("read_battle_state", {})).operation.result
            .envelope.checkpoint.combatants,
        ).toEqual(beforeWrong);
      }
      const { actionCancellation } = Schema.decodeUnknownSync(
        CancellationSchema,
      )((await table.call("read_battle_state", {})).json).operation.result;
      if (actionCancellation.kind === "available") {
        const cancelled = await table.call(
          actionCancellation.tool,
          actionCancellation.arguments,
        );
        expect(cancelled.refused).toBe(false);
        expect(
          (await table.played("read_battle_state", {})).operation.result
            .envelope.checkpoint.combatants,
        ).toEqual(beforeCast.combatants);
        await table.endTurn();
        await table.endTurn();
        ({ hole, subject, beforeCast } = await opensSave(
          table,
          scenario,
          surface,
        ));
      } else {
        expect(["revealedDefense", "noPendingTransaction"]).toContain(
          actionCancellation.reason,
        );
      }
      const saved = await table.answer(
        subject,
        saveAnswer(hole, scenario.spell, correctRoll),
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
