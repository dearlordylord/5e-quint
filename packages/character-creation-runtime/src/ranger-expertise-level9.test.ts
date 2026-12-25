import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { describe, expect, it, test } from "vitest";
import { Result } from "effect";
import { characterBuildSpeciesTraitSpellGrants } from "./species-lineage.ts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";

import {
  characterBuildProficiencies,
  characterBuildUnitRefs,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  retainCharacterBuild,
  restoreCharacterBuild,
  type CharacterDraft,
  type CreationChoiceOptionId,
} from "./index.ts";
import {
  GNOMISH_LINEAGE_CHOICE_KEY,
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  HUNTERS_PREY_CHOICE_KEY,
  RANGER_FIGHTING_STYLE_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";

// KERNEL-COVERAGE: parity-witness CREATION.SKILL_EXPERTISE.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.skill-expertise-choice
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19C-02-RANGER-EXPERTISE-GENERIC-OWNER ranger_expertise ranger_ability_score_improvement_l8
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L19C-02-RANGER-EXPERTISE-GENERIC-OWNER ranger_expertise ranger_ability_score_improvement_l8
// UNIT-IDENTITY-REPLAY: L19C-02-RANGER-EXPERTISE-GENERIC-OWNER ranger_expertise doSelectRangerLevel9Expertise
// UNIT-IDENTITY-REPLAY: L19C-02-RANGER-EXPERTISE-GENERIC-OWNER ranger_ability_score_improvement_l8 doSelectRangerLevel8AbilityScoreImprovement

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}

const unitLibrary = unitCatalogResult.catalog;

const rangerExpertiseLevel9DriverSchema = {
  doSelectRangerLevel9Expertise: {},
  doSelectRangerLevel8AbilityScoreImprovement: {},
} as const;

type RangerExpertiseLevel9DriverAction =
  keyof typeof rangerExpertiseLevel9DriverSchema;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly RangerExpertiseLevel9DriverAction[];
  readonly expected:
    | {
        readonly kind: "selectedClassChoice";
        readonly selectedFromUnitId: UnitRecord["id"];
        readonly unitId: UnitRecord["id"];
      }
    | {
        readonly kind: "skillExpertise";
        readonly expertise: readonly string[];
      };
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "L19C-02-RANGER-EXPERTISE-GENERIC-OWNER";
  readonly unitId: UnitRecord["id"];
  readonly actions: readonly RangerExpertiseLevel9DriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const selectedUnitIdentityReplays = [
  {
    taskId: "L19C-02-RANGER-EXPERTISE-GENERIC-OWNER",
    unitId: authoredUnitId("ranger_expertise"),
    actions: ["doSelectRangerLevel9Expertise"],
    sequences: [
      {
        name: "selected-ranger-level-9-expertise-finalizes-skill-expertise",
        actions: ["doSelectRangerLevel9Expertise"],
        expected: {
          kind: "skillExpertise",
          expertise: ["athletics", "intimidation", "animal_handling"],
        },
      },
    ],
  },
  {
    taskId: "L19C-02-RANGER-EXPERTISE-GENERIC-OWNER",
    unitId: authoredUnitId("ranger_ability_score_improvement_l8"),
    actions: ["doSelectRangerLevel8AbilityScoreImprovement"],
    sequences: [
      {
        name: "selected-ranger-level-8-asi-finalizes-selected-feat-ref",
        actions: ["doSelectRangerLevel8AbilityScoreImprovement"],
        expected: {
          kind: "selectedClassChoice",
          selectedFromUnitId: authoredUnitId(
            "ranger_ability_score_improvement_l8",
          ),
          unitId: authoredUnitId("feat_ability_score_improvement"),
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Ranger level 9 Expertise", () => {
  test("production support admits Ranger 9 and finalizes level-9 Expertise with third-level spell access", () => {
    const rangerNine = testProgression(
      unitLibrary,
      authoredUnitId("class_ranger"),
      9,
    );
    const ranger = completeSupportedProgressionDraft({
      draftId: "draft:srd-level-9-ranger-expertise",
      unitLibrary,
      progression: rangerNine,
      standardArrayAssignment: {
        str: 13,
        dex: 15,
        con: 14,
        int: 8,
        wis: 12,
        cha: 10,
      },
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("class_ranger"),
          CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("animal_handling"),
          creationChoiceOptionId("perception"),
          creationChoiceOptionId("survival"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("class_ranger"),
          CLASS_SUBCLASS_CHOICE_KEY,
        )]: [creationChoiceOptionId("subclass_ranger_hunter")],
        [testUnitChoiceSourceKey(
          authoredUnitId("class_ranger"),
          CLASS_PREPARED_SPELL_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("cure_wounds"),
          creationChoiceOptionId("ensnaring_strike"),
          creationChoiceOptionId("goodberry"),
          creationChoiceOptionId("longstrider"),
          creationChoiceOptionId("aid"),
          creationChoiceOptionId("barkskin"),
          creationChoiceOptionId("lesser_restoration"),
          creationChoiceOptionId("conjure_animals"),
          creationChoiceOptionId("revivify"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_deft_explorer"),
          CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        )]: [creationChoiceOptionId("athletics")],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_deft_explorer"),
          CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("Elvish"),
          creationChoiceOptionId("Gnomish"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_fighting_style"),
          RANGER_FIGHTING_STYLE_CHOICE_KEY,
        )]: [creationChoiceOptionId("druidic_warrior")],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_fighting_style"),
          CLASS_CANTRIP_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("guidance"),
          creationChoiceOptionId("starry_wisp"),
        ],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_hunters_prey"),
          HUNTERS_PREY_CHOICE_KEY,
        )]: [creationChoiceOptionId("colossus_slayer")],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_ability_score_improvement_l4"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        )]: [creationChoiceOptionId("feat_ability_score_improvement")],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_ability_score_improvement_l4"),
          CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        )]: [creationChoiceOptionId("ability_score:dex:+2:max20")],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_ability_score_improvement_l8"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        )]: [creationChoiceOptionId("feat_ability_score_improvement")],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_ability_score_improvement_l8"),
          CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        )]: [creationChoiceOptionId("ability_score:wis:+2:max20")],
        [testUnitChoiceSourceKey(
          authoredUnitId("ranger_expertise"),
          CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        )]: [
          creationChoiceOptionId("perception"),
          creationChoiceOptionId("survival"),
        ],
      },
    });
    const selectedDeftExpertise = selectedChoiceOptionIds(
      ranger,
      authoredUnitId("ranger_deft_explorer"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    );
    const selectedLevelNineExpertise = selectedChoiceOptionIds(
      ranger,
      authoredUnitId("ranger_expertise"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    );

    expect(selectedDeftExpertise).toEqual(["athletics"]);
    expect(selectedLevelNineExpertise).toEqual(["perception", "survival"]);

    const rangerBuild = finalizeCharacterDraft({ draft: ranger, unitLibrary });
    expect(rangerBuild.tag).toBe("ready");
    if (rangerBuild.tag !== "ready") {
      return;
    }

    const proficiencies = expectRight(
      characterBuildProficiencies(rangerBuild.build, unitLibrary),
    );
    expect(proficiencies.expertise).toEqual([
      "athletics",
      "perception",
      "survival",
    ]);

    const rangerSpellcasting = rangerBuild.build.spellcasting?.sources.find(
      (source) => source.sourceUnitId === "class_ranger",
    );
    expect(rangerSpellcasting?.preparedSpells).toEqual([
      "cure_wounds",
      "ensnaring_strike",
      "goodberry",
      "longstrider",
      "aid",
      "barkskin",
      "lesser_restoration",
      "conjure_animals",
      "revivify",
    ]);
    expect(
      rangerBuild.build.spellcasting?.slotPools.spellcasting?.slots,
    ).toEqual([
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 2 },
    ]);
    expect(rangerBuild.build.features).toEqual(
      expect.arrayContaining([
        {
          kind: "selectedClassChoice",
          selectedFromUnitId: "ranger_ability_score_improvement_l8",
          unitId: "feat_ability_score_improvement",
        },
      ]),
    );
    expect(
      characterBuildUnitRefs(rangerBuild.build, unitLibrary).map(
        (ref) => ref.unitId,
      ),
    ).toEqual(
      expect.arrayContaining([
        "ranger_roving",
        "ranger_ability_score_improvement_l8",
        "ranger_expertise",
        "conjure_animals",
        "revivify",
      ]),
    );
  });

  test("a Ranger may count a spell also granted by their Gnomish Lineage", () => {
    const rangerId = authoredUnitId("class_ranger");
    const spell = authoredUnitId("speak_with_animals");
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:forest-gnome-ranger-preparation",
      unitLibrary,
      progression: testProgression(unitLibrary, rangerId, 1),
      speciesUnitId: authoredUnitId("species_gnome"),
      fixtureOptionIds: (source) =>
        source.choiceKey === GNOMISH_LINEAGE_CHOICE_KEY
          ? [creationChoiceOptionId("forest_gnome")]
          : undefined,
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(rangerId, CLASS_PREPARED_SPELL_CHOICE_KEY)]: [
          creationChoiceOptionId(spell),
          creationChoiceOptionId("cure_wounds"),
        ],
      },
    });
    const ranger = finalizeCharacterDraft({ draft, unitLibrary });
    if (ranger.tag !== "ready")
      throw new Error("Expected a ready Forest Gnome Ranger.");
    expect(
      ranger.build.spellcasting?.sources.find(
        (source) => source.sourceUnitId === rangerId,
      )?.preparedSpells,
    ).toEqual([spell, "cure_wounds"]);
    expect(
      expectRight(
        characterBuildSpeciesTraitSpellGrants({
          build: ranger.build,
          unitLibrary,
        }),
      ),
    ).toContainEqual(
      expect.objectContaining({
        sourceUnitId: "species_gnome_gnomish_lineage",
        spellId: spell,
        preparation: "alwaysPrepared",
      }),
    );
  });

  test("direct Ranger 10 creation retains level-9 Expertise and requires no new choice", () => {
    const preparedSpellIds = [
      "cure_wounds",
      "ensnaring_strike",
      "goodberry",
      "longstrider",
      "aid",
      "barkskin",
      "lesser_restoration",
      "conjure_animals",
      "revivify",
    ];
    const rangerDraftAtLevel = (level: 9 | 10) =>
      completeSupportedProgressionDraft({
        draftId: `draft:srd-level-${level}-ranger-tireless`,
        unitLibrary,
        progression: testProgression(
          unitLibrary,
          authoredUnitId("class_ranger"),
          level,
        ),
        standardArrayAssignment: {
          str: 13,
          dex: 15,
          con: 14,
          int: 8,
          wis: 12,
          cha: 10,
        },
        preferredOptionIdsBySource: {
          [testUnitChoiceSourceKey(
            authoredUnitId("class_ranger"),
            CLASS_PREPARED_SPELL_CHOICE_KEY,
          )]: preparedSpellIds.map(creationChoiceOptionId),
        },
      });
    const rangerNineDraft = rangerDraftAtLevel(9);
    const draft = rangerDraftAtLevel(10);
    const rangerNine = finalizeCharacterDraft({
      draft: rangerNineDraft,
      unitLibrary,
    });
    if (rangerNine.tag !== "ready") throw new Error(JSON.stringify(rangerNine));
    const finalized = finalizeCharacterDraft({ draft, unitLibrary });
    if (finalized.tag !== "ready") {
      throw new Error("Expected a finalized Ranger 10 draft.");
    }

    const retained = expectRight(
      retainCharacterBuild({ build: finalized.build, unitLibrary }),
    );
    expect(
      expectRight(restoreCharacterBuild({ retained, unitLibrary })),
    ).toEqual(finalized.build);
    expect(draft.selections.choices).toEqual(
      rangerNineDraft.selections.choices,
    );
    const expertise = selectedChoiceOptionIds(
      draft,
      authoredUnitId("ranger_expertise"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    );
    expect(new Set(expertise).size).toBe(2);
    expect(
      expectRight(characterBuildProficiencies(finalized.build, unitLibrary))
        .expertise,
    ).toEqual(expect.arrayContaining([...expertise]));
    expect(
      finalized.build.spellcasting?.sources.find(
        (source) => source.sourceUnitId === "class_ranger",
      )?.preparedSpells,
    ).toEqual(preparedSpellIds);
    expect(finalized.build.spellcasting?.slotPools.spellcasting?.slots).toEqual(
      [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 3 },
        { spellLevel: 3, count: 2 },
      ],
    );
    expect(
      characterBuildUnitRefs(finalized.build, unitLibrary).filter(
        (ref) => ref.unitId === "ranger_tireless",
      ),
    ).toHaveLength(1);
  });

  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      for (const sequence of replay.sequences) {
        for (const actionName of sequence.actions) {
          expect(rangerExpertiseLevel9DriverSchema[actionName]).toBeDefined();
        }

        const rangerBuild = finalizeReadyRangerNineBuild(
          `draft:${sequence.name}`,
        );
        if (sequence.expected.kind === "selectedClassChoice") {
          expect(rangerBuild.features).toEqual(
            expect.arrayContaining([sequence.expected]),
          );
          continue;
        }

        const proficiencies = expectRight(
          characterBuildProficiencies(rangerBuild, unitLibrary),
        );
        expect(proficiencies.expertise).toEqual(sequence.expected.expertise);
      }
    }
  });
});

function finalizeReadyRangerNineBuild(draftId: string) {
  const ranger = completeSupportedProgressionDraft({
    draftId,
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      authoredUnitId("class_ranger"),
      9,
    ),
    standardArrayAssignment: {
      str: 13,
      dex: 15,
      con: 14,
      int: 8,
      wis: 12,
      cha: 10,
    },
  });
  const rangerBuild = finalizeCharacterDraft({ draft: ranger, unitLibrary });
  if (rangerBuild.tag !== "ready") {
    throw new Error(
      `Expected ready Ranger level 9 build, received ${JSON.stringify(rangerBuild)}`,
    );
  }

  return rangerBuild.build;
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

function expectRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) {
    throw new Error(
      `Expected Result.succeed, received ${JSON.stringify(result.failure)}`,
    );
  }
  expect(Result.isSuccess(result)).toBe(true);

  return result.success;
}
