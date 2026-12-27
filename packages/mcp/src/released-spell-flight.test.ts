// spells.md:1845, Dissonant Whispers: on a failed save the target "takes 3d6
// Psychic damage and must immediately use its Reaction, if available, to move as
// far away from you as it can". playing-the-game.md:1098: only a creature that
// moves "without using your movement, action, Bonus Action, or Reaction" provokes
// no Opportunity Attack. An Ogre's hit on a Barbarian sets off a Bard's readied
// Dissonant Whispers. The Barbarian runs, maybe out of the reach of a second Ogre,
// whose Opportunity Attack interrupts the release. The spell deals its damage
// once, and then the first Ogre's hit goes on.
import { describe, expect, it } from "vitest";
import { combatantId } from "@dnd/battle-runtime";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  barbarian,
  battleOf,
  ogre,
  tenFeet,
  walksAwayFrom,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  CASTER,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

/** The created Bard 9 of the level path, with Dissonant Whispers for Sleep. */
const whisperingBard = {
  ...bardLevelPathScenario,
  levels: {
    ...bardLevelPathScenario.levels,
    8: {
      choices: bardLevelPathScenario.levels[8].choices.map((choice) => ({
        ...choice,
        optionIds: choice.optionIds.map((id) =>
          id === "sleep" ? "dissonant_whispers" : id,
        ),
      })),
    },
  },
};

const battle = () =>
  battleOf({
    battleIdText: "battle:released-spell-flight",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(whisperingBard, unitLibrary, 9),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [ogre(OGRE, 15), ogre(SECOND_OGRE, 5)],
  });

/** Dissonant Whispers's 3d6 on 1s, and a Greatclub's 2d8+4 on 2s. */
const WHISPERS_DAMAGE = 3;
const CLUB_DAMAGE = 8;

const runsPastNobody: Answer = (hole) =>
  hole.kind === "movement" ? { value: tenFeet("walk", []) } : undefined;

/** The Ogre's hit sets off the spell, which the Barbarian runs from. */
async function releasesWhispers(table: Table, runs: readonly Answer[]) {
  await table.act(
    ({ summary }) =>
      summary.startsWith("Ready Dissonant Whispers for an attack hit."),
    [],
  );
  await table.endTurn();
  const struck = await table.act(
    ({ summary }) =>
      summary === "Take the Attack action with Greatclub (roll damage).",
    [attacksFrom(BARBARIAN, 5), hits],
  );
  const released = await table.react(struck, "releaseReadiedSpell", [
    castsAt(BARBARIAN, undefined, { distanceFeet: 30 }),
    failsSave(BARBARIAN),
    rollsSpellDamage(1, 1, 1),
    ...runs,
  ]);
  return { hitPoints: Number(hitPointsOf(struck, BARBARIAN)), released };
}

describe.each(SURFACES)(
  "a target that a released spell sends away, on the %s surface",
  (surface) => {
    it.each([{ attacks: true }, { attacks: false }])(
      "provokes an Opportunity Attack, and the release ends (taken: $attacks)",
      { timeout: 300_000 },
      async ({ attacks }) => {
        await Table.playSaved(surface, battle(), async (table) => {
          const { hitPoints } = await releasesWhispers(table, [
            walksAwayFrom(SECOND_OGRE),
          ]);
          await table.reopen();
          const window = await table.played("read_battle_state", {});
          expect(offeredCommands(window)).toContain("opportunityAttack");
          const ended = attacks
            ? await table.react(window, "opportunityAttack", [hits, rollsTwos])
            : await table.passesOnce(window, [rollsTwos]);
          expect(Number(hitPointsOf(ended, BARBARIAN))).toBe(
            hitPoints - WHISPERS_DAMAGE - CLUB_DAMAGE * (attacks ? 2 : 1),
          );
          expect(reactionIsAvailable(ended, CASTER)).toBe(false);
          expect(reactionIsAvailable(ended, BARBARIAN)).toBe(false);
          expect(reactionIsAvailable(ended, SECOND_OGRE)).toBe(!attacks);
          await table.goesOn();
        });
      },
    );

    it(
      "takes the spell's damage once when it runs past nobody",
      { timeout: 300_000 },
      async () => {
        await Table.playSaved(surface, battle(), async (table) => {
          const { hitPoints, released } = await releasesWhispers(table, [
            runsPastNobody,
            rollsTwos,
          ]);
          expect(Number(hitPointsOf(released, BARBARIAN))).toBe(
            hitPoints - WHISPERS_DAMAGE - CLUB_DAMAGE,
          );
          await table.goesOn();
        });
      },
    );
  },
);
