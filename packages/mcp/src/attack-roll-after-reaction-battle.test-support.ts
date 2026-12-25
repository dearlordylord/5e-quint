// Battles in which someone can react to the hit of an attack roll: a Hunter
// with Multiattack Defense, a Bard with Cutting Words, a Hunter with Shield.
import { combatantId } from "@dnd/battle-runtime";
import { HEROIC_INSPIRATION_AVAILABLE, unitId } from "@dnd/shared/game-facts";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import {
  type ClassLevelPathScenario,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import {
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  type Builder,
  battleOf,
} from "./damage-reaction-battle.test-support.ts";
import { CASTER, FIGHTER } from "./damage-reaction-table.test-support.ts";
import { sorcerer, warlock } from "./impossible-spell-battle.test-support.ts";

export const HUNTED = "hunted";
export const BARD = "bard";
export const CLERIC = "cleric";

const levelNine = (scenario: ClassLevelPathScenario) => () =>
  createClassLevelPathBuild(scenario, unitLibrary, 9);

/** A Wizard 9 who prepared Ice Knife in place of Mage Armor. */
const wizard = levelNine({
  ...wizardLevelPathScenario,
  levels: {
    ...wizardLevelPathScenario.levels,
    8: {
      choices: wizardLevelPathScenario.levels[8].choices.map((choice) =>
        choice.choiceKey === WIZARD_PREPARED_SPELL_CHOICE_KEY
          ? {
              ...choice,
              optionIds: choice.optionIds.map((id) =>
                id === "mage_armor" ? "ice_knife" : id,
              ),
            }
          : choice,
      ),
    },
  },
});

/** A Hunter 8 with Multiattack Defense whose background gave it Shield. */
export function shieldedHunter(): Builder {
  const ranger = classUnitId(unitId("class_ranger"));
  const magicInitiate = unitId("feat_magic_initiate_wizard");
  const chosen = [
    ...rangerLevelPathScenario.levels[8].choices.map(
      ({ unitId: source, choiceKey, optionIds }) =>
        [source, choiceKey, optionIds] as const,
    ),
    // The background doesn't give Athletics, which the scenario's Ranger masters.
    [
      unitId("ranger_deft_explorer"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
      ["survival"],
    ],
    [
      magicInitiate,
      ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY,
      ["light", "mage_hand"],
    ],
    [
      magicInitiate,
      ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY,
      ["shield"],
    ],
    [
      magicInitiate,
      ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY,
      ["wis"],
    ],
  ] as const;
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:shielded-hunter",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, ranger, 8),
      backgroundUnitId: unitId("background_sage"),
      preferredOptionIdsBySource: Object.fromEntries(
        chosen.map(([source, choiceKey, optionIds]) => [
          testUnitChoiceSourceKey(source, choiceKey),
          optionIds.map(creationChoiceOptionId),
        ]),
      ),
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Ranger.");
  return finalized.build;
}

const BUILDS = {
  wizard: { id: CASTER, build: wizard },
  sorcerer: { id: CASTER, build: sorcerer },
  warlock: { id: CASTER, build: warlock },
  cleric: { id: CLERIC, build: levelNine(clericLevelPathScenario) },
  fighter: { id: FIGHTER, build: levelNine(fighterLevelPathScenario) },
  hunter: { id: HUNTED, build: levelNine(rangerLevelPathScenario) },
  shieldedHunter: { id: HUNTED, build: shieldedHunter },
  bard: { id: BARD, build: levelNine(bardLevelPathScenario) },
} as const;

/** These characters, who act in this order. One of them can have Heroic Inspiration. */
export const battleAmong = (
  order: readonly (keyof typeof BUILDS)[],
  inspired?: keyof typeof BUILDS,
) =>
  battleOf({
    battleIdText: "battle:attack-roll-after-reaction",
    characters: order.map((name, index) => {
      const { id, build } = BUILDS[name];
      return characterSheet({
        characterIdText: `character:${id}`,
        combatantId: combatantId(id),
        build: build(),
        initiative: 20 - index,
        ...(inspired === name
          ? { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }
          : {}),
        unitLibrary,
      });
    }),
    monsters: [],
  });
