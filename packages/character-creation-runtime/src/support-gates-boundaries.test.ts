import {
  characterClassLevel,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import { SUPPORTED_ABILITY_SCORE_METHODS } from "@dnd/shared-algebras/ability-score-algebra";
import { describe, expect, test } from "vitest";
import { DieRollResult } from "@dnd/shared/types";
import {
  classUnitId,
  computeTotalLevel,
  progressionClassPath,
  type CharacterProgression,
} from "./character-progression-types.ts";

import {
  choiceHole,
  draftSource,
  loadoutSource,
  unitSource,
} from "./hole-factories.ts";
import {
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_EQUIPMENT_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  creationChoiceOptionId,
  creationHoleId,
  exactChoiceCardinality,
  type CreationHole,
} from "./types.ts";
import {
  CHARACTER_CREATION_SUPPORT_PROFILE,
  finalizableSpeciesUnitIds,
  fixedProgressionForClassPath,
  isSupportedClassPath,
  isSupportedProgression,
  speciesUnitIdsWithSupportedTraitChoices,
  supportedBackgroundUnitIds,
  supportedClassUnitIds,
  supportedEquipmentPurchaseChoiceCount,
  supportedLoadoutChoices,
  supportedHoleOptionIds,
  supportedProgressionsThrough,
  supportedPurchasableEquipmentUnitIds,
  supportedPurchasableEquipmentUnitIdsForClass,
  supportedSpeciesUnitIds,
  supportedUnitOptionIds,
  supportsCharacterBuildResourceUnitId,
  unitRefsForSupportedSelectedUnitChoice,
  unsupportedHoleSelectionOptionId,
} from "./support-gates.ts";

const DEFAULT_CLASS_FRONTIERS = [
  ["class_barbarian", 10],
  ["class_bard", 10],
  ["class_cleric", 10],
  ["class_druid", 10],
  ["class_fighter", 10],
  ["class_monk", 10],
  ["class_paladin", 11],
  ["class_ranger", 13],
  ["class_rogue", 10],
  ["class_sorcerer", 10],
  ["class_warlock", 10],
  ["class_wizard", 10],
] as const;
const progressionCapabilities =
  CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities;
const testClassUnitId = (id: string) => classUnitId(authoredUnitId(id));
const levels = (id: string, count: number) =>
  Array.from({ length: count }, () => testClassUnitId(id));
const supportsClassLevels = (
  startingClass: string,
  higherLevelClasses: readonly ReturnType<typeof testClassUnitId>[],
) =>
  isSupportedClassPath(
    [testClassUnitId(startingClass), ...higherLevelClasses],
    progressionCapabilities,
  );

describe("character creation support-profile boundaries", () => {
  test.each(DEFAULT_CLASS_FRONTIERS)(
    "supports %s through level %i, alone or beside another class",
    (classId, throughClassLevel) => {
      const otherClass =
        classId === "class_fighter" ? "class_wizard" : "class_fighter";

      expect(
        supportsClassLevels(classId, levels(classId, throughClassLevel - 1)),
      ).toBe(true);
      expect(
        supportsClassLevels(classId, levels(classId, throughClassLevel)),
      ).toBe(false);
      expect(
        supportsClassLevels(otherClass, levels(classId, throughClassLevel)),
      ).toBe(true);
      expect(
        supportsClassLevels(otherClass, levels(classId, throughClassLevel + 1)),
      ).toBe(false);
    },
  );

  test("counts each class's levels in any order", () => {
    const alternating = Array.from({ length: 9 }, () => [
      testClassUnitId("class_wizard"),
      testClassUnitId("class_fighter"),
    ]).flat();

    // Fighter 10 / Wizard 9, then an eleventh Fighter level.
    expect(supportsClassLevels("class_fighter", alternating)).toBe(true);
    expect(
      supportsClassLevels("class_fighter", [
        ...alternating,
        testClassUnitId("class_fighter"),
      ]),
    ).toBe(false);
  });

  test("stops at character level 20", () => {
    const levelTwenty = [
      ...levels("class_ranger", 12),
      ...levels("class_rogue", 7),
    ];

    expect(supportsClassLevels("class_ranger", levelTwenty)).toBe(true);
    expect(
      supportsClassLevels("class_ranger", [
        ...levelTwenty,
        testClassUnitId("class_rogue"),
      ]),
    ).toBe(false);
  });

  test("refuses a class that the profile doesn't list", () => {
    const fighter = testClassUnitId("class_fighter");
    const wizard = testClassUnitId("class_wizard");
    const fighterOnly = {
      classLevelFrontiers: progressionCapabilities.classLevelFrontiers.filter(
        (frontier) => frontier.classUnitId === fighter,
      ),
    };

    expect(isSupportedClassPath([fighter, fighter], fighterOnly)).toBe(true);
    expect(isSupportedClassPath([fighter, wizard], fighterOnly)).toBe(false);
    expect(isSupportedClassPath([wizard, fighter], fighterOnly)).toBe(false);
  });

  test("lists every class path through a character level", () => {
    const classPaths = supportedProgressionsThrough(
      characterClassLevel(2),
      CHARACTER_CREATION_SUPPORT_PROFILE,
    ).map((progression) => progressionClassPath(progression));
    const classIds = DEFAULT_CLASS_FRONTIERS.map(([id]) => id);

    expect(classPaths).toEqual([
      ...classIds.map((id) => [id]),
      ...classIds.flatMap((starting) =>
        classIds.map((gained) => [starting, gained]),
      ),
    ]);
  });

  test("lists no class path past a class's own frontier", () => {
    const fighter = testClassUnitId("class_fighter");

    expect(
      supportedProgressionsThrough(characterClassLevel(4), {
        ...CHARACTER_CREATION_SUPPORT_PROFILE,
        progressionCapabilities: {
          classLevelFrontiers: [
            { classUnitId: fighter, throughClassLevel: characterClassLevel(2) },
          ],
        },
      }).map(computeTotalLevel),
    ).toEqual([1, 2]);
  });

  test("ignores Hit Point rules when it checks a class path", () => {
    const fixed = fixedProgressionForClassPath([
      testClassUnitId("class_fighter"),
      testClassUnitId("class_wizard"),
    ]);
    const rolled: CharacterProgression = {
      ...fixed,
      advancements: fixed.advancements.map((entry) => ({
        ...entry,
        hitPointRule: {
          tag: "rolledHigherLevelGain",
          hitDieResult: DieRollResult(3),
        },
      })),
    };

    for (const progression of [fixed, rolled]) {
      expect(
        isSupportedProgression(progression, CHARACTER_CREATION_SUPPORT_PROFILE),
      ).toBe(true);
    }
  });

  test("projects catalog admission sets from their single support-profile owners", () => {
    const supportedClasses = supportedClassUnitIds(
      CHARACTER_CREATION_SUPPORT_PROFILE,
    );

    expect(new Set(supportedClasses).size).toBe(supportedClasses.length);
    expect(supportedClasses).toContain(authoredUnitId("class_fighter"));
    expect(
      supportedBackgroundUnitIds(CHARACTER_CREATION_SUPPORT_PROFILE),
    ).toEqual(CHARACTER_CREATION_SUPPORT_PROFILE.backgroundUnitIds);
    expect(
      supportedPurchasableEquipmentUnitIds(CHARACTER_CREATION_SUPPORT_PROFILE),
    ).toEqual(CHARACTER_CREATION_SUPPORT_PROFILE.purchasableEquipmentUnitIds);
    expect(
      supportedEquipmentPurchaseChoiceCount(CHARACTER_CREATION_SUPPORT_PROFILE),
    ).toBe(3);
    expect(supportedLoadoutChoices(CHARACTER_CREATION_SUPPORT_PROFILE)).toEqual(
      CHARACTER_CREATION_SUPPORT_PROFILE.loadoutChoices,
    );

    expect(supportedSpeciesUnitIds()).toEqual(
      speciesUnitIdsWithSupportedTraitChoices(),
    );
    expect(finalizableSpeciesUnitIds()).toEqual(
      speciesUnitIdsWithSupportedTraitChoices(),
    );
  });

  test("selects class-scoped purchase and resource support", () => {
    const fighterUnitId = authoredUnitId("class_fighter");
    const paladinUnitId = authoredUnitId("class_paladin");
    const wizardUnitId = authoredUnitId("class_wizard");
    expect(
      supportedPurchasableEquipmentUnitIdsForClass(
        fighterUnitId,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toEqual(CHARACTER_CREATION_SUPPORT_PROFILE.purchasableEquipmentUnitIds);
    expect(
      supportedPurchasableEquipmentUnitIdsForClass(
        paladinUnitId,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toEqual(CHARACTER_CREATION_SUPPORT_PROFILE.purchasableEquipmentUnitIds);
    expect(
      supportedPurchasableEquipmentUnitIdsForClass(
        wizardUnitId,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).not.toEqual(
      CHARACTER_CREATION_SUPPORT_PROFILE.purchasableEquipmentUnitIds,
    );

    const supportedResourceUnitId =
      CHARACTER_CREATION_SUPPORT_PROFILE.characterBuildResourceUnitIds[0];
    if (supportedResourceUnitId === undefined) {
      throw new Error(
        "The support profile must admit a CharacterBuild resource.",
      );
    }
    expect(
      supportsCharacterBuildResourceUnitId(
        supportedResourceUnitId,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toBe(true);
    expect(
      supportsCharacterBuildResourceUnitId(
        authoredUnitId("synthetic_resource"),
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toBe(false);
  });

  test("distinguishes non-choice holes while admitting surfaced equipment choices", () => {
    const abilityScoreHole: CreationHole = {
      kind: "abilityScores",
      holeId: creationHoleId("cc:draft:draft.abilityScoreGeneration"),
      source: draftSource("draft.abilityScoreGeneration"),
      methods: SUPPORTED_ABILITY_SCORE_METHODS,
    };

    expect(
      supportedHoleOptionIds(
        abilityScoreHole,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toBeUndefined();
    expect(
      unsupportedHoleSelectionOptionId(
        abilityScoreHole,
        [],
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toBeUndefined();
    const surfacedEquipmentHole = choiceHole({
      source: unitSource(
        authoredUnitId("synthetic_class_with_item_bundle"),
        CLASS_EQUIPMENT_CHOICE_KEY,
      ),
      cardinality: exactChoiceCardinality(1),
      options: [
        {
          optionId: creationChoiceOptionId("option_a"),
          label: "Item bundle",
        },
        {
          optionId: creationChoiceOptionId("option_b"),
          label: "Coin grant",
        },
      ],
    });
    if (surfacedEquipmentHole?.kind !== "choice") {
      throw new Error("The surfaced equipment fixture must be a choice hole.");
    }
    expect(
      supportedHoleOptionIds(
        surfacedEquipmentHole,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toEqual(["option_a", "option_b"]);
    expect(
      unsupportedHoleSelectionOptionId(
        surfacedEquipmentHole,
        [creationChoiceOptionId("option_a")],
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toBeUndefined();

    const surfacedBackgroundEquipmentHole = choiceHole({
      source: unitSource(
        authoredUnitId("synthetic_background_with_item_bundle"),
        BACKGROUND_EQUIPMENT_CHOICE_KEY,
      ),
      cardinality: exactChoiceCardinality(1),
      options: surfacedEquipmentHole.options,
    });
    if (surfacedBackgroundEquipmentHole?.kind !== "choice") {
      throw new Error(
        "The surfaced background equipment fixture must be a choice hole.",
      );
    }
    expect(
      supportedHoleOptionIds(
        surfacedBackgroundEquipmentHole,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toEqual(["option_a", "option_b"]);

    const unsupportedLoadoutHole = choiceHole({
      source: loadoutSource(
        authoredUnitId("synthetic_unsupported_equipment"),
        "weapon",
      ),
      cardinality: exactChoiceCardinality(1),
      options: [
        {
          optionId: creationChoiceOptionId("synthetic_unsupported_equipment"),
          label: "Synthetic unsupported equipment",
        },
      ],
    });
    if (unsupportedLoadoutHole?.kind !== "choice") {
      throw new Error("The unsupported loadout fixture must be a choice hole.");
    }
    expect(
      supportedHoleOptionIds(
        unsupportedLoadoutHole,
        CHARACTER_CREATION_SUPPORT_PROFILE,
      ),
    ).toBeUndefined();

    expect(
      supportedUnitOptionIds(CLASS_FEATURE_FEAT_CHOICE_KEY, {
        ...CHARACTER_CREATION_SUPPORT_PROFILE,
        unitOptionIdsByChoiceKey: {},
      }),
    ).toEqual([]);

    const referencedUnitId = authoredUnitId("synthetic_referenced_unit");
    expect(
      unitRefsForSupportedSelectedUnitChoice(
        unitSource(
          authoredUnitId("synthetic_feature"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        ),
        [{}, { unitRef: { unitId: referencedUnitId } }],
      ),
    ).toEqual([referencedUnitId]);
  });
});
