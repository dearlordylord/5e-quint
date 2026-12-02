import { Array, Match, Result } from "effect";
import {
  classLevelGainWithFightingStyleCantripReplacement,
  fighterLevelGainWithFightingStyleReplacement,
  sorcererLevelGain,
  warlockLevelGain,
  weaponMasteryLevelGain,
  type CharacterBuildChoiceGain,
  type CharacterBuildClassLevelGain,
} from "./character-build-advancement.ts";
import type { CharacterBuildClassLevelGainSchemaInput } from "./character-build-class-level-gain-schema.ts";
import type { CharacterClassLevelGainInputIssue } from "./character-development-types.ts";
import { classUnitIdFromUnitId } from "./character-progression-algebra.ts";
import {
  characterClassLevel,
  creationChoiceOptionId,
  type UnitCatalog,
} from "./types.ts";

export function resolveCharacterClassLevelGain(input: {
  readonly gain: CharacterBuildClassLevelGainSchemaInput;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildClassLevelGain,
  CharacterClassLevelGainInputIssue
> {
  const { gain, unitLibrary } = input;
  const classUnitId = classUnitIdFromUnitId({
    unitLibrary,
    classUnitId: gain.classUnitId,
  });
  if (Result.isFailure(classUnitId)) return Result.fail(classUnitId.failure);
  const common = {
    unitLibrary,
    classUnitId: classUnitId.success,
    hitPointRule: gain.hitPointRule,
  };
  const resolved = Match.value(gain).pipe(
    Match.when({ tag: "classLevelGain" }, ({ tag, hitPointRule }) =>
      Result.succeed({ tag, classUnitId: common.classUnitId, hitPointRule }),
    ),
    Match.when(
      { tag: "classLevelGainWithListPreparedSpellcasting" },
      ({ tag, hitPointRule, preparedSpellcasting }) =>
        Result.succeed({
          tag,
          classUnitId: common.classUnitId,
          hitPointRule,
          preparedSpellcasting,
        }),
    ),
    Match.when(
      { tag: "fighterLevelGainWithFightingStyleReplacement" },
      ({ replacement }) =>
        fighterLevelGainWithFightingStyleReplacement({
          ...common,
          selectedFeatUnitId: replacement.selectedFeatUnitId,
        }),
    ),
    Match.when(
      { tag: "classLevelGainWithFightingStyleCantripReplacement" },
      ({ replacement, preparedSpellcasting }) =>
        classLevelGainWithFightingStyleCantripReplacement({
          ...common,
          ...replacement,
          preparedSpellcasting,
        }),
    ),
    Match.when(
      { tag: "classLevelGainWithWeaponMasterySelection" },
      ({ weaponMastery }) =>
        weaponMasteryLevelGain({ ...common, ...weaponMastery }),
    ),
    Match.when(
      {
        tag: "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement",
      },
      ({ weaponMastery, fightingStyleReplacement }) =>
        weaponMasteryLevelGain({
          ...common,
          ...weaponMastery,
          fightingStyleReplacement,
        }),
    ),
    Match.when(
      { tag: "sorcererLevelGain" },
      ({ metamagic, preparedSpellcasting }) =>
        sorcererLevelGain({
          ...common,
          ...metamagic,
          ...(preparedSpellcasting === undefined
            ? {}
            : { preparedSpellcasting }),
        }),
    ),
    Match.when(
      { tag: "warlockLevelGain" },
      ({ pactMagic, eldritchInvocations }) =>
        warlockLevelGain({ ...common, pactMagic, ...eldritchInvocations }),
    ),
    Match.exhaustive,
  );
  return Result.map(resolved, (levelGain) => ({
    ...levelGain,
    ...(gain.gainedChoices === undefined
      ? {}
      : {
          gainedChoices: Array.map(
            gain.gainedChoices,
            resolveCharacterBuildChoiceGain,
          ),
        }),
  }));
}

function resolveCharacterBuildChoiceGain(
  choice: NonNullable<
    CharacterBuildClassLevelGainSchemaInput["gainedChoices"]
  >[number],
): CharacterBuildChoiceGain {
  return Match.value(choice).pipe(
    Match.when(
      { kind: "feat" },
      ({ abilityScoreIncreaseOptionId, ...feat }) => ({
        ...feat,
        grantLevel: characterClassLevel(feat.grantLevel),
        ...(abilityScoreIncreaseOptionId === undefined
          ? {}
          : {
              abilityScoreIncreaseOptionId: creationChoiceOptionId(
                abilityScoreIncreaseOptionId,
              ),
            }),
      }),
    ),
    Match.when({ kind: "unitChoice" }, (selection) => ({
      ...selection,
      optionIds: selection.optionIds.map(creationChoiceOptionId),
    })),
    Match.when({ kind: "preparedSpellAccess" }, (selection) => selection),
    Match.exhaustive,
  );
}
