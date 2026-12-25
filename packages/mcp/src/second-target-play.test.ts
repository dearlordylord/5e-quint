// A use that strikes a second creature asks the table for what makes that
// creature a target, and for who sees whom, as every attack does. The table
// answers only what is asked.
import { describe, expect, it } from "vitest";
import { ranger } from "../../character-battle-runtime/src/ranger-hunter-sdk.test-support.ts";
import {
  type Around,
  alsoHurts,
  attacks,
  attacksSecond,
  redirectsAt,
} from "./attack-facts-answers.test-support.ts";
import {
  greataxeBarbarianAndOgres,
  hordeBreakerRangerAndOgres,
  monkAndHillGiant,
} from "./attack-sequence-battle.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  hits,
  keepsListedOrder,
  noting,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  barbarian,
  battleOf,
  ogre,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Json,
  MONK,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";

const OGRE_HIT_POINTS = 68;

/** A Hunter 11, on its turn before those of an Ogre and a Berserker 10. */
const hunterOgreAndBerserker = () =>
  battleOf({
    battleIdText: "battle:marked",
    characters: [ranger("escape_the_horde", 11), barbarian(5)],
    monsters: [ogre(OGRE, 10)],
  });

const uses =
  (label: string): Answer =>
  (hole) =>
    hole.label === label ? { value: "use" } : undefined;

const rollsRedirect: Answer = (hole) =>
  hole.label === "Attack damage reduction redirected damage"
    ? { value: [{ results: [2, 2] }] }
    : undefined;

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

  // classes.md:5180 (Deflect Attacks): "choose a creature you can see within 5
  // feet of yourself if the attack was a melee attack or a creature you can see
  // within 60 feet of yourself that isn't behind Total Cover if the attack was a
  // ranged attack."
  it.each([
    ["Tree Club", 5, "meleeRedirectTargetWithin5Feet"],
    ["Trash Lob", 60, "rangedRedirectTargetWithin60FeetWithoutTotalCover"],
  ])(
    "of a deflected %s takes its force from up to %i feet",
    async (attack, distanceFeet, kind) => {
      await Table.play(surface, monkAndHillGiant(), async (table) => {
        const offered = await table.act(
          ({ summary }) => summary.includes(`with ${attack}`),
          [attacksFrom(MONK, distanceFeet), hits],
        );
        const questions: Json[] = [];
        const redirected = await table.reduces(
          offered,
          "attackDamageReduction",
          MONK,
          [10],
          [
            noting(questions),
            uses("Spend a Focus Point to redirect the reduced attack damage?"),
            redirectsAt(OGRE),
            failsSave(OGRE),
            rollsRedirect,
            rollsTwos,
          ],
        );
        expect(
          questions.find(({ acceptsDecline }) => acceptsDecline === true)
            ?.targetSpatialFactRequest,
        ).toEqual({ kind, sourceId: MONK });
        expect(hitPointsOf(redirected, MONK)).toBe(hitPointsOf(offered, MONK));
        expect(hitPointsOf(redirected, OGRE)).toBeLessThan(
          hitPointsOf(offered, OGRE) ?? 0,
        );
        await table.goesOn();
      });
    },
  );

  // classes.md:6835 (Superior Hunter's Prey): "Once per turn when you deal damage
  // to a creature marked by your Hunter's Mark, you can also deal that spell's
  // extra damage to a different creature that you can see within 30 feet of the
  // first creature." classes.md:365 (Retaliation): "When you take damage from a
  // creature that is within 5 feet of you, you can take a Reaction".
  it("of a mark's extra damage is hurt 30 feet from the marked creature, and reacts", async () => {
    await Table.play(surface, hunterOgreAndBerserker(), async (table) => {
      const marked = await table.act(casts("Hunter's Mark"), [castsAt(OGRE)]);
      const hurt = await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        [
          attacks(OGRE, {}),
          hits,
          uses("Deal the mark’s extra damage to another creature?"),
          alsoHurts(BARBARIAN, 30),
          rollsSpellDamage(2),
          rollsTwos,
          declines,
        ],
      );
      expect(hitPointsOf(hurt, BARBARIAN)).toBe(
        Number(hitPointsOf(marked, BARBARIAN)) - 2,
      );
      expect(offeredCommands(hurt)).toContain("retaliationAttack");
      await table.passes(hurt, []);
      await table.goesOn();
    });
  });
});
