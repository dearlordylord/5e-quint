import { Option, Result } from "effect";
import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import type { AbilityScoreAssignment as RawAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { expect } from "vitest";

import {
  advanceCharacterBuildClassLevel,
  characterBuildFeatureUnitIds,
  characterBuildHitPoints,
  characterBuildProficiencies,
  characterBuildResources,
  classUnitIdFromUnitId,
  computeTotalLevel,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  progressionClassLevels,
  restoreCharacterBuild,
  retainCharacterBuild,
  sorcererLevelGain,
  unitChoiceSourceKey,
  unitChoiceSourceUnitId,
  warlockLevelGain,
  weaponMasteryLevelGain,
  type CharacterBuild,
  type CharacterBuildAdvancementIssue,
  type CharacterBuildChoiceGain,
  type CharacterBuildClassLevelGain,
  type CharacterBuildHitPoints,
  type CharacterBuildListPreparedSpellcastingLevelGain,
  type CharacterBuildProficiencies,
  type CharacterBuildSpellSlotPools,
  type CharacterBuildWarlockPactMagicLevelGain,
  type CreationFill,
  type CreationHole,
  type UnitCatalog,
  type UnitChoiceKey,
  type UnitChoiceSource,
} from "./index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  completeCreationDraftWithFill,
  fillCreationDraftUntilComplete,
  manifestFixtureOptionIds,
  progressionFillClassPath,
  supportedFillForHole,
  testProgression,
  type PreferredSupportedFillOptionIdsBySource,
} from "./supported-progression-fill.test-support.ts";
import type { CharacterCreationSupportProfile } from "./support-gates.ts";

export type ComparedClassLevel = 9 | 10 | 11;
type DecisionLevel = 8 | ComparedClassLevel;
const decisionLevels = [
  8, 9, 10, 11,
] as const satisfies readonly DecisionLevel[];

type ClassChoiceSource = {
  readonly unitId: UnitRecord["id"];
  readonly choiceKey: UnitChoiceKey;
  /** Set only for a feature that offers the same choice at several levels. */
  readonly grantLevel?: number;
};

export type ClassChoiceDecision = ClassChoiceSource & {
  readonly optionIds: readonly string[];
};

export const classChoice =
  (unitId: UnitRecord["id"], choiceKey: UnitChoiceKey) =>
  (optionIds: readonly string[], grantLevel?: number): ClassChoiceDecision => ({
    unitId,
    choiceKey,
    optionIds,
    ...(grantLevel === undefined ? {} : { grantLevel }),
  });

/** Swaps an option picked at an earlier level; creation sees only the result. */
export type ClassChoiceReplacement = ClassChoiceSource & {
  readonly replaceOptionId: string;
  readonly selectedOptionId: string;
};

export type ClassLevelDecisions = {
  readonly choices: readonly ClassChoiceDecision[];
  readonly replacements?: readonly ClassChoiceReplacement[];
};

export type ClassTableSpellcasting =
  | { readonly kind: "none" }
  | {
      readonly kind: "listPrepared";
      readonly cantripCount: number;
      readonly preparedSpellCount: number;
      readonly spellSlots: readonly ClassTableSpellSlots[];
    }
  | {
      readonly kind: "wizard";
      readonly cantripCount: number;
      readonly preparedSpellCount: number;
      readonly spellbookSpellCount: number;
      readonly spellSlots: readonly ClassTableSpellSlots[];
    }
  | {
      readonly kind: "pact";
      readonly cantripCount: number;
      readonly preparedSpellCount: number;
      readonly pactSlots: {
        readonly slotLevel: number;
        readonly count: number;
      };
    };

type ClassTableSpellSlots = {
  readonly spellLevel: number;
  readonly count: number;
};

/** The limited uses of the Orc, the species every scenario's draft takes. */
export const ORC_RESOURCE_UNIT_IDS = [
  unitId("orc_adrenaline_rush"),
  unitId("orc_relentless_endurance"),
];

export type ClassTableRow = {
  readonly hitPointMaximum: number;
  readonly hitDice: number;
  readonly expertiseCount: number;
  /** Absent at the previous level, present at this one. */
  readonly gainedFeatureUnitIds: readonly UnitRecord["id"][];
  /**
   * Every class feature whose uses the build projects as a resource. The
   * build carries each scaling rule, not its value.
   */
  readonly resourceUnitIds: readonly UnitRecord["id"][];
  /** Counts are of the class's own spellcasting source. */
  readonly spellcasting: ClassTableSpellcasting;
};

/**
 * `levels[8]` holds every decision through level 8; `levels[9]`,
 * `levels[10]` and `levels[11]` hold only what that level adds. Creating at N submits each
 * choice source's options concatenated through N; advancing to N submits
 * level N's decisions as the level gain.
 */
export type ClassLevelPathScenario = {
  readonly draftIdStem: string;
  readonly classUnitId: UnitRecord["id"];
  readonly standardArrayAssignment: RawAbilityScoreAssignment;
  readonly supportProfile?: CharacterCreationSupportProfile;
  /** Level 11 only for a class that creation opens at 11. */
  readonly levels: Readonly<Record<8 | 9 | 10, ClassLevelDecisions>> &
    Partial<Readonly<Record<11, ClassLevelDecisions>>>;
  readonly table: Readonly<Record<9 | 10, ClassTableRow>> &
    Partial<Readonly<Record<11, ClassTableRow>>>;
};

const previousDecisionLevel = {
  9: 8,
  10: 9,
  11: 10,
} as const satisfies Record<ComparedClassLevel, DecisionLevel>;

function levelDecisions(
  scenario: ClassLevelPathScenario,
  level: DecisionLevel,
): ClassLevelDecisions {
  const found = scenario.levels[level];
  if (found === undefined)
    throw new Error(`${scenario.draftIdStem} has no level ${level}.`);
  return found;
}

function tableRow(
  scenario: ClassLevelPathScenario,
  level: ComparedClassLevel,
): ClassTableRow {
  const found = scenario.table[level];
  if (found === undefined)
    throw new Error(`${scenario.draftIdStem} has no table row ${level}.`);
  return found;
}

/** Every list is sorted, so set order and choice history never count. */
export type ClassLevelSheetFacts = {
  readonly classLevels: readonly string[];
  readonly totalLevel: number;
  readonly subclassUnitIds: readonly UnitRecord["id"][];
  readonly hitPointMaximum: number;
  readonly hitDice: CharacterBuildHitPoints["hitDice"];
  readonly abilityScores: CharacterBuild["abilityScores"];
  readonly species: UnitRecord["id"];
  readonly speciesSize: CharacterBuild["speciesSize"];
  readonly speciesChoiceFacts: CharacterBuild["speciesChoiceFacts"];
  readonly background: UnitRecord["id"];
  readonly alignment: CharacterBuild["alignment"];
  readonly originLanguages: readonly string[];
  readonly classFeatureLanguages: CharacterBuild["classFeatureLanguages"];
  readonly savingThrows: readonly string[];
  readonly skills: readonly string[];
  readonly expertise: readonly string[];
  readonly weaponProficiencies: readonly string[];
  readonly weaponPropertyFilters: CharacterBuildProficiencies["weaponPropertyFilters"];
  readonly toolProficiencies: readonly string[];
  readonly featureUnitIds: readonly UnitRecord["id"][];
  readonly selectedFeatures: CharacterBuild["features"];
  readonly resources: ReturnType<typeof characterBuildResources>;
  readonly spellSources: readonly {
    readonly sourceUnitId: UnitRecord["id"];
    readonly spellcastingAbility: string;
    readonly cantrips: readonly UnitRecord["id"][];
    readonly spellbook: readonly UnitRecord["id"][];
    readonly preparedSpells: readonly UnitRecord["id"][];
    readonly bookOfShadows: CharacterBuildSpellSource["bookOfShadows"];
  }[];
  readonly slotPools: CharacterBuildSpellSlotPools;
  readonly magicInitiateSpellAccesses: CharacterBuild["magicInitiateSpellAccesses"];
  readonly equipment: CharacterBuild["equipment"];
};

type CharacterBuildSpellSource = NonNullable<
  CharacterBuild["spellcasting"]
>["sources"][number];

const sorted = <T extends string>(values: readonly T[]): readonly T[] =>
  [...values].sort();
const sortedByJson = <T>(values: readonly T[]): readonly T[] =>
  values
    .map((value) => ({ value, key: JSON.stringify(value) }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ value }) => value);

function success<A, E>(result: Result.Result<A, E>, context: string): A {
  if (Result.isFailure(result))
    throw new Error(`${context}: ${JSON.stringify(result.failure)}`);
  return result.success;
}

export function abilityScoreImprovementDecisions(
  featureUnitId: UnitRecord["id"],
  increases: readonly {
    readonly increaseOptionId: string;
    readonly grantLevel?: number;
  }[],
): readonly ClassChoiceDecision[] {
  return increases.flatMap(({ increaseOptionId, grantLevel }) => {
    const source = {
      unitId: featureUnitId,
      ...(grantLevel === undefined ? {} : { grantLevel }),
    };
    return [
      {
        ...source,
        choiceKey: CLASS_FEATURE_FEAT_CHOICE_KEY,
        optionIds: ["feat_ability_score_improvement"],
      },
      {
        ...source,
        choiceKey: CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        optionIds: [increaseOptionId],
      },
    ];
  });
}

export function classLevelSheetFacts(
  build: CharacterBuild,
  unitLibrary: UnitCatalog,
): ClassLevelSheetFacts {
  const hitPoints = success(
    characterBuildHitPoints(build, unitLibrary),
    "Hit Points",
  );
  const proficiencies = success(
    characterBuildProficiencies(build, unitLibrary),
    "proficiencies",
  );
  const featureUnitIds = characterBuildFeatureUnitIds(build, unitLibrary);
  return {
    classLevels: sorted(
      progressionClassLevels(build.progression).map(
        ({ classUnitId, classLevel }) => `${classUnitId}:${classLevel}`,
      ),
    ),
    totalLevel: computeTotalLevel(build.progression),
    subclassUnitIds: sorted(
      featureUnitIds.filter(
        (unitId) =>
          Option.getOrUndefined(unitLibrary.getUnit(unitId))?.kind ===
          "subclass",
      ),
    ),
    hitPointMaximum: hitPoints.maximum,
    hitDice: sortedByJson(hitPoints.hitDice),
    abilityScores: build.abilityScores,
    species: build.species,
    speciesSize: build.speciesSize,
    speciesChoiceFacts: build.speciesChoiceFacts,
    background: build.background,
    alignment: build.alignment,
    originLanguages: sorted(build.originLanguages),
    classFeatureLanguages: sortedByJson(build.classFeatureLanguages),
    savingThrows: sorted(proficiencies.savingThrows),
    skills: sorted(proficiencies.skills),
    expertise: sorted(proficiencies.expertise),
    weaponProficiencies: sorted(proficiencies.weapon),
    weaponPropertyFilters: sortedByJson(proficiencies.weaponPropertyFilters),
    toolProficiencies: sorted(proficiencies.tools),
    featureUnitIds: sorted(featureUnitIds),
    selectedFeatures: sortedByJson(build.features),
    resources: sortedByJson(characterBuildResources(build, unitLibrary)),
    spellSources: [...(build.spellcasting?.sources ?? [])]
      .map((source) => ({
        sourceUnitId: source.sourceUnitId,
        spellcastingAbility: source.spellcastingAbility,
        cantrips: sorted(source.cantrips),
        spellbook: sorted(source.spellbook),
        preparedSpells: sorted(source.preparedSpells),
        bookOfShadows: source.bookOfShadows,
      }))
      .sort((a, b) => a.sourceUnitId.localeCompare(b.sourceUnitId)),
    slotPools: build.spellcasting?.slotPools ?? {},
    magicInitiateSpellAccesses: sortedByJson(build.magicInitiateSpellAccesses),
    equipment: build.equipment,
  };
}

function choiceSource(source: ClassChoiceSource): UnitChoiceSource {
  return {
    tag: "unitChoice",
    unitId: success(
      unitChoiceSourceUnitId(source.unitId),
      "choice source Unit id",
    ),
    choiceKey: source.choiceKey,
    ...(source.grantLevel === undefined
      ? {}
      : { grantLevel: characterClassLevel(source.grantLevel) }),
  };
}

const sourceKey = (source: ClassChoiceSource) =>
  unitChoiceSourceKey(choiceSource(source));

export function classLevelPathCreationPreferences(
  scenario: ClassLevelPathScenario,
  level: DecisionLevel,
): PreferredSupportedFillOptionIdsBySource {
  const optionIdsBySource = new Map<string, string[]>();
  for (const decisionLevel of decisionLevels.filter((l) => l <= level)) {
    const { choices, replacements = [] } = levelDecisions(
      scenario,
      decisionLevel,
    );
    for (const decision of choices) {
      const key = sourceKey(decision);
      optionIdsBySource.set(key, [
        ...(optionIdsBySource.get(key) ?? []),
        ...decision.optionIds,
      ]);
    }
    for (const replacement of replacements) {
      const key = sourceKey(replacement);
      const optionIds = optionIdsBySource.get(key) ?? [];
      if (!optionIds.includes(replacement.replaceOptionId))
        throw new Error(
          `${key} replaces ${replacement.replaceOptionId}, which no earlier level chose.`,
        );
      optionIdsBySource.set(key, [
        ...optionIds.filter((id) => id !== replacement.replaceOptionId),
        replacement.selectedOptionId,
      ]);
    }
  }
  return Object.fromEntries(
    [...optionIdsBySource].map(([key, optionIds]) => [
      key,
      optionIds.map(creationChoiceOptionId),
    ]),
  );
}

export function creationDraftInput(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  level: DecisionLevel,
) {
  const classPath = progressionFillClassPath(
    testProgression(unitLibrary, scenario.classUnitId, level),
  );
  const preferredOptionIdsBySource = classLevelPathCreationPreferences(
    scenario,
    level,
  );
  return {
    draftId: `draft:${scenario.draftIdStem}-direct-${level}`,
    unitLibrary,
    ...supportProfileInput(scenario),
    fillForHole: (hole: CreationHole): CreationFill =>
      supportedFillForHole({
        hole,
        classPath,
        preferredOptionIdsBySource,
        standardArrayAssignment: scenario.standardArrayAssignment,
        fixtureOptionIds: manifestFixtureOptionIds,
        requirePreferredOptionForSource: (source) =>
          manifestFixtureOptionIds(source) === undefined,
      }),
  };
}

export function completeClassLevelPathDraft(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  level: DecisionLevel,
) {
  return completeCreationDraftWithFill(
    creationDraftInput(scenario, unitLibrary, level),
  );
}

export function finalizeClassLevelPathDraft(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  level: DecisionLevel,
) {
  return finalizeCharacterDraft({
    draft: completeClassLevelPathDraft(scenario, unitLibrary, level),
    unitLibrary,
    ...supportProfileInput(scenario),
  });
}

export function createClassLevelPathBuild(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  level: DecisionLevel,
): CharacterBuild {
  const finalized = finalizeClassLevelPathDraft(scenario, unitLibrary, level);
  if (finalized.tag !== "ready")
    throw new Error(
      `${scenario.draftIdStem} level ${level} did not finalize: ${JSON.stringify(finalized)}`,
    );
  return finalized.build;
}

function onlyOptionId(decision: ClassChoiceDecision): string {
  const [optionId, ...rest] = decision.optionIds;
  if (optionId === undefined || rest.length > 0)
    throw new Error(`${sourceKey(decision)} must pick exactly one option.`);
  return optionId;
}

function featGains(
  choices: readonly ClassChoiceDecision[],
  level: ComparedClassLevel,
): CharacterBuildChoiceGain[] {
  const increases = new Map(
    choices
      .filter(
        ({ choiceKey }) =>
          choiceKey === CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
      )
      .map((decision) => [
        `${decision.unitId}:${decision.grantLevel ?? level}`,
        onlyOptionId(decision),
      ]),
  );
  const gains = choices
    .filter(({ choiceKey }) => choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY)
    .map((decision): CharacterBuildChoiceGain => {
      const grantLevel = decision.grantLevel ?? level;
      const increase = increases.get(`${decision.unitId}:${grantLevel}`);
      increases.delete(`${decision.unitId}:${grantLevel}`);
      return {
        kind: "feat",
        featureUnitId: decision.unitId,
        grantLevel: characterClassLevel(grantLevel),
        selectedFeatUnitId: unitId(onlyOptionId(decision)),
        ...(increase === undefined
          ? {}
          : { abilityScoreIncreaseOptionId: creationChoiceOptionId(increase) }),
      };
    });
  if (increases.size > 0)
    throw new Error(
      `Ability score increases without a feat choice: ${[...increases.keys()].join(", ")}`,
    );
  return gains;
}

const isClassSource =
  (choiceKey: UnitChoiceKey) =>
  (scenario: ClassLevelPathScenario, source: ClassChoiceSource) =>
    source.unitId === scenario.classUnitId && source.choiceKey === choiceKey;
const isPreparedSpellSource = isClassSource(CLASS_PREPARED_SPELL_CHOICE_KEY);
const isClassCantripSource = isClassSource(CLASS_CANTRIP_CHOICE_KEY);

function preparedSpellcastingGain(
  scenario: ClassLevelPathScenario,
  decisions: ClassLevelDecisions,
): CharacterBuildListPreparedSpellcastingLevelGain &
  Pick<CharacterBuildWarlockPactMagicLevelGain, "gainedCantrips"> {
  const [replacement, ...extraReplacements] = decisions.replacements ?? [];
  if (extraReplacements.length > 0)
    throw new Error("A level gain replaces at most one prepared spell.");
  const gained = (isSource: typeof isPreparedSpellSource) =>
    decisions.choices
      .filter((decision) => isSource(scenario, decision))
      .flatMap(({ optionIds }) => optionIds.map(unitId));
  return {
    gainedCantrips: gained(isClassCantripSource),
    gainedPreparedSpells: gained(isPreparedSpellSource),
    ...(replacement === undefined
      ? {}
      : {
          preparedSpellReplacement: {
            replaceSpellId: unitId(replacement.replaceOptionId),
            selectedSpellId: unitId(replacement.selectedOptionId),
          },
        }),
  };
}

function weaponMasterySelection(
  scenario: ClassLevelPathScenario,
  level: ComparedClassLevel,
) {
  const [decision, ...extra] = levelDecisions(scenario, level).choices.filter(
    ({ choiceKey }) => choiceKey === WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  );
  if (decision === undefined) return undefined;
  if (extra.length > 0)
    throw new Error("A level gain selects one Weapon Mastery feature.");
  const selected = classLevelPathCreationPreferences(scenario, level)[
    sourceKey(decision)
  ];
  return {
    featureUnitId: decision.unitId,
    selectedWeaponUnitIds: (selected ?? []).map(unitId),
  };
}

function gainedMetamagicOptions(
  decisions: ClassLevelDecisions,
): readonly string[] | undefined {
  const [decision, ...extra] = decisions.choices.filter(
    ({ choiceKey }) => choiceKey === SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
  );
  if (extra.length > 0)
    throw new Error("A level gain decides Metamagic options once.");
  return decision?.optionIds;
}

function gainedInvocations(decisions: ClassLevelDecisions) {
  return decisions.choices
    .filter(({ choiceKey }) => choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY)
    .flatMap(({ optionIds }) =>
      optionIds.map((invocationId) => ({
        kind: "nonRepeatable" as const,
        invocationId,
      })),
    );
}

const TRANSLATED_CHOICE_KEYS: readonly UnitChoiceKey[] = [
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
];

export function classLevelPathGain(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  level: ComparedClassLevel,
): Result.Result<CharacterBuildClassLevelGain, CharacterBuildAdvancementIssue> {
  const decisions = levelDecisions(scenario, level);
  const unsupported = (decisions.replacements ?? []).find(
    (replacement) => !isPreparedSpellSource(scenario, replacement),
  );
  if (unsupported !== undefined)
    throw new Error(
      `No level gain carries a replacement for ${sourceKey(unsupported)}.`,
    );
  const isTranslatedKey = (decision: ClassChoiceDecision) =>
    TRANSLATED_CHOICE_KEYS.includes(decision.choiceKey) ||
    isPreparedSpellSource(scenario, decision) ||
    isClassCantripSource(scenario, decision);
  const [firstChoice, ...otherChoices] = [
    ...featGains(decisions.choices, level),
    ...decisions.choices
      .filter((decision) => !isTranslatedKey(decision))
      .map(
        (decision): CharacterBuildChoiceGain => ({
          kind: "unitChoice",
          featureUnitId: decision.unitId,
          choiceKey: decision.choiceKey,
          optionIds: decision.optionIds.map(creationChoiceOptionId),
        }),
      ),
  ];
  const gainedChoices =
    firstChoice === undefined
      ? {}
      : { gainedChoices: [firstChoice, ...otherChoices] as const };
  const classUnitId = success(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: scenario.classUnitId }),
    "class Unit id",
  );
  const hitPointRule = { tag: "fixedHigherLevelGain" } as const;
  const listPrepared =
    tableRow(scenario, level).spellcasting.kind === "listPrepared";
  const weaponMastery = weaponMasterySelection(scenario, level);
  if (weaponMastery !== undefined) {
    if (listPrepared)
      throw new Error(
        "No level gain carries both Weapon Mastery and prepared spells.",
      );
    return Result.map(
      weaponMasteryLevelGain({
        unitLibrary,
        classUnitId,
        hitPointRule,
        ...weaponMastery,
      }),
      (gain) => ({ ...gain, ...gainedChoices }),
    );
  }
  if (tableRow(scenario, level).spellcasting.kind === "pact")
    return Result.map(
      warlockLevelGain({
        unitLibrary,
        classUnitId,
        hitPointRule,
        pactMagic: preparedSpellcastingGain(scenario, decisions),
        gainedInvocations: gainedInvocations(decisions),
      }),
      (gain) => ({ ...gain, ...gainedChoices }),
    );
  if (!listPrepared)
    return Result.succeed({
      tag: "classLevelGain",
      classUnitId,
      hitPointRule,
      ...gainedChoices,
    });
  const metamagicOptions = gainedMetamagicOptions(decisions);
  if (metamagicOptions !== undefined)
    return Result.map(
      sorcererLevelGain({
        unitLibrary,
        classUnitId,
        hitPointRule,
        preparedSpellcasting: preparedSpellcastingGain(scenario, decisions),
        gainedOptions: metamagicOptions,
      }),
      (gain) => ({ ...gain, ...gainedChoices }),
    );
  return Result.succeed({
    tag: "classLevelGainWithListPreparedSpellcasting",
    classUnitId,
    hitPointRule,
    preparedSpellcasting: preparedSpellcastingGain(scenario, decisions),
    ...gainedChoices,
  });
}

export function advanceClassLevelPathBuild(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  build: CharacterBuild,
  level: ComparedClassLevel,
): Result.Result<CharacterBuild, CharacterBuildAdvancementIssue> {
  return Result.flatMap(
    classLevelPathGain(scenario, unitLibrary, level),
    (levelGain) =>
      advanceCharacterBuildClassLevel({ build, unitLibrary, levelGain }),
  );
}

function supportProfileInput(scenario: ClassLevelPathScenario) {
  return scenario.supportProfile === undefined
    ? {}
    : { supportProfile: scenario.supportProfile };
}

function retainedAndRestored(
  scenario: ClassLevelPathScenario,
  build: CharacterBuild,
  unitLibrary: UnitCatalog,
): CharacterBuild {
  const profile = supportProfileInput(scenario);
  return success(
    restoreCharacterBuild({
      retained: success(
        retainCharacterBuild({ build, unitLibrary, ...profile }),
        "retain build",
      ),
      unitLibrary,
      ...profile,
    }),
    "restore build",
  );
}

function expectClassSpellcasting(
  facts: ClassLevelSheetFacts,
  scenario: ClassLevelPathScenario,
  spellcasting: ClassTableSpellcasting,
): void {
  const source = facts.spellSources.find(
    ({ sourceUnitId }) => sourceUnitId === scenario.classUnitId,
  );
  if (spellcasting.kind === "none") {
    expect(source).toBeUndefined();
    expect(facts.slotPools).toEqual({});
    return;
  }
  expect(source?.cantrips).toHaveLength(spellcasting.cantripCount);
  expect(source?.preparedSpells).toHaveLength(spellcasting.preparedSpellCount);
  if (spellcasting.kind === "pact") {
    expect(facts.slotPools.pactMagic).toEqual({
      kind: "pactMagic",
      ...spellcasting.pactSlots,
    });
    return;
  }
  if (spellcasting.kind === "wizard")
    expect(source?.spellbook).toHaveLength(spellcasting.spellbookSpellCount);
  expect(facts.slotPools.spellcasting?.slots).toEqual(spellcasting.spellSlots);
}

function expectClassTableRow(
  facts: ClassLevelSheetFacts,
  previousLevelFacts: ClassLevelSheetFacts,
  scenario: ClassLevelPathScenario,
  level: ComparedClassLevel,
): void {
  const row = tableRow(scenario, level);
  expect(facts.classLevels).toEqual([`${scenario.classUnitId}:${level}`]);
  expect(facts.hitPointMaximum).toBe(row.hitPointMaximum);
  expect(facts.hitDice.map((pool) => pool.total)).toEqual([row.hitDice]);
  expect(facts.expertise).toHaveLength(row.expertiseCount);
  expect(
    row.gainedFeatureUnitIds.filter((id) =>
      previousLevelFacts.featureUnitIds.includes(id),
    ),
    `features granted before ${level}`,
  ).toEqual([]);
  expect(facts.featureUnitIds).toEqual(
    expect.arrayContaining([...row.gainedFeatureUnitIds]),
  );
  expect(sorted(facts.resources.map((resource) => resource.unitId))).toEqual(
    sorted([...row.resourceUnitIds, ...ORC_RESOURCE_UNIT_IDS]),
  );
  expectClassSpellcasting(facts, scenario, row.spellcasting);
}

/**
 * At every compared level through `comparedThrough` (by default the scenario's
 * last table row): direct creation, 8 then one level at a time, and each after
 * retain/restore, all equal and all matching the table.
 */
export function expectClassLevelPathsAgree(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  comparedThrough: ComparedClassLevel = scenario.table[11] === undefined
    ? 10
    : 11,
): void {
  let advanced = createClassLevelPathBuild(scenario, unitLibrary, 8);
  let previousLevelFacts = classLevelSheetFacts(advanced, unitLibrary);
  for (const level of ([9, 10, 11] as const).filter(
    (l) => l <= comparedThrough,
  )) {
    advanced = success(
      advanceClassLevelPathBuild(scenario, unitLibrary, advanced, level),
      `${scenario.draftIdStem} advance to ${level}`,
    );
    const direct = createClassLevelPathBuild(scenario, unitLibrary, level);
    const directFacts = classLevelSheetFacts(direct, unitLibrary);
    expectClassTableRow(directFacts, previousLevelFacts, scenario, level);
    for (const [path, build] of [
      ["advanced", advanced],
      [
        "direct after restore",
        retainedAndRestored(scenario, direct, unitLibrary),
      ],
      [
        "advanced after restore",
        retainedAndRestored(scenario, advanced, unitLibrary),
      ],
    ] as const)
      expect(
        classLevelSheetFacts(build, unitLibrary),
        `${scenario.draftIdStem} ${level} ${path}`,
      ).toEqual(directFacts);
    previousLevelFacts = directFacts;
  }
}

/**
 * Creates at `level - 1`, advances with `decision` in place of the scenario's
 * decision for the same choice source, and expects `failure` with the build
 * untouched; then the scenario's own decisions advance to match direct
 * creation. With `creationFailure`, direct creation at `level` submits the
 * same substituted options unfiltered and must reject with an issue matching it.
 */
export function expectInvalidDecisionRejected(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  rejection: {
    readonly level: ComparedClassLevel;
    readonly decision: ClassChoiceDecision;
    readonly failure: object;
    readonly creationFailure?: object;
  },
): void {
  const { level, decision, failure, creationFailure } = rejection;
  const key = sourceKey(decision);
  const { choices } = levelDecisions(scenario, level);
  if (choices.filter((choice) => sourceKey(choice) === key).length !== 1)
    throw new Error(`Level ${level} must decide ${key} exactly once.`);
  const invalid = {
    ...scenario,
    levels: {
      ...scenario.levels,
      [level]: {
        ...levelDecisions(scenario, level),
        choices: choices.map((choice) =>
          sourceKey(choice) === key ? decision : choice,
        ),
      },
    },
  } satisfies ClassLevelPathScenario;
  const previous = createClassLevelPathBuild(
    scenario,
    unitLibrary,
    previousDecisionLevel[level],
  );
  const snapshot = structuredClone(previous);

  expect(
    advanceClassLevelPathBuild(invalid, unitLibrary, previous, level),
  ).toMatchObject({ _tag: "Failure", failure });
  expect(previous).toEqual(snapshot);

  if (creationFailure !== undefined) {
    const input = creationDraftInput(invalid, unitLibrary, level);
    const optionIds =
      classLevelPathCreationPreferences(invalid, level)[key] ?? [];
    expect(
      fillCreationDraftUntilComplete({
        ...input,
        fillForHole: (hole) =>
          hole.source.tag === "unitChoice" &&
          unitChoiceSourceKey(hole.source) === key
            ? { kind: "choice", holeId: hole.holeId, optionIds }
            : input.fillForHole(hole),
      }),
      `${scenario.draftIdStem} direct creation at ${level}`,
    ).toMatchObject({
      tag: "rejected",
      issues: expect.arrayContaining([
        expect.objectContaining(creationFailure),
      ]),
    });
  }

  expect(
    classLevelSheetFacts(
      success(
        advanceClassLevelPathBuild(scenario, unitLibrary, previous, level),
        `${scenario.draftIdStem} retry ${level}`,
      ),
      unitLibrary,
    ),
  ).toEqual(
    classLevelSheetFacts(
      createClassLevelPathBuild(scenario, unitLibrary, level),
      unitLibrary,
    ),
  );
}
