import assert from "node:assert/strict";
import { expect, test } from "vitest";
import { combatantId, resolveBattleSubject } from "@dnd/battle-runtime";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { setCharacterSheetEquipmentLoadout } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { currentCreatureArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import {
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireCombatant,
  requireHole,
  requireResolved,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test("purchased Hide Armor caps Dexterity for Battle Armor Class", () => {
  const fighter = unitId("class_fighter");
  const armor = unitId("armor_hide_armor");
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:hide-armor-purchase",
    unitLibrary,
    progression: testProgression(unitLibrary, fighter, 4),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(fighter, "equipment_purchase")]: [
        creationChoiceOptionId(armor),
        creationChoiceOptionId("weapon_longsword"),
        creationChoiceOptionId("weapon_dagger"),
      ],
      [testUnitChoiceSourceKey(
        unitId("fighter_fighting_style"),
        "class_feature_feat_choice",
      )]: [creationChoiceOptionId("feat_archery")],
      [testUnitChoiceSourceKey(
        unitId("fighter_ability_score_improvement_l4"),
        "class_feature_feat_choice",
      )]: [creationChoiceOptionId("feat_ability_score_improvement")],
      [testUnitChoiceSourceKey(
        unitId("fighter_ability_score_improvement_l4"),
        "class_feature_ability_score_increase_choice",
      )]: [creationChoiceOptionId("ability_score:dex:+2:max20")],
    },
    fixtureOptionIds: manifestFixtureOptionIds,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  assert(
    finalized.tag === "ready",
    "Expected the Fighter purchase to finalize.",
  );
  const { build } = finalized;
  const itemId = characterEquipmentItemId({
    slot: "armor",
    unitId: requireSuccess(characterEquipmentItemUnitId(armor)),
  });
  expect(build.equipment.owned).toContainEqual({
    kind: "catalogItem",
    itemId,
    quantity: 1,
  });
  const loadout = requireSuccess(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: { armor: itemId },
      unitLibrary,
    }),
  );
  const heroId = combatantId("hide-armor-fighter");
  const goblinId = combatantId("hide-armor-goblin");
  const session = battleSessionFromSheets({
    battleIdText: "battle:hide-armor-purchase",
    characters: [
      characterSheet({
        characterIdText: "character:hide-armor-fighter",
        combatantId: heroId,
        build: { ...build, equipment: { ...build.equipment, loadout } },
        initiative: 10,
      }),
    ],
    monsters: [
      monsterBattleInput(
        goblinId,
        20,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
    ],
  });
  const { state } = session;
  const hero = requireCombatant(state, heroId);
  expect(Number(hero.armorClass.abilityModifiers.dex)).toBeGreaterThan(2);
  expect(currentCreatureArmorClass(hero)).toBe(14);

  const subject = attackSubject(session, goblinId, "Scimitar");
  const targetHole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const target = attackTargetFill(targetHole, goblinId, heroId, "Scimitar");
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "attackRoll",
  );
  const miss = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [target, attackRollFill(roll, { naturalD20: 9, total: 13 })],
    }),
  );
  expect(requireCombatant(miss.state, heroId).hp).toBe(hero.hp);
  requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [target, attackRollFill(roll, { naturalD20: 10, total: 14 })],
    }),
    "rolledDice",
  );
});
