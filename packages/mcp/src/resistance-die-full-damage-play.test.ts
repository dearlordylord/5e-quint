// SRD 5.2.1 spells.md:4632, Resistance: "When the creature takes damage of the
// chosen type before the spell ends, the creature reduces the total damage
// taken by 1d4." A Cleric casts Resistance on a creature. It then takes damage
// of that type: a readied Chromatic Orb that leaps to it, Ice Knife's burst,
// or Heat Metal. The tools ask for the die, refuse wrong ones, keep the
// question when the game is saved and opened, and take the die off. The table
// answers only what the tools ask, to end_battle.
import { describe, expect, it } from "vitest";
import {
  SECOND_CASTER,
  THIRD_CASTER,
  casterSheet,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  inTurn,
  keepsConcentration,
  leapsTo,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  choosesObject,
  touchesObject,
} from "./heated-object-answers.test-support.ts";
import { castsSpell, orbHits } from "./impossible-spell-battle.test-support.ts";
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

const OGRE_HIT_POINTS = 68;

describe.each(SURFACES)(
  "the Resistance die on damage that was dealt in full, on the %s surface",
  (surface) => {
    it("a readied Chromatic Orb that leaps to the warded Ogre asks for its die", async () => {
      const battle = battleOf({
        battleIdText: "battle:orb-resistance",
        characters: [sorcerer(20), cleric(15)],
        monsters: [ogre(OGRE, 5), ogre(SECOND_OGRE, 4)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.act(
          ({ summary }) =>
            summary.startsWith("Ready Chromatic Orb for an attack hit."),
          [],
        );
        await table.endTurn();
        await table.act(casts("Resistance"), wards(SECOND_OGRE, "fire"));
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
              ...orbHits(OGRE),
              leapsTo(SECOND_OGRE, 30),
              inTurn(rollsFor("Spell damage 2 (3d8-fire)", [1, 2, 3])),
            ]),
          ),
          "nestedProcedure",
        );
        const released = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [3]),
          rollsTwos,
          keepsConcentration,
        ]);
        // 4, 4 and 7 on the first Ogre; 6 lowered by 3 on the warded one.
        expect(hitPointsOf(released, OGRE)).toBe(OGRE_HIT_POINTS - 15);
        expect(hitPointsOf(released, SECOND_OGRE)).toBe(OGRE_HIT_POINTS - 3);
        await table.goesOn();
      });
    }, 300_000);

    it("Ice Knife's burst asks for the die of an Ogre warded against Cold", async () => {
      const battle = battleOf({
        battleIdText: "battle:ice-knife-burst-resistance",
        characters: [cleric(20), sorcerer(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(OGRE, "cold"));
        await table.endTurn();
        await asksForTheDie(
          table,
          await leavesOpen(
            table,
            table.act(castsSpell("Ice Knife"), [
              castsAt(OGRE, () => [], { distanceFeet: 10 }),
              hits,
              rollsFor("Spell damage (1d10-piercing)", [5]),
              failsSave(OGRE, {
                originAnchorId: OGRE,
                affectedTargetIds: [OGRE],
              }),
              rollsFor("Spell burst damage (2d6-cold)", [3, 3]),
            ]),
          ),
          "acceptedOutcome",
        );
        const thrown = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [4]),
        ]);
        // 5 Piercing, then 6 Cold lowered by 4.
        expect(hitPointsOf(thrown, OGRE)).toBe(OGRE_HIT_POINTS - 7);
        await table.goesOn();
      });
    }, 300_000);

    it("Heat Metal asks for the die of a Sorcerer warded against Fire", async () => {
      const battle = battleOf({
        battleIdText: "battle:heat-metal-resistance",
        characters: [
          cleric(25),
          casterSheet("class_druid", THIRD_CASTER, 20),
          casterSheet("class_sorcerer", SECOND_CASTER, 10),
        ],
        monsters: [ogre(OGRE, 1)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        const warded = await table.act(
          casts("Resistance"),
          wards(SECOND_CASTER, "fire"),
        );
        await table.endTurn();
        await asksForTheDie(
          table,
          await leavesOpen(
            table,
            table.act(castsSpell("Heat Metal"), [
              choosesObject("breastplate"),
              touchesObject(SECOND_CASTER, "only touching"),
              rollsFor("Spell damage (2d8-fire)", [4, 4]),
            ]),
          ),
          "acceptedOutcome",
        );
        const heated = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [3]),
        ]);
        // 8 Fire lowered by 3.
        expect(
          Number(hitPointsOf(warded, SECOND_CASTER)) -
            Number(hitPointsOf(heated, SECOND_CASTER)),
        ).toBe(5);
        await table.goesOn();
      });
    }, 300_000);
  },
);
