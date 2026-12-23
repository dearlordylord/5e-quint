import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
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
  isSupportedClassPath,
  isSupportedProgression,
  speciesUnitIdsWithSupportedTraitChoices,
  supportedBackgroundUnitIds,
  supportedClassUnitIds,
  supportedEquipmentPurchaseChoiceCount,
  supportedLoadoutChoices,
  supportedHoleOptionIds,
  supportedCharacterProgressions,
  supportedPurchasableEquipmentUnitIds,
  supportedPurchasableEquipmentUnitIdsForClass,
  supportedSpeciesUnitIds,
  supportedUnitOptionIds,
  supportsCharacterBuildResourceUnitId,
  unitRefsForSupportedSelectedUnitChoice,
  unsupportedHoleSelectionOptionId,
} from "./support-gates.ts";

const DEFAULT_CLASS_FRONTIERS = [
  ["class_barbarian", 8],
  ["class_bard", 8],
  ["class_cleric", 8],
  ["class_druid", 8],
  ["class_fighter", 8],
  ["class_monk", 10],
  ["class_paladin", 8],
  ["class_ranger", 13],
  ["class_rogue", 10],
  ["class_sorcerer", 8],
  ["class_warlock", 8],
  ["class_wizard", 10],
] as const;
const supportedProgressions = supportedCharacterProgressions(
  CHARACTER_CREATION_SUPPORT_PROFILE,
);
const progressionCapabilities =
  CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities;

describe("character creation support-profile boundaries", () => {
  test.each(DEFAULT_CLASS_FRONTIERS)(
    "derives every %s progression through its level-%i capability frontier",
    (classId, throughClassLevel) => {
      const classUnit = classUnitId(authoredUnitId(classId));
      expect(
        supportedProgressions
          .filter((progression) =>
            progressionClassPath(progression).every(
              (unitId) => unitId === classId,
            ),
          )
          .map(computeTotalLevel),
      ).toEqual(
        Array.from({ length: throughClassLevel }, (_, index) => index + 1),
      );
      expect(
        isSupportedClassPath(
          [
            classUnit,
            ...Array.from({ length: throughClassLevel - 1 }, () => classUnit),
          ],
          progressionCapabilities,
        ),
      ).toBe(true);
      expect(
        isSupportedClassPath(
          [
            classUnit,
            ...Array.from({ length: throughClassLevel }, () => classUnit),
          ],
          progressionCapabilities,
        ),
      ).toBe(false);
    },
  );

  test("admits every inventory path with fixed or rolled programmatic Hit Points", () => {
    for (const progression of supportedProgressions) {
      const rolled: CharacterProgression = {
        ...progression,
        advancements: progression.advancements.map((entry) => ({
          ...entry,
          hitPointRule: {
            tag: "rolledHigherLevelGain",
            hitDieResult: DieRollResult(3),
          },
        })),
      };
      expect(
        isSupportedProgression(progression, CHARACTER_CREATION_SUPPORT_PROFILE),
      ).toBe(true);
      expect(
        isSupportedProgression(rolled, CHARACTER_CREATION_SUPPORT_PROFILE),
      ).toBe(true);
    }
  });

  test("admits exactly the supported ordered pairs and rejects longer mixed paths", () => {
    const classIds = DEFAULT_CLASS_FRONTIERS.map(([id]) =>
      classUnitId(authoredUnitId(id)),
    );
    const levelTwoPaths = supportedProgressions
      .filter((progression) => computeTotalLevel(progression) === 2)
      .map((progression) => progressionClassPath(progression));
    for (const startingClass of classIds) {
      for (const gainedClass of classIds) {
        const isSupported =
          startingClass === gainedClass ||
          startingClass === "class_fighter" ||
          (startingClass === "class_wizard" && gainedClass === "class_fighter");
        const classPath = [startingClass, gainedClass] as const;
        expect(isSupportedClassPath(classPath, progressionCapabilities)).toBe(
          isSupported,
        );
        expect(
          levelTwoPaths.some(
            ([starting, gained]) =>
              starting === startingClass && gained === gainedClass,
          ),
        ).toBe(isSupported);

        if (startingClass !== gainedClass) {
          expect(
            isSupportedClassPath(
              [startingClass, gainedClass, startingClass],
              progressionCapabilities,
            ),
          ).toBe(false);
        }
      }
    }
  });

  test("preserves the union of a custom profile's level frontiers and explicit gains", () => {
    const fighter = classUnitId(authoredUnitId("class_fighter"));
    expect(
      isSupportedClassPath([fighter, fighter], {
        singleClassLevelFrontiers: [],
        firstMulticlassLevelGains: [
          { startingClassUnitId: fighter, gainedClassUnitId: fighter },
        ],
      }),
    ).toBe(true);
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
