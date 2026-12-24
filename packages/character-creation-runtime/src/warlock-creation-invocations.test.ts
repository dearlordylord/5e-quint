import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  advanceCharacterBuildClassLevel,
  classUnitIdFromUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
  unitChoiceSourceKey,
  unitChoiceSourceUnitId,
  warlockLevelGain,
  type CharacterBuild,
  type CreationFill,
  type CreationHole,
  type UnitCatalog,
  type UnitChoiceKey,
} from "./index.ts";
import {
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { classLevelSheetFacts } from "./class-level-path-comparison.test-support.ts";
import {
  completeCreationDraftWithFill,
  fillCreationDraftUntilComplete,
  manifestFixtureOptionIds,
  progressionFillClassPath,
  supportedFillForHole,
  testProgression,
  type PreferredSupportedFillOptionIdsBySource,
} from "./supported-progression-fill.test-support.ts";

const catalog = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalog.tag !== "ok")
  throw new Error("The SRD Unit catalog fixture must compose.");
const unitLibrary = catalog.catalog;

const warlockClassUnitId = unitId("class_warlock");
const invocationFeatureUnitId = unitId("warlock_eldritch_invocations");
const abilityScoreImprovementUnitId = unitId(
  "warlock_ability_score_improvement_l4",
);

type WarlockDecisions = Readonly<Record<string, readonly string[]>>;

function sourceKey(
  featureUnitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
  grantLevel?: number,
): string {
  const sourceUnitId = unitChoiceSourceUnitId(featureUnitId);
  if (Result.isFailure(sourceUnitId))
    throw new Error(`Invalid choice source Unit id ${featureUnitId}.`);
  return unitChoiceSourceKey({
    tag: "unitChoice",
    unitId: sourceUnitId.success,
    choiceKey,
    ...(grantLevel === undefined
      ? {}
      : { grantLevel: characterClassLevel(grantLevel) }),
  });
}

const invocationsKey = sourceKey(
  invocationFeatureUnitId,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
);
const preparedSpellsKey = sourceKey(
  warlockClassUnitId,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
);

const levelFourCharismaImprovement = {
  [sourceKey(abilityScoreImprovementUnitId, CLASS_FEATURE_FEAT_CHOICE_KEY)]: [
    "feat_ability_score_improvement",
  ],
  [sourceKey(
    abilityScoreImprovementUnitId,
    CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  )]: ["ability_score:cha:+2:max20"],
};
const levelEightCharismaImprovement = {
  [sourceKey(abilityScoreImprovementUnitId, CLASS_FEATURE_FEAT_CHOICE_KEY, 8)]:
    ["feat_ability_score_improvement"],
  [sourceKey(
    abilityScoreImprovementUnitId,
    CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
    8,
  )]: ["ability_score:cha:+2:max20"],
};

// SRD 5.2.1 classes.md:8823 and :8833: a level 7 or 8 Warlock knows 6 invocations.
const sixInvocations = [
  "pact_of_the_blade",
  "thirsting_blade",
  "devils_sight",
  "eldritch_mind",
  "armor_of_shadows",
  "whispers_of_the_grave",
];
// SRD 5.2.1 classes.md:8825: 8 prepared spells at Warlock level 7.
const levelSevenPreparedSpells = [
  "charm_person",
  "hellish_rebuke",
  "hex",
  "invisibility",
  "hold_person",
  "misty_step",
  "fly",
  "counterspell",
];
// SRD 5.2.1 classes.md:8835: 9 prepared spells at Warlock level 8.
const levelEightPreparedSpell = "dimension_door";

const levelSevenDecisions: WarlockDecisions = {
  [invocationsKey]: sixInvocations,
  [preparedSpellsKey]: levelSevenPreparedSpells,
  ...levelFourCharismaImprovement,
};
const levelEightDecisions: WarlockDecisions = {
  ...levelSevenDecisions,
  [preparedSpellsKey]: [...levelSevenPreparedSpells, levelEightPreparedSpell],
  ...levelEightCharismaImprovement,
};

function preferences(
  decisions: WarlockDecisions,
): PreferredSupportedFillOptionIdsBySource {
  return Object.fromEntries(
    Object.entries(decisions).map(([key, optionIds]) => [
      key,
      optionIds.map(creationChoiceOptionId),
    ]),
  );
}

function warlockCreationInput(input: {
  readonly level: number;
  readonly decisions: WarlockDecisions;
  readonly unitLibrary?: UnitCatalog;
  readonly onHole?: (hole: CreationHole) => CreationFill | undefined;
}) {
  const library = input.unitLibrary ?? unitLibrary;
  const classPath = progressionFillClassPath(
    testProgression(library, warlockClassUnitId, input.level),
  );
  const preferredOptionIdsBySource = preferences(input.decisions);
  return {
    draftId: `draft:warlock-creation-invocations-${input.level}`,
    unitLibrary: library,
    fillForHole: (hole: CreationHole): CreationFill =>
      input.onHole?.(hole) ??
      supportedFillForHole({
        hole,
        classPath,
        preferredOptionIdsBySource,
        standardArrayAssignment: {
          str: 8,
          dex: 14,
          con: 13,
          int: 10,
          wis: 12,
          cha: 15,
        },
        fixtureOptionIds: manifestFixtureOptionIds,
      }),
  };
}

function finalizeWarlock(input: Parameters<typeof warlockCreationInput>[0]) {
  const creation = warlockCreationInput(input);
  return finalizeCharacterDraft({
    draft: completeCreationDraftWithFill(creation),
    unitLibrary: creation.unitLibrary,
  });
}

function createWarlock(level: number, decisions: WarlockDecisions) {
  const finalized = finalizeWarlock({ level, decisions });
  if (finalized.tag !== "ready")
    throw new Error(
      `Warlock ${level} did not finalize: ${JSON.stringify(finalized)}`,
    );
  return finalized.build;
}

function invocationHole(level: number, decisions: WarlockDecisions) {
  const holes: Extract<CreationHole, { readonly kind: "choice" }>[] = [];
  completeCreationDraftWithFill(
    warlockCreationInput({
      level,
      decisions,
      onHole: (hole) => {
        if (
          hole.kind === "choice" &&
          hole.source.tag === "unitChoice" &&
          unitChoiceSourceKey(hole.source) === invocationsKey
        )
          holes.push(hole);
        return undefined;
      },
    }),
  );
  return holes;
}

function selectedInvocationIds(build: CharacterBuild): readonly string[] {
  return build.features
    .flatMap((feature) =>
      feature.kind === "selectedEldritchInvocation"
        ? [feature.selection.invocationId]
        : [],
    )
    .sort();
}

function invocationFill(optionIds: readonly string[]) {
  return (hole: CreationHole): CreationFill | undefined =>
    hole.source.tag === "unitChoice" &&
    unitChoiceSourceKey(hole.source) === invocationsKey
      ? {
          kind: "choice",
          holeId: hole.holeId,
          optionIds: optionIds.map(creationChoiceOptionId),
        }
      : undefined;
}

function warlockClassUnitIdForGain() {
  const parsed = classUnitIdFromUnitId({
    unitLibrary,
    classUnitId: warlockClassUnitId,
  });
  if (Result.isFailure(parsed)) throw new Error("Warlock must be a class.");
  return parsed.success;
}

function advanceWarlock(
  build: CharacterBuild,
  gain: {
    readonly gainedPreparedSpells?: readonly string[];
    readonly gainedInvocations?: readonly string[];
    readonly levelEightImprovement?: boolean;
  },
) {
  const levelGain = warlockLevelGain({
    unitLibrary,
    classUnitId: warlockClassUnitIdForGain(),
    hitPointRule: { tag: "fixedHigherLevelGain" },
    pactMagic: {
      gainedCantrips: [],
      gainedPreparedSpells: (gain.gainedPreparedSpells ?? []).map(unitId),
    },
    gainedInvocations: (gain.gainedInvocations ?? []).map((invocationId) => ({
      kind: "nonRepeatable" as const,
      invocationId,
    })),
  });
  if (Result.isFailure(levelGain))
    throw new Error(JSON.stringify(levelGain.failure));
  return advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain:
      gain.levelEightImprovement === true
        ? {
            ...levelGain.success,
            gainedChoices: [
              {
                kind: "feat",
                featureUnitId: abilityScoreImprovementUnitId,
                grantLevel: characterClassLevel(8),
                selectedFeatUnitId: unitId("feat_ability_score_improvement"),
                abilityScoreIncreaseOptionId: creationChoiceOptionId(
                  "ability_score:cha:+2:max20",
                ),
              },
            ],
          }
        : levelGain.success,
  });
}

function retainedAndRestored(build: CharacterBuild): CharacterBuild {
  const retained = retainCharacterBuild({ build, unitLibrary });
  if (Result.isFailure(retained))
    throw new Error(JSON.stringify(retained.failure));
  const restored = restoreCharacterBuild({
    retained: retained.success,
    unitLibrary,
  });
  if (Result.isFailure(restored))
    throw new Error(JSON.stringify(restored.failure));
  return restored.success;
}

function catalogWithUnit(replacement: UnitRecord): UnitCatalog {
  return {
    getUnit: (candidate) =>
      candidate === replacement.id
        ? Option.some(replacement)
        : unitLibrary.getUnit(candidate),
    listUnits: () => [
      ...unitLibrary
        .listUnits()
        .filter((candidate) => candidate.id !== replacement.id),
      replacement,
    ],
    requireUnit: (candidate) =>
      candidate === replacement.id
        ? replacement
        : unitLibrary.requireUnit(candidate),
  };
}

describe("Warlock creation Eldritch Invocations", () => {
  test.each([7, 8])(
    "asks a Warlock created at level %i for six invocations and keeps them",
    (level) => {
      const decisions = level === 7 ? levelSevenDecisions : levelEightDecisions;

      expect(invocationHole(level, decisions)).toEqual([
        expect.objectContaining({
          cardinality: { tag: "exactly", count: 6 },
        }),
      ]);
      expect(selectedInvocationIds(createWarlock(level, decisions))).toEqual(
        [...sixInvocations].sort(),
      );
    },
  );

  test("a Warlock created at level 7 advances to 8 and matches one created at 8", () => {
    const createdAtSeven = createWarlock(7, levelSevenDecisions);
    const advanced = advanceWarlock(createdAtSeven, {
      gainedPreparedSpells: [levelEightPreparedSpell],
      levelEightImprovement: true,
    });
    if (Result.isFailure(advanced))
      throw new Error(JSON.stringify(advanced.failure));
    const createdAtEight = createWarlock(8, levelEightDecisions);
    const createdAtEightFacts = classLevelSheetFacts(
      createdAtEight,
      unitLibrary,
    );

    expect(selectedInvocationIds(advanced.success)).toHaveLength(6);
    for (const build of [
      advanced.success,
      retainedAndRestored(advanced.success),
      retainedAndRestored(createdAtEight),
    ])
      expect(classLevelSheetFacts(build, unitLibrary)).toEqual(
        createdAtEightFacts,
      );
  });

  test("a Warlock created at level 5 can take Devil's Sight", () => {
    // SRD 5.2.1 classes.md:9058: Devil's Sight needs Warlock level 2.
    const build = createWarlock(5, {
      [invocationsKey]: [
        "devils_sight",
        "eldritch_mind",
        "armor_of_shadows",
        "pact_of_the_tome",
        "mask_of_many_faces",
      ],
    });

    expect(selectedInvocationIds(build)).toContain("devils_sight");
  });

  test("refuses an invocation below its Warlock level", () => {
    // SRD 5.2.1 classes.md:9225: Whispers of the Grave needs Warlock level 7.
    const optionIds = invocationHole(6, {})[0]?.options.map(
      (option) => option.optionId,
    );
    expect(optionIds).toContain("ascendant_step");
    expect(optionIds).not.toContain("whispers_of_the_grave");

    expect(
      fillCreationDraftUntilComplete(
        warlockCreationInput({
          level: 6,
          decisions: {},
          onHole: invocationFill([
            "whispers_of_the_grave",
            "eldritch_mind",
            "armor_of_shadows",
            "pact_of_the_tome",
            "devils_sight",
          ]),
        }),
      ),
    ).toMatchObject({
      tag: "rejected",
      issues: [expect.objectContaining({ code: "invalidChoice" })],
    });
  });

  test("creation and advancement refuse Thirsting Blade without Pact of the Blade", () => {
    // SRD 5.2.1 classes.md:9213: Thirsting Blade needs Pact of the Blade.
    const unmetPactOfTheBlade = {
      invocationId: "thirsting_blade",
      prerequisite: {
        kind: "knownInvocation",
        invocationId: "pact_of_the_blade",
      },
    };
    const withoutPact = [
      "thirsting_blade",
      "eldritch_mind",
      "armor_of_shadows",
      "pact_of_the_tome",
      "devils_sight",
    ];

    expect(
      finalizeWarlock({
        level: 5,
        decisions: { [invocationsKey]: withoutPact },
      }),
    ).toMatchObject({
      tag: "invalid",
      issues: [
        {
          tag: "characterBuildProjection",
          cause: {
            tag: "unmetEldritchInvocationPrerequisite",
            ...unmetPactOfTheBlade,
          },
        },
      ],
    });
    expect(
      advanceWarlock(
        createWarlock(4, {
          [invocationsKey]: withoutPact.slice(1, 4),
          [preparedSpellsKey]: levelSevenPreparedSpells.slice(0, 5),
          ...levelFourCharismaImprovement,
        }),
        {
          gainedPreparedSpells: ["fly"],
          gainedInvocations: ["thirsting_blade", "devils_sight"],
        },
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        code: "unmetEldritchInvocationPrerequisite",
        ...unmetPactOfTheBlade,
      },
    });
  });

  test("refuses to finalize a Warlock whose invocation count the question can't offer", () => {
    const feature = unitLibrary.requireUnit(invocationFeatureUnitId);
    if (
      feature.kind !== "class_feature" ||
      feature.mechanics.family !== "feature_choice"
    )
      throw new Error("Eldritch Invocations must stay a feature choice.");
    const moreInvocationsThanInstalled = catalogWithUnit(
      decodeUnitRecordSync({
        ...feature,
        mechanics: {
          ...feature.mechanics,
          choiceCount: {
            kind: "class_level_total_choices",
            levels: [{ atLevel: 1, total: 99 }],
          },
        },
      }),
    );

    expect(
      finalizeWarlock({
        level: 1,
        decisions: {},
        unitLibrary: moreInvocationsThanInstalled,
      }),
    ).toMatchObject({
      tag: "invalid",
      issues: [
        {
          tag: "characterBuildProjection",
          cause: {
            tag: "invalidEldritchInvocationSelectionCount",
            featureUnitId: invocationFeatureUnitId,
            warlockLevel: 1,
            expectedCount: 99,
            actualCount: 0,
          },
        },
      ],
    });
  });
});
