import { Option, Result } from "effect";
import {
  characterLevel,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import type { AbilityScoreAssignment as RawAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { expect } from "vitest";

import {
  advanceCharacterBuildClassLevel,
  characterBuildFeatureUnitIds,
  characterBuildHitPoints,
  characterBuildProficiencies,
  characterBuildResources,
  characterClassLevel,
  classUnitIdFromUnitId,
  computeTotalLevel,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  progressionClassLevels,
  restoreCharacterBuild,
  retainCharacterBuild,
  unitChoiceSourceKey,
  unitChoiceSourceUnitId,
  type CharacterBuild,
  type CharacterBuildAdvancementIssue,
  type CharacterBuildClassLevelGain,
  type CharacterBuildHitPoints,
  type CharacterBuildProficiencies,
  type CharacterBuildSpellSlotPools,
  type UnitCatalog,
  type UnitChoiceKey,
  type UnitChoiceSource,
} from "./index.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  type PreferredSupportedFillOptionIdsBySource,
} from "./supported-progression-fill.test-support.ts";

/**
 * Direct-versus-advanced creation comparison (level campaign P0). A class
 * supplies one fixed set of decisions and its class-table rows; the helper
 * builds the character directly at each compared level and by advancing a
 * level-8 hero one level at a time, then asserts both sheets match each other
 * and the table, before and after retain/restore.
 */

/** The levels a scenario compares; each is reached directly and from 8. */
export type ComparedClassLevel = 9 | 10;

/** One choice-hole answer, addressed the way creation discovers it. */
export type ClassChoiceDecision = {
  readonly unitId: UnitRecord["id"];
  readonly choiceKey: UnitChoiceKey;
  /** Set only for a feature that offers the same choice at several levels. */
  readonly grantLevel?: number;
  readonly optionIds: readonly string[];
};

/** The decisions a character makes at one level, or through level 8. */
export type ClassLevelDecisions = {
  /** Choices first offered at this level (through 8: every earlier choice). */
  readonly choices: readonly ClassChoiceDecision[];
  /** The whole prepared list at this level, for list-prepared casters. */
  readonly preparedSpells?: readonly UnitRecord["id"][];
};

/** What the class table promises at one compared level. */
export type ClassTableRow = {
  readonly proficiencyBonus: number;
  readonly hitPointMaximum: number;
  readonly hitDice: number;
  readonly expertiseCount: number;
  /** Class or subclass features first granted at this level. */
  readonly gainedFeatureUnitIds: readonly UnitRecord["id"][];
  /**
   * Every feature whose uses the build projects as a resource. Use maximums are
   * not compared here: the build carries each scaling rule, not its value.
   */
  readonly resourceUnitIds: readonly UnitRecord["id"][];
  readonly preparedSpellCount?: number;
  /** Cantrips of the class's own spellcasting source. */
  readonly cantripCount?: number;
  /** Spellbook spells of the class's own spellcasting source (Wizard). */
  readonly spellbookSpellCount?: number;
  readonly spellSlots?: readonly {
    readonly spellLevel: number;
    readonly count: number;
  }[];
};

/** Everything a class PR supplies to compare its two creation paths. */
export type ClassLevelPathScenario = {
  /** Draft id stem; unique per scenario. */
  readonly name: string;
  readonly classUnitId: UnitRecord["id"];
  readonly standardArrayAssignment: RawAbilityScoreAssignment;
  /** The choice source of the class's own prepared-spell hole. */
  readonly preparedSpellChoiceKey?: UnitChoiceKey;
  readonly throughLevelEight: ClassLevelDecisions;
  readonly levels: Readonly<Record<ComparedClassLevel, ClassLevelDecisions>>;
  readonly table: Readonly<Record<ComparedClassLevel, ClassTableRow>>;
  /**
   * Replaces the default level gain for a class whose gain carries more than
   * plain feature choices and list-prepared spells (spellbook, Metamagic,
   * weapon mastery, ability score improvement).
   */
  readonly levelGain?: (input: {
    readonly level: ComparedClassLevel;
    readonly build: CharacterBuild;
    readonly defaultGain: CharacterBuildClassLevelGain;
  }) => CharacterBuildClassLevelGain;
};

/**
 * The semantic sheet both paths must agree on. Every list is sorted, so set
 * order, generated ids and the development (choice history) never count.
 */
export type ClassLevelSheetFacts = {
  readonly classLevels: readonly string[];
  readonly totalLevel: number;
  readonly subclassUnitIds: readonly UnitRecord["id"][];
  readonly proficiencyBonus: number;
  readonly hitPointMaximum: number;
  readonly hitDice: CharacterBuildHitPoints["hitDice"];
  readonly abilityScores: CharacterBuild["abilityScores"];
  readonly species: UnitRecord["id"];
  readonly background: UnitRecord["id"];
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
  }[];
  readonly slotPools: CharacterBuildSpellSlotPools;
  readonly magicInitiateSpellAccesses: CharacterBuild["magicInitiateSpellAccesses"];
};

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
  const totalLevel = computeTotalLevel(build.progression);
  return {
    classLevels: sorted(
      progressionClassLevels(build.progression).map(
        ({ classUnitId, classLevel }) => `${classUnitId}:${classLevel}`,
      ),
    ),
    totalLevel,
    subclassUnitIds: sorted(
      featureUnitIds.filter(
        (unitId) =>
          Option.getOrUndefined(unitLibrary.getUnit(unitId))?.kind ===
          "subclass",
      ),
    ),
    proficiencyBonus: proficiencyBonusForCharacterLevel(
      characterLevel(totalLevel),
    ),
    hitPointMaximum: hitPoints.maximum,
    hitDice: sortedByJson(hitPoints.hitDice),
    abilityScores: build.abilityScores,
    species: build.species,
    background: build.background,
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
      }))
      .sort((a, b) => a.sourceUnitId.localeCompare(b.sourceUnitId)),
    slotPools: build.spellcasting?.slotPools ?? {},
    magicInitiateSpellAccesses: sortedByJson(build.magicInitiateSpellAccesses),
  };
}

function choiceSource(decision: ClassChoiceDecision): UnitChoiceSource {
  return {
    tag: "unitChoice",
    unitId: success(
      unitChoiceSourceUnitId(decision.unitId),
      "choice source Unit id",
    ),
    choiceKey: decision.choiceKey,
    ...(decision.grantLevel === undefined
      ? {}
      : { grantLevel: characterClassLevel(decision.grantLevel) }),
  };
}

function decisionsThrough(
  scenario: ClassLevelPathScenario,
  level: 8 | ComparedClassLevel,
): ClassLevelDecisions {
  const compared = ([9, 10] as const)
    .filter((comparedLevel) => comparedLevel <= level)
    .map((comparedLevel) => scenario.levels[comparedLevel]);
  const levels = [scenario.throughLevelEight, ...compared];
  const preparedSpells = levels.at(-1)?.preparedSpells;
  return {
    choices: levels.flatMap(({ choices }) => choices),
    ...(preparedSpells === undefined ? {} : { preparedSpells }),
  };
}

function creationPreferences(
  scenario: ClassLevelPathScenario,
  decisions: ClassLevelDecisions,
): PreferredSupportedFillOptionIdsBySource {
  const preparedSpellChoice =
    decisions.preparedSpells === undefined ||
    scenario.preparedSpellChoiceKey === undefined
      ? []
      : [
          {
            unitId: scenario.classUnitId,
            choiceKey: scenario.preparedSpellChoiceKey,
            optionIds: decisions.preparedSpells,
          },
        ];
  return Object.fromEntries(
    [...decisions.choices, ...preparedSpellChoice].map((decision) => [
      unitChoiceSourceKey(choiceSource(decision)),
      decision.optionIds.map(creationChoiceOptionId),
    ]),
  );
}

/** Create, discover, fill and finalize at `level` with the fixed decisions. */
export function createClassLevelPathBuild(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  level: 8 | ComparedClassLevel,
): CharacterBuild {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:${scenario.name}-direct-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, scenario.classUnitId, level),
    standardArrayAssignment: scenario.standardArrayAssignment,
    preferredOptionIdsBySource: creationPreferences(
      scenario,
      decisionsThrough(scenario, level),
    ),
    fixtureOptionIds: manifestFixtureOptionIds,
    // Equipment and background fixtures are fixed answers; every other choice
    // must come from the scenario, never from the first offered option.
    requirePreferredOptionForSource: (source) =>
      manifestFixtureOptionIds(source) === undefined,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready")
    throw new Error(
      `${scenario.name} level ${level} did not finalize: ${JSON.stringify(finalized)}`,
    );
  return finalized.build;
}

/** The level gain that applies one compared level's decisions to `build`. */
function classLevelPathGain(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  build: CharacterBuild,
  level: ComparedClassLevel,
): CharacterBuildClassLevelGain {
  const decisions = scenario.levels[level];
  const classUnitId = success(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: scenario.classUnitId }),
    "class Unit id",
  );
  const [firstChoice, ...otherChoices] = decisions.choices.map((decision) => ({
    kind: "unitChoice" as const,
    featureUnitId: decision.unitId,
    choiceKey: decision.choiceKey,
    optionIds: decision.optionIds.map(creationChoiceOptionId),
  }));
  const gainedChoices =
    firstChoice === undefined
      ? {}
      : { gainedChoices: [firstChoice, ...otherChoices] as const };
  const common = {
    classUnitId,
    hitPointRule: { tag: "fixedHigherLevelGain" as const },
    ...gainedChoices,
  };
  if (decisions.preparedSpells === undefined)
    return { tag: "classLevelGain", ...common };
  const before = new Set(
    build.spellcasting?.sources.find(
      (source) => source.sourceUnitId === scenario.classUnitId,
    )?.preparedSpells,
  );
  return {
    tag: "classLevelGainWithListPreparedSpellcasting",
    ...common,
    preparedSpellcasting: {
      gainedPreparedSpells: decisions.preparedSpells.filter(
        (spellId) => !before.has(spellId),
      ),
    },
  };
}

export function advanceClassLevelPathBuild(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  build: CharacterBuild,
  level: ComparedClassLevel,
): Result.Result<CharacterBuild, CharacterBuildAdvancementIssue> {
  return advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain: levelGainFor(scenario, unitLibrary, build, level),
  });
}

function levelGainFor(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
  build: CharacterBuild,
  level: ComparedClassLevel,
): CharacterBuildClassLevelGain {
  const defaultGain = classLevelPathGain(scenario, unitLibrary, build, level);
  return scenario.levelGain?.({ level, build, defaultGain }) ?? defaultGain;
}

function retainedAndRestored(
  build: CharacterBuild,
  unitLibrary: UnitCatalog,
): CharacterBuild {
  return success(
    restoreCharacterBuild({
      retained: success(
        retainCharacterBuild({ build, unitLibrary }),
        "retain build",
      ),
      unitLibrary,
    }),
    "restore build",
  );
}

/** Assert `facts` against the class table row; catches two equally wrong paths. */
function expectClassTableRow(
  facts: ClassLevelSheetFacts,
  scenario: ClassLevelPathScenario,
  level: ComparedClassLevel,
): void {
  const row = scenario.table[level];
  expect(facts.classLevels).toEqual([`${scenario.classUnitId}:${level}`]);
  expect(facts.proficiencyBonus).toBe(row.proficiencyBonus);
  expect(facts.hitPointMaximum).toBe(row.hitPointMaximum);
  expect(facts.hitDice.map((pool) => pool.total)).toEqual([row.hitDice]);
  expect(facts.expertise).toHaveLength(row.expertiseCount);
  expect(facts.featureUnitIds).toEqual(
    expect.arrayContaining([...row.gainedFeatureUnitIds]),
  );
  expect(sorted(facts.resources.map((resource) => resource.unitId))).toEqual(
    sorted(row.resourceUnitIds),
  );
  const classSpellSource = facts.spellSources.find(
    (source) => source.sourceUnitId === scenario.classUnitId,
  );
  if (row.preparedSpellCount !== undefined)
    expect(classSpellSource?.preparedSpells).toHaveLength(
      row.preparedSpellCount,
    );
  if (row.cantripCount !== undefined)
    expect(classSpellSource?.cantrips).toHaveLength(row.cantripCount);
  if (row.spellbookSpellCount !== undefined)
    expect(classSpellSource?.spellbook).toHaveLength(row.spellbookSpellCount);
  if (row.spellSlots !== undefined)
    expect(facts.slotPools.spellcasting?.slots).toEqual(row.spellSlots);
}

/**
 * Both paths at every compared level: direct creation, 8 then one level at a
 * time, and each after retain/restore, all equal and all matching the table.
 */
export function expectClassLevelPathsAgree(
  scenario: ClassLevelPathScenario,
  unitLibrary: UnitCatalog,
): void {
  let advanced = createClassLevelPathBuild(scenario, unitLibrary, 8);
  for (const level of [9, 10] as const) {
    advanced = success(
      advanceClassLevelPathBuild(scenario, unitLibrary, advanced, level),
      `${scenario.name} advance to ${level}`,
    );
    const direct = createClassLevelPathBuild(scenario, unitLibrary, level);
    const directFacts = classLevelSheetFacts(direct, unitLibrary);
    expectClassTableRow(directFacts, scenario, level);
    for (const [path, build] of [
      ["advanced", advanced],
      ["direct after restore", retainedAndRestored(direct, unitLibrary)],
      ["advanced after restore", retainedAndRestored(advanced, unitLibrary)],
    ] as const)
      expect(
        classLevelSheetFacts(build, unitLibrary),
        `${scenario.name} ${level} ${path}`,
      ).toEqual(directFacts);
  }
}
