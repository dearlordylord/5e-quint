// Battles in which a creature can react to damage.
import { battleId, combatantId } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  statBlockId,
  unitId,
} from "@dnd/shared/game-facts";
import { Result } from "effect";
import { classLevel } from "@dnd/shared/types";
import { opportunityAttackExecutionCandidates } from "../../battle-runtime/src/battle-reducer/movement-speed.ts";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  HUNTERS_PREY_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
} from "../../character-creation-runtime/src/types.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  type ClassLevelPathScenario,
  classChoice,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testCharacterWeaponAttackForUnit,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  attackSubject,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Battle,
  CASTER,
  DRAGONBORN,
  FIGHTER,
  type Json,
  MONK,
  OGRE,
  RANGER,
  SATYR,
  SECOND_OGRE,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

const battleOf = (
  input: Parameters<typeof battleSessionFromSheets>[0],
): Battle => ({
  session: battleSessionFromSheets(input),
  sheets: input.characters.flatMap(({ sheet }) =>
    hasCreationHistory(sheet) ? [sheet] : [],
  ),
});

type Builder = Parameters<typeof characterSheet>[0]["build"];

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

const ogre = (id: string, initiative: number) =>
  monsterBattleInput(
    combatantId(id),
    initiative,
    srdStatBlock(statBlockId("stat_block_ogre")),
  );

/** A Barbarian 10 with a Greataxe and its mastery, before these Ogres. */
export const greataxeBarbarianAndOgres = (...ogres: readonly string[]) =>
  battleOf({
    battleIdText: "battle:cleave",
    characters: [
      characterSheet({
        characterIdText: "character:barbarian",
        combatantId: combatantId(BARBARIAN),
        build: holdingInBothHands(
          createClassLevelPathBuild(
            barbarianLevelPathScenario,
            unitLibrary,
            10,
          ),
          "weapon_greataxe",
        ),
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: ogres.map((id, index) => ogre(id, 10 - index)),
  });

/** The path of a character who bought a Longsword. */
const buyingLongsword = (scenario: ClassLevelPathScenario) => ({
  ...scenario,
  levels: {
    ...scenario.levels,
    8: {
      choices: [
        ...scenario.levels[8].choices,
        classChoice(
          scenario.classUnitId,
          EQUIPMENT_PURCHASE_CHOICE_KEY,
        )(["weapon_longsword"]),
      ],
    },
  },
});

const longswordFighterScenario = buyingLongsword(fighterLevelPathScenario);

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

/** A Ranger 10 with Horde Breaker, before these Ogres. */
export const hordeBreakerRangerAndOgres = (...ogres: readonly string[]) =>
  battleOf({
    battleIdText: "battle:horde-breaker",
    characters: [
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
      }),
    ],
    monsters: ogres.map((id, index) => ogre(id, 10 - index)),
  });

const monk = (initiative: number) =>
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

function dragonbornFighter() {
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

const barbarian = (initiative: number, level: 9 | 10 = 10) =>
  characterSheet({
    characterIdText: "character:barbarian",
    combatantId: combatantId(BARBARIAN),
    build: createClassLevelPathBuild(
      barbarianLevelPathScenario,
      unitLibrary,
      level,
    ),
    initiative,
    unitLibrary,
  });

/** A Berserker 10 beside a Satyr, whose turn it is. */
export const berserkerAndSatyr = () =>
  battleOf({
    battleIdText: "battle:pushed",
    characters: [barbarian(1)],
    monsters: [satyr(20)],
  });

const satyr = (initiative: number) =>
  monsterBattleInput(
    combatantId(SATYR),
    initiative,
    srdStatBlock(statBlockId("stat_block_satyr")),
  );

/** A Fighter 10 with a Longsword and Tactical Master beside a Berserker 10. */
export const tacticalMasterAndBerserker = () =>
  battleOf({
    battleIdText: "battle:pushed",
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
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });

/**
 * A Barbarian 10 who holds a Pike, which character creation doesn't sell yet,
 * beside a Satyr. It has no sheet to return to, so its battle can't end.
 */
export function pikeBarbarianAndSatyr(): Battle {
  const retaliation = unitLibrary.requireUnit(unitId("barbarian_retaliation"));
  return {
    sheets: [],
    session: startBattleSessionRight({
      battleId: battleId("battle:pushed"),
      combatants: [
        statBlockCreatureInit({
          combatantId: combatantId(SATYR),
          statBlock: srdStatBlock(statBlockId("stat_block_satyr")),
          initiative: 20,
        }),
        characterSeed({
          combatantId: combatantId(BARBARIAN),
          displayName: "Berserker",
          initiative: 1,
          currentHp: 60,
          maxHp: 60,
          attack: testCharacterWeaponAttackForUnit(unitId("weapon_pike")),
          classLevels: [{ className: "barbarian", level: 10 }],
          unitFeatures: [
            characterBattleFeatureInitForTest(retaliation, [
              { className: "barbarian", level: classLevel(10) },
            ]),
          ],
          characterUnitRefs: [supportedBattleUnitRef(retaliation)],
        }),
      ],
    }),
  };
}

export function berserkerAndOgre(
  first: "barbarian" | "ogre",
  level: 9 | 10 = 10,
) {
  return battleOf({
    battleIdText: "battle:retaliation",
    characters: [barbarian(first === "barbarian" ? 20 : 1, level)],
    monsters: [
      monsterBattleInput(
        combatantId(OGRE),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
}

/** A caster of Hellish Rebuke with an unspent slot, on an Ogre's turn. */
export const hellishRebukeBattle = (): Battle => ({
  sheets: [],
  session: spellBattle({
    casterId: combatantId(WARLOCK),
    preparedSpells: [spellRecord("hellish_rebuke")],
    casterMaxHp: 30,
    casterHp: 30,
    statBlockTargets: [
      {
        combatantId: combatantId(OGRE),
        statBlock: srdStatBlock(statBlockId("stat_block_ogre")),
        initiative: 30,
      },
    ],
  }),
});

function sacredFlameCleric() {
  const cleric = classUnitId(unitId("class_cleric"));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:sacred-flame-cleric",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, cleric, 5),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(cleric, CLASS_CANTRIP_CHOICE_KEY)]: [
          "sacred_flame",
          "guidance",
          "light",
          "thaumaturgy",
        ].map(creationChoiceOptionId),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Cleric.");
  return finalized.build;
}

const CANTRIP_CASTERS = {
  "Fire Bolt": () =>
    createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 9),
  "Sacred Flame": sacredFlameCleric,
};
export type ReadiedCantrip = keyof typeof CANTRIP_CASTERS;

/** A caster who knows the cantrip, on its turn before those of two Ogres. */
export const casterAndTwoOgres = (cantrip: ReadiedCantrip) =>
  twoOgresAnd(CANTRIP_CASTERS[cantrip]());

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

const twoOgresAnd = (build: Builder) =>
  battleOf({
    battleIdText: "battle:readied-spell",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build,
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(OGRE),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
      monsterBattleInput(
        combatantId(SECOND_OGRE),
        5,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });

/** A Berserker 10 beside a spellcaster 9, whose turn it is. */
export function berserkerAndCaster(
  scenario: typeof bardLevelPathScenario | typeof wizardLevelPathScenario,
) {
  return battleOf({
    battleIdText: "battle:retaliation-spells",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(scenario, unitLibrary, 9),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });
}

/** How the ogre attacks with its Greatclub, on its own turn or as a Reaction. */
const greatclubSelection = () =>
  attackExecutionSelectionForSubjectForTest(
    attackSubject(
      berserkerAndOgre("ogre").session,
      combatantId(OGRE),
      "Greatclub",
    ),
  );

const tenFeet = (
  speedKind: "walk" | "fly",
  threats: readonly Json[],
): Json => ({
  speedKind,
  path: [
    {
      distanceFeet: 10,
      activity: "ordinary",
      difficultTerrain: "none",
      movesCloserThroughDirectionalArea: false,
      draggedGrappledTargetIds: [],
    },
  ],
  provokedOpportunityAttacks: threats,
});

/** Walks 10 feet out of the creature's reach, which its Greatclub can answer. */
export const walksAwayFrom =
  (reactorId: string): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: tenFeet("walk", [
            { reactorId, distanceFeet: 5, ...greatclubSelection() },
          ]),
        }
      : undefined;

/** Flies 10 feet out of these creatures' reach, which each of them can answer. */
export const fliesAwayFrom =
  (
    { session }: Battle,
    moverId: string,
    ...reactorIds: readonly string[]
  ): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: tenFeet(
            "fly",
            reactorIds.flatMap((reactorId) => {
              const [attack] = opportunityAttackExecutionCandidates(
                session.state,
                combatantId(reactorId),
                combatantId(moverId),
                undefined,
                "fly",
              );
              return attack === undefined
                ? []
                : [{ reactorId, distanceFeet: 5, ...attack.selection }];
            }),
          ),
        }
      : undefined;
