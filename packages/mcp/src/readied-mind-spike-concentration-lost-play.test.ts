// SRD 5.2.1 rules-glossary.md:459: "Your Concentration ends if you have the
// Incapacitated condition or you die." rules-glossary.md:457: "If you take
// damage, you must succeed on a Constitution saving throw to maintain
// Concentration." A Wizard readies Mind Spike for damage, and a second Wizard
// Ray of Frost for a failed save. The Ogre hits the second Wizard, Mind Spike is
// released at the Ogre, and the Ray hits its caster in the middle of that. Mind
// Spike still deals its damage, and its caster doesn't concentrate on it
// (ASSUMPTIONS.md A230). Saved and opened again in the window, to end_battle.
import { combatantId } from "@dnd/battle-runtime";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  failsSave,
  hits,
  keepsConcentration,
  losesConcentration,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  ogre,
  withHitPoints,
} from "./damage-reaction-battle.test-support.ts";
import {
  CASTER,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  ifAsked,
  offeredCommands,
  type Answer,
} from "./damage-reaction-table.test-support.ts";
import { rollsFor } from "./lowering-dice-play.test-support.ts";
import { isConcentrating } from "./open-battle.test-support.ts";

const SECOND_WIZARD = "second-wizard";

const wizard = (id: string, initiative: number) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 9),
    initiative,
    unitLibrary,
  });

/** A creature at 0 Hit Points rolls as its turn starts. */
const survives: Answer = (hole) =>
  hole.kind === "deathSavingThrow" ? { value: 12 } : undefined;

/** Nobody is near enough to counter the casting. */
const nobodyCounters: Answer = ifAsked((hole) =>
  hole.kind === "targetSpatialFacts" ? { spatialFacts: [] } : undefined,
);

const readies = (table: Table, summary: string) =>
  table.act((act) => act.summary === summary, [nobodyCounters]);

describe.each(SURFACES)(
  "Mind Spike released while its caster loses Concentration, on the %s surface",
  (surface) => {
    it.each([
      {
        how: "fails its save",
        hitPoints: 40,
        left: 36,
        drop: [],
        turnStart: [],
      },
      {
        how: "drops",
        hitPoints: 3,
        left: 0,
        drop: [dealsOrdinaryDamage],
        turnStart: [survives],
      },
    ])(
      "deals its damage and ends when the caster $how",
      { timeout: 300_000 },
      async ({ hitPoints, left, drop, turnStart }) => {
        const battle = withHitPoints(
          battleOf({
            battleIdText: "battle:readied-mind-spike-lost",
            characters: [wizard(CASTER, 20), wizard(SECOND_WIZARD, 10)],
            monsters: [ogre(OGRE, 5)],
          }),
          CASTER,
          hitPoints,
        );
        await Table.playSaved(surface, battle, async (table) => {
          await readies(
            table,
            "Ready Mind Spike for damage. Level 2 Spell Slot.",
          );
          await table.endTurn();
          await readies(table, "Ready Ray of Frost for a failed save.");
          await table.endTurn();
          const hit = await table.act(
            ({ summary }) => summary.includes("with Greatclub"),
            [attacksFrom(SECOND_WIZARD, 5), hits],
          );
          // The second Wizard doesn't cast Shield.
          const struck = await table.passesOnce(hit, [
            rollsTwos,
            keepsConcentration,
          ]);
          const failed = await table.react(struck, "releaseReadiedSpell", [
            castsAt(OGRE, () => [], { distanceFeet: 5 }),
            failsSave(OGRE),
          ]);
          expect(isConcentrating(failed, CASTER)).toBe(true);
          await table.reopen();
          const window = await table.played("read_battle_state", {});
          expect(offeredCommands(window)).toEqual(["releaseReadiedSpell"]);
          const after = await table.react(window, "releaseReadiedSpell", [
            castsAt(CASTER, () => [], { distanceFeet: 10 }),
            hits,
            rollsFor("Spell damage (3d8-psychic)", [4, 4, 4]),
            rollsSpellDamage(2, 2),
            losesConcentration,
            ...drop,
          ]);
          expect(hitPointsOf(after, CASTER)).toBe(left);
          // 68, less 12 Psychic.
          expect(hitPointsOf(after, OGRE)).toBe(56);
          expect(isConcentrating(after, CASTER)).toBe(false);
          await table.act(({ label }) => label === "End Turn", turnStart);
          expect((await table.acts()).map(({ label }) => label)).not.toContain(
            "End Concentration",
          );
          await table.goesOn();
        });
      },
    );
  },
);
