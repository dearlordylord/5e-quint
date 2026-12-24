import { unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";

import {
  advanceCharacterBuildClassLevel,
  classUnitIdFromUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  warlockLevelGain,
  type CharacterBuild,
  type CharacterBuildWarlockPactMagicLevelGain,
} from "./index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  buildFor,
  listPreparedSpellGainForNextLevel,
  unitLibrary,
} from "./repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "./supported-progression-fill.test-support.ts";

function success<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

function classId(className: string) {
  return success(
    classUnitIdFromUnitId({
      unitLibrary,
      classUnitId: unitId(`class_${className}`),
    }),
  );
}

const optionIds = (ids: readonly string[]) => ids.map(creationChoiceOptionId);

export function fiendWarlockLevelTenBuildWithoutReactions(): CharacterBuild {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:rest-choice-warlock",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_warlock"), 8),
    standardArrayAssignment: {
      str: 8,
      dex: 14,
      con: 13,
      int: 10,
      wis: 12,
      cha: 15,
    },
    fixtureOptionIds: ({ choiceKey }) =>
      choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY
        ? optionIds(["feat_ability_score_improvement"])
        : choiceKey === CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY
          ? optionIds(["ability_score:cha:+2:max20"])
          : choiceKey === CLASS_PREPARED_SPELL_CHOICE_KEY
            ? optionIds([
                "charm_person",
                "hex",
                "hideous_laughter",
                "hold_person",
                "invisibility",
                "misty_step",
                "fly",
                "vampiric_touch",
                "blight",
              ])
            : choiceKey === CLASS_CANTRIP_CHOICE_KEY
              ? optionIds(["eldritch_blast", "chill_touch", "poison_spray"])
              : choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY
                ? optionIds([
                    "armor_of_shadows",
                    "eldritch_mind",
                    "devils_sight",
                    "fiendish_vigor",
                    "mask_of_many_faces",
                    "misty_visions",
                  ])
                : undefined,
  });
  const eight = finalizeCharacterDraft({ draft, unitLibrary });
  if (eight.tag !== "ready") throw new Error(JSON.stringify(eight));
  const gain = (
    build: CharacterBuild,
    pactMagic: CharacterBuildWarlockPactMagicLevelGain,
    gainedInvocations: readonly string[],
  ) =>
    success(
      advanceCharacterBuildClassLevel({
        build,
        unitLibrary,
        levelGain: success(
          warlockLevelGain({
            unitLibrary,
            classUnitId: classId("warlock"),
            hitPointRule: { tag: "fixedHigherLevelGain" },
            pactMagic,
            gainedInvocations: gainedInvocations.map((invocationId) => ({
              kind: "nonRepeatable" as const,
              invocationId,
            })),
          }),
        ),
      }),
    );
  // SRD 5.2.1 Warlock table (classes.md:8839-8858): a tenth prepared spell
  // and a seventh invocation at 9, a fourth cantrip at 10.
  const nine = gain(
    eight.build,
    { gainedCantrips: [], gainedPreparedSpells: [unitId("hold_monster")] },
    ["visions_of_distant_realms"],
  );
  return gain(
    nine,
    { gainedCantrips: [unitId("mage_hand")], gainedPreparedSpells: [] },
    [],
  );
}

export function landDruidLevelTenBuild(): CharacterBuild {
  const druid = classId("druid");
  const advance = (build: CharacterBuild) =>
    success(
      advanceCharacterBuildClassLevel({
        build,
        unitLibrary,
        levelGain: {
          tag: "classLevelGainWithListPreparedSpellcasting",
          classUnitId: druid,
          hitPointRule: { tag: "fixedHigherLevelGain" },
          preparedSpellcasting: listPreparedSpellGainForNextLevel({
            build,
            unitLibrary,
            classUnitId: druid,
          }),
        },
      }),
    );
  return advance(advance(buildFor("druid", 8)));
}
