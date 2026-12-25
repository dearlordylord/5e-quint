// Characters on whom something still runs when their fight is over.
import { combatantId } from "@dnd/battle-runtime";
import type { UnitChoiceKey } from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  barbarian,
  battleOf,
  ogre,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  FIGHTER,
  OGRE,
} from "./damage-reaction-table.test-support.ts";

export const CLERIC = "cleric";
export const SORCERER = "sorcerer";
export const DRUID = "druid";
export const COCKATRICE = "cockatrice";
export const GHOUL = "ghoul";
export const CROCODILE = "crocodile";
export const SPECTER = "specter";
export const NOVICE = "novice";

type Character = ReturnType<typeof characterSheet>;

function classBuild(
  className: "class_sorcerer" | "class_druid",
  level: number,
  choices: readonly (readonly [UnitChoiceKey, readonly string[]])[] = [],
) {
  const unit = classUnitId(unitId(className));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:lasting-${className}`,
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, unit, level),
      preferredOptionIdsBySource: Object.fromEntries(
        choices.map(([key, ids]) => [
          testUnitChoiceSourceKey(unit, key),
          ids.map(creationChoiceOptionId),
        ]),
      ),
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error(`No legal ${className}.`);
  return finalized.build;
}

const levelEight = clericLevelPathScenario.levels[8];
/** The Cleric's path, with Aid and Death Ward among its prepared spells. */
const wardingClericScenario = {
  ...clericLevelPathScenario,
  levels: {
    ...clericLevelPathScenario.levels,
    8: {
      choices: levelEight.choices.map((choice) =>
        choice.choiceKey === CLASS_PREPARED_SPELL_CHOICE_KEY
          ? {
              ...choice,
              optionIds: choice.optionIds.map(
                (id) =>
                  ({ command: "aid", guiding_bolt: "death_ward" })[id] ?? id,
              ),
            }
          : choice,
      ),
    },
  },
};

/** A Cleric 9: Aid, Death Ward, Guardian of Faith, Shield of Faith. */
export const cleric = (currentHp?: number): Character =>
  characterSheet({
    characterIdText: "character:cleric",
    combatantId: combatantId(CLERIC),
    build: createClassLevelPathBuild(wardingClericScenario, unitLibrary, 9),
    initiative: 20,
    unitLibrary,
    ...(currentHp === undefined ? {} : { currentHp }),
  });

/** The Cleric 9 with one of this magic item in hand. */
export function clericHolding(item: string, remaining = 1): Character {
  const build = createClassLevelPathBuild(
    clericLevelPathScenario,
    unitLibrary,
    9,
  );
  const instanceId = OwnedItemInstanceIdSchema.make("item:held");
  return characterSheet({
    characterIdText: "character:cleric",
    combatantId: combatantId(CLERIC),
    build: {
      ...build,
      equipment: {
        ...build.equipment,
        owned: [
          ...build.equipment.owned,
          {
            kind: "itemInstance",
            instanceId,
            definitionId: unitId(item),
            remaining: resourceCount(remaining),
          },
        ],
        loadout: { heldItem: { instanceId, hand: "left" } },
      },
    },
    initiative: 20,
    unitLibrary,
  });
}

export const fighter = (currentHp?: number): Character =>
  characterSheet({
    characterIdText: "character:fighter",
    combatantId: combatantId(FIGHTER),
    build: createClassLevelPathBuild(fighterLevelPathScenario, unitLibrary, 9),
    initiative: 15,
    unitLibrary,
    ...(currentHp === undefined ? {} : { currentHp }),
  });

/** A Sorcerer 7: Mage Armor, Fire Shield and Innate Sorcery. */
export const sorcerer = (currentHp?: number): Character =>
  characterSheet({
    characterIdText: "character:sorcerer",
    combatantId: combatantId(SORCERER),
    build: classBuild("class_sorcerer", 7, [
      [
        CLASS_CANTRIP_CHOICE_KEY,
        [
          "fire_bolt",
          "light",
          "ray_of_frost",
          "acid_splash",
          "shocking_grasp",
          "minor_illusion",
          "mage_hand",
          "poison_spray",
        ],
      ],
      [
        CLASS_PREPARED_SPELL_CHOICE_KEY,
        [
          "mage_armor",
          "fire_shield",
          "blur",
          "haste",
          "magic_missile",
          "burning_hands",
          "chromatic_orb",
          "thunderwave",
          "sleep",
          "misty_step",
          "fireball",
          "scorching_ray",
          "false_life",
          "feather_fall",
        ],
      ],
    ]),
    initiative: 20,
    unitLibrary,
    ...(currentHp === undefined ? {} : { currentHp }),
  });

/** A Sorcerer 1, whose Hit Points one Life Drain can take. */
export const novice = (currentHp?: number): Character =>
  characterSheet({
    characterIdText: "character:novice",
    combatantId: combatantId(NOVICE),
    build: classBuild("class_sorcerer", 1),
    initiative: 15,
    unitLibrary,
    ...(currentHp === undefined ? {} : { currentHp }),
  });

/** A Fighter who carries twenty bolts, and an Ogre. */
export const fighterWithBolts = (): Battle =>
  battleOf({
    battleIdText: "battle:lasting-effects",
    characters: [fighter()],
    monsters: [ogre(OGRE, 5)],
    ammunitionStocksByCombatant: new Map([
      [
        combatantId(FIGHTER),
        [{ ammunition: "bolt", remaining: resourceCount(20) }],
      ],
    ]),
  });

/** A Druid 4 who knows six forms and prepares these spells before others. */
export const druid = (prepared: readonly string[] = []): Character =>
  characterSheet({
    characterIdText: "character:druid",
    combatantId: combatantId(DRUID),
    build: classBuild(
      "class_druid",
      4,
      prepared.length === 0
        ? []
        : [[CLASS_PREPARED_SPELL_CHOICE_KEY, prepared]],
    ),
    initiative: 20,
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds: [
      "stat_block_rat",
      "stat_block_riding_horse",
      "stat_block_spider",
      "stat_block_wolf",
      "stat_block_ape",
      "stat_block_crocodile",
    ].map(statBlockId),
  });

/** The Druid's equipment goes into the form that it takes. */
export const mergesEquipment: Answer = (hole) =>
  hole.kind === "wildShapeEquipmentDisposition" &&
  Array.isArray(hole.candidates)
    ? {
        value: {
          formLimbs: { kind: "cannotHandleObjects" },
          choices: hole.candidates.map((item: unknown) => ({
            item,
            disposition: "merges",
          })),
        },
      }
    : undefined;

export { barbarian };

/** The characters beside an Ogre, or another monster that goes first. */
export const battleAgainst = (
  foe:
    | typeof OGRE
    | typeof COCKATRICE
    | typeof GHOUL
    | typeof CROCODILE
    | typeof SPECTER,
  characters: readonly Character[],
): Battle =>
  battleOf({
    battleIdText: "battle:lasting-effects",
    characters: [...characters],
    monsters: [
      foe === OGRE
        ? ogre(OGRE, 5)
        : monsterBattleInput(
            combatantId(foe),
            25,
            srdStatBlock(statBlockId(`stat_block_${foe}`)),
          ),
    ],
  });
