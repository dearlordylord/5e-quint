// spells.md:3083, "Haste": "When the spell ends, the target is Incapacitated and
// has a Speed of 0 until the end of its next turn". rules-glossary.md:455 ends a
// Wizard's own Haste as it starts its next Concentration spell, and :459 says
// "Your Concentration ends if you have the Incapacitated condition or you die."
// So nothing of the next spell lasts, even if that is Haste again.
import { describe, expect, it } from "vitest";
import { conditionsOf } from "./chosen-target-battle.test-support.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import {
  castsAtWilling,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import {
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const HASTE = castsSpell("Haste");

/** The tools make a Wizard 9, who goes before the Ogre. */
async function startsBattle(table: Table): Promise<void> {
  await createsCaster(table, "wizard9", {
    name: CASTER,
    alsoPrefers: ["haste"],
  });
  await table.played("start_battle", {
    battleId: "battle:haste-twice",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: `character:draft%3A${CASTER}`,
        combatantId: CASTER,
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

const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

describe.each(SURFACES)("Haste played on the %s surface", (surface) => {
  it("leaves a Wizard who casts it on itself again tired, with neither spell", () =>
    Table.openSaved(surface, async (table) => {
      await startsBattle(table);
      await table.act(HASTE, [castsAtWilling(CASTER)]);
      await table.endTurn();
      await table.endTurn();
      expect(await labels(table)).toContain("End Concentration");

      const asked: Json[] = [];
      const again = await table.act(HASTE, [
        noting(asked),
        castsAtWilling(CASTER),
      ]);
      expect(asked.map(({ kind }) => kind)).toEqual(["targetChoice"]);
      expect(again.operation.result.result?.tag).toBe("resolved");
      expect(await conditionsOf(table, CASTER)).toContain("incapacitated");
      expect(await labels(table)).toEqual(["End Turn"]);
      await table.endTurn();
      await table.endTurn();

      // Its next turn, which it can only end.
      expect(await conditionsOf(table, CASTER)).toContain("incapacitated");
      expect(await labels(table)).toEqual(["End Turn"]);
      await table.endTurn();
      expect(await conditionsOf(table, CASTER)).not.toContain("incapacitated");
      await table.endTurn();
      expect(await labels(table)).toContain("Move");
      await table.goesOn();
    }));
});

playsGoOnRecord(import.meta.filename);
