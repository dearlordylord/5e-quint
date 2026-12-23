// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-score
// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
// RAW: .references/srd-5.2.1/magic-items.md, "Cloak of Protection", "Ring of
// Protection", "Bracers of Defense", "Ring of Resistance", "Periapt of Proof
// against Poison", "Brooch of Shielding", "Amulet of Health", "Gauntlets of
// Ogre Power", "Headband of Intellect" and "Stone of Good Luck (Luckstone)";
// equipment.md, "Attunement".
import { abilityScore } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { characterBuildEquipmentIssueMessage } from "./character-build-equipment.ts";
import {
  characterBuildAbilityScoresInEffect,
  characterBuildWornItems,
  wornItemDefinitionBenefits,
} from "./character-build-worn-items.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import { characterBuildHitPoints } from "./finalization.ts";
import {
  decodeStoredCharacterBuild,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "./index.ts";
import { unitCatalogWith } from "./magic-item.test-support.ts";
import { ownedChargedItemFixture } from "./owned-charged-item.test-support.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";
import {
  attunedWornItem,
  ownedWornItem,
  wornItemBonus,
  wornItemInstanceId,
  wornItemUnit,
} from "./worn-item.test-support.ts";

const cloakId = "magic_item_cloak_of_protection";
const ringId = "magic_item_ring_of_protection";
const bracersId = "magic_item_bracers_of_defense";
const resistanceRingId = "magic_item_ring_of_resistance";
const amuletId = "magic_item_amulet_of_health";
const gauntletsId = "magic_item_gauntlets_of_ogre_power";
const headbandId = "magic_item_headband_of_intellect";
const luckstoneId = "magic_item_stone_of_good_luck_luckstone";
const { unitCatalog, first: chargedItem } =
  ownedChargedItemFixture(unitLibrary);
const catalog = unitCatalogWith(unitCatalog, [
  wornItemUnit("synthetic_plain_cloak", { requiresAttunement: false }),
]);

const cloak = ownedWornItem("cloak:one", cloakId);
const ring = ownedWornItem("ring:one", ringId);

type Worn = {
  readonly owned: readonly unknown[];
  readonly wornItems: readonly string[];
  readonly attunements?: readonly ReturnType<typeof attunedWornItem>[];
};

/** The fighter's stored build with these items owned and worn. */
function storedWearing({ owned, wornItems, attunements }: Worn) {
  const stored = Result.getOrThrow(
    retainCharacterBuild({ build: buildFor("fighter", 1), unitLibrary }),
  );
  return {
    ...stored,
    equipment: {
      ...stored.equipment,
      owned: [...stored.equipment.owned, ...owned],
      loadout: { ...stored.equipment.loadout, wornItems },
      ...(attunements === undefined ? {} : { attunements }),
    },
  };
}

function restored(worn: Worn) {
  return restoreCharacterBuild({
    retained: Result.getOrThrow(
      decodeStoredCharacterBuild(storedWearing(worn)),
    ),
    unitLibrary: catalog,
  });
}

function causesOf(worn: Worn) {
  const result = restored(worn);
  if (
    Result.isSuccess(result) ||
    result.failure.tag !== "invalidRetainedEquipment"
  )
    throw new Error("Expected refused equipment.");
  return result.failure.causes;
}

const wornItemsOf = (equipment: RetainedCharacterEquipment) =>
  Result.getOrThrow(
    characterBuildWornItems({ equipment, unitLibrary: catalog }),
  );

describe("what a worn magic item's record gives", () => {
  const benefitsOf = (id: string) =>
    wornItemDefinitionBenefits(unitLibrary.requireUnit(id));
  const protection = [
    { kind: "armorClassBonus", bonus: 1 },
    { kind: "savingThrowBonus", bonus: 1 },
  ];

  test("the Cloak and the Ring of Protection add 1 to Armor Class and saves", () => {
    expect(benefitsOf(cloakId)).toEqual(protection);
    expect(benefitsOf(ringId)).toEqual(protection);
  });

  test("Bracers of Defense add 2 to Armor Class without armor or a Shield", () => {
    expect(benefitsOf(bracersId)).toEqual([
      { kind: "armorClassBonus", bonus: 2, requires: "noArmorOrShield" },
    ]);
  });

  test("the Ring of Resistance leaves its damage type to the GM", () => {
    expect(benefitsOf(resistanceRingId)).toEqual([
      {
        kind: "damageResistanceChoice",
        damageTypes: [
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ],
      },
    ]);
  });

  test("the Periapt and the Brooch give their Resistance and Immunities", () => {
    expect(benefitsOf("magic_item_periapt_of_proof_against_poison")).toEqual([
      { kind: "conditionImmunity", condition: "poisoned" },
      { kind: "damageImmunity", damageType: "poison" },
    ]);
    expect(benefitsOf("magic_item_brooch_of_shielding")).toEqual([
      { kind: "damageResistance", damageType: "force" },
      { kind: "repeatedDamageAllocationImmunity" },
    ]);
  });

  test("the Amulet, Gauntlets and Headband each set one score to 19", () => {
    const sets = (ability: string) => [
      { kind: "abilityScoreFloor", ability, score: 19 },
    ];
    expect(benefitsOf(amuletId)).toEqual(sets("con"));
    expect(benefitsOf(gauntletsId)).toEqual(sets("str"));
    expect(benefitsOf(headbandId)).toEqual(sets("int"));
  });

  test("the Stone of Good Luck adds 1 to ability checks and saves", () => {
    expect(benefitsOf(luckstoneId)).toEqual([
      { kind: "abilityCheckBonus", bonus: 1 },
      { kind: "savingThrowBonus", bonus: 1 },
    ]);
  });

  test("a Unit that isn't worn for a benefit gives none", () => {
    expect(benefitsOf("weapon_longsword")).toBeUndefined();
    expect(benefitsOf("magic_item_mithral_armor")).toBeUndefined();
    expect(
      wornItemDefinitionBenefits(
        unitCatalog.requireUnit("synthetic_glimmer_coil"),
      ),
    ).toBeUndefined();
  });

  test("a record with a mechanic that doesn't run gives none of its benefits", () => {
    const saveBonus = {
      kind: "modify_roll_numeric",
      delta: wornItemBonus(1),
      on: ["saving_throw"],
    };
    const wearing = { kind: "wearing_item" };
    const passive = (condition: object, grants: readonly object[]) =>
      wornItemDefinitionBenefits(
        wornItemUnit("synthetic_worn_item", {
          mechanics: { family: "passive", condition, grants },
        }),
      );
    expect(passive(wearing, [saveBonus])).toEqual([
      { kind: "savingThrowBonus", bonus: 1 },
    ]);
    // Initiative follows ability checks, so the record must name both, and only
    // an item on its owner's person gives them.
    const checksAndSaves = {
      ...saveBonus,
      on: ["ability_check", "initiative", "saving_throw"],
    };
    const onPerson = { kind: "item_on_person" };
    expect(passive(onPerson, [checksAndSaves])).toEqual([
      { kind: "abilityCheckBonus", bonus: 1 },
      { kind: "savingThrowBonus", bonus: 1 },
    ]);
    expect(passive(wearing, [checksAndSaves])).toBeUndefined();
    expect(passive(onPerson, [saveBonus])).toBeUndefined();
    // Ability checks without Initiative, a bonus no item gives, a condition no item
    // prevents, another spell's damage, a score that could be lowered, and a
    // save bonus that depends on armor.
    expect(
      passive(wearing, [
        { ...saveBonus, on: ["saving_throw", "ability_check"] },
      ]),
    ).toBeUndefined();
    expect(
      passive(wearing, [{ kind: "modify_ac", delta: wornItemBonus(3) }]),
    ).toBeUndefined();
    expect(
      passive(wearing, [
        { kind: "grant_condition_immunity", condition: "charmed" },
      ]),
    ).toBeUndefined();
    expect(
      passive(wearing, [
        {
          kind: "negate_named_effect",
          spellId: "fireball",
          scope: "damage_only",
        },
      ]),
    ).toBeUndefined();
    expect(
      passive(wearing, [
        { kind: "set_ability_score", ability: "con", value: 19, mode: "set" },
      ]),
    ).toBeUndefined();
    expect(
      passive(
        {
          kind: "all_of",
          predicates: [
            wearing,
            { kind: "unarmored" },
            { kind: "not_wielding_shield" },
          ],
        },
        [saveBonus],
      ),
    ).toBeUndefined();
  });
});

describe("which magic items a character wears", () => {
  test("owned items keep their place in the loadout through a save", () => {
    const worn = {
      owned: [cloak, ring],
      wornItems: [cloak.instanceId, ring.instanceId],
      attunements: [attunedWornItem("cloak:one")],
    };
    const build = Result.getOrThrow(restored(worn));
    expect(
      Result.getOrThrow(retainCharacterBuild({ build, unitLibrary: catalog })),
    ).toEqual(storedWearing(worn));
    // Only the item the character isn't attuned to is marked.
    expect(
      wornItemsOf(build.equipment).map(({ unitId, unattuned }) => [
        unitId,
        unattuned,
      ]),
    ).toEqual([
      [cloakId, undefined],
      [ringId, true],
    ]);
  });

  test("a Stone of Good Luck on their person counts once they're attuned", () => {
    const stone = ownedWornItem("luckstone:one", luckstoneId);
    const listed = { owned: [stone], wornItems: [stone.instanceId] };
    const item = {
      instanceId: stone.instanceId,
      unitId: luckstoneId,
      benefits: [
        { kind: "abilityCheckBonus", bonus: 1 },
        { kind: "savingThrowBonus", bonus: 1 },
      ],
    };
    const itemsOf = (worn: Worn) =>
      wornItemsOf(Result.getOrThrow(restored(worn)).equipment);
    expect(itemsOf(listed)).toStrictEqual([{ ...item, unattuned: true }]);
    expect(
      itemsOf({ ...listed, attunements: [attunedWornItem("luckstone:one")] }),
    ).toStrictEqual([item]);
  });

  test("an item that asks for no Attunement works without it", () => {
    const plain = ownedWornItem("cloak:plain", "synthetic_plain_cloak");
    const { equipment } = Result.getOrThrow(
      restored({ owned: [plain], wornItems: [plain.instanceId] }),
    );
    expect(wornItemsOf(equipment)).toStrictEqual([
      {
        instanceId: plain.instanceId,
        unitId: "synthetic_plain_cloak",
        benefits: [
          { kind: "armorClassBonus", bonus: 1 },
          { kind: "savingThrowBonus", bonus: 1 },
        ],
      },
    ]);
  });

  test("each Ring of Resistance resists the type the GM gave it", () => {
    const rings = [
      ownedWornItem("resistance:one", resistanceRingId, "fire"),
      ownedWornItem("resistance:two", resistanceRingId, "cold"),
    ];
    const worn = {
      owned: rings,
      wornItems: rings.map(({ instanceId }) => instanceId),
    };
    const build = Result.getOrThrow(restored(worn));
    expect(
      Result.getOrThrow(retainCharacterBuild({ build, unitLibrary: catalog })),
    ).toEqual(storedWearing(worn));
    // The Ring of Resistance asks for no Attunement.
    expect(wornItemsOf(build.equipment)).toStrictEqual([
      {
        instanceId: "resistance:one",
        unitId: resistanceRingId,
        benefits: [{ kind: "damageResistance", damageType: "fire" }],
      },
      {
        instanceId: "resistance:two",
        unitId: resistanceRingId,
        benefits: [{ kind: "damageResistance", damageType: "cold" }],
      },
    ]);
  });

  test("a damage type is given to exactly the items that ask for one", () => {
    const types =
      "acid, cold, fire, force, lightning, necrotic, poison, psychic, radiant, thunder";
    const causes = causesOf({
      owned: [
        ownedWornItem("ring:open", resistanceRingId),
        ownedWornItem("ring:slashing", resistanceRingId, "slashing"),
        { ...cloak, damageType: "fire" },
        { ...chargedItem, damageType: "fire" },
      ],
      wornItems: ["ring:open"],
    });
    expect(causes.map(characterBuildEquipmentIssueMessage)).toEqual([
      `Owned item instance ring:open needs one of these damage types: ${types}.`,
      `Owned item instance ring:slashing needs one of these damage types: ${types}.`,
      "Owned item instance cloak:one takes no damage type.",
      `Owned item instance ${chargedItem.instanceId} takes no damage type.`,
    ]);
  });

  test("an unsettled ring in a build that wasn't validated can't be worn", () => {
    const open = ownedWornItem("ring:open", resistanceRingId);
    const result = characterBuildWornItems({
      equipment: {
        owned: [open],
        loadout: { wornItems: [open.instanceId] },
      },
      unitLibrary: catalog,
    });
    if (Result.isSuccess(result)) throw new Error("Expected an open type.");
    expect(result.failure.map(characterBuildEquipmentIssueMessage)).toEqual([
      "Worn item instance ring:open needs one of its damage types chosen.",
    ]);
  });

  test("an item that isn't owned, is listed twice or does nothing worn is refused", () => {
    const causes = causesOf({
      owned: [cloak, chargedItem],
      wornItems: [
        "cloak:one",
        "cloak:one",
        "cloak:absent",
        "cloak:absent",
        "copy:one",
      ],
    });
    expect(causes).toEqual([
      { tag: "wornItemRepeated", instanceId: "cloak:one" },
      { tag: "wornItemRepeated", instanceId: "cloak:absent" },
      { tag: "wornItemNotOwned", instanceId: "cloak:absent" },
      { tag: "wornItemUnsupported", instanceId: "copy:one" },
    ]);
    expect(causes.map(characterBuildEquipmentIssueMessage)).toEqual([
      "Worn item instance cloak:one is worn twice.",
      "Worn item instance cloak:absent is worn twice.",
      "Worn item instance cloak:absent is not owned.",
      "Owned item instance copy:one has no supported benefits while worn.",
    ]);
  });

  test("an item can't be held and worn at once", () => {
    const build = buildFor("fighter", 1);
    const result = characterBuildWornItems({
      equipment: {
        ...build.equipment,
        owned: [cloak],
        loadout: {
          heldItem: { instanceId: cloak.instanceId, hand: "left" },
          wornItems: [cloak.instanceId],
        },
      },
      unitLibrary: catalog,
    });
    if (Result.isSuccess(result)) throw new Error("Expected a refusal.");
    expect(result.failure).toEqual([
      { tag: "wornItemHeld", instanceId: "cloak:one" },
    ]);
    expect(characterBuildEquipmentIssueMessage(result.failure[0])).toBe(
      "Worn item instance cloak:one is also held in a hand.",
    );
  });

  test("an item whose Unit is unknown has no benefits to wear it for", () => {
    const build = buildFor("fighter", 1);
    const lost = ownedWornItem("cloak:lost", "synthetic_lost_cloak");
    expect(
      characterBuildWornItems({
        equipment: {
          ...build.equipment,
          owned: [lost],
          loadout: { wornItems: [wornItemInstanceId("cloak:lost")] },
        },
        unitLibrary: catalog,
      }),
    ).toEqual(
      Result.fail([{ tag: "wornItemUnsupported", instanceId: "cloak:lost" }]),
    );
  });

  test("an item without charges can't hold any, or have recharged at dawn", () => {
    expect(
      causesOf({
        owned: [
          {
            ...cloak,
            remaining: 1,
            dawnRecharge: {
              poolId: "synthetic_pool",
              consumedOccurrenceIds: ["dawn:one"],
            },
          },
        ],
        wornItems: [cloak.instanceId],
      }),
    ).toEqual([
      {
        tag: "ownedItemBalanceAboveCap",
        instanceId: "cloak:one",
        remaining: 1,
        cap: 0,
      },
      {
        tag: "ownedItemDawnHistoryIncompatible",
        instanceId: "cloak:one",
        poolId: "synthetic_pool",
      },
    ]);
  });
});

describe("a character's ability scores with their worn items", () => {
  const allIds = [amuletId, gauntletsId, headbandId];
  /** A Fighter who wears all three, attuned to these. */
  function wearingAll(level: number, attuned: readonly string[]) {
    const build = buildFor("fighter", level);
    const [first, ...rest] = attuned.map(attunedWornItem);
    return {
      ...build,
      equipment: {
        ...build.equipment,
        owned: [
          ...build.equipment.owned,
          ...allIds.map((id) => ownedWornItem(id, id)),
        ],
        loadout: {
          ...build.equipment.loadout,
          wornItems: [
            wornItemInstanceId(amuletId),
            wornItemInstanceId(gauntletsId),
            wornItemInstanceId(headbandId),
          ] as const,
        },
        ...(first === undefined
          ? {}
          : { attunements: [first, ...rest] as const }),
      },
    };
  }
  const inEffect = (build: ReturnType<typeof wearingAll>) =>
    characterBuildAbilityScoresInEffect(build, unitLibrary);
  const hitPointMaximum = (build: ReturnType<typeof wearingAll>) =>
    Result.getOrThrow(characterBuildHitPoints(build, unitLibrary)).maximum;

  test("each item sets its score while its wearer is attuned to it", () => {
    const build = wearingAll(1, allIds);
    const own = buildFor("fighter", 1).abilityScores;
    expect(inEffect(build)).toEqual({ ...own, str: 19, con: 19, int: 19 });
    expect(inEffect(wearingAll(1, [gauntletsId]))).toEqual({ ...own, str: 19 });
    expect(inEffect(wearingAll(1, []))).toEqual(own);
    // The build keeps the character's own scores.
    expect(build.abilityScores).toEqual(own);
  });

  test("a score of 19 or higher is left alone", () => {
    const build = wearingAll(1, allIds);
    const abilityScores = {
      ...build.abilityScores,
      str: abilityScore(20),
      con: abilityScore(19),
    };
    expect(inEffect({ ...build, abilityScores })).toEqual({
      ...abilityScores,
      int: 19,
    });
  });

  test("the Amulet of Health raises the Hit Point maximum at every level", () => {
    // Constitution 15, or 19 with the amulet: 2 more for each of 5 levels.
    expect(hitPointMaximum(wearingAll(5, []))).toBe(44);
    expect(hitPointMaximum(wearingAll(5, allIds))).toBe(54);
  });

  test("a level gain is still checked against the character's own Constitution", () => {
    const build = wearingAll(5, allIds);
    const [gain, ...later] = build.progression.advancements;
    if (gain === undefined) throw new Error("Expected a level gain.");
    const result = characterBuildHitPoints(
      {
        ...build,
        progression: {
          ...build.progression,
          advancements: [
            { ...gain, constitutionModifierAtGain: 4 } as typeof gain,
            ...later,
          ],
        },
      },
      unitLibrary,
    );
    if (Result.isSuccess(result)) throw new Error("Expected a refused gain.");
    expect(result.failure).toMatchObject([
      { cause: { tag: "constitutionModifierAtGainAboveCurrent" } },
      { cause: { tag: "constitutionModifierAtGainBelowEarlier" } },
    ]);
  });

  test("worn items that are refused set nothing", () => {
    const build = wearingAll(1, allIds);
    const twice = {
      ...build,
      equipment: {
        ...build.equipment,
        loadout: {
          wornItems: [
            wornItemInstanceId(amuletId),
            wornItemInstanceId(amuletId),
          ] as const,
        },
      },
    };
    expect(characterBuildAbilityScoresInEffect(twice, unitLibrary)).toEqual(
      build.abilityScores,
    );
  });
});
