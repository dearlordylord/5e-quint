import { unitId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { Result } from "effect";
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
