// SRD 5.2.1 spells.md, Fly: a target still aloft falls when the spell ends.
// rules-glossary.md, Falling: landing damage is Bludgeoning and leaves the
// creature Prone unless it avoids taking any damage. No prepared sheet is loaded.
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  castsAtWilling,
  landsFor,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const CASTER = "flying-sorcerer";
const falls: Answer = (hole) =>
  hole.kind === "grantedFlightEndDisposition"
    ? { value: { kind: "cannotStopFall", reactionSpellTargetFacts: [] } }
    : undefined;

describe.each(SURFACES)("a created flier on the %s surface", (surface) => {
  it(
    "takes the offered landing's damage and lands Prone",
    { timeout: 300_000 },
    async () => {
      await Table.openSaved(surface, async (table) => {
        const characterId = await createsCharacter(table, {
          name: CASTER,
          classPath: [
            "class_sorcerer",
            "class_sorcerer",
            "class_sorcerer",
            "class_sorcerer",
            "class_sorcerer",
          ],
          abilityScores: {
            str: 8,
            dex: 13,
            con: 14,
            int: 12,
            wis: 10,
            cha: 15,
          },
          options: ["fly"],
        });
        await table.played("start_battle", {
          battleId: "battle:created-fall",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "characterSession",
              characterId,
              combatantId: CASTER,
              initiative: 20,
              ammunitionStocks: [],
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
        await table.act(casts("Use Fly."), [castsAtWilling(CASTER)]);
        await table.act(casts("End Concentration"), []);
        const falling = await table.act(() => true, [falls]);
        expect(await table.acts()).toHaveLength(1);
        const landed = await table.act(casts("Resolve the fall landing"), [
          landsFor(7),
        ]);
        expect(hitPointsOf(landed, CASTER)).toBe(
          Number(hitPointsOf(falling, CASTER)) - 7,
        );
        expect(
          landed.operation.result.envelope.checkpoint.combatants.find(
            ({ combatantId }) => combatantId === CASTER,
          )?.conditions,
        ).toEqual(["prone"]);
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
