// KERNEL-COVERAGE: parity-witness SHEET.WEAPON_MASTERY.CLASS_LEVEL_RESELECTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.weapon-mastery-class-level-reselection
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import {
  weaponMasteryChoiceProfileForFeature,
  weaponMasteryChoiceProfileForProgression,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Option } from "effect";
import { describe, expect, it } from "vitest";

import {
  Result,
  Hp,
  authoredNonEmptyUnitIds,
  characterSheetId,
  completeLongRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
  selectedClassChoiceUnitIds,
  unitLibrary,
  weaponMasteryBuild,
  type CharacterSheet,
} from "./test-support.test-support.ts";

type WeaponMasteryClassLevelReselectionResult =
  | "init"
  | "fighterLevelFourOneChangeAccepted"
  | "barbarianLevelFourOneChangeAccepted"
  | "fighterLevelFourUnchangedPreserved"
  | "fighterLevelFourTooManyChangesRejected";
const FIGHTER_CLASS_UNIT_ID = "class_fighter" as const;
const BARBARIAN_CLASS_UNIT_ID = "class_barbarian" as const;
const FIGHTER_WEAPON_MASTERY_UNIT_ID = "fighter_weapon_mastery" as const;
const BARBARIAN_WEAPON_MASTERY_UNIT_ID = "barbarian_weapon_mastery" as const;
const FIGHTER_LEVEL_FOUR_CURRENT_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_dagger"),
  authoredUnitId("weapon_spear"),
  authoredUnitId("weapon_shortbow"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const FIGHTER_LEVEL_FOUR_ONE_CHANGE_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_dagger"),
  authoredUnitId("weapon_spear"),
  authoredUnitId("weapon_flail"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const FIGHTER_LEVEL_FOUR_TOO_MANY_CHANGES_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_dagger"),
  authoredUnitId("weapon_shortsword"),
  authoredUnitId("weapon_flail"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const BARBARIAN_LEVEL_FOUR_CURRENT_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_dagger"),
  authoredUnitId("weapon_spear"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const BARBARIAN_LEVEL_FOUR_ONE_CHANGE_WEAPON_UNIT_IDS = [
  authoredUnitId("weapon_longsword"),
  authoredUnitId("weapon_dagger"),
  authoredUnitId("weapon_flail"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;

type WeaponMasteryClassUnitId =
  | typeof FIGHTER_CLASS_UNIT_ID
  | typeof BARBARIAN_CLASS_UNIT_ID;
type WeaponMasteryFeatureUnitId =
  | typeof FIGHTER_WEAPON_MASTERY_UNIT_ID
  | typeof BARBARIAN_WEAPON_MASTERY_UNIT_ID;
type WeaponMasterySelectedWeaponUnitIds = readonly [
  UnitRecord["id"],
  ...UnitRecord["id"][],
];
type WeaponMasteryClassLevelReselectionAction =
  keyof typeof weaponMasteryClassLevelReselectionActions;
type WeaponMasteryClassLevelReselectionProfile = {
  readonly classUnitId: WeaponMasteryClassUnitId;
  readonly featureUnitId: WeaponMasteryFeatureUnitId;
  readonly currentWeaponUnitIds: WeaponMasterySelectedWeaponUnitIds;
  readonly requestedWeaponUnitIds: WeaponMasterySelectedWeaponUnitIds;
};
type WeaponMasteryClassLevelReselectionProjection = {
  readonly outcome: WeaponMasteryClassLevelReselectionResult;
  readonly classUnitId: string;
  readonly featureUnitId: string;
  readonly classLevel: number;
  readonly choiceCount: number;
  readonly longRestChangeCount: number;
  readonly requestedWeaponCount: number;
  readonly selectedWeaponCount: number;
  readonly requestedChangeCount: number;
  readonly appliedChangeCount: number;
  readonly firstWeaponUnitId: string;
  readonly secondWeaponUnitId: string;
  readonly thirdWeaponUnitId: string;
  readonly fourthWeaponUnitId: string;
  readonly accepted: boolean;
  readonly unchangedPreserved: boolean;
  readonly tooManyChangesRejected: boolean;
  readonly rejectedWithoutStateChange: boolean;
};
type WeaponMasteryClassLevelReselectionReplaySequence = {
  readonly name: string;
  readonly actions: readonly WeaponMasteryClassLevelReselectionAction[];
  readonly expected: WeaponMasteryClassLevelReselectionProjection;
};
type WeaponMasteryClassLevelReselectionReplay = {
  readonly obligationId: "SHEET.WEAPON_MASTERY.CLASS_LEVEL_RESELECTION";
  readonly actions: readonly WeaponMasteryClassLevelReselectionAction[];
  readonly sequences: readonly WeaponMasteryClassLevelReselectionReplaySequence[];
};

const weaponMasteryClassLevelReselectionActions = {
  doAcceptFighterLevelFourOneChangeWeaponMasteryReselection: () =>
    acceptedProjection({
      outcome: "fighterLevelFourOneChangeAccepted",
      profile: FIGHTER_ONE_CHANGE_PROFILE,
    }),
  doAcceptBarbarianLevelFourOneChangeWeaponMasteryReselection: () =>
    acceptedProjection({
      outcome: "barbarianLevelFourOneChangeAccepted",
      profile: BARBARIAN_ONE_CHANGE_PROFILE,
    }),
  doPreserveFighterLevelFourUnchangedWeaponMasteryReselection: () =>
    acceptedProjection({
      outcome: "fighterLevelFourUnchangedPreserved",
      profile: FIGHTER_UNCHANGED_PROFILE,
    }),
  doRejectFighterLevelFourTooManyChangesWeaponMasteryReselection:
    rejectedTooManyChangesProjection,
};

const FIGHTER_ONE_CHANGE_PROFILE = {
  classUnitId: FIGHTER_CLASS_UNIT_ID,
  featureUnitId: FIGHTER_WEAPON_MASTERY_UNIT_ID,
  currentWeaponUnitIds: FIGHTER_LEVEL_FOUR_CURRENT_WEAPON_UNIT_IDS,
  requestedWeaponUnitIds: FIGHTER_LEVEL_FOUR_ONE_CHANGE_WEAPON_UNIT_IDS,
} as const satisfies WeaponMasteryClassLevelReselectionProfile;
const FIGHTER_UNCHANGED_PROFILE = {
  ...FIGHTER_ONE_CHANGE_PROFILE,
  requestedWeaponUnitIds: FIGHTER_LEVEL_FOUR_CURRENT_WEAPON_UNIT_IDS,
} as const satisfies WeaponMasteryClassLevelReselectionProfile;
const FIGHTER_TOO_MANY_CHANGES_PROFILE = {
  ...FIGHTER_ONE_CHANGE_PROFILE,
  requestedWeaponUnitIds: FIGHTER_LEVEL_FOUR_TOO_MANY_CHANGES_WEAPON_UNIT_IDS,
} as const satisfies WeaponMasteryClassLevelReselectionProfile;
const BARBARIAN_ONE_CHANGE_PROFILE = {
  classUnitId: BARBARIAN_CLASS_UNIT_ID,
  featureUnitId: BARBARIAN_WEAPON_MASTERY_UNIT_ID,
  currentWeaponUnitIds: BARBARIAN_LEVEL_FOUR_CURRENT_WEAPON_UNIT_IDS,
  requestedWeaponUnitIds: BARBARIAN_LEVEL_FOUR_ONE_CHANGE_WEAPON_UNIT_IDS,
} as const satisfies WeaponMasteryClassLevelReselectionProfile;

const weaponMasteryClassLevelReselectionReplays = [
  {
    obligationId: "SHEET.WEAPON_MASTERY.CLASS_LEVEL_RESELECTION",
    actions: [
      "doAcceptFighterLevelFourOneChangeWeaponMasteryReselection",
      "doAcceptBarbarianLevelFourOneChangeWeaponMasteryReselection",
      "doPreserveFighterLevelFourUnchangedWeaponMasteryReselection",
      "doRejectFighterLevelFourTooManyChangesWeaponMasteryReselection",
    ],
    sequences: [
      {
        name: "before-long-rest",
        actions: [],
        expected: {
          outcome: "init",
          classUnitId: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          classLevel: 4,
          choiceCount: 4,
          longRestChangeCount: 1,
          requestedWeaponCount: 4,
          selectedWeaponCount: 4,
          requestedChangeCount: 0,
          appliedChangeCount: 0,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_dagger",
          thirdWeaponUnitId: "weapon_spear",
          fourthWeaponUnitId: "weapon_shortbow",
          accepted: true,
          unchangedPreserved: true,
          tooManyChangesRejected: false,
          rejectedWithoutStateChange: false,
        },
      },
      {
        name: "fighter-level-four-accepts-one-long-rest-change",
        actions: ["doAcceptFighterLevelFourOneChangeWeaponMasteryReselection"],
        expected: {
          outcome: "fighterLevelFourOneChangeAccepted",
          classUnitId: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          classLevel: 4,
          choiceCount: 4,
          longRestChangeCount: 1,
          requestedWeaponCount: 4,
          selectedWeaponCount: 4,
          requestedChangeCount: 1,
          appliedChangeCount: 1,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_dagger",
          thirdWeaponUnitId: "weapon_spear",
          fourthWeaponUnitId: "weapon_flail",
          accepted: true,
          unchangedPreserved: false,
          tooManyChangesRejected: false,
          rejectedWithoutStateChange: false,
        },
      },
      {
        name: "barbarian-level-four-accepts-one-long-rest-change",
        actions: [
          "doAcceptBarbarianLevelFourOneChangeWeaponMasteryReselection",
        ],
        expected: {
          outcome: "barbarianLevelFourOneChangeAccepted",
          classUnitId: "class_barbarian",
          featureUnitId: "barbarian_weapon_mastery",
          classLevel: 4,
          choiceCount: 3,
          longRestChangeCount: 1,
          requestedWeaponCount: 3,
          selectedWeaponCount: 3,
          requestedChangeCount: 1,
          appliedChangeCount: 1,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_dagger",
          thirdWeaponUnitId: "weapon_flail",
          fourthWeaponUnitId: "none",
          accepted: true,
          unchangedPreserved: false,
          tooManyChangesRejected: false,
          rejectedWithoutStateChange: false,
        },
      },
      {
        name: "fighter-level-four-preserves-unchanged-selection",
        actions: [
          "doPreserveFighterLevelFourUnchangedWeaponMasteryReselection",
        ],
        expected: {
          outcome: "fighterLevelFourUnchangedPreserved",
          classUnitId: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          classLevel: 4,
          choiceCount: 4,
          longRestChangeCount: 1,
          requestedWeaponCount: 4,
          selectedWeaponCount: 4,
          requestedChangeCount: 0,
          appliedChangeCount: 0,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_dagger",
          thirdWeaponUnitId: "weapon_spear",
          fourthWeaponUnitId: "weapon_shortbow",
          accepted: true,
          unchangedPreserved: true,
          tooManyChangesRejected: false,
          rejectedWithoutStateChange: false,
        },
      },
      {
        name: "fighter-level-four-rejects-over-limit-without-state-change",
        actions: [
          "doRejectFighterLevelFourTooManyChangesWeaponMasteryReselection",
        ],
        expected: {
          outcome: "fighterLevelFourTooManyChangesRejected",
          classUnitId: "class_fighter",
          featureUnitId: "fighter_weapon_mastery",
          classLevel: 4,
          choiceCount: 4,
          longRestChangeCount: 1,
          requestedWeaponCount: 4,
          selectedWeaponCount: 4,
          requestedChangeCount: 2,
          appliedChangeCount: 0,
          firstWeaponUnitId: "weapon_longsword",
          secondWeaponUnitId: "weapon_dagger",
          thirdWeaponUnitId: "weapon_spear",
          fourthWeaponUnitId: "weapon_shortbow",
          accepted: false,
          unchangedPreserved: false,
          tooManyChangesRejected: true,
          rejectedWithoutStateChange: true,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<WeaponMasteryClassLevelReselectionReplay>;

describe("Character Sheet Weapon Mastery class-level reselection", () => {
  it("replays Character Sheet Weapon Mastery class-level reselection scenarios deterministically", () => {
    for (const replay of weaponMasteryClassLevelReselectionReplays) {
      const replayedActions =
        new Set<WeaponMasteryClassLevelReselectionAction>();

      for (const sequence of replay.sequences) {
        let runtime = beforeLongRestProjection();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = weaponMasteryClassLevelReselectionActions[actionName]();
        }

        expect(runtime, `${replay.obligationId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function acceptedProjection(input: {
  readonly outcome: WeaponMasteryClassLevelReselectionResult;
  readonly profile: WeaponMasteryClassLevelReselectionProfile;
}): WeaponMasteryClassLevelReselectionProjection {
  const sheet = weaponMasterySheet(input.profile);
  const result = reselectOnLongRest(sheet, input.profile);
  return reselectionProjection({ ...input, sheet: requireSuccess(result) });
}

function rejectedTooManyChangesProjection(): WeaponMasteryClassLevelReselectionProjection {
  const profile = FIGHTER_TOO_MANY_CHANGES_PROFILE;
  const sheet = weaponMasterySheet(profile);
  const sheetBefore = structuredClone(sheet);
  const result = reselectOnLongRest(sheet, profile);
  expect(Result.isFailure(result) ? result.failure : undefined).toEqual({
    tag: "characterSheetIssue",
    message:
      "Weapon Mastery Long Rest reselection changes too many weapon choices.",
  });
  expect(sheet).toEqual(sheetBefore);
  return {
    ...reselectionProjection({
      outcome: "fighterLevelFourTooManyChangesRejected",
      profile,
      sheet,
    }),
    accepted: false,
    unchangedPreserved: false,
    tooManyChangesRejected: true,
    rejectedWithoutStateChange: true,
  };
}

/** The Fighter's four weapons before a Long Rest. */
function beforeLongRestProjection(): WeaponMasteryClassLevelReselectionProjection {
  return reselectionProjection({
    outcome: "init",
    profile: FIGHTER_UNCHANGED_PROFILE,
    sheet: weaponMasterySheet(FIGHTER_UNCHANGED_PROFILE),
  });
}

function reselectOnLongRest(
  sheet: CharacterSheet<undefined>,
  profile: WeaponMasteryClassLevelReselectionProfile,
) {
  return completeLongRest({
    sheet,
    unitLibrary,
    weaponMasteryReselections: [
      {
        featureUnitId: authoredUnitId(profile.featureUnitId),
        selectedWeaponUnitIds: authoredNonEmptyUnitIds(
          profile.requestedWeaponUnitIds,
        ),
      },
    ],
  });
}

function reselectionProjection(input: {
  readonly outcome: WeaponMasteryClassLevelReselectionResult;
  readonly profile: WeaponMasteryClassLevelReselectionProfile;
  readonly sheet: CharacterSheet<undefined>;
}): WeaponMasteryClassLevelReselectionProjection {
  const { build } = input.sheet;
  const { currentWeaponUnitIds, featureUnitId, requestedWeaponUnitIds } =
    input.profile;
  const choiceProfile = requireDefined(
    weaponMasteryChoiceProfileForFeature({
      featureUnitId: authoredUnitId(featureUnitId),
      unitLibrary,
    }),
  );
  const levelProfile = Option.getOrThrow(
    weaponMasteryChoiceProfileForProgression(choiceProfile, build.progression),
  );
  const selectedWeaponUnitIds = selectedClassChoiceUnitIds(
    build,
    featureUnitId,
  );
  const appliedChangeCount = changedChoiceCount(
    currentWeaponUnitIds,
    selectedWeaponUnitIds,
  );
  return {
    outcome: input.outcome,
    classUnitId: levelProfile.classRecord.id,
    featureUnitId: levelProfile.feature.id,
    classLevel: levelProfile.classLevel,
    choiceCount: levelProfile.choiceCount,
    longRestChangeCount: levelProfile.longRestChangeCount,
    requestedWeaponCount: requestedWeaponUnitIds.length,
    selectedWeaponCount: selectedWeaponUnitIds.length,
    requestedChangeCount: changedChoiceCount(
      currentWeaponUnitIds,
      requestedWeaponUnitIds,
    ),
    appliedChangeCount,
    firstWeaponUnitId: selectedWeaponUnitIds[0] ?? "none",
    secondWeaponUnitId: selectedWeaponUnitIds[1] ?? "none",
    thirdWeaponUnitId: selectedWeaponUnitIds[2] ?? "none",
    fourthWeaponUnitId: selectedWeaponUnitIds[3] ?? "none",
    accepted: true,
    unchangedPreserved: appliedChangeCount === 0,
    tooManyChangesRejected: false,
    rejectedWithoutStateChange: false,
  };
}

function requireDefined<T>(value: T | undefined): T {
  if (value === undefined)
    throw new Error("Expected a Weapon Mastery profile.");
  return value;
}

function weaponMasterySheet(
  profile: WeaponMasteryClassLevelReselectionProfile,
): CharacterSheet<undefined> {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId(
        `character:${profile.featureUnitId}:class-level-reselection`,
      ),
      build: weaponMasteryBuild({
        startingClass: profile.classUnitId,
        advancements: [
          profile.classUnitId,
          profile.classUnitId,
          profile.classUnitId,
        ],
        featureUnitId: profile.featureUnitId,
        selectedWeaponUnitIds: profile.currentWeaponUnitIds,
      }),
      currentHp: Hp(8),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
}

function changedChoiceCount(
  currentWeaponUnitIds: readonly UnitRecord["id"][],
  selectedWeaponUnitIds: readonly UnitRecord["id"][],
): number {
  const currentWeaponUnitIdSet = new Set(currentWeaponUnitIds);
  return selectedWeaponUnitIds.filter(
    (unitId) => !currentWeaponUnitIdSet.has(unitId),
  ).length;
}
