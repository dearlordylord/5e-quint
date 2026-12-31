// .references/srd-5.2.1/rules-glossary.md:1208, Ready: "When you Ready a spell,
// you cast it as normal (expending any resources used to cast it) but hold its
// energy, which you release with your Reaction when the trigger occurs."
// classes.md:1735, Cutting Words: "roll your Bardic Inspiration die, and subtract
// the number rolled from the creature's roll, reducing the damage or potentially
// turning the success into a failure." spells.md:4914, Shield: "you have a +5
// bonus to AC, including against the triggering attack".
// An Ogre's damage to a Bard sets off a Cleric's readied Guiding Bolt, which hits
// the Ogre or a Wizard. The game is saved and opened again at the hit's window,
// and goes on to its end.
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import { CLASS_CANTRIP_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { fixedProgressionForClassPath } from "../../character-creation-runtime/src/support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  attacksFrom,
  castsAt,
  hits,
  hitsRecklessly,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  ifAsked,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { respondersOffered } from "./reaction-pass.test-support.ts";
import {
  CLERIC,
  WIZARD,
  sheet,
} from "./sanctuary-second-target-battle.test-support.ts";

const BARD = "bard";
const SAVAGE = "savage";
const RELEASE = "releaseReadiedSpell";
const SHIELD = "castTriggeredReactionSpell";

const battle = () =>
  battleOf({
    battleIdText: "battle:released-spell-hit",
    characters: [
      sheet(
        CLERIC,
        createClassLevelPathBuild(clericLevelPathScenario, unitLibrary, 9),
        20,
      ),
      sheet(
        BARD,
        createClassLevelPathBuild(bardLevelPathScenario, unitLibrary, 9),
        6,
      ),
      sheet(
        WIZARD,
        createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 9),
        5,
      ),
    ],
    monsters: [ogre(OGRE, 10)],
  });

/** A Sorcerer 1 / Barbarian 2 with Fire Bolt, a Bard and an Ogre. */
function savageBattle() {
  const [sorcerer, barbarian] = [
    classUnitId(unitId("class_sorcerer")),
    classUnitId(unitId("class_barbarian")),
  ];
  const finalized = finalizeCharacterDraft({
    unitLibrary,
    draft: completeSupportedProgressionDraft({
      draftId: "draft:savage",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: fixedProgressionForClassPath([
        sorcerer,
        barbarian,
        barbarian,
      ]),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(sorcerer, CLASS_CANTRIP_CHOICE_KEY)]: [
          "fire_bolt",
          "light",
          "mage_hand",
          "true_strike",
        ].map(creationChoiceOptionId),
      },
    }),
  });
  if (finalized.tag !== "ready") throw new Error("Expected the savage.");
  return battleOf({
    battleIdText: "battle:released-spell-hit",
    characters: [
      sheet(SAVAGE, finalized.build, 20),
      sheet(
        BARD,
        createClassLevelPathBuild(bardLevelPathScenario, unitLibrary, 9),
        6,
      ),
    ],
    monsters: [ogre(OGRE, 10)],
  });
}

/** Nobody is near enough to react to the casting, if the battle asks. */
const nobodyNear = ifAsked((hole) =>
  hole.kind === "targetSpatialFacts" ? { spatialFacts: [] } : undefined,
);

/**
 * The Ogre's hit on the Bard, who lowers neither its roll nor its damage,
 * releases the Cleric's Guiding Bolt at the target with this attack roll. The
 * game is then saved and opened again.
 */
async function releasesAt(table: Table, targetId: string, total: number) {
  await table.act(
    ({ summary }) => summary.startsWith("Ready Guiding Bolt for damage."),
    [nobodyNear],
  );
  await table.endTurn();
  const struck = await table.act(
    ({ summary }) =>
      summary === "Take the Attack action with Greatclub (roll damage).",
    [attacksFrom(BARD, 5), hits],
  );
  const rolled = await table.passesOnce(struck, [rollsTwos]);
  const damaged = await table.passesOnce(rolled, []);
  await table.react(damaged, RELEASE, [
    castsAt(targetId, undefined, { distanceFeet: 10 }),
    rolls(total),
  ]);
  await table.reopen();
  return {
    before: Number(hitPointsOf(damaged, targetId)),
    window: await table.played("read_battle_state", {}),
  };
}

describe.each(SURFACES)(
  "the hit of a released spell, on the %s surface",
  (surface) => {
    it(
      "misses the Ogre once a Bard lowers its roll",
      { timeout: 300_000 },
      async () => {
        await Table.playSaved(surface, battle(), async (table) => {
          // The Ogre's Armor Class is 11.
          const { before, window } = await releasesAt(table, OGRE, 12);
          expect(respondersOffered(window)).toEqual([BARD]);
          const after = await table.reduces(
            window,
            "attackRollReduction",
            BARD,
            [6],
            [],
          );
          expect(hitPointsOf(after, OGRE)).toBe(before);
          expect(reactionIsAvailable(after, BARD)).toBe(false);
          await table.goesOn();
        });
      },
    );

    it("misses a Wizard who casts Shield", { timeout: 300_000 }, async () => {
      await Table.playSaved(surface, battle(), async (table) => {
        const { before, window } = await releasesAt(table, WIZARD, 13);
        expect(respondersOffered(window)).toContain(WIZARD);
        expect(offeredCommands(window)).toContain(SHIELD);
        const shielded = await table.react(window, SHIELD, []);
        // The Bard could still lower the roll.
        const after = await table.passesOnce(shielded, []);
        expect(hitPointsOf(after, WIZARD)).toBe(before);
        expect(reactionIsAvailable(after, WIZARD)).toBe(false);
        await table.goesOn();
      });
    });

    it(
      "deals its damage when nobody reacts",
      { timeout: 300_000 },
      async () => {
        await Table.playSaved(surface, battle(), async (table) => {
          const { before, window } = await releasesAt(table, OGRE, 12);
          // "4d6 Radiant damage" (spells.md, Guiding Bolt), each die 2.
          const after = await table.passesOnce(window, [
            rollsSpellDamage(2, 2, 2, 2),
          ]);
          expect(Number(hitPointsOf(after, OGRE))).toBe(before - 8);
          expect(reactionIsAvailable(after, BARD)).toBe(true);
          await table.goesOn();
        });
      },
    );

    // classes.md:274, Reckless Attack: "When you make your first attack roll on
    // your turn, you can decide to attack recklessly." The roll is made before the
    // Reactions to its hit, so it isn't judged again after them.
    it(
      "goes on after an attack roll made recklessly",
      { timeout: 300_000 },
      async () => {
        await Table.playSaved(surface, savageBattle(), async (table) => {
          await table.act(
            ({ summary }) => summary.startsWith("Ready Fire Bolt for damage."),
            [nobodyNear],
          );
          const window = await table.act(
            ({ summary }) => summary.startsWith("Release Fire Bolt"),
            [
              castsAt(OGRE, undefined, { distanceFeet: 10 }),
              hitsRecklessly("normal"),
            ],
          );
          expect(respondersOffered(window)).toEqual([BARD]);
          const before = Number(hitPointsOf(window, OGRE));
          await table.reopen();
          const after = await table.passesOnce(window, [rollsSpellDamage(2)]);
          expect(Number(hitPointsOf(after, OGRE))).toBe(before - 2);
          expect(reactionIsAvailable(after, SAVAGE)).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);
