// KERNEL-COVERAGE: runtime-owner CREATION.FEATURE.PROFICIENCY_CHOICE CREATION.MULTICLASS.SPELL_SLOTS
// RAW: SRD 5.2.1 character-creation.md Multiclassing > Proficiencies and Class
// Features; classes.md "As a Multiclass Character" in each class.
import { Option, Result } from "effect";
import type { ClassRecord, UnitRecord } from "@dnd/surface/surface/types";
import type {
  CharacterBuildAdvancementIssue,
  CharacterBuildChoiceGain,
  CharacterBuildClassLevelGain,
} from "./character-build-advancement.ts";
import { projectClassDefinitionFacts } from "./character-definition-projection.ts";
import { projectCharacterCreationClassFeatureSources } from "./character-feature-projection.ts";
import type { CharacterBuildProgression } from "./character-progression-types.ts";
import { decodeProficiencyGrantSubjectOptionId } from "./choice-option-codecs.ts";
import {
  choiceOptionIdsFitHole,
  classFeatureGrantChoiceHoles,
  classSpellcastingChoiceHoles,
  grantExpertiseSkillSourceForSelection,
  proficiencyGrantChoiceHoles,
  selectedClassFeatureAcquisitionGrantChoiceHoles,
  type ReadableClassCreationFacts,
} from "./discovery.ts";
import {
  characterBuildProficiencies,
  classFeatureAcquisitionFixedProficiencySubjects,
  classFeatureAcquisitionOptionFeatures,
  finalizedBuildSpellcastingSource,
  finalizedClassChoiceFeaturesForSupportedChoices,
  finalizedClassFeatureAcquisitionAbilityCheckBonusFeatures,
  isMulticlassProficiencyChoiceKey,
  uniqueValues,
} from "./finalization.ts";
import { selectedChoiceOption, unitSource } from "./hole-factories.ts";
import {
  languageFromCreationChoiceOptionId,
  languageFromSurfaceLanguageId,
} from "./language-codecs.ts";
import { spellcastingSlotPoolForProgression } from "./multiclass-spell-slots.ts";
import {
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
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
  UnitCatalog,
} from "./types.ts";

const FIRST_CLASS_LEVEL = 1;

type UnitChoiceSelection = Extract<
  CharacterChoiceSelection,
  { readonly kind: "unitChoice" }
>;
type UnitChoiceGain = Extract<
  CharacterBuildChoiceGain,
  { readonly kind: "unitChoice" }
>;
type ClassFeatureLanguages = CharacterBuildProjection["classFeatureLanguages"];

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
  const proficiencies = characterBuildProficiencies(build, unitLibrary);
  if (Result.isFailure(proficiencies))
    return invalidChoices("Owned proficiencies could not be projected.");
  const { skills, expertise, tools } = proficiencies.success;
  const choices = unitChoiceGains(input.gainedChoices).map(submittedSelection);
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
      }).map((hole) => withoutOwnedFeats(hole, build, unitLibrary)),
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
    const choices = yield* gainedSelections(
      holes.filter((hole) => !isFeatHole(hole)),
      unitChoiceGains(levelGain.gainedChoices),
      classUnit.id,
    );
    const proficiencies = yield* gainedProficiencySubjects(
      choices,
      unitLibrary,
    );
    const abilityCheckBonuses = yield* Result.mapError(
      finalizedClassFeatureAcquisitionAbilityCheckBonusFeatures(
        choices,
        unitLibrary,
      ),
      () => choicesIssue("A gained ability check bonus isn't supported."),
    );
    return {
      ...withNewClassSpellcasting(input, choices),
      features: [
        ...build.features,
        ...finalizedClassChoiceFeaturesForSupportedChoices(choices),
        ...classFeatureAcquisitionOptionFeatures(choices, unitLibrary),
        ...abilityCheckBonuses,
      ],
      proficiencyChoices: [...build.proficiencyChoices, ...proficiencies],
      classFeatureLanguages: [
        ...build.classFeatureLanguages,
        ...gainedLanguages(input, choices),
      ],
    };
  });
}

/** The proficiencies that gained choices give: skills, tools, Expertise and a chosen option's own. */
export function gainedProficiencySubjects(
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
          onFailure: () =>
            choicesIssue("Gained proficiency choice could not be decoded."),
          onSuccess: (subject): CharacterBuildProficiencyChoiceSubject =>
            grantsExpertise && subject.kind === "skill"
              ? { kind: "skill_expertise", skill: subject.skill }
              : subject,
        }),
      ),
    ),
  );
}

function gainedSelections(
  holes: readonly ChoiceCreationHole[],
  gains: readonly UnitChoiceGain[],
  classUnitId: ClassRecord["id"],
): Result.Result<
  readonly UnitChoiceSelection[],
  CharacterBuildAdvancementIssue
> {
  const selections: UnitChoiceSelection[] = [];
  const unmet: string[] = [];
  for (const hole of holes) {
    const selection = gainedSelectionForHole(hole, gains);
    if (selection === undefined) unmet.push(choiceLabel(hole));
    else selections.push(selection);
  }
  if (unmet.length > 0)
    return invalidChoices(
      `The first level in ${classUnitId} needs exactly one legal gained choice for each of: ${unmet.join(", ")}.`,
    );
  return selections.length === gains.length
    ? Result.succeed(selections)
    : invalidChoices(
        `Every gained choice must come from the first level in ${classUnitId}.`,
      );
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

/** A language the character already knows, such as a Druid's Druidic chosen earlier by a Rogue, adds nothing. */
function gainedLanguages(
  input: Pick<
    Parameters<typeof applyNewClassChoices>[0],
    "build" | "unitLibrary" | "classUnit"
  >,
  choices: readonly UnitChoiceSelection[],
): ClassFeatureLanguages {
  const known = new Set(knownLanguages(input.build));
  const fixed = projectCharacterCreationClassFeatureSources(
    firstLevelFeatureUnitIds(projectClassDefinitionFacts(input.classUnit)),
    input.unitLibrary,
  ).flatMap(({ unitId, facts: { mechanics } }) =>
    (mechanics.family === "passive" ? mechanics.grants : []).flatMap(
      (grant) => {
        if (grant.kind !== "grant_language") return [];
        const language = languageFromSurfaceLanguageId(grant.languageId);
        return Result.isSuccess(language) && !known.has(language.success)
          ? [
              {
                kind: "classFeatureLanguageGrant" as const,
                sourceUnitId: unitId,
                language: language.success,
              },
            ]
          : [];
      },
    ),
  );
  const chosen = choices
    .filter(
      ({ source }) => source.choiceKey === CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
    )
    .flatMap(({ source, options }) =>
      options.flatMap(({ optionId }) => {
        const language = languageFromCreationChoiceOptionId(optionId);
        return Result.isSuccess(language)
          ? [
              {
                kind: "classFeatureLanguageChoice" as const,
                sourceUnitId: source.unitId,
                language: language.success,
              },
            ]
          : [];
      }),
    );
  return [...fixed, ...chosen];
}

function knownLanguages(build: CharacterBuildProjection) {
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
  const spellbook = choices.find(
    ({ source }) => source.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY,
  );
  if (spellbook === undefined) return hole;
  const optionIds = new Set(spellbook.options.map(({ optionId }) => optionId));
  return {
    ...hole,
    options: hole.options.filter(({ optionId }) => optionIds.has(optionId)),
  };
}

/** A feat that can be taken only once isn't offered again. */
function withoutOwnedFeats(
  hole: ChoiceCreationHole,
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): ChoiceCreationHole {
  if (!isFeatHole(hole)) return hole;
  const owned = new Set(
    build.features.flatMap((feature) =>
      feature.kind === "selectedClassChoice" ? [feature.unitId] : [],
    ),
  );
  return {
    ...hole,
    options: hole.options.filter(({ unitRef }) => {
      if (unitRef === undefined || !owned.has(unitRef.unitId)) return true;
      const feat = Option.getOrUndefined(unitLibrary.getUnit(unitRef.unitId));
      return feat?.kind === "feat" && feat.repeatable === true;
    }),
  };
}

function isFeatHole({ source }: ChoiceCreationHole): boolean {
  return (
    source.tag === "unitChoice" &&
    source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY
  );
}

function unitChoiceGains(
  gains: readonly CharacterBuildChoiceGain[] | undefined,
): readonly UnitChoiceGain[] {
  return gains?.filter((gain) => gain.kind === "unitChoice") ?? [];
}

function submittedSelection(gain: UnitChoiceGain): UnitChoiceSelection {
  return {
    kind: "unitChoice",
    source: unitSource(gain.featureUnitId, gain.choiceKey),
    options: gain.optionIds.map((optionId) => ({ optionId })),
  };
}

function choicesIssue(message: string): CharacterBuildAdvancementIssue {
  return { code: "invalidClassLevelChoices", message };
}

function invalidChoices(
  message: string,
): Result.Result<never, CharacterBuildAdvancementIssue> {
  return Result.fail(choicesIssue(message));
}
