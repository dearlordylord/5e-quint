import { progressionClassPath } from "./character-progression-types.ts";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import * as path from "node:path";

import { defineDriver, run, stateCheck } from "@firfi/quint-connect";
import { describe, expect, test } from "vitest";
import { Result, Option } from "effect";
import { readClassCreationFacts } from "@dnd/surface/surface/character-creation-readers";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";

import {
  characterBuildProficiencies,
  characterBuildUnitRefs,
  characterDraftId,
  choiceCardinalityBounds,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  type CharacterDraft,
  type CreationChoiceOptionId,
  type CreationHole,
  type UnitCatalog,
} from "./index.ts";
import {
  CLASS_SUBCLASS_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  DEFAULT_MAX_FILL_PASSES,
  completeSupportedProgressionDraft,
  requireAcceptedBatch,
  supportedFillForHole,
  testProgression,
  testUnitChoiceSourceKey,
  type PreferredSupportedFillOptionIdsBySource,
} from "./supported-progression-fill.test-support.ts";
import { eligibleExpertiseSkills } from "./discovery.ts";
import { wizardSpellcastingCreationAtLevel } from "./class-spellcasting.ts";

// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-CLASS-WIZARD-SCHOLAR wizard_scholar
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-WIZARD-EVOKER-EVOCATION-SAVANT wizard_evocation_savant
// KERNEL-COVERAGE: parity-witness CREATION.SKILL_EXPERTISE.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.skill-expertise-choice
// KERNEL-COVERAGE: parity-witness CREATION.WIZARD_SPELLBOOK_LEARNING.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.wizard-spellbook-learning-choice

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}

const unitLibrary = unitCatalogResult.catalog;

const WIZARD_EVOCATION_SAVANT_UNIT_ID = "wizard_evocation_savant";
type WizardEvocationSavantGrantReplayScenario =
  | "init"
  | "wizard-evocation-savant-level3-creation";
type WizardEvocationSavantGrantProjection = {
  readonly outcome: WizardEvocationSavantGrantReplayScenario;
  readonly featureUnitId: UnitRecord["id"] | "none";
  readonly acquisitionChoiceCount: number;
  readonly acquisitionMaximumSpellLevel: number;
  readonly laterSlotAccessChoiceCount: number;
  readonly laterSlotAccessTimingKind: string;
  readonly laterSlotAccessCreatesCreationHole: boolean;
  readonly level3CreationChoiceCount: number;
  readonly finalSpellbookAddedCount: number;
  readonly finalSpellbookTotalCount: number;
  readonly firstLaterSlotAccessCharacterLevel: number;
  readonly firstLaterNewSlotLevel: number;
};
type CreationChoiceHole = Extract<CreationHole, { readonly kind: "choice" }>;
const wizardEvocationSavantGrantDriverSchema = {
  init: {},
  doProjectLevel3Creation: {},
  step: {},
} as const;

describe("Wizard Scholar", () => {
  test("finalizes one listed owned skill as Scholar Expertise", () => {
    const wizard = completeSupportedProgressionDraft({
      draftId: "draft:srd-level-2-wizard-scholar",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_wizard"),
        2,
      ),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("insight"),
          creationChoiceOptionId("arcana"),
        ],
      },
    });
    const selectedScholarExpertise = selectedChoiceOptionIds(
      wizard,
      authoredUnitId("wizard_scholar"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    );

    expect(selectedScholarExpertise).toEqual(["arcana"]);

    const wizardBuild = finalizeCharacterDraft({ draft: wizard, unitLibrary });
    expect(wizardBuild.tag).toBe("ready");
    if (wizardBuild.tag !== "ready") {
      return;
    }

    const proficiencies = expectRight(
      characterBuildProficiencies(wizardBuild.build, unitLibrary),
    );
    expect(proficiencies.skills).toEqual(
      expect.arrayContaining(["insight", "arcana"]),
    );
    expect(proficiencies.expertise).toEqual(["arcana"]);
    expect(wizardBuild.build.spellcasting?.sources[0]?.spellbook).toHaveLength(
      8,
    );
    expect(
      wizardBuild.build.spellcasting?.sources[0]?.preparedSpells,
    ).toHaveLength(5);
    expect(
      wizardBuild.build.spellcasting?.slotPools.spellcasting?.slots,
    ).toEqual([{ spellLevel: 1, count: 3 }]);
    expect(
      characterBuildUnitRefs(wizardBuild.build, unitLibrary).map(
        (ref) => ref.unitId,
      ),
    ).toContain("wizard_scholar");
  });

  test("rejects Scholar Expertise outside the listed skills", () => {
    const wizard = completeSupportedProgressionDraft({
      draftId: "draft:srd-level-2-wizard-invalid-scholar",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_wizard"),
        2,
      ),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("insight"),
          creationChoiceOptionId("arcana"),
        ],
      },
    });
    const invalidScholar: CharacterDraft = {
      ...wizard,
      selections: {
        ...wizard.selections,
        choices: wizard.selections.choices.map((choice) =>
          choice.kind === "unitChoice" &&
          choice.source.unitId === "wizard_scholar" &&
          choice.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY
            ? {
                ...choice,
                options: choice.options.map((option) => ({
                  ...option,
                  optionId: creationChoiceOptionId("insight"),
                })),
              }
            : choice,
        ),
      },
    };

    expect(
      finalizeCharacterDraft({ draft: invalidScholar, unitLibrary }),
    ).toMatchObject({
      tag: "invalid",
    });
  });

  test("repairs a prepared spell that is absent from the selected spellbook", () => {
    const completeDraft = completeSupportedProgressionDraft({
      draftId: "draft:srd-level-2-wizard-prepared-spell-repair",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_wizard"),
        2,
      ),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          WIZARD_SPELLBOOK_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("detect_magic"),
          creationChoiceOptionId("feather_fall"),
          creationChoiceOptionId("mage_armor"),
          creationChoiceOptionId("magic_missile"),
          creationChoiceOptionId("sleep"),
          creationChoiceOptionId("thunderwave"),
          creationChoiceOptionId("burning_hands"),
          creationChoiceOptionId("alarm"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          WIZARD_PREPARED_SPELL_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("detect_magic"),
          creationChoiceOptionId("mage_armor"),
          creationChoiceOptionId("magic_missile"),
          creationChoiceOptionId("alarm"),
          creationChoiceOptionId("sleep"),
        ],
      },
    });
    const invalidDraft: CharacterDraft = {
      ...completeDraft,
      selections: {
        ...completeDraft.selections,
        choices: completeDraft.selections.choices.map((choice) =>
          choice.kind === "unitChoice" &&
          choice.source.unitId === authoredUnitId("class_wizard") &&
          choice.source.choiceKey === WIZARD_PREPARED_SPELL_CHOICE_KEY
            ? {
                ...choice,
                options: choice.options.map((option) =>
                  option.optionId === creationChoiceOptionId("alarm")
                    ? {
                        optionId: creationChoiceOptionId("shield"),
                        unitRef: {
                          unitId: authoredUnitId("shield"),
                        },
                      }
                    : option,
                ),
              }
            : choice,
        ),
      },
    };
    const invalidFinalization = finalizeCharacterDraft({
      draft: invalidDraft,
      unitLibrary,
    });
    expect(invalidFinalization).toMatchObject({
      tag: "invalid",
      issues: [
        {
          tag: "unsupportedFinalization",
          cause: { tag: "preparedSpellSelectionMismatch" },
        },
      ],
    });

    const classWizardPreparedSource = testUnitChoiceSourceKey(
      authoredUnitId("class_wizard"),
      WIZARD_PREPARED_SPELL_CHOICE_KEY,
    );
    const repairHole = discoverCreationHoles({
      draft: invalidDraft,
      unitLibrary,
    }).find(
      (hole) =>
        hole.kind === "choice" &&
        hole.source.tag === "unitChoice" &&
        testUnitChoiceSourceKey(hole.source.unitId, hole.source.choiceKey) ===
          classWizardPreparedSource,
    );
    expect(repairHole).toMatchObject({
      kind: "choice",
      cardinality: { tag: "exactly", count: 5 },
      options: expect.arrayContaining([
        expect.objectContaining({
          optionId: creationChoiceOptionId("detect_magic"),
        }),
        expect.objectContaining({ optionId: creationChoiceOptionId("alarm") }),
      ]),
    });
    if (repairHole?.kind !== "choice") return;
    expect(repairHole.options).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          optionId: creationChoiceOptionId("shield"),
        }),
      ]),
    );
    const invalidRepair = fillCreationHoles({
      draft: invalidDraft,
      unitLibrary,
      expectedRevision: invalidDraft.revision,
      fills: [
        {
          kind: "choice",
          holeId: repairHole.holeId,
          optionIds: [
            creationChoiceOptionId("detect_magic"),
            creationChoiceOptionId("mage_armor"),
            creationChoiceOptionId("magic_missile"),
            creationChoiceOptionId("sleep"),
            creationChoiceOptionId("shield"),
          ],
        },
      ],
    });
    expect(invalidRepair).toMatchObject({
      tag: "rejected",
      draft: invalidDraft,
      issues: [{ code: "invalidChoice" }],
    });

    const unrelatedChoices = invalidDraft.selections.choices.filter(
      (choice) =>
        !(
          choice.kind === "unitChoice" &&
          testUnitChoiceSourceKey(
            choice.source.unitId,
            choice.source.choiceKey,
          ) === classWizardPreparedSource
        ),
    );
    const repaired = fillCreationHoles({
      draft: invalidDraft,
      unitLibrary,
      expectedRevision: invalidDraft.revision,
      fills: [
        {
          kind: "choice",
          holeId: repairHole.holeId,
          optionIds: [
            creationChoiceOptionId("detect_magic"),
            creationChoiceOptionId("mage_armor"),
            creationChoiceOptionId("magic_missile"),
            creationChoiceOptionId("sleep"),
            creationChoiceOptionId("alarm"),
          ],
        },
      ],
    });
    expect(repaired.tag).toBe("accepted");
    if (repaired.tag !== "accepted") return;
    expect(repaired.draft.revision).toBe(invalidDraft.revision + 1);
    expect(repaired.draft.selections.choices).toEqual(
      expect.arrayContaining(unrelatedChoices),
    );
    expect(
      repaired.draft.selections.choices.filter(
        (choice) =>
          choice.kind === "unitChoice" &&
          testUnitChoiceSourceKey(
            choice.source.unitId,
            choice.source.choiceKey,
          ) === classWizardPreparedSource,
      ),
    ).toHaveLength(1);
    expect(repaired.finalization.tag).toBe("ready");

    const shortSpellbookSelection: CharacterDraft = {
      ...invalidDraft,
      selections: {
        ...invalidDraft.selections,
        choices: invalidDraft.selections.choices.map((choice) =>
          choice.kind === "unitChoice" &&
          testUnitChoiceSourceKey(
            choice.source.unitId,
            choice.source.choiceKey,
          ) ===
            testUnitChoiceSourceKey(
              authoredUnitId("class_wizard"),
              WIZARD_SPELLBOOK_CHOICE_KEY,
            )
            ? { ...choice, options: choice.options.slice(0, 1) }
            : choice,
        ),
      },
    };
    expect(
      discoverCreationHoles({
        draft: shortSpellbookSelection,
        unitLibrary,
      }).some(
        (hole) =>
          hole.kind === "choice" &&
          hole.source.tag === "unitChoice" &&
          testUnitChoiceSourceKey(hole.source.unitId, hole.source.choiceKey) ===
            classWizardPreparedSource,
      ),
    ).toBe(false);

    const withoutSpellbookSelection: CharacterDraft = {
      ...invalidDraft,
      selections: {
        ...invalidDraft.selections,
        choices: invalidDraft.selections.choices.filter(
          (choice) =>
            !(
              choice.kind === "unitChoice" &&
              testUnitChoiceSourceKey(
                choice.source.unitId,
                choice.source.choiceKey,
              ) ===
                testUnitChoiceSourceKey(
                  authoredUnitId("class_wizard"),
                  WIZARD_SPELLBOOK_CHOICE_KEY,
                )
            ),
        ),
      },
    };
    expect(
      discoverCreationHoles({
        draft: withoutSpellbookSelection,
        unitLibrary,
      }).some(
        (hole) =>
          hole.kind === "choice" &&
          hole.source.tag === "unitChoice" &&
          testUnitChoiceSourceKey(hole.source.unitId, hole.source.choiceKey) ===
            classWizardPreparedSource,
      ),
    ).toBe(false);

    const withoutPreparedSelection: CharacterDraft = {
      ...invalidDraft,
      selections: {
        ...invalidDraft.selections,
        choices: invalidDraft.selections.choices.filter(
          (choice) =>
            !(
              choice.kind === "unitChoice" &&
              testUnitChoiceSourceKey(
                choice.source.unitId,
                choice.source.choiceKey,
              ) === classWizardPreparedSource
            ),
        ),
      },
    };
    expect(
      discoverCreationHoles({
        draft: withoutPreparedSelection,
        unitLibrary,
      }).some(
        (hole) =>
          hole.kind === "choice" &&
          hole.source.tag === "unitChoice" &&
          testUnitChoiceSourceKey(hole.source.unitId, hole.source.choiceKey) ===
            classWizardPreparedSource,
      ),
    ).toBe(true);
  });

  test("rejects Scholar Expertise in a skill that already has Expertise", () => {
    const expertWizardUnitLibrary = unitCatalogWithWizardPriorExpertise();
    const wizard = completeSupportedProgressionDraft({
      unitLibrary: expertWizardUnitLibrary,
      draftId: "draft:srd-level-2-wizard-duplicate-scholar-expertise",
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_wizard"),
        2,
      ),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("arcana"),
          creationChoiceOptionId("history"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("wizard_scholar"),
          CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        )]: [creationChoiceOptionId("history")],
      },
    });
    const duplicateScholarExpertise: CharacterDraft = {
      ...wizard,
      selections: {
        ...wizard.selections,
        choices: wizard.selections.choices.map((choice) => {
          if (
            choice.kind === "unitChoice" &&
            choice.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY &&
            choice.source.unitId === "rogue_expertise"
          ) {
            return {
              ...choice,
              options: [
                { optionId: creationChoiceOptionId("arcana") },
                { optionId: creationChoiceOptionId("athletics") },
              ],
            };
          }
          if (
            choice.kind === "unitChoice" &&
            choice.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY &&
            choice.source.unitId === "wizard_scholar"
          ) {
            return {
              ...choice,
              options: choice.options.map((option) => ({
                ...option,
                optionId: creationChoiceOptionId("arcana"),
              })),
            };
          }

          return choice;
        }),
      },
    };

    expect(
      finalizeCharacterDraft({
        draft: duplicateScholarExpertise,
        unitLibrary: expertWizardUnitLibrary,
      }),
    ).toMatchObject({
      tag: "invalid",
    });
  });

  test("excludes existing Expertise from listed owned skill eligibility", () => {
    expect(
      eligibleExpertiseSkills(
        {
          kind: "listed_owned_skill_proficiencies_without_expertise",
          skills: ["arcana", "history"],
        },
        ["arcana", "history"],
        ["arcana"],
      ),
    ).toEqual(["history"]);
  });

  test("does not reuse lower Wizard spellcasting progression rows", () => {
    const classFacts = readableClassFacts(authoredUnitId("class_wizard"));
    if (
      !("spellcasting" in classFacts) ||
      classFacts.spellcasting.kind !== "wizard_spellcasting_creation"
    ) {
      throw new Error("Expected Wizard spellcasting creation facts.");
    }

    expect(
      wizardSpellcastingCreationAtLevel(classFacts.spellcasting, 3),
    ).toMatchObject({
      spellbookAccess: { choose: 10 },
      preparedAccess: { choose: 6 },
      spellSlotProjection: {
        slots: [
          { spellLevel: 1, count: 4 },
          { spellLevel: 2, count: 2 },
        ],
      },
    });
  });

  test("discovers and finalizes Evocation Savant spellbook choices", () => {
    const wizard = completeSupportedProgressionDraft({
      draftId: "draft:srd-level-3-wizard-evocation-savant",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_wizard"),
        3,
      ),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("insight"),
          creationChoiceOptionId("arcana"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          CLASS_SUBCLASS_CHOICE_KEY,
        )]: [creationChoiceOptionId("subclass_wizard_evoker")],
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          WIZARD_SPELLBOOK_CHOICE_KEY,
        )]: [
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
        [testUnitChoiceSourceKey(
          authoredUnitId("wizard_evocation_savant"),
          WIZARD_SPELLBOOK_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("continual_flame"),
          creationChoiceOptionId("shatter"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          WIZARD_PREPARED_SPELL_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("magic_missile"),
          creationChoiceOptionId("shield"),
          creationChoiceOptionId("thunderwave"),
          creationChoiceOptionId("chromatic_orb"),
          creationChoiceOptionId("continual_flame"),
          creationChoiceOptionId("shatter"),
        ],
      },
    });

    expect(
      selectedChoiceOptionIds(
        wizard,
        authoredUnitId("wizard_evocation_savant"),
        WIZARD_SPELLBOOK_CHOICE_KEY,
      ),
    ).toEqual([
      creationChoiceOptionId("continual_flame"),
      creationChoiceOptionId("shatter"),
    ]);

    const wizardBuild = finalizeCharacterDraft({ draft: wizard, unitLibrary });
    expect(wizardBuild.tag).toBe("ready");
    if (wizardBuild.tag !== "ready") {
      return;
    }

    expect(wizardBuild.build.spellcasting?.sources[0]?.spellbook).toEqual(
      expect.arrayContaining(["continual_flame", "shatter"]),
    );
    expect(wizardBuild.build.spellcasting?.sources[0]?.spellbook).toHaveLength(
      12,
    );
    expect(wizardBuild.build.spellcasting?.sources[0]?.preparedSpells).toEqual(
      expect.arrayContaining(["continual_flame", "shatter"]),
    );
    expect(
      characterBuildUnitRefs(wizardBuild.build, unitLibrary).map(
        (ref) => ref.unitId,
      ),
    ).toEqual(
      expect.arrayContaining([
        "subclass_wizard_evoker",
        "wizard_evocation_savant",
      ]),
    );
  });

  test("replays Evocation Savant acquisition versus later slot-access grant", async () => {
    await run({
      spec: path.resolve(
        import.meta.dirname,
        "../character-creation-wizard-evocation-savant.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createWizardEvocationSavantGrantDriver(),
      backend: "typescript",
      nTraces: 1,
      maxSteps: 1,
      stateCheck: stateCheck(
        normalizeWizardEvocationSavantGrantQuintState,
        compareWizardEvocationSavantGrantState,
      ),
    });
  }, 120_000);

  test("rejects duplicate Evocation Savant spellbook selections", () => {
    const wizard = completeSupportedProgressionDraft({
      draftId: "draft:srd-level-3-wizard-duplicate-evocation-savant",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_wizard"),
        3,
      ),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("insight"),
          creationChoiceOptionId("arcana"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("class_wizard"),
          WIZARD_SPELLBOOK_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("detect_magic"),
          creationChoiceOptionId("feather_fall"),
          creationChoiceOptionId("mage_armor"),
          creationChoiceOptionId("magic_missile"),
          creationChoiceOptionId("shield"),
          creationChoiceOptionId("sleep"),
          creationChoiceOptionId("thunderwave"),
          creationChoiceOptionId("chromatic_orb"),
          creationChoiceOptionId("continual_flame"),
          creationChoiceOptionId("misty_step"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("wizard_evocation_savant"),
          WIZARD_SPELLBOOK_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("continual_flame"),
          creationChoiceOptionId("shatter"),
        ],
      },
    });

    expect(
      finalizeCharacterDraft({ draft: wizard, unitLibrary }),
    ).toMatchObject({
      tag: "invalid",
    });
  });
});

function createWizardEvocationSavantGrantDriver() {
  return defineDriver(wizardEvocationSavantGrantDriverSchema, () => {
    let projection = initialWizardEvocationSavantGrantProjection();

    function reset(): void {
      projection = initialWizardEvocationSavantGrantProjection();
    }

    return {
      init: reset,
      doProjectLevel3Creation: () => {
        projection = projectWizardEvocationSavantLevel3Creation();
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function initialWizardEvocationSavantGrantProjection(): WizardEvocationSavantGrantProjection {
  return {
    outcome: "init",
    featureUnitId: "none",
    acquisitionChoiceCount: 0,
    acquisitionMaximumSpellLevel: 0,
    laterSlotAccessChoiceCount: 0,
    laterSlotAccessTimingKind: "none",
    laterSlotAccessCreatesCreationHole: false,
    level3CreationChoiceCount: 0,
    finalSpellbookAddedCount: 0,
    finalSpellbookTotalCount: 0,
    firstLaterSlotAccessCharacterLevel: 0,
    firstLaterNewSlotLevel: 0,
  };
}

function projectWizardEvocationSavantLevel3Creation(): WizardEvocationSavantGrantProjection {
  const feature = unitLibrary.requireUnit(WIZARD_EVOCATION_SAVANT_UNIT_ID);
  if (
    feature.kind !== "class_feature" ||
    feature.mechanics.family !== "wizard_spellbook_learning"
  ) {
    throw new Error(
      "Expected Evocation Savant wizard spellbook learning fact.",
    );
  }
  const acquisitionGrant = feature.mechanics.grants.find(
    (grant) => grant.timing.kind === "class_feature_acquisition",
  );
  const laterSlotAccessGrant = feature.mechanics.grants.find(
    (grant) => grant.timing.kind === "new_spell_slot_level_access",
  );
  if (
    acquisitionGrant === undefined ||
    acquisitionGrant.eligibility.maximumSpellLevel !== 2
  ) {
    throw new Error("Expected Evocation Savant level-3 acquisition grant.");
  }
  if (laterSlotAccessGrant === undefined) {
    throw new Error("Expected Evocation Savant later slot-access grant.");
  }

  const preferredOptionIdsBySource = evocationSavantPreferredOptions();
  const level3CreationChoiceCount = evocationSavantCreationHoleChoiceCount(
    preferredOptionIdsBySource,
  );
  const wizard = completeSupportedProgressionDraft({
    draftId: "draft:srd-level-3-wizard-evocation-savant-qnt-replay",
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      authoredUnitId("class_wizard"),
      3,
    ),
    preferredOptionIdsBySource,
  });
  const selectedSpellbookSpells = selectedChoiceOptionIds(
    wizard,
    authoredUnitId(WIZARD_EVOCATION_SAVANT_UNIT_ID),
    WIZARD_SPELLBOOK_CHOICE_KEY,
  );
  const wizardBuild = finalizeCharacterDraft({ draft: wizard, unitLibrary });
  if (wizardBuild.tag !== "ready") {
    throw new Error("Expected Evocation Savant replay draft to finalize.");
  }
  const spellbook =
    wizardBuild.build.spellcasting?.sources.find(
      (source) => source.sourceUnitId === "class_wizard",
    )?.spellbook ?? [];
  const laterSlotAccess = firstLaterWizardSlotAccessAfterLevel(3);

  return {
    outcome: "wizard-evocation-savant-level3-creation",
    featureUnitId: feature.id,
    acquisitionChoiceCount: acquisitionGrant.choiceCount,
    acquisitionMaximumSpellLevel:
      acquisitionGrant.eligibility.maximumSpellLevel,
    laterSlotAccessChoiceCount: laterSlotAccessGrant.choiceCount,
    laterSlotAccessTimingKind: laterSlotAccessGrant.timing.kind,
    laterSlotAccessCreatesCreationHole:
      level3CreationChoiceCount > acquisitionGrant.choiceCount,
    level3CreationChoiceCount,
    finalSpellbookAddedCount: selectedSpellbookSpells.length,
    finalSpellbookTotalCount: spellbook.length,
    firstLaterSlotAccessCharacterLevel: laterSlotAccess.characterLevel,
    firstLaterNewSlotLevel: laterSlotAccess.newSlotLevel,
  };
}

function firstLaterWizardSlotAccessAfterLevel(level: number): {
  readonly characterLevel: number;
  readonly newSlotLevel: number;
} {
  const classFacts = readableClassFacts(authoredUnitId("class_wizard"));
  if (classFacts.spellcasting?.kind !== "wizard_spellcasting_creation") {
    throw new Error("Expected Wizard spellcasting creation facts.");
  }
  const current = wizardSpellcastingCreationAtLevel(
    classFacts.spellcasting,
    level,
  );
  if (current === undefined) {
    throw new Error(`Expected Wizard spellcasting facts at level ${level}.`);
  }
  const currentMaximumSlotLevel = maximumSpellSlotLevel(
    current.spellSlotProjection.slots,
  );

  for (
    let candidateLevel = level + 1;
    candidateLevel <= 20;
    candidateLevel += 1
  ) {
    const candidate = wizardSpellcastingCreationAtLevel(
      classFacts.spellcasting,
      candidateLevel,
    );
    if (candidate === undefined) continue;
    const candidateMaximumSlotLevel = maximumSpellSlotLevel(
      candidate.spellSlotProjection.slots,
    );
    if (candidateMaximumSlotLevel > currentMaximumSlotLevel) {
      return {
        characterLevel: candidateLevel,
        newSlotLevel: candidateMaximumSlotLevel,
      };
    }
  }

  throw new Error("Expected a later Wizard spell slot level increase.");
}

function maximumSpellSlotLevel(
  slots: readonly { readonly count: number; readonly spellLevel: number }[],
): number {
  return Math.max(
    ...slots.filter((slot) => slot.count > 0).map((slot) => slot.spellLevel),
  );
}

function evocationSavantCreationHoleChoiceCount(
  preferredOptionIdsBySource: PreferredSupportedFillOptionIdsBySource,
): number {
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId(
      "draft:srd-level-3-wizard-evocation-savant-hole-count",
    ),
  });
  const progression = testProgression(
    unitLibrary,
    authoredUnitId("class_wizard"),
    3,
  );
  const classPath = progressionClassPath(progression);

  for (let pass = 0; pass < DEFAULT_MAX_FILL_PASSES; pass += 1) {
    const holes = discoverCreationHoles({ draft, unitLibrary });
    const evocationSavantHoleChoiceCount = holes
      .filter(
        (hole): hole is CreationChoiceHole =>
          hole.kind === "choice" &&
          hole.source.tag === "unitChoice" &&
          hole.source.unitId === WIZARD_EVOCATION_SAVANT_UNIT_ID &&
          hole.source.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY,
      )
      .reduce(
        (sum, hole) => sum + choiceCardinalityBounds(hole.cardinality).max,
        0,
      );
    if (evocationSavantHoleChoiceCount > 0) {
      return evocationSavantHoleChoiceCount;
    }
    draft = requireAcceptedBatch(
      fillCreationHoles({
        draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: holes.map((hole) =>
          supportedFillForHole({
            hole,
            preferredOptionIdsBySource,
            classPath,
          }),
        ),
      }),
    );
  }

  throw new Error(
    `Expected level-3 Evocation Savant spellbook choice hole within ${DEFAULT_MAX_FILL_PASSES} fill passes.`,
  );
}

function evocationSavantPreferredOptions(): PreferredSupportedFillOptionIdsBySource {
  return {
    [testUnitChoiceSourceKey(
      authoredUnitId("class_wizard"),
      CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
    )]: [creationChoiceOptionId("insight"), creationChoiceOptionId("arcana")],
    [testUnitChoiceSourceKey(
      authoredUnitId("class_wizard"),
      CLASS_SUBCLASS_CHOICE_KEY,
    )]: [creationChoiceOptionId("subclass_wizard_evoker")],
    [testUnitChoiceSourceKey(
      authoredUnitId("class_wizard"),
      WIZARD_SPELLBOOK_CHOICE_KEY,
    )]: [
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
    [testUnitChoiceSourceKey(
      authoredUnitId(WIZARD_EVOCATION_SAVANT_UNIT_ID),
      WIZARD_SPELLBOOK_CHOICE_KEY,
    )]: [
      creationChoiceOptionId("continual_flame"),
      creationChoiceOptionId("shatter"),
    ],
    [testUnitChoiceSourceKey(
      authoredUnitId("class_wizard"),
      WIZARD_PREPARED_SPELL_CHOICE_KEY,
    )]: [
      creationChoiceOptionId("magic_missile"),
      creationChoiceOptionId("shield"),
      creationChoiceOptionId("thunderwave"),
      creationChoiceOptionId("chromatic_orb"),
      creationChoiceOptionId("continual_flame"),
      creationChoiceOptionId("shatter"),
    ],
  };
}

function normalizeWizardEvocationSavantGrantQuintState(
  raw: unknown,
): WizardEvocationSavantGrantProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  return {
    outcome: outcomeField(state["outcome"]),
    featureUnitId: authoredUnitId(
      stringField(state["featureUnitId"], "qState.featureUnitId"),
    ),
    acquisitionChoiceCount: numberFromQuintInt(
      state["acquisitionChoiceCount"],
      "qState.acquisitionChoiceCount",
    ),
    acquisitionMaximumSpellLevel: numberFromQuintInt(
      state["acquisitionMaximumSpellLevel"],
      "qState.acquisitionMaximumSpellLevel",
    ),
    laterSlotAccessChoiceCount: numberFromQuintInt(
      state["laterSlotAccessChoiceCount"],
      "qState.laterSlotAccessChoiceCount",
    ),
    laterSlotAccessTimingKind: stringField(
      state["laterSlotAccessTimingKind"],
      "qState.laterSlotAccessTimingKind",
    ),
    laterSlotAccessCreatesCreationHole: booleanField(
      state["laterSlotAccessCreatesCreationHole"],
      "qState.laterSlotAccessCreatesCreationHole",
    ),
    level3CreationChoiceCount: numberFromQuintInt(
      state["level3CreationChoiceCount"],
      "qState.level3CreationChoiceCount",
    ),
    finalSpellbookAddedCount: numberFromQuintInt(
      state["finalSpellbookAddedCount"],
      "qState.finalSpellbookAddedCount",
    ),
    finalSpellbookTotalCount: numberFromQuintInt(
      state["finalSpellbookTotalCount"],
      "qState.finalSpellbookTotalCount",
    ),
    firstLaterSlotAccessCharacterLevel: numberFromQuintInt(
      state["firstLaterSlotAccessCharacterLevel"],
      "qState.firstLaterSlotAccessCharacterLevel",
    ),
    firstLaterNewSlotLevel: numberFromQuintInt(
      state["firstLaterNewSlotLevel"],
      "qState.firstLaterNewSlotLevel",
    ),
  };
}

function compareWizardEvocationSavantGrantState(
  runtime: WizardEvocationSavantGrantProjection,
  quint: WizardEvocationSavantGrantProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) throw new Error(error.message);
    throw error;
  }
  return true;
}

const qntOutcomeByVariant = {
  CharacterCreationWizardEvocationSavantInit: "init",
  CharacterCreationWizardEvocationSavantWizardEvocationSavantLevel3Creation:
    "wizard-evocation-savant-level3-creation",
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

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Evocation Savant state.");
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

function selectedChoiceOptionIds(
  draft: CharacterDraft,
  unitId: UnitRecord["id"],
  choiceKey: string,
): readonly CreationChoiceOptionId[] {
  return draft.selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.unitId === unitId &&
    selection.source.choiceKey === choiceKey
      ? selection.options.map((option) => option.optionId)
      : [],
  );
}

function readableClassFacts(classUnitId: UnitRecord["id"]) {
  const facts = readClassCreationFacts(unitLibrary.requireUnit(classUnitId));
  if (facts.tag !== "readable") {
    throw new Error(`Expected readable class facts for ${classUnitId}.`);
  }

  return facts.value;
}

function unitCatalogWithWizardPriorExpertise(): UnitCatalog {
  const wizard = unitLibrary.requireUnit("class_wizard");
  if (wizard.kind !== "class") {
    throw new Error("Expected Wizard class Unit.");
  }

  return unitCatalogWithReplacementUnits([
    {
      ...wizard,
      featureGrants: [
        {
          level: 1,
          unitId: authoredUnitId("rogue_expertise"),
        },
        ...wizard.featureGrants,
      ],
    },
  ]);
}

function unitCatalogWithReplacementUnits(
  replacements: readonly UnitRecord[],
): UnitCatalog {
  const replacementById = new Map(
    replacements.map((unit) => [unit.id, unit] as const),
  );
  const originalUnitIds = new Set(
    unitLibrary.listUnits().map((unit) => unit.id),
  );

  return {
    getUnit: (id) => {
      const replacement = replacementById.get(authoredUnitId(id));
      return replacement === undefined
        ? unitLibrary.getUnit(id)
        : Option.some(replacement);
    },
    listUnits: () => [
      ...unitLibrary
        .listUnits()
        .map((unit) => replacementById.get(unit.id) ?? unit),
      ...replacements.filter((unit) => !originalUnitIds.has(unit.id)),
    ],
    requireUnit: (id) =>
      replacementById.get(authoredUnitId(id)) ?? unitLibrary.requireUnit(id),
  };
}

function expectRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) {
    throw new Error(
      `Expected Result.succeed, received ${JSON.stringify(result.failure)}`,
    );
  }
  expect(Result.isSuccess(result)).toBe(true);

  return result.success;
}
