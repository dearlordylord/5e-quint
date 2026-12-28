// KERNEL-COVERAGE: runtime-owner CREATION.FEATURE.PROFICIENCY_CHOICE CREATION.MULTICLASS.SPELL_SLOTS
// RAW: SRD 5.2.1 character-creation.md Multiclassing > Proficiencies and Class
// Features; classes.md "As a Multiclass Character" in each class.
import { Result } from "effect";
import type { ClassRecord, UnitRecord } from "@dnd/surface/surface/types";
import {
  characterClassLevel,
  type CharacterClassLevel,
} from "@dnd/shared/game-facts";
import type {
  CharacterBuildAdvancementIssue,
  CharacterBuildChoiceGain,
  CharacterBuildClassLevelGain,
} from "./character-build-advancement.ts";
import { projectClassDefinitionFacts } from "./character-definition-projection.ts";
import type { CharacterBuildProgression } from "./character-progression-types.ts";
import { decodeProficiencyGrantSubjectOptionId } from "./choice-option-codecs.ts";
import {
  choiceOptionIdsFitHole,
  classFeatureGrantChoiceHoles,
  preparedSpellHoleFromSpellbook,
  classSpellcastingChoiceHoles,
  grantExpertiseSkillSourceForSelection,
  isFeatHole,
  proficiencyGrantChoiceHoles,
  selectedClassFeatureAcquisitionGrantChoiceHoles,
  withoutOwnedFeats,
  type ReadableClassCreationFacts,
} from "./discovery.ts";
import {
  characterBuildProficiencies,
  characterCreationIssueMessage,
  classFeatureAcquisitionFixedProficiencySubjects,
  classFeatureAcquisitionOptionFeatures,
  classFeatureLanguagesOfFeatures,
  finalizedBuildSpellcastingSource,
  finalizedClassChoiceFeaturesForSupportedChoices,
  finalizedClassFeatureAcquisitionAbilityCheckBonusFeatures,
  isMulticlassProficiencyChoiceKey,
  uniqueValues,
} from "./finalization.ts";
import { selectedChoiceOption, unitSource } from "./hole-factories.ts";
import { spellcastingSlotPoolForProgression } from "./multiclass-spell-slots.ts";
import {
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "./phase1-manifest.ts";
import type {
  CharacterBuildProficiencyChoiceSubject,
  CharacterBuildProjection,
  CharacterBuildSpellcasting,
  CharacterChoiceSelection,
  ChoiceCreationHole,
  CreationFinalizationIssue,
  UnitCatalog,
} from "./types.ts";

const FIRST_CLASS_LEVEL = characterClassLevel(1);

type UnitChoiceSelection = Extract<
  CharacterChoiceSelection,
  { readonly kind: "unitChoice" }
>;
type UnitChoiceGain = Extract<
  CharacterBuildChoiceGain,
  { readonly kind: "unitChoice" }
>;

/** A gained choice as the selection it makes, or undefined unless exactly one gain fits the hole. */
export function gainedSelectionForHole(
  hole: ChoiceCreationHole,
  gains: readonly UnitChoiceGain[],
): UnitChoiceSelection | undefined {
  const { source } = hole;
  if (source.tag !== "unitChoice") return undefined;
  const [gain, ...others] = gains.filter(
    ({ featureUnitId, choiceKey }) =>
      featureUnitId === source.unitId && choiceKey === source.choiceKey,
  );
  if (
    gain === undefined ||
    others.length > 0 ||
    !choiceOptionIdsFitHole(hole, gain.optionIds)
  )
    return undefined;
  return {
    kind: "unitChoice",
    source,
    options: gain.optionIds.flatMap((optionId) => {
      const option = hole.options.find(
        (candidate) => candidate.optionId === optionId,
      );
      return option === undefined ? [] : [selectedChoiceOption(option)];
    }),
  };
}

export function ownedProficiencies(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
) {
  const proficiencies = characterBuildProficiencies(build, unitLibrary);
  return Result.isFailure(proficiencies)
    ? invalidChoices("Owning build proficiencies could not be projected.")
    : Result.succeed(proficiencies.success);
}

/** The feats, among other choices, that the character's class features took. */
export function selectedClassFeats(
  build: CharacterBuildProjection,
): ReadonlySet<UnitRecord["id"]> {
  return new Set(
    build.features.flatMap((feature) =>
      feature.kind === "selectedClassChoice" ? [feature.unitId] : [],
    ),
  );
}

/** The choices that the first level in a class asks for, given those already made. */
export function newClassChoiceHoles(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly classUnit: ClassRecord;
  readonly gainedChoices?: readonly CharacterBuildChoiceGain[];
}): Result.Result<
  readonly ChoiceCreationHole[],
  CharacterBuildAdvancementIssue
> {
  const { build, unitLibrary, classUnit } = input;
  const facts = projectClassDefinitionFacts(classUnit);
  const proficiencies = ownedProficiencies(build, unitLibrary);
  if (Result.isFailure(proficiencies))
    return Result.fail(proficiencies.failure);
  const { skills, expertise, tools } = proficiencies.success;
  const choices = submittedUnitChoices(input.gainedChoices);
  const ownedFeats = selectedClassFeats(build);
  const entrySkills = choices
    .filter(({ source }) => isMulticlassProficiencyChoiceKey(source.choiceKey))
    .flatMap(({ options }) =>
      options.flatMap(({ optionId }) => {
        const subject = decodeProficiencyGrantSubjectOptionId(optionId);
        return Result.isSuccess(subject) && subject.success.kind === "skill"
          ? [subject.success.skill]
          : [];
      }),
    );
  return Result.succeed([
    ...proficiencyGrantChoiceHoles(
      classUnit.id,
      facts.multiclassProficiencies,
      skills,
      tools,
    ),
    ...firstLevelFeatureUnitIds(facts).flatMap((featureUnitId) =>
      classFeatureGrantChoiceHoles(featureUnitId, unitLibrary, {
        classLevel: FIRST_CLASS_LEVEL,
        grantLevel: FIRST_CLASS_LEVEL,
        ownedSkillProficiencies: uniqueValues([...skills, ...entrySkills]),
        ownedSkillExpertise: expertise,
        ownedToolProficiencies: tools,
        knownLanguages: knownLanguages(build),
      }).map((hole) => withoutOwnedFeats(hole, ownedFeats, unitLibrary)),
    ),
    ...classSpellcastingChoiceHoles(
      classUnit.id,
      facts,
      FIRST_CLASS_LEVEL,
      unitLibrary,
    ).map((hole) => preparedFromSpellbook(hole, choices)),
    ...selectedClassFeatureAcquisitionGrantChoiceHoles({
      choices,
      classUnitId: classUnit.id,
      classFacts: facts,
      classLevel: FIRST_CLASS_LEVEL,
      unitLibrary,
    }),
  ]);
}

/**
 * The build with the choices and spells of its first level in a class, all but
 * the feats. Its fixed proficiencies follow from the progression.
 */
export function applyNewClassChoices(input: {
  readonly build: CharacterBuildProjection;
  readonly gainedProgression: CharacterBuildProgression;
  readonly unitLibrary: UnitCatalog;
  readonly classUnit: ClassRecord;
  readonly levelGain: CharacterBuildClassLevelGain;
}): Result.Result<CharacterBuildProjection, CharacterBuildAdvancementIssue> {
  const { build, unitLibrary, classUnit, levelGain } = input;
  return Result.gen(function* () {
    const holes = yield* newClassChoiceHoles({
      build,
      unitLibrary,
      classUnit,
      gainedChoices: levelGain.gainedChoices ?? [],
    });
    const choices = yield* gainedSelections({
      holes,
      gainedChoices: levelGain.gainedChoices ?? [],
      classUnitId: classUnit.id,
      classLevel: FIRST_CLASS_LEVEL,
    });
    return yield* withGainedChoices({
      build: withNewClassSpellcasting(input, choices),
      choices,
      featureUnitIds: firstLevelFeatureUnitIds(
        projectClassDefinitionFacts(classUnit),
      ),
      unitLibrary,
    });
  });
}

/**
 * The build with what these choices give, all but feats and spells. The
 * features are those that the level grants, for the languages they teach.
 */
export function withGainedChoices(input: {
  readonly build: CharacterBuildProjection;
  readonly choices: readonly UnitChoiceSelection[];
  readonly featureUnitIds: readonly UnitRecord["id"][];
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterBuildProjection, CharacterBuildAdvancementIssue> {
  const { build, choices, unitLibrary } = input;
  return Result.gen(function* () {
    const proficiencies = yield* gainedProficiencySubjects(
      choices,
      unitLibrary,
    );
    const abilityCheckBonuses = yield* Result.mapError(
      finalizedClassFeatureAcquisitionAbilityCheckBonusFeatures(
        choices,
        unitLibrary,
      ),
      unsupportedFeatures,
    );
    const languages = yield* Result.mapError(
      classFeatureLanguagesOfFeatures({
        featureUnitIds: input.featureUnitIds,
        ownedLanguages: knownLanguages(build),
        ownedGrantedLanguage: "skip",
        unitChoices: choices,
        unitLibrary,
      }),
      unsupportedFeatures,
    );
    return {
      ...build,
      features: [
        ...build.features,
        ...finalizedClassChoiceFeaturesForSupportedChoices(choices),
        ...classFeatureAcquisitionOptionFeatures(choices, unitLibrary),
        ...abilityCheckBonuses,
      ],
      proficiencyChoices: [...build.proficiencyChoices, ...proficiencies],
      classFeatureLanguages: [...build.classFeatureLanguages, ...languages],
    };
  });
}

/** The proficiencies that gained choices give: skills, tools, Expertise and a chosen option's own. */
function gainedProficiencySubjects(
  choices: readonly UnitChoiceSelection[],
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterBuildProficiencyChoiceSubject[],
  CharacterBuildAdvancementIssue
> {
  const subjects: CharacterBuildProficiencyChoiceSubject[] = [];
  for (const choice of choices) {
    const gained = choiceProficiencySubjects(choice, unitLibrary);
    if (Result.isFailure(gained)) return Result.fail(gained.failure);
    subjects.push(...gained.success);
  }
  const skills = subjects.flatMap((subject) =>
    subject.kind === "skill" ? [subject.skill] : [],
  );
  return new Set(skills).size === skills.length
    ? Result.succeed(subjects)
    : invalidChoices(
        "Gained skill proficiencies must be distinct across grants.",
      );
}

function choiceProficiencySubjects(
  choice: UnitChoiceSelection,
  unitLibrary: UnitCatalog,
): ReturnType<typeof gainedProficiencySubjects> {
  const { choiceKey } = choice.source;
  if (
    choiceKey !== CLASS_FEATURE_PROFICIENCY_CHOICE_KEY &&
    !isMulticlassProficiencyChoiceKey(choiceKey)
  )
    return Result.succeed(
      classFeatureAcquisitionFixedProficiencySubjects(choice, unitLibrary),
    );
  const grantsExpertise =
    grantExpertiseSkillSourceForSelection(choice, unitLibrary) !== undefined;
  return Result.all(
    choice.options.map(({ optionId }) =>
      decodeProficiencyGrantSubjectOptionId(optionId).pipe(
        Result.mapBoth({
          /* v8 ignore start -- @preserve -- A selection fits a discovered hole, whose proficiency options come from the same codec. */
          onFailure: () =>
            choicesIssue("Gained proficiency choice could not be decoded."),
          /* v8 ignore stop -- @preserve */
          onSuccess: (subject): CharacterBuildProficiencyChoiceSubject =>
            grantsExpertise && subject.kind === "skill"
              ? { kind: "skill_expertise", skill: subject.skill }
              : subject,
        }),
      ),
    ),
  );
}

/** The choices made for every hole but the feats, which only have to be there. */
export function gainedSelections(input: {
  readonly holes: readonly ChoiceCreationHole[];
  readonly gainedChoices: readonly CharacterBuildChoiceGain[];
  readonly classUnitId: ClassRecord["id"];
  /** The level gained in the class. */
  readonly classLevel: CharacterClassLevel;
}): Result.Result<
  readonly UnitChoiceSelection[],
  CharacterBuildAdvancementIssue
> {
  const { holes, gainedChoices, classLevel } = input;
  const level = `level ${classLevel} in ${input.classUnitId}`;
  const gains = unitChoiceGains(gainedChoices);
  const selections: UnitChoiceSelection[] = [];
  const unmet: ChoiceCreationHole[] = [];
  for (const hole of holes) {
    if (isFeatHole(hole)) {
      if (!hasLegalFeatGain(hole, gainedChoices, classLevel)) unmet.push(hole);
      continue;
    }
    const selection = gainedSelectionForHole(hole, gains);
    if (selection === undefined) unmet.push(hole);
    else selections.push(selection);
  }
  if (unmet.length > 0)
    return Result.fail({
      code: "invalidClassLevelChoices",
      message: `Exactly one legal gained choice is needed from ${level} for each of: ${unmet.map(choiceLabel).join(", ")}.`,
      openChoices: { classLevel, holes: unmet },
    });
  return selections.length === gains.length
    ? Result.succeed(selections)
    : invalidChoices(`Every gained choice must come from ${level}.`);
}

function choiceLabel({ source, cardinality }: ChoiceCreationHole): string {
  const count =
    cardinality.tag === "exactly" ? cardinality.count : cardinality.max;
  return source.tag === "unitChoice"
    ? `${source.unitId} ${source.choiceKey} (choose ${count})`
    : source.tag;
}

function withNewClassSpellcasting(
  input: Pick<
    Parameters<typeof applyNewClassChoices>[0],
    "build" | "gainedProgression" | "unitLibrary" | "classUnit"
  >,
  unitChoices: readonly UnitChoiceSelection[],
): CharacterBuildProjection {
  const { build, unitLibrary, classUnit } = input;
  const gained = finalizedBuildSpellcastingSource({
    classUnitId: classUnit.id,
    classFacts: projectClassDefinitionFacts(classUnit),
    classLevel: FIRST_CLASS_LEVEL,
    unitChoices,
    unitLibrary,
  });
  if (gained === undefined) return build;
  const sources: CharacterBuildSpellcasting["sources"] =
    build.spellcasting === undefined
      ? [gained.source]
      : [...build.spellcasting.sources, gained.source];
  return {
    ...build,
    spellcasting: {
      sources,
      slotPools: {
        ...build.spellcasting?.slotPools,
        ...spellcastingSlotPoolForProgression({
          progression: input.gainedProgression,
          unitLibrary,
        }),
        ...(gained.pactMagicSlotPool === undefined
          ? {}
          : { pactMagic: gained.pactMagicSlotPool }),
      },
    },
  };
}

export function knownLanguages(build: CharacterBuildProjection) {
  return [
    ...build.originLanguages,
    ...build.classFeatureLanguages.map(({ language }) => language),
  ];
}

function firstLevelFeatureUnitIds(
  facts: ReadableClassCreationFacts,
): readonly UnitRecord["id"][] {
  return facts.featureGrants
    .filter(({ level }) => level === FIRST_CLASS_LEVEL)
    .map(({ unitId }) => unitId);
}

/** A Wizard prepares spells from the spellbook chosen in the same level. */
function preparedFromSpellbook(
  hole: ChoiceCreationHole,
  choices: readonly UnitChoiceSelection[],
): ChoiceCreationHole {
  if (
    hole.source.tag !== "unitChoice" ||
    hole.source.choiceKey !== WIZARD_PREPARED_SPELL_CHOICE_KEY
  )
    return hole;
  const { unitId } = hole.source;
  const spellbook = choices.find(
    ({ source }) =>
      source.unitId === unitId &&
      source.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY,
  );
  return spellbook === undefined
    ? hole
    : preparedSpellHoleFromSpellbook(
        hole,
        new Set(spellbook.options.map(({ optionId }) => optionId)),
      );
}

export function hasLegalFeatGain(
  { source, options }: ChoiceCreationHole,
  gains: readonly CharacterBuildChoiceGain[],
  classLevel: CharacterClassLevel,
): boolean {
  return gains.some(
    (gain) =>
      gain.kind === "feat" &&
      source.tag === "unitChoice" &&
      gain.featureUnitId === source.unitId &&
      gain.grantLevel === classLevel &&
      options.some(
        ({ unitRef }) => unitRef?.unitId === gain.selectedFeatUnitId,
      ),
  );
}

export function unitChoiceGains(
  gains: readonly CharacterBuildChoiceGain[] | undefined,
): readonly UnitChoiceGain[] {
  return gains?.filter((gain) => gain.kind === "unitChoice") ?? [];
}

/** The unit choices as they were submitted, legal or not, for the choices that depend on them. */
export function submittedUnitChoices(
  gains: readonly CharacterBuildChoiceGain[] | undefined,
): readonly UnitChoiceSelection[] {
  return unitChoiceGains(gains).map(submittedSelection);
}

function submittedSelection(gain: UnitChoiceGain): UnitChoiceSelection {
  return {
    kind: "unitChoice",
    source: unitSource(gain.featureUnitId, gain.choiceKey),
    options: gain.optionIds.map((optionId) => ({ optionId })),
  };
}

function unsupportedFeatures(
  issues: readonly CreationFinalizationIssue[],
): CharacterBuildAdvancementIssue {
  return choicesIssue(issues.map(characterCreationIssueMessage).join(" "));
}

function choicesIssue(message: string): CharacterBuildAdvancementIssue {
  return { code: "invalidClassLevelChoices", message };
}

function invalidChoices(
  message: string,
): Result.Result<never, CharacterBuildAdvancementIssue> {
  return Result.fail(choicesIssue(message));
}
