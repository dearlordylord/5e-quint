// KERNEL-COVERAGE: parity-witness SHEET.ITEM.ATTUNEMENT
import { OwnedItemInstanceIdSchema, deathSaveCount } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  attunedWeapon,
  equipmentItemIdForTest,
  ownedWeapon,
  plusOneWeaponTemplate,
  unitCatalogWith,
} from "../../character-creation-runtime/src/magic-item.test-support.ts";
import { ownedChargedItemFixture } from "../../character-creation-runtime/src/owned-charged-item.test-support.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  decodeStoredCharacterBuild,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime";
import {
  characterSheetAfterAttunementFocus,
  endCharacterSheetAttunement,
  type CharacterSheetAttunementFocus,
} from "./attunement.ts";
import type { CharacterSheet } from "./sheet-types.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import {
  DieRollResult,
  Hp,
  Result,
  characterSheetCurrentHp,
  characterSheetId,
  completeShortRest,
  createFreshCharacterSheet,
  interruptShortRest,
  parseCharacterSheet,
  parseFreshCharacterSheet,
  rebuildCharacterSheetFixture,
  requireSuccess,
  unitLibrary,
} from "./test-support.test-support.ts";

const requiresAttunement = { requiresAttunement: true } as const;
const {
  unitCatalog: chargedCatalog,
  first,
  second,
} = ownedChargedItemFixture(unitLibrary, { attunement: requiresAttunement });
const bladeVariants = ["one", "two", "three"].map(
  (name) => `synthetic_attuned_blade_${name}`,
);
const catalog = unitCatalogWith(chargedCatalog, [
  ...bladeVariants.map((id) => plusOneWeaponTemplate(id, requiresAttunement)),
  plusOneWeaponTemplate("synthetic_wizard_blade", {
    ...requiresAttunement,
    attunementRestriction: { kind: "class_list", classes: ["wizard"] },
  }),
]);

const copyId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema);
const coil = {
  kind: "itemInstance",
  instanceId: copyId(first.instanceId),
} as const;
const otherCoil = {
  kind: "itemInstance",
  instanceId: copyId(second.instanceId),
} as const;
const [bladeOne, bladeTwo, bladeThree, wizardBlade] = [
  ...bladeVariants,
  "synthetic_wizard_blade",
].map((variantId) =>
  attunedWeapon(equipmentItemIdForTest("main", "weapon_longsword", variantId)),
);
if (
  bladeOne === undefined ||
  bladeTwo === undefined ||
  bladeThree === undefined ||
  wizardBlade === undefined
)
  throw new Error("Expected four blades.");

/** A Fighter who owns both coils and every blade, attuned to nothing. */
function unattunedBuild() {
  const build = buildFor("fighter", 1);
  const stored = requireSuccess(retainCharacterBuild({ build, unitLibrary }));
  const { equipment } = requireSuccess(
    decodeStoredCharacterBuild({
      ...stored,
      equipment: {
        ...stored.equipment,
        owned: [
          ...stored.equipment.owned,
          first,
          second,
          ...[bladeOne, bladeTwo, bladeThree, wizardBlade].map((blade) =>
            ownedWeapon(requireDefined(blade).itemId),
          ),
        ],
      },
    }),
  );
  return { ...build, equipment: { ...build.equipment, ...equipment } };
}

function requireDefined<A>(value: A | undefined): A {
  if (value === undefined) throw new Error("Expected a value.");
  return value;
}

function unattunedSheet() {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:attunement"),
      build: unattunedBuild(),
      currentHp: Hp(4),
      tempHp: Hp(0),
      unitLibrary: catalog,
    }),
  );
}

function restFocusedOn(
  sheet: ReturnType<typeof unattunedSheet>,
  attunementFocus: CharacterSheetAttunementFocus,
) {
  return completeShortRest({
    sheet,
    unitLibrary: catalog,
    attunementFocus,
  });
}

function attunedSheet(
  ...items: readonly CharacterSheetAttunementFocus["item"][]
) {
  return items.reduce(
    (sheet, item) =>
      requireSuccess(restFocusedOn(sheet, { kind: "attune", item })),
    unattunedSheet(),
  );
}

const attunements = (sheet: CharacterSheet) =>
  sheet.build.equipment.attunements;

function refusal(result: Result.Result<unknown, { readonly message: string }>) {
  if (Result.isSuccess(result)) throw new Error("Expected a refusal.");
  return result.failure.message;
}

describe("a Short Rest focused on an item", () => {
  test("attunes the character to it, one item a rest, and still heals", () => {
    const sheet = unattunedSheet();
    expect(attunements(sheet)).toBeUndefined();
    const rested = requireSuccess(
      completeShortRest({
        sheet,
        unitLibrary: catalog,
        spendHitDice: [
          {
            classUnitId: sheet.build.progression.startingClass,
            roll: DieRollResult(3),
          },
        ],
        attunementFocus: { kind: "attune", item: coil },
      }),
    );
    expect(attunements(rested)).toEqual([coil]);
    expect(characterSheetCurrentHp(rested)).toBeGreaterThan(4);
    expect(
      attunements(
        requireSuccess(
          restFocusedOn(rested, { kind: "attune", item: bladeOne }),
        ),
      ),
    ).toEqual([coil, bladeOne]);
  });

  test("gives nothing when the rest is interrupted or has no focus", () => {
    const sheet = attunedSheet(coil);
    expect(
      interruptShortRest({ sheet, interruption: "takeDamage" }).sheet,
    ).toBe(sheet);
    expect(
      attunements(
        requireSuccess(completeShortRest({ sheet, unitLibrary: catalog })),
      ),
    ).toEqual([coil]);
    expect(
      requireSuccess(
        characterSheetAfterAttunementFocus({
          sheet,
          unitLibrary: catalog,
          focus: undefined,
        }),
      ),
    ).toBe(sheet);
  });

  test("refuses a fourth item, a second copy and an unmet prerequisite", () => {
    const full = attunedSheet(coil, bladeOne, bladeTwo);
    expect(
      refusal(restFocusedOn(full, { kind: "attune", item: bladeThree })),
    ).toBe("A character can be attuned to 3 magic items at most, not 4.");
    const one = attunedSheet(coil);
    expect(
      refusal(restFocusedOn(one, { kind: "attune", item: otherCoil })),
    ).toBe(
      "Item copy:two is another copy of an item the character is attuned to.",
    );
    expect(
      refusal(restFocusedOn(one, { kind: "attune", item: wizardBlade })),
    ).toBe(
      "Attunement to main:weapon_longsword+synthetic_wizard_blade requires one of these classes: wizard.",
    );
  });

  test("ends an Attunement, which makes room for another", () => {
    const full = attunedSheet(coil, bladeOne, bladeTwo);
    const ended = requireSuccess(
      restFocusedOn(full, { kind: "endAttunement", item: bladeOne }),
    );
    expect(attunements(ended)).toEqual([coil, bladeTwo]);
    expect(
      attunements(
        requireSuccess(
          restFocusedOn(ended, { kind: "attune", item: bladeThree }),
        ),
      ),
    ).toEqual([coil, bladeTwo, bladeThree]);
    expect(
      refusal(restFocusedOn(ended, { kind: "endAttunement", item: bladeOne })),
    ).toBe("Ending Attunement requires an item the character is attuned to.");
  });
});

describe("Attunement on the Character Sheet", () => {
  test("ends when the table says the item was lost to the character", () => {
    const ended = requireSuccess(
      endCharacterSheetAttunement({
        sheet: attunedSheet(coil),
        unitLibrary: catalog,
        item: coil,
      }),
    );
    expect(ended.build.equipment).not.toHaveProperty("attunements");
    expect(
      refusal(
        endCharacterSheetAttunement({
          sheet: ended,
          unitLibrary: catalog,
          item: coil,
        }),
      ),
    ).toBe("Ending Attunement requires an item the character is attuned to.");
  });

  test("ends for every item when the character is dead", () => {
    const { build, characterId } = attunedSheet(coil, bladeOne);
    const withLifecycle = (failures: 2 | 3) =>
      requireSuccess(
        rebuildCharacterSheetFixture({
          characterId,
          build,
          currentHp: Hp(0),
          tempHp: Hp(0),
          unitLibrary: catalog,
          zeroHpLifecycle: {
            tag: failures === 3 ? "dead" : "unstable",
            deathSaves: {
              successes: deathSaveCount(0),
              failures: deathSaveCount(failures),
            },
          },
        }),
      );
    expect(attunements(withLifecycle(2))).toEqual([coil, bladeOne]);
    expect(withLifecycle(3).build.equipment).not.toHaveProperty("attunements");
  });

  test("is kept by a save, and by a fresh sheet's claims", () => {
    const sheet = attunedSheet(coil, bladeOne);
    const save: unknown = JSON.parse(
      JSON.stringify(
        requireSuccess(retainCharacterSheet({ sheet, unitLibrary: catalog })),
      ),
    );
    expect(
      requireSuccess(parseCharacterSheet(save, catalog)).build.equipment,
    ).toEqual(sheet.build.equipment);

    const fresh = requireSuccess(
      createFreshCharacterSheet({
        characterId: characterSheetId("character:fresh-attunement"),
        build: sheet.build,
        hitPointMaximumReduction: Hp(0),
        tempHp: Hp(0),
        conditions: [],
        unitLibrary: catalog,
      }),
    );
    expect(
      requireSuccess(parseFreshCharacterSheet(fresh, catalog)).build.equipment
        .attunements,
    ).toEqual([coil, bladeOne]);
  });
});
