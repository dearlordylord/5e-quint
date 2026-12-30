// SRD 5.2.1 spells.md:3861, Mind Spike: "Duration: Concentration, up to 1
// hour". rules-glossary.md:1208, Ready: "holding on to the spell's magic
// requires Concentration". A Wizard readies Mind Spike and releases it with a
// Reaction to the Ogre's hit. The Ogre fails its save, and the Wizard now
// concentrates on Mind Spike: the Greatclub's damage asks for the
// Concentration save. A later hit is turned by Shield, and the next one breaks
// the Concentration, which ends the spell. The table answers only what the
// tools ask, to end_battle.
import { combatantId } from "@dnd/battle-runtime";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  keepsConcentration,
  losesConcentration,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  CASTER,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  answersRest,
  cannotCancel,
  leavesOpen,
  openQuestion,
  refusal,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";

/** A Wizard 9 who prepared Mind Spike and Shield. */
const wizard = () =>
  characterSheet({
    characterIdText: "character:caster",
    combatantId: combatantId(CASTER),
    build: createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 9),
    initiative: 20,
    unitLibrary,
  });

const END_CONCENTRATION = "End Concentration";

const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

const greatclubAt = (table: Table, total?: number) =>
  table.act(
    ({ summary }) => summary.includes("with Greatclub"),
    [attacksFrom(CASTER, 5), total === undefined ? hits : rolls(total)],
  );

describe.each(SURFACES)(
  "a released readied Mind Spike keeps its caster's Concentration, on the %s surface",
  (surface) => {
    it("the Ogre's hits ask the Wizard for the Concentration save", async () => {
      const battle = battleOf({
        battleIdText: "battle:readied-mind-spike",
        characters: [wizard()],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.act(
          ({ summary }) =>
            summary ===
            "Ready Mind Spike for an attack hit. Level 2 Spell Slot.",
          [],
        );
        await table.endTurn();
        const hit = await greatclubAt(table);
        await leavesOpen(
          table,
          table.react(hit, "releaseReadiedSpell", [
            castsAt(OGRE, () => [], { distanceFeet: 5 }),
            failsSave(OGRE),
            rollsFor("Spell damage (3d8-psychic)", [4, 4, 4]),
            rollsTwos,
          ]),
        );
        const save = await openQuestion(table);
        expect(save?.kind).toBe("concentrationSavingThrow");
        const messages: string[] = [];
        for (const wrong of [
          { value: "keep" },
          {
            value: {
              succeeded: true,
              d20TestRoll: { tag: "single", naturalD20: 21 },
            },
          },
        ])
          messages.push(await refusal(table, wrong));
        expect(messages[0]).toContain("Expected object");
        expect(messages[1]).toContain(
          "Expected a value less than or equal to 20",
        );
        await cannotCancel(table, "checkpointProgress");
        expect((await table.call("cancel_battle_action", {})).refused).toBe(
          true,
        );
        expect((await openQuestion(table)).holeId).toBe(save.holeId);
        await table.reopen();
        expect((await openQuestion(table)).holeId).toBe(save.holeId);
        const kept = await answersRest(table, [keepsConcentration]);
        // 68, less 12 Psychic.
        expect(hitPointsOf(kept, OGRE)).toBe(56);
        await table.endTurn();

        expect(await labels(table)).toContain(END_CONCENTRATION);
        await table.endTurn();

        // Shield turns the Ogre's 14, and no save is asked.
        const turned = await greatclubAt(table, 14);
        const shielded = await table.react(
          turned,
          "castTriggeredReactionSpell",
          [],
        );
        expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(kept, CASTER));
        await table.endTurn();
        await table.endTurn();

        const broken = await table.passesOnce(await greatclubAt(table), [
          rollsTwos,
          losesConcentration,
        ]);
        expect(hitPointsOf(broken, CASTER)).toBeLessThan(
          Number(hitPointsOf(shielded, CASTER)),
        );
        await table.endTurn();
        expect(await labels(table)).not.toContain(END_CONCENTRATION);
        await table.goesOn();
      });
    }, 300_000);
  },
);
