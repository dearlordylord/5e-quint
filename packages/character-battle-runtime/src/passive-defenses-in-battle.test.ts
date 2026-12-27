// The sheet's Resistances and Immunities of every class at level 10, against
// what a battle applies to the same character.
import { combatantId } from "@dnd/battle-runtime";
import { characterSheetPassiveDefenseProjection } from "@dnd/character-sheet-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { DAMAGE_TYPES } from "@dnd/shared/types";
import { expect, test } from "vitest";

import { characterFeatureConditionImmunities } from "../../battle-runtime/src/battle-reducer/combatant-conditions.ts";
import { damageAmountAfterTargetAdjustments } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import { emanationAuraConditionImmunities } from "../../battle-runtime/src/battle-reducer/emanation-aura-membership.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import { rogueLevelPathScenario } from "../../character-creation-runtime/src/rogue-level-path-scenario.test-support.ts";
import { sorcererLevelPathScenario } from "../../character-creation-runtime/src/sorcerer-level-path-scenario.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { characterFeatureDamageResistances } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireCharacterCombatant,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const heroId = combatantId("combatant:hero");
const DRUID = {
  druidCircleLand: { land: "arid" },
  druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
} as const;

test.each([
  ["Barbarian", barbarianLevelPathScenario, {}],
  ["Bard", bardLevelPathScenario, {}],
  ["Cleric", clericLevelPathScenario, {}],
  ["Druid", druidLevelPathScenario, DRUID],
  ["Fighter", fighterLevelPathScenario, {}],
  ["Monk", monkLevelPathScenario, {}],
  ["Paladin", paladinLevelPathScenario, {}],
  ["Ranger", rangerLevelPathScenario, {}],
  ["Rogue", rogueLevelPathScenario, {}],
  ["Sorcerer", sorcererLevelPathScenario, {}],
  [
    "Warlock",
    warlockLevelPathScenario,
    { fiendishResilience: { damageType: "cold" } },
  ],
  ["Wizard", wizardLevelPathScenario, {}],
] as const)("a %s 10", (_name, scenario, chosen) => {
  const build = createClassLevelPathBuild(scenario, unitLibrary, 10);
  const hero = characterSheet({
    characterIdText: "character:hero",
    combatantId: heroId,
    build,
    initiative: 20,
    ...chosen,
  });
  const { state } = battleSessionFromSheets({
    battleIdText: "battle:defenses",
    characters: [hero],
    monsters: [
      monsterBattleInput(
        combatantId("ogre"),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
  const combatant = requireCharacterCombatant(state, heroId);
  const { sheet } = hero;
  expect(
    new Set(
      requireSuccess(
        characterFeatureDamageResistances({ ...sheet, unitLibrary }),
      ),
    ),
  ).toEqual(
    new Set(
      DAMAGE_TYPES.filter(
        (type) =>
          damageAmountAfterTargetAdjustments(state, combatant, 10, type) === 5,
      ),
    ),
  );
  expect(
    new Set(
      requireSuccess(
        characterSheetPassiveDefenseProjection({ sheet, unitLibrary }),
      ).conditionImmunities,
    ),
  ).toEqual(
    new Set([
      ...characterFeatureConditionImmunities(combatant),
      ...emanationAuraConditionImmunities(state, heroId),
    ]),
  );
});
