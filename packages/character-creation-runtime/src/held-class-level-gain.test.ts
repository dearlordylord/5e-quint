import {
  characterClassLevel,
  unitId,
  type ClassName,
} from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  advanceCharacterBuildClassLevel,
  creationChoiceOptionId,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
  type UnitChoiceKey,
} from "./index.ts";
import {
  classId,
  comparable,
  created,
} from "./new-class-level-gain.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { testUnitChoiceSourceKey } from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

type GainedChoice = NonNullable<
  CharacterBuildClassLevelGain["gainedChoices"]
>[number];
type StyledClass = Extract<ClassName, "paladin" | "ranger">;

const SPELLS = {
  paladin: ["bless", "command", "cure_wounds"],
  ranger: ["cure_wounds", "ensnaring_strike", "goodberry"],
} as const satisfies Record<StyledClass, readonly string[]>;

const unitChoice = (
  featureUnitId: string,
  choiceKey: UnitChoiceKey,
  ...optionIds: readonly string[]
): GainedChoice => ({
  kind: "unitChoice",
  featureUnitId: unitId(featureUnitId),
  choiceKey,
  optionIds: optionIds.map(creationChoiceOptionId),
});
const styleFeat = (
  className: StyledClass,
  feat: string,
): readonly GainedChoice[] => [
  unitChoice(
    `${className}_fighting_style`,
    `${className}_fighting_style`,
    "fighting_style_feat",
  ),
  {
    kind: "feat",
    featureUnitId: unitId(`${className}_fighting_style`),
    grantLevel: characterClassLevel(2),
    selectedFeatUnitId: unitId(feat),
  },
];
const styleCantrips = (
  className: StyledClass,
  option: string,
  ...cantrips: readonly string[]
): readonly GainedChoice[] => [
  unitChoice(
    `${className}_fighting_style`,
    `${className}_fighting_style`,
    option,
  ),
  unitChoice(
    `${className}_fighting_style`,
    CLASS_CANTRIP_CHOICE_KEY,
    ...cantrips,
  ),
];
const expertise = unitChoice(
  "ranger_deft_explorer",
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  "stealth",
);
const deftExplorer = [
  expertise,
  unitChoice(
    "ranger_deft_explorer",
    CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
    "Giant",
    "Orc",
  ),
];

function createdWith(
  className: StyledClass,
  level: 1 | 2,
  choices: readonly GainedChoice[] = [],
): CharacterBuild {
  return created(
    level === 1 ? [className] : [className, className],
    [className],
    Object.fromEntries([
      [
        testUnitChoiceSourceKey(
          classId(className),
          CLASS_PREPARED_SPELL_CHOICE_KEY,
        ),
        SPELLS[className].slice(0, level + 1).map(creationChoiceOptionId),
      ],
      [
        testUnitChoiceSourceKey(
          classId("ranger"),
          "class_skill_proficiency_choice",
        ),
        ["stealth", "survival", "perception"].map(creationChoiceOptionId),
      ],
      ...choices.flatMap((choice) =>
        choice.kind === "unitChoice"
          ? [
              [
                testUnitChoiceSourceKey(choice.featureUnitId, choice.choiceKey),
                choice.optionIds,
              ],
            ]
          : choice.kind === "feat"
            ? [
                [
                  testUnitChoiceSourceKey(
                    choice.featureUnitId,
                    CLASS_FEATURE_FEAT_CHOICE_KEY,
                  ),
                  [creationChoiceOptionId(choice.selectedFeatUnitId)],
                ],
              ]
            : [],
      ),
    ]),
  );
}

function gain(
  build: CharacterBuild,
  className: StyledClass,
  gainedPreparedSpells: readonly string[],
  [first, ...others]: readonly GainedChoice[],
) {
  return advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain: {
      tag: "classLevelGainWithListPreparedSpellcasting",
      classUnitId: classId(className),
      hitPointRule: { tag: "fixedHigherLevelGain" },
      preparedSpellcasting: {
        gainedPreparedSpells: gainedPreparedSpells.map(unitId),
      },
      ...(first === undefined ? {} : { gainedChoices: [first, ...others] }),
    },
  });
}

const secondLevel = (
  className: StyledClass,
  choices: readonly GainedChoice[],
) =>
  gain(
    createdWith(className, 1),
    className,
    SPELLS[className].slice(2),
    choices,
  );

// SRD 5.2.1 classes.md "Level 2: Fighting Style" (Paladin and Ranger) and
// "Level 2: Deft Explorer".
describe("a second level in Paladin or Ranger", () => {
  test.each([
    ["paladin", "Defense", styleFeat("paladin", "defense")],
    [
      "paladin",
      "Blessed Warrior",
      styleCantrips("paladin", "blessed_warrior", "guidance", "sacred_flame"),
    ],
    [
      "ranger",
      "Archery",
      [...deftExplorer, ...styleFeat("ranger", "feat_archery")],
    ],
    [
      "ranger",
      "Druidic Warrior",
      [
        ...deftExplorer,
        ...styleCantrips(
          "ranger",
          "druidic_warrior",
          "guidance",
          "starry_wisp",
        ),
      ],
    ],
  ] as const)(
    "a %s who gains it with %s is the character created with it, and restores",
    (className, _, choices) => {
      const after = Result.getOrThrow(secondLevel(className, choices));

      expect(comparable(after)).toEqual(
        comparable(createdWith(className, 2, choices)),
      );
      expect(
        restoreCharacterBuild({
          retained: Result.getOrThrow(
            retainCharacterBuild({ build: after, unitLibrary }),
          ),
          unitLibrary,
        }),
      ).toEqual(Result.succeed(after));
    },
  );

  test.each([
    ["paladin", [], ["paladin_fighting_style paladin_fighting_style"]],
    [
      "paladin",
      styleFeat("paladin", "defense").slice(0, 1),
      ["paladin_fighting_style class_feature_feat_choice"],
    ],
    [
      "paladin",
      styleCantrips("paladin", "blessed_warrior", "guidance"),
      [`paladin_fighting_style ${CLASS_CANTRIP_CHOICE_KEY} (choose 2)`],
    ],
    [
      "ranger",
      [expertise],
      [
        `ranger_deft_explorer ${CLASS_FEATURE_LANGUAGE_CHOICE_KEY} (choose 2)`,
        "ranger_fighting_style ranger_fighting_style",
      ],
    ],
  ] as const)(
    "a %s's gain that misses a choice names it (%#)",
    (className, choices, missing) => {
      const result = secondLevel(className, choices);

      expect(result).toMatchObject({
        failure: { code: "invalidClassLevelChoices" },
      });
      for (const choice of missing)
        expect(Result.isFailure(result) && result.failure.message).toContain(
          choice,
        );
    },
  );

  test("a language the Ranger knows isn't gained again", () => {
    const [known] = createdWith("ranger", 1).originLanguages;
    if (known === undefined) throw new Error("Expected an origin language.");

    expect(
      secondLevel("ranger", [
        expertise,
        unitChoice(
          "ranger_deft_explorer",
          CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
          "Giant",
          known,
        ),
        ...styleFeat("ranger", "defense"),
      ]),
    ).toMatchObject({
      failure: {
        code: "invalidClassLevelChoices",
        message: expect.stringContaining(CLASS_FEATURE_LANGUAGE_CHOICE_KEY),
      },
    });
  });

  test("a third level doesn't take the choice again", () => {
    const paladin = createdWith("paladin", 2, styleFeat("paladin", "defense"));

    expect(
      gain(
        paladin,
        "paladin",
        ["heroism"],
        [
          unitChoice(
            "class_paladin",
            "class_subclass_choice",
            "subclass_paladin_oath_of_devotion",
          ),
          ...styleCantrips(
            "paladin",
            "blessed_warrior",
            "guidance",
            "sacred_flame",
          ).slice(0, 1),
        ],
      ),
    ).toMatchObject({
      failure: {
        code: "invalidClassLevelChoices",
        message: "Every gained choice must come from level 3 in class_paladin.",
      },
    });
  });
});
