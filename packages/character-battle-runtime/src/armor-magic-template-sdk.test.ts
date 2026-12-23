// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.critical-hit-suppression-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.initiative-perception-advantage-template
import assert from "node:assert/strict";
import {
  combatantId,
  requiredInitiativeRollModeForCombatant,
} from "@dnd/battle-runtime";
import { setCharacterSheetEquipmentLoadout } from "@dnd/character-sheet-runtime";
import { currentArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { characterBattleInitiativeRollMode } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  equipmentItemIdForTest,
  levelFiveMartialBuild,
  requireCombatant,
  requireSuccess,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const fighterId = combatantId("magic-armor-fighter");

/** A Fighter who owns and wears Chain Mail and a Shield, magic or not. */
function fighterInBattle(magic: {
  readonly armor?: string;
  readonly shield?: string;
}) {
  const fighter = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_longsword"),
    abilityScores: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
  });
  const armor = equipmentItemIdForTest(
    "armor",
    "armor_chain_mail",
    magic.armor,
  );
  const shield = equipmentItemIdForTest(
    "shield",
    "equipment_shield",
    magic.shield,
  );
  const build = {
    ...fighter,
    equipment: {
      ...fighter.equipment,
      owned: [
        ...fighter.equipment.owned,
        ...[armor, shield].map((owned) => ({
          kind: "catalogItem" as const,
          itemId: owned,
          quantity: PositiveInteger(1),
        })),
      ],
    },
  };
  const loadout = requireSuccess(
    setCharacterSheetEquipmentLoadout({
      build,
      patch: { armor, shield },
      unitLibrary,
    }),
  );
  const wearingBuild = { ...build, equipment: { ...build.equipment, loadout } };
  const { state } = battleSessionFromSheets({
    battleIdText: "battle:magic-armor",
    characters: [
      characterSheet({
        characterIdText: "character:magic-armor-fighter",
        combatantId: fighterId,
        build: wearingBuild,
        initiative: 20,
      }),
    ],
    monsters: [],
  });
  const combatant = requireCombatant(state, fighterId);
  assert(combatant.origin.kind === "character");
  return {
    armorClass: Number(currentArmorClass(combatant.armorClass)),
    loadout: combatant.origin.selectedLoadout,
    initiativeRollModes: {
      beforeBattle: requireSuccess(
        characterBattleInitiativeRollMode({
          build: wearingBuild,
          unitLibrary,
        }),
      ),
      inBattle: requiredInitiativeRollModeForCombatant(state, fighterId),
    },
  };
}

const chainMailBurdens = { strengthRequirement: 13, stealthDisadvantage: true };

describe("magic armor and Shields from the published catalog", () => {
  test("nonmagical Chain Mail and a Shield bring their own facts only", () => {
    const { armorClass, loadout } = fighterInBattle({});
    expect(armorClass).toBe(18);
    expect(loadout?.armor).toEqual({
      itemId: "armor:armor_chain_mail",
      unitId: "armor_chain_mail",
      ...chainMailBurdens,
    });
    expect(loadout?.shield).toEqual({
      itemId: "shield:equipment_shield",
      unitId: "equipment_shield",
    });
  });

  test("Armor, +1 and Shield, +2 raise Armor Class by 3", () => {
    const { armorClass, loadout } = fighterInBattle({
      armor: "magic_item_armor_plus_1",
      shield: "magic_item_shield_plus_2",
    });
    expect(armorClass).toBe(21);
    expect(loadout?.armor).toEqual({
      itemId: "armor:armor_chain_mail+magic_item_armor_plus_1",
      unitId: "armor_chain_mail",
      ...chainMailBurdens,
      magic: {
        kind: "bonusTemplate",
        templateUnitId: "magic_item_armor_1_2_or_3",
        variantId: "magic_item_armor_plus_1",
        bonus: 1,
      },
    });
    expect(loadout?.shield).toEqual({
      itemId: "shield:equipment_shield+magic_item_shield_plus_2",
      unitId: "equipment_shield",
      magic: {
        kind: "bonusTemplate",
        templateUnitId: "magic_item_shield_1_2_or_3",
        variantId: "magic_item_shield_plus_2",
        bonus: 2,
      },
    });
  });

  test.each([
    ["magic_item_mithral_armor", "burdenReliefTemplate"],
    ["magic_item_adamantine_armor", "criticalHitSuppressionTemplate"],
  ])("%s reaches Battle on the worn armor", (variantId, kind) => {
    const { armorClass, loadout } = fighterInBattle({ armor: variantId });
    expect(armorClass).toBe(18);
    expect(loadout?.armor).toMatchObject({
      ...chainMailBurdens,
      magic: { kind, templateUnitId: variantId, variantId },
    });
  });

  test("a Sentinel Shield gives Advantage on Initiative before and in Battle", () => {
    const { armorClass, loadout, initiativeRollModes } = fighterInBattle({
      shield: "magic_item_sentinel_shield",
    });
    expect(armorClass).toBe(18);
    expect(loadout?.shield?.magic).toEqual({
      kind: "initiativePerceptionAdvantageTemplate",
      templateUnitId: "magic_item_sentinel_shield",
      variantId: "magic_item_sentinel_shield",
    });
    expect(initiativeRollModes).toEqual({
      beforeBattle: "advantage",
      inBattle: "advantage",
    });
    expect(fighterInBattle({}).initiativeRollModes).toEqual({
      beforeBattle: "normal",
      inBattle: undefined,
    });
  });
});
