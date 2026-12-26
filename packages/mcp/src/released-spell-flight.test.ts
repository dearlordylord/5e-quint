// spells.md:1845, Dissonant Whispers: on a failed save the target "takes 3d6
// Psychic damage and must immediately use its Reaction, if available, to move as
// far away from you as it can". An Ogre's hit on a Barbarian sets off a Bard's readied
// Dissonant Whispers. The Barbarian runs. The spell deals its damage once,
// and then the Ogre's hit goes on.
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
    ({ summary }) => summary === "Take the Attack action with Greatclub.",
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
