// .references/srd-5.2.1/spells.md:4709 (Sanctuary): the attacker "must succeed
// on a Wisdom saving throw", and "The spell ends if the warded creature makes
// an attack roll, casts a spell, or deals damage."
// The attacker of an Opportunity Attack passes the save. The warded creature
// answers the attack with a Reaction spell: Shield against the hit, or Hellish
// Rebuke after the damage. The save isn't asked again, and the spell ends the
// ward, so the next Opportunity Attack of the same walk asks no save. A
// creature that declines keeps its ward.
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  failsSave,
  hits,
  misses,
  reportsAsAsked,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  WARLOCK,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import {
  createsSanctuaryCleric,
  losesTheAttack,
  passesTheSave,
  wards,
} from "./sanctuary-answers.test-support.ts";

const CLERIC = "cleric";
const WIZARD = "wizard";
const REACTION_SPELL = "castTriggeredReactionSpell";

const MOVERS = {
  [WIZARD]: {
    name: WIZARD,
    classPath: ["class_wizard", "class_wizard"],
    abilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
    options: ["background_soldier", "species_human", "shield"],
  },
  [WARLOCK]: {
    name: WARLOCK,
    classPath: ["class_warlock", "class_warlock"],
    abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
    options: ["background_soldier", "species_human", "hellish_rebuke"],
  },
} as const;
type Mover = keyof typeof MOVERS;

/** The Cleric wards the mover, who walks away from two Ogres beside it. */
async function wardedWalkAway(table: Table, mover: Mover): Promise<Played> {
  const characters = [
    { characterId: await createsSanctuaryCleric(table, CLERIC), id: CLERIC },
    { characterId: await createsCharacter(table, MOVERS[mover]), id: mover },
  ];
  await table.played("start_battle", {
    battleId: "battle:sanctuary-opportunity-attack-reactions",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...characters.map(({ characterId, id }, index) => ({
        kind: "characterSession",
        characterId,
        combatantId: id,
        initiative: 20 - index,
        ammunitionStocks: [],
      })),
      ...[OGRE, SECOND_OGRE].map((combatantId, index) => ({
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId,
        initiative: 10 - index,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      })),
    ],
  });
  await table.act(casts("Sanctuary"), [wards(mover)]);
  await table.endTurn();
  return table.act(
    ({ label }) => label === "Move",
    [
      (hole) =>
        hole.kind === "movement"
          ? {
              value: tenFeet(
                "walk",
                [OGRE, SECOND_OGRE].map((reactorId) => ({
                  reactorId,
                  distanceFeet: 5,
                })),
              ),
            }
          : undefined,
    ],
  );
}

const PLAYS: Readonly<
  Record<
    Mover,
    {
      /** What the question for the attack's target asks, if it comes. */
      readonly target: readonly Answer[];
      /** The first attack, up to the window of the mover's spell. */
      readonly attack: readonly Answer[];
      readonly spell: readonly Answer[];
      /** What a decline leaves of the first attack. */
      readonly declined: readonly Answer[];
    }
  >
> = {
  // A total of 14 hits the Wizard's Armor Class of 11, and Shield's 16 not.
  [WIZARD]: {
    target: [],
    attack: [passesTheSave, rolls(14)],
    spell: [],
    declined: [rollsTwos],
  },
  [WARLOCK]: {
    target: [attacksFrom(WARLOCK, 5, reportsAsAsked)],
    attack: [passesTheSave, hits, rollsTwos],
    spell: [failsSave(OGRE), rollsSpellDamage(2, 2)],
    declined: [],
  },
};

describe.each(SURFACES)(
  "a Reaction spell of the warded creature on the %s surface",
  (surface) => {
    it.each([WIZARD, WARLOCK] as const)(
      "of the %s ends the ward and comes before the second Opportunity Attack",
      { timeout: 300_000 },
      async (mover) => {
        await Table.open(surface, async (table) => {
          const { target, attack, spell } = PLAYS[mover];
          const provoked = await wardedWalkAway(table, mover);
          const hit = await table.react(provoked, "opportunityAttack", [
            ...target,
            ...attack,
          ]);
          expect(offeredCommands(hit)).toContain(REACTION_SPELL);
          const cast = await table.react(hit, REACTION_SPELL, spell);
          expect(hitPointsOf(cast, mover)).toBe(hitPointsOf(hit, mover));
          expect(offeredCommands(cast)).toContain("opportunityAttack");
          // No answer to a save is prepared: the ward has ended.
          await table.react(cast, "opportunityAttack", [misses]);
          await table.goesOn();
        });
      },
    );

    it.each([WIZARD, WARLOCK] as const)(
      "that the %s declines leaves the ward for the second Opportunity Attack",
      { timeout: 300_000 },
      async (mover) => {
        await Table.open(surface, async (table) => {
          const { target, attack, declined } = PLAYS[mover];
          const provoked = await wardedWalkAway(table, mover);
          const hit = await table.react(provoked, "opportunityAttack", [
            ...target,
            ...attack,
          ]);
          const next = await table.passes(hit, declined);
          const lost = await table.react(next, "opportunityAttack", [
            ...target,
            losesTheAttack,
          ]);
          expect(hitPointsOf(lost, mover)).toBe(hitPointsOf(next, mover));
          await table.goesOn();
        });
      },
    );
  },
);
