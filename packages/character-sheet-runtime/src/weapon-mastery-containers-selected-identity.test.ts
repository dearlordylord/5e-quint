import { rebuildCharacterSheet } from "./sheet-lifecycle.ts";
import type { CharacterSheet, CharacterSheetInput } from "./sheet-types.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1D2-WEAPON-MASTERY-CONTAINERS paladin_weapon_mastery ranger_weapon_mastery rogue_weapon_mastery
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS paladin_weapon_mastery doSelectPaladinWeaponMastery doReselectPaladinWeaponMasteryOnLongRest
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS ranger_weapon_mastery doSelectRangerWeaponMastery doReselectRangerWeaponMasteryOnLongRest
// UNIT-IDENTITY-REPLAY: L1D2-WEAPON-MASTERY-CONTAINERS rogue_weapon_mastery doSelectRogueWeaponMastery doReselectRogueWeaponMasteryOnLongRest
// KERNEL-COVERAGE: parity-witness SHEET.WEAPON_MASTERY.RESELECTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.weapon-mastery-reselection
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import {
  abilityScoreAssignment,
  characterBuildFeatureUnitIds,
  classUnitId,
  copperPieceAmount,
  weaponMasteryChoiceProfileForFeature,
  type WeaponMasteryChoiceProfile,
} from "@dnd/character-creation-runtime";
import { Hp } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";

import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  characterSheetId,
  completeLongRest as completeLongRestCore,
  finishLongRest,
  startLongRest,
  type CharacterSheetLongRestInput,
  type CharacterSheetWeaponMasteryReselection,
} from "./index.ts";

type FixtureSheet = CharacterSheet<undefined>;
type FixtureBuild = CharacterSheetInput<undefined>["build"];

type WeaponMasteryContainerSelectedIdentityResult =
  | "paladinSelected"
  | "paladinReselected"
  | "rangerSelected"
  | "rangerReselected"
  | "rogueSelected"
  | "rogueReselected";
type WeaponMasteryContainerFeatureUnitId = UnitRecord["id"];
type WeaponMasteryContainerClassUnitId = UnitRecord["id"];
type WeaponMasteryWeaponPair = readonly [UnitRecord["id"], UnitRecord["id"]];
type WeaponMasteryContainerProfile = {
  readonly classUnitId: WeaponMasteryContainerClassUnitId;
  readonly featureUnitId: WeaponMasteryContainerFeatureUnitId;
  readonly selectedResult: WeaponMasteryContainerSelectedIdentityResult;
  readonly reselectedResult: WeaponMasteryContainerSelectedIdentityResult;
  readonly selectedWeaponUnitIds: WeaponMasteryWeaponPair;
  readonly reselectedWeaponUnitIds: WeaponMasteryWeaponPair;
};
type WeaponMasteryContainerSelectedIdentityProjection = {
  readonly outcome: WeaponMasteryContainerSelectedIdentityResult;
  readonly featureUnitId: string;
  readonly classUnitId: string;
  readonly firstWeaponUnitId: string;
  readonly secondWeaponUnitId: string;
  readonly choiceCount: number;
  readonly longRestChangeCount: number;
  readonly selectedWeaponCount: number;
  readonly changedChoiceCount: number;
  readonly firstWeaponEligible: boolean;
  readonly secondWeaponEligible: boolean;
  readonly featureUnitRefPresent: boolean;
  readonly accepted: boolean;
};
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
  doSelectPaladinWeaponMastery: () =>
    selectedWeaponMasteryProjection(PALADIN_WEAPON_MASTERY_PROFILE),
  doReselectPaladinWeaponMasteryOnLongRest: () =>
    reselectedWeaponMasteryProjection(PALADIN_WEAPON_MASTERY_PROFILE),
  doSelectRangerWeaponMastery: () =>
    selectedWeaponMasteryProjection(RANGER_WEAPON_MASTERY_PROFILE),
  doReselectRangerWeaponMasteryOnLongRest: () =>
    reselectedWeaponMasteryProjection(RANGER_WEAPON_MASTERY_PROFILE),
  doSelectRogueWeaponMastery: () =>
    selectedWeaponMasteryProjection(ROGUE_WEAPON_MASTERY_PROFILE),
  doReselectRogueWeaponMasteryOnLongRest: () =>
    reselectedWeaponMasteryProjection(ROGUE_WEAPON_MASTERY_PROFILE),
};

const PALADIN_WEAPON_MASTERY_PROFILE = {
  classUnitId: authoredUnitId("class_paladin"),
  featureUnitId: authoredUnitId("paladin_weapon_mastery"),
  selectedResult: "paladinSelected",
  reselectedResult: "paladinReselected",
  selectedWeaponUnitIds: [
    authoredUnitId("weapon_longsword"),
    authoredUnitId("weapon_dagger"),
  ],
  reselectedWeaponUnitIds: [
    authoredUnitId("weapon_spear"),
    authoredUnitId("weapon_flail"),
  ],
} as const satisfies WeaponMasteryContainerProfile;
const RANGER_WEAPON_MASTERY_PROFILE = {
  classUnitId: authoredUnitId("class_ranger"),
  featureUnitId: authoredUnitId("ranger_weapon_mastery"),
  selectedResult: "rangerSelected",
  reselectedResult: "rangerReselected",
  selectedWeaponUnitIds: [
    authoredUnitId("weapon_longsword"),
    authoredUnitId("weapon_dagger"),
  ],
  reselectedWeaponUnitIds: [
    authoredUnitId("weapon_spear"),
    authoredUnitId("weapon_flail"),
  ],
} as const satisfies WeaponMasteryContainerProfile;
const ROGUE_WEAPON_MASTERY_PROFILE = {
  classUnitId: authoredUnitId("class_rogue"),
  featureUnitId: authoredUnitId("rogue_weapon_mastery"),
  selectedResult: "rogueSelected",
  reselectedResult: "rogueReselected",
  selectedWeaponUnitIds: [
    authoredUnitId("weapon_dagger"),
    authoredUnitId("weapon_shortbow"),
  ],
  reselectedWeaponUnitIds: [
    authoredUnitId("weapon_spear"),
    authoredUnitId("weapon_shortsword"),
  ],
} as const satisfies WeaponMasteryContainerProfile;
const WEAPON_MASTERY_CONTAINER_PROFILES = [
  PALADIN_WEAPON_MASTERY_PROFILE,
  RANGER_WEAPON_MASTERY_PROFILE,
  ROGUE_WEAPON_MASTERY_PROFILE,
] as const satisfies ReadonlyArray<WeaponMasteryContainerProfile>;

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet Weapon Mastery container selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

function completeLongRest(
  input: Omit<CharacterSheetLongRestInput<undefined>, "completion"> & {
    readonly sheet: FixtureSheet;
  },
) {
  const { sheet, ...benefits } = input;
  const rest = requireSuccess(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  // Eight hours of 6-second rounds.
  expect(Number(rest.requiredRestTicks)).toBe(4_800);
  const completion = requireSuccess(
    finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
  );
  return completeLongRestCore({ ...benefits, completion });
}

const selectedUnitIdentityReplays = [
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("paladin_weapon_mastery"),
    actions: [
      "doSelectPaladinWeaponMastery",
      "doReselectPaladinWeaponMasteryOnLongRest",
    ],
    sequences: [
      {
        name: "paladin-projects-two-selected-proficient-weapon-mastery-choices",
        actions: ["doSelectPaladinWeaponMastery"],
        expected: {
          outcome: "paladinSelected",
          featureUnitId: "paladin_weapon_mastery",
          classUnitId: "class_paladin",
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_dagger",
          choiceCount: 2,
          longRestChangeCount: 2,
          selectedWeaponCount: 2,
          changedChoiceCount: 0,
          firstWeaponEligible: true,
          secondWeaponEligible: true,
          featureUnitRefPresent: true,
          accepted: true,
        },
      },
      {
        name: "paladin-long-rest-reselects-two-weapon-mastery-choices",
        actions: ["doReselectPaladinWeaponMasteryOnLongRest"],
        expected: {
          outcome: "paladinReselected",
          featureUnitId: "paladin_weapon_mastery",
          classUnitId: "class_paladin",
          firstWeaponUnitId: "weapon_spear",
          secondWeaponUnitId: "weapon_flail",
          choiceCount: 2,
          longRestChangeCount: 2,
          selectedWeaponCount: 2,
          changedChoiceCount: 2,
          firstWeaponEligible: true,
          secondWeaponEligible: true,
          featureUnitRefPresent: true,
          accepted: true,
        },
      },
    ],
  },
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("ranger_weapon_mastery"),
    actions: [
      "doSelectRangerWeaponMastery",
      "doReselectRangerWeaponMasteryOnLongRest",
    ],
    sequences: [
      {
        name: "ranger-projects-two-selected-proficient-weapon-mastery-choices",
        actions: ["doSelectRangerWeaponMastery"],
        expected: {
          outcome: "rangerSelected",
          featureUnitId: "ranger_weapon_mastery",
          classUnitId: "class_ranger",
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_dagger",
          choiceCount: 2,
          longRestChangeCount: 2,
          selectedWeaponCount: 2,
          changedChoiceCount: 0,
          firstWeaponEligible: true,
          secondWeaponEligible: true,
          featureUnitRefPresent: true,
          accepted: true,
        },
      },
      {
        name: "ranger-long-rest-reselects-two-weapon-mastery-choices",
        actions: ["doReselectRangerWeaponMasteryOnLongRest"],
        expected: {
          outcome: "rangerReselected",
          featureUnitId: "ranger_weapon_mastery",
          classUnitId: "class_ranger",
          firstWeaponUnitId: "weapon_spear",
          secondWeaponUnitId: "weapon_flail",
          choiceCount: 2,
          longRestChangeCount: 2,
          selectedWeaponCount: 2,
          changedChoiceCount: 2,
          firstWeaponEligible: true,
          secondWeaponEligible: true,
          featureUnitRefPresent: true,
          accepted: true,
        },
      },
    ],
  },
  {
    taskId: "L1D2-WEAPON-MASTERY-CONTAINERS",
    unitId: authoredUnitId("rogue_weapon_mastery"),
    actions: [
      "doSelectRogueWeaponMastery",
      "doReselectRogueWeaponMasteryOnLongRest",
    ],
    sequences: [
      {
        name: "rogue-projects-two-selected-proficient-weapon-mastery-choices",
        actions: ["doSelectRogueWeaponMastery"],
        expected: {
          outcome: "rogueSelected",
          featureUnitId: "rogue_weapon_mastery",
          classUnitId: "class_rogue",
          firstWeaponUnitId: "weapon_dagger",
          secondWeaponUnitId: "weapon_shortbow",
          choiceCount: 2,
          longRestChangeCount: 2,
          selectedWeaponCount: 2,
          changedChoiceCount: 0,
          firstWeaponEligible: true,
          secondWeaponEligible: true,
          featureUnitRefPresent: true,
          accepted: true,
        },
      },
      {
        name: "rogue-long-rest-reselects-two-weapon-mastery-choices",
        actions: ["doReselectRogueWeaponMasteryOnLongRest"],
        expected: {
          outcome: "rogueReselected",
          featureUnitId: "rogue_weapon_mastery",
          classUnitId: "class_rogue",
          firstWeaponUnitId: "weapon_spear",
          secondWeaponUnitId: "weapon_shortsword",
          choiceCount: 2,
          longRestChangeCount: 2,
          selectedWeaponCount: 2,
          changedChoiceCount: 2,
          firstWeaponEligible: true,
          secondWeaponEligible: true,
          featureUnitRefPresent: true,
          accepted: true,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet Weapon Mastery container selected identity replay", () => {
  it("audits Surface-derived eligibility and selected-ref sheet storage", () => {
    for (const profile of WEAPON_MASTERY_CONTAINER_PROFILES) {
      const sheet = weaponMasterySheet({
        classUnitId: authoredUnitId(profile.classUnitId),
        featureUnitId: authoredUnitId(profile.featureUnitId),
        selectedWeaponUnitIds: profile.selectedWeaponUnitIds,
      });
      const surfaceProfile = requireWeaponMasteryChoiceProfile(
        authoredUnitId(profile.featureUnitId),
      );

      expect(surfaceProfile.feature.id).toBe(profile.featureUnitId);
      expect(surfaceProfile.classRecord.id).toBe(profile.classUnitId);
      expect(surfaceProfile.choiceCount).toBe(2);
      expect(surfaceProfile.longRestChangeCount).toBe(2);
      expectProfileEligibleWeaponRefs(
        surfaceProfile,
        profile.selectedWeaponUnitIds,
      );
      expectNoSheetLocalWeaponMasteryState(sheet);
      expectSelectedWeaponPair(
        selectedClassChoiceUnitIds(
          sheet.build,
          authoredUnitId(profile.featureUnitId),
        ),
        profile.selectedWeaponUnitIds,
      );

      const rested = requireSuccess(
        completeLongRest({
          sheet,
          unitLibrary,
          weaponMasteryReselections: [
            {
              featureUnitId: authoredUnitId(profile.featureUnitId),
              selectedWeaponUnitIds: profile.reselectedWeaponUnitIds,
            },
          ],
        }),
      );

      expectProfileEligibleWeaponRefs(
        surfaceProfile,
        profile.reselectedWeaponUnitIds,
      );
      expectNoSheetLocalWeaponMasteryState(rested);
      expectSelectedWeaponPair(
        selectedClassChoiceUnitIds(
          rested.build,
          authoredUnitId(profile.featureUnitId),
        ),
        profile.reselectedWeaponUnitIds,
      );
    }
  });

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

function selectedWeaponMasteryProjection(
  profile: WeaponMasteryContainerProfile,
): WeaponMasteryContainerSelectedIdentityProjection {
  return weaponMasteryProjection({
    outcome: profile.selectedResult,
    sheet: weaponMasterySheet(profile),
    profile,
  });
}

function reselectedWeaponMasteryProjection(
  profile: WeaponMasteryContainerProfile,
): WeaponMasteryContainerSelectedIdentityProjection {
  const reselection = {
    featureUnitId: profile.featureUnitId,
    selectedWeaponUnitIds: profile.reselectedWeaponUnitIds,
  } satisfies CharacterSheetWeaponMasteryReselection;
  return weaponMasteryProjection({
    outcome: profile.reselectedResult,
    sheet: requireSuccess(
      completeLongRest({
        sheet: weaponMasterySheet(profile),
        unitLibrary,
        weaponMasteryReselections: [reselection],
      }),
    ),
    profile,
  });
}

function weaponMasteryProjection(input: {
  readonly outcome: WeaponMasteryContainerSelectedIdentityResult;
  readonly sheet: FixtureSheet;
  readonly profile: WeaponMasteryContainerProfile;
}): WeaponMasteryContainerSelectedIdentityProjection {
  const { build } = input.sheet;
  const { featureUnitId } = input.profile;
  const choiceProfile = requireWeaponMasteryChoiceProfile(featureUnitId);
  const weaponUnitIds = selectedClassChoiceUnitIds(build, featureUnitId);
  const eligible = (weaponUnitId: UnitRecord["id"] | undefined): boolean =>
    choiceProfile.eligibleWeapons.some((weapon) => weapon.id === weaponUnitId);

  return {
    outcome: input.outcome,
    featureUnitId: choiceProfile.feature.id,
    classUnitId: build.progression.startingClass,
    firstWeaponUnitId: weaponUnitIds[0] ?? "none",
    secondWeaponUnitId: weaponUnitIds[1] ?? "none",
    choiceCount: choiceProfile.choiceCount,
    longRestChangeCount: choiceProfile.longRestChangeCount,
    selectedWeaponCount: weaponUnitIds.length,
    changedChoiceCount: weaponUnitIds.filter(
      (unitId) =>
        !input.profile.selectedWeaponUnitIds.some(
          (selected) => selected === unitId,
        ),
    ).length,
    firstWeaponEligible: eligible(weaponUnitIds[0]),
    secondWeaponEligible: eligible(weaponUnitIds[1]),
    featureUnitRefPresent: characterBuildFeatureUnitIds(
      build,
      unitLibrary,
    ).includes(featureUnitId),
    accepted: true,
  };
}

function requireWeaponMasteryChoiceProfile(
  featureUnitId: WeaponMasteryContainerFeatureUnitId,
): WeaponMasteryChoiceProfile {
  const profile = weaponMasteryChoiceProfileForFeature({
    featureUnitId,
    unitLibrary,
  });
  if (profile === undefined) {
    throw new Error(
      `Expected ${featureUnitId} to be a Weapon Mastery choice feature.`,
    );
  }
  return profile;
}

function expectProfileEligibleWeaponRefs(
  profile: WeaponMasteryChoiceProfile,
  selectedWeaponUnitIds: WeaponMasteryWeaponPair,
): void {
  const eligibleWeaponUnitIds = new Set(
    profile.eligibleWeapons.map((weapon) => weapon.id),
  );
  for (const unitId of selectedWeaponUnitIds) {
    expect(
      eligibleWeaponUnitIds.has(unitId),
      `${unitId} must be admitted by the installed Surface Weapon Mastery profile ${profile.feature.id}.`,
    ).toBe(true);
  }
}

function expectNoSheetLocalWeaponMasteryState(sheet: FixtureSheet): void {
  expect(
    Object.keys(sheet).filter((key) => key.toLowerCase().includes("mastery")),
  ).toEqual([]);
}

function weaponMasterySheet(input: {
  readonly classUnitId: WeaponMasteryContainerClassUnitId;
  readonly featureUnitId: WeaponMasteryContainerFeatureUnitId;
  readonly selectedWeaponUnitIds: WeaponMasteryWeaponPair;
}): FixtureSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      companion: { tag: "none" },
      characterId: characterSheetId(
        `character:${input.featureUnitId}:selected-identity`,
      ),
      build: weaponMasteryBuild(input),
      currentHp: Hp(6),
      tempHp: Hp(2),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
}

function weaponMasteryBuild(input: {
  readonly classUnitId: WeaponMasteryContainerClassUnitId;
  readonly featureUnitId: WeaponMasteryContainerFeatureUnitId;
  readonly selectedWeaponUnitIds: WeaponMasteryWeaponPair;
}): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(input.classUnitId),
      advancements: [],
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment({
        str: 15,
        dex: 14,
        con: 13,
        int: 8,
        wis: 10,
        cha: 12,
      }),
    ),
    proficiencyChoices: [],
    features: input.selectedWeaponUnitIds.map((unitId) => ({
      kind: "selectedClassChoice" as const,
      selectedFromUnitId: input.featureUnitId,
      unitId,
    })),
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function selectedClassChoiceUnitIds(
  build: FixtureBuild,
  featureUnitId: WeaponMasteryContainerFeatureUnitId,
): readonly UnitRecord["id"][] {
  return build.features.flatMap((feature) =>
    feature.kind === "selectedClassChoice" &&
    feature.selectedFromUnitId === featureUnitId
      ? [feature.unitId]
      : [],
  );
}

function expectSelectedWeaponPair(
  actual: readonly UnitRecord["id"][],
  expected: WeaponMasteryWeaponPair,
): void {
  if (actual.length !== expected.length) {
    throw new Error(
      `Expected ${expected.length} selected Weapon Mastery choices, received ${actual.length}.`,
    );
  }
  for (const [index, unitId] of expected.entries()) {
    if (actual[index] !== unitId) {
      throw new Error(
        `Expected selected Weapon Mastery choice ${index} to equal ${unitId}, received ${actual[index]}.`,
      );
    }
  }
}

function requireSuccess<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const failure = result.failure;
  if (
    failure !== null &&
    typeof failure === "object" &&
    "message" in failure &&
    typeof failure.message === "string"
  ) {
    throw new Error(failure.message);
  }
  throw new Error(JSON.stringify(failure));
}
