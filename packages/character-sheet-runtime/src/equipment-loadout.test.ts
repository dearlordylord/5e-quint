import type { CharacterSheetInput } from "./sheet-types.ts";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";

import { ownedWornItem } from "../../character-creation-runtime/src/worn-item.test-support.ts";
import {
  characterBuildCatalogEquipmentItem,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  type CharacterEquipmentItemId,
  type CharacterEquipmentItemSlot,
} from "@dnd/character-creation-runtime";
import {
  characterSheetEquipmentLoadoutIssueMessage,
  setCharacterSheetEquipmentLoadout,
  type CharacterSheetEquipmentLoadoutIssue,
} from "./index.ts";
import {
  armorClassBuild,
  requireSuccess,
  unitLibrary,
} from "./test-support.test-support.ts";

type FixtureBuild = CharacterSheetInput<undefined>["build"];

function equipmentItemId<const Slot extends CharacterEquipmentItemSlot>(
  slot: Slot,
  unitId: string,
): CharacterEquipmentItemId<Slot> {
  return characterEquipmentItemId({
    slot,
    unitId: requireSuccess(
      characterEquipmentItemUnitId(authoredUnitId(unitId)),
    ),
  });
}

function catalogItem(itemId: CharacterEquipmentItemId) {
  return characterBuildCatalogEquipmentItem({ itemId });
}

function failureIssues(
  result: ReturnType<typeof setCharacterSheetEquipmentLoadout>,
): readonly CharacterSheetEquipmentLoadoutIssue[] {
  if (Result.isFailure(result)) return result.failure;
  throw new Error("Expected an equipment loadout rejection.");
}

describe("Character Sheet equipment loadout ownership", () => {
  test("rejects an empty patch before reading the build", () => {
    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({ startingClass: "class_fighter" }),
        patch: {},
        unitLibrary,
      }),
    );

    expect(issues).toEqual([{ tag: "emptyEquipmentLoadoutPatch" }]);
  });

  test("reports an unknown selected equipment Unit", () => {
    const unknown = equipmentItemId("armor", "synthetic_unknown_equipment");

    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({ startingClass: "class_fighter" }),
        patch: { armor: unknown },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        {
          tag: "equipmentItemUnknown",
          itemId: unknown,
          unitId: authoredUnitId("synthetic_unknown_equipment"),
        },
      ]),
    );
  });

  test("requires exact armor ownership rather than a same-unit weapon reference", () => {
    const armor = equipmentItemId("armor", "armor_chain_mail");
    const mainSlotAlias = equipmentItemId("main", "armor_chain_mail");
    const base = armorClassBuild({
      startingClass: "class_fighter",
      armor: "armor_chain_mail",
    });
    const build: FixtureBuild = {
      ...base,
      equipment: {
        ...base.equipment,
        owned: [catalogItem(mainSlotAlias)],
      },
    };

    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build,
        patch: { armor },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        {
          tag: "equipmentItemNotOwned",
          itemId: armor,
          nextAction: "useOwnedCatalogItemReference",
        },
      ]),
    );
  });

  test("requires exact shield ownership rather than a same-unit weapon reference", () => {
    const shield = equipmentItemId("shield", "equipment_shield");
    const mainSlotAlias = equipmentItemId("main", "equipment_shield");
    const base = armorClassBuild({
      startingClass: "class_fighter",
      shield: true,
    });
    const build: FixtureBuild = {
      ...base,
      equipment: {
        ...base.equipment,
        owned: [catalogItem(mainSlotAlias)],
      },
    };

    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build,
        patch: { shield },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        {
          tag: "equipmentItemNotOwned",
          itemId: shield,
          nextAction: "useOwnedCatalogItemReference",
        },
      ]),
    );
  });

  test("rejects a selected Unit kind that does not match its loadout slot", () => {
    const wrongArmor = equipmentItemId("armor", "weapon_dagger");
    const base = armorClassBuild({
      startingClass: "class_fighter",
      weapon: "weapon_dagger",
    });

    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: base,
        patch: { armor: wrongArmor },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        {
          tag: "equipmentItemWrongKind",
          itemId: wrongArmor,
          slot: "armor",
          expectedKind: "armor",
          actualKind: "weapon",
        },
      ]),
    );
  });

  test("allows moving an owned main-hand weapon reference into the off hand", () => {
    const off = equipmentItemId("off", "weapon_dagger");
    const build = armorClassBuild({
      startingClass: "class_fighter",
      weapon: "weapon_dagger",
    });

    const result = setCharacterSheetEquipmentLoadout({
      build,
      patch: {
        weapon: null,
        offHandWeapon: { itemId: off },
      },
      unitLibrary,
    });

    expect(result).toEqual(Result.succeed({ offHandWeapon: { itemId: off } }));
  });

  test("requires armor training for a selected armor category", () => {
    const armor = equipmentItemId("armor", "armor_chain_mail");
    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({
          startingClass: "class_wizard",
          armor: "armor_chain_mail",
        }),
        patch: { armor },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        { tag: "armorTrainingRequired", itemId: armor, category: "heavy" },
      ]),
    );
  });

  test("requires shield training for a selected shield", () => {
    const shield = equipmentItemId("shield", "equipment_shield");
    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({ startingClass: "class_wizard", shield: true }),
        patch: { shield },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        { tag: "shieldTrainingRequired", itemId: shield },
      ]),
    );
  });

  test("holds a Two-Handed weapon with one hand", () => {
    const weapon = equipmentItemId("main", "weapon_greataxe");
    expect(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({
          startingClass: "class_fighter",
          weapon: "weapon_greataxe",
        }),
        patch: { weapon: { itemId: weapon, grip: "one_handed" } },
        unitLibrary,
      }),
    ).toEqual(
      Result.succeed({ weapon: { itemId: weapon, grip: "one_handed" } }),
    );
  });

  test("holds a Two-Handed weapon with the two-handed grip", () => {
    const weapon = equipmentItemId("main", "weapon_greataxe");
    const loadout = setCharacterSheetEquipmentLoadout({
      build: armorClassBuild({
        startingClass: "class_fighter",
        weapon: "weapon_greataxe",
      }),
      patch: { weapon: { itemId: weapon, grip: "two_handed" } },
      unitLibrary,
    });

    expect(loadout).toEqual(
      Result.succeed({ weapon: { itemId: weapon, grip: "two_handed" } }),
    );
  });

  test("holds a Versatile weapon with either grip", () => {
    const weapon = equipmentItemId("main", "weapon_longsword");
    const build = armorClassBuild({
      startingClass: "class_fighter",
      weapon: "weapon_longsword",
    });

    for (const grip of ["one_handed", "two_handed"] as const) {
      expect(
        setCharacterSheetEquipmentLoadout({
          build,
          patch: { weapon: { itemId: weapon, grip } },
          unitLibrary,
        }),
      ).toEqual(Result.succeed({ weapon: { itemId: weapon, grip } }));
    }
  });

  test("rejects a two-handed grip beside a shield or an off-hand weapon", () => {
    const weapon = equipmentItemId("main", "weapon_longsword");
    const shield = equipmentItemId("shield", "equipment_shield");
    const off = equipmentItemId("off", "weapon_dagger");
    const build = armorClassBuild({
      startingClass: "class_fighter",
      weapon: "weapon_longsword",
      shield: true,
      offHandWeapon: "weapon_dagger",
    });

    for (const patch of [
      { shield, offHandWeapon: null },
      { shield: null, offHandWeapon: { itemId: off } },
    ]) {
      expect(
        failureIssues(
          setCharacterSheetEquipmentLoadout({
            build,
            patch: { ...patch, weapon: { itemId: weapon, grip: "two_handed" } },
            unitLibrary,
          }),
        ),
      ).toEqual([{ tag: "twoHandedGripHandConflict", itemId: weapon }]);
    }
  });

  test("rejects a Two-Handed weapon in the off hand", () => {
    const off = equipmentItemId("off", "weapon_greataxe");
    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({
          startingClass: "class_fighter",
          offHandWeapon: "weapon_greataxe",
        }),
        patch: { offHandWeapon: { itemId: off } },
        unitLibrary,
      }),
    );

    expect(issues).toEqual([{ tag: "twoHandedWeaponInOffHand", itemId: off }]);
  });

  test("rejects a shield and off-hand weapon occupying the same loadout", () => {
    const shield = equipmentItemId("shield", "equipment_shield");
    const off = equipmentItemId("off", "weapon_dagger");
    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({
          startingClass: "class_fighter",
          shield: true,
          offHandWeapon: "weapon_dagger",
        }),
        patch: { shield, offHandWeapon: { itemId: off } },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([{ tag: "shieldAndOffHandWeaponConflict" }]),
    );
  });

  test("reports insufficient quantity when both hands select one owned weapon", () => {
    const main = equipmentItemId("main", "weapon_dagger");
    const off = equipmentItemId("off", "weapon_dagger");
    const base = armorClassBuild({
      startingClass: "class_fighter",
      weapon: "weapon_dagger",
      offHandWeapon: "weapon_dagger",
    });
    const build: FixtureBuild = {
      ...base,
      equipment: {
        ...base.equipment,
        owned: [catalogItem(main)],
      },
    };

    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build,
        patch: { weapon: { itemId: main, grip: "one_handed" } },
        unitLibrary,
      }),
    );

    expect(issues).toEqual(
      expect.arrayContaining([
        {
          tag: "equipmentQuantityInsufficient",
          itemId: off,
          required: 2,
          available: 1,
        },
      ]),
    );
  });

  test("retains a typed armor-training issue when the class catalog is unavailable", () => {
    const unavailableClassCatalog = {
      ...unitLibrary,
      getUnit: (id: string) =>
        id === "class_fighter" ? Option.none() : unitLibrary.getUnit(id),
    };

    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({ startingClass: "class_fighter" }),
        patch: { armor: null },
        unitLibrary: unavailableClassCatalog,
      }),
    );

    expect(issues[0]).toMatchObject({ tag: "armorTrainingUnavailable" });
  });

  test("renders every equipment loadout issue variant", () => {
    const armor = equipmentItemId("armor", "armor_chain_mail");
    const shield = equipmentItemId("shield", "equipment_shield");
    const weapon = equipmentItemId("main", "weapon_greataxe");
    const unknown = equipmentItemId("armor", "synthetic_unknown_equipment");
    const issues: CharacterSheetEquipmentLoadoutIssue[] = [
      { tag: "emptyEquipmentLoadoutPatch" },
      {
        tag: "equipmentItemUnknown",
        itemId: unknown,
        unitId: authoredUnitId("synthetic_unknown_equipment"),
      },
      {
        tag: "equipmentItemNotOwned",
        itemId: armor,
        nextAction: "useOwnedCatalogItemReference",
      },
      {
        tag: "equipmentItemWrongKind",
        itemId: armor,
        slot: "armor",
        expectedKind: "armor",
        actualKind: "weapon",
      },
      { tag: "armorTrainingRequired", itemId: armor, category: "heavy" },
      { tag: "shieldTrainingRequired", itemId: shield },
      { tag: "twoHandedWeaponInOffHand", itemId: weapon },
      { tag: "twoHandedGripHandConflict", itemId: weapon },
      { tag: "shieldAndOffHandWeaponConflict" },
      {
        tag: "equipmentQuantityInsufficient",
        itemId: armor,
        required: 2,
        available: 1,
      },
      { tag: "armorTrainingUnavailable", message: "synthetic issue" },
    ];

    expect(issues.map(characterSheetEquipmentLoadoutIssueMessage)).toEqual([
      "Equipment loadout operation must change at least one slot.",
      "Equipment item armor:synthetic_unknown_equipment references unknown Unit synthetic_unknown_equipment.",
      "Equipment item armor:armor_chain_mail has no canonical owned item reference; use an item reference returned in build.equipment.owned.",
      "Equipment item armor:armor_chain_mail is a weapon Unit and cannot fill the armor slot.",
      "Wearing armor armor:armor_chain_mail requires heavy armor training.",
      "Wielding shield shield:equipment_shield requires shield training.",
      "Weapon main:weapon_greataxe cannot be held in the off-hand slot.",
      "Weapon main:weapon_greataxe is held two-handed, which leaves no hand for a shield or an off-hand weapon.",
      "A shield and an off-hand weapon cannot occupy the same loadout.",
      "Equipment item armor:armor_chain_mail has quantity 1, but this loadout requires 2.",
      "synthetic issue",
    ]);
  });

  test("a patch replaces the whole list of worn items, and null empties it", () => {
    const cloak = ownedWornItem("cloak:one", "magic_item_cloak_of_protection");
    const ring = ownedWornItem("ring:one", "magic_item_ring_of_protection");
    const base = armorClassBuild({
      startingClass: "class_fighter",
      armor: "armor_chain_mail",
    });
    const wearing = (
      build: FixtureBuild,
      wornItems:
        | FixtureBuild["equipment"]["loadout"]["wornItems"]
        | null = null,
    ): FixtureBuild => {
      const loadout = requireSuccess(
        setCharacterSheetEquipmentLoadout({
          build,
          patch: { wornItems },
          unitLibrary,
        }),
      );
      return { ...build, equipment: { ...build.equipment, loadout } };
    };
    const owner: FixtureBuild = {
      ...base,
      equipment: {
        ...base.equipment,
        owned: [...base.equipment.owned, cloak, ring],
      },
    };
    const both = wearing(owner, [cloak.instanceId, ring.instanceId]);
    expect(both.equipment.loadout).toEqual({
      ...base.equipment.loadout,
      wornItems: [cloak.instanceId, ring.instanceId],
    });
    const ringOnly = wearing(both, [ring.instanceId]);
    expect(ringOnly.equipment.loadout.wornItems).toEqual([ring.instanceId]);
    expect(wearing(ringOnly, null).equipment.loadout).toEqual(
      base.equipment.loadout,
    );
  });

  test("an item must be owned to be worn", () => {
    const { instanceId } = ownedWornItem(
      "cloak:absent",
      "magic_item_cloak_of_protection",
    );
    const issues = failureIssues(
      setCharacterSheetEquipmentLoadout({
        build: armorClassBuild({ startingClass: "class_fighter" }),
        patch: { wornItems: [instanceId] },
        unitLibrary,
      }),
    );
    expect(issues).toEqual([{ tag: "wornItemNotOwned", instanceId }]);
    expect(issues.map(characterSheetEquipmentLoadoutIssueMessage)).toEqual([
      "Worn item instance cloak:absent is not owned.",
    ]);
  });
});
