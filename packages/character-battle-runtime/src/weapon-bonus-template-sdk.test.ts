// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.weapon-bonus-template
import assert from "node:assert/strict";
import { combatantId, resolveBattleSubject } from "@dnd/battle-runtime";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  characterEquipmentMagicVariantId,
  type CharacterEquipmentItemId,
} from "@dnd/character-creation-runtime";
import {
  characterSheetEquipmentLoadoutIssueMessage,
  setCharacterSheetEquipmentLoadout,
} from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  levelFiveMartialBuild,
  monsterBattleInput,
  requireCombatant,
  requireHole,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";
import defenderInput from "../../surface/content/magic_item_defender.json";

const fighterId = combatantId("plus-one-fighter");
const goblinId = combatantId("plus-one-goblin");

const plainLongsword = characterEquipmentItemId({
  slot: "main",
  unitId: requireSuccess(characterEquipmentItemUnitId("weapon_longsword")),
});

function fighterOwning(itemId: CharacterEquipmentItemId) {
  const fighter = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_longsword"),
    abilityScores: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
  });
  return {
    ...fighter,
    equipment: {
      ...fighter.equipment,
      // A +N weapon replaces the build's plain Longsword, so the only
      // Longsword attack is the magic one.
      owned: [
        ...fighter.equipment.owned.filter(
          (item) =>
            !itemId.startsWith("main:") ||
            !("itemId" in item) ||
            item.itemId !== plainLongsword,
        ),
        { kind: "catalogItem" as const, itemId, quantity: PositiveInteger(1) },
      ],
    },
  };
}

function magicItemId<const Slot extends "main" | "armor" | "shield">(
  slot: Slot,
  baseUnitId: string,
  magicVariantId: string,
): CharacterEquipmentItemId<Slot> {
  return characterEquipmentItemId({
    slot,
    unitId: requireSuccess(characterEquipmentItemUnitId(baseUnitId)),
    magicVariantId: requireSuccess(
      characterEquipmentMagicVariantId(magicVariantId),
    ),
  });
}

describe("an owned Weapon, +1 from the published catalog", () => {
  test("adds 1 to the attack roll made with that Longsword", () => {
    expect(unitLibrary.requireUnit("magic_item_weapon_1_2_or_3")).toMatchObject(
      { kind: "weapon_template" },
    );
    const plusOne = magicItemId(
      "main",
      "weapon_longsword",
      "magic_item_weapon_plus_1",
    );
    expect(plusOne).toBe("main:weapon_longsword+magic_item_weapon_plus_1");
    const build = fighterOwning(plusOne);
    const loadout = requireSuccess(
      setCharacterSheetEquipmentLoadout({
        build,
        patch: { weapon: { itemId: plusOne, grip: "one_handed" } },
        unitLibrary,
      }),
    );
    const session = battleSessionFromSheets({
      battleIdText: "battle:plus-one-longsword",
      characters: [
        characterSheet({
          characterIdText: "character:plus-one-fighter",
          combatantId: fighterId,
          build: { ...build, equipment: { ...build.equipment, loadout } },
          initiative: 20,
        }),
      ],
      monsters: [
        monsterBattleInput(
          goblinId,
          10,
          srdStatBlock(statBlockId("stat_block_goblin_warrior")),
        ),
      ],
    });
    const fighter = requireCombatant(session.state, fighterId);
    assert(fighter.origin.kind === "character");
    expect(fighter.origin.attack?.weapon.magic).toEqual({
      kind: "bonusTemplate",
      templateUnitId: "magic_item_weapon_1_2_or_3",
      variantId: "magic_item_weapon_plus_1",
      bonus: 1,
    });

    const subject = attackSubject(session, fighterId, "Longsword +1");
    const target = attackTargetFill(
      requireHole(
        resolveBattleSubject({ state: session.state, subject, fills: [] }),
        "targetChoice",
      ),
      fighterId,
      goblinId,
      "Longsword +1",
    );
    const roll = requireHole(
      resolveBattleSubject({ state: session.state, subject, fills: [target] }),
      "attackRoll",
    );
    // Strength +3 and Proficiency Bonus +3, then the weapon's +1.
    expect(Number(roll.attackBonus)).toBe(7);
  });

  test("the sheet refuses a variant no magic template defines, and a weapon's on armor", () => {
    const unknown = magicItemId(
      "main",
      "weapon_longsword",
      "magic_item_weapon_plus_9",
    );
    const unknownResult = setCharacterSheetEquipmentLoadout({
      build: fighterOwning(unknown),
      patch: { weapon: { itemId: unknown, grip: "one_handed" } },
      unitLibrary,
    });
    assert(Result.isFailure(unknownResult));
    expect(
      unknownResult.failure.map(characterSheetEquipmentLoadoutIssueMessage),
    ).toEqual([
      "Equipment item main:weapon_longsword+magic_item_weapon_plus_9 names magic variant magic_item_weapon_plus_9, which no single magic template defines.",
    ]);

    const armor = magicItemId(
      "armor",
      "armor_chain_mail",
      "magic_item_weapon_plus_1",
    );
    const armorResult = setCharacterSheetEquipmentLoadout({
      build: fighterOwning(armor),
      patch: { armor },
      unitLibrary,
    });
    assert(Result.isFailure(armorResult));
    expect(
      armorResult.failure.map(characterSheetEquipmentLoadoutIssueMessage),
    ).toEqual([
      "Equipment item armor:armor_chain_mail+magic_item_weapon_plus_1 names magic variant magic_item_weapon_plus_1, but template magic_item_weapon_1_2_or_3 doesn't apply to that item.",
    ]);
  });

  test("battle init refuses a weapon whose variant Battle can't run", () => {
    // A sheet built outside the loadout operation can hold any variant.
    // Defender isn't published, so add it to this battle's Unit library.
    const defender = decodeUnitRecordSync(defenderInput);
    const withDefender: UnitCatalog = {
      ...unitLibrary,
      getUnit: (id) =>
        id === defender.id ? Option.some(defender) : unitLibrary.getUnit(id),
      listUnits: () => [...unitLibrary.listUnits(), defender],
    };
    const startWith = (
      baseUnitId: string,
      variantId: string,
      grip: "one_handed" | "two_handed",
    ) => {
      const itemId = magicItemId("main", baseUnitId, variantId);
      const build = fighterOwning(itemId);
      return () =>
        battleSessionFromSheets({
          battleIdText: `battle:${variantId}`,
          characters: [
            {
              ...characterSheet({
                characterIdText: "character:plus-one-fighter",
                combatantId: fighterId,
                build: {
                  ...build,
                  equipment: {
                    ...build.equipment,
                    loadout: {
                      ...build.equipment.loadout,
                      weapon: { itemId, grip },
                    },
                  },
                },
                initiative: 20,
              }),
              unitLibrary: withDefender,
            },
          ],
          monsters: [],
        });
    };
    expect(
      startWith("weapon_longsword", "magic_item_weapon_plus_9", "one_handed"),
    ).toThrow(
      "Magic variant magic_item_weapon_plus_9 on weapon_longsword names no single magic template in the Unit catalog.",
    );
    expect(
      startWith("weapon_longbow", "magic_item_defender", "two_handed"),
    ).toThrow(
      "Magic variant magic_item_defender of magic_item_defender doesn't apply to weapon_longbow.",
    );
    expect(
      startWith("weapon_longsword", "magic_item_defender", "one_handed"),
    ).toThrow(
      "Battle runs only a nonattuned +1, +2 or +3 bonus to a weapon's attack and damage rolls, not the mechanics of magic_item_defender variant magic_item_defender.",
    );
  });

  test.each([
    ["armor", "armor_chain_mail"],
    ["shield", "equipment_shield"],
  ] as const)(
    "battle init refuses a weapon's magic variant in the %s slot",
    (slot, baseUnitId) => {
      const itemId = magicItemId(slot, baseUnitId, "magic_item_weapon_plus_1");
      const build = fighterOwning(itemId);
      expect(() =>
        battleSessionFromSheets({
          battleIdText: `battle:magic-${slot}`,
          characters: [
            characterSheet({
              characterIdText: "character:plus-one-fighter",
              combatantId: fighterId,
              build: {
                ...build,
                equipment: {
                  ...build.equipment,
                  loadout: { ...build.equipment.loadout, [slot]: itemId },
                },
              },
              initiative: 20,
            }),
          ],
          monsters: [],
        }),
      ).toThrow(
        `Magic variant magic_item_weapon_plus_1 of magic_item_weapon_1_2_or_3 doesn't apply to ${baseUnitId}.`,
      );
    },
  );
});
