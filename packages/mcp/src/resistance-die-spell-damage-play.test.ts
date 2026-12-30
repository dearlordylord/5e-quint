// SRD 5.2.1 spells.md:4632, Resistance: "When the creature takes damage of the
// chosen type before the spell ends, the creature reduces the total damage
// taken by 1d4." A Cleric casts Resistance on an Ogre. The Ogre then takes a
// spell's damage of that type: a Warlock's Hellish Rebuke, a Sorcerer's readied
// Fire Bolt, or the hit of a Sorcerer's Ice Knife. The tools ask for the die,
// refuse wrong ones, keep the question when the game is saved and opened, and
// take the die off. The table answers only what the tools ask, to end_battle.
import { describe, expect, it } from "vitest";
import { SECOND_CASTER } from "./cancelled-battle-action.test-support.ts";
import { flyingWarlock } from "./caster-battles.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  keepsConcentration,
  reportsAsAsked,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  CASTER,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  RESISTANCE_DIE,
  answersRest,
  leavesOpen,
  rollsFor,
  wards,
} from "./lowering-dice-play.test-support.ts";
import {
  CLERIC,
  asksForTheDie,
  cleric,
  sorcerer,
} from "./resistance-die-play.test-support.ts";

const atTheOgre = castsAt(OGRE, () => [], { distanceFeet: 10 });

describe.each(SURFACES)(
  "the Resistance die on a spell's damage on the %s surface",
  (surface) => {
    it("the Warlock's Hellish Rebuke asks for the Ogre's die", async () => {
      const battle = battleOf({
        battleIdText: "battle:rebuke-resistance",
        characters: [flyingWarlock(), cleric(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.endTurn();
        await table.act(casts("Resistance"), wards(OGRE, "fire"));
        await table.endTurn();
        const offered = await table.act(
          ({ summary }) => summary.includes("with Greatclub"),
          [attacksFrom(CASTER, 5, reportsAsAsked), hits, rollsTwos],
        );
        await asksForTheDie(
          table,
          await leavesOpen(
            table,
            table.react(offered, "castTriggeredReactionSpell", [
              failsSave(OGRE),
              rollsFor("Spell damage (4d10-fire)", [5, 5, 5, 5]),
            ]),
          ),
          "nestedProcedure",
        );
        const rebuked = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [3]),
        ]);
        // 68, less 20 Fire lowered by 3.
        expect(hitPointsOf(rebuked, OGRE)).toBe(51);
        await table.goesOn();
      });
    }, 300_000);
    it("the Sorcerer's readied Fire Bolt asks for the Ogre's die", async () => {
      const battle = battleOf({
        battleIdText: "battle:readied-resistance",
        characters: [sorcerer(20), cleric(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.act(
          ({ summary }) => summary === "Ready Fire Bolt for an attack hit.",
          [],
        );
        await table.endTurn();
        await table.act(casts("Resistance"), wards(OGRE, "fire"));
        await table.endTurn();
        const hit = await table.act(
          ({ summary }) => summary.includes("with Greatclub"),
          [attacksFrom(CLERIC, 5), hits],
        );
        await asksForTheDie(
          table,
          await leavesOpen(
            table,
            table.react(hit, "releaseReadiedSpell", [
              atTheOgre,
              hits,
              rollsFor("Spell damage (2d10-fire)", [4, 4]),
            ]),
          ),
          "nestedProcedure",
        );
        const released = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [3]),
          rollsTwos,
          keepsConcentration,
        ]);
        // 68, less 8 Fire lowered by 3.
        expect(hitPointsOf(released, OGRE)).toBe(63);
        await table.goesOn();
      });
    }, 300_000);

    // spells.md:4632: "A creature can benefit from this spell only once per turn."
    it("a Rebuke after a released Fire Bolt of the same turn asks for no second die", async () => {
      const battle = battleOf({
        battleIdText: "battle:resistance-once-per-turn",
        characters: [flyingWarlock(), sorcerer(18, SECOND_CASTER), cleric(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.endTurn();
        await table.act(
          ({ summary }) => summary === "Ready Fire Bolt for an attack hit.",
          [],
        );
        await table.endTurn();
        await table.act(casts("Resistance"), wards(OGRE, "fire"));
        await table.endTurn();
        const hit = await table.act(
          ({ summary }) => summary.includes("with Greatclub"),
          [attacksFrom(CASTER, 5, reportsAsAsked), hits],
        );
        const released = await table.react(hit, "releaseReadiedSpell", [
          atTheOgre,
          hits,
          rollsFor("Spell damage (2d10-fire)", [4, 4]),
          rollsFor(RESISTANCE_DIE, [3]),
          rollsTwos,
        ]);
        // 68, less 8 Fire lowered by 3.
        expect(hitPointsOf(released, OGRE)).toBe(63);
        await table.reopen();
        const rebuked = await table.react(
          released,
          "castTriggeredReactionSpell",
          [failsSave(OGRE), rollsFor("Spell damage (4d10-fire)", [5, 5, 5, 5])],
        );
        expect(hitPointsOf(rebuked, OGRE)).toBe(43);
        await table.goesOn();
      });
    }, 300_000);

    it("the hit of the Sorcerer's Ice Knife asks for the Ogre's die", async () => {
      const battle = battleOf({
        battleIdText: "battle:ice-knife-resistance",
        characters: [cleric(20), sorcerer(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(OGRE, "piercing"));
        await table.endTurn();
        await asksForTheDie(
          table,
          await leavesOpen(
            table,
            table.act(casts("Ice Knife"), [
              atTheOgre,
              hits,
              rollsFor("Spell damage (1d10-piercing)", [5]),
            ]),
          ),
          "acceptedOutcome",
        );
        const thrown = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [2]),
          failsSave(OGRE, { originAnchorId: OGRE, affectedTargetIds: [OGRE] }),
          rollsFor("Spell burst damage (2d6-cold)", [3, 3]),
        ]);
        // 68, less 5 Piercing lowered by 2, then 6 Cold.
        expect(hitPointsOf(thrown, OGRE)).toBe(59);
        await table.goesOn();
      });
    }, 300_000);
  },
);
