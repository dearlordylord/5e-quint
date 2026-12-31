// spells.md:4499, Ray of Enfeeblement: "it also subtracts 1d8 from all its damage
// rolls". A Warlock casts it on a Barbarian, whose Greataxe then hits the Warlock.
// The Warlock can answer with Hellish Rebuke. Cleave's hit on an Ogre comes after
// it, and asks for a 1d8 of its own, once. The table answers only what the tools
// ask, on a saved game that it opens again at that die, to end_battle.
import { describe, expect, it } from "vitest";
import { attacksSecond } from "./attack-facts-answers.test-support.ts";
import { greataxeBarbarian } from "./attack-sequence-battle.test-support.ts";
import { casterSheet } from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  failsSave,
  hits,
  keepsConcentration,
  reportsAsAsked,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  CASTER,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import {
  RAY_DIE,
  WRONG_D8,
  answersRest,
  leavesOpen,
  openQuestion,
  refusals,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";

const warlock = () =>
  casterSheet("class_warlock", CASTER, 25, [
    "ray_of_enfeeblement",
    "hellish_rebuke",
    "hex",
    "charm_person",
    "misty_step",
    "hold_person",
  ]);

/** The Barbarian uses only Cleave. */
const usesOnlyCleave: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" || hole.kind === "triggeredUseDecision"
    ? { value: hole.label === "Use Cleave" ? "use" : "decline" }
    : undefined;

const rollsTwosBesideTheRay: Answer = (hole) =>
  hole.label === RAY_DIE ? undefined : rollsTwos(hole);

const cleaves: readonly Answer[] = [
  usesOnlyCleave,
  attacksSecond(OGRE),
  hits,
  rollsTwosBesideTheRay,
];

describe.each(SURFACES)(
  "Ray of Enfeeblement on Cleave's hit after a Reaction, on the %s surface",
  (surface) => {
    it.each(["taken", "declined"] as const)(
      "asks for its die once (Hellish Rebuke %s)",
      async (rebuke) => {
        const battle = battleOf({
          battleIdText: "battle:enfeebled-cleave",
          characters: [warlock(), greataxeBarbarian()],
          monsters: [ogre(OGRE, 5)],
        });
        await Table.playSaved(surface, battle, async (table) => {
          await table.act(casts("Ray of Enfeeblement"), [
            castsAtOnly(BARBARIAN),
            failsSave(BARBARIAN),
          ]);
          await table.endTurn();
          const offered = await table.act(
            ({ summary }) => summary.includes("with Greataxe"),
            [
              attacksFrom(CASTER, 5, reportsAsAsked),
              hits,
              ifAsked(usesOnlyCleave),
              rollsFor(RAY_DIE, [1]),
              rollsTwosBesideTheRay,
              keepsConcentration,
            ],
          );
          const reacted =
            rebuke === "declined"
              ? table.passesOnce(offered, cleaves)
              : table
                  .react(offered, "castTriggeredReactionSpell", [
                    failsSave(BARBARIAN),
                    rollsFor("Spell damage (4d10-fire)", [1, 1, 1, 1]),
                  ])
                  // The Barbarian's own Retaliation.
                  .then((retaliates) => table.passes(retaliates, cleaves));
          expect(await leavesOpen(table, reacted)).toBe(RAY_DIE);
          expect(await refusals(table, WRONG_D8)).toEqual([
            "filled die roll 9 is outside d8",
            "filled dice count does not match current phase",
          ]);
          await table.reopen();
          expect((await openQuestion(table)).label).toBe(RAY_DIE);
          const before = await table.played("read_battle_state", {});
          const struck = await answersRest(table, [rollsFor(RAY_DIE, [1])]);
          // A 2 on the d12 and no Strength, less the 1.
          expect(
            Number(hitPointsOf(before, OGRE)) -
              Number(hitPointsOf(struck, OGRE)),
          ).toBe(1);
          await table.act(
            ({ label }) => label === "End Turn",
            [ifAsked(failsSave(BARBARIAN))],
          );
          expect((await table.call("end_battle", {})).refused).toBe(false);
        });
      },
      600_000,
    );
  },
);
