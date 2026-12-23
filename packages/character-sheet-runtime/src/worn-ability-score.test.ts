// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-score
// RAW: .references/srd-5.2.1/magic-items.md, "Amulet of Health", "Gauntlets of
// Ogre Power" and "Headband of Intellect"; rules-glossary.md "Hit Points" ("You
// can't have more Hit Points than your Hit Point maximum");
// playing-the-game.md "Hit Point Maximum of 0" ("A creature dies if its Hit
// Point maximum reaches 0").
import { deathSaveCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attunedWornItem,
  ownedWornItem,
} from "../../character-creation-runtime/src/worn-item.test-support.ts";
import {
  characterSheetAfterEquipmentChange,
  endCharacterSheetAttunement,
} from "./attunement.ts";
import type { CharacterSheet } from "./sheet-types.ts";
import {
  DieRollResult,
  Hp,
  characterSheetArmorClassState,
  characterSheetCurrentHp,
  characterSheetHitPointMaximum,
  characterSheetId,
  completeShortRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
  unitLibrary,
} from "./test-support.test-support.ts";

const amulet = ownedWornItem("amulet:one", "magic_item_amulet_of_health");
const gauntlets = ownedWornItem(
  "gauntlets:one",
  "magic_item_gauntlets_of_ogre_power",
);
const headband = ownedWornItem(
  "headband:one",
  "magic_item_headband_of_intellect",
);
const items = [amulet, gauntlets, headband] as const;
type Item = (typeof items)[number];

/** A level 5 Fighter's equipment: all three items, these worn and attuned. */
function equipmentWith(
  worn: readonly Item[],
  attuned: readonly Item[] = items,
) {
  const { equipment } = buildFor("fighter", 5);
  const [first, ...rest] = worn.map(({ instanceId }) => instanceId);
  const [firstAttuned, ...restAttuned] = attuned.map(({ instanceId }) =>
    attunedWornItem(instanceId),
  );
  return {
    ...equipment,
    owned: [...equipment.owned, ...items],
    loadout: {
      ...equipment.loadout,
      ...(first === undefined ? {} : { wornItems: [first, ...rest] as const }),
    },
    ...(firstAttuned === undefined
      ? {}
      : { attunements: [firstAttuned, ...restAttuned] as const }),
  };
}

// Constitution 15 gives this Fighter 44 Hit Points, and 19 gives 54.
function sheetWith(
  equipment: ReturnType<typeof equipmentWith>,
  state: Omit<
    Parameters<typeof rebuildCharacterSheetFixture>[0],
    "characterId" | "build" | "tempHp" | "unitLibrary"
  >,
) {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:worn-ability-score"),
      build: { ...buildFor("fighter", 5), equipment },
      tempHp: Hp(0),
      unitLibrary,
      ...state,
    }),
  );
}

const changedTo = (
  sheet: ReturnType<typeof sheetWith>,
  equipment: ReturnType<typeof equipmentWith>,
) =>
  requireSuccess(
    characterSheetAfterEquipmentChange({ sheet, unitLibrary, equipment }),
  );
const maximumOf = (sheet: CharacterSheet) =>
  Number(characterSheetHitPointMaximum(sheet));
const hitPointsOf = (sheet: CharacterSheet) => [
  Number(characterSheetCurrentHp(sheet)),
  maximumOf(sheet),
];

describe("the Amulet of Health on the Character Sheet", () => {
  test("raises the maximum and not the current Hit Points when put on", () => {
    const off = sheetWith(equipmentWith([]), { currentHp: Hp(44) });
    expect(hitPointsOf(off)).toEqual([44, 44]);
    expect(hitPointsOf(changedTo(off, equipmentWith([amulet])))).toEqual([
      44, 54,
    ]);
  });

  test("brings current Hit Points down to the maximum when taken off", () => {
    const on = equipmentWith([amulet]);
    const off = equipmentWith([]);
    const afterRemoval = (currentHp: number) =>
      hitPointsOf(changedTo(sheetWith(on, { currentHp: Hp(currentHp) }), off));
    expect(afterRemoval(54)).toEqual([44, 44]);
    expect(afterRemoval(30)).toEqual([30, 44]);
  });

  test("works while its wearer is attuned to it", () => {
    const unattuned = sheetWith(equipmentWith([amulet], []), {
      currentHp: Hp(44),
    });
    const attuned = requireSuccess(
      completeShortRest({
        sheet: unattuned,
        unitLibrary,
        attunementFocus: {
          kind: "attune",
          item: attunedWornItem(amulet.instanceId),
        },
      }),
    );
    expect(hitPointsOf(attuned)).toEqual([44, 54]);
    const ended = requireSuccess(
      endCharacterSheetAttunement({
        sheet: sheetWith(equipmentWith([amulet]), { currentHp: Hp(54) }),
        unitLibrary,
        item: attunedWornItem(amulet.instanceId),
      }),
    );
    expect(hitPointsOf(ended)).toEqual([44, 44]);
  });

  test("adds its Constitution modifier to each Hit Point Die spent", () => {
    const rested = (equipment: ReturnType<typeof equipmentWith>) => {
      const sheet = sheetWith(equipment, { currentHp: Hp(10) });
      return Number(
        characterSheetCurrentHp(
          requireSuccess(
            completeShortRest({
              sheet,
              unitLibrary,
              spendHitDice: [
                {
                  classUnitId: sheet.build.progression.startingClass,
                  roll: DieRollResult(3),
                },
              ],
            }),
          ),
        ),
      );
    };
    expect(rested(equipmentWith([]))).toBe(10 + 3 + 2);
    expect(rested(equipmentWith([amulet]))).toBe(10 + 3 + 4);
  });

  test("a drained maximum stays drained when the amulet comes off", () => {
    const drained = sheetWith(equipmentWith([amulet]), {
      currentHp: Hp(24),
      hitPointMaximumReduction: Hp(30),
    });
    expect(hitPointsOf(drained)).toEqual([24, 24]);
    expect(hitPointsOf(changedTo(drained, equipmentWith([])))).toEqual([
      14, 14,
    ]);
  });

  test("its wearer dies if the maximum reaches 0 without it, and is attuned to nothing", () => {
    for (const reduction of [44, 50]) {
      const drained = sheetWith(equipmentWith([amulet]), {
        currentHp: Hp(1),
        hitPointMaximumReduction: Hp(reduction),
      });
      const dead = changedTo(drained, equipmentWith([]));
      expect(dead.hitPoints).toMatchObject({
        tag: "zero",
        lifecycle: { tag: "dead" },
      });
      expect(dead.hitPointMaximumReduction).toBe(44);
      expect(dead.build.equipment).not.toHaveProperty("attunements");
    }
  });

  test("a wearer at 0 Hit Points stays there, and a dead one stays dead", () => {
    const at0 = (failures: 2 | 3) =>
      sheetWith(equipmentWith([amulet]), {
        currentHp: Hp(0),
        zeroHpLifecycle: {
          tag: failures === 3 ? "dead" : "unstable",
          deathSaves: {
            successes: deathSaveCount(0),
            failures: deathSaveCount(failures),
          },
        },
      });
    const dying = at0(2);
    expect(changedTo(dying, equipmentWith([])).hitPoints).toEqual(
      dying.hitPoints,
    );
    // Death ended the Attunement, so the amulet no longer sets anything.
    const dead = at0(3);
    expect(dead.build.equipment).not.toHaveProperty("attunements");
    expect(changedTo(dead, equipmentWith([], [])).hitPoints).toEqual(
      dead.hitPoints,
    );
  });
});

test("Armor Class formulas read the scores the worn items set", () => {
  const modifiers = (equipment: ReturnType<typeof equipmentWith>) =>
    requireSuccess(
      characterSheetArmorClassState({
        build: { ...buildFor("fighter", 5), equipment },
        unitLibrary,
      }),
    ).abilityModifiers;
  const own = modifiers(equipmentWith([]));
  expect(own).toMatchObject({ str: 3, dex: 2, con: 2, int: -1 });
  expect(modifiers(equipmentWith(items))).toEqual({
    ...own,
    str: 4,
    con: 4,
    int: 4,
  });
});
