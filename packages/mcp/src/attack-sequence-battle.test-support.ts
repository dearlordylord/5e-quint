// Battles for what follows a hit: a second attack, a redirect, a save, a fall.
import { combatantId } from "@dnd/battle-runtime";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  statBlockId,
  unitId,
} from "@dnd/shared/game-facts";
import { Result } from "effect";
import { ranger } from "../../character-battle-runtime/src/ranger-hunter-sdk.test-support.ts";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import {
  HUNTERS_PREY_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
} from "../../character-creation-runtime/src/types.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  type Builder,
  barbarian,
  battleOf,
  buyingLongsword,
  longswordFighterScenario,
  ogre,
  tenFeet,
  twoOgresAnd,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  DRAGONBORN,
  FIGHTER,
  MONK,
  OGRE,
  RANGER,
  SECOND_OGRE,
} from "./damage-reaction-table.test-support.ts";

/** The character's main weapon is this one, which creation doesn't sell yet. */
function holdingInBothHands(build: Builder, weapon: string): Builder {
  const held = build.equipment.loadout.weapon;
  if (held === undefined) throw new Error("Expected a weapon in hand.");
  const itemId = characterEquipmentItemId({
    slot: "main",
    unitId: Result.getOrThrow(characterEquipmentItemUnitId(unitId(weapon))),
  });
  const { shield: _putAway, ...loadout } = build.equipment.loadout;
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: build.equipment.owned.map((owned) =>
        owned.kind === "catalogItem" && owned.itemId === held.itemId
          ? { ...owned, itemId }
          : owned,
      ),
      loadout: { ...loadout, weapon: { itemId, grip: "two_handed" } },
    },
  };
}

/** A Barbarian 10 with a Greataxe and its mastery. */
export const greataxeBarbarian = () =>
  characterSheet({
    characterIdText: "character:barbarian",
    combatantId: combatantId(BARBARIAN),
    build: holdingInBothHands(
      createClassLevelPathBuild(barbarianLevelPathScenario, unitLibrary, 10),
      "weapon_greataxe",
    ),
    initiative: 20,
    unitLibrary,
  });

/** The Barbarian with a Greataxe, before these Ogres. */
export const greataxeBarbarianAndOgres = (...ogres: readonly string[]) =>
  battleOf({
    battleIdText: "battle:cleave",
    characters: [greataxeBarbarian()],
    monsters: ogres.map((id, index) => ogre(id, 10 - index)),
  });

const hordeBreakerRangerScenario = buyingLongsword({
  ...rangerLevelPathScenario,
  levels: {
    ...rangerLevelPathScenario.levels,
    8: {
      choices: rangerLevelPathScenario.levels[8].choices.map((choice) =>
        choice.choiceKey === HUNTERS_PREY_CHOICE_KEY
          ? { ...choice, optionIds: ["horde_breaker"] }
          : choice,
      ),
    },
  },
});

/** A Ranger 10 with Horde Breaker. */
export const hordeBreakerRanger = () =>
  characterSheet({
    characterIdText: "character:ranger",
    combatantId: combatantId(RANGER),
    build: createClassLevelPathBuild(
      hordeBreakerRangerScenario,
      unitLibrary,
      10,
    ),
    initiative: 20,
    unitLibrary,
  });

/** The Ranger with Horde Breaker, before these Ogres. */
export const hordeBreakerRangerAndOgres = (...ogres: readonly string[]) =>
  battleOf({
    battleIdText: "battle:horde-breaker",
    characters: [hordeBreakerRanger()],
    monsters: ogres.map((id, index) => ogre(id, 10 - index)),
  });

/** A Hunter 11, on its turn before those of an Ogre and a Berserker 10. */
export const hunterOgreAndBerserker = () =>
  battleOf({
    battleIdText: "battle:marked",
    characters: [ranger("escape_the_horde", 11), barbarian(5)],
    monsters: [ogre(OGRE, 10)],
  });

export const monk = (initiative: number) =>
  characterSheet({
    characterIdText: "character:monk",
    combatantId: combatantId(MONK),
    build: createClassLevelPathBuild(monkLevelPathScenario, unitLibrary, 10),
    initiative,
    unitLibrary,
  });

/** A Monk 10 and a Hill Giant, whose turn it is and who reaches 10 feet. */
export const monkAndHillGiant = () =>
  battleOf({
    battleIdText: "battle:redirect",
    characters: [monk(1)],
    monsters: [
      monsterBattleInput(
        combatantId(OGRE),
        20,
        srdStatBlock(statBlockId("stat_block_hill_giant")),
      ),
    ],
  });

/** A Barbarian 10 on its turn beside a Monk 10, and an Ogre. */
export const barbarianMonkAndOgre = () =>
  battleOf({
    battleIdText: "battle:raging-redirect",
    characters: [greataxeBarbarian(), monk(10)],
    monsters: [ogre(OGRE, 5)],
  });

/** A Fighter 10 with Heroic Inspiration, on its turn beside a Monk 10. */
export const inspiredFighterAndMonk = () =>
  battleOf({
    battleIdText: "battle:inspiration",
    characters: [
      characterSheet({
        characterIdText: "character:fighter",
        combatantId: combatantId(FIGHTER),
        build: createClassLevelPathBuild(
          longswordFighterScenario,
          unitLibrary,
          10,
        ),
        initiative: 20,
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        unitLibrary,
      }),
      monk(1),
    ],
    monsters: [],
  });

/** The build of a Dragonborn Fighter 5. */
export function dragonbornFighter() {
  const fighter = classUnitId(unitId("class_fighter"));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:dragonborn-fighter",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, fighter, 5),
      speciesUnitId: unitId("species_dragonborn"),
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Fighter.");
  return finalized.build;
}

/** A Dragonborn Fighter 5 with 2 Hit Points, on its turn, and these others. */
export const dragonbornAnd = (
  ...others: readonly ("ogre" | "second ogre" | "berserker")[]
) =>
  battleOf({
    battleIdText: "battle:flight",
    characters: [
      characterSheet({
        characterIdText: "character:dragonborn",
        combatantId: combatantId(DRAGONBORN),
        build: dragonbornFighter(),
        initiative: 20,
        currentHp: 2,
        unitLibrary,
      }),
      ...(others.includes("berserker") ? [barbarian(1)] : []),
    ],
    monsters: [
      ...(others.includes("ogre") ? [ogre(OGRE, 10)] : []),
      ...(others.includes("second ogre") ? [ogre(SECOND_OGRE, 9)] : []),
    ],
  });

/** A Wizard 9 who prepared Fly in place of Shield, on its turn before those of two Ogres. */
export const flyCasterAndTwoOgres = () =>
  twoOgresAnd(
    createClassLevelPathBuild(
      {
        ...wizardLevelPathScenario,
        levels: {
          ...wizardLevelPathScenario.levels,
          8: {
            choices: wizardLevelPathScenario.levels[8].choices.map((choice) =>
              choice.choiceKey === WIZARD_PREPARED_SPELL_CHOICE_KEY
                ? {
                    ...choice,
                    optionIds: choice.optionIds.map((id) =>
                      id === "shield" ? "fly" : id,
                    ),
                  }
                : choice,
            ),
          },
        },
      },
      unitLibrary,
      9,
    ),
  );

/** Flies 10 feet out of these creatures' reach. */
export const fliesAwayFrom =
  (...reactorIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: tenFeet(
            "fly",
            reactorIds.map((reactorId) => ({ reactorId, distanceFeet: 5 })),
          ),
        }
      : undefined;
