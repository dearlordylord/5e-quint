// KERNEL-COVERAGE: parity-witness SHEET.ITEM.ATTUNEMENT BATTLE.ITEM.HELD_ITEM_RESISTANCE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-damage-resistance
import { unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { resolveMagicTemplateVariant } from "@dnd/surface/surface/unit-catalog-core";
import { Option, Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  attunedWeapon,
  equipmentItemIdForTest,
  ownedWeapon,
  plusOneWeaponTemplate,
  unitCatalogWith,
} from "./magic-item.test-support.ts";
import {
  characterBuildAttunementIssueMessage,
  characterBuildAttunementIssues,
  characterBuildCastsSpells,
  equipmentIsAttunedToItem,
  equipmentWithAttunements,
  equipmentWithoutAttunement,
  loadoutItemIsAttuned,
  spareWeaponIsAttuned,
  unattunedTemplateMagic,
  type CharacterItemAttunement,
} from "./character-build-attunement.ts";
import { progressionClassUnitIds } from "./character-progression-types.ts";
import {
  characterBuildHeldItemResistances,
  ownedItemChargePoolInHand,
} from "./character-build-equipment.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  decodeStoredCharacterBuild,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "./index.ts";
import { ownedChargedItemFixture } from "./owned-charged-item.test-support.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";

const requiresAttunement = { requiresAttunement: true } as const;
const {
  unitCatalog: chargedCatalog,
  first,
  second,
} = ownedChargedItemFixture(unitLibrary, { attunement: requiresAttunement });
const catalog = unitCatalogWith(chargedCatalog, [
  plusOneWeaponTemplate("synthetic_attuned_blade", requiresAttunement),
  plusOneWeaponTemplate("synthetic_other_blade", requiresAttunement),
  plusOneWeaponTemplate("synthetic_third_blade", requiresAttunement),
  plusOneWeaponTemplate("synthetic_wizard_blade", {
    ...requiresAttunement,
    attunementRestriction: { kind: "class_list", classes: ["wizard"] },
  }),
  plusOneWeaponTemplate("synthetic_caster_blade", {
    ...requiresAttunement,
    attunementRestriction: { kind: "spellcaster" },
  }),
]);

const copyId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema);
const instance = (
  instanceId: string,
): Extract<CharacterItemAttunement, { kind: "itemInstance" }> => ({
  kind: "itemInstance",
  instanceId: copyId(instanceId),
});
const blade = (variantId: string, baseUnitId = "weapon_longsword") =>
  equipmentItemIdForTest("main", baseUnitId, variantId);

const forestGnome = {
  speciesLineage: {
    kind: "speciesLineage",
    lineageId: "forest_gnome",
    spellcastingAbility: "int",
  },
} as const;

/** The fighter's or wizard's build with these items owned and attuned. */
function attunedStored(
  name: "fighter" | "wizard",
  owned: readonly unknown[],
  attunements: readonly CharacterItemAttunement[],
) {
  const stored = Result.getOrThrow(
    retainCharacterBuild({ build: buildFor(name, 1), unitLibrary }),
  );
  return {
    ...stored,
    equipment: {
      ...stored.equipment,
      owned: [...stored.equipment.owned, ...owned],
      attunements,
    },
  };
}

function restored(...input: Parameters<typeof attunedStored>) {
  return restoreCharacterBuild({
    retained: Result.getOrThrow(
      decodeStoredCharacterBuild(attunedStored(...input)),
    ),
    unitLibrary: catalog,
  });
}

function causesOf(...input: Parameters<typeof attunedStored>) {
  const result = restored(...input);
  if (
    Result.isSuccess(result) ||
    result.failure.tag !== "invalidRetainedEquipment"
  )
    throw new Error("Expected refused equipment.");
  return result.failure.causes;
}

describe("which items a character can be attuned to", () => {
  test("three different items that require Attunement, kept through a save", () => {
    const owned = [
      first,
      ownedWeapon(blade("synthetic_attuned_blade")),
      ownedWeapon(blade("synthetic_other_blade")),
    ];
    const attunements = [
      instance(first.instanceId),
      attunedWeapon(blade("synthetic_attuned_blade")),
      attunedWeapon(blade("synthetic_other_blade")),
    ];
    const build = Result.getOrThrow(restored("fighter", owned, attunements));
    expect(build.equipment.attunements).toEqual(attunements);
    expect(
      Result.getOrThrow(retainCharacterBuild({ build, unitLibrary: catalog })),
    ).toEqual(attunedStored("fighter", owned, attunements));
  });

  test("a fourth item is one too many", () => {
    const blades = [
      "synthetic_attuned_blade",
      "synthetic_other_blade",
      "synthetic_third_blade",
    ].map((variantId) => blade(variantId));
    expect(
      causesOf(
        "fighter",
        [first, ...blades.map((itemId) => ownedWeapon(itemId))],
        [instance(first.instanceId), ...blades.map(attunedWeapon)],
      ),
    ).toEqual([{ tag: "attunedItemLimitExceeded", attuned: 4 }]);
  });

  test("a second copy of one item is refused, whichever way it is owned", () => {
    expect(
      causesOf(
        "fighter",
        [first, second],
        [instance(first.instanceId), instance(second.instanceId)],
      ),
    ).toEqual([
      { tag: "attunedItemCopyRepeated", item: instance(second.instanceId) },
    ]);
    const longsword = attunedWeapon(blade("synthetic_attuned_blade"));
    expect(
      causesOf(
        "fighter",
        [ownedWeapon(longsword.itemId, 2)],
        [longsword, longsword],
      ),
    ).toEqual([{ tag: "attunedItemCopyRepeated", item: longsword }]);
  });

  test("one magic item on two base weapons counts as two copies of it", () => {
    const longsword = blade("synthetic_attuned_blade");
    const dagger = blade("synthetic_attuned_blade", "weapon_dagger");
    expect(
      causesOf(
        "fighter",
        [ownedWeapon(longsword), ownedWeapon(dagger)],
        [attunedWeapon(longsword), attunedWeapon(dagger)],
      ),
    ).toEqual([
      { tag: "attunedItemCopyRepeated", item: attunedWeapon(dagger) },
    ]);
  });

  test("an item must be owned and ask for Attunement", () => {
    const unowned = blade("synthetic_attuned_blade");
    const plain = blade("magic_item_weapon_plus_1");
    const mundane = equipmentItemIdForTest("main", "weapon_dagger");
    const potion = {
      kind: "itemInstance",
      instanceId: "potion:one",
      definitionId: "potion_of_healing",
      remaining: 1,
    };
    expect(
      causesOf(
        "fighter",
        [ownedWeapon(plain), ownedWeapon(mundane), potion],
        [instance("copy:absent"), attunedWeapon(unowned)],
      ),
    ).toEqual([
      { tag: "attunedItemNotOwned", item: instance("copy:absent") },
      { tag: "attunedItemNotOwned", item: attunedWeapon(unowned) },
    ]);
    const attuned = [
      attunedWeapon(plain),
      attunedWeapon(mundane),
      instance(potion.instanceId),
    ];
    expect(
      causesOf(
        "fighter",
        [ownedWeapon(plain), ownedWeapon(mundane), potion],
        attuned,
      ),
    ).toEqual(
      attuned.map((item) => ({ tag: "attunedItemRequiresNoAttunement", item })),
    );
  });

  test("a class or spellcaster prerequisite must be met", () => {
    const owned = [
      ownedWeapon(blade("synthetic_wizard_blade")),
      ownedWeapon(blade("synthetic_caster_blade")),
    ];
    const attuned = [
      attunedWeapon(blade("synthetic_wizard_blade")),
      attunedWeapon(blade("synthetic_caster_blade")),
    ];
    expect(Result.isSuccess(restored("wizard", owned, attuned))).toBe(true);
    expect(
      causesOf("fighter", owned, attuned).map((cause) =>
        "restriction" in cause ? [cause.tag, cause.restriction] : cause,
      ),
    ).toEqual([
      [
        "attunementPrerequisiteUnmet",
        { kind: "class_list", classes: ["wizard"] },
      ],
      ["attunementPrerequisiteUnmet", { kind: "spellcaster" }],
    ]);
  });

  test("a species trait's spells make a character a spellcaster", () => {
    const fighter = buildFor("fighter", 1);
    const casts = (build: typeof fighter) =>
      Result.getOrThrow(characterBuildCastsSpells({ build, unitLibrary }));
    expect(casts(fighter)).toBe(false);
    expect(
      casts({
        ...fighter,
        species: unitId("species_gnome"),
        speciesChoiceFacts: forestGnome,
      }),
    ).toBe(true);
  });

  test("no prerequisite is met by a class or species that can't be read", () => {
    const itemId = blade("synthetic_wizard_blade");
    const casterItemId = blade("synthetic_caster_blade");
    const wizard = buildFor("wizard", 1);
    const [wizardClassId] = progressionClassUnitIds(wizard.progression);
    expect(
      characterBuildAttunementIssues({
        build: wizard,
        equipment: {
          owned: [ownedWeapon(itemId)],
          loadout: {},
          attunements: [attunedWeapon(itemId)],
        },
        unitLibrary: {
          ...catalog,
          getUnit: (id) =>
            id === wizardClassId ? Option.none() : catalog.getUnit(id),
        },
      }),
    ).toMatchObject([{ tag: "attunementPrerequisiteUnmet" }]);
    // A gnome's lineage on a species that has none.
    expect(
      characterBuildAttunementIssues({
        build: {
          ...buildFor("fighter", 1),
          speciesChoiceFacts: forestGnome,
        },
        equipment: {
          owned: [ownedWeapon(casterItemId)],
          loadout: {},
          attunements: [attunedWeapon(casterItemId)],
        },
        unitLibrary: catalog,
      }),
    ).toMatchObject([{ tag: "attunementPrerequisiteUnmet" }]);
  });

  test("an item the catalog can't describe asks for no Attunement", () => {
    const variantUnknown = blade("synthetic_absent_blade");
    const baseUnknown = blade("synthetic_attuned_blade", "weapon_absent");
    const attunements = [
      attunedWeapon(variantUnknown),
      attunedWeapon(baseUnknown),
      instance(first.instanceId),
    ] as const;
    expect(
      characterBuildAttunementIssues({
        build: buildFor("fighter", 1),
        equipment: {
          owned: [
            ownedWeapon(variantUnknown),
            ownedWeapon(baseUnknown),
            {
              kind: "itemInstance",
              instanceId: copyId(first.instanceId),
              definitionId: unitId("magic_item_absent"),
              remaining: resourceCount(1),
            },
          ],
          loadout: {},
          attunements,
        },
        unitLibrary: catalog,
      }),
    ).toEqual(
      attunements.map((item) => ({
        tag: "attunedItemRequiresNoAttunement",
        item,
      })),
    );
  });

  test("each refusal has a message", () => {
    const item = instance("copy:one");
    expect(
      (
        [
          { tag: "attunedItemNotOwned", item },
          { tag: "attunedItemRequiresNoAttunement", item },
          { tag: "attunedItemCopyRepeated", item },
          {
            tag: "attunementPrerequisiteUnmet",
            item,
            restriction: { kind: "spellcaster" },
          },
          {
            tag: "attunementPrerequisiteUnmet",
            item: attunedWeapon(
              equipmentItemIdForTest("main", "weapon_dagger"),
            ),
            restriction: { kind: "class_list", classes: ["bard", "wizard"] },
          },
          { tag: "attunedItemLimitExceeded", attuned: 4 },
        ] as const
      ).map(characterBuildAttunementIssueMessage),
    ).toEqual([
      "Attuned item copy:one is not owned.",
      "Item copy:one doesn't require Attunement.",
      "Item copy:one is another copy of an item the character is attuned to.",
      "Attunement to copy:one requires a spellcaster.",
      "Attunement to main:weapon_dagger requires one of these classes: bard, wizard.",
      "A character can be attuned to 3 magic items at most, not 4.",
    ]);
  });
});

describe("which copy of an item is the attuned one", () => {
  const itemId = blade("synthetic_attuned_blade");
  const offHand = equipmentItemIdForTest(
    "off",
    "weapon_longsword",
    "synthetic_attuned_blade",
  );
  const plain = equipmentItemIdForTest("main", "weapon_dagger");
  const equipment = (
    loadout: RetainedCharacterEquipment["loadout"],
    attunements: RetainedCharacterEquipment["attunements"] = [
      attunedWeapon(itemId),
    ],
  ) => ({
    loadout,
    attunements,
    owned: [ownedWeapon(itemId), ownedWeapon(offHand), ownedWeapon(plain)],
  });
  const weapon = { itemId, grip: "one_handed" } as const;

  test("the main hand's, then the off hand's, then the first spare", () => {
    const both = equipment({ weapon, offHandWeapon: { itemId: offHand } });
    expect(loadoutItemIsAttuned(both, "weapon")).toBe(true);
    expect(loadoutItemIsAttuned(both, "offHandWeapon")).toBe(false);
    expect(spareWeaponIsAttuned(both, itemId)).toBe(false);

    const offHandOnly = equipment({
      weapon: { itemId: plain, grip: "one_handed" },
      offHandWeapon: { itemId: offHand },
    });
    expect(loadoutItemIsAttuned(offHandOnly, "weapon")).toBe(false);
    expect(loadoutItemIsAttuned(offHandOnly, "offHandWeapon")).toBe(true);
    expect(spareWeaponIsAttuned(offHandOnly, itemId)).toBe(false);

    const unheld = equipment({});
    expect(loadoutItemIsAttuned(unheld, "weapon")).toBe(false);
    expect(loadoutItemIsAttuned(unheld, "offHandWeapon")).toBe(false);
    expect(loadoutItemIsAttuned(unheld, "armor")).toBe(false);
    expect(loadoutItemIsAttuned(unheld, "shield")).toBe(false);
    expect(spareWeaponIsAttuned(unheld, itemId)).toBe(true);
    // Another copy of it, owned for the other hand, isn't the first spare.
    expect(spareWeaponIsAttuned(unheld, offHand)).toBe(false);
    expect(spareWeaponIsAttuned(unheld, plain)).toBe(false);
  });

  test("ending one Attunement leaves the others", () => {
    const equipped = {
      owned: [],
      loadout: {},
      attunements: [attunedWeapon(itemId), instance("copy:one")],
    } as const;
    // The same stock, named for the other hand.
    const ended = equipmentWithoutAttunement(equipped, attunedWeapon(offHand));
    expect(ended).toEqual({
      owned: [],
      loadout: {},
      attunements: [instance("copy:one")],
    });
    expect(equipmentIsAttunedToItem(ended, attunedWeapon(itemId))).toBe(false);
    expect(equipmentWithoutAttunement(ended, instance("copy:one"))).toEqual({
      owned: [],
      loadout: {},
    });
    expect(equipmentWithAttunements(equipped, [])).toEqual({
      owned: [],
      loadout: {},
    });
  });
});

describe("the charge pool an owned item brings into its holder's hand", () => {
  const { instanceId } = instance(first.instanceId);
  const definition = catalog.requireUnit(first.definitionId);

  test("is marked while the holder lacks the Attunement it requires", () => {
    expect(
      ownedItemChargePoolInHand({
        unit: definition,
        instanceId,
        equipment: { attunements: [instance(second.instanceId)] },
      }),
    ).toMatchObject({ definitionId: definition.id, unattuned: true });
    expect(
      ownedItemChargePoolInHand({
        unit: definition,
        instanceId,
        equipment: { attunements: [instance(first.instanceId)] },
      }),
    ).not.toHaveProperty("unattuned");
  });

  test("needs no Attunement when the item asks for none", () => {
    const { unitCatalog } = ownedChargedItemFixture(unitLibrary);
    expect(
      ownedItemChargePoolInHand({
        unit: unitCatalog.requireUnit(first.definitionId),
        instanceId,
        equipment: {},
      }),
    ).not.toHaveProperty("unattuned");
    expect(
      ownedItemChargePoolInHand({
        unit: unitLibrary.requireUnit("weapon_dagger"),
        instanceId,
        equipment: {},
      }),
    ).toBeUndefined();
  });
});

test("only an attuned magic item in hand gives its holder Resistance", () => {
  const staffId = instance("copy:staff");
  const staff = {
    ...staffId,
    definitionId: unitId("magic_item_staff_of_fire"),
    remaining: resourceCount(0),
  };
  const inHand = {
    heldItem: { instanceId: staffId.instanceId, hand: "left" },
  } as const;
  const resisted = (equipment: Partial<RetainedCharacterEquipment>) =>
    characterBuildHeldItemResistances({
      equipment: {
        owned: [
          ownedWeapon(equipmentItemIdForTest("main", "weapon_dagger")),
          staff,
        ],
        loadout: inHand,
        attunements: [staffId],
        ...equipment,
      },
      unitLibrary: catalog,
    });
  expect(resisted({})).toEqual(["fire"]);
  expect(resisted({ loadout: {} })).toEqual([]);
  expect(resisted({ attunements: [instance("copy:other")] })).toEqual([]);
  expect(resisted({ owned: [] })).toEqual([]);
  const other = (definitionId: string) => ({
    owned: [{ ...staff, definitionId: unitId(definitionId) }],
  });
  expect(resisted(other("magic_item_staff_of_healing"))).toEqual([]);
  expect(resisted(other("magic_item_ring_of_protection"))).toEqual([]);
  expect(resisted(other("synthetic_unknown"))).toEqual([]);
});

test("a template's magic does nothing only while it lacks an Attunement it requires", () => {
  const magicOf = (variantId: string, attuned: boolean) => {
    const item = catalog.requireUnit("weapon_longsword");
    if (item.kind !== "weapon") throw new Error("Expected a weapon.");
    return unattunedTemplateMagic(
      Result.getOrThrow(
        resolveMagicTemplateVariant({ item, variantId, unitCatalog: catalog }),
      ),
      attuned,
    );
  };
  expect(magicOf("synthetic_attuned_blade", false)).toEqual({
    kind: "unattunedTemplate",
    templateUnitId: "synthetic_attuned_blade",
    variantId: "synthetic_attuned_blade",
  });
  expect(magicOf("synthetic_attuned_blade", true)).toBeUndefined();
  expect(magicOf("magic_item_weapon_plus_1", false)).toBeUndefined();
});

test("a build with nothing attuned has no Attunement issue", () => {
  const build = buildFor("fighter", 1);
  expect(
    characterBuildAttunementIssues({
      build,
      equipment: build.equipment,
      unitLibrary,
    }),
  ).toEqual([]);
});
