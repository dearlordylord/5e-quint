import type { CreationUnitCatalog } from "./types.ts";
import { Match, Option, Result } from "effect";
import { ABILITIES } from "@dnd/shared/game-facts";
import type { AbilityScoreAssignment as RawAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import type { UnitRecord } from "@dnd/surface/surface/types";

import {
  abilityScoreAssignment,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitIdFromUnitId,
  createCharacterDraft,
  creationChoiceOptionId,
  creationHoleId,
  discoverCreationHoles,
  fillCreationHoles,
  parseCreationHoleId,
  unitChoiceSourceKey,
  unitChoiceSourceUnitId,
  type AbilityScoreAssignment,
  type CharacterDraft,
  type CharacterBuild,
  type CharacterDraftChoicePath,
  type CharacterProgression,
  type CreationBatchFillIssue,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
  type CreationHoleId,
  type ProgressionCreationFill,
  type UnitCatalog,
  type UnitChoiceKey,
  type UnitChoiceSource,
  type LoadoutSource,
  type UnitChoiceSourceKey,
} from "./index.ts";
import { parseCharacterProgressionShape } from "./character-progression-algebra.ts";
import { progressionClassUnitIds } from "./character-progression-types.ts";
import {
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  CLASS_EQUIPMENT_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  PHASE1_ALIGNMENT_OPTION_ID,
  PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
  PHASE1_SPECIES_ORC_UNIT_ID,
  SUPPORTED_LANGUAGE_OPTION_IDS,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  supportedHoleOptionIds,
  type CharacterCreationSupportProfile,
} from "./support-gates.ts";
import { soldierBackgroundFixtureOptionIds } from "./background-fixture.test-support.ts";
import {
  CREATION_ELDRITCH_INVOCATION_OPTIONS,
  type EldritchInvocationOption,
} from "./eldritch-invocations.ts";

/**
 * Canonical supported-progression fill helpers (issue #528, Step 2): one
 * shared implementation of the discover/fill loop and its satellite helpers,
 * replacing per-test-file copies whose defaults had diverged. Divergent
 * choices (standard-array assignment, species/background defaults, fixture
 * option chains, draft-path option ids) are explicit options; the iterative
 * fill pass budget is the shared DEFAULT_MAX_FILL_PASSES. Helpers throw on
 * invalid test fixtures; production APIs keep their `Result`/tagged-union
 * boundaries.
 */

const needsOnlyWarlockLevel = (option: EldritchInvocationOption) =>
  option.prerequisites.every(
    (prerequisite) => prerequisite.kind === "minimumWarlockLevel",
  );
const LEVEL_ONLY_ELDRITCH_INVOCATION_OPTION_IDS = [
  ...CREATION_ELDRITCH_INVOCATION_OPTIONS.filter(
    (option) => option.prerequisites.length === 0,
  ),
  ...CREATION_ELDRITCH_INVOCATION_OPTIONS.filter(
    (option) =>
      option.prerequisites.length > 0 && needsOnlyWarlockLevel(option),
  ),
].map((option) => option.optionId);

function defaultUnitChoiceOptionIds(
  choiceKey: UnitChoiceKey,
): readonly CreationChoiceOptionId[] | undefined {
  if (choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY)
    return [creationChoiceOptionId("weapon_dagger")];
  return choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY
    ? LEVEL_ONLY_ELDRITCH_INVOCATION_OPTION_IDS
    : undefined;
}

export type PreferredSupportedFillOptionIdsBySource = Readonly<
  Partial<Record<UnitChoiceSourceKey, readonly CreationChoiceOptionId[]>>
>;

export type SupportedFillFixtureOptionIds = (source: {
  readonly unitId: UnitRecord["id"];
  readonly choiceKey: UnitChoiceKey;
}) => readonly CreationChoiceOptionId[] | undefined;

const DEFAULT_STANDARD_ARRAY_ASSIGNMENT = {
  str: 15,
  dex: 14,
  con: 13,
  int: 8,
  wis: 10,
  cha: 12,
} as const satisfies RawAbilityScoreAssignment;

// Shared discover/fill pass budget; exported so probe loops align with it
// instead of re-deriving a local pass count.
export const DEFAULT_MAX_FILL_PASSES = 12;

/** Creation closes a loadout slot after one answer, so a batch answers one question per slot. */
export function oneLoadoutQuestionPerSlot(
  holes: readonly CreationHole[],
): readonly CreationHole[] {
  const claimed = new Set<string>();
  return holes.filter((hole) => {
    if (hole.source.tag !== "loadout") return true;
    if (claimed.has(hole.source.slot)) return false;
    claimed.add(hole.source.slot);
    return true;
  });
}

export function testAbilityScoreAssignment(
  scores: RawAbilityScoreAssignment,
): AbilityScoreAssignment {
  const parsed = abilityScoreAssignment(scores);
  if (Result.isFailure(parsed)) {
    throw new Error(
      "Test fixture ability scores must be valid AbilityScore values.",
    );
  }
  return parsed.success;
}

/**
 * A standard array whose highest scores go to the primary abilities of the
 * path's classes, so the character qualifies for each class it gains.
 */
export function multiclassStandardArrayAssignment(
  unitLibrary: UnitCatalog,
  classUnitIds: readonly UnitRecord["id"][],
): RawAbilityScoreAssignment {
  const primaryAbilities = classUnitIds.flatMap((classUnitId) => {
    const unit = Option.getOrUndefined(unitLibrary.getUnit(classUnitId));
    if (unit?.kind !== "class")
      throw new Error(`Invalid test class Unit id: ${classUnitId}`);
    const { kind, abilities } = unit.primaryAbilities;
    return kind === "any_of" ? [abilities[0]] : abilities;
  });
  const ranked = [...new Set([...primaryAbilities, ...ABILITIES])];
  const scoreOf = (ability: (typeof ABILITIES)[number]) =>
    [15, 14, 13, 12, 10, 8][ranked.indexOf(ability)] ?? 8;
  return {
    str: scoreOf("str"),
    dex: scoreOf("dex"),
    con: scoreOf("con"),
    int: scoreOf("int"),
    wis: scoreOf("wis"),
    cha: scoreOf("cha"),
  };
}

export function requireAcceptedBatch(
  result: ReturnType<typeof fillCreationHoles>,
): CharacterDraft {
  if (result.tag !== "accepted") {
    throw new Error(
      `Expected accepted character-creation fill batch, received ${JSON.stringify(result.issues)}`,
    );
  }

  return result.draft;
}

export function holeSummary(
  holes: readonly CreationHole[],
): readonly (readonly [
  CreationHole["kind"],
  CreationHoleId,
  readonly string[],
])[] {
  return holes.map((hole) => [
    hole.kind,
    hole.holeId,
    Match.value(hole).pipe(
      Match.when({ kind: "choice" }, ({ options }) =>
        options.map((option) => option.optionId),
      ),
      Match.when({ kind: "abilityScores" }, ({ methods }) => methods),
      Match.when({ kind: "progression" }, ({ classes }) =>
        classes.map((entry) => entry.classUnitId),
      ),
      Match.exhaustive,
    ),
  ]);
}

export function testUnitChoiceSourceKey(
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): UnitChoiceSourceKey {
  const sourceUnitId = unitChoiceSourceUnitId(unitId);
  if (Result.isFailure(sourceUnitId)) {
    throw new Error(
      `Invalid test Unit choice source Unit id: ${JSON.stringify(sourceUnitId.failure)}`,
    );
  }

  return unitChoiceSourceKey({
    tag: "unitChoice",
    unitId: sourceUnitId.success,
    choiceKey,
  });
}

export function testProgression(
  unitLibrary: UnitCatalog,
  classUnitId: UnitRecord["id"],
  classLevel: number,
): CharacterProgression {
  const parsedClassUnitId = classUnitIdFromUnitId({ unitLibrary, classUnitId });
  if (Result.isFailure(parsedClassUnitId)) {
    throw new Error(
      `Invalid test class Unit id: ${JSON.stringify(parsedClassUnitId.failure)}`,
    );
  }
  const result = parseCharacterProgressionShape({
    startingClass: parsedClassUnitId.success,
    advancements: Array.from({ length: classLevel - 1 }, () => ({
      classUnitId: parsedClassUnitId.success,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
    })),
  });
  if (Result.isFailure(result)) {
    throw new Error(
      `Invalid test progression: ${JSON.stringify(result.failure)}`,
    );
  }

  return result.success;
}

/** The build with its progression replaced by {@link testBuildProgression}. */
export function withTestBuildProgression<Build extends CharacterBuild>(input: {
  readonly build: Build;
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: UnitRecord["id"];
  readonly classLevel: number;
}): Build {
  return {
    ...input.build,
    progression: testBuildProgression({
      unitLibrary: input.unitLibrary,
      classUnitId: input.classUnitId,
      classLevel: input.classLevel,
      constitutionModifierAtGain: constitutionModifierOf(input.build),
    }),
  };
}

/** The build's current Constitution modifier. */
export function constitutionModifierOf(
  build: Pick<CharacterBuild, "abilityScores">,
): number {
  return Math.floor((build.abilityScores.con - 10) / 2);
}

/** A built character's single-class progression, every level fixed. */
export function testBuildProgression(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: UnitRecord["id"];
  readonly classLevel: number;
  readonly constitutionModifierAtGain: number;
}): CharacterBuild["progression"] {
  const progression = testProgression(
    input.unitLibrary,
    input.classUnitId,
    input.classLevel,
  );
  return {
    ...progression,
    advancements: progression.advancements.map((advancement) => ({
      ...advancement,
      constitutionModifierAtGain: input.constitutionModifierAtGain,
    })),
  };
}

export function choiceFill(
  holeId: string,
  ...optionIds: readonly string[]
): CreationFill {
  const parsedHoleId = parseCreationHoleId(holeId);
  if (parsedHoleId === null) {
    throw new Error(`Invalid test creation hole id: ${holeId}`);
  }
  return {
    kind: "choice",
    holeId: parsedHoleId,
    optionIds: optionIds.map(creationChoiceOptionId),
  };
}

export function progressionFill(
  classPath: ProgressionCreationFill["classPath"],
): ProgressionCreationFill {
  return {
    kind: "progression",
    holeId: creationHoleId("cc:draft:draft.progression.initial"),
    classPath,
  };
}

export function initialManifestFills(
  classPath: ProgressionCreationFill["classPath"],
  speciesUnitId: UnitRecord["id"] = PHASE1_SPECIES_ORC_UNIT_ID,
  backgroundUnitId: UnitRecord["id"] = PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
): readonly CreationFill[] {
  return [
    progressionFill(classPath),
    choiceFill("cc:draft:draft.background", backgroundUnitId),
    choiceFill("cc:draft:draft.species", speciesUnitId),
    {
      kind: "abilityScores",
      holeId: creationHoleId("cc:draft:draft.abilityScoreGeneration"),
      method: "standardArray",
      value: testAbilityScoreAssignment(DEFAULT_STANDARD_ARRAY_ASSIGNMENT),
    },
    {
      kind: "choice",
      holeId: creationHoleId("cc:draft:draft.languages"),
      optionIds: [
        creationChoiceOptionId("Dwarvish"),
        creationChoiceOptionId("Goblin"),
      ],
    },
    choiceFill("cc:draft:draft.alignment", "lawful_good"),
  ];
}

export function manifestFixtureOptionIds(source: {
  readonly unitId: UnitRecord["id"];
  readonly choiceKey: UnitChoiceKey;
}): readonly CreationChoiceOptionId[] | undefined {
  if (source.choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY) {
    return [creationChoiceOptionId("weapon_dagger")];
  }
  if (source.choiceKey === CLASS_EQUIPMENT_CHOICE_KEY) {
    return [
      creationChoiceOptionId(
        source.unitId === "class_fighter" ? "option_c" : "option_b",
      ),
    ];
  }
  if (source.choiceKey === BACKGROUND_EQUIPMENT_CHOICE_KEY) {
    return [creationChoiceOptionId("option_b")];
  }
  if (
    source.unitId === "wizard_evocation_savant" &&
    source.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY
  ) {
    return [
      creationChoiceOptionId("gust_of_wind"),
      creationChoiceOptionId("shatter"),
    ];
  }
  if (
    source.unitId === "barbarian_primal_knowledge" &&
    source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY
  ) {
    return [creationChoiceOptionId("nature")];
  }

  return soldierBackgroundFixtureOptionIds(source);
}

export function supportedFillForHole(input: {
  readonly hole: CreationHole;
  readonly classPath: ProgressionCreationFill["classPath"];
  readonly preferredOptionIdsBySource?: PreferredSupportedFillOptionIdsBySource;
  readonly standardArrayAssignment?: RawAbilityScoreAssignment;
  readonly speciesOptionId?: CreationChoiceOptionId;
  readonly backgroundOptionId?: CreationChoiceOptionId;
  readonly draftPathOptionIds?: Partial<
    Record<CharacterDraftChoicePath, readonly CreationChoiceOptionId[]>
  >;
  readonly fixtureOptionIds?: SupportedFillFixtureOptionIds;
  /** Require an explicit preference instead of the fixture fallback for this source. */
  readonly requirePreferredOptionForSource?: (
    source: UnitChoiceSource,
  ) => boolean;
}): CreationFill {
  const hole = input.hole;
  if (hole.kind === "progression") {
    return {
      kind: "progression",
      holeId: hole.holeId,
      classPath: input.classPath,
    };
  }
  if (hole.kind === "abilityScores") {
    return {
      kind: "abilityScores",
      holeId: hole.holeId,
      method: "standardArray",
      value: testAbilityScoreAssignment(
        input.standardArrayAssignment ?? DEFAULT_STANDARD_ARRAY_ASSIGNMENT,
      ),
    };
  }

  const supportedOptionIds = supportedHoleOptionIds(hole);
  if (supportedOptionIds === undefined) {
    throw new Error(
      `No support-profile options for discovered test hole: ${hole.holeId}`,
    );
  }
  const supportedOptionIdSet = new Set(supportedOptionIds);
  const holeOptionIds = hole.options.map((option) => option.optionId);
  const preferredOptionIds = Match.value(hole.source).pipe(
    Match.when({ tag: "draft" }, (source) =>
      source.path === "draft.background"
        ? [
            input.backgroundOptionId ??
              creationChoiceOptionId(PHASE1_BACKGROUND_SOLDIER_UNIT_ID),
          ]
        : source.path === "draft.species"
          ? [
              input.speciesOptionId ??
                creationChoiceOptionId(PHASE1_SPECIES_ORC_UNIT_ID),
            ]
          : (input.draftPathOptionIds?.[source.path] ??
            (source.path === "draft.languages"
              ? SUPPORTED_LANGUAGE_OPTION_IDS
              : source.path === "draft.alignment"
                ? [PHASE1_ALIGNMENT_OPTION_ID]
                : undefined)),
    ),
    Match.when({ tag: "unitChoice" }, (source) => {
      const preferred =
        input.preferredOptionIdsBySource?.[unitChoiceSourceKey(source)];
      if (
        preferred === undefined &&
        input.requirePreferredOptionForSource?.(source) === true
      ) {
        throw new Error(
          `Missing explicit supported option preference for discovered test hole: ${hole.holeId}`,
        );
      }
      return (
        preferred ??
        (input.fixtureOptionIds ?? soldierBackgroundFixtureOptionIds)(source) ??
        defaultUnitChoiceOptionIds(source.choiceKey)
      );
    }),
    // Loadout holes carry granted equipment rather than chooser preferences, so
    // they intentionally fall back to the discovered hole options below.
    Match.when({ tag: "loadout" }, () => undefined),
    Match.exhaustive,
  );
  const holeOptionIdSet = new Set(holeOptionIds);
  const selectedOptionIds = (preferredOptionIds ?? holeOptionIds)
    .filter((optionId) => holeOptionIdSet.has(optionId))
    .filter((optionId) => supportedOptionIdSet.has(optionId))
    .slice(0, choiceCardinalityBounds(hole.cardinality).max);
  const requiredOptionCount =
    hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY
      ? choiceCardinalityBounds(hole.cardinality).min
      : choiceCardinalityBounds(hole.cardinality).max;
  if (selectedOptionIds.length < requiredOptionCount) {
    throw new Error(
      `Not enough supported options for discovered test hole: ${hole.holeId}; preferred=${JSON.stringify(
        preferredOptionIds,
      )}; supported=${JSON.stringify(supportedOptionIds)}; holeOptions=${JSON.stringify(
        holeOptionIds,
      )}`,
    );
  }

  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds: selectedOptionIds,
  };
}

export function completeSupportedProgressionDraft(input: {
  readonly draftId: string;
  readonly unitLibrary: UnitCatalog;
  readonly progression: CharacterProgression;
  readonly preferredOptionIdsBySource?: PreferredSupportedFillOptionIdsBySource;
  readonly standardArrayAssignment?: RawAbilityScoreAssignment;
  readonly speciesUnitId?: UnitRecord["id"];
  readonly backgroundUnitId?: UnitRecord["id"];
  readonly draftPathOptionIds?: Partial<
    Record<CharacterDraftChoicePath, readonly CreationChoiceOptionId[]>
  >;
  readonly fixtureOptionIds?: SupportedFillFixtureOptionIds;
  readonly selectLoadout?: (source: LoadoutSource) => boolean;
  readonly requirePreferredOptionForSource?: (
    source: UnitChoiceSource,
  ) => boolean;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): CharacterDraft {
  const classPath = progressionFillClassPath(input.progression);

  const standardArrayAssignment =
    input.standardArrayAssignment ??
    (progressionClassUnitIds(input.progression).length === 1
      ? undefined
      : multiclassStandardArrayAssignment(
          input.unitLibrary,
          progressionClassUnitIds(input.progression),
        ));

  return completeCreationDraftWithFill({
    draftId: input.draftId,
    unitLibrary: input.unitLibrary,
    ...(input.supportProfile === undefined
      ? {}
      : { supportProfile: input.supportProfile }),
    ...(input.selectLoadout === undefined
      ? {}
      : { selectLoadout: input.selectLoadout }),
    fillForHole: (hole) =>
      supportedFillForHole({
        hole,
        classPath,
        ...(input.preferredOptionIdsBySource === undefined
          ? {}
          : { preferredOptionIdsBySource: input.preferredOptionIdsBySource }),
        ...(standardArrayAssignment === undefined
          ? {}
          : { standardArrayAssignment }),
        ...(input.speciesUnitId === undefined
          ? {}
          : { speciesOptionId: creationChoiceOptionId(input.speciesUnitId) }),
        ...(input.backgroundUnitId === undefined
          ? {}
          : {
              backgroundOptionId: creationChoiceOptionId(
                input.backgroundUnitId,
              ),
            }),
        ...(input.draftPathOptionIds === undefined
          ? {}
          : { draftPathOptionIds: input.draftPathOptionIds }),
        ...(input.fixtureOptionIds === undefined
          ? {}
          : { fixtureOptionIds: input.fixtureOptionIds }),
        ...(input.requirePreferredOptionForSource === undefined
          ? {}
          : {
              requirePreferredOptionForSource:
                input.requirePreferredOptionForSource,
            }),
      }),
  });
}

export function progressionFillClassPath(
  progression: CharacterProgression,
): ProgressionCreationFill["classPath"] {
  return [
    progression.startingClass,
    ...progression.advancements.map(({ classUnitId, hitPointRule }) =>
      hitPointRule.tag === "rolledHigherLevelGain"
        ? { classUnitId, hitPointRule }
        : classUnitId,
    ),
  ];
}

type CreationDraftFillInput = {
  readonly draftId: string;
  readonly unitLibrary: CreationUnitCatalog;
  readonly fillForHole: (hole: CreationHole) => CreationFill;
  readonly selectLoadout?: (source: LoadoutSource) => boolean;
  readonly supportProfile?: CharacterCreationSupportProfile;
};

export function completeCreationDraftWithFill(
  input: CreationDraftFillInput,
): CharacterDraft {
  const result = fillCreationDraftUntilComplete(input);
  if (result.tag === "rejected")
    throw new Error(
      `Expected accepted character-creation fill batch, received ${JSON.stringify(result.issues)}`,
    );
  return result.draft;
}

export function fillCreationDraftUntilComplete(input: CreationDraftFillInput):
  | { readonly tag: "complete"; readonly draft: CharacterDraft }
  | {
      readonly tag: "rejected";
      readonly issues: readonly CreationBatchFillIssue[];
    } {
  const support =
    input.supportProfile === undefined
      ? {}
      : { supportProfile: input.supportProfile };
  let draft = createCharacterDraft({
    unitLibrary: input.unitLibrary,
    draftId: characterDraftId(input.draftId),
  });

  for (let pass = 0; pass < DEFAULT_MAX_FILL_PASSES; pass += 1) {
    const holes = discoverCreationHoles({
      draft,
      unitLibrary: input.unitLibrary,
      ...support,
    });
    if (holes.length === 0) {
      return { tag: "complete", draft };
    }

    const claimedLoadoutSlots = new Set<LoadoutSource["slot"]>();
    const fills = holes.flatMap((hole) => {
      if (hole.source.tag === "loadout") {
        if (input.selectLoadout?.(hole.source) === false) return [];
        if (claimedLoadoutSlots.has(hole.source.slot)) return [];
        claimedLoadoutSlots.add(hole.source.slot);
      }
      return [input.fillForHole(hole)];
    });
    const batch = fillCreationHoles({
      draft,
      unitLibrary: input.unitLibrary,
      expectedRevision: draft.revision,
      fills,
      ...support,
    });
    if (batch.tag === "rejected")
      return { tag: "rejected", issues: batch.issues };
    draft = batch.draft;
  }

  throw new Error(
    `Supported progression fixture still has holes after ${DEFAULT_MAX_FILL_PASSES} fill passes: ${JSON.stringify(
      holeSummary(
        discoverCreationHoles({ draft, unitLibrary: input.unitLibrary }),
      ),
    )}`,
  );
}
