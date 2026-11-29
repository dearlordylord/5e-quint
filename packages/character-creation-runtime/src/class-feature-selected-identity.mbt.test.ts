// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B4-CLASS-FEATURE-IDENTITY-BATCH-1 bard_expertise cleric_channel_divinity druid_wild_shape druid_wild_companion
// KERNEL-COVERAGE: parity-witness CREATION.WIZARD_SPELLBOOK_LEARNING.CHOICE_FINALIZATION
// UNIT-IDENTITY-REPLAY: B4-CLASS-FEATURE-IDENTITY-BATCH-1 bard_expertise doSelectBardExpertise
// UNIT-IDENTITY-REPLAY: B4-CLASS-FEATURE-IDENTITY-BATCH-1 cleric_channel_divinity doProjectClericChannelDivinity
// UNIT-IDENTITY-REPLAY: B4-CLASS-FEATURE-IDENTITY-BATCH-1 druid_wild_shape doProjectDruidWildShape
// UNIT-IDENTITY-REPLAY: B4-CLASS-FEATURE-IDENTITY-BATCH-1 druid_wild_companion doProjectDruidWildCompanion
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B5-CLASS-FEATURE-IDENTITY-BATCH-2 monk_monks_focus monk_uncanny_metabolism paladin_fighting_style ranger_deft_explorer ranger_fighting_style
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 monk_monks_focus doProjectMonksFocus
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 monk_uncanny_metabolism doProjectMonkUncannyMetabolism
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 paladin_fighting_style doSelectPaladinFightingStyle
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 ranger_deft_explorer doSelectRangerDeftExplorer
// UNIT-IDENTITY-REPLAY: B5-CLASS-FEATURE-IDENTITY-BATCH-2 ranger_fighting_style doSelectRangerFightingStyle
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_pact_magic wizard_scholar wizard_evocation_savant
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_pact_magic doProjectWarlockPactMagic
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 wizard_scholar doSelectWizardScholar
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 wizard_evocation_savant doSelectWizardEvocationSavant
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import * as path from "node:path";

import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import {
  SKILLS,
  type Skill,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import { defineDriver, run, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  abilityScoreAssignment,
  characterBuildDruidWildShapeFacts,
  characterBuildFeatureUnitIds,
  characterBuildMonkUncannyMetabolismFacts,
  characterBuildMonksFocusFacts,
  characterBuildProficiencies,
  characterBuildResources,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitId,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  copperPieceAmount,
  type CharacterBuild,
  type CharacterDraft,
  type CharacterProgression,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
  type UnitChoiceKey,
} from "./index.ts";
import { progressionClassPath } from "./character-progression-types.ts";
import { progressionFill } from "./supported-progression-fill.test-support.ts";
import { soldierBackgroundFixtureOptionIds } from "./background-fixture.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  PALADIN_FIGHTING_STYLE_CHOICE_KEY,
  RANGER_FIGHTING_STYLE_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { supportedHoleOptionIds } from "./support-gates.ts";

import type { CharacterBuildProjection } from "./types.ts";

const BARD_EXPERTISE_UNIT_ID = "bard_expertise";
const CLERIC_CHANNEL_DIVINITY_UNIT_ID = "cleric_channel_divinity";
const DRUID_WILD_SHAPE_UNIT_ID = "druid_wild_shape";
const DRUID_WILD_COMPANION_UNIT_ID = "druid_wild_companion";
const MONK_MONKS_FOCUS_UNIT_ID = "monk_monks_focus";
const MONK_UNCANNY_METABOLISM_UNIT_ID = "monk_uncanny_metabolism";
const PALADIN_FIGHTING_STYLE_UNIT_ID = "paladin_fighting_style";
const RANGER_DEFT_EXPLORER_UNIT_ID = "ranger_deft_explorer";
const RANGER_FIGHTING_STYLE_UNIT_ID = "ranger_fighting_style";
const WARLOCK_PACT_MAGIC_UNIT_ID = "warlock_pact_magic";
const WIZARD_SCHOLAR_UNIT_ID = "wizard_scholar";
const WIZARD_EVOCATION_SAVANT_UNIT_ID = "wizard_evocation_savant";
const BARD_CLASS_UNIT_ID = "class_bard";
const MONK_CLASS_UNIT_ID = "class_monk";
const PALADIN_CLASS_UNIT_ID = "class_paladin";
const RANGER_CLASS_UNIT_ID = "class_ranger";
const WARLOCK_CLASS_UNIT_ID = "class_warlock";
const WIZARD_CLASS_UNIT_ID = "class_wizard";
const BARD_SKILL_PROFICIENCIES = [
  "athletics",
  "intimidation",
  "performance",
] as const satisfies ReadonlyArray<Skill>;
const BARD_EXPERTISE_SKILLS = [
  "athletics",
  "intimidation",
] as const satisfies ReadonlyArray<Skill>;
const RANGER_SKILL_PROFICIENCIES = [
  "athletics",
  "perception",
  "survival",
] as const satisfies ReadonlyArray<Skill>;

type ClassFeatureSelectedIdentityResult =
  | "init"
  | "bard-expertise"
  | "cleric-channel-divinity"
  | "druid-wild-shape"
  | "druid-wild-companion"
  | "monk-monks-focus"
  | "monk-uncanny-metabolism"
  | "paladin-fighting-style"
  | "ranger-deft-explorer"
  | "ranger-fighting-style"
  | "warlock-pact-magic"
  | "wizard-scholar"
  | "wizard-evocation-savant";
type ClassFeatureSelectedIdentityUnitId =
  | typeof BARD_EXPERTISE_UNIT_ID
  | typeof CLERIC_CHANNEL_DIVINITY_UNIT_ID
  | typeof DRUID_WILD_SHAPE_UNIT_ID
  | typeof DRUID_WILD_COMPANION_UNIT_ID
  | typeof MONK_MONKS_FOCUS_UNIT_ID
  | typeof MONK_UNCANNY_METABOLISM_UNIT_ID
  | typeof PALADIN_FIGHTING_STYLE_UNIT_ID
  | typeof RANGER_DEFT_EXPLORER_UNIT_ID
  | typeof RANGER_FIGHTING_STYLE_UNIT_ID
  | typeof WARLOCK_PACT_MAGIC_UNIT_ID
  | typeof WIZARD_SCHOLAR_UNIT_ID
  | typeof WIZARD_EVOCATION_SAVANT_UNIT_ID;
type ClassFeatureSelectedIdentityProjection = {
  readonly outcome: ClassFeatureSelectedIdentityResult;
  readonly featureUnitId: ClassFeatureSelectedIdentityUnitId | "none";
  readonly linkedUnitId: UnitRecord["id"] | "none";
  readonly choiceCount: number;
  readonly resourceMaximum: number;
  readonly knownFormCount: number;
  readonly shortRestRefill: number;
  readonly longRestRefillsAll: boolean;
  readonly accepted: boolean;
};
type ClassFeatureSelectedIdentityDriverAction = Exclude<
  keyof typeof classFeatureSelectedIdentityDriverSchema,
  "init" | "step"
>;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly ClassFeatureSelectedIdentityDriverAction[];
  readonly expected: ClassFeatureSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId:
    | "B4-CLASS-FEATURE-IDENTITY-BATCH-1"
    | "B5-CLASS-FEATURE-IDENTITY-BATCH-2"
    | "B6-CLASS-FEATURE-IDENTITY-BATCH-3";
  readonly unitId: ClassFeatureSelectedIdentityUnitId;
  readonly actions: readonly ClassFeatureSelectedIdentityDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const classFeatureSelectedIdentityDriverSchema = {
  init: {},
  doSelectBardExpertise: {},
  doProjectClericChannelDivinity: {},
  doProjectDruidWildShape: {},
  doProjectDruidWildCompanion: {},
  doProjectMonksFocus: {},
  doProjectMonkUncannyMetabolism: {},
  doSelectPaladinFightingStyle: {},
  doSelectRangerDeftExplorer: {},
  doSelectRangerFightingStyle: {},
  doProjectWarlockPactMagic: {},
  doSelectWizardScholar: {},
  doSelectWizardEvocationSavant: {},
  step: {},
} as const;
const qntStepByDriverAction = {
  doSelectBardExpertise: "stepSelectBardExpertise",
  doProjectClericChannelDivinity: "stepProjectClericChannelDivinity",
  doProjectDruidWildShape: "stepProjectDruidWildShape",
  doProjectDruidWildCompanion: "stepProjectDruidWildCompanion",
  doProjectMonksFocus: "stepProjectMonksFocus",
  doProjectMonkUncannyMetabolism: "stepProjectMonkUncannyMetabolism",
  doSelectPaladinFightingStyle: "stepSelectPaladinFightingStyle",
  doSelectRangerDeftExplorer: "stepSelectRangerDeftExplorer",
  doSelectRangerFightingStyle: "stepSelectRangerFightingStyle",
  doProjectWarlockPactMagic: "stepProjectWarlockPactMagic",
  doSelectWizardScholar: "stepSelectWizardScholar",
  doSelectWizardEvocationSavant: "stepSelectWizardEvocationSavant",
} as const satisfies Record<ClassFeatureSelectedIdentityDriverAction, string>;

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation class-feature selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "B4-CLASS-FEATURE-IDENTITY-BATCH-1",
    unitId: "bard_expertise",
    actions: ["doSelectBardExpertise"],
    sequences: [
      {
        name: "selected-bard-expertise-finalizes-owned-skill-expertise",
        actions: ["doSelectBardExpertise"],
        expected: bardExpertiseProjection(),
      },
    ],
  },
  {
    taskId: "B4-CLASS-FEATURE-IDENTITY-BATCH-1",
    unitId: "cleric_channel_divinity",
    actions: ["doProjectClericChannelDivinity"],
    sequences: [
      {
        name: "selected-cleric-channel-divinity-projects-resource-container",
        actions: ["doProjectClericChannelDivinity"],
        expected: clericChannelDivinityProjection(),
      },
    ],
  },
  {
    taskId: "B4-CLASS-FEATURE-IDENTITY-BATCH-1",
    unitId: "druid_wild_shape",
    actions: ["doProjectDruidWildShape"],
    sequences: [
      {
        name: "selected-druid-wild-shape-projects-resource-and-known-forms",
        actions: ["doProjectDruidWildShape"],
        expected: druidWildShapeProjection(),
      },
    ],
  },
  {
    taskId: "B4-CLASS-FEATURE-IDENTITY-BATCH-1",
    unitId: "druid_wild_companion",
    actions: ["doProjectDruidWildCompanion"],
    sequences: [
      {
        name: "selected-druid-wild-companion-projects-wild-shape-spend-link",
        actions: ["doProjectDruidWildCompanion"],
        expected: druidWildCompanionProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "monk_monks_focus",
    actions: ["doProjectMonksFocus"],
    sequences: [
      {
        name: "selected-monk-focus-projects-resource-container",
        actions: ["doProjectMonksFocus"],
        expected: monksFocusProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "monk_uncanny_metabolism",
    actions: ["doProjectMonkUncannyMetabolism"],
    sequences: [
      {
        name: "selected-uncanny-metabolism-links-focus-recovery",
        actions: ["doProjectMonkUncannyMetabolism"],
        expected: monkUncannyMetabolismProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "paladin_fighting_style",
    actions: ["doSelectPaladinFightingStyle"],
    sequences: [
      {
        name: "selected-paladin-fighting-style-finalizes-feat-branch",
        actions: ["doSelectPaladinFightingStyle"],
        expected: paladinFightingStyleProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "ranger_deft_explorer",
    actions: ["doSelectRangerDeftExplorer"],
    sequences: [
      {
        name: "selected-ranger-deft-explorer-finalizes-expertise-and-languages",
        actions: ["doSelectRangerDeftExplorer"],
        expected: rangerDeftExplorerProjection(),
      },
    ],
  },
  {
    taskId: "B5-CLASS-FEATURE-IDENTITY-BATCH-2",
    unitId: "ranger_fighting_style",
    actions: ["doSelectRangerFightingStyle"],
    sequences: [
      {
        name: "selected-ranger-fighting-style-finalizes-druidic-warrior-branch",
        actions: ["doSelectRangerFightingStyle"],
        expected: rangerFightingStyleProjection(),
      },
    ],
  },
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "warlock_pact_magic",
    actions: ["doProjectWarlockPactMagic"],
    sequences: [
      {
        name: "selected-warlock-pact-magic-projects-owned-pact-slots",
        actions: ["doProjectWarlockPactMagic"],
        expected: warlockPactMagicProjection(),
      },
    ],
  },
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "wizard_scholar",
    actions: ["doSelectWizardScholar"],
    sequences: [
      {
        name: "selected-wizard-scholar-finalizes-owned-skill-expertise",
        actions: ["doSelectWizardScholar"],
        expected: wizardScholarProjection(),
      },
    ],
  },
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "wizard_evocation_savant",
    actions: ["doSelectWizardEvocationSavant"],
    sequences: [
      {
        name: "selected-wizard-evocation-savant-finalizes-spellbook-grants",
        actions: ["doSelectWizardEvocationSavant"],
        expected: wizardEvocationSavantProjection(),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;
const advertisedReplayActions = selectedUnitIdentityReplays.flatMap(
  (replay) => replay.actions,
);

const classFeatureSelectedIdentityStateCheck = stateCheck(
  normalizeClassFeatureSelectedIdentityQuintState,
  compareClassFeatureSelectedIdentityState,
);

describe("Character Creation class-feature selected identity replay", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<ClassFeatureSelectedIdentityDriverAction>();

      for (const sequence of replay.sequences) {
        const driver = createClassFeatureSelectedIdentityDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing Character Creation class-feature selected identity driver action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Character Creation class-feature selected identity driver must expose getState.",
          );
        }
        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("replays Character Creation class-feature selected identity parity", async () => {
    await run({
      spec: path.resolve(
        import.meta.dirname,
        "../character-creation-class-feature-selected-identity.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createClassFeatureSelectedIdentityDriver(),
      backend: "typescript",
      nTraces: Number(process.env["MBT_TRACES"] ?? 1),
      maxSteps: Number(process.env["MBT_STEPS"] ?? 1),
      stateCheck: classFeatureSelectedIdentityStateCheck,
    });
  }, 120_000);

  it("replays every advertised Character Creation class-feature branch", async () => {
    for (const actionName of advertisedReplayActions) {
      await run({
        spec: path.resolve(
          import.meta.dirname,
          "../character-creation-class-feature-selected-identity.mbt.qnt",
        ),
        init: "init",
        step: qntStepByDriverAction[actionName],
        driver: createClassFeatureSelectedIdentityDriver(),
        backend: "typescript",
        nTraces: 1,
        maxSteps: 1,
        stateCheck: classFeatureSelectedIdentityStateCheck,
      });
    }
  }, 120_000);
});

function createClassFeatureSelectedIdentityDriver() {
  return defineDriver(classFeatureSelectedIdentityDriverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doSelectBardExpertise: () => {
        projection = bardExpertiseProjection();
      },
      doProjectClericChannelDivinity: () => {
        projection = clericChannelDivinityProjection();
      },
      doProjectDruidWildShape: () => {
        projection = druidWildShapeProjection();
      },
      doProjectDruidWildCompanion: () => {
        projection = druidWildCompanionProjection();
      },
      doProjectMonksFocus: () => {
        projection = monksFocusProjection();
      },
      doProjectMonkUncannyMetabolism: () => {
        projection = monkUncannyMetabolismProjection();
      },
      doSelectPaladinFightingStyle: () => {
        projection = paladinFightingStyleProjection();
      },
      doSelectRangerDeftExplorer: () => {
        projection = rangerDeftExplorerProjection();
      },
      doSelectRangerFightingStyle: () => {
        projection = rangerFightingStyleProjection();
      },
      doProjectWarlockPactMagic: () => {
        projection = warlockPactMagicProjection();
      },
      doSelectWizardScholar: () => {
        projection = wizardScholarProjection();
      },
      doSelectWizardEvocationSavant: () => {
        projection = wizardEvocationSavantProjection();
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function initialProjection(): ClassFeatureSelectedIdentityProjection {
  return {
    outcome: "init",
    featureUnitId: "none",
    linkedUnitId: "none",
    choiceCount: 0,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: false,
  };
}

function bardExpertiseProjection(): ClassFeatureSelectedIdentityProjection {
  const draft = completeBardExpertiseDraft();
  const selectedExpertiseSkills = selectedSkillsFromChoice(
    draft,
    authoredUnitId(BARD_EXPERTISE_UNIT_ID),
    CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  );
  if (!sameSkillList(selectedExpertiseSkills, BARD_EXPERTISE_SKILLS)) {
    throw new Error(
      `Expected Bard Expertise choices ${BARD_EXPERTISE_SKILLS.join(",")}, received ${selectedExpertiseSkills.join(",")}.`,
    );
  }
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected Bard Expertise selected identity draft to finalize, received ${finalized.tag}.`,
    );
  }
  const proficiencies = requireRight(
    characterBuildProficiencies(finalized.build, unitLibrary),
  );
  if (!sameSkillList(proficiencies.expertise, selectedExpertiseSkills)) {
    throw new Error(
      `Expected Bard Expertise projection ${selectedExpertiseSkills.join(",")}, received ${proficiencies.expertise.join(",")}.`,
    );
  }
  requiredBuildFeatureUnitId(finalized.build, BARD_EXPERTISE_UNIT_ID);
  return {
    outcome: "bard-expertise",
    featureUnitId: requiredSelectedChoiceFeatureUnitId(
      draft,
      BARD_EXPERTISE_UNIT_ID,
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    ),
    linkedUnitId: "none",
    choiceCount: selectedExpertiseSkills.length,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: true,
  };
}

function completeBardExpertiseDraft(): CharacterDraft {
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId("bard-expertise-selected-identity"),
  });
  const progression = classProgression(authoredUnitId(BARD_CLASS_UNIT_ID), 2);
  const preferredOptionIdsBySource = {
    [choiceSourceKey(BARD_CLASS_UNIT_ID, CLASS_SKILL_PROFICIENCY_CHOICE_KEY)]:
      BARD_SKILL_PROFICIENCIES.map(creationChoiceOptionId),
    [choiceSourceKey(
      BARD_EXPERTISE_UNIT_ID,
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    )]: BARD_EXPERTISE_SKILLS.map(creationChoiceOptionId),
  };

  for (let pass = 0; pass < 8; pass += 1) {
    const holes = discoverCreationHoles({ draft, unitLibrary });
    if (holes.length === 0) {
      return draft;
    }

    const result = fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: holes.map((hole) =>
        supportProfileFillForHole({
          hole,
          progression,
          preferredOptionIdsBySource,
        }),
      ),
    });
    if (result.tag !== "accepted") {
      throw new Error(
        `Expected Bard Expertise selected identity fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
      );
    }
    draft = result.draft;
  }

  throw new Error(
    `Bard Expertise selected identity fixture still has holes after iterative fills: ${JSON.stringify(
      discoverCreationHoles({ draft, unitLibrary }).map((hole) => hole.holeId),
    )}`,
  );
}

function completePaladinFightingStyleDraft(): CharacterDraft {
  return completeClassFeatureDraft({
    draftId: "paladin-fighting-style-selected-identity",
    progression: classProgression(authoredUnitId(PALADIN_CLASS_UNIT_ID), 2),
    preferredOptionIdsBySource: {
      [choiceSourceKey(
        PALADIN_FIGHTING_STYLE_UNIT_ID,
        PALADIN_FIGHTING_STYLE_CHOICE_KEY,
      )]: [creationChoiceOptionId("fighting_style_feat")],
      [choiceSourceKey(
        PALADIN_FIGHTING_STYLE_UNIT_ID,
        CLASS_FEATURE_FEAT_CHOICE_KEY,
      )]: [creationChoiceOptionId("defense")],
    },
  });
}

function completeRangerDeftExplorerDraft(): CharacterDraft {
  return completeClassFeatureDraft({
    draftId: "ranger-deft-explorer-selected-identity",
    progression: classProgression(authoredUnitId(RANGER_CLASS_UNIT_ID), 2),
    preferredOptionIdsBySource: rangerDeftExplorerOptionIds(),
  });
}

function completeRangerFightingStyleDraft(): CharacterDraft {
  return completeClassFeatureDraft({
    draftId: "ranger-fighting-style-selected-identity",
    progression: classProgression(authoredUnitId(RANGER_CLASS_UNIT_ID), 2),
    preferredOptionIdsBySource: {
      ...rangerDeftExplorerOptionIds(),
      [choiceSourceKey(
        RANGER_FIGHTING_STYLE_UNIT_ID,
        RANGER_FIGHTING_STYLE_CHOICE_KEY,
      )]: [creationChoiceOptionId("druidic_warrior")],
      [choiceSourceKey(
        RANGER_FIGHTING_STYLE_UNIT_ID,
        CLASS_CANTRIP_CHOICE_KEY,
      )]: [
        creationChoiceOptionId("guidance"),
        creationChoiceOptionId("starry_wisp"),
      ],
    },
  });
}

function completeWarlockPactMagicDraft(): CharacterDraft {
  return completeClassFeatureDraft({
    draftId: "warlock-pact-magic-selected-identity",
    progression: classProgression(authoredUnitId(WARLOCK_CLASS_UNIT_ID), 1),
    preferredOptionIdsBySource: {
      [choiceSourceKey(WARLOCK_CLASS_UNIT_ID, CLASS_CANTRIP_CHOICE_KEY)]: [
        creationChoiceOptionId("eldritch_blast"),
        creationChoiceOptionId("poison_spray"),
      ],
      [choiceSourceKey(WARLOCK_CLASS_UNIT_ID, CLASS_PREPARED_SPELL_CHOICE_KEY)]:
        [
          creationChoiceOptionId("charm_person"),
          creationChoiceOptionId("hellish_rebuke"),
        ],
    },
  });
}

function rangerDeftExplorerOptionIds(): PreferredOptionIdsBySource {
  return {
    [choiceSourceKey(RANGER_CLASS_UNIT_ID, CLASS_SKILL_PROFICIENCY_CHOICE_KEY)]:
      RANGER_SKILL_PROFICIENCIES.map(creationChoiceOptionId),
    [choiceSourceKey(
      RANGER_DEFT_EXPLORER_UNIT_ID,
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    )]: [creationChoiceOptionId("athletics")],
    [choiceSourceKey(
      RANGER_DEFT_EXPLORER_UNIT_ID,
      CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
    )]: [creationChoiceOptionId("Elvish"), creationChoiceOptionId("Gnomish")],
  };
}

function completeWizardScholarDraft(): CharacterDraft {
  return completeClassFeatureDraft({
    draftId: "wizard-scholar-selected-identity",
    progression: classProgression(authoredUnitId(WIZARD_CLASS_UNIT_ID), 2),
    preferredOptionIdsBySource: {
      [choiceSourceKey(
        WIZARD_CLASS_UNIT_ID,
        CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
      )]: [creationChoiceOptionId("insight"), creationChoiceOptionId("arcana")],
      [choiceSourceKey(
        WIZARD_SCHOLAR_UNIT_ID,
        CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
      )]: [creationChoiceOptionId("arcana")],
    },
  });
}

function completeWizardEvocationSavantDraft(): CharacterDraft {
  return completeClassFeatureDraft({
    draftId: "wizard-evocation-savant-selected-identity",
    progression: classProgression(authoredUnitId(WIZARD_CLASS_UNIT_ID), 3),
    preferredOptionIdsBySource: {
      [choiceSourceKey(
        WIZARD_CLASS_UNIT_ID,
        CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
      )]: [creationChoiceOptionId("insight"), creationChoiceOptionId("arcana")],
      [choiceSourceKey(
        WIZARD_SCHOLAR_UNIT_ID,
        CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
      )]: [creationChoiceOptionId("arcana")],
      [choiceSourceKey(WIZARD_CLASS_UNIT_ID, CLASS_SUBCLASS_CHOICE_KEY)]: [
        creationChoiceOptionId("subclass_wizard_evoker"),
      ],
      [choiceSourceKey(WIZARD_CLASS_UNIT_ID, WIZARD_SPELLBOOK_CHOICE_KEY)]: [
        creationChoiceOptionId("detect_magic"),
        creationChoiceOptionId("feather_fall"),
        creationChoiceOptionId("mage_armor"),
        creationChoiceOptionId("magic_missile"),
        creationChoiceOptionId("shield"),
        creationChoiceOptionId("sleep"),
        creationChoiceOptionId("thunderwave"),
        creationChoiceOptionId("chromatic_orb"),
        creationChoiceOptionId("mirror_image"),
        creationChoiceOptionId("misty_step"),
      ],
      [choiceSourceKey(
        WIZARD_EVOCATION_SAVANT_UNIT_ID,
        WIZARD_SPELLBOOK_CHOICE_KEY,
      )]: [
        creationChoiceOptionId("continual_flame"),
        creationChoiceOptionId("shatter"),
      ],
      [choiceSourceKey(WIZARD_CLASS_UNIT_ID, WIZARD_PREPARED_SPELL_CHOICE_KEY)]:
        [
          creationChoiceOptionId("magic_missile"),
          creationChoiceOptionId("shield"),
          creationChoiceOptionId("thunderwave"),
          creationChoiceOptionId("chromatic_orb"),
          creationChoiceOptionId("continual_flame"),
          creationChoiceOptionId("shatter"),
        ],
    },
  });
}

function completeClassFeatureDraft(input: {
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

    const result = fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: holes.map((hole) =>
        supportProfileFillForHole({
          hole,
          progression: input.progression,
          preferredOptionIdsBySource: input.preferredOptionIdsBySource,
        }),
      ),
    });
    if (result.tag !== "accepted") {
      throw new Error(
        `Expected class-feature selected identity fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
      );
    }
    draft = result.draft;
  }

  throw new Error(
    `Class-feature selected identity fixture still has holes after iterative fills: ${JSON.stringify(
      discoverCreationHoles({ draft, unitLibrary }).map((hole) => hole.holeId),
    )}`,
  );
}

function clericChannelDivinityProjection(): ClassFeatureSelectedIdentityProjection {
  const build = classBuild({
    startingClass: authoredUnitId("class_cleric"),
    totalLevel: 2,
  });
  const resource = requiredBuildResource(
    build,
    CLERIC_CHANNEL_DIVINITY_UNIT_ID,
  );
  if (resource.resource.kind !== "use_count") {
    throw new Error("Expected Cleric Channel Divinity use-count resource.");
  }
  const unit = unitLibrary.requireUnit(CLERIC_CHANNEL_DIVINITY_UNIT_ID);
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "resource_container"
  ) {
    throw new Error("Expected Cleric Channel Divinity resource container.");
  }
  if (resource.resource.cap.kind !== "threshold_tiers") {
    throw new Error(
      "Expected Cleric Channel Divinity threshold-tiered use-count resource.",
    );
  }
  if (unit.mechanics.resetCadence.kind !== "partial_short_full_long") {
    throw new Error(
      "Expected Cleric Channel Divinity partial Short Rest reset cadence.",
    );
  }
  return {
    outcome: "cleric-channel-divinity",
    featureUnitId: expectedClassFeatureUnitId(
      resource.unitId,
      CLERIC_CHANNEL_DIVINITY_UNIT_ID,
    ),
    linkedUnitId: "none",
    choiceCount: unit.mechanics.optionSet.initialOptions.length,
    resourceMaximum: resource.resource.cap.base,
    knownFormCount: 0,
    shortRestRefill: unit.mechanics.resetCadence.shortRestRefill,
    longRestRefillsAll: true,
    accepted: true,
  };
}

function druidWildShapeProjection(): ClassFeatureSelectedIdentityProjection {
  const build = classBuild({
    startingClass: authoredUnitId("class_druid"),
    totalLevel: 2,
  });
  const facts = requireDefined(
    requireRight(characterBuildDruidWildShapeFacts({ build, unitLibrary })),
    "Expected Druid Wild Shape facts.",
  );
  return {
    outcome: "druid-wild-shape",
    featureUnitId: expectedClassFeatureUnitId(
      facts.unitId,
      DRUID_WILD_SHAPE_UNIT_ID,
    ),
    linkedUnitId: "none",
    choiceCount: 0,
    resourceMaximum: facts.useCount.maximum,
    knownFormCount: facts.knownFormRoster.count,
    shortRestRefill: facts.useCount.shortRestRefill,
    longRestRefillsAll: facts.useCount.longRestRefillsAll,
    accepted: true,
  };
}

function druidWildCompanionProjection(): ClassFeatureSelectedIdentityProjection {
  const build = classBuild({
    startingClass: authoredUnitId("class_druid"),
    totalLevel: 2,
  });
  const featureUnitId = requiredBuildFeatureUnitId(
    build,
    DRUID_WILD_COMPANION_UNIT_ID,
  );
  const unit = unitLibrary.requireUnit(featureUnitId);
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "druid_wild_companion_spell_cast"
  ) {
    throw new Error("Expected Druid Wild Companion spell-cast feature.");
  }
  const linkedSpend = unit.mechanics.spendOptions.find(
    (option) => option.kind === "one_class_feature_use",
  );
  if (linkedSpend === undefined) {
    throw new Error("Expected Wild Companion to spend a class-feature use.");
  }
  return {
    outcome: "druid-wild-companion",
    featureUnitId,
    linkedUnitId: authoredUnitId(linkedSpend.resourceUnitId),
    choiceCount: unit.mechanics.spendOptions.length,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: true,
  };
}

function monksFocusProjection(): ClassFeatureSelectedIdentityProjection {
  const facts = requireDefined(
    requireRight(
      characterBuildMonksFocusFacts({
        build: classBuild({
          startingClass: authoredUnitId(MONK_CLASS_UNIT_ID),
          totalLevel: 2,
        }),
        unitLibrary,
      }),
    ),
    "Expected Monk's Focus facts.",
  );
  return {
    outcome: "monk-monks-focus",
    featureUnitId: expectedClassFeatureUnitId(
      authoredUnitId(facts.unitId),
      MONK_MONKS_FOCUS_UNIT_ID,
    ),
    linkedUnitId: "none",
    choiceCount: facts.initialOptions.length,
    resourceMaximum: facts.focusPointUseCount.maximum,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: facts.focusPointUseCount.longRestRefillsAll,
    accepted: true,
  };
}

function monkUncannyMetabolismProjection(): ClassFeatureSelectedIdentityProjection {
  const facts = requireDefined(
    requireRight(
      characterBuildMonkUncannyMetabolismFacts({
        build: classBuild({
          startingClass: authoredUnitId(MONK_CLASS_UNIT_ID),
          totalLevel: 2,
        }),
        unitLibrary,
      }),
    ),
    "Expected Monk Uncanny Metabolism facts.",
  );
  return {
    outcome: "monk-uncanny-metabolism",
    featureUnitId: expectedClassFeatureUnitId(
      authoredUnitId(facts.unitId),
      MONK_UNCANNY_METABOLISM_UNIT_ID,
    ),
    linkedUnitId: authoredUnitId(facts.focusRecovery.resourceUnitId),
    choiceCount: 0,
    resourceMaximum: 0,
    knownFormCount: facts.healing.martialArtsDie.dieSize,
    shortRestRefill: 0,
    longRestRefillsAll:
      facts.oncePerLongRestUse.resetCadence.kind === "long_rest",
    accepted: true,
  };
}

function paladinFightingStyleProjection(): ClassFeatureSelectedIdentityProjection {
  const draft = completePaladinFightingStyleDraft();
  const selectedBranch = selectedChoiceOptionIds(
    draft,
    authoredUnitId(PALADIN_FIGHTING_STYLE_UNIT_ID),
    PALADIN_FIGHTING_STYLE_CHOICE_KEY,
  );
  const selectedFeat = selectedChoiceOptionIds(
    draft,
    authoredUnitId(PALADIN_FIGHTING_STYLE_UNIT_ID),
    CLASS_FEATURE_FEAT_CHOICE_KEY,
  );
  if (
    selectedBranch[0] !== "fighting_style_feat" ||
    selectedFeat[0] !== "defense"
  ) {
    throw new Error("Expected Paladin Fighting Style Defense feat branch.");
  }
  const finalized = finalizeReadyBuild(draft, PALADIN_FIGHTING_STYLE_UNIT_ID);
  if (
    !characterBuildFeatureUnitIds(finalized, unitLibrary).includes(
      authoredUnitId("defense"),
    )
  ) {
    throw new Error("Expected Paladin Fighting Style to grant Defense.");
  }
  return {
    outcome: "paladin-fighting-style",
    featureUnitId: requiredSelectedChoiceFeatureUnitId(
      draft,
      PALADIN_FIGHTING_STYLE_UNIT_ID,
      PALADIN_FIGHTING_STYLE_CHOICE_KEY,
    ),
    linkedUnitId: authoredUnitId("defense"),
    choiceCount: selectedBranch.length + selectedFeat.length,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: true,
  };
}

function rangerDeftExplorerProjection(): ClassFeatureSelectedIdentityProjection {
  const draft = completeRangerDeftExplorerDraft();
  const selectedExpertise = selectedSkillsFromChoice(
    draft,
    authoredUnitId(RANGER_DEFT_EXPLORER_UNIT_ID),
    CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  );
  if (!sameSkillList(selectedExpertise, ["athletics"])) {
    throw new Error("Expected Ranger Deft Explorer Athletics Expertise.");
  }
  const selectedLanguages = selectedChoiceOptionIds(
    draft,
    authoredUnitId(RANGER_DEFT_EXPLORER_UNIT_ID),
    CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  );
  const finalized = finalizeReadyBuild(draft, RANGER_DEFT_EXPLORER_UNIT_ID);
  const proficiencies = requireRight(
    characterBuildProficiencies(finalized, unitLibrary),
  );
  if (!sameSkillList(proficiencies.expertise, ["athletics"])) {
    throw new Error("Expected Ranger Deft Explorer Expertise projection.");
  }
  return {
    outcome: "ranger-deft-explorer",
    featureUnitId: requiredSelectedChoiceFeatureUnitId(
      draft,
      RANGER_DEFT_EXPLORER_UNIT_ID,
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    ),
    linkedUnitId: "none",
    choiceCount: selectedExpertise.length + selectedLanguages.length,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: true,
  };
}

function rangerFightingStyleProjection(): ClassFeatureSelectedIdentityProjection {
  const draft = completeRangerFightingStyleDraft();
  const selectedBranch = selectedChoiceOptionIds(
    draft,
    authoredUnitId(RANGER_FIGHTING_STYLE_UNIT_ID),
    RANGER_FIGHTING_STYLE_CHOICE_KEY,
  );
  const selectedCantrips = selectedChoiceOptionIds(
    draft,
    authoredUnitId(RANGER_FIGHTING_STYLE_UNIT_ID),
    CLASS_CANTRIP_CHOICE_KEY,
  );
  if (
    selectedBranch[0] !== "druidic_warrior" ||
    selectedCantrips.join(",") !== "guidance,starry_wisp"
  ) {
    throw new Error("Expected Ranger Fighting Style Druidic Warrior branch.");
  }
  const finalized = finalizeReadyBuild(draft, RANGER_FIGHTING_STYLE_UNIT_ID);
  requiredBuildFeatureUnitId(finalized, RANGER_FIGHTING_STYLE_UNIT_ID);
  return {
    outcome: "ranger-fighting-style",
    featureUnitId: requiredSelectedChoiceFeatureUnitId(
      draft,
      RANGER_FIGHTING_STYLE_UNIT_ID,
      RANGER_FIGHTING_STYLE_CHOICE_KEY,
    ),
    linkedUnitId: authoredUnitId("guidance"),
    choiceCount: selectedBranch.length + selectedCantrips.length,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: true,
  };
}

function wizardScholarProjection(): ClassFeatureSelectedIdentityProjection {
  const draft = completeWizardScholarDraft();
  const selectedExpertise = selectedSkillsFromChoice(
    draft,
    authoredUnitId(WIZARD_SCHOLAR_UNIT_ID),
    CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  );
  if (!sameSkillList(selectedExpertise, ["arcana"])) {
    throw new Error("Expected Wizard Scholar Arcana Expertise.");
  }
  const finalized = finalizeReadyBuild(draft, WIZARD_SCHOLAR_UNIT_ID);
  const proficiencies = requireRight(
    characterBuildProficiencies(finalized, unitLibrary),
  );
  if (!sameSkillList(proficiencies.expertise, ["arcana"])) {
    throw new Error("Expected Wizard Scholar Expertise projection.");
  }
  return {
    outcome: "wizard-scholar",
    featureUnitId: requiredSelectedChoiceFeatureUnitId(
      draft,
      WIZARD_SCHOLAR_UNIT_ID,
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    ),
    linkedUnitId: "none",
    choiceCount: selectedExpertise.length,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: true,
  };
}

function wizardEvocationSavantProjection(): ClassFeatureSelectedIdentityProjection {
  const draft = completeWizardEvocationSavantDraft();
  const selectedSpellbookSpells = selectedChoiceOptionIds(
    draft,
    authoredUnitId(WIZARD_EVOCATION_SAVANT_UNIT_ID),
    WIZARD_SPELLBOOK_CHOICE_KEY,
  );
  if (selectedSpellbookSpells.join(",") !== "continual_flame,shatter") {
    throw new Error("Expected Wizard Evocation Savant spellbook selections.");
  }
  const finalized = finalizeReadyBuild(draft, WIZARD_EVOCATION_SAVANT_UNIT_ID);
  const spellbook =
    finalized.spellcasting?.sources.find(
      (source) => source.sourceUnitId === WIZARD_CLASS_UNIT_ID,
    )?.spellbook ?? [];
  if (
    !spellbook.includes(authoredUnitId("continual_flame")) ||
    !spellbook.includes(authoredUnitId("shatter"))
  ) {
    throw new Error("Expected Evocation Savant spells in Wizard spellbook.");
  }
  return {
    outcome: "wizard-evocation-savant",
    featureUnitId: requiredSelectedChoiceFeatureUnitId(
      draft,
      WIZARD_EVOCATION_SAVANT_UNIT_ID,
      WIZARD_SPELLBOOK_CHOICE_KEY,
    ),
    linkedUnitId: authoredUnitId("shatter"),
    choiceCount: selectedSpellbookSpells.length,
    resourceMaximum: 0,
    knownFormCount: 0,
    shortRestRefill: 0,
    longRestRefillsAll: false,
    accepted: true,
  };
}

function warlockPactMagicProjection(): ClassFeatureSelectedIdentityProjection {
  const draft = completeWarlockPactMagicDraft();
  const selectedCantrips = selectedChoiceOptionIds(
    draft,
    authoredUnitId(WARLOCK_CLASS_UNIT_ID),
    CLASS_CANTRIP_CHOICE_KEY,
  );
  const selectedPreparedSpells = selectedChoiceOptionIds(
    draft,
    authoredUnitId(WARLOCK_CLASS_UNIT_ID),
    CLASS_PREPARED_SPELL_CHOICE_KEY,
  );
  if (selectedCantrips.join(",") !== "eldritch_blast,poison_spray") {
    throw new Error("Expected Warlock Pact Magic cantrip selections.");
  }
  if (selectedPreparedSpells.join(",") !== "charm_person,hellish_rebuke") {
    throw new Error("Expected Warlock Pact Magic prepared spell selections.");
  }

  const finalized = finalizeReadyBuild(draft, WARLOCK_PACT_MAGIC_UNIT_ID);
  const warlockSource = finalized.spellcasting?.sources.find(
    (source) => source.sourceUnitId === WARLOCK_CLASS_UNIT_ID,
  );
  if (
    warlockSource === undefined ||
    warlockSource.spellcastingAbility !== "cha" ||
    warlockSource.spellcastingFocuses.join(",") !== "arcane_focus"
  ) {
    throw new Error("Expected Warlock Pact Magic spellcasting source.");
  }
  const pactMagic = finalized.spellcasting?.slotPools.pactMagic;
  if (
    pactMagic === undefined ||
    pactMagic.kind !== "pactMagic" ||
    pactMagic.count !== 1 ||
    pactMagic.slotLevel !== 1
  ) {
    throw new Error("Expected level-1 Warlock Pact Magic slot pool.");
  }

  return {
    outcome: "warlock-pact-magic",
    featureUnitId: requiredBuildFeatureUnitId(
      finalized,
      WARLOCK_PACT_MAGIC_UNIT_ID,
    ),
    linkedUnitId: warlockSource.sourceUnitId,
    choiceCount: selectedCantrips.length + selectedPreparedSpells.length,
    resourceMaximum: pactMagic.count,
    knownFormCount: pactMagic.slotLevel,
    shortRestRefill: pactMagic.count,
    longRestRefillsAll: true,
    accepted: true,
  };
}

function finalizeReadyBuild(
  draft: CharacterDraft,
  unitId: ClassFeatureSelectedIdentityUnitId,
): CharacterBuild {
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected ${unitId} selected identity draft to finalize, received ${finalized.tag}.`,
    );
  }
  requiredBuildFeatureUnitId(finalized.build, unitId);
  return finalized.build;
}

function classProgression(
  classUnitIdValue: UnitRecord["id"],
  totalLevel: 1 | 2 | 3,
): CharacterProgression {
  return {
    startingClass: classUnitId(classUnitIdValue),
    advancements: Array.from({ length: totalLevel - 1 }, () => ({
      classUnitId: classUnitId(classUnitIdValue),
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
    })),
  };
}

function classBuild(input: {
  readonly startingClass: UnitRecord["id"];
  readonly totalLevel: 2;
  readonly proficiencyChoices?: CharacterBuild["proficiencyChoices"];
}): CharacterBuildProjection {
  return {
    progression: {
      startingClass: classUnitId(input.startingClass),
      advancements: Array.from({ length: input.totalLevel - 1 }, () => ({
        classUnitId: classUnitId(input.startingClass),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireRight(
      abilityScoreAssignment({
        str: 13,
        dex: 14,
        con: 13,
        int: 8,
        wis: 16,
        cha: 10,
      }),
    ),
    proficiencyChoices: input.proficiencyChoices ?? [],
    features: [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

type PreferredOptionIdsBySource = Readonly<
  Record<string, readonly CreationChoiceOptionId[]>
>;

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
    return {
      kind: "abilityScores",
      holeId: hole.holeId,
      method: "standardArray",
      value: requireRight(
        abilityScoreAssignment({
          str: 8,
          dex: 14,
          con: 13,
          int: 10,
          wis: 12,
          cha: 15,
        }),
      ),
    };
  }

  const supportedOptionIds = supportedHoleOptionIds(hole);
  if (supportedOptionIds === undefined) {
    throw new Error(
      `No support-profile options for class-feature selected identity hole ${hole.holeId}.`,
    );
  }
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY &&
    supportedOptionIds.includes(creationChoiceOptionId("weapon_quarterstaff"))
  ) {
    return {
      kind: "choice",
      holeId: hole.holeId,
      optionIds: [creationChoiceOptionId("weapon_quarterstaff")],
    };
  }
  const selectedOptionIds = (
    preferredOptionIdsForHole({
      hole,
      preferredOptionIdsBySource: input.preferredOptionIdsBySource,
    }) ?? hole.options.map((option) => option.optionId)
  )
    .filter((optionId) =>
      hole.options.some((option) => option.optionId === optionId),
    )
    .filter((optionId) => supportedOptionIds.includes(optionId))
    .slice(0, choiceCardinalityBounds(hole.cardinality).max);
  if (
    selectedOptionIds.length < choiceCardinalityBounds(hole.cardinality).max
  ) {
    throw new Error(
      `Not enough support-profile options for class-feature selected identity hole ${hole.holeId}.`,
    );
  }

  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds: selectedOptionIds,
  };
}

function preferredOptionIdsForHole(input: {
  readonly hole: Extract<CreationHole, { readonly kind: "choice" }>;
  readonly preferredOptionIdsBySource: PreferredOptionIdsBySource;
}): readonly CreationChoiceOptionId[] | undefined {
  const source = input.hole.source;
  if (source.tag === "draft" && source.path === "draft.background") {
    return [creationChoiceOptionId("background_soldier")];
  }
  if (source.tag === "draft" && source.path === "draft.species") {
    return [creationChoiceOptionId("species_orc")];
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

function requiredSelectedChoiceFeatureUnitId(
  draft: CharacterDraft,
  unitId: ClassFeatureSelectedIdentityUnitId,
  choiceKey: UnitChoiceKey,
): ClassFeatureSelectedIdentityUnitId {
  const selection = draft.selections.choices.find(
    (candidate) =>
      candidate.kind === "unitChoice" &&
      candidate.source.unitId === unitId &&
      candidate.source.choiceKey === choiceKey,
  );
  if (selection !== undefined) return unitId;
  throw new Error(`Expected selected Unit choice from ${unitId}/${choiceKey}.`);
}

function selectedSkillsFromChoice(
  draft: CharacterDraft,
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): readonly Skill[] {
  return draft.selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.unitId === unitId &&
    selection.source.choiceKey === choiceKey
      ? selection.options.flatMap((option) =>
          skillFromOptionId(option.optionId),
        )
      : [],
  );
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

function skillFromOptionId(optionId: CreationChoiceOptionId): readonly Skill[] {
  const skill = SKILLS.find((candidate) => candidate === optionId);
  return skill === undefined ? [] : [skill];
}

function sameSkillList(
  left: readonly Skill[],
  right: readonly Skill[],
): boolean {
  return (
    left.length === right.length &&
    left.every((skill, index) => skill === right[index])
  );
}

function choiceSourceKey(unitId: string, choiceKey: UnitChoiceKey): string {
  return `${unitId}/${choiceKey}`;
}

function requiredBuildResource(
  build: CharacterBuildProjection,
  unitId: ClassFeatureSelectedIdentityUnitId,
): ReturnType<typeof characterBuildResources>[number] {
  const resource = characterBuildResources(build, unitLibrary).find(
    (candidate) => candidate.unitId === unitId,
  );
  if (resource !== undefined) return resource;
  throw new Error(`Expected CharacterBuild resource ${unitId}.`);
}

function requiredBuildFeatureUnitId(
  build: CharacterBuildProjection,
  unitId: ClassFeatureSelectedIdentityUnitId,
): ClassFeatureSelectedIdentityUnitId {
  if (
    characterBuildFeatureUnitIds(build, unitLibrary).some(
      (candidate) => candidate === unitId,
    )
  ) {
    return unitId;
  }
  throw new Error(`Expected CharacterBuild feature Unit ${unitId}.`);
}

function expectedClassFeatureUnitId(
  actual: UnitRecord["id"],
  expected: ClassFeatureSelectedIdentityUnitId,
): ClassFeatureSelectedIdentityUnitId {
  if (actual === expected) return expected;
  throw new Error(
    `Expected class-feature Unit ${expected}, received ${actual}.`,
  );
}

function normalizeClassFeatureSelectedIdentityQuintState(
  raw: unknown,
): ClassFeatureSelectedIdentityProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  return {
    outcome: outcomeField(state["outcome"]),
    featureUnitId: featureUnitIdField(state["featureUnitId"]),
    linkedUnitId: authoredUnitId(
      stringField(state["linkedUnitId"], "qState.linkedUnitId"),
    ),
    choiceCount: numberFromQuintInt(state["choiceCount"], "qState.choiceCount"),
    resourceMaximum: numberFromQuintInt(
      state["resourceMaximum"],
      "qState.resourceMaximum",
    ),
    knownFormCount: numberFromQuintInt(
      state["knownFormCount"],
      "qState.knownFormCount",
    ),
    shortRestRefill: numberFromQuintInt(
      state["shortRestRefill"],
      "qState.shortRestRefill",
    ),
    longRestRefillsAll: booleanField(
      state["longRestRefillsAll"],
      "qState.longRestRefillsAll",
    ),
    accepted: booleanField(state["accepted"], "qState.accepted"),
  };
}

function compareClassFeatureSelectedIdentityState(
  runtime: ClassFeatureSelectedIdentityProjection,
  quint: ClassFeatureSelectedIdentityProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) throw new Error(error.message);
    throw error;
  }
  return true;
}

function featureUnitIdField(
  raw: unknown,
): ClassFeatureSelectedIdentityProjection["featureUnitId"] {
  if (
    raw === "none" ||
    raw === BARD_EXPERTISE_UNIT_ID ||
    raw === CLERIC_CHANNEL_DIVINITY_UNIT_ID ||
    raw === DRUID_WILD_SHAPE_UNIT_ID ||
    raw === DRUID_WILD_COMPANION_UNIT_ID ||
    raw === MONK_MONKS_FOCUS_UNIT_ID ||
    raw === MONK_UNCANNY_METABOLISM_UNIT_ID ||
    raw === PALADIN_FIGHTING_STYLE_UNIT_ID ||
    raw === RANGER_DEFT_EXPLORER_UNIT_ID ||
    raw === RANGER_FIGHTING_STYLE_UNIT_ID ||
    raw === WARLOCK_PACT_MAGIC_UNIT_ID ||
    raw === WIZARD_SCHOLAR_UNIT_ID ||
    raw === WIZARD_EVOCATION_SAVANT_UNIT_ID
  ) {
    return raw;
  }
  throw new Error(
    `Unknown class-feature selected identity Unit id ${String(raw)}.`,
  );
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint class-feature selected identity state.");
  }
  return Object.fromEntries(Object.entries(raw));
}

function recordField(
  raw: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, unknown>> {
  const value = raw[field];
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Expected Quint record field ${field}.`);
  }
  return Object.fromEntries(Object.entries(value));
}

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected string field ${field}.`);
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected boolean field ${field}.`);
}

const qntOutcomeByVariant = {
  CharacterCreationClassFeatureSelectedIdentityInit: "init",
  CharacterCreationClassFeatureSelectedIdentityBardExpertise: "bard-expertise",
  CharacterCreationClassFeatureSelectedIdentityClericChannelDivinity:
    "cleric-channel-divinity",
  CharacterCreationClassFeatureSelectedIdentityDruidWildShape:
    "druid-wild-shape",
  CharacterCreationClassFeatureSelectedIdentityDruidWildCompanion:
    "druid-wild-companion",
  CharacterCreationClassFeatureSelectedIdentityMonkMonksFocus:
    "monk-monks-focus",
  CharacterCreationClassFeatureSelectedIdentityMonkUncannyMetabolism:
    "monk-uncanny-metabolism",
  CharacterCreationClassFeatureSelectedIdentityPaladinFightingStyle:
    "paladin-fighting-style",
  CharacterCreationClassFeatureSelectedIdentityRangerDeftExplorer:
    "ranger-deft-explorer",
  CharacterCreationClassFeatureSelectedIdentityRangerFightingStyle:
    "ranger-fighting-style",
  CharacterCreationClassFeatureSelectedIdentityWarlockPactMagic:
    "warlock-pact-magic",
  CharacterCreationClassFeatureSelectedIdentityWizardScholar: "wizard-scholar",
  CharacterCreationClassFeatureSelectedIdentityWizardEvocationSavant:
    "wizard-evocation-savant",
} as const;

function outcomeField(
  raw: unknown,
): (typeof qntOutcomeByVariant)[keyof typeof qntOutcomeByVariant] {
  const tag = nullaryVariantTag(raw, "qState.outcome");
  const outcome = Object.entries(qntOutcomeByVariant).find(
    ([variant]) => variant === tag,
  )?.[1];
  if (outcome !== undefined) return outcome;
  throw new Error(`Unknown Quint outcome variant ${tag}.`);
}

function nullaryVariantTag(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  if (raw !== null && typeof raw === "object" && "tag" in raw) {
    const record = Object.fromEntries(Object.entries(raw));
    const tag = record["tag"];
    if (typeof tag === "string") return tag;
  }
  throw new Error(`Expected Quint variant field ${field}.`);
}

function requireRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const left = result.failure;
  if (
    left !== null &&
    typeof left === "object" &&
    "message" in left &&
    typeof left.message === "string"
  ) {
    throw new Error(left.message);
  }
  throw new Error(JSON.stringify(left));
}

function requireDefined<T>(value: T, message: string): NonNullable<T> {
  if (value !== undefined && value !== null) return value;
  throw new Error(message);
}
