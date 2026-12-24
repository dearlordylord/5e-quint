import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  advanceCharacterBuildClassLevel,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
} from "./index.ts";
import { CLASS_CANTRIP_CHOICE_KEY } from "./phase1-manifest.ts";
import {
  listPreparedSpellGainForNextLevel,
  unitLibrary,
} from "./repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";

const cleric = classUnitId(unitId("class_cleric"));
const divineOrder = unitId("cleric_divine_order");

function thaumaturgeCleric(level: number): CharacterBuild {
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:thaumaturge-cleric-${level}`,
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, cleric, level),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(divineOrder, "divine_order")]: [
          creationChoiceOptionId("thaumaturge"),
        ],
        [testUnitChoiceSourceKey(divineOrder, CLASS_CANTRIP_CHOICE_KEY)]: [
          creationChoiceOptionId("resistance"),
        ],
        [testUnitChoiceSourceKey(cleric, CLASS_CANTRIP_CHOICE_KEY)]: [
          "guidance",
          "sacred_flame",
          "thaumaturgy",
          "light",
        ].map(creationChoiceOptionId),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

const clericCantrips = (build: CharacterBuild) =>
  [
    ...(build.spellcasting?.sources.find(
      ({ sourceUnitId }) => sourceUnitId === cleric,
    )?.cantrips ?? []),
  ].sort();

const advanceToFour = (
  levelThree: CharacterBuild,
  gainedCantrips: readonly string[],
) =>
  advanceCharacterBuildClassLevel({
    build: levelThree,
    unitLibrary,
    levelGain: {
      tag: "classLevelGainWithListPreparedSpellcasting",
      classUnitId: cleric,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      gainedChoices: [
        {
          kind: "feat",
          featureUnitId: unitId("cleric_ability_score_improvement_l4"),
          grantLevel: characterClassLevel(4),
          selectedFeatUnitId: unitId("feat_ability_score_improvement"),
          abilityScoreIncreaseOptionId: creationChoiceOptionId(
            "ability_score:wis:+2:max20",
          ),
        },
      ],
      preparedSpellcasting: {
        ...listPreparedSpellGainForNextLevel({
          build: levelThree,
          unitLibrary,
          classUnitId: cleric,
        }),
        gainedCantrips: gainedCantrips.map(unitId),
      },
    },
  });

describe("Cleric 4 by advancement learns the cantrip of the Cleric table", () => {
  test("a Thaumaturge learns one cantrip at 4 on top of its Divine Order one, as direct creation does", () => {
    const levelThree = thaumaturgeCleric(3);
    expect(clericCantrips(levelThree)).toEqual([
      "guidance",
      "resistance",
      "sacred_flame",
      "thaumaturgy",
    ]);
    const advanced = Result.getOrThrow(advanceToFour(levelThree, ["light"]));
    const restored = Result.getOrThrow(
      restoreCharacterBuild({
        retained: Result.getOrThrow(
          retainCharacterBuild({ build: advanced, unitLibrary }),
        ),
        unitLibrary,
      }),
    );

    const direct = clericCantrips(thaumaturgeCleric(4));
    expect(direct).toEqual([
      "guidance",
      "light",
      "resistance",
      "sacred_flame",
      "thaumaturgy",
    ]);
    expect(clericCantrips(advanced)).toEqual(direct);
    expect(clericCantrips(restored)).toEqual(direct);
  });

  test("the Divine Order cantrip does not count as the one Cleric 4 learns", () => {
    expect(advanceToFour(thaumaturgeCleric(3), [])).toMatchObject({
      _tag: "Failure",
      failure: {
        code: "invalidListPreparedCantripGainCount",
        classLevel: 4,
        expectedGains: 1,
        actualGains: 0,
      },
    });
  });
});
