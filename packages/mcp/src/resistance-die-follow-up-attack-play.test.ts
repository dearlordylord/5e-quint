// SRD 5.2.1 spells.md:4632, Resistance: "When the creature takes damage of the
// chosen type before the spell ends, the creature reduces the total damage
// taken by 1d4." A Cleric casts Resistance on an Ogre. The second hit of
// Cleave or Horde Breaker then deals Slashing damage to it. The tools ask for
// the die, refuse wrong ones, keep the question when the game is saved and
// opened, and take the die off. The table answers only what the tools ask, to
// end_battle.
import { describe, expect, it } from "vitest";
import {
  attacksSecond,
  redirectsAt,
} from "./attack-facts-answers.test-support.ts";
import {
  greataxeBarbarian,
  hordeBreakerRanger,
  monk,
} from "./attack-sequence-battle.test-support.ts";
import {
  attacksFrom,
  declines,
  failsSave,
  hits,
  keepsListedOrder,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  MONK,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import {
  RESISTANCE_DIE,
  answersRest,
  leavesOpen,
  rollsFor,
  wards,
} from "./lowering-dice-play.test-support.ts";
import { asksForTheDie, cleric } from "./resistance-die-play.test-support.ts";

/** Rolls 2 on every die but the Resistance die, which stays open. */
const rollsTwosBesideTheDie: Answer = (hole) =>
  hole.label === RESISTANCE_DIE ? undefined : rollsTwos(hole);

const uses =
  (label: string): Answer =>
  (hole) =>
    hole.label === label ? { value: "use" } : undefined;

/** The Barbarian uses neither Savage Attacker nor Brutal Strike. */
const declinesBarbarianUses: Answer = (hole) =>
  String(hole.label).startsWith("Use Savage Attacker") ||
  hole.label === "Use Brutal Strike"
    ? { value: "decline" }
    : undefined;

const rollsRedirect: Answer = (hole) =>
  hole.label === "Attack damage reduction redirected damage"
    ? { value: [{ results: [2, 2] }] }
    : undefined;

describe.each(SURFACES)(
  "the Resistance die on the second hit of a follow-up attack on the %s surface",
  (surface) => {
    // classes.md, Deflect Attacks: the Monk sends the Greataxe's damage at the
    // warded Ogre, whose die it takes. Cleave's hit on that Ogre in the same
    // turn asks for no die: Resistance works once per turn.
    it("Cleave on the Ogre that a Monk's Deflect Attacks hurt asks for no second die", async () => {
      const battle = battleOf({
        battleIdText: "battle:deflected-cleave-resistance",
        characters: [greataxeBarbarian(), cleric(15), monk(10)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.endTurn();
        await table.act(casts("Resistance"), wards(OGRE, "slashing"));
        await table.endTurn();
        await table.endTurn();
        await table.endTurn();
        const offered = await table.act(
          ({ summary }) => summary.includes("with Greataxe"),
          [attacksFrom(MONK, 5), hits, ifAsked(declinesBarbarianUses)],
        );
        const dice: string[] = [];
        const rollsOne = rollsFor(RESISTANCE_DIE, [1]);
        const takesTheDie: Answer = (hole) => {
          const fill = rollsOne(hole);
          if (fill !== undefined) dice.push(String(hole.holeId));
          return fill;
        };
        await expect(
          table.reduces(
            offered,
            "attackDamageReduction",
            MONK,
            [10],
            [
              uses(
                "Spend a Focus Point to redirect the reduced attack damage?",
              ),
              redirectsAt(OGRE),
              failsSave(OGRE),
              rollsRedirect,
              takesTheDie,
              ifAsked(declinesBarbarianUses),
              ifAsked(rollsTwosBesideTheDie),
            ],
          ),
        ).rejects.toThrow('"label":"Use Cleave"');
        expect(dice).toHaveLength(1);
        const redirected = await table.played("read_battle_state", {});
        const cleaved = await answersRest(table, [
          uses("Use Cleave"),
          attacksSecond(OGRE),
          hits,
          ifAsked(declinesBarbarianUses),
          rollsTwosBesideTheDie,
        ]);
        // The Greataxe's 2 Slashing, with no die taken off.
        expect(
          Number(hitPointsOf(redirected, OGRE)) -
            Number(hitPointsOf(cleaved, OGRE)),
        ).toBe(2);
        await table.goesOn();
      });
    }, 600_000);

    it.each([
      {
        use: "Use Cleave",
        weapon: "with Greataxe",
        attacker: greataxeBarbarian,
        // A 2 on the d12 and no positive ability modifier, lowered by 1.
        loss: 1,
      },
      {
        use: "Use Horde Breaker",
        weapon: "with Longsword",
        attacker: hordeBreakerRanger,
        // A 2 on the d8 and 2 more, lowered by 1.
        loss: 3,
      },
    ])(
      "$use's hit asks for the die of the second Ogre, warded against Slashing",
      async ({ use, weapon, attacker, loss }) => {
        const battle = battleOf({
          battleIdText: "battle:follow-up-resistance",
          characters: [attacker(), cleric(15)],
          monsters: [ogre(OGRE, 10), ogre(SECOND_OGRE, 9)],
        });
        await Table.playSaved(surface, battle, async (table) => {
          await table.endTurn();
          await table.act(casts("Resistance"), wards(SECOND_OGRE, "slashing"));
          await table.endTurn();
          await table.endTurn();
          await table.endTurn();
          await asksForTheDie(
            table,
            await leavesOpen(
              table,
              table.act(
                ({ summary }) => summary.includes(weapon),
                [
                  hits,
                  uses(use),
                  attacksSecond(SECOND_OGRE),
                  attacksFrom(OGRE, 5),
                  keepsListedOrder,
                  rollsTwosBesideTheDie,
                  ifAsked(declines),
                ],
              ),
            ),
            "acceptedOutcome",
          );
          const before = await table.played("read_battle_state", {});
          const struck = await answersRest(table, [
            rollsFor(RESISTANCE_DIE, [1]),
          ]);
          expect(
            Number(hitPointsOf(before, SECOND_OGRE)) -
              Number(hitPointsOf(struck, SECOND_OGRE)),
          ).toBe(loss);
          await table.goesOn();
        });
      },
      600_000,
    );
  },
);
