// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.armor-class-base-formula
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.critical-hit-suppression-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.initiative-perception-advantage-template
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-armor-class-bonus
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV91B barbarian_unarmored_defense monk_unarmored_defense
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L13UG-A15 sorcerer_draconic_resilience
import assert from "node:assert/strict";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { baseArmorClassValue } from "@dnd/shared-algebras/armor-class-algebra";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Option } from "effect";
import { describe, expect, test } from "vitest";
import {
  equipmentItemIdForTest,
  unitCatalogWith,
} from "../../character-creation-runtime/src/magic-item.test-support.ts";
import {
  attunedWornItem,
  ownedWornItem,
} from "../../character-creation-runtime/src/worn-item.test-support.ts";
import armorTemplateInput from "../../surface/content/magic_item_armor_1_2_or_3.json";
import sentinelShieldInput from "../../surface/content/magic_item_sentinel_shield.json";
import shieldTemplateInput from "../../surface/content/magic_item_shield_1_2_or_3.json";
import {
  Result,
  abilityScoreAssignment,
  armorClassBuild,
  characterSheetArmorClass,
  characterSheetArmorClassProjection,
  characterSheetArmorClassState,
  characterSheetUnarmoredArmorClassBase,
  currentArmorClass,
  draconicResilienceArmorClassProjectionTestName,
  expectSuccess,
  requireSuccess,
  unitLibrary,
} from "./test-support.test-support.ts";
import { characterSheetSelectedEquipmentFacts } from "./armor-class.ts";
import type { CharacterSheetInput } from "./sheet-types.ts";

type FixtureFeatures = CharacterSheetInput<undefined>["build"]["features"];
type FixtureEquipment = CharacterSheetInput<undefined>["build"]["equipment"];

/** An item's base Unit id, then the magic variant it carries, if any. */
type MagicItem = readonly [unitId: string, variantId?: string];
type MagicLoadout = {
  readonly armor?: MagicItem;
  readonly shield?: MagicItem;
};

function magicLoadoutInput(
  { armor, shield }: MagicLoadout,
  startingClass = "class_fighter",
) {
  const build = armorClassBuild({ startingClass });
  return {
    build: {
      ...build,
      equipment: {
        ...build.equipment,
        loadout: {
          ...build.equipment.loadout,
          ...(armor === undefined
            ? {}
            : { armor: equipmentItemIdForTest("armor", ...armor) }),
          ...(shield === undefined
            ? {}
            : { shield: equipmentItemIdForTest("shield", ...shield) }),
        },
      },
    },
    unitLibrary,
  };
}

describe("Character Sheet runtime / armor class", () => {
  test("derives default unarmored Armor Class from Dexterity", () => {
    const input = {
      build: armorClassBuild({ startingClass: "class_fighter" }),
      unitLibrary,
    };
    const state = requireSuccess(characterSheetArmorClassState(input));

    expect(state.base).toMatchObject({
      kind: "ability_sum",
      source: "default_unarmored",
    });
    expect(currentArmorClass(state)).toBe(12);
    expect(requireSuccess(characterSheetArmorClass(input))).toBe(12);
    expect(
      requireSuccess(
        characterSheetUnarmoredArmorClassBase({
          ...input,
          wieldingShield: false,
        }),
      ),
    ).toMatchObject({
      kind: "ability_sum",
      source: "default_unarmored",
    });
  });

  test("derives Barbarian Unarmored Defense and still allows Shield bonus", () => {
    const state = requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({
          startingClass: "class_barbarian",
          shield: true,
        }),
        unitLibrary,
      }),
    );

    expect(state.base).toMatchObject({
      kind: "ability_sum",
      source: "unarmored_defense",
      sourceUnitId: authoredUnitId("barbarian_unarmored_defense"),
    });
    expect(currentArmorClass(state)).toBe(15);
  });

  test("adds the trained Shield bonus to a zero Barbarian Armor Class base", () => {
    const build = {
      ...armorClassBuild({ startingClass: "class_barbarian", shield: true }),
      abilityScores: expectSuccess(
        abilityScoreAssignment({
          str: 10,
          dex: 1,
          con: 1,
          int: 10,
          wis: 10,
          cha: 10,
        }),
      ),
    };
    const state = requireSuccess(
      characterSheetArmorClassState({ build, unitLibrary }),
    );

    expect(state.base).toMatchObject({
      source: "unarmored_defense",
      sourceUnitId: authoredUnitId("barbarian_unarmored_defense"),
    });
    expect(baseArmorClassValue(state)).toBe(0);
    expect(currentArmorClass(state)).toBe(2);
  });

  test(draconicResilienceArmorClassProjectionTestName, () => {
    const baseSorcererBuild = {
      ...armorClassBuild({
        startingClass: "class_sorcerer",
        advancements: ["class_sorcerer", "class_sorcerer"],
      }),
      abilityScores: expectSuccess(
        abilityScoreAssignment({
          str: 8,
          dex: 14,
          con: 12,
          int: 10,
          wis: 10,
          cha: 16,
        }),
      ),
    };
    expect(
      currentArmorClass(
        requireSuccess(
          characterSheetArmorClassState({
            build: baseSorcererBuild,
            unitLibrary,
          }),
        ),
      ),
    ).toBe(12);

    const state = requireSuccess(
      characterSheetArmorClassState({
        build: {
          ...baseSorcererBuild,
          features: [
            {
              kind: "selectedClassChoice",
              selectedFromUnitId: authoredUnitId("class_sorcerer"),
              unitId: authoredUnitId("subclass_sorcerer_draconic_sorcery"),
            },
          ],
        },
        unitLibrary,
      }),
    );

    expect(state.base).toMatchObject({
      kind: "ability_sum",
      source: "class_feature_base_plus_ability",
      sourceUnitId: authoredUnitId("sorcerer_draconic_resilience"),
      abilityModifiers: ["dex", "cha"],
    });
    expect(currentArmorClass(state)).toBe(15);
  });

  test("suppresses Monk Unarmored Defense while wielding a Shield", () => {
    const state = requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({ startingClass: "class_monk", shield: true }),
        unitLibrary,
      }),
    );

    expect(state.base).toMatchObject({
      kind: "ability_sum",
      source: "default_unarmored",
    });
    expect(currentArmorClass(state)).toBe(12);
  });

  test("requires an Armor Class base choice when multiple class formulas apply", () => {
    const input = {
      build: armorClassBuild({
        startingClass: "class_barbarian",
        advancements: ["class_monk"],
      }),
      unitLibrary,
    };
    const result = characterSheetArmorClassState(input);

    expect(Result.isFailure(result)).toBe(true);
    expect(Result.isFailure(characterSheetArmorClass(input))).toBe(true);
  });

  test("rejects missing class-feature Units while deriving Armor Class base formulas", () => {
    const result = characterSheetArmorClassState({
      build: {
        ...armorClassBuild({ startingClass: "class_fighter" }),
        features: [
          {
            kind: "selectedClassChoice",
            selectedFromUnitId: authoredUnitId("class_fighter"),
            unitId: authoredUnitId("missing_unarmored_defense"),
          },
        ],
      },
      unitLibrary,
    });

    expect(result).toMatchObject({
      _tag: "Failure",
      failure: { message: "Unknown Unit id: missing_unarmored_defense" },
    });
  });

  test("uses the selected Armor Class base formula for multiclass characters", () => {
    const monkState = requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({
          startingClass: "class_barbarian",
          advancements: ["class_monk"],
        }),
        unitLibrary,
        baseChoice: {
          kind: "class_feature",
          unitId: authoredUnitId("monk_unarmored_defense"),
        },
      }),
    );
    const barbarianState = requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({
          startingClass: "class_barbarian",
          advancements: ["class_monk"],
        }),
        unitLibrary,
        baseChoice: {
          kind: "class_feature",
          unitId: authoredUnitId("barbarian_unarmored_defense"),
        },
      }),
    );

    expect(monkState.base).toMatchObject({
      source: "unarmored_defense",
      sourceUnitId: authoredUnitId("monk_unarmored_defense"),
    });
    expect(currentArmorClass(monkState)).toBe(15);
    expect(barbarianState.base).toMatchObject({
      source: "unarmored_defense",
      sourceUnitId: authoredUnitId("barbarian_unarmored_defense"),
    });
    expect(currentArmorClass(barbarianState)).toBe(13);
  });

  test("uses worn armor instead of unarmored base formulas", () => {
    const state = requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({
          startingClass: "class_barbarian",
          armor: "armor_chain_mail",
        }),
        unitLibrary,
      }),
    );

    expect(state.base).toMatchObject({
      kind: "armor",
      category: "heavy",
    });
    expect(currentArmorClass(state)).toBe(16);
  });

  describe("Defense", () => {
    const fightingStyle = (unitId: string): FixtureFeatures => [
      {
        kind: "selectedClassChoice",
        selectedFromUnitId: authoredUnitId("fighter_fighting_style"),
        unitId: authoredUnitId(unitId),
      },
    ];
    const chainMail = "armor_chain_mail";

    test.each([
      { worn: "Chain Mail", armor: chainMail, without: 16, withDefense: 17 },
      {
        worn: "Chain Mail and a Shield",
        armor: chainMail,
        shield: true,
        without: 18,
        withDefense: 19,
      },
      {
        worn: "Leather Armor",
        armor: "armor_leather",
        without: 13,
        withDefense: 14,
      },
      { worn: "no armor", without: 12, withDefense: 12 },
      {
        worn: "a Shield without armor",
        shield: true,
        without: 14,
        withDefense: 14,
      },
    ])(
      "with $worn, Armor Class is $without without the feat and $withDefense with it",
      ({ armor, shield, without, withDefense }) => {
        const armorClassWith = (features: FixtureFeatures) =>
          requireSuccess(
            characterSheetArmorClass({
              build: armorClassBuild({
                startingClass: "class_fighter",
                features,
                ...(armor === undefined ? {} : { armor }),
                ...(shield === undefined ? {} : { shield }),
              }),
              unitLibrary,
            }),
          );

        expect(armorClassWith([])).toBe(without);
        expect(armorClassWith(fightingStyle("defense"))).toBe(withDefense);
      },
    );

    test("reports a missing feature of a character in armor", () => {
      expect(
        characterSheetArmorClassState({
          build: armorClassBuild({
            startingClass: "class_fighter",
            armor: chainMail,
            features: fightingStyle("synthetic:missing-armor-feature"),
          }),
          unitLibrary,
        }),
      ).toMatchObject({
        failure: {
          message: "Unknown Unit id: synthetic:missing-armor-feature",
        },
      });
    });
  });

  test("reports an invalid armor or shield reference without deriving fallback AC", () => {
    const fighter = { startingClass: "class_fighter" };
    expect(
      characterSheetArmorClassState({
        build: armorClassBuild({
          ...fighter,
          armor: "synthetic_missing_armor",
        }),
        unitLibrary,
      }),
    ).toEqual(
      Result.fail({
        tag: "characterSheetIssue",
        message: "Unknown Unit id: synthetic_missing_armor",
      }),
    );

    const catalog = {
      ...unitLibrary,
      getUnit: (id: Parameters<typeof unitLibrary.getUnit>[0]) =>
        id === authoredUnitId("equipment_shield")
          ? Option.none()
          : unitLibrary.getUnit(id),
    };
    expect(
      characterSheetArmorClassState({
        build: armorClassBuild({ ...fighter, shield: true }),
        unitLibrary: catalog,
      }),
    ).toEqual(
      Result.fail({
        tag: "characterSheetIssue",
        message: "Unknown Unit id: equipment_shield",
      }),
    );

    expect(
      characterSheetArmorClassState({
        build: armorClassBuild({ ...fighter, armor: "equipment_shield" }),
        unitLibrary,
      }),
    ).toEqual(
      Result.fail({
        tag: "characterSheetIssue",
        message: "The selected armor loadout root must project armor facts.",
      }),
    );

    expect(
      characterSheetArmorClassState({
        build: armorClassBuild({ ...fighter, armor: "weapon_longsword" }),
        unitLibrary,
      }),
    ).toEqual(
      Result.fail({
        tag: "characterSheetIssue",
        message:
          "Expected a Character Sheet armor or shield root, received weapon.",
      }),
    );
  });

  test("reads the worn armor's burdens and the held Shield", () => {
    const facts = (equipment: {
      readonly armor?: string;
      readonly shield?: boolean;
    }) =>
      characterSheetSelectedEquipmentFacts({
        build: armorClassBuild({
          startingClass: "class_fighter",
          ...equipment,
        }),
        unitLibrary,
      });
    expect(facts({ armor: "armor_chain_mail" })).toEqual(
      Result.succeed({
        armor: { strengthRequirement: 13, stealthDisadvantage: true },
      }),
    );
    expect(facts({ armor: "armor_leather", shield: true })).toEqual(
      Result.succeed({ armor: {}, shield: {} }),
    );
    expect(facts({})).toEqual(Result.succeed({}));
    expect(facts({ armor: "synthetic_missing_armor" })).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("Unknown Unit") },
    });
  });

  test("Armor, +N and Shield, +N add to Armor Class on top of the base items", () => {
    const armorClassOf = (loadout: MagicLoadout) =>
      requireSuccess(characterSheetArmorClass(magicLoadoutInput(loadout)));
    const chainMail = "armor_chain_mail";
    const shield = "equipment_shield";
    expect(armorClassOf({ armor: [chainMail] })).toBe(16);
    expect(
      armorClassOf({ armor: [chainMail, "magic_item_armor_plus_1"] }),
    ).toBe(17);
    expect(
      armorClassOf({ armor: [chainMail, "magic_item_armor_plus_3"] }),
    ).toBe(19);
    // Dexterity 14 unarmored, the Shield's normal +2, then its magic +2.
    expect(armorClassOf({ shield: [shield, "magic_item_shield_plus_2"] })).toBe(
      16,
    );
    expect(
      armorClassOf({
        armor: [chainMail, "magic_item_armor_plus_1"],
        shield: [shield, "magic_item_shield_plus_1"],
      }),
    ).toBe(20);
    expect(
      armorClassOf({ armor: [chainMail, "magic_item_mithral_armor"] }),
    ).toBe(16);
  });

  test("a +N Shield adds nothing for a character without Shield training", () => {
    const wizardWith = (loadout: MagicLoadout) =>
      requireSuccess(
        characterSheetArmorClass(magicLoadoutInput(loadout, "class_wizard")),
      );
    expect(
      wizardWith({ shield: ["equipment_shield", "magic_item_shield_plus_3"] }),
    ).toBe(wizardWith({}));
  });

  test("magic armor's facts keep the base armor's burdens beside its magic", () => {
    const facts = (loadout: MagicLoadout) =>
      characterSheetSelectedEquipmentFacts(magicLoadoutInput(loadout));
    const burdens = { strengthRequirement: 13, stealthDisadvantage: true };
    const chainMail = "armor_chain_mail";
    expect(facts({ armor: [chainMail, "magic_item_mithral_armor"] })).toEqual(
      Result.succeed({
        armor: {
          ...burdens,
          magic: {
            kind: "burdenReliefTemplate",
            templateUnitId: "magic_item_mithral_armor",
            variantId: "magic_item_mithral_armor",
          },
        },
      }),
    );
    expect(
      facts({ armor: [chainMail, "magic_item_adamantine_armor"] }),
    ).toEqual(
      Result.succeed({
        armor: {
          ...burdens,
          magic: {
            kind: "criticalHitSuppressionTemplate",
            templateUnitId: "magic_item_adamantine_armor",
            variantId: "magic_item_adamantine_armor",
          },
        },
      }),
    );
    expect(
      facts({
        armor: [chainMail, "magic_item_armor_plus_2"],
        shield: ["equipment_shield", "magic_item_shield_plus_3"],
      }),
    ).toEqual(
      Result.succeed({
        armor: {
          ...burdens,
          magic: {
            kind: "bonusTemplate",
            templateUnitId: "magic_item_armor_1_2_or_3",
            variantId: "magic_item_armor_plus_2",
            bonus: 2,
          },
        },
        shield: {
          magic: {
            kind: "bonusTemplate",
            templateUnitId: "magic_item_shield_1_2_or_3",
            variantId: "magic_item_shield_plus_3",
            bonus: 3,
          },
        },
      }),
    );
  });

  // A sheet built outside the loadout operation can hold any variant.
  test("refuses a variant that is unknown, doesn't apply or can't run", () => {
    const failureOf = (loadout: MagicLoadout, extraUnits?: UnitRecord[]) => {
      const { build } = magicLoadoutInput(loadout);
      const result = characterSheetArmorClassState({
        build,
        unitLibrary: unitCatalogWith(unitLibrary, extraUnits ?? []),
      });
      if (Result.isSuccess(result)) throw new Error("Expected a refusal.");
      return result.failure.message;
    };
    expect(
      failureOf({ armor: ["armor_chain_mail", "magic_item_armor_plus_9"] }),
    ).toBe(
      "Magic variant magic_item_armor_plus_9 on armor_chain_mail names no single magic template in the Unit catalog.",
    );
    expect(
      failureOf({ armor: ["armor_hide_armor", "magic_item_mithral_armor"] }),
    ).toBe(
      "Magic variant magic_item_mithral_armor of magic_item_mithral_armor doesn't apply to armor_hide_armor.",
    );
    // A Sentinel Shield whose Advantage is on another check, or only on one of
    // its two rolls.
    const [sentinel] = sentinelShieldInput.variants;
    assert(sentinel !== undefined);
    const { mechanics } = sentinel.magic;
    const [initiative, perception] = mechanics.grants;
    const refusedGrants = [
      [initiative],
      [
        initiative,
        {
          ...perception,
          skillFilter: { kind: "fixed", skills: ["insight"] },
        },
      ],
    ];
    for (const grants of refusedGrants)
      expect(
        failureOf({ shield: ["equipment_shield", "synthetic_shield"] }, [
          decodeUnitRecordSync({
            ...sentinelShieldInput,
            id: "synthetic_shield",
            variants: [
              {
                ...sentinel,
                id: "synthetic_shield",
                magic: {
                  ...sentinel.magic,
                  mechanics: { ...mechanics, grants },
                },
              },
            ],
          }),
        ]),
      ).toBe(
        "The mechanics of synthetic_shield variant synthetic_shield aren't supported on a Shield.",
      );
  });

  test("a Sentinel Shield keeps its Advantage beside an ordinary Shield's bonus", () => {
    const input = magicLoadoutInput({
      shield: ["equipment_shield", "magic_item_sentinel_shield"],
    });
    expect(characterSheetArmorClass(input)).toEqual(
      characterSheetArmorClass(
        magicLoadoutInput({ shield: ["equipment_shield"] }),
      ),
    );
    expect(characterSheetSelectedEquipmentFacts(input)).toEqual(
      Result.succeed({
        shield: {
          magic: {
            kind: "initiativePerceptionAdvantageTemplate",
            templateUnitId: "magic_item_sentinel_shield",
            variantId: "magic_item_sentinel_shield",
          },
        },
      }),
    );
  });

  test("magic armor and a magic Shield that require Attunement keep only their nonmagical benefits while unattuned", () => {
    const [plusOneArmor] = armorTemplateInput.variants;
    const attunedArmor = decodeUnitRecordSync({
      ...armorTemplateInput,
      id: "synthetic_attuned_armor",
      variants: [
        {
          ...plusOneArmor,
          id: "synthetic_attuned_armor",
          magic: {
            ...plusOneArmor?.magic,
            attunement: { requiresAttunement: true },
          },
        },
      ],
    });
    const loadout = {
      armor: ["armor_chain_mail", "synthetic_attuned_armor"],
      shield: ["equipment_shield", "synthetic_attuned_shield"],
    } as const satisfies MagicLoadout;
    const [plusOneShield] = shieldTemplateInput.variants;
    const attunedShield = decodeUnitRecordSync({
      ...shieldTemplateInput,
      id: "synthetic_attuned_shield",
      variants: [
        {
          ...plusOneShield,
          id: "synthetic_attuned_shield",
          magic: {
            ...plusOneShield?.magic,
            attunement: { requiresAttunement: true },
          },
        },
      ],
    });
    const armorAttunement = {
      kind: "catalogItem",
      itemId: equipmentItemIdForTest("armor", ...loadout.armor),
    } as const;
    const shieldAttunement = {
      kind: "catalogItem",
      itemId: equipmentItemIdForTest("shield", ...loadout.shield),
    } as const;
    const wearing = (
      attunements?: FixtureEquipment["attunements"],
    ): Parameters<typeof characterSheetArmorClass>[0] => {
      const { build } = magicLoadoutInput(loadout);
      return {
        build: {
          ...build,
          equipment: {
            ...build.equipment,
            ...(attunements === undefined ? {} : { attunements }),
          },
        },
        unitLibrary: unitCatalogWith(unitLibrary, [
          attunedArmor,
          attunedShield,
        ]),
      };
    };
    // Chain Mail's 16 and a Shield's normal +2.
    expect(characterSheetArmorClass(wearing())).toEqual(Result.succeed(18));
    expect(characterSheetArmorClass(wearing([armorAttunement]))).toEqual(
      Result.succeed(19),
    );
    expect(characterSheetArmorClass(wearing([shieldAttunement]))).toEqual(
      Result.succeed(19),
    );
    expect(
      characterSheetArmorClass(wearing([armorAttunement, shieldAttunement])),
    ).toEqual(Result.succeed(20));

    // Unattuned, each is still a magic item, and the armor keeps its burdens.
    expect(characterSheetSelectedEquipmentFacts(wearing())).toEqual(
      Result.succeed({
        armor: {
          strengthRequirement: 13,
          stealthDisadvantage: true,
          magic: {
            kind: "unattunedTemplate",
            templateUnitId: "synthetic_attuned_armor",
            variantId: "synthetic_attuned_armor",
          },
        },
        shield: {
          magic: {
            kind: "unattunedTemplate",
            templateUnitId: "synthetic_attuned_shield",
            variantId: "synthetic_attuned_shield",
          },
        },
      }),
    );
  });

  test("retains main-hand and off-hand weapon use in Armor Class state", () => {
    const state = requireSuccess(
      characterSheetArmorClassState({
        build: armorClassBuild({
          startingClass: "class_fighter",
          weapon: "weapon_longsword",
          offHandWeapon: "weapon_dagger",
        }),
        unitLibrary,
      }),
    );

    expect(state.leftHandUse).toBe("offWeapon");
    expect(state.rightHandUse).toBe("mainWeapon");
  });

  test.each([
    { grip: "one_handed", leftHandUse: "free" },
    { grip: "two_handed", leftHandUse: "mainWeapon" },
  ] as const)(
    "holds a $grip main weapon in the hands its grip uses",
    ({ grip, leftHandUse }) => {
      const state = requireSuccess(
        characterSheetArmorClassState({
          build: armorClassBuild({
            startingClass: "class_fighter",
            weapon: "weapon_longsword",
            weaponGrip: grip,
          }),
          unitLibrary,
        }),
      );

      expect(state.leftHandUse).toBe(leftHandUse);
      expect(state.rightHandUse).toBe("mainWeapon");
    },
  );

  test("projects Armor Class selected-reference qRoute through the public projection entrypoint", () => {
    const projection = requireSuccess(
      characterSheetArmorClassProjection({
        build: armorClassBuild({
          startingClass: "class_barbarian",
          advancements: ["class_monk"],
          shield: true,
        }),
        unitLibrary,
        baseChoice: {
          kind: "class_feature",
          unitId: authoredUnitId("barbarian_unarmored_defense"),
        },
      }),
    );

    expect(currentArmorClass(projection.state)).toBe(15);
    expect(projection.armorClass).toBe(15);
    expect(projection.qRoute).toEqual([
      {
        kind: "retainCharacterSheetSelectedReferences",
        subject: "selectedReferenceProjection",
        owner: "selectedReference",
      },
      {
        kind: "projectCharacterSheetFacts",
        subject: "armorClassProjection",
        owner: "buildProjection",
      },
    ]);
  });

  describe("worn magic items", () => {
    const cloak = ownedWornItem("cloak:one", "magic_item_cloak_of_protection");
    const ring = ownedWornItem("ring:one", "magic_item_ring_of_protection");
    const bracers = ownedWornItem(
      "bracers:one",
      "magic_item_bracers_of_defense",
    );

    /** Dexterity 14; every worn item is attuned unless told otherwise. */
    function armorClassWearing(
      items: readonly ReturnType<typeof ownedWornItem>[],
      loadout: MagicLoadout = {},
      attuned = true,
    ) {
      const { build } = magicLoadoutInput(loadout);
      const [first, ...rest] = items.map(({ instanceId }) => instanceId);
      const [firstAttuned, ...restAttuned] = items.map(({ instanceId }) =>
        attunedWornItem(instanceId),
      );
      return requireSuccess(
        characterSheetArmorClass({
          build: {
            ...build,
            equipment: {
              ...build.equipment,
              owned: [...build.equipment.owned, ...items],
              loadout: {
                ...build.equipment.loadout,
                ...(first === undefined ? {} : { wornItems: [first, ...rest] }),
              },
              ...(attuned && firstAttuned !== undefined
                ? { attunements: [firstAttuned, ...restAttuned] }
                : {}),
            },
          },
          unitLibrary,
        }),
      );
    }

    test("a Cloak and a Ring of Protection each add 1", () => {
      expect(armorClassWearing([])).toBe(12);
      expect(armorClassWearing([cloak])).toBe(13);
      expect(armorClassWearing([cloak, ring])).toBe(14);
      expect(armorClassWearing([cloak], { armor: ["armor_chain_mail"] })).toBe(
        17,
      );
    });

    test("Bracers of Defense add 2 only without armor and a Shield", () => {
      expect(armorClassWearing([bracers])).toBe(14);
      expect(
        armorClassWearing([bracers], { armor: ["armor_chain_mail"] }),
      ).toBe(16);
      expect(
        armorClassWearing([bracers], { shield: ["equipment_shield"] }),
      ).toBe(14);
    });

    test("they add nothing to a wearer who isn't attuned to them", () => {
      expect(armorClassWearing([cloak, ring, bracers], {}, false)).toBe(12);
    });

    // A sheet built outside the loadout operation can list any item.
    test("an item the character doesn't own has no Armor Class", () => {
      const { build } = magicLoadoutInput({});
      expect(
        characterSheetArmorClass({
          build: {
            ...build,
            equipment: {
              ...build.equipment,
              loadout: { wornItems: [cloak.instanceId] },
            },
          },
          unitLibrary,
        }),
      ).toMatchObject({
        failure: { message: "Worn item instance cloak:one is not owned." },
      });
    });
  });
});
