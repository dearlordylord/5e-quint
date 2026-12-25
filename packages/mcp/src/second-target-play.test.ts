// A use that strikes a second creature asks the table for what makes that
// creature a target, and for who sees whom, as every attack does. The table
// answers only what is asked.
import { describe, expect, it } from "vitest";
import {
  type Around,
  attacks,
  attacksSecond,
} from "./attack-facts-answers.test-support.ts";
import {
  greataxeBarbarianAndOgres,
  hordeBreakerRangerAndOgres,
} from "./attack-sequence-battle.test-support.ts";
import {
  declines,
  hits,
  keepsListedOrder,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";

const OGRE_HIT_POINTS = 68;

const uses =
  (label: string): Answer =>
  (hole) =>
    hole.label === label ? { value: "use" } : undefined;

const IN_FOG: Around = {
  sightLine: {
    hasSightLine: true,
    illumination: "brightLight",
    obscuredBy: "heavyObscurement",
  },
};

/** The second attack's roll, by what the table says of the second target. */
const ROLLS = [
  { stands: "in plain sight", around: {}, rollMode: "normal" },
  { stands: "in fog", around: IN_FOG, rollMode: "disadvantage" },
  {
    stands: "where it can't see its attacker",
    around: { targetSeesAttacker: false },
    rollMode: "advantage",
  },
] as const;

describe.each(SURFACES)("a second target on the %s surface", (surface) => {
  // .references/srd-5.2.1/equipment.md:98 (Cleave): "a second creature within 5
  // feet of the first that is also within your reach". classes.md:6823
  // (Horde Breaker): "a different creature that is within 5 feet of the original
  // target, that is within the weapon's range, and that you haven't attacked this
  // turn." playing-the-game.md:1031 and 1033: "When you make an attack roll against a target you can't see, you
  // have Disadvantage on the roll." "When a creature can't see you, you have
  // Advantage on attack rolls against it."
  describe.each([
    {
      use: "Cleave",
      weapon: "with Greataxe",
      battle: greataxeBarbarianAndOgres,
    },
    {
      use: "Horde Breaker",
      weapon: "with Longsword",
      battle: hordeBreakerRangerAndOgres,
    },
  ])("of $use", ({ use, weapon, battle }) => {
    it.each(ROLLS)(
      "is hit $stands with a roll of $rollMode",
      async ({ around, rollMode }) => {
        await Table.play(surface, battle(OGRE, SECOND_OGRE), async (table) => {
          const questions: Json[] = [];
          const struck = await table.act(
            ({ summary }) => summary.includes(weapon),
            [
              noting(questions),
              uses(`Use ${use}`),
              attacksSecond(SECOND_OGRE, around),
              attacks(OGRE, {}),
              hits,
              rollsTwos,
              ifAsked(keepsListedOrder),
              ifAsked(declines),
            ],
          );
          const roll = questions.find(
            ({ label }) => label === `${use} attack roll`,
          );
          expect(roll).toBeDefined();
          expect(roll?.rollMode ?? "normal").toBe(rollMode);
          for (const id of [OGRE, SECOND_OGRE])
            expect(hitPointsOf(struck, id)).toBeLessThan(OGRE_HIT_POINTS);
          await table.goesOn();
        });
      },
    );
  });
});
