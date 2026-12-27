// KERNEL-COVERAGE: parity-witness CREATION.WEAPON_MASTERY.CLASS_LEVEL_ADVANCEMENT
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.weapon-mastery-level-gain
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type { AbilityScoreAssignment as RawAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import { parseCharacterProgressionShape } from "./character-progression-algebra.ts";
import {
  PHASE1_ALIGNMENT_OPTION_ID,
  PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
  PHASE1_SPECIES_ORC_UNIT_ID,
  SUPPORTED_LANGUAGE_OPTION_IDS,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  abilityScoreAssignment,
  advanceCharacterBuildClassLevel,
  computeTotalLevel,
  characterClassLevel,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitIdFromUnitId,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  weaponMasteryLevelGain,
  type AbilityScoreAssignment,
  type CharacterBuild,
  type CharacterDraft,
  type CharacterProgression,
  type CreationBatchFillResult,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
  type UnitChoiceKey,
} from "./index.ts";
import { progressionClassPath } from "./character-progression-types.ts";
import {
  oneLoadoutQuestionPerSlot,
  progressionFill,
} from "./supported-progression-fill.test-support.ts";
import { CLASS_FEATURE_PROFICIENCY_CHOICE_KEY } from "./phase1-manifest.ts";
import { supportedHoleOptionIds } from "./support-gates.ts";
import {
  weaponMasteryChoiceCountAtClassLevel,
  weaponMasteryChoiceProfileForFeature,
} from "./weapon-mastery.ts";
import { soldierBackgroundFixtureOptionIds } from "./background-fixture.test-support.ts";

type WeaponMasteryLevelGainResult =
  | "init"
  | "fighterLevelFourAccepted"
  | "barbarianLevelFourAccepted"
  | "fighterOverCountRejected"
  | "fighterDuplicateRejected";
const FIGHTER_CLASS_UNIT_ID = "class_fighter" as const;
const BARBARIAN_CLASS_UNIT_ID = "class_barbarian" as const;
const FIGHTER_WEAPON_MASTERY_UNIT_ID = "fighter_weapon_mastery" as const;
const BARBARIAN_WEAPON_MASTERY_UNIT_ID = "barbarian_weapon_mastery" as const;
const FIGHTER_LEVEL_THREE_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_spear"),
  authoredUnitId("weapon_flail"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const FIGHTER_LEVEL_FOUR_WEAPON_UNIT_IDS = [
  ...FIGHTER_LEVEL_THREE_WEAPON_UNIT_IDS,
  authoredUnitId("weapon_shortsword"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const FIGHTER_OVER_COUNT_WEAPON_UNIT_IDS = [
  ...FIGHTER_LEVEL_FOUR_WEAPON_UNIT_IDS,
  authoredUnitId("weapon_shortbow"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const FIGHTER_DUPLICATE_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_spear"),
  authoredUnitId("weapon_flail"),
  authoredUnitId("weapon_longsword"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const BARBARIAN_LEVEL_THREE_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_quarterstaff"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const BARBARIAN_LEVEL_FOUR_WEAPON_UNIT_IDS = [
  ...BARBARIAN_LEVEL_THREE_WEAPON_UNIT_IDS,
  authoredUnitId("weapon_spear"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
type WeaponMasteryLevelGainAction = keyof typeof weaponMasteryLevelGainActions;
type ChoiceCreationHole = Extract<CreationHole, { readonly kind: "choice" }>;
type AbilityScoreCreationHole = Extract<
  CreationHole,
  { readonly kind: "abilityScores" }
>;
type PreferredOptionIdsBySource = Readonly<
  Record<string, readonly CreationChoiceOptionId[]>
>;
type WeaponMasteryLevelGainProjection = {
  readonly outcome: string;
  readonly classUnitId: string;
  readonly featureUnitId: string;
  readonly currentClassLevel: number;
  readonly nextClassLevel: number;
  readonly currentChoiceCount: number;
  readonly nextChoiceCount: number | undefined;
  readonly requestedWeaponCount: number;
  readonly selectedWeaponCount: number;
  readonly gainCount: number;
  readonly firstWeaponUnitId: string;
  readonly secondWeaponUnitId: string;
  readonly thirdWeaponUnitId: string;
  readonly fourthWeaponUnitId: string;
  readonly accepted: boolean;
  readonly overCountRejected: boolean;
  readonly duplicateRejected: boolean;
  readonly rejectedWithoutStateChange: boolean;
};
type WeaponMasteryLevelGainReplaySequence = {
  readonly name: string;
  readonly actions: readonly WeaponMasteryLevelGainAction[];
  readonly expected: WeaponMasteryLevelGainProjection;
};
type WeaponMasteryLevelGainReplay = {
  readonly obligationId: "CREATION.WEAPON_MASTERY.CLASS_LEVEL_ADVANCEMENT";
  readonly actions: readonly WeaponMasteryLevelGainAction[];
  readonly sequences: readonly WeaponMasteryLevelGainReplaySequence[];
};

const weaponMasteryLevelGainActions = {
  doAcceptFighterLevelFourWeaponMasteryGain: fighterLevelFourAcceptedProjection,
  doAcceptBarbarianLevelFourWeaponMasteryGain:
    barbarianLevelFourAcceptedProjection,
  doRejectFighterOverCountWeaponMasteryGain: fighterOverCountRejectedProjection,
  doRejectFighterDuplicateWeaponMasteryGain: fighterDuplicateRejectedProjection,
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation Weapon Mastery level gain Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const weaponMasteryLevelGainReplays = [
  {
    obligationId: "CREATION.WEAPON_MASTERY.CLASS_LEVEL_ADVANCEMENT",
    actions: [
      "doAcceptFighterLevelFourWeaponMasteryGain",
      "doAcceptBarbarianLevelFourWeaponMasteryGain",
      "doRejectFighterOverCountWeaponMasteryGain",
      "doRejectFighterDuplicateWeaponMasteryGain",
    ],
    sequences: [
      {
        name: "fighter-level-four-adds-one-table-choice",
        actions: ["doAcceptFighterLevelFourWeaponMasteryGain"],
        expected: {
          outcome: "fighterLevelFourAccepted",
          classUnitId: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          currentClassLevel: 3,
          nextClassLevel: 4,
          currentChoiceCount: 3,
          nextChoiceCount: 4,
          requestedWeaponCount: 4,
          selectedWeaponCount: 4,
          gainCount: 1,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_spear",
          thirdWeaponUnitId: "weapon_flail",
          fourthWeaponUnitId: "weapon_shortsword",
          accepted: true,
          overCountRejected: false,
          duplicateRejected: false,
          rejectedWithoutStateChange: false,
        },
      },
      {
        name: "barbarian-level-four-adds-one-table-choice",
        actions: ["doAcceptBarbarianLevelFourWeaponMasteryGain"],
        expected: {
          outcome: "barbarianLevelFourAccepted",
          classUnitId: "class_barbarian",
          featureUnitId: "barbarian_weapon_mastery",
          currentClassLevel: 3,
          nextClassLevel: 4,
          currentChoiceCount: 2,
          nextChoiceCount: 3,
          requestedWeaponCount: 3,
          selectedWeaponCount: 3,
          gainCount: 1,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_quarterstaff",
          thirdWeaponUnitId: "weapon_spear",
          fourthWeaponUnitId: "none",
          accepted: true,
          overCountRejected: false,
          duplicateRejected: false,
          rejectedWithoutStateChange: false,
        },
      },
      {
        name: "fighter-level-four-rejects-over-count-without-state-change",
        actions: ["doRejectFighterOverCountWeaponMasteryGain"],
        expected: {
          outcome: "fighterOverCountRejected",
          classUnitId: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          currentClassLevel: 3,
          nextClassLevel: 4,
          currentChoiceCount: 3,
          nextChoiceCount: 4,
          requestedWeaponCount: 5,
          selectedWeaponCount: 3,
          gainCount: 0,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_spear",
          thirdWeaponUnitId: "weapon_flail",
          fourthWeaponUnitId: "none",
          accepted: false,
          overCountRejected: true,
          duplicateRejected: false,
          rejectedWithoutStateChange: true,
        },
      },
      {
        name: "fighter-level-four-rejects-duplicates-without-state-change",
        actions: ["doRejectFighterDuplicateWeaponMasteryGain"],
        expected: {
          outcome: "fighterDuplicateRejected",
          classUnitId: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          currentClassLevel: 3,
          nextClassLevel: 4,
          currentChoiceCount: 3,
          nextChoiceCount: 4,
          requestedWeaponCount: 4,
          selectedWeaponCount: 3,
          gainCount: 0,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_spear",
          thirdWeaponUnitId: "weapon_flail",
          fourthWeaponUnitId: "none",
          accepted: false,
          overCountRejected: false,
          duplicateRejected: true,
          rejectedWithoutStateChange: true,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<WeaponMasteryLevelGainReplay>;

describe("Character Creation Weapon Mastery level gain", () => {
  it("replays Weapon Mastery level-gain scenarios deterministically", () => {
    for (const replay of weaponMasteryLevelGainReplays) {
      const replayedActions = new Set<WeaponMasteryLevelGainAction>();

      for (const sequence of replay.sequences) {
        let runtime: WeaponMasteryLevelGainProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = weaponMasteryLevelGainActions[actionName]();
        }

        expect(runtime, `${replay.obligationId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function fighterLevelFourAcceptedProjection(): WeaponMasteryLevelGainProjection {
  return levelFourGainProjection({
    outcome: "fighterLevelFourAccepted",
    build: fighterLevelThreeBuild(),
    classUnitId: authoredUnitId(FIGHTER_CLASS_UNIT_ID),
    featureUnitId: authoredUnitId(FIGHTER_WEAPON_MASTERY_UNIT_ID),
    requestedWeaponUnitIds: FIGHTER_LEVEL_FOUR_WEAPON_UNIT_IDS,
  });
}

function barbarianLevelFourAcceptedProjection(): WeaponMasteryLevelGainProjection {
  return levelFourGainProjection({
    outcome: "barbarianLevelFourAccepted",
    build: barbarianLevelThreeBuild(),
    classUnitId: authoredUnitId(BARBARIAN_CLASS_UNIT_ID),
    featureUnitId: authoredUnitId(BARBARIAN_WEAPON_MASTERY_UNIT_ID),
    requestedWeaponUnitIds: BARBARIAN_LEVEL_FOUR_WEAPON_UNIT_IDS,
  });
}

function fighterOverCountRejectedProjection(): WeaponMasteryLevelGainProjection {
  return levelFourGainProjection({
    outcome: "fighterOverCountRejected",
    build: fighterLevelThreeBuild(),
    classUnitId: authoredUnitId(FIGHTER_CLASS_UNIT_ID),
    featureUnitId: authoredUnitId(FIGHTER_WEAPON_MASTERY_UNIT_ID),
    requestedWeaponUnitIds: FIGHTER_OVER_COUNT_WEAPON_UNIT_IDS,
    refusal: {
      code: "invalidWeaponMasterySelectionCount",
      classLevel: 4,
      featureUnitId: "fighter_weapon_mastery",
      expectedCount: 4,
      actualCount: 5,
      message:
        "Weapon Mastery level gain must leave the build with the table count for the new class level.",
    },
  });
}

function fighterDuplicateRejectedProjection(): WeaponMasteryLevelGainProjection {
  return levelFourGainProjection({
    outcome: "fighterDuplicateRejected",
    build: fighterLevelThreeBuild(),
    classUnitId: authoredUnitId(FIGHTER_CLASS_UNIT_ID),
    featureUnitId: authoredUnitId(FIGHTER_WEAPON_MASTERY_UNIT_ID),
    requestedWeaponUnitIds: FIGHTER_DUPLICATE_WEAPON_UNIT_IDS,
    refusal: {
      code: "duplicateWeaponMasterySelection",
      featureUnitId: "fighter_weapon_mastery",
      weaponUnitId: "weapon_longsword",
      message: "Weapon Mastery choices must not duplicate weapon Units.",
    },
  });
}

function levelFourGainProjection(input: {
  readonly outcome: WeaponMasteryLevelGainResult;
  readonly build: CharacterBuild;
  readonly classUnitId: UnitRecord["id"];
  readonly featureUnitId: UnitRecord["id"];
  readonly requestedWeaponUnitIds: readonly UnitRecord["id"][];
  readonly refusal?: Readonly<Record<string, unknown>>;
}): WeaponMasteryLevelGainProjection {
  const buildBefore = structuredClone(input.build);
  const result = advanceCharacterBuildClassLevel({
    build: input.build,
    unitLibrary,
    levelGain: weaponMasteryGain({
      classUnitId: input.classUnitId,
      featureUnitId: input.featureUnitId,
      selectedWeaponUnitIds: input.requestedWeaponUnitIds,
    }),
  });
  expect(Result.isFailure(result) ? result.failure : undefined).toEqual(
    input.refusal,
  );
  expect(input.build).toEqual(buildBefore);

  const build = Result.isSuccess(result) ? result.success : input.build;
  const refusalCode = Result.isFailure(result)
    ? result.failure.code
    : undefined;
  const currentWeaponUnitIds = selectedBuildClassChoiceUnitIds(
    input.build,
    input.featureUnitId,
  );
  const selectedWeaponUnitIds = selectedBuildClassChoiceUnitIds(
    build,
    input.featureUnitId,
  );
  const currentClassLevel = computeTotalLevel(input.build.progression);

  return {
    outcome: input.outcome,
    classUnitId: build.progression.startingClass,
    featureUnitId: input.featureUnitId,
    currentClassLevel,
    nextClassLevel: currentClassLevel + 1,
    currentChoiceCount: currentWeaponUnitIds.length,
    nextChoiceCount: tableChoiceCount(
      input.featureUnitId,
      currentClassLevel + 1,
    ),
    requestedWeaponCount: input.requestedWeaponUnitIds.length,
    selectedWeaponCount: selectedWeaponUnitIds.length,
    gainCount: selectedWeaponUnitIds.filter(
      (unitId) => !currentWeaponUnitIds.includes(unitId),
    ).length,
    firstWeaponUnitId: selectedWeaponUnitIds[0] ?? "none",
    secondWeaponUnitId: selectedWeaponUnitIds[1] ?? "none",
    thirdWeaponUnitId: selectedWeaponUnitIds[2] ?? "none",
    fourthWeaponUnitId: selectedWeaponUnitIds[3] ?? "none",
    accepted: Result.isSuccess(result),
    overCountRejected: refusalCode === "invalidWeaponMasterySelectionCount",
    duplicateRejected: refusalCode === "duplicateWeaponMasterySelection",
    rejectedWithoutStateChange: Result.isFailure(result),
  };
}

function tableChoiceCount(
  featureUnitId: UnitRecord["id"],
  classLevel: number,
): number | undefined {
  const profile = weaponMasteryChoiceProfileForFeature({
    featureUnitId,
    unitLibrary,
  });
  return profile === undefined
    ? undefined
    : weaponMasteryChoiceCountAtClassLevel(
        profile.feature.mechanics.choose,
        classLevel,
      );
}

function fighterLevelThreeBuild(): CharacterBuild {
  return finalizedBuild({
    draftId: "weapon-mastery-level-gain:fighter-3",
    classUnitId: authoredUnitId(FIGHTER_CLASS_UNIT_ID),
    classLevel: 3,
    featureUnitId: authoredUnitId(FIGHTER_WEAPON_MASTERY_UNIT_ID),
    selectedWeaponUnitIds: FIGHTER_LEVEL_THREE_WEAPON_UNIT_IDS,
  });
}

function barbarianLevelThreeBuild(): CharacterBuild {
  return finalizedBuild({
    draftId: "weapon-mastery-level-gain:barbarian-3",
    classUnitId: authoredUnitId(BARBARIAN_CLASS_UNIT_ID),
    classLevel: 3,
    featureUnitId: authoredUnitId(BARBARIAN_WEAPON_MASTERY_UNIT_ID),
    selectedWeaponUnitIds: BARBARIAN_LEVEL_THREE_WEAPON_UNIT_IDS,
  });
}

function finalizedBuild(input: {
  readonly draftId: string;
  readonly classUnitId: UnitRecord["id"];
  readonly classLevel: number;
  readonly featureUnitId: UnitRecord["id"];
  readonly selectedWeaponUnitIds: readonly UnitRecord["id"][];
}): CharacterBuild {
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: input.draftId,
      progression: testProgression(input.classUnitId, input.classLevel),
      preferredOptionIdsBySource: {
        [choiceSourceKey(
          input.featureUnitId,
          WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
        )]: input.selectedWeaponUnitIds.map(creationChoiceOptionId),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected Weapon Mastery level gain build fixture to finalize, received ${JSON.stringify(finalized)}.`,
    );
  }
  const selectedWeaponUnitIds = selectedBuildClassChoiceUnitIds(
    finalized.build,
    input.featureUnitId,
  );
  if (!sameUnitList(selectedWeaponUnitIds, input.selectedWeaponUnitIds)) {
    throw new Error(
      `Expected ${input.featureUnitId} selected weapon refs ${input.selectedWeaponUnitIds.join(",")}, received ${selectedWeaponUnitIds.join(",")}.`,
    );
  }

  return finalized.build;
}

function weaponMasteryGain(input: {
  readonly classUnitId: UnitRecord["id"];
  readonly featureUnitId: UnitRecord["id"];
  readonly selectedWeaponUnitIds: readonly UnitRecord["id"][];
}) {
  const gain = expectRight(
    weaponMasteryLevelGain({
      unitLibrary,
      classUnitId: testClassUnitId(input.classUnitId),
      hitPointRule: { tag: "fixedHigherLevelGain" },
      featureUnitId: input.featureUnitId,
      selectedWeaponUnitIds: input.selectedWeaponUnitIds,
    }),
  );
  const asiUnitId =
    input.classUnitId === FIGHTER_CLASS_UNIT_ID
      ? "fighter_ability_score_improvement_l4"
      : "barbarian_ability_score_improvement_l4";
  return {
    ...gain,
    gainedChoices: [
      {
        kind: "feat",
        featureUnitId: authoredUnitId(asiUnitId),
        grantLevel: characterClassLevel(4),
        selectedFeatUnitId: authoredUnitId("feat_ability_score_improvement"),
        abilityScoreIncreaseOptionId: creationChoiceOptionId(
          "ability_score:con:+2:max20",
        ),
      },
    ],
  } satisfies Parameters<
    typeof advanceCharacterBuildClassLevel
  >[0]["levelGain"];
}

function completeSupportedProgressionDraft(input: {
  readonly draftId: string;
  readonly progression: CharacterProgression;
  readonly preferredOptionIdsBySource: PreferredOptionIdsBySource;
}): CharacterDraft {
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId(input.draftId),
  });

  for (let pass = 0; pass < 8; pass += 1) {
    const holes = discoverCreationHoles({ draft, unitLibrary });
    if (holes.length === 0) {
      return draft;
    }

    draft = acceptedBatch(
      fillCreationHoles({
        draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: oneLoadoutQuestionPerSlot(holes).map((hole) =>
          supportProfileFillForHole({
            hole,
            progression: input.progression,
            preferredOptionIdsBySource: input.preferredOptionIdsBySource,
          }),
        ),
      }),
    ).draft;
  }

  throw new Error(
    `Weapon Mastery level gain fixture still has holes after iterative fills: ${JSON.stringify(
      discoverCreationHoles({ draft, unitLibrary }).map((hole) => hole.holeId),
    )}`,
  );
}

function supportProfileFillForHole(input: {
  readonly hole: CreationHole;
  readonly progression: CharacterProgression;
  readonly preferredOptionIdsBySource: PreferredOptionIdsBySource;
}): CreationFill {
  const hole = input.hole;
  if (hole.kind === "progression") {
    return progressionFill(progressionClassPath(input.progression));
  }
  if (hole.kind === "abilityScores") {
    return abilityScoreFill(hole);
  }

  const supportedOptionIds = supportedHoleOptionIds(hole);
  if (supportedOptionIds === undefined) {
    throw new Error(
      `No support-profile options for Weapon Mastery level gain hole ${hole.holeId}.`,
    );
  }
  const holeOptionIdSet = new Set(
    hole.options.map((option) => option.optionId),
  );
  const supportedOptionIdSet = new Set(supportedOptionIds);
  const preferredOptionIds = preferredOptionIdsForHole({
    hole,
    preferredOptionIdsBySource: input.preferredOptionIdsBySource,
  });
  const defaultOptionIds = hole.options.map((option) => option.optionId);
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === "equipment_purchase"
  ) {
    return {
      kind: "choice",
      holeId: hole.holeId,
      optionIds: [creationChoiceOptionId("weapon_quarterstaff")],
    };
  }
  const selectedOptionIds = (preferredOptionIds ?? defaultOptionIds)
    .filter((optionId) => holeOptionIdSet.has(optionId))
    .filter((optionId) => supportedOptionIdSet.has(optionId))
    .slice(0, choiceCardinalityBounds(hole.cardinality).max);
  if (
    selectedOptionIds.length < choiceCardinalityBounds(hole.cardinality).max
  ) {
    throw new Error(
      `Not enough support-profile options for Weapon Mastery level gain hole ${hole.holeId}.`,
    );
  }

  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds: selectedOptionIds,
  };
}

function preferredOptionIdsForHole(input: {
  readonly hole: ChoiceCreationHole;
  readonly preferredOptionIdsBySource: PreferredOptionIdsBySource;
}): readonly CreationChoiceOptionId[] | undefined {
  const source = input.hole.source;
  if (source.tag === "draft" && source.path === "draft.background") {
    return [creationChoiceOptionId(PHASE1_BACKGROUND_SOLDIER_UNIT_ID)];
  }
  if (source.tag === "draft" && source.path === "draft.species") {
    return [creationChoiceOptionId(PHASE1_SPECIES_ORC_UNIT_ID)];
  }
  if (source.tag === "draft" && source.path === "draft.languages") {
    return SUPPORTED_LANGUAGE_OPTION_IDS;
  }
  if (source.tag === "draft" && source.path === "draft.alignment") {
    return [PHASE1_ALIGNMENT_OPTION_ID];
  }
  if (source.tag !== "unitChoice") {
    return undefined;
  }

  return (
    input.preferredOptionIdsBySource[
      choiceSourceKey(source.unitId, source.choiceKey)
    ] ?? manifestFixtureOptionIds(source)
  );
}

function manifestFixtureOptionIds(source: {
  readonly unitId: UnitRecord["id"];
  readonly choiceKey: UnitChoiceKey;
}): readonly CreationChoiceOptionId[] | undefined {
  if (
    source.unitId === "barbarian_primal_knowledge" &&
    source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY
  ) {
    return [creationChoiceOptionId("nature")];
  }

  return soldierBackgroundFixtureOptionIds(source);
}

function abilityScoreFill(hole: AbilityScoreCreationHole): CreationFill {
  return {
    kind: "abilityScores",
    holeId: hole.holeId,
    method: "standardArray",
    value: testAbilityScoreAssignment({
      str: 15,
      dex: 14,
      con: 13,
      int: 8,
      wis: 10,
      cha: 12,
    }),
  };
}

function testProgression(
  classUnitId: UnitRecord["id"],
  classLevel: number,
): CharacterProgression {
  const parsedClassUnitId = testClassUnitId(classUnitId);
  const result = parseCharacterProgressionShape({
    startingClass: parsedClassUnitId,
    advancements: Array.from({ length: classLevel - 1 }, () => ({
      classUnitId: parsedClassUnitId,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
    })),
  });
  if (Result.isFailure(result)) {
    throw new Error(
      `Invalid Weapon Mastery level gain progression: ${JSON.stringify(result.failure)}`,
    );
  }

  return result.success;
}

function selectedBuildClassChoiceUnitIds(
  build: CharacterBuild,
  selectedFromUnitId: UnitRecord["id"],
): readonly UnitRecord["id"][] {
  return build.features.flatMap((feature) =>
    feature.kind === "selectedClassChoice" &&
    feature.selectedFromUnitId === selectedFromUnitId
      ? [feature.unitId]
      : [],
  );
}

function expectRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) {
    throw new Error(
      `Expected Result.succeed, received ${JSON.stringify(result.failure)}.`,
    );
  }
  expect(Result.isSuccess(result)).toBe(true);

  return result.success;
}

function testClassUnitId(classUnitId: UnitRecord["id"]) {
  return expectRight(classUnitIdFromUnitId({ unitLibrary, classUnitId }));
}

function choiceSourceKey(unitId: string, choiceKey: UnitChoiceKey): string {
  return `${unitId}/${choiceKey}`;
}

function acceptedBatch(
  result: CreationBatchFillResult,
): Extract<CreationBatchFillResult, { readonly tag: "accepted" }> {
  if (result.tag !== "accepted") {
    throw new Error(
      `Expected Weapon Mastery level gain fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
    );
  }

  return result;
}

function testAbilityScoreAssignment(
  scores: RawAbilityScoreAssignment,
): AbilityScoreAssignment {
  const parsed = abilityScoreAssignment(scores);
  if (Result.isFailure(parsed)) {
    throw new Error(
      "Weapon Mastery level gain Standard Array fixture must parse.",
    );
  }

  return parsed.success;
}

function sameUnitList(
  left: readonly UnitRecord["id"][],
  right: readonly UnitRecord["id"][],
): boolean {
  return (
    left.length === right.length &&
    left.every((unitId, index) => unitId === right[index])
  );
}
