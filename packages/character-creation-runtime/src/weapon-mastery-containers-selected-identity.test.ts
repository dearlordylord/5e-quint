// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1D2-WEAPON-MASTERY-CONTAINERS fighter_weapon_mastery barbarian_weapon_mastery paladin_weapon_mastery ranger_weapon_mastery rogue_weapon_mastery
// KERNEL-COVERAGE: parity-witness CREATION.WEAPON_MASTERY.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.weapon-mastery-choice
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS fighter_weapon_mastery doFinalizeFighterWeaponMastery
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS barbarian_weapon_mastery doFinalizeBarbarianWeaponMastery
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS paladin_weapon_mastery doFinalizePaladinWeaponMastery
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS ranger_weapon_mastery doFinalizeRangerWeaponMastery
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS rogue_weapon_mastery doFinalizeRogueWeaponMastery
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type { AbilityScoreAssignment as RawAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  PHASE1_ALIGNMENT_OPTION_ID,
  PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
  PHASE1_SPECIES_ORC_UNIT_ID,
  SUPPORTED_LANGUAGE_OPTION_IDS,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  abilityScoreAssignment,
  characterBuildFeatureUnitIds,
  characterBuildUnitRefs,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitId,
  computeTotalLevel,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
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
import { supportedHoleOptionIds } from "./support-gates.ts";
import { soldierBackgroundFixtureOptionIds } from "./background-fixture.test-support.ts";

type WeaponMasteryContainerResult =
  | "init"
  | "fighterFinalized"
  | "barbarianFinalized"
  | "paladinFinalized"
  | "rangerFinalized"
  | "rogueFinalized";
type WeaponMasteryContainerFeatureUnitId = UnitRecord["id"];
type WeaponMasteryContainerClassUnitId = UnitRecord["id"];
type WeaponMasteryWeaponSelection =
  | readonly [UnitRecord["id"], UnitRecord["id"]]
  | readonly [UnitRecord["id"], UnitRecord["id"], UnitRecord["id"]];
type ChoiceCreationHole = Extract<CreationHole, { readonly kind: "choice" }>;
type AbilityScoreCreationHole = Extract<
  CreationHole,
  { readonly kind: "abilityScores" }
>;
type WeaponMasteryContainerProfile = {
  readonly classUnitId: WeaponMasteryContainerClassUnitId;
  readonly featureUnitId: WeaponMasteryContainerFeatureUnitId;
  readonly result: Exclude<WeaponMasteryContainerResult, "init">;
  readonly selectedWeaponUnitIds: WeaponMasteryWeaponSelection;
};
type PreferredOptionIdsBySource = Readonly<
  Record<string, readonly CreationChoiceOptionId[]>
>;
type WeaponMasteryContainerSelectedIdentityAction =
  keyof typeof weaponMasteryContainerSelectedIdentityActions;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly WeaponMasteryContainerSelectedIdentityAction[];
  readonly expected: WeaponMasteryContainerSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "L1D2-WEAPON-MASTERY-CONTAINERS";
  readonly unitId: WeaponMasteryContainerFeatureUnitId;
  readonly actions: readonly WeaponMasteryContainerSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const weaponMasteryContainerSelectedIdentityActions = {
  doFinalizeFighterWeaponMastery: () =>
    projectionForAction("doFinalizeFighterWeaponMastery"),
  doFinalizeBarbarianWeaponMastery: () =>
    projectionForAction("doFinalizeBarbarianWeaponMastery"),
  doFinalizePaladinWeaponMastery: () =>
    projectionForAction("doFinalizePaladinWeaponMastery"),
  doFinalizeRangerWeaponMastery: () =>
    projectionForAction("doFinalizeRangerWeaponMastery"),
  doFinalizeRogueWeaponMastery: () =>
    projectionForAction("doFinalizeRogueWeaponMastery"),
};
const featureUnitIdByAction = {
  doFinalizeFighterWeaponMastery: authoredUnitId("fighter_weapon_mastery"),
  doFinalizeBarbarianWeaponMastery: authoredUnitId("barbarian_weapon_mastery"),
  doFinalizePaladinWeaponMastery: authoredUnitId("paladin_weapon_mastery"),
  doFinalizeRangerWeaponMastery: authoredUnitId("ranger_weapon_mastery"),
  doFinalizeRogueWeaponMastery: authoredUnitId("rogue_weapon_mastery"),
} as const satisfies Record<
  WeaponMasteryContainerSelectedIdentityAction,
  WeaponMasteryContainerFeatureUnitId
>;

type WeaponMasteryContainerSelectedIdentityProjection = {
  readonly outcome: string;
  readonly featureUnitId: string;
  readonly classUnitId: string;
  readonly firstWeaponUnitId: string;
  readonly secondWeaponUnitId: string;
  readonly thirdWeaponUnitId: string;
  readonly selectedMasteryChoiceCount: number;
  readonly buildMasteryFeatureCount: number;
  readonly openHoleCount: number;
  readonly featureUnitRefPresent: boolean;
  readonly firstWeaponUnitRefPresent: boolean;
  readonly secondWeaponUnitRefPresent: boolean;
  readonly thirdWeaponUnitRefPresent: boolean;
  readonly totalLevel: number;
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation Weapon Mastery container selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const weaponMasteryContainerProfiles = [
  {
    classUnitId: authoredUnitId("class_fighter"),
    featureUnitId: authoredUnitId("fighter_weapon_mastery"),
    result: "fighterFinalized",
    selectedWeaponUnitIds: [
      authoredUnitId("weapon_longsword"),
      authoredUnitId("weapon_spear"),
      authoredUnitId("weapon_flail"),
    ],
  },
  {
    classUnitId: authoredUnitId("class_barbarian"),
    featureUnitId: authoredUnitId("barbarian_weapon_mastery"),
    result: "barbarianFinalized",
    selectedWeaponUnitIds: [
      authoredUnitId("weapon_longsword"),
      authoredUnitId("weapon_spear"),
    ],
  },
  {
    classUnitId: authoredUnitId("class_paladin"),
    featureUnitId: authoredUnitId("paladin_weapon_mastery"),
    result: "paladinFinalized",
    selectedWeaponUnitIds: [
      authoredUnitId("weapon_longsword"),
      authoredUnitId("weapon_spear"),
    ],
  },
  {
    classUnitId: authoredUnitId("class_ranger"),
    featureUnitId: authoredUnitId("ranger_weapon_mastery"),
    result: "rangerFinalized",
    selectedWeaponUnitIds: [
      authoredUnitId("weapon_longsword"),
      authoredUnitId("weapon_spear"),
    ],
  },
  {
    classUnitId: authoredUnitId("class_rogue"),
    featureUnitId: authoredUnitId("rogue_weapon_mastery"),
    result: "rogueFinalized",
    selectedWeaponUnitIds: [
      authoredUnitId("weapon_spear"),
      authoredUnitId("weapon_quarterstaff"),
    ],
  },
] as const satisfies ReadonlyArray<WeaponMasteryContainerProfile>;

const selectedUnitIdentityReplays = [
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("fighter_weapon_mastery"),
    actions: ["doFinalizeFighterWeaponMastery"],
    sequences: [
      {
        name: "fighter-finalizes-three-selected-weapon-mastery-refs",
        actions: ["doFinalizeFighterWeaponMastery"],
        expected: {
          outcome: "fighterFinalized",
          featureUnitId: "fighter_weapon_mastery",
          classUnitId: "class_fighter",
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_spear",
          thirdWeaponUnitId: "weapon_flail",
          selectedMasteryChoiceCount: 3,
          buildMasteryFeatureCount: 3,
          openHoleCount: 0,
          featureUnitRefPresent: true,
          firstWeaponUnitRefPresent: true,
          secondWeaponUnitRefPresent: true,
          thirdWeaponUnitRefPresent: true,
          totalLevel: 1,
        },
      },
    ],
  },
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("barbarian_weapon_mastery"),
    actions: ["doFinalizeBarbarianWeaponMastery"],
    sequences: [
      {
        name: "barbarian-finalizes-two-selected-melee-weapon-mastery-refs",
        actions: ["doFinalizeBarbarianWeaponMastery"],
        expected: {
          outcome: "barbarianFinalized",
          featureUnitId: "barbarian_weapon_mastery",
          classUnitId: "class_barbarian",
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_spear",
          thirdWeaponUnitId: "none",
          selectedMasteryChoiceCount: 2,
          buildMasteryFeatureCount: 2,
          openHoleCount: 0,
          featureUnitRefPresent: true,
          firstWeaponUnitRefPresent: true,
          secondWeaponUnitRefPresent: true,
          thirdWeaponUnitRefPresent: false,
          totalLevel: 1,
        },
      },
    ],
  },
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("paladin_weapon_mastery"),
    actions: ["doFinalizePaladinWeaponMastery"],
    sequences: [
      {
        name: "paladin-finalizes-two-selected-weapon-mastery-refs",
        actions: ["doFinalizePaladinWeaponMastery"],
        expected: {
          outcome: "paladinFinalized",
          featureUnitId: "paladin_weapon_mastery",
          classUnitId: "class_paladin",
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_spear",
          thirdWeaponUnitId: "none",
          selectedMasteryChoiceCount: 2,
          buildMasteryFeatureCount: 2,
          openHoleCount: 0,
          featureUnitRefPresent: true,
          firstWeaponUnitRefPresent: true,
          secondWeaponUnitRefPresent: true,
          thirdWeaponUnitRefPresent: false,
          totalLevel: 1,
        },
      },
    ],
  },
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("ranger_weapon_mastery"),
    actions: ["doFinalizeRangerWeaponMastery"],
    sequences: [
      {
        name: "ranger-finalizes-two-selected-weapon-mastery-refs",
        actions: ["doFinalizeRangerWeaponMastery"],
        expected: {
          outcome: "rangerFinalized",
          featureUnitId: "ranger_weapon_mastery",
          classUnitId: "class_ranger",
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_spear",
          thirdWeaponUnitId: "none",
          selectedMasteryChoiceCount: 2,
          buildMasteryFeatureCount: 2,
          openHoleCount: 0,
          featureUnitRefPresent: true,
          firstWeaponUnitRefPresent: true,
          secondWeaponUnitRefPresent: true,
          thirdWeaponUnitRefPresent: false,
          totalLevel: 1,
        },
      },
    ],
  },
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("rogue_weapon_mastery"),
    actions: ["doFinalizeRogueWeaponMastery"],
    sequences: [
      {
        name: "rogue-finalizes-two-selected-weapon-mastery-refs",
        actions: ["doFinalizeRogueWeaponMastery"],
        expected: {
          outcome: "rogueFinalized",
          featureUnitId: "rogue_weapon_mastery",
          classUnitId: "class_rogue",
          firstWeaponUnitId: "weapon_spear",
          secondWeaponUnitId: "weapon_quarterstaff",
          thirdWeaponUnitId: "none",
          selectedMasteryChoiceCount: 2,
          buildMasteryFeatureCount: 2,
          openHoleCount: 0,
          featureUnitRefPresent: true,
          firstWeaponUnitRefPresent: true,
          secondWeaponUnitRefPresent: true,
          thirdWeaponUnitRefPresent: false,
          totalLevel: 1,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Creation Weapon Mastery containers selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<WeaponMasteryContainerSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime:
          | WeaponMasteryContainerSelectedIdentityProjection
          | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = weaponMasteryContainerSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function projectionForAction(
  actionName: WeaponMasteryContainerSelectedIdentityAction,
): WeaponMasteryContainerSelectedIdentityProjection {
  return projectionForProfile(
    weaponMasteryProfile(featureUnitIdByAction[actionName]),
  );
}

function projectionForProfile(
  profile: WeaponMasteryContainerProfile,
): WeaponMasteryContainerSelectedIdentityProjection {
  const draft = completeSupportedWeaponMasteryDraft(profile);
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected ${profile.featureUnitId} selected identity draft to finalize, received ${JSON.stringify(finalized)}.`,
    );
  }
  const { build } = finalized;
  const weaponUnitIds = selectedBuildClassChoiceUnitIds(
    build,
    profile.featureUnitId,
  );
  const unitRefIds = characterBuildUnitRefs(build, unitLibrary).map(
    (ref) => ref.unitId,
  );
  const weaponRefPresent = (index: number): boolean => {
    const weaponUnitId = weaponUnitIds[index];
    return weaponUnitId !== undefined && unitRefIds.includes(weaponUnitId);
  };

  return {
    outcome: profile.result,
    featureUnitId: profile.featureUnitId,
    classUnitId: build.progression.startingClass,
    firstWeaponUnitId: weaponUnitIds[0] ?? "none",
    secondWeaponUnitId: weaponUnitIds[1] ?? "none",
    thirdWeaponUnitId: weaponUnitIds[2] ?? "none",
    selectedMasteryChoiceCount: selectedChoiceOptionIds(
      draft,
      profile.featureUnitId,
      WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
    ).length,
    buildMasteryFeatureCount: weaponUnitIds.length,
    openHoleCount: discoverCreationHoles({ draft, unitLibrary }).length,
    featureUnitRefPresent: characterBuildFeatureUnitIds(
      build,
      unitLibrary,
    ).includes(profile.featureUnitId),
    firstWeaponUnitRefPresent: weaponRefPresent(0),
    secondWeaponUnitRefPresent: weaponRefPresent(1),
    thirdWeaponUnitRefPresent: weaponRefPresent(2),
    totalLevel: computeTotalLevel(build.progression),
  };
}

function completeSupportedWeaponMasteryDraft(
  profile: WeaponMasteryContainerProfile,
): CharacterDraft {
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId(
      `weapon-mastery-container-selected-identity:${profile.featureUnitId}`,
    ),
  });
  const progression = levelOneProgression(profile.classUnitId);
  const preferredOptionIdsBySource =
    preferredWeaponMasteryOptionIdsBySource(profile);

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
            progression,
            preferredOptionIdsBySource,
          }),
        ),
      }),
    ).draft;
  }

  throw new Error(
    `${profile.featureUnitId} selected identity fixture still has holes after iterative fills: ${JSON.stringify(
      discoverCreationHoles({ draft, unitLibrary }).map((hole) => hole.holeId),
    )}`,
  );
}

function levelOneProgression(
  classId: WeaponMasteryContainerClassUnitId,
): CharacterProgression {
  return {
    startingClass: classUnitId(classId),
    advancements: [],
  };
}

function preferredWeaponMasteryOptionIdsBySource(
  profile: WeaponMasteryContainerProfile,
): PreferredOptionIdsBySource {
  return {
    [choiceSourceKey(profile.featureUnitId, WEAPON_MASTERY_OPTIONS_CHOICE_KEY)]:
      profile.selectedWeaponUnitIds.map(creationChoiceOptionId),
  };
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
      `No support-profile options for Weapon Mastery container selected identity hole ${hole.holeId}.`,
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
      `Not enough support-profile options for Weapon Mastery container selected identity hole ${hole.holeId}.`,
    );
  }

  return choiceFill(hole, selectedOptionIds);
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
    ] ?? soldierBackgroundFixtureOptionIds(source)
  );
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

function selectedChoiceOptionIds(
  draft: CharacterDraft,
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): readonly CreationChoiceOptionId[] {
  return draft.selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.unitId === unitId &&
    selection.source.choiceKey === choiceKey
      ? selection.options.map((option) => option.optionId)
      : [],
  );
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

function weaponMasteryProfile(
  featureUnitId: WeaponMasteryContainerFeatureUnitId,
): WeaponMasteryContainerProfile {
  const profile = weaponMasteryContainerProfiles.find(
    (candidate) => candidate.featureUnitId === featureUnitId,
  );
  if (profile === undefined) {
    throw new Error(
      `Unknown Weapon Mastery container selected identity Unit ${featureUnitId}.`,
    );
  }

  return profile;
}

function choiceSourceKey(unitId: string, choiceKey: UnitChoiceKey): string {
  return `${unitId}/${choiceKey}`;
}

function choiceFill(
  hole: ChoiceCreationHole,
  optionIds: readonly CreationChoiceOptionId[],
): CreationFill {
  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds,
  };
}

function acceptedBatch(
  result: CreationBatchFillResult,
): Extract<CreationBatchFillResult, { readonly tag: "accepted" }> {
  if (result.tag !== "accepted") {
    throw new Error(
      `Expected Weapon Mastery container selected identity fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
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
      "Weapon Mastery container selected identity Standard Array fixture must parse.",
    );
  }

  return parsed.success;
}
