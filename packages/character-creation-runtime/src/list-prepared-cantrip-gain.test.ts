import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  advanceCharacterBuildClassLevel,
  CharacterBuildClassLevelGainSchema,
  classUnitId,
  creationChoiceOptionId,
  decodeStoredCharacterBuild,
  finalizeCharacterDraft,
  resolveCharacterClassLevelGain,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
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

const levelFourGain = (
  levelThree: CharacterBuild,
  gainedCantrips: readonly string[],
): CharacterBuildClassLevelGain => ({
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
});

const advance = (
  levelThree: CharacterBuild,
  levelGain: CharacterBuildClassLevelGain,
) =>
  advanceCharacterBuildClassLevel({
    build: levelThree,
    unitLibrary,
    levelGain,
  });

const throughJson = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value));

describe("Cleric 4 by advancement learns the cantrip of the Cleric table", () => {
  test("a Thaumaturge learns one cantrip at 4 on top of its Divine Order one, as direct creation does", () => {
    const levelThree = thaumaturgeCleric(3);
    expect(clericCantrips(levelThree)).toEqual([
      "guidance",
      "resistance",
      "sacred_flame",
      "thaumaturgy",
    ]);
    const advanced = Result.getOrThrow(
      advance(levelThree, levelFourGain(levelThree, ["light"])),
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
  });

  test("a saved level gain keeps its cantrip through JSON", () => {
    const levelThree = thaumaturgeCleric(3);
    const advanced = Result.getOrThrow(
      advance(levelThree, levelFourGain(levelThree, ["light"])),
    );
    const saved = throughJson(
      Result.getOrThrow(retainCharacterBuild({ build: advanced, unitLibrary })),
    );
    expect(
      Result.getOrThrow(
        restoreCharacterBuild({
          retained: Result.getOrThrow(decodeStoredCharacterBuild(saved)),
          unitLibrary,
        }),
      ),
    ).toEqual(advanced);
  });

  test("a level gain sent as JSON keeps its cantrip", () => {
    const levelThree = thaumaturgeCleric(3);
    const sent = throughJson(levelFourGain(levelThree, ["light"]));
    const gain = Result.getOrThrow(
      resolveCharacterClassLevelGain({
        unitLibrary,
        gain: Schema.decodeUnknownSync(CharacterBuildClassLevelGainSchema)(
          sent,
        ),
      }),
    );
    expect(
      clericCantrips(Result.getOrThrow(advance(levelThree, gain))),
    ).toContain("light");
  });

  test("the Divine Order cantrip does not count as the one Cleric 4 learns", () => {
    const levelThree = thaumaturgeCleric(3);
    expect(advance(levelThree, levelFourGain(levelThree, []))).toMatchObject({
      _tag: "Failure",
      failure: {
        code: "invalidListPreparedCantripGainCount",
        classLevel: 4,
        expectedGains: 1,
        actualGains: 0,
        message:
          "Cantrips learned at Cleric level 4: 1. preparedSpellcasting.gainedCantrips names 0.",
      },
    });
  });
});
