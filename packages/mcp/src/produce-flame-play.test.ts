// .references/srd-5.2.1/spells.md:4377 (Produce Flame): the flame "remains
// there for the duration" and the spell "ends if you cast it again". "Until the
// spell ends, you can take a Magic action to hurl fire".
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import {
  castsAt,
  misses,
  rolls,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import type { ActSchema } from "./damage-reaction-played.test-support.ts";
import {
  casts,
  hitPointsOf,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { castsAtDoor } from "./object-target-answers.test-support.ts";

const LightsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          lightEmitters: Schema.Array(
            Schema.Struct({
              attachment: Schema.Struct({ combatantId: Schema.String }),
              emission: Schema.Struct({
                brightRadiusFeet: Schema.Number,
                dimAdditionalFeet: Schema.Number,
              }),
              expiresAt: Schema.Struct({ durationTicks: Schema.Number }),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** Every light in the battle. */
async function lights(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(LightsSchema)(json).operation.result.envelope
    .checkpoint.lightEmitters;
}

const druidsFlame = (durationTicks: number) => ({
  attachment: { combatantId: "druid" },
  emission: { brightRadiusFeet: 20, dimAdditionalFeet: 20 },
  expiresAt: { durationTicks },
});

/** The act that hurls the burning flame, not the one that casts it again. */
const hurls = (act: typeof ActSchema.Type): boolean =>
  casts("Produce Flame")(act) &&
  (act.initialHoles?.some((hole) => hole.kind === "targetChoice") === true ||
    act.readyCalls?.some((call) => call.tool === "hurl_spell_light") === true);
const castsFlame = (act: typeof ActSchema.Type): boolean =>
  casts("Produce Flame")(act) && !hurls(act);

const flamePlayed = (table: Table): void =>
  table.actPlayed("produce_flame", [
    "spell.invocation-damage-save-or-attack",
    "spell.invocation-held-light-emitter",
  ]);

/** A created Druid 9, whose turn it is, and an Ogre. */
async function startsBattle(table: Table) {
  await createsCaster(table, "druid", { alsoPrefers: ["produce_flame"] });
  return table.played("start_battle", {
    battleId: "battle:produce-flame",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: "character:draft%3Adruid",
        combatantId: "druid",
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

describe.each(SURFACES)("Produce Flame through %s MCP tools", (surface) => {
  it(
    "keeps the flame after a hurl and hurls again next turn",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        const started = await startsBattle(table);
        await table.act(castsFlame, []);
        const first = await table.act(hurls, [
          castsAt(OGRE, () => [], { distanceFeet: 30 }),
          rolls(25),
          rollsSpellDamage(4, 5),
        ]);
        const initialHp = hitPointsOf(started, OGRE);
        const priorHp = hitPointsOf(first, OGRE);
        if (initialHp === undefined || priorHp === undefined) {
          throw new Error("Expected the Ogre's Hit Points.");
        }
        expect(priorHp).toBeLessThan(initialHp);
        await table.endTurn();
        await table.endTurn();
        const second = await table.act(hurls, [
          castsAt(OGRE, () => [], { distanceFeet: 30 }),
          rolls(25),
          rollsSpellDamage(4, 5),
        ]);
        expect(hitPointsOf(second, OGRE)).toBe(priorHp - (initialHp - priorHp));
        flamePlayed(table);
        await table.goesOn();
      });
    },
  );

  it(
    "keeps one light through a miss, an object and a new casting",
    { timeout: 300_000 },
    async () => {
      await Table.openSaved(surface, async (table) => {
        await startsBattle(table);
        await table.act(castsFlame, []);
        await table.act(hurls, [
          castsAt(OGRE, () => [], { distanceFeet: 30 }),
          misses,
        ]);
        expect(await lights(table)).toEqual([druidsFlame(100)]);
        await table.endTurn();
        await table.endTurn();
        await table.reopen();
        await table.act(hurls, [
          castsAtDoor(),
          rolls(25),
          rollsSpellDamage(4, 5),
        ]);
        expect(await lights(table)).toEqual([druidsFlame(99)]);
        await table.act(castsFlame, []);
        expect(await lights(table)).toEqual([druidsFlame(100)]);
        flamePlayed(table);
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
