// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1D2-FIGHTER-FIGHTING-STYLE fighter_fighting_style
// UNIT-IDENTITY-REPLAY: L1D2-FIGHTER-FIGHTING-STYLE fighter_fighting_style doSelectDefenseFightingStyle doSelectArcheryFightingStyle doSelectGreatWeaponFightingStyle doSelectTwoWeaponFightingStyle doReplaceArcheryWithDefenseOnFighterLevelGain doReplaceDefenseWithArcheryOnFighterLevelGain doReplaceDefenseWithGreatWeaponFightingOnFighterLevelGain doReplaceDefenseWithTwoWeaponFightingOnFighterLevelGain
// KERNEL-COVERAGE: parity-witness CREATION.CLASS_FEATURE_FEAT.CHOICE_FINALIZATION
// KERNEL-COVERAGE: parity-witness CREATION.ADVANCEMENT.CLASS_FEATURE_REPLACEMENT
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.fighter-fighting-style-advancement-replacement character-creation.class-feature-feat-choice
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  abilityScoreAssignment,
  advanceCharacterBuildClassLevel,
  BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  BACKGROUND_TOOL_CHOICE_KEY,
  characterBuildUnitRefs,
  characterDraftId,
  CLASS_EQUIPMENT_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  classUnitIdFromUnitId,
  computeTotalLevel,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  fillCreationHoles,
  finalizeCharacterDraft,
  fighterLevelGainWithFightingStyleReplacement,
  LOADOUT_ARMOR_SLOT,
  LOADOUT_SHIELD_SLOT,
  LOADOUT_WEAPON_SLOT,
  PHASE1_ALIGNMENT_OPTION_ID,
  PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID,
  PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_OPTION_ID,
  PHASE1_BACKGROUND_EQUIPMENT_OPTION_ID,
  PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
  PHASE1_BACKGROUND_TOOL_OPTION_ID,
  PHASE1_CLASS_EQUIPMENT_OPTION_ID,
  PHASE1_CLASS_FIGHTER_UNIT_ID,
  PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID,
  PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
  PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID,
  PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID,
  PHASE1_LOADOUT_ARMOR_OPTION_ID,
  PHASE1_LOADOUT_SHIELD_OPTION_ID,
  PHASE1_LOADOUT_WEAPON_OPTION_ID,
  PHASE1_SHIELD_UNIT_ID,
  PHASE1_SPECIES_ORC_UNIT_ID,
  PHASE1_WEAPON_LONGSWORD_UNIT_ID,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  type CharacterBuild,
  type CharacterDraft,
  type CharacterDraftChoicePath,
  type CreationBatchFillResult,
  type CreationFill,
  type CreationHole,
  type LoadoutSlot,
  type UnitChoiceKey,
} from "./index.ts";
import { progressionFill } from "./supported-progression-fill.test-support.ts";
import {
  PHASE1_WEAPON_FLAIL_UNIT_ID,
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  SUPPORTED_FIGHTING_STYLE_UNIT_IDS,
} from "./phase1-manifest.ts";

const FIGHTER_FIGHTING_STYLE_UNIT_ID = "fighter_fighting_style";
type SupportedFightingStyleUnitId =
  (typeof SUPPORTED_FIGHTING_STYLE_UNIT_IDS)[number];
type ChoiceCreationHole = Extract<CreationHole, { readonly kind: "choice" }>;
type SelectedClassChoiceFeature = Extract<
  CharacterBuild["features"][number],
  { readonly kind: "selectedClassChoice" }
>;

const fighterFightingStyleSelectedIdentityActions = {
  doSelectDefenseFightingStyle: () =>
    finalizedFightingStyleProjection(PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID),
  doSelectArcheryFightingStyle: () =>
    finalizedFightingStyleProjection(PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID),
  doSelectGreatWeaponFightingStyle: () =>
    finalizedFightingStyleProjection(
      PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID,
    ),
  doSelectTwoWeaponFightingStyle: () =>
    finalizedFightingStyleProjection(
      PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID,
    ),
  doReplaceArcheryWithDefenseOnFighterLevelGain: () =>
    replacedFightingStyleProjection({
      initialFeatUnitId: PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID,
      selectedFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
    }),
  doReplaceDefenseWithArcheryOnFighterLevelGain: () =>
    replacedFightingStyleProjection({
      initialFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
      selectedFeatUnitId: PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID,
    }),
  doReplaceDefenseWithGreatWeaponFightingOnFighterLevelGain: () =>
    replacedFightingStyleProjection({
      initialFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
      selectedFeatUnitId: PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID,
    }),
  doReplaceDefenseWithTwoWeaponFightingOnFighterLevelGain: () =>
    replacedFightingStyleProjection({
      initialFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
      selectedFeatUnitId: PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID,
    }),
};
type FighterFightingStyleSelectedIdentityAction =
  keyof typeof fighterFightingStyleSelectedIdentityActions;

type FighterFightingStyleSelectedIdentityProjection = {
  readonly outcome: string;
  readonly selectedFromUnitId: string;
  readonly selectedFeatUnitId: string;
  readonly selectedFightingStyleFeatureRefCount: number;
  readonly fighterFightingStyleUnitRefPresent: boolean;
  readonly selectedFeatUnitRefCount: number;
  readonly nonSelectedFightingStyleUnitRefCount: number;
  readonly totalLevel: number;
};
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly FighterFightingStyleSelectedIdentityAction[];
  readonly expected: FighterFightingStyleSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "L1D2-FIGHTER-FIGHTING-STYLE";
  readonly unitId: typeof FIGHTER_FIGHTING_STYLE_UNIT_ID;
  readonly actions: readonly FighterFightingStyleSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation Fighter Fighting Style selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "L1D2-FIGHTER-FIGHTING-STYLE",
    unitId: "fighter_fighting_style",
    actions: [
      "doSelectDefenseFightingStyle",
      "doSelectArcheryFightingStyle",
      "doSelectGreatWeaponFightingStyle",
      "doSelectTwoWeaponFightingStyle",
      "doReplaceArcheryWithDefenseOnFighterLevelGain",
      "doReplaceDefenseWithArcheryOnFighterLevelGain",
      "doReplaceDefenseWithGreatWeaponFightingOnFighterLevelGain",
      "doReplaceDefenseWithTwoWeaponFightingOnFighterLevelGain",
    ],
    sequences: [
      {
        name: "fighter-one-finalizes-selected-defense-fighting-style",
        actions: ["doSelectDefenseFightingStyle"],
        expected: {
          outcome: "finalized",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "defense",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 1,
        },
      },
      {
        name: "fighter-one-finalizes-selected-archery-fighting-style",
        actions: ["doSelectArcheryFightingStyle"],
        expected: {
          outcome: "finalized",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "feat_archery",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 1,
        },
      },
      {
        name: "fighter-one-finalizes-selected-great-weapon-fighting-style",
        actions: ["doSelectGreatWeaponFightingStyle"],
        expected: {
          outcome: "finalized",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "feat_great_weapon_fighting",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 1,
        },
      },
      {
        name: "fighter-one-finalizes-selected-two-weapon-fighting-style",
        actions: ["doSelectTwoWeaponFightingStyle"],
        expected: {
          outcome: "finalized",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "feat_two_weapon_fighting",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 1,
        },
      },
      {
        name: "fighter-level-gain-replaces-archery-with-defense",
        actions: ["doReplaceArcheryWithDefenseOnFighterLevelGain"],
        expected: {
          outcome: "replaced",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "defense",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 2,
        },
      },
      {
        name: "fighter-level-gain-replaces-defense-with-archery",
        actions: ["doReplaceDefenseWithArcheryOnFighterLevelGain"],
        expected: {
          outcome: "replaced",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "feat_archery",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 2,
        },
      },
      {
        name: "fighter-level-gain-replaces-defense-with-great-weapon-fighting",
        actions: ["doReplaceDefenseWithGreatWeaponFightingOnFighterLevelGain"],
        expected: {
          outcome: "replaced",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "feat_great_weapon_fighting",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 2,
        },
      },
      {
        name: "fighter-level-gain-replaces-defense-with-two-weapon-fighting",
        actions: ["doReplaceDefenseWithTwoWeaponFightingOnFighterLevelGain"],
        expected: {
          outcome: "replaced",
          selectedFromUnitId: "fighter_fighting_style",
          selectedFeatUnitId: "feat_two_weapon_fighting",
          selectedFightingStyleFeatureRefCount: 1,
          fighterFightingStyleUnitRefPresent: true,
          selectedFeatUnitRefCount: 1,
          nonSelectedFightingStyleUnitRefCount: 0,
          totalLevel: 2,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Creation Fighter Fighting Style selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<FighterFightingStyleSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime: FighterFightingStyleSelectedIdentityProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = fighterFightingStyleSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function finalizedFightingStyleProjection(
  selectedFeatUnitId: SupportedFightingStyleUnitId,
): FighterFightingStyleSelectedIdentityProjection {
  return fightingStyleBuildProjection(
    "finalized",
    finalizedFighterOneBuild(selectedFeatUnitId),
  );
}

function replacedFightingStyleProjection(input: {
  readonly initialFeatUnitId: SupportedFightingStyleUnitId;
  readonly selectedFeatUnitId: SupportedFightingStyleUnitId;
}): FighterFightingStyleSelectedIdentityProjection {
  const fighterClassUnitId = expectRight(
    classUnitIdFromUnitId({
      unitLibrary,
      classUnitId: authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID),
    }),
  );
  const levelGain = expectRight(
    fighterLevelGainWithFightingStyleReplacement({
      unitLibrary,
      classUnitId: fighterClassUnitId,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      selectedFeatUnitId: authoredUnitId(input.selectedFeatUnitId),
    }),
  );
  return fightingStyleBuildProjection(
    "replaced",
    expectRight(
      advanceCharacterBuildClassLevel({
        build: finalizedFighterOneBuild(input.initialFeatUnitId),
        unitLibrary,
        levelGain,
      }),
    ),
  );
}

function fightingStyleBuildProjection(
  outcome: "finalized" | "replaced",
  build: CharacterBuild,
): FighterFightingStyleSelectedIdentityProjection {
  const selectedFeatures = build.features.filter(
    (feature): feature is SelectedClassChoiceFeature =>
      feature.kind === "selectedClassChoice" &&
      feature.selectedFromUnitId === FIGHTER_FIGHTING_STYLE_UNIT_ID,
  );
  const selectedFeatUnitIds = selectedFeatures.map((feature) => feature.unitId);
  const unitRefIds = characterBuildUnitRefs(build, unitLibrary).map(
    (ref) => ref.unitId,
  );
  const fightingStyleUnitRefIds = unitRefIds.filter(
    isSupportedFightingStyleUnitId,
  );
  return {
    outcome,
    selectedFromUnitId: selectedFeatures
      .map((feature) => feature.selectedFromUnitId)
      .join(","),
    selectedFeatUnitId: selectedFeatUnitIds.join(","),
    selectedFightingStyleFeatureRefCount: selectedFeatures.length,
    fighterFightingStyleUnitRefPresent: unitRefIds.includes(
      authoredUnitId(FIGHTER_FIGHTING_STYLE_UNIT_ID),
    ),
    selectedFeatUnitRefCount: fightingStyleUnitRefIds.filter((unitId) =>
      selectedFeatUnitIds.includes(unitId),
    ).length,
    nonSelectedFightingStyleUnitRefCount: fightingStyleUnitRefIds.filter(
      (unitId) => !selectedFeatUnitIds.includes(unitId),
    ).length,
    totalLevel: computeTotalLevel(build.progression),
  };
}

function isSupportedFightingStyleUnitId(
  unitId: string,
): unitId is SupportedFightingStyleUnitId {
  return SUPPORTED_FIGHTING_STYLE_UNIT_IDS.some(
    (supportedUnitId) => supportedUnitId === unitId,
  );
}

function finalizedFighterOneBuild(
  selectedFeatUnitId: SupportedFightingStyleUnitId,
): CharacterBuild {
  const finalized = finalizeCharacterDraft({
    draft: completeFighterOneDraft(selectedFeatUnitId),
    unitLibrary,
  });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected Fighter Fighting Style selected identity draft to finalize, received ${finalized.tag}.`,
    );
  }

  return finalized.build;
}

function completeFighterOneDraft(
  selectedFeatUnitId: SupportedFightingStyleUnitId,
): CharacterDraft {
  const draft = createCharacterDraft({
    draftId: characterDraftId("fighter-fighting-style-selected-identity"),
  });
  const afterCharacterChoices = acceptedBatch(
    fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: characterChoiceFills(
        discoverCreationHoles({ draft, unitLibrary }),
      ),
    }),
  );
  const afterClassChoices = acceptedBatch(
    fillCreationHoles({
      draft: afterCharacterChoices.draft,
      unitLibrary,
      expectedRevision: afterCharacterChoices.draft.revision,
      fills: classAndBackgroundChoiceFills(
        afterCharacterChoices.holes,
        selectedFeatUnitId,
      ),
    }),
  );
  const afterPurchase = acceptedBatch(
    fillCreationHoles({
      draft: afterClassChoices.draft,
      unitLibrary,
      expectedRevision: afterClassChoices.draft.revision,
      fills: equipmentPurchaseFills(afterClassChoices.holes),
    }),
  );

  return acceptedBatch(
    fillCreationHoles({
      draft: afterPurchase.draft,
      unitLibrary,
      expectedRevision: afterPurchase.draft.revision,
      fills: loadoutFills(afterPurchase.holes),
    }),
  ).draft;
}

function characterChoiceFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    progressionFill([authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID)]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.background"), [
      PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.species"), [
      PHASE1_SPECIES_ORC_UNIT_ID,
    ]),
    abilityScoreFill(holes),
    choiceFill(choiceHoleByDraftPath(holes, "draft.languages"), [
      "Dwarvish",
      "Goblin",
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.alignment"), [
      PHASE1_ALIGNMENT_OPTION_ID,
    ]),
  ];
}

function classAndBackgroundChoiceFills(
  holes: readonly CreationHole[],
  selectedFeatUnitId: SupportedFightingStyleUnitId,
): readonly CreationFill[] {
  return [
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_CLASS_FIGHTER_UNIT_ID,
        CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
      ),
      ["perception", "survival"],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        FIGHTER_FIGHTING_STYLE_UNIT_ID,
        CLASS_FEATURE_FEAT_CHOICE_KEY,
      ),
      [selectedFeatUnitId],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        "fighter_weapon_mastery",
        WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
      ),
      [
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
        PHASE1_WEAPON_SPEAR_UNIT_ID,
        PHASE1_WEAPON_FLAIL_UNIT_ID,
      ],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
        BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY,
      ),
      [PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
        BACKGROUND_TOOL_CHOICE_KEY,
      ),
      [PHASE1_BACKGROUND_TOOL_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_CLASS_FIGHTER_UNIT_ID,
        CLASS_EQUIPMENT_CHOICE_KEY,
      ),
      [PHASE1_CLASS_EQUIPMENT_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
        BACKGROUND_EQUIPMENT_CHOICE_KEY,
      ),
      [PHASE1_BACKGROUND_EQUIPMENT_OPTION_ID],
    ),
  ];
}

function equipmentPurchaseFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_CLASS_FIGHTER_UNIT_ID,
        EQUIPMENT_PURCHASE_CHOICE_KEY,
      ),
      [
        PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID,
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
        PHASE1_SHIELD_UNIT_ID,
      ],
    ),
  ];
}

function loadoutFills(holes: readonly CreationHole[]): readonly CreationFill[] {
  return [
    choiceFill(
      choiceHoleByLoadout(
        holes,
        PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID,
        LOADOUT_ARMOR_SLOT,
      ),
      [PHASE1_LOADOUT_ARMOR_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByLoadout(holes, PHASE1_SHIELD_UNIT_ID, LOADOUT_SHIELD_SLOT),
      [PHASE1_LOADOUT_SHIELD_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByLoadout(
        holes,
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
        LOADOUT_WEAPON_SLOT,
      ),
      [PHASE1_LOADOUT_WEAPON_OPTION_ID],
    ),
  ];
}

function abilityScoreFill(holes: readonly CreationHole[]): CreationFill {
  const hole = holes.find(
    (candidate) =>
      candidate.kind === "abilityScores" &&
      candidate.source.path === "draft.abilityScoreGeneration",
  );
  if (hole === undefined) {
    throw new Error(
      "Expected Fighter Fighting Style selected identity draft ability-score hole.",
    );
  }
  const scores = abilityScoreAssignment({
    str: 15,
    dex: 14,
    con: 13,
    int: 8,
    wis: 10,
    cha: 12,
  });
  if (Result.isFailure(scores)) {
    throw new Error(
      "Fighter Fighting Style selected identity Standard Array fixture must parse.",
    );
  }

  return {
    kind: "abilityScores",
    holeId: hole.holeId,
    method: "standardArray",
    value: scores.success,
  };
}

function choiceHoleByDraftPath(
  holes: readonly CreationHole[],
  draftPath: CharacterDraftChoicePath,
): ChoiceCreationHole {
  return choiceHole(
    holes,
    (hole) => hole.source.tag === "draft" && hole.source.path === draftPath,
    `draft path ${draftPath}`,
  );
}

function choiceHoleByUnit(
  holes: readonly CreationHole[],
  unitId: string,
  choiceKey: UnitChoiceKey,
): ChoiceCreationHole {
  return choiceHole(
    holes,
    (hole) =>
      hole.source.tag === "unitChoice" &&
      hole.source.unitId === unitId &&
      hole.source.choiceKey === choiceKey,
    `Unit choice ${unitId}/${choiceKey}`,
  );
}

function choiceHoleByLoadout(
  holes: readonly CreationHole[],
  equipmentUnitId: string,
  slot: LoadoutSlot,
): ChoiceCreationHole {
  return choiceHole(
    holes,
    (hole) =>
      hole.source.tag === "loadout" &&
      hole.source.slot === slot &&
      hole.options.some((option) => option.unitRef?.unitId === equipmentUnitId),
    `loadout ${equipmentUnitId}/${slot}`,
  );
}

function choiceHole(
  holes: readonly CreationHole[],
  predicate: (hole: ChoiceCreationHole) => boolean,
  label: string,
): ChoiceCreationHole {
  const hole = holes.find(
    (candidate): candidate is ChoiceCreationHole =>
      candidate.kind === "choice" && predicate(candidate),
  );
  if (hole === undefined) {
    throw new Error(
      `Expected Fighter Fighting Style selected identity choice hole for ${label}.`,
    );
  }

  return hole;
}

function choiceFill(
  hole: ChoiceCreationHole,
  optionIds: readonly string[],
): CreationFill {
  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds: optionIds.map(creationChoiceOptionId),
  };
}

function acceptedBatch(
  result: CreationBatchFillResult,
): Extract<CreationBatchFillResult, { readonly tag: "accepted" }> {
  if (result.tag !== "accepted") {
    throw new Error(
      `Expected Fighter Fighting Style selected identity fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
    );
  }

  return result;
}

function expectRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) {
    throw new Error(
      `Expected Result.succeed, received ${JSON.stringify(result.failure)}.`,
    );
  }

  return result.success;
}
