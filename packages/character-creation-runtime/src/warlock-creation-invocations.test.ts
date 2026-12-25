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
  characterDraftId,
  classUnitIdFromUnitId,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
  unitChoiceSourceKey,
  unitChoiceSourceUnitId,
  warlockLevelGain,
  type CharacterBuild,
  type CharacterBuildWarlockEldritchInvocationSelectionInput,
  type CharacterDraft,
  type CharacterProgression,
  type CreationFill,
  type CreationHole,
  type UnitCatalog,
  type UnitChoiceKey,
} from "./index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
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
const cantripsKey = sourceKey(warlockClassUnitId, CLASS_CANTRIP_CHOICE_KEY);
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
  /** The classes the character takes, when it isn't a Warlock alone. */
  readonly progression?: CharacterProgression;
  readonly decisions: WarlockDecisions;
  readonly unitLibrary?: UnitCatalog;
  readonly onHole?: (hole: CreationHole) => CreationFill | undefined;
}) {
  const library = input.unitLibrary ?? unitLibrary;
  const classPath = progressionFillClassPath(
    input.progression ??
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

function isInvocationHole(hole: CreationHole): boolean {
  return (
    hole.source.tag === "unitChoice" &&
    unitChoiceSourceKey(hole.source) === invocationsKey
  );
}

/** A draft in which only the Eldritch Invocations question is still open. */
function draftAskingOnlyInvocations(
  level: number,
  decisions: WarlockDecisions,
  progression?: CharacterProgression,
) {
  const creation = warlockCreationInput({
    level,
    decisions,
    ...(progression === undefined ? {} : { progression }),
  });
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId(creation.draftId),
  });
  for (;;) {
    const holes = discoverCreationHoles({ draft, unitLibrary });
    const others = holes.filter((hole) => !isInvocationHole(hole));
    if (others.length === 0) return draft;
    const filled = fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: others.map(creation.fillForHole),
    });
    if (filled.tag === "rejected")
      throw new Error(JSON.stringify(filled.issues));
    draft = filled.draft;
  }
}

function openInvocationHole(draft: CharacterDraft) {
  const hole = discoverCreationHoles({ draft, unitLibrary }).find(
    isInvocationHole,
  );
  if (hole?.kind !== "choice")
    throw new Error("The Eldritch Invocations question must be open.");
  return hole;
}

function answerInvocations(
  draft: CharacterDraft,
  optionIds: readonly string[],
) {
  return fillCreationHoles({
    draft,
    unitLibrary,
    expectedRevision: draft.revision,
    fills: [
      {
        kind: "choice",
        holeId: openInvocationHole(draft).holeId,
        optionIds: optionIds.map(creationChoiceOptionId),
      },
    ],
  });
}

/** The draft as if one chosen option had been another one from the start. */
function withSelectedOption(
  draft: CharacterDraft,
  optionId: string,
  replacementId: string,
): CharacterDraft {
  return {
    ...draft,
    selections: {
      ...draft.selections,
      choices: draft.selections.choices.map((choice) =>
        choice.kind === "loadout"
          ? choice
          : {
              ...choice,
              options: choice.options.map((option) =>
                option.optionId === optionId
                  ? {
                      optionId: creationChoiceOptionId(replacementId),
                      ...(option.unitRef === undefined
                        ? {}
                        : { unitRef: { unitId: unitId(replacementId) } }),
                    }
                  : option,
              ),
            },
      ),
    },
  };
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

const nonRepeatable = (
  invocationId: string,
): CharacterBuildWarlockEldritchInvocationSelectionInput => ({
  kind: "nonRepeatable",
  invocationId,
});
const tiedToCantrip = (
  invocationId: string,
  cantripId: string,
): CharacterBuildWarlockEldritchInvocationSelectionInput => ({
  kind: "repeatable",
  invocationId,
  repeatableChoice: {
    kind: "knownWarlockCantrip",
    cantripId: unitId(cantripId),
  },
});

function advanceWarlock(
  build: CharacterBuild,
  gain: {
    readonly gainedPreparedSpells?: readonly string[];
    readonly gainedInvocations?: readonly CharacterBuildWarlockEldritchInvocationSelectionInput[];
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
    gainedInvocations: gain.gainedInvocations ?? [],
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

// SRD 5.2.1 classes.md:9034-9235, Eldritch Invocation Options: the Warlock level
// that each invocation needs, through level 10. Lessons of the First Ones (level
// 2) is left out on purpose.
const OFFERED_FROM_WARLOCK_LEVEL: Readonly<Record<number, readonly string[]>> =
  {
    1: [
      "armor_of_shadows",
      "eldritch_mind",
      "pact_of_the_blade",
      "pact_of_the_chain",
      "pact_of_the_tome",
    ],
    2: [
      "agonizing_blast:eldritch_blast",
      "devils_sight",
      "eldritch_spear:eldritch_blast",
      "fiendish_vigor",
      "mask_of_many_faces",
      "misty_visions",
      "otherworldly_leap",
      "repelling_blast:eldritch_blast",
    ],
    5: [
      "ascendant_step",
      "eldritch_smite",
      "gaze_of_two_minds",
      "gift_of_the_depths",
      "investment_of_the_chain_master",
      "master_of_myriad_forms",
      "one_with_shadows",
      "thirsting_blade",
    ],
    7: ["whispers_of_the_grave"],
    9: ["gift_of_the_protectors", "lifedrinker", "visions_of_distant_realms"],
  };

const levelFourDecisions: WarlockDecisions = {
  [cantripsKey]: ["eldritch_blast", "poison_spray", "mage_hand"],
  [invocationsKey]: ["armor_of_shadows", "eldritch_mind", "devils_sight"],
  [preparedSpellsKey]: levelSevenPreparedSpells.slice(0, 5),
  ...levelFourCharismaImprovement,
};

describe("Warlock creation Eldritch Invocations", () => {
  // SRD 5.2.1 classes.md:8756-8858, the Invocations column of Warlock Features.
  test.each([
    { level: 1, count: 1 },
    { level: 2, count: 3 },
    { level: 3, count: 3 },
    { level: 4, count: 3 },
    { level: 5, count: 5 },
    { level: 6, count: 5 },
    { level: 7, count: 6 },
    { level: 8, count: 6 },
    { level: 9, count: 7 },
    { level: 10, count: 7 },
  ])(
    "offers a Warlock created at level $level what the SRD allows there",
    ({ level, count }) => {
      const hole = openInvocationHole(
        draftAskingOnlyInvocations(level, {
          [cantripsKey]: [
            "eldritch_blast",
            "mage_hand",
            "minor_illusion",
            "prestidigitation",
          ],
        }),
      );

      expect(hole.cardinality).toEqual({ tag: "exactly", count });
      expect(hole.options.map(({ optionId }) => optionId).sort()).toEqual(
        Object.entries(OFFERED_FROM_WARLOCK_LEVEL)
          .flatMap(([fromLevel, optionIds]) =>
            Number(fromLevel) <= level ? optionIds : [],
          )
          .sort(),
      );
    },
  );

  // SRD 5.2.1 classes.md:8966: a prerequisite and what builds on it can be learned together.
  test.each([
    {
      name: "Pact of the Blade and Thirsting Blade",
      gainedInvocations: [
        nonRepeatable("pact_of_the_blade"),
        nonRepeatable("thirsting_blade"),
      ],
      createdWith: ["pact_of_the_blade", "thirsting_blade"],
    },
    {
      name: "Thirsting Blade and Pact of the Blade",
      gainedInvocations: [
        nonRepeatable("thirsting_blade"),
        nonRepeatable("pact_of_the_blade"),
      ],
      createdWith: ["pact_of_the_blade", "thirsting_blade"],
    },
    {
      name: "Agonizing Blast for two cantrips",
      gainedInvocations: [
        tiedToCantrip("agonizing_blast", "eldritch_blast"),
        tiedToCantrip("agonizing_blast", "poison_spray"),
      ],
      createdWith: [
        "agonizing_blast:eldritch_blast",
        "agonizing_blast:poison_spray",
      ],
    },
  ])(
    "gaining $name at level 5 matches creation at 5",
    ({ gainedInvocations, createdWith }) => {
      const advanced = advanceWarlock(createWarlock(4, levelFourDecisions), {
        gainedPreparedSpells: ["fly"],
        gainedInvocations,
      });
      if (Result.isFailure(advanced))
        throw new Error(JSON.stringify(advanced.failure));
      const created = createWarlock(5, {
        ...levelFourDecisions,
        [invocationsKey]: [
          ...(levelFourDecisions[invocationsKey] ?? []),
          ...createdWith,
        ],
        [preparedSpellsKey]: [
          ...(levelFourDecisions[preparedSpellsKey] ?? []),
          "fly",
        ],
      });
      const createdFacts = classLevelSheetFacts(created, unitLibrary);

      expect(selectedInvocationIds(created)).toHaveLength(5);
      for (const build of [
        advanced.success,
        retainedAndRestored(advanced.success),
        retainedAndRestored(created),
      ])
        expect(classLevelSheetFacts(build, unitLibrary)).toEqual(createdFacts);
    },
  );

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

  test("offers a Repeatable invocation once per known cantrip that fits it", () => {
    // SRD 5.2.1 classes.md:9040, :9081 and :9205. True Strike deals damage with a
    // weapon attack but has no range of 10+ feet; Mage Hand deals no damage.
    // A battle gives True Strike's weapon attack neither of its two.
    const { options } = openInvocationHole(
      draftAskingOnlyInvocations(5, {
        [cantripsKey]: ["eldritch_blast", "true_strike", "mage_hand"],
      }),
    );

    expect(options.filter(({ optionId }) => optionId.includes(":"))).toEqual([
      {
        optionId: "agonizing_blast:eldritch_blast",
        label: "Agonizing Blast (Eldritch Blast)",
      },
      {
        optionId: "agonizing_blast:true_strike",
        label: "Agonizing Blast (True Strike; no effect in battle yet)",
      },
      {
        optionId: "eldritch_spear:eldritch_blast",
        label: "Eldritch Spear (Eldritch Blast)",
      },
      {
        optionId: "repelling_blast:eldritch_blast",
        label: "Repelling Blast (Eldritch Blast)",
      },
      {
        optionId: "repelling_blast:true_strike",
        label: "Repelling Blast (True Strike; no effect in battle yet)",
      },
    ]);
  });

  test("ties a Repeatable invocation only to the Warlock's own cantrips, not another class's", () => {
    // SRD 5.2.1 classes.md:9040, Agonizing Blast: "Choose one of your known
    // Warlock cantrips that deals damage."
    const sorcererOne = testProgression(
      unitLibrary,
      unitId("class_sorcerer"),
      1,
    );
    const warlockFour = testProgression(unitLibrary, warlockClassUnitId, 4);
    const { options } = openInvocationHole(
      draftAskingOnlyInvocations(
        4,
        {
          [sourceKey(unitId("class_sorcerer"), CLASS_CANTRIP_CHOICE_KEY)]: [
            "fire_bolt",
            "ray_of_frost",
            "acid_splash",
            "light",
          ],
          [cantripsKey]: ["eldritch_blast", "mage_hand", "minor_illusion"],
        },
        {
          startingClass: sorcererOne.startingClass,
          advancements: [
            ...warlockFour.advancements,
            ...warlockFour.advancements.slice(0, 1),
          ],
        },
      ),
    );

    expect(
      options
        .map(({ optionId }) => optionId)
        .filter((optionId) => optionId.includes(":")),
    ).toEqual([
      "agonizing_blast:eldritch_blast",
      "eldritch_spear:eldritch_blast",
      "repelling_blast:eldritch_blast",
    ]);
  });

  test("asks for the invocations once the cantrips they can be tied to are chosen", () => {
    const creation = warlockCreationInput({ level: 2, decisions: {} });
    const unanswered = createCharacterDraft({ unitLibrary });
    const [progression] = discoverCreationHoles({
      draft: unanswered,
      unitLibrary,
    }).filter(({ kind }) => kind === "progression");
    if (progression === undefined) throw new Error("Expected a class path.");
    const leveled = fillCreationHoles({
      draft: unanswered,
      unitLibrary,
      expectedRevision: unanswered.revision,
      fills: [creation.fillForHole(progression)],
    });
    const cantrips = leveled.holes.find(
      ({ source }) =>
        source.tag === "unitChoice" &&
        unitChoiceSourceKey(source) === cantripsKey,
    );
    if (cantrips === undefined) throw new Error("Expected a cantrip question.");

    expect(leveled.holes.some(isInvocationHole)).toBe(false);
    expect(
      fillCreationHoles({
        draft: leveled.draft,
        unitLibrary,
        expectedRevision: leveled.draft.revision,
        fills: [creation.fillForHole(cantrips)],
      }).holes.some(isInvocationHole),
    ).toBe(true);
  });

  test("takes a Repeatable invocation again only for another cantrip", () => {
    const draft = draftAskingOnlyInvocations(5, {
      [cantripsKey]: ["eldritch_blast", "poison_spray", "mage_hand"],
    });
    const others = ["armor_of_shadows", "eldritch_mind", "devils_sight"];
    const refused = answerInvocations(draft, [
      "agonizing_blast:eldritch_blast",
      "agonizing_blast:eldritch_blast",
      ...others,
    ]);
    expect(refused).toMatchObject({
      tag: "rejected",
      issues: [{ code: "invalidChoice" }],
    });

    const accepted = answerInvocations(refused.draft, [
      "agonizing_blast:eldritch_blast",
      "agonizing_blast:poison_spray",
      ...others,
    ]);
    if (accepted.finalization.tag !== "ready")
      throw new Error(JSON.stringify(accepted));
    for (const build of [
      accepted.finalization.build,
      retainedAndRestored(accepted.finalization.build),
    ])
      expect(
        build.features.flatMap((feature) =>
          feature.kind === "selectedEldritchInvocation" &&
          feature.selection.kind === "repeatable"
            ? [feature.selection]
            : [],
        ),
      ).toEqual(
        ["eldritch_blast", "poison_spray"].map((cantripId) => ({
          kind: "repeatable",
          invocationId: "agonizing_blast",
          repeatableChoice: { kind: "knownWarlockCantrip", cantripId },
        })),
      );
  });

  test("a cantrip changed afterwards reopens the invocations tied to it", () => {
    const others = [
      "armor_of_shadows",
      "eldritch_mind",
      "devils_sight",
      "misty_visions",
    ];
    const answered = answerInvocations(
      draftAskingOnlyInvocations(5, {
        [cantripsKey]: ["eldritch_blast", "poison_spray", "mage_hand"],
      }),
      ["agonizing_blast:eldritch_blast", ...others],
    );
    expect(answered.finalization.tag).toBe("ready");

    const changed = withSelectedOption(
      answered.draft,
      "eldritch_blast",
      "chill_touch",
    );
    expect(
      openInvocationHole(changed).options.flatMap(({ optionId }) =>
        optionId.startsWith("agonizing_blast") ? [optionId] : [],
      ),
    ).toEqual(["agonizing_blast:chill_touch", "agonizing_blast:poison_spray"]);
    expect(
      answerInvocations(changed, ["agonizing_blast:chill_touch", ...others])
        .finalization.tag,
    ).toBe("ready");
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

  // SRD 5.2.1 classes.md:9074, :9121 and :9213: each needs its Pact invocation.
  test.each([
    {
      optionId: "thirsting_blade",
      requiredOptionId: "pact_of_the_blade",
      label: "Thirsting Blade (requires Pact of the Blade)",
      message: "Thirsting Blade requires Pact of the Blade",
    },
    {
      optionId: "eldritch_smite",
      requiredOptionId: "pact_of_the_blade",
      label: "Eldritch Smite (requires Pact of the Blade)",
      message: "Eldritch Smite requires Pact of the Blade",
    },
    {
      optionId: "investment_of_the_chain_master",
      requiredOptionId: "pact_of_the_chain",
      label: "Investment of the Chain Master (requires Pact of the Chain)",
      message: "Investment of the Chain Master requires Pact of the Chain",
    },
  ])(
    "refuses $optionId without $requiredOptionId and keeps the question open",
    ({ optionId, requiredOptionId, label, message }) => {
      const draft = draftAskingOnlyInvocations(5, {});
      const others = ["eldritch_mind", "armor_of_shadows", "devils_sight"];
      const refused = answerInvocations(draft, [
        optionId,
        "pact_of_the_tome",
        ...others,
      ]);

      expect(openInvocationHole(draft).options).toContainEqual({
        optionId,
        label,
      });
      expect(refused).toMatchObject({
        tag: "rejected",
        issues: [
          {
            code: "invalidChoice",
            message: expect.stringContaining(message),
          },
        ],
      });
      expect(refused.holes).toEqual([openInvocationHole(draft)]);

      const corrected = [optionId, requiredOptionId, ...others];
      const accepted = answerInvocations(refused.draft, corrected);
      if (accepted.finalization.tag !== "ready")
        throw new Error(JSON.stringify(accepted));
      expect(selectedInvocationIds(accepted.finalization.build)).toEqual(
        [...corrected].sort(),
      );
    },
  );

  test("finalization and advancement refuse Thirsting Blade without Pact of the Blade", () => {
    // SRD 5.2.1 classes.md:9213: Thirsting Blade needs Pact of the Blade.
    const unmetPactOfTheBlade = {
      invocationId: "thirsting_blade",
      prerequisite: {
        kind: "knownInvocation",
        invocationId: "pact_of_the_blade",
      },
    };
    const withPact = [
      "thirsting_blade",
      "eldritch_mind",
      "armor_of_shadows",
      "pact_of_the_blade",
      "devils_sight",
    ];
    const answered = answerInvocations(
      draftAskingOnlyInvocations(5, {}),
      withPact,
    ).draft;

    expect(
      finalizeCharacterDraft({
        draft: withSelectedOption(
          answered,
          "pact_of_the_blade",
          "pact_of_the_tome",
        ),
        unitLibrary,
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
          [invocationsKey]: [
            "eldritch_mind",
            "armor_of_shadows",
            "pact_of_the_tome",
          ],
          [preparedSpellsKey]: levelSevenPreparedSpells.slice(0, 5),
          ...levelFourCharismaImprovement,
        }),
        {
          gainedPreparedSpells: ["fly"],
          gainedInvocations: [
            nonRepeatable("thirsting_blade"),
            nonRepeatable("devils_sight"),
          ],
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
