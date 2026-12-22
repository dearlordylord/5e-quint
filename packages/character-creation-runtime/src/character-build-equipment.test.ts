import { unitId } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";

import defenderInput from "../../surface/content/magic_item_defender.json";
import { PositiveInteger } from "@dnd/shared/types";
import { Option, Result } from "effect";
import { expect, test } from "vitest";
import {
  characterBuildEquipmentLoadoutIssueMessage,
  validateCharacterBuildEquipmentLoadout,
} from "./character-build-equipment.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import { classUnitId } from "./character-progression-types.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";
import {
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  characterEquipmentMagicVariantId,
  type CharacterEquipmentItemSlot,
} from "./types.ts";

function item<const Slot extends CharacterEquipmentItemSlot>(
  slot: Slot,
  id: string,
) {
  return characterEquipmentItemId({
    slot,
    unitId: Result.getOrThrow(characterEquipmentItemUnitId(unitId(id))),
  });
}

const chainMail = item("armor", "armor_chain_mail");
const shield = item("shield", "equipment_shield");
const mainDagger = item("main", "weapon_dagger");
const offDagger = item("off", "weapon_dagger");
const mainGreataxe = item("main", "weapon_greataxe");
const offGreataxe = item("off", "weapon_greataxe");

function magicItem<const Slot extends CharacterEquipmentItemSlot>(
  slot: Slot,
  id: string,
  variantId: string,
) {
  return characterEquipmentItemId({
    slot,
    unitId: Result.getOrThrow(characterEquipmentItemUnitId(unitId(id))),
    magicVariantId: Result.getOrThrow(
      characterEquipmentMagicVariantId(variantId),
    ),
  });
}

function catalogItem(itemId: ReturnType<typeof item>, quantity = 1) {
  return {
    kind: "catalogItem",
    itemId,
    quantity: PositiveInteger(quantity),
  } as const;
}

function validate(
  loadout: RetainedCharacterEquipment["loadout"],
  owned: RetainedCharacterEquipment["owned"],
  build = buildFor("fighter", 1),
) {
  return validateCharacterBuildEquipmentLoadout({
    build,
    equipment: { loadout, owned },
    unitLibrary,
  });
}

function issues(result: ReturnType<typeof validate>) {
  if (Result.isSuccess(result)) throw new Error("Expected loadout rejection.");
  return result.failure;
}

test("accepts trained armor and shield with a weapon held in one hand", () => {
  expect(
    validate(
      {
        armor: chainMail,
        shield,
        weapon: { itemId: mainGreataxe, grip: "one_handed" },
      },
      [catalogItem(chainMail), catalogItem(shield), catalogItem(mainGreataxe)],
    ),
  ).toEqual(Result.succeed(undefined));
});

test("accepts a two-handed grip when no other item occupies the other hand", () => {
  expect(
    validate({ weapon: { itemId: mainGreataxe, grip: "two_handed" } }, [
      catalogItem(mainGreataxe),
    ]),
  ).toEqual(Result.succeed(undefined));
});

test("counts owned weapon copies across both hands", () => {
  const loadout = {
    weapon: { itemId: mainDagger, grip: "one_handed" },
    offHandWeapon: { itemId: offDagger },
  } satisfies RetainedCharacterEquipment["loadout"];

  expect(
    validate(loadout, [catalogItem(mainDagger), catalogItem(offDagger)]),
  ).toEqual(Result.succeed(undefined));
  const [issue] = issues(validate(loadout, [catalogItem(mainDagger)]));
  expect(issue).toMatchObject({
    tag: "equipmentQuantityInsufficient",
    required: 2,
    available: 1,
  });
  expect(characterBuildEquipmentLoadoutIssueMessage(issue)).toContain(
    "has quantity 1, but this loadout requires 2",
  );
});

test("reports independent hand conflicts in one loadout", () => {
  const failures = issues(
    validate(
      {
        shield,
        weapon: { itemId: mainDagger, grip: "two_handed" },
        offHandWeapon: { itemId: offGreataxe },
      },
      [catalogItem(shield), catalogItem(mainDagger), catalogItem(offGreataxe)],
    ),
  );

  expect(failures).toEqual([
    { tag: "shieldAndOffHandWeaponConflict" },
    { tag: "twoHandedGripHandConflict", itemId: mainDagger },
    { tag: "twoHandedWeaponInOffHand", itemId: offGreataxe },
  ]);
  expect(failures.map(characterBuildEquipmentLoadoutIssueMessage)).toEqual([
    "A shield and an off-hand weapon cannot occupy the same loadout.",
    `Weapon ${mainDagger} is held two-handed, which leaves no hand for a shield or an off-hand weapon.`,
    `Weapon ${offGreataxe} cannot be held in the off-hand slot.`,
  ]);
});

test("distinguishes unknown, wrong-kind, and unowned equipment references", () => {
  const unknownWeapon = item("off", "synthetic_unknown_weapon");
  const wrongKind = item("main", "armor_chain_mail");
  const failures = issues(
    validate(
      {
        armor: chainMail,
        weapon: { itemId: wrongKind, grip: "one_handed" },
        offHandWeapon: { itemId: unknownWeapon },
      },
      [
        catalogItem(wrongKind),
        {
          kind: "authoredStartingItem",
          itemName: "Chain Mail",
          quantity: PositiveInteger(1),
        },
      ],
    ),
  );
  expect(failures.map(characterBuildEquipmentLoadoutIssueMessage)).toEqual([
    `Equipment item ${wrongKind} is a armor Unit and cannot fill the main slot.`,
    `Equipment item ${unknownWeapon} references unknown Unit synthetic_unknown_weapon.`,
    `Equipment item ${chainMail} has no canonical owned item reference; use an item reference returned in build.equipment.owned.`,
  ]);
});

test("uses class training to admit equipped armor and shields", () => {
  const failures = issues(
    validate(
      { armor: chainMail, shield },
      [catalogItem(chainMail), catalogItem(shield)],
      buildFor("wizard", 1),
    ),
  );
  expect(failures.map(characterBuildEquipmentLoadoutIssueMessage)).toEqual([
    `Wearing armor ${chainMail} requires heavy armor training.`,
    `Wielding shield ${shield} requires shield training.`,
  ]);
});

test("reports unavailable armor training for an unknown starting class", () => {
  const build = buildFor("fighter", 1);
  const startingClass = classUnitId(unitId("synthetic_unknown_class"));
  const [issue] = issues(
    validate({}, [], {
      ...build,
      progression: { ...build.progression, startingClass },
    }),
  );
  expect(issue.tag).toBe("armorTrainingUnavailable");
  expect(characterBuildEquipmentLoadoutIssueMessage(issue)).toContain(
    startingClass,
  );
});

test("counts a +1 Dagger apart from a plain Dagger", () => {
  const plusOneDagger = magicItem(
    "main",
    "weapon_dagger",
    "magic_item_weapon_plus_1",
  );
  const offPlusOneDagger = magicItem(
    "off",
    "weapon_dagger",
    "magic_item_weapon_plus_1",
  );
  expect(
    validate(
      {
        weapon: { itemId: plusOneDagger, grip: "one_handed" },
        offHandWeapon: { itemId: offDagger },
      },
      [catalogItem(plusOneDagger), catalogItem(mainDagger)],
    ),
  ).toEqual(Result.succeed(undefined));
  // Both hands draw on one weapon stock, and each reports its shortfall.
  const shortfall = {
    tag: "equipmentQuantityInsufficient",
    itemId: offPlusOneDagger,
    required: 2,
    available: 1,
  };
  expect(
    issues(
      validate(
        {
          weapon: { itemId: plusOneDagger, grip: "one_handed" },
          offHandWeapon: { itemId: offPlusOneDagger },
        },
        [catalogItem(plusOneDagger), catalogItem(mainDagger, 2)],
      ),
    ),
  ).toEqual([shortfall, shortfall]);
});

test("refuses a magic variant whose template doesn't apply to the weapon", () => {
  // Defender is a melee-weapon template; it isn't published, so add it.
  const defender = decodeUnitRecordSync(defenderInput);
  const withDefender = {
    ...unitLibrary,
    getUnit: (id: string) =>
      id === defender.id ? Option.some(defender) : unitLibrary.getUnit(id),
    listUnits: () => [...unitLibrary.listUnits(), defender],
  };
  const longbow = magicItem("main", "weapon_longbow", "magic_item_defender");
  const result = validateCharacterBuildEquipmentLoadout({
    build: buildFor("fighter", 1),
    equipment: {
      loadout: { weapon: { itemId: longbow, grip: "two_handed" } },
      owned: [catalogItem(longbow)],
    },
    unitLibrary: withDefender,
  });
  expect(
    issues(result).map(characterBuildEquipmentLoadoutIssueMessage),
  ).toEqual([
    `Equipment item ${longbow} names magic variant magic_item_defender, but template magic_item_defender doesn't apply to that item.`,
  ]);
});

test("refuses a variant no magic template defines, and one for another kind of item", () => {
  const plusNine = magicItem(
    "main",
    "weapon_dagger",
    "magic_item_weapon_plus_9",
  );
  const weaponMagicOnArmor = magicItem(
    "armor",
    "armor_chain_mail",
    "magic_item_weapon_plus_1",
  );
  const mithralHide = magicItem(
    "armor",
    "armor_hide_armor",
    "magic_item_mithral_armor",
  );
  expect(
    issues(
      validate({}, [
        catalogItem(plusNine),
        catalogItem(weaponMagicOnArmor),
        catalogItem(mithralHide),
      ]),
    ).map(characterBuildEquipmentLoadoutIssueMessage),
  ).toEqual([
    `Equipment item ${plusNine} names magic variant magic_item_weapon_plus_9, which no single magic template defines.`,
    `Equipment item ${weaponMagicOnArmor} names magic variant magic_item_weapon_plus_1, but template magic_item_weapon_1_2_or_3 doesn't apply to that item.`,
    `Equipment item ${mithralHide} names magic variant magic_item_mithral_armor, but template magic_item_mithral_armor doesn't apply to that item.`,
  ]);
});

test("accepts magic armor and a magic Shield, each owned apart from the plain item", () => {
  const mithral = magicItem(
    "armor",
    "armor_chain_mail",
    "magic_item_mithral_armor",
  );
  const plusTwoShield = magicItem(
    "shield",
    "equipment_shield",
    "magic_item_shield_plus_2",
  );
  const loadout = { armor: mithral, shield: plusTwoShield };
  expect(
    validate(loadout, [catalogItem(mithral), catalogItem(plusTwoShield)]),
  ).toEqual(Result.succeed(undefined));
  expect(
    issues(
      validate(loadout, [catalogItem(chainMail), catalogItem(plusTwoShield)]),
    ),
  ).toEqual([
    {
      tag: "equipmentItemNotOwned",
      itemId: mithral,
      nextAction: "useOwnedCatalogItemReference",
    },
  ]);
});

test("refuses a magic variant on an item that is no weapon, armor or Shield", () => {
  const potion = magicItem(
    "main",
    "potion_of_healing",
    "magic_item_weapon_plus_1",
  );
  expect(
    issues(validate({}, [catalogItem(potion)])).map(
      characterBuildEquipmentLoadoutIssueMessage,
    ),
  ).toEqual([
    `Equipment item ${potion} names magic variant magic_item_weapon_plus_1, but only a weapon, a suit of armor or a Shield takes a magic variant.`,
  ]);
});

test("leaves the variant of an item with an unknown base Unit to the loadout checks", () => {
  const unknown = magicItem(
    "main",
    "weapon_synthetic_unknown",
    "magic_item_weapon_plus_1",
  );
  expect(validate({}, [catalogItem(unknown)])).toEqual(
    Result.succeed(undefined),
  );
  expect(
    issues(
      validate({ weapon: { itemId: unknown, grip: "one_handed" } }, [
        catalogItem(unknown),
      ]),
    ).map(({ tag }) => tag),
  ).toEqual(["equipmentItemUnknown"]);
});
