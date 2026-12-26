import { describe, expect, it } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import {
  castsAt,
  rolls,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  casts,
  hitPointsOf,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

describe.each(SURFACES)("Produce Flame through %s MCP tools", (surface) => {
  it(
    "keeps the flame after a hurl and hurls again next turn",
    { timeout: 300_000 },
    async () => {
      await Table.open(surface, async (table) => {
        await createsCaster(table, "druid", { alsoPrefers: ["produce_flame"] });
        const started = await table.played("start_battle", {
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
        await table.act(casts("Produce Flame"), []);
        const first = await table.act(casts("Produce Flame"), [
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
        const second = await table.act(
          (act) =>
            casts("Produce Flame")(act) &&
            (act.initialHoles?.some((hole) => hole.kind === "targetChoice") ===
              true ||
              act.readyCalls?.some(
                (call) => call.tool === "hurl_spell_light",
              ) === true),
          [
            castsAt(OGRE, () => [], { distanceFeet: 30 }),
            rolls(25),
            rollsSpellDamage(4, 5),
          ],
        );
        expect(hitPointsOf(second, OGRE)).toBe(priorHp - (initialHp - priorHp));
        table.actPlayed("produce_flame", [
          "spell.invocation-damage-save-or-attack",
          "spell.invocation-held-light-emitter",
        ]);
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
