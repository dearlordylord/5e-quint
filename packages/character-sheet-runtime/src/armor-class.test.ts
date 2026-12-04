// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.armor-class-base-formula
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV91B barbarian_unarmored_defense monk_unarmored_defense
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L13UG-A15 sorcerer_draconic_resilience
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { baseArmorClassValue } from "@dnd/shared-algebras/armor-class-algebra";
import { Option } from "effect";
import { describe, expect, test } from "vitest";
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
import { characterSheetSelectedArmorStrengthRequirement } from "./armor-class.ts";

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

  test("reads the worn armor's Strength requirement", () => {
    expect(
      characterSheetSelectedArmorStrengthRequirement({
        build: armorClassBuild({
          startingClass: "class_fighter",
          armor: "armor_chain_mail",
        }),
        unitLibrary,
      }),
    ).toEqual(Result.succeed(13));
    expect(
      characterSheetSelectedArmorStrengthRequirement({
        build: armorClassBuild({
          startingClass: "class_fighter",
          armor: "armor_leather",
        }),
        unitLibrary,
      }),
    ).toEqual(Result.succeed(undefined));
    expect(
      characterSheetSelectedArmorStrengthRequirement({
        build: armorClassBuild({ startingClass: "class_fighter" }),
        unitLibrary,
      }),
    ).toEqual(Result.succeed(undefined));
    expect(
      characterSheetSelectedArmorStrengthRequirement({
        build: armorClassBuild({
          startingClass: "class_fighter",
          armor: "synthetic_missing_armor",
        }),
        unitLibrary,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("Unknown Unit") },
    });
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
});
