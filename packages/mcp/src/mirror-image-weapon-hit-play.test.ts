// spells.md:3915, Mirror Image: "Each time a creature hits you with an attack
// roll during the spell's duration, roll a d6 for each of your remaining
// duplicates." An Ogre's hit that no duplicate takes, and the Bard's Cutting
// Words at it (classes.md:1735). The server stops and opens the game again while
// the Bard decides, and before the Ogre's damage.
import { describe, expect, it } from "vitest";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  inTurn,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  casts,
  hitPointsOf,
  OGRE,
  reactionIsAvailable,
  SURFACES,
  Table,
  type Answer,
} from "./damage-reaction-table.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  preparing,
  sheet,
} from "./sanctuary-second-target-battle.test-support.ts";

const BARD = "bard";
const BARD_ARMOR_CLASS_HIT = 18;

const bardAndOgre = () =>
  battleOf({
    battleIdText: "battle:mirror-image-weapon-hit",
    characters: [
      sheet(
        BARD,
        createClassLevelPathBuild(
          preparing(bardLevelPathScenario, "mirror_image", "slow"),
          unitLibrary,
          9,
        ),
        20,
      ),
    ],
    monsters: [ogre(OGRE, 10)],
  });

/** No d6 shows a 3 or higher, so the Ogre hits the Bard itself. */
const noDuplicateTakesIt: Answer = (hole) =>
  hole.kind === "rolledDice" && "duplicateHitInterceptionRoll" in hole
    ? { value: [{ results: [1, 2, 1] }] }
    : undefined;

/** The Greatclub hits the Bard behind three duplicates. */
async function clubHits(table: Table): Promise<Played> {
  await table.act(
    (act) => casts("Mirror Image")(act) && !act.summary.startsWith("Ready"),
    [],
  );
  await table.endTurn();
  const offered = await table.act(casts("Greatclub"), [
    attacksFrom(BARD, 5),
    rolls(BARD_ARMOR_CLASS_HIT),
    inTurn(noDuplicateTakesIt),
  ]);
  expect(offered.operation.result.envelope.frontier.kind).toBe(
    "interruptDecision",
  );
  await table.reopen();
  return offered;
}

describe.each(SURFACES)(
  "a weapon's hit past Mirror Image on the %s surface",
  (surface) => {
    it("deals its damage after the Bard declines Cutting Words", async () => {
      await Table.playSaved(surface, bardAndOgre(), async (table) => {
        const offered = await clubHits(table);
        const asked = await table.declinesFor(offered, BARD);
        await table.reopen();
        // Cutting Words can lower the damage roll too.
        const dealt = await table.passes(
          await table.settle(asked, [rollsTwos]),
          [],
        );
        expect(hitPointsOf(dealt, BARD)).toBe(
          Number(hitPointsOf(offered, BARD)) - (2 + 2 + 4),
        );
        expect(reactionIsAvailable(dealt, BARD)).toBe(true);
        await table.goesOn();
      });
    });

    it("misses after the Bard takes Cutting Words", async () => {
      await Table.playSaved(surface, bardAndOgre(), async (table) => {
        const offered = await clubHits(table);
        const missed = await table.reduces(
          offered,
          "attackRollReduction",
          BARD,
          [8],
          [],
        );
        expect(hitPointsOf(missed, BARD)).toBe(hitPointsOf(offered, BARD));
        expect(reactionIsAvailable(missed, BARD)).toBe(false);
        await table.goesOn();
      });
    });
  },
);
