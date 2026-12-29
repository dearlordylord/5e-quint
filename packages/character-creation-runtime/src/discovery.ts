// KERNEL-COVERAGE: runtime-owner CREATION.FEATURE.PROFICIENCY_CHOICE CREATION.FEAT_GRANT_OCCURRENCE.CHOICE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.class-feature-proficiency-choice character-creation.feat-grant-occurrences
import {
  eligibleChosenPreparedSpellIds,
  CHOSEN_PREPARED_SPELL_ACCESS_CHOICE_KEY,
} from "./chosen-prepared-spell-access.ts";
// KERNEL-COVERAGE: runtime-owner CREATION.CHOICE_DISCOVERY_CARDINALITY CREATION.SPELL_ACCESS.PACT_MAGIC_PROGRESSION CREATION.ELDRITCH_INVOCATION.CHOICE_LIFECYCLE CREATION.WIZARD_SPELLBOOK_LEARNING.CHOICE_FINALIZATION CREATION.MAGIC_INITIATE.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.wizard-spellbook-learning-choice unit-feature.hunters-prey character-creation.origin-feat-proficiency-choice character-creation.species-trait-proficiency-choice character-creation.species-origin-feat-choice character-creation.species-origin-feat-proficiency-choice character-creation.species-lineage-choice
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.species-ancestry-benefit-choice
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { Result, Match, Option } from "effect";
import {
  ALIGNMENT_CHOICES,
  STANDARD_LANGUAGES,
  alignmentLabel,
  alignmentOptionId,
  type Language,
  type SelectableStandardLanguage,
} from "@dnd/shared/game-facts";
import { SUPPORTED_ABILITY_SCORE_METHODS } from "@dnd/shared-algebras/ability-score-algebra";
import {
  MAGIC_INITIATE_SELECTED_CANTRIPS,
  MAGIC_INITIATE_SELECTED_LEVEL_ONE_SPELL,
  MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS,
  readMagicInitiateSpellAccessSourceFacts,
} from "@dnd/surface/surface/character-creation-readers";
import {
  allCantripsFromClassSpellList,
  classSpellListForClassName,
  type ClassSpellListName,
} from "@dnd/surface/surface/unit-catalog-core";
import {
  classFeatureAcquisitionOptionPassiveGrants,
  SKILLS,
} from "@dnd/surface/surface/types";
import type {
  AuthoredUnitFacts,
  AuthoredUnitFactsOf,
  BackgroundToolProficiency,
  ClassFeatureRecord,
  DragonbornSpeciesRecord,
  EffectAtom,
  FeatRecord,
  FeatureChoiceMechanics,
  SpeciesAncestryBenefitChoiceMechanics,
  SpeciesLineageChoiceMechanics,
  ProficiencyGrant,
  ProficiencyGrantSubject,
  Skill,
  StartingEquipmentChoice,
  Size,
  UnitRecord,
} from "@dnd/surface/surface/types";
import {
  proficiencyGrantSubjectOptions,
  toolProficiencyIdsFromDirectToolOptionIds,
  toolProficiencyIdsFromProficiencyChoiceOptionIds,
  toolProficiencyIdsFromSubjects,
} from "./choice-option-codecs.ts";
import {
  BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  BACKGROUND_TOOL_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_EQUIPMENT_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  EXACTLY_ONE_CHOICE,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
  HUNTERS_PREY_CHOICE_KEY,
  ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY,
  SPECIES_ORIGIN_FEAT_CHOICE_KEY,
  SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
  SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
  INITIAL_CHARACTER_DRAFT_PATHS,
  abilityScoreIncreaseChoiceOptions,
  WIZARD_CANTRIP_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  chosenWarlockCantripIds,
  eldritchInvocationChoiceFollowsCantrips,
  eldritchInvocationCreationChoiceOptions,
} from "./eldritch-invocations.ts";
import {
  characterCreationLanguageTableOptions,
  languageFromCreationChoiceOptionId,
  languageFromSurfaceLanguageId,
} from "./language-codecs.ts";
import {
  backgroundAbilityScoreIncreaseOptionId,
  backgroundAbilityScoreIncreaseOptions,
  choiceHole,
  holeIdForSource,
  draftSource,
  hasDraftSelection,
  isSupported,
  loadoutSource,
  selectedChoiceOption,
  skillOption,
  startingEquipmentLabel,
  unitOption,
  unitSource,
} from "./hole-factories.ts";
import { classLevelChoiceCountAtLevel } from "./class-level-scaling.ts";
import {
  INITIAL_PROGRESSION_DRAFT_PATH,
  creationChoiceOptionId,
  characterClassLevel,
  creationHoleId,
  boundedChoiceCardinality,
  choiceCardinalityBounds,
  choiceCardinalityMax,
  exactChoiceCardinality,
  unitChoiceKey,
  type CharacterChoiceSelection,
  type AddedSpellListOptions,
  type CharacterDraft,
  type CharacterSelectedChoiceOption,
  type ChoiceCardinality,
  type ChoiceCreationHole,
  type ChoiceCreationHoleSource,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type CreationHole,
  type CreationHoleSource,
  type ProgressionCreationHole,
  type ToolProficiencyId,
  type CreationUnitCatalog,
  type UnitChoiceKey,
} from "./types.ts";
import {
  CHARACTER_CREATION_SUPPORT_PROFILE,
  supportedBackgroundUnitIds,
  supportedEquipmentPurchaseChoiceCount,
  isSupportedProgression,
  supportedLoadoutChoices,
  supportedPurchasableEquipmentUnitIdsForClass,
  speciesUnitIdsWithSupportedTraitChoices,
  unsupportedHoleSelectionOptionId,
  type CharacterCreationSupportProfile,
} from "./support-gates.ts";
import {
  classLevelForUnit,
  classUnitId,
  computeTotalLevel,
  progressionClassUnitIds,
  startingClassUnitId,
  type CharacterProgression,
} from "./character-progression-types.ts";
import { EPIC_BOON_CHARACTER_LEVEL } from "./feat-selection-score-sequence.ts";
import { featureAcquisitionProgression } from "./feature-acquisition-progression.ts";
import {
  weaponMasteryChoiceProfileForClassLevel,
  weaponMasteryChoiceProfileForFeature,
} from "./weapon-mastery.ts";
import {
  availableSpellSlotLevels,
  classSpellcastingCreationAtLevel,
  isListPreparedSpellcastingCreation,
  isPactMagicSpellcastingCreation,
  isWizardSpellcastingCreation,
  spellsAlwaysPreparedFromFirstClassLevel,
  type ReadableClassSpellcasting,
} from "./class-spellcasting.ts";
import {
  addedListPreparedSpellMaximum,
  listPreparedSpellOptionsAtClassLevel,
  spellsOutsideOwnList,
} from "./prepared-spell-list-expansion.ts";
import {
  projectCharacterDefinition,
  type CharacterDefinitionProjection,
} from "./character-definition-projection.ts";
import {
  projectCharacterCreationFeature,
  type CharacterCreationClassFeatureFacts,
  type CharacterCreationFeatFacts,
  type CharacterCreationSpeciesTraitFacts,
} from "./character-feature-projection.ts";

type GrantExpertiseEffect = Extract<
  EffectAtom,
  { readonly kind: "grant_expertise" }
>;
type GrantExpertiseSkillSource = Extract<
  EffectAtom,
  { readonly kind: "grant_expertise" }
>["skills"];

const SRD_GAMING_SET_OPTIONS = [
  {
    optionId: creationChoiceOptionId("tool_dice_set"),
    label: "Dice Set",
  },
  {
    optionId: creationChoiceOptionId("tool_dragonchess_set"),
    label: "Dragonchess Set",
  },
  {
    optionId: creationChoiceOptionId("tool_playing_card_set"),
    label: "Playing Card Set",
  },
  {
    optionId: creationChoiceOptionId("tool_three_dragon_ante_set"),
    label: "Three-Dragon Ante Set",
  },
] as const satisfies ReadonlyArray<CreationChoiceOption>;

type CreationSelectionsInput = Pick<CharacterDraft, "selections">;

export const doNotIgnoreSelection: (
  selection: CharacterChoiceSelection,
) => boolean = () => false;

export function discoverCreationHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  const discoveryInput = {
    ...input,
    supportProfile: input.supportProfile ?? CHARACTER_CREATION_SUPPORT_PROFILE,
  };
  return [
    ...discoverInitialDraftHoles(discoveryInput),
    ...discoverClassGrantedHoles(discoveryInput),
    ...discoverBackgroundGrantedHoles(discoveryInput),
    ...discoverBackgroundOriginFeatGrantHoles(discoveryInput),
    ...discoverSpeciesGrantedHoles(discoveryInput),
    ...discoverEquipmentHoles(discoveryInput),
  ];
}
export function discoverInitialDraftHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  return INITIAL_CHARACTER_DRAFT_PATHS.flatMap((path) => {
    if (hasDraftSelection(input.draft.selections, path)) {
      return [];
    }
    const hole = draftHole(
      path,
      input.unitLibrary,
      input.draft,
      input.supportProfile,
    );
    return hole === undefined ? [] : [hole];
  });
}

export function discoverClassGrantedHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  const progression = input.draft.selections.progression;
  if (
    progression == null ||
    !isSupportedProgression(progression, input.supportProfile)
  ) {
    return [];
  }
  const startingUnitId = startingClassUnitId(progression);
  const classUnitId = startingUnitId;
  const classUnit = input.unitLibrary.getUnit(classUnitId);
  /* v8 ignore start -- @preserve -- Supported progression admission resolves its starting class from this same catalog and projects its class facts. */
  if (Option.isNone(classUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(classUnit.value);
  const classLevel = classLevelForUnit(progression, classUnitId);
  if (projection.tag !== "readable" || projection.value.kind !== "class") {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const classFeatureGrantHoles = discoverClassFeatureGrantHolesInLevelOrder(
    projection.value.facts.featureGrants,
    classLevel,
    input.draft,
    input.unitLibrary,
    !hasUnitChoiceSelection(
      input.draft,
      classUnitId,
      CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
    ),
    input.supportProfile,
  );
  const selectedSubclassFeatureGrantHoles =
    discoverSelectedSubclassFeatureGrantHoles(
      classUnitId,
      classLevel,
      projection.value.facts,
      input,
    );
  const pendingSpellbookGrantHoles = [
    ...classFeatureGrantHoles,
    ...selectedSubclassFeatureGrantHoles,
  ];

  return [
    ...unselectedUnitChoiceHole(
      input.draft,
      choiceHole({
        source: unitSource(classUnitId, CLASS_SKILL_PROFICIENCY_CHOICE_KEY),
        cardinality: exactChoiceCardinality(
          projection.value.facts.skillProficiencyChoice.choose,
        ),
        options:
          projection.value.facts.skillProficiencyChoice.options.map(
            skillOption,
          ),
      }),
      input.supportProfile,
    ),
    ...classToolProficiencyChoiceHoles(
      input.draft,
      classUnitId,
      projection.value.facts,
      input.supportProfile,
    ),
    ...classFeatureGrantHoles,
    ...discoverSubclassHoles(
      classUnitId,
      classLevel,
      projection.value.facts,
      input,
    ),
    ...selectedSubclassFeatureGrantHoles,
    ...discoverSelectedFeatAbilityScoreIncreaseHoles(input),
    ...selectedClassFeatureAcquisitionGrantChoiceHoles({
      choices: input.draft.selections.choices,
      classUnitId,
      classFacts: projection.value.facts,
      classLevel,
      unitLibrary: input.unitLibrary,
    }).flatMap((hole) =>
      unselectedClassFeatureChoiceHole(
        input.draft,
        hole,
        input.unitLibrary,
        input.supportProfile,
      ),
    ),
    ...unselectedUnitChoiceHole(
      input.draft,
      startingEquipmentChoiceHole(
        unitSource(classUnitId, CLASS_EQUIPMENT_CHOICE_KEY),
        projection.value.facts.startingEquipment,
      ),
      input.supportProfile,
    ),
    ...discoverClassSpellcastingHoles(
      classUnitId,
      classLevel,
      projection.value.facts,
      input.draft,
      input.supportProfile,
      input.unitLibrary,
      pendingSpellbookGrantHoles,
    ),
    ...progressionClassUnitIds(progression).flatMap((progressionClassUnitId) =>
      progressionClassUnitId === startingUnitId
        ? []
        : discoverAdditionalClassGrantedHoles(
            progressionClassUnitId,
            classLevelForUnit(progression, progressionClassUnitId),
            input.draft,
            input.unitLibrary,
            input.supportProfile,
          ),
    ),
  ];
}

export type ReadableClassCreationFacts = Extract<
  CharacterDefinitionProjection,
  { readonly kind: "class" }
>["facts"];
type ReadableSpeciesCreationFacts = Extract<
  CharacterDefinitionProjection,
  { readonly kind: "species" }
>["facts"];
function discoverClassSpellcastingHoles(
  classUnitId: UnitRecord["id"],
  classLevel: number,
  facts: ReadableClassCreationFacts,
  draft: CreationSelectionsInput,
  supportProfile: CharacterCreationSupportProfile,
  unitLibrary: CreationUnitCatalog,
  classFeatureGrantHoles: readonly CreationHole[],
): readonly CreationHole[] {
  return classSpellcastingChoiceHoles(
    classUnitId,
    facts,
    classLevel,
    unitLibrary,
  ).flatMap((hole) =>
    unselectedUnitChoiceHole(
      draft,
      wizardPreparedSpellHoleForSelectedSpellbook(
        draft,
        hole,
        classFeatureGrantHoles,
      ),
      supportProfile,
    ),
  );
}

function wizardPreparedSpellHoleForSelectedSpellbook(
  draft: CreationSelectionsInput,
  hole: ChoiceCreationHole,
  classFeatureGrantHoles: readonly CreationHole[],
): ChoiceCreationHole {
  if (
    hole.source.tag !== "unitChoice" ||
    hole.source.choiceKey !== WIZARD_PREPARED_SPELL_CHOICE_KEY
  ) {
    return hole;
  }
  const classUnitId = hole.source.unitId;

  const hasClassSpellbookSelection = draft.selections.choices.some(
    (selection) =>
      selection.kind === "unitChoice" &&
      selection.source.unitId === classUnitId &&
      selection.source.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY,
  );
  if (!hasClassSpellbookSelection) {
    return hole;
  }
  const hasClassPreparedSelection = draft.selections.choices.some(
    (selection) =>
      selection.kind === "unitChoice" &&
      selection.source.unitId === classUnitId &&
      selection.source.choiceKey === WIZARD_PREPARED_SPELL_CHOICE_KEY,
  );
  if (!hasClassPreparedSelection) {
    return hole;
  }
  if (
    classFeatureGrantHoles.some(
      (pendingHole) =>
        pendingHole.kind === "choice" &&
        pendingHole.source.tag === "unitChoice" &&
        pendingHole.source.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY,
    )
  ) {
    return hole;
  }

  const selectedSpellbookOptionIds = new Set(
    draft.selections.choices.flatMap((selection) =>
      selection.kind === "unitChoice" &&
      selection.source.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY
        ? choiceSelectionOptionIds(selection)
        : [],
    ),
  );
  return preparedSpellHoleFromSpellbook(hole, selectedSpellbookOptionIds);
}

/** The prepared-spell hole with only spellbook spells, unless the spellbook holds too few. */
export function preparedSpellHoleFromSpellbook(
  hole: ChoiceCreationHole,
  spellbookOptionIds: ReadonlySet<CreationChoiceOptionId>,
): ChoiceCreationHole {
  const options = hole.options.filter((option) =>
    spellbookOptionIds.has(option.optionId),
  );
  return options.length >= choiceCardinalityMax(hole.cardinality)
    ? { ...hole, options }
    : hole;
}

function addedSpellListOptions({
  spellIds,
  ...facts
}: Parameters<typeof addedListPreparedSpellMaximum>[0] & {
  readonly spellIds: readonly string[];
}): AddedSpellListOptions | undefined {
  const max = addedListPreparedSpellMaximum(facts);
  return max === undefined
    ? undefined
    : {
        max,
        optionIds: spellsOutsideOwnList({ ...facts, spellIds }).map(
          creationChoiceOptionId,
        ),
      };
}

export function classSpellcastingChoiceHoles(
  classUnitId: UnitRecord["id"],
  facts: ReadableClassCreationFacts,
  classLevel: number,
  unitLibrary: CreationUnitCatalog,
): readonly ChoiceCreationHole[] {
  const spellcasting = classSpellcastingCreation(facts, classLevel);
  if (spellcasting == null) {
    return [];
  }

  if (isListPreparedSpellcastingCreation(spellcasting)) {
    const alwaysPrepared = spellsAlwaysPreparedFromFirstClassLevel(
      facts,
      unitLibrary,
    );
    const preparedSpells = listPreparedSpellOptionsAtClassLevel({
      facts,
      spellcasting,
      classLevel,
      unitLibrary,
    }).filter((spell) => !alwaysPrepared.has(authoredUnitId(spell.spellId)));
    return compactChoiceHoles([
      ...(spellcasting.cantripAccess == null
        ? []
        : [
            choiceHole({
              source: unitSource(classUnitId, CLASS_CANTRIP_CHOICE_KEY),
              cardinality: exactChoiceCardinality(
                spellcasting.cantripAccess.choose,
              ),
              options: spellcasting.cantripAccess.spellIds.map((spellId) => ({
                optionId: creationChoiceOptionId(spellId),
                label: spellId,
                unitRef: { unitId: authoredUnitId(spellId) },
              })),
            }),
          ]),
      choiceHole({
        source: unitSource(classUnitId, CLASS_PREPARED_SPELL_CHOICE_KEY),
        cardinality: exactChoiceCardinality(spellcasting.preparedAccess.choose),
        options: preparedSpells.map((spell) => ({
          optionId: creationChoiceOptionId(spell.spellId),
          label: spell.spellId,
          unitRef: { unitId: authoredUnitId(spell.spellId) },
        })),
        addedSpellListOptions: addedSpellListOptions({
          facts,
          classLevel,
          unitLibrary,
          spellIds: preparedSpells.map((spell) => spell.spellId),
        }),
      }),
    ]);
  }

  if (isPactMagicSpellcastingCreation(spellcasting)) {
    const preparedSpells =
      pactMagicSpellOptionsAvailableToSpellcasting(spellcasting);
    return compactChoiceHoles([
      choiceHole({
        source: unitSource(classUnitId, CLASS_CANTRIP_CHOICE_KEY),
        cardinality: exactChoiceCardinality(spellcasting.cantripAccess.choose),
        options: spellcasting.cantripAccess.spellIds.map((spellId) => ({
          optionId: creationChoiceOptionId(spellId),
          label: spellId,
          unitRef: { unitId: authoredUnitId(spellId) },
        })),
      }),
      choiceHole({
        source: unitSource(classUnitId, CLASS_PREPARED_SPELL_CHOICE_KEY),
        cardinality: exactChoiceCardinality(spellcasting.preparedAccess.choose),
        options: preparedSpells.map((spell) => ({
          optionId: creationChoiceOptionId(spell.spellId),
          label: spell.spellId,
          unitRef: { unitId: authoredUnitId(spell.spellId) },
        })),
      }),
    ]);
  }

  if (!isWizardSpellcastingCreation(spellcasting)) {
    return [];
  }

  const wizardSpellbookSpells =
    wizardSpellbookOptionsAvailableToSpellcasting(spellcasting);
  const wizardSpellbookSpellIds = new Set(
    wizardSpellbookSpells.map((spell) => spell.spellId),
  );
  return compactChoiceHoles([
    choiceHole({
      source: unitSource(classUnitId, WIZARD_CANTRIP_CHOICE_KEY),
      cardinality: exactChoiceCardinality(spellcasting.cantripAccess.choose),
      options: spellcasting.cantripAccess.spellIds.map((spellId) => ({
        optionId: creationChoiceOptionId(spellId),
        label: spellId,
        unitRef: { unitId: authoredUnitId(spellId) },
      })),
    }),
    choiceHole({
      source: unitSource(classUnitId, WIZARD_SPELLBOOK_CHOICE_KEY),
      cardinality: exactChoiceCardinality(spellcasting.spellbookAccess.choose),
      options: wizardSpellbookSpells.map((spell) => ({
        optionId: creationChoiceOptionId(spell.spellId),
        label: spell.spellId,
        unitRef: { unitId: authoredUnitId(spell.spellId) },
      })),
    }),
    choiceHole({
      source: unitSource(classUnitId, WIZARD_PREPARED_SPELL_CHOICE_KEY),
      cardinality: exactChoiceCardinality(spellcasting.preparedAccess.choose),
      options: spellcasting.preparedAccess.spellIds
        .filter((spellId) => wizardSpellbookSpellIds.has(spellId))
        .map((spellId) => ({
          optionId: creationChoiceOptionId(spellId),
          label: spellId,
          unitRef: { unitId: authoredUnitId(spellId) },
        })),
    }),
  ]);
}

function pactMagicSpellOptionsAvailableToSpellcasting(
  spellcasting: Extract<
    ReadableClassSpellcasting,
    { readonly kind: "pact_magic_spellcasting_creation" }
  >,
): readonly { readonly spellId: string; readonly spellLevel: number }[] {
  /* v8 ignore start -- @preserve -- Supported Pact Magic creation rows always expose at least one Pact Slot. */
  if (spellcasting.pactSlotProjection.count <= 0) {
    return [];
  }
  /* v8 ignore stop -- @preserve */
  return spellcasting.preparedAccess.spells.filter(
    (spell) => spell.spellLevel <= spellcasting.pactSlotProjection.spellLevel,
  );
}

function wizardSpellbookOptionsAvailableToSpellcasting(
  spellcasting: Extract<
    ReadableClassSpellcasting,
    { readonly kind: "wizard_spellcasting_creation" }
  >,
): readonly { readonly spellId: string; readonly spellLevel: number }[] {
  const slotLevels = availableSpellSlotLevels(
    spellcasting.spellSlotProjection.slots,
  );
  return spellcasting.spellbookAccess.spells.filter((spell) =>
    slotLevels.has(spell.spellLevel),
  );
}

function compactChoiceHoles(
  holes: readonly (CreationHole | undefined)[],
): readonly ChoiceCreationHole[] {
  /* v8 ignore start -- @preserve -- Callers pass only optional results from choice-hole factories to this narrowing helper. */
  return holes.flatMap((hole) => (hole?.kind === "choice" ? [hole] : []));
  /* v8 ignore stop -- @preserve */
}

function classSpellcastingCreation(
  facts: ReadableClassCreationFacts,
  classLevel: number,
): ReadableClassSpellcasting | undefined {
  return classSpellcastingCreationAtLevel(
    "spellcasting" in facts ? facts.spellcasting : undefined,
    classLevel,
  );
}

function discoverSubclassHoles(
  classUnitId: UnitRecord["id"],
  classLevel: number,
  facts: ReadableClassCreationFacts,
  input: {
    readonly draft: CreationSelectionsInput;
    readonly unitLibrary: CreationUnitCatalog;
    readonly supportProfile: CharacterCreationSupportProfile;
  },
): readonly CreationHole[] {
  return subclassChoiceHolesAtLevel({
    classUnitId,
    classLevel,
    facts,
    unitLibrary: input.unitLibrary,
  }).flatMap((hole) =>
    unselectedUnitChoiceHole(input.draft, hole, input.supportProfile),
  );
}

export function subclassChoiceHolesAtLevel(input: {
  readonly classUnitId: UnitRecord["id"];
  readonly classLevel: number;
  readonly facts: ReadableClassCreationFacts;
  readonly unitLibrary: CreationUnitCatalog;
}): readonly ChoiceCreationHole[] {
  return input.facts.subclassChoices
    .filter((choice) => choice.level <= input.classLevel)
    .flatMap((choice) => {
      const hole = choiceHole({
        source: unitSource(input.classUnitId, CLASS_SUBCLASS_CHOICE_KEY),
        cardinality: EXACTLY_ONE_CHOICE,
        options: choice.options.flatMap((id) => {
          const unit = input.unitLibrary.getUnit(id);
          return Option.isSome(unit) ? [unitOption(unit.value)] : [];
        }),
      });
      return hole === undefined || hole.kind !== "choice" ? [] : [hole];
    });
}

function discoverSelectedSubclassFeatureGrantHoles(
  classUnitId: UnitRecord["id"],
  classLevel: number,
  facts: ReadableClassCreationFacts,
  input: {
    readonly draft: CreationSelectionsInput;
    readonly unitLibrary: CreationUnitCatalog;
    readonly supportProfile: CharacterCreationSupportProfile;
  },
): readonly CreationHole[] {
  const selectedSubclassIds = input.draft.selections.choices.flatMap(
    (choice) =>
      choice.kind === "unitChoice" &&
      choice.source.unitId === classUnitId &&
      choice.source.choiceKey === CLASS_SUBCLASS_CHOICE_KEY
        ? choice.options.flatMap(
            (option) =>
              /* v8 ignore start -- @preserve -- Supported subclass selections retain Unit references on every option. */
              option.unitRef == null ? [] : [option.unitRef.unitId],
            /* v8 ignore stop -- @preserve */
          )
        : [],
  );

  return selectedSubclassIds.flatMap((subclassId) => {
    const subclass = input.unitLibrary.getUnit(subclassId);
    /* v8 ignore start -- @preserve -- Supported subclass selections retain an installed subclass owned by the selected class. */
    if (Option.isNone(subclass)) {
      return [];
    }
    const subclassProjection = projectCharacterDefinition(subclass.value);
    if (
      subclassProjection.tag !== "readable" ||
      subclassProjection.value.kind !== "subclass" ||
      subclassProjection.value.facts.className !== facts.className
    ) {
      return [];
    }
    /* v8 ignore stop -- @preserve */

    return subclassProjection.value.facts.featureGrants.flatMap((grant) =>
      grant.level <= classLevel
        ? discoverClassFeatureGrantHoles(
            grant.unitId,
            input.draft,
            input.unitLibrary,
            {
              levels: { classLevel },
              supportProfile: input.supportProfile,
              grantLevel: grant.level,
            },
          )
        : [],
    );
  });
}

function discoverAdditionalClassGrantedHoles(
  classUnitId: UnitRecord["id"],
  classLevel: number,
  draft: CreationSelectionsInput,
  unitLibrary: CreationUnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): readonly CreationHole[] {
  const classUnit = unitLibrary.getUnit(classUnitId);
  /* v8 ignore start -- @preserve -- This helper receives class ids from an admitted progression in the same catalog. */
  if (Option.isNone(classUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(classUnit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "class") {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const classFeatureGrantHoles = discoverClassFeatureGrantHolesInLevelOrder(
    projection.value.facts.featureGrants,
    classLevel,
    draft,
    unitLibrary,
    false,
    supportProfile,
  );
  const subclassInput = { draft, unitLibrary, supportProfile };
  const selectedSubclassFeatureGrantHoles =
    discoverSelectedSubclassFeatureGrantHoles(
      classUnitId,
      classLevel,
      projection.value.facts,
      subclassInput,
    );
  return [
    ...classFeatureGrantHoles,
    ...discoverSubclassHoles(
      classUnitId,
      classLevel,
      projection.value.facts,
      subclassInput,
    ),
    ...selectedSubclassFeatureGrantHoles,
    ...proficiencyGrantChoiceHoles(
      classUnitId,
      projection.value.facts.multiclassProficiencies,
    ).flatMap((hole) => unselectedUnitChoiceHole(draft, hole, supportProfile)),
    ...selectedClassFeatureAcquisitionGrantChoiceHoles({
      choices: draft.selections.choices,
      classUnitId,
      classFacts: projection.value.facts,
      classLevel,
      unitLibrary,
    }).flatMap((hole) =>
      unselectedClassFeatureChoiceHole(
        draft,
        hole,
        unitLibrary,
        supportProfile,
      ),
    ),
    ...discoverClassSpellcastingHoles(
      classUnitId,
      classLevel,
      projection.value.facts,
      draft,
      supportProfile,
      unitLibrary,
      [...classFeatureGrantHoles, ...selectedSubclassFeatureGrantHoles],
    ),
  ];
}

function discoverClassFeatureGrantHolesInLevelOrder(
  featureGrants: ReadableClassCreationFacts["featureGrants"],
  classLevel: number,
  draft: CreationSelectionsInput,
  unitLibrary: CreationUnitCatalog,
  deferOwnedSkillExpertiseChoices: boolean,
  supportProfile: CharacterCreationSupportProfile,
): readonly CreationHole[] {
  const holes: CreationHole[] = [];
  let deferLaterOwnedSkillExpertiseChoices = deferOwnedSkillExpertiseChoices;

  for (const grant of featureGrants) {
    if (grant.level > classLevel) {
      continue;
    }

    holes.push(
      ...discoverClassFeatureGrantHoles(grant.unitId, draft, unitLibrary, {
        levels: classFeatureOccurrenceLevels(
          featureGrants,
          grant,
          classLevel,
          unitLibrary,
        ),
        grantLevel: grant.level,
        deferOwnedSkillExpertiseChoices: deferLaterOwnedSkillExpertiseChoices,
        supportProfile,
      }),
    );

    if (
      classFeatureHasOwnedSkillExpertiseChoice(grant.unitId, unitLibrary) &&
      !hasUnitChoiceSelection(
        draft,
        grant.unitId,
        CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
      )
    ) {
      deferLaterOwnedSkillExpertiseChoices = true;
    }
  }

  return holes;
}

type ClassFeatureOccurrenceLevels = {
  readonly classLevel: number;
  readonly classLevelBeforeRepeatingExpertiseGrant?: number;
};

/** A class may grant one Expertise feature at several levels (Bard 2 and 9). */
export function classFeatureOccurrenceLevels(
  featureGrants: ReadableClassCreationFacts["featureGrants"],
  grant: ReadableClassCreationFacts["featureGrants"][number],
  classLevel: number,
  unitLibrary: CreationUnitCatalog,
): ClassFeatureOccurrenceLevels {
  if (!classFeatureHasOwnedSkillExpertiseChoice(grant.unitId, unitLibrary))
    return { classLevel };
  const levels = featureGrants
    .filter((other) => other.unitId === grant.unitId)
    .map((other) => other.level);
  const later = levels.filter(
    (level) => level > grant.level && level <= classLevel,
  );
  return {
    classLevel: later.length === 0 ? classLevel : Math.min(...later) - 1,
    ...(levels.some((level) => level < grant.level)
      ? { classLevelBeforeRepeatingExpertiseGrant: grant.level - 1 }
      : {}),
  };
}

export function isClassFeatureProficiencySelectionForGrant(
  selection: CharacterChoiceSelection,
  featureUnitId: UnitRecord["id"],
  grantLevel: number | undefined,
  unitLibrary: CreationUnitCatalog,
): boolean {
  if (
    selection.kind !== "unitChoice" ||
    selection.source.unitId !== featureUnitId ||
    selection.source.choiceKey !== CLASS_FEATURE_PROFICIENCY_CHOICE_KEY
  )
    return false;
  const acquiredAtLevel = projectClassFeatureFacts(
    unitLibrary,
    featureUnitId,
  )?.acquiredAtLevel;
  return (
    (selection.source.grantLevel ?? acquiredAtLevel) ===
    (grantLevel ?? acquiredAtLevel)
  );
}

function classFeatureHasOwnedSkillExpertiseChoice(
  featureUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
): boolean {
  const feature = projectClassFeatureFacts(unitLibrary, featureUnitId);
  if (feature === undefined || feature.mechanics.family !== "passive") {
    return false;
  }

  return feature.mechanics.grants.some(
    (grant) =>
      grant.kind === "grant_expertise" &&
      grant.skills.kind === "owned_skill_proficiencies_without_expertise",
  );
}

function hasUnitChoiceSelection(
  draft: CreationSelectionsInput,
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): boolean {
  return draft.selections.choices.some(
    (selection) =>
      selection.kind === "unitChoice" &&
      selection.source.unitId === unitId &&
      selection.source.choiceKey === choiceKey,
  );
}

type GrantSpellAccessChoice = Extract<
  EffectAtom,
  { readonly kind: "grant_spell_access_choice" }
>;
type ClassFeatureAcquisitionCantripGrantSpellList = ClassSpellListName;

function classFeatureAcquisitionCantripGrantSpellList(
  unitLibrary: CreationUnitCatalog,
  spellList: GrantSpellAccessChoice["spellList"],
): ClassFeatureAcquisitionCantripGrantSpellList | undefined {
  /* v8 ignore start -- @preserve -- Supported acquisition cantrip grants name an installed class spell list. */
  return isClassFeatureAcquisitionCantripGrantSpellList(unitLibrary, spellList)
    ? spellList
    : undefined;
  /* v8 ignore stop -- @preserve */
}

function isClassFeatureAcquisitionCantripGrantSpellList(
  unitLibrary: CreationUnitCatalog,
  spellList: GrantSpellAccessChoice["spellList"],
): spellList is ClassFeatureAcquisitionCantripGrantSpellList {
  return (
    classSpellListForClassName({ className: spellList, unitLibrary }) !==
    undefined
  );
}

type SelectedClassFeatureAcquisitionGrantChoiceHolesInput = {
  readonly choices: readonly CharacterChoiceSelection[];
  readonly classUnitId: UnitRecord["id"];
  readonly classFacts: ReadableClassCreationFacts;
  readonly classLevel: number;
  readonly unitLibrary: CreationUnitCatalog;
};

export function selectedClassFeatureAcquisitionGrantChoiceHoles(
  input: SelectedClassFeatureAcquisitionGrantChoiceHolesInput,
): readonly ChoiceCreationHole[] {
  const primaryCantrips = selectedPrimaryCantripOptionIds(input);
  return input.choices.flatMap((selection) =>
    selectedClassFeatureGrantChoiceHoles(selection, input, primaryCantrips),
  );
}

function selectedPrimaryCantripOptionIds(
  input: SelectedClassFeatureAcquisitionGrantChoiceHolesInput,
): ReadonlySet<CreationChoiceOptionId> {
  return new Set(
    input.choices.flatMap((choice) =>
      choice.kind === "unitChoice" &&
      choice.source.unitId === input.classUnitId &&
      choice.source.choiceKey === CLASS_CANTRIP_CHOICE_KEY
        ? choiceSelectionOptionIds(choice)
        : [],
    ),
  );
}

function selectedClassFeatureGrantChoiceHoles(
  selection: CharacterChoiceSelection,
  input: SelectedClassFeatureAcquisitionGrantChoiceHolesInput,
  primaryCantrips: ReadonlySet<CreationChoiceOptionId>,
): readonly ChoiceCreationHole[] {
  if (selection.kind !== "unitChoice") return [];
  const mechanics = selectedClassFeatureAcquisitionMechanics(selection, input);
  if (mechanics === undefined) return [];
  const featureChoiceKey = unitChoiceKey(mechanics.choiceKey);
  if (
    Result.isFailure(featureChoiceKey) ||
    featureChoiceKey.success !== selection.source.choiceKey
  )
    return [];
  const optionIds = new Set(choiceSelectionOptionIds(selection));
  return mechanics.options
    .filter((option) => optionIds.has(creationChoiceOptionId(option.id)))
    .flatMap((option) =>
      classFeatureAcquisitionOptionPassiveGrants(option).flatMap((grant) =>
        selectedClassFeatureGrantHole(grant, selection, input, primaryCantrips),
      ),
    );
}

function selectedClassFeatureAcquisitionMechanics(
  selection: Extract<CharacterChoiceSelection, { readonly kind: "unitChoice" }>,
  input: SelectedClassFeatureAcquisitionGrantChoiceHolesInput,
):
  | Extract<
      CharacterCreationClassFeatureFacts["mechanics"],
      { readonly family: "class_feature_acquisition_choice" }
    >
  | undefined {
  const feature = input.unitLibrary.getUnit(selection.source.unitId);
  if (Option.isNone(feature)) return undefined;
  const projection = projectCharacterCreationFeature(feature.value);
  if (
    projection.tag !== "readable" ||
    projection.value.kind !== "class_feature"
  )
    return undefined;
  const { facts } = projection.value;
  return facts.className === input.classFacts.className &&
    facts.mechanics.family === "class_feature_acquisition_choice"
    ? facts.mechanics
    : undefined;
}

function selectedClassFeatureGrantHole(
  grant: EffectAtom,
  selection: Extract<CharacterChoiceSelection, { readonly kind: "unitChoice" }>,
  input: SelectedClassFeatureAcquisitionGrantChoiceHolesInput,
  primaryCantrips: ReadonlySet<CreationChoiceOptionId>,
): readonly ChoiceCreationHole[] {
  if (grant.kind === "grant_feat") {
    const hole = featGrantFeatureHoleSource(
      selection.source.unitId,
      grant,
      input.unitLibrary,
      { excludedMagicInitiateSpellLists: [] },
    );
    return hole === undefined ? [] : [hole];
  }
  if (
    grant.kind !== "grant_spell_access_choice" ||
    grant.mode !== "known" ||
    grant.spellLevel !== 0
  )
    return [];
  return selectedClassFeatureCantripGrantHole(
    grant,
    selection.source.unitId,
    input,
    primaryCantrips,
  );
}

function selectedClassFeatureCantripGrantHole(
  grant: GrantSpellAccessChoice,
  featureUnitId: UnitRecord["id"],
  input: SelectedClassFeatureAcquisitionGrantChoiceHolesInput,
  primaryCantrips: ReadonlySet<CreationChoiceOptionId>,
): readonly ChoiceCreationHole[] {
  const spellcasting = classSpellcastingCreation(
    input.classFacts,
    input.classLevel,
  );
  if (
    spellcasting === undefined ||
    !isListPreparedSpellcastingCreation(spellcasting)
  )
    return [];
  const cardinality = exactChoiceCardinality(grant.count);
  const grantedSpellList = classFeatureAcquisitionCantripGrantSpellList(
    input.unitLibrary,
    grant.spellList,
  );
  if (cardinality === undefined || grantedSpellList === undefined) return [];
  const options = input.unitLibrary
    .listUnits()
    .filter(
      (unit) =>
        unit.kind === "spell" &&
        unit.mechanics.level === 0 &&
        allCantripsFromClassSpellList({
          className: grantedSpellList,
          spellIds: [unit.id],
          unitLibrary: input.unitLibrary,
        }) &&
        !primaryCantrips.has(creationChoiceOptionId(unit.id)),
    )
    .sort((left, right) =>
      left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
    )
    .map((unit) => ({
      optionId: creationChoiceOptionId(unit.id),
      label: unit.id,
      unitRef: { unitId: unit.id },
    }));
  if (choiceCardinalityMax(cardinality) > options.length) return [];
  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(featureUnitId, CLASS_CANTRIP_CHOICE_KEY),
      cardinality,
      options,
    }),
  );
  return hole === undefined ? [] : [hole];
}

/** The ability scores to raise with a feat that this feature gives, if the feat raises any. */
export function featAbilityScoreIncreaseHole(
  feat: AuthoredUnitFacts,
  featureUnitId: UnitRecord["id"],
  grantLevel?: Extract<
    ChoiceCreationHole["source"],
    { readonly tag: "unitChoice" }
  >["grantLevel"],
): ChoiceCreationHole | undefined {
  const options = selectedFeatAbilityScoreIncreaseOptions(feat);
  return options.length === 0
    ? undefined
    : requireChoiceCreationHole(
        choiceHole({
          source: unitSource(
            featureUnitId,
            CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
            grantLevel,
          ),
          cardinality: EXACTLY_ONE_CHOICE,
          options,
        }),
      );
}

function discoverSelectedFeatAbilityScoreIncreaseHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  return input.draft.selections.choices.flatMap((selection) => {
    if (
      selection.kind !== "unitChoice" ||
      selection.source.choiceKey !== CLASS_FEATURE_FEAT_CHOICE_KEY
    ) {
      return [];
    }

    return selection.options.flatMap((option) => {
      const featUnitId = option.unitRef?.unitId;
      if (featUnitId == null) return [];
      const unit = input.unitLibrary.getUnit(featUnitId);
      /* v8 ignore start -- @preserve -- Supported feat selections retain an installed feat Unit reference from this catalog. */
      if (Option.isNone(unit)) return [];
      /* v8 ignore stop -- @preserve */
      const hole = featAbilityScoreIncreaseHole(
        unit.value,
        selection.source.unitId,
        selection.source.grantLevel,
      );
      return hole === undefined
        ? []
        : unselectedUnitChoiceHole(input.draft, hole, input.supportProfile);
    });
  });
}

export function discoverBackgroundGrantedHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  const backgroundUnitId = input.draft.selections.background;
  if (
    backgroundUnitId == null ||
    !isSupported(
      backgroundUnitId,
      supportedBackgroundUnitIds(input.supportProfile),
    )
  ) {
    return [];
  }

  const backgroundUnit = input.unitLibrary.getUnit(backgroundUnitId);
  /* v8 ignore start -- @preserve -- Supported background admission resolves this selected id and parses its facts in the same catalog. */
  if (Option.isNone(backgroundUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(backgroundUnit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "background") {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  return [
    ...unselectedBackgroundAbilityScoreIncreaseHole(
      input.draft,
      choiceHole({
        source: unitSource(
          backgroundUnitId,
          BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        ),
        cardinality: EXACTLY_ONE_CHOICE,
        options: backgroundAbilityScoreIncreaseOptions(
          projection.value.facts.abilityScoreIncrease.abilities,
        ),
      }),
    ),
    ...backgroundToolChoiceHole(
      input.draft,
      unitSource(backgroundUnitId, BACKGROUND_TOOL_CHOICE_KEY),
      projection.value.facts.toolProficiency,
      input.supportProfile,
    ),
    ...unselectedUnitChoiceHole(
      input.draft,
      startingEquipmentChoiceHole(
        unitSource(backgroundUnitId, BACKGROUND_EQUIPMENT_CHOICE_KEY),
        projection.value.facts.startingEquipment,
      ),
      input.supportProfile,
    ),
  ];
}

function discoverBackgroundOriginFeatGrantHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  const backgroundUnitId = input.draft.selections.background;
  if (
    backgroundUnitId == null ||
    !isSupported(
      backgroundUnitId,
      supportedBackgroundUnitIds(input.supportProfile),
    )
  ) {
    return [];
  }

  const backgroundUnit = input.unitLibrary.getUnit(backgroundUnitId);
  /* v8 ignore start -- @preserve -- Supported origin-feat discovery resolves this admitted background and parses its facts in the same catalog. */
  if (Option.isNone(backgroundUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(backgroundUnit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "background") {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const backgroundFacts = projection.value.facts;
  return originFeatGrantChoiceHoles(
    backgroundFacts.originFeatId,
    input.unitLibrary,
    {
      ownedSkillProficiencies: draftOwnedSkillProficiencies(
        input.draft,
        input.unitLibrary,
        (selection) =>
          selection.kind === "unitChoice" &&
          selection.source.unitId === backgroundFacts.originFeatId &&
          selection.source.choiceKey === ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      ),
      ownedToolProficiencies: draftOwnedToolProficiencies(
        input.draft,
        input.unitLibrary,
        (selection) =>
          selection.kind === "unitChoice" &&
          selection.source.unitId === backgroundFacts.originFeatId &&
          selection.source.choiceKey === ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      ),
    },
  ).flatMap((hole) =>
    unselectedUnitChoiceHole(input.draft, hole, input.supportProfile),
  );
}

function discoverSpeciesGrantedHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  return [
    ...speciesTraitGrantChoiceHoles(input).flatMap((hole) =>
      unselectedUnitChoiceHole(input.draft, hole, input.supportProfile),
    ),
    ...speciesSelectedOriginFeatGrantChoiceHoles(input).flatMap((hole) =>
      unselectedUnitChoiceHole(input.draft, hole, input.supportProfile),
    ),
  ];
}

function speciesTraitGrantChoiceHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
}): readonly ChoiceCreationHole[] {
  const backgroundMagicInitiateSpellLists = magicInitiateSpellListsForUnitIds(
    backgroundOriginFeatUnitIds(input.draft, input.unitLibrary),
    input.unitLibrary,
  );
  return selectedSpeciesTraitUnits(input).flatMap((trait) => {
    if (trait.facts.mechanics.family === "species_lineage_choice") {
      return speciesLineageChoiceHoles(trait.unitId, trait.facts.mechanics);
    }
    if (trait.facts.mechanics.family === "species_ancestry_benefit_choice") {
      return speciesAncestryBenefitChoiceHoles(
        trait.unitId,
        trait.facts.mechanics,
      );
    }

    if (trait.facts.mechanics.family !== "passive") {
      return [];
    }

    return trait.facts.mechanics.grants.flatMap((grant) =>
      passiveGrantChoiceHoles(trait.unitId, grant, input.unitLibrary, {
        ownedSkillProficiencies: draftOwnedSkillProficiencies(
          input.draft,
          input.unitLibrary,
          (selection) =>
            selection.kind === "unitChoice" &&
            selection.source.unitId === trait.unitId &&
            selection.source.choiceKey === SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
        ),
        ownedToolProficiencies: draftOwnedToolProficiencies(
          input.draft,
          input.unitLibrary,
        ),
        proficiencyChoiceKey: SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
        featChoiceKey: SPECIES_ORIGIN_FEAT_CHOICE_KEY,
        excludedMagicInitiateSpellLists: backgroundMagicInitiateSpellLists,
      }),
    );
  });
}

export function speciesLineageChoiceHoles(
  traitUnitId: UnitRecord["id"],
  mechanics: SpeciesLineageChoiceMechanics,
): readonly ChoiceCreationHole[] {
  return [
    choiceHole({
      source: unitSource(traitUnitId, mechanics.choiceKey),
      cardinality: EXACTLY_ONE_CHOICE,
      options: mechanics.options.map((option) => ({
        optionId: creationChoiceOptionId(option.id),
        label: option.displayName,
      })),
    }),
    choiceHole({
      source: unitSource(
        traitUnitId,
        SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
      ),
      cardinality: EXACTLY_ONE_CHOICE,
      options: mechanics.spellcastingAbilityChoice.abilities.map((ability) => ({
        optionId: creationChoiceOptionId(ability),
        label: ability.toUpperCase(),
      })),
    }),
  ].filter(isChoiceCreationHole);
}

/** The one choice of a species trait's benefit, such as Giant Ancestry. */
export function speciesAncestryBenefitChoiceHoles(
  traitUnitId: UnitRecord["id"],
  mechanics: SpeciesAncestryBenefitChoiceMechanics,
): readonly ChoiceCreationHole[] {
  return [
    choiceHole({
      source: unitSource(traitUnitId, mechanics.choiceKey),
      cardinality: EXACTLY_ONE_CHOICE,
      options: mechanics.options.map((option) => ({
        optionId: creationChoiceOptionId(option.id),
        label: option.displayName,
      })),
    }),
  ].filter(isChoiceCreationHole);
}

function isChoiceCreationHole(
  hole: CreationHole | undefined,
): hole is ChoiceCreationHole {
  return hole?.kind === "choice";
}

function speciesSelectedOriginFeatGrantChoiceHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
}): readonly ChoiceCreationHole[] {
  return selectedSpeciesOriginFeatUnitIds(input.draft).flatMap((featUnitId) =>
    originFeatGrantChoiceHoles(featUnitId, input.unitLibrary, {
      ownedSkillProficiencies: draftOwnedSkillProficiencies(
        input.draft,
        input.unitLibrary,
        (selection) =>
          selection.kind === "unitChoice" &&
          selection.source.unitId === featUnitId &&
          selection.source.choiceKey ===
            SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      ),
      ownedToolProficiencies: draftOwnedToolProficiencies(
        input.draft,
        input.unitLibrary,
        (selection) =>
          selection.kind === "unitChoice" &&
          selection.source.unitId === featUnitId &&
          selection.source.choiceKey ===
            SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      ),
      proficiencyChoiceKey: SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
    }),
  );
}

function selectedSpeciesTraitUnits(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
}): readonly {
  readonly unitId: UnitRecord["id"];
  readonly facts: CharacterCreationSpeciesTraitFacts;
}[] {
  const speciesUnitId = input.draft.selections.species;
  if (
    speciesUnitId == null ||
    !isSupported(speciesUnitId, speciesUnitIdsWithSupportedTraitChoices())
  ) {
    return [];
  }

  const speciesUnit = input.unitLibrary.getUnit(speciesUnitId);
  /* v8 ignore start -- @preserve -- Species-trait discovery runs only for an admitted species id with readable facts in this catalog. */
  if (Option.isNone(speciesUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(speciesUnit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "species") {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  return Object.values(projection.value.facts.traits).flatMap((traitUnitId) => {
    const traitUnit = input.unitLibrary.getUnit(traitUnitId);
    /* v8 ignore start -- @preserve -- Admitted species facts reference installed species-trait Units in the same catalog. */
    if (Option.isNone(traitUnit)) return [];
    const traitProjection = projectCharacterCreationFeature(traitUnit.value);
    return traitProjection.tag === "readable" &&
      traitProjection.value.kind === "species_trait"
      ? [{ unitId: traitUnit.value.id, facts: traitProjection.value.facts }]
      : [];
    /* v8 ignore stop -- @preserve */
  });
}

function selectedSpeciesOriginFeatUnitIds(
  draft: CreationSelectionsInput,
): readonly UnitRecord["id"][] {
  return uniqueUnitIds(
    draft.selections.choices.flatMap((selection) =>
      selection.kind === "unitChoice" &&
      selection.source.choiceKey === SPECIES_ORIGIN_FEAT_CHOICE_KEY
        ? selection.options.flatMap(
            (option) =>
              /* v8 ignore start -- @preserve -- Supported species Origin feat selections retain Unit references on every option. */
              option.unitRef == null ? [] : [option.unitRef.unitId],
            /* v8 ignore stop -- @preserve */
          )
        : [],
    ),
  );
}

export function backgroundToolChoiceHole(
  draft: CreationSelectionsInput,
  source: ChoiceCreationHoleSource,
  proficiency: BackgroundToolProficiency,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): readonly CreationHole[] {
  const spec = backgroundToolChoiceSpec(proficiency);
  return spec == null
    ? []
    : unselectedUnitChoiceHole(
        draft,
        choiceHole({
          source,
          cardinality: spec.cardinality,
          options: spec.options,
        }),
        supportProfile,
      );
}

export function backgroundToolChoiceSpec(
  proficiency: BackgroundToolProficiency,
):
  | {
      readonly cardinality: ChoiceCardinality;
      readonly options: readonly CreationChoiceOption[];
    }
  | undefined {
  const spec = Match.value(proficiency).pipe(
    Match.when({ kind: "specific_tool" }, (specificTool) => {
      const toolId = authoredUnitId(specificTool.toolId);
      return {
        cardinality: EXACTLY_ONE_CHOICE,
        options: [
          {
            optionId: creationChoiceOptionId(toolId),
            label: specificTool.toolId,
            unitRef: { unitId: toolId },
          },
        ],
      };
    }),
    Match.when(
      { kind: "tool_category_choice", category: "gaming_set" },
      (toolChoice) => ({
        cardinality: exactChoiceCardinality(toolChoice.choose),
        // SRD 5.2.1 equipment.md:736-739 lists these Gaming Set variants.
        // The current support profile admits Dice Set; support-gates.ts rejects
        // the rest as unsupported rather than treating them as invalid RAW choices.
        options: SRD_GAMING_SET_OPTIONS,
      }),
    ),
    Match.when(
      { kind: "tool_category_choice", category: "artisan_tool" },
      () => undefined,
    ),
    Match.exhaustive,
  );

  return spec != null &&
    spec.cardinality !== undefined &&
    choiceCardinalityMax(spec.cardinality) <= spec.options.length
    ? { cardinality: spec.cardinality, options: spec.options }
    : undefined;
}

export function discoverEquipmentHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[] {
  const classUnitId =
    input.draft.selections.progression == null
      ? undefined
      : startingClassUnitId(input.draft.selections.progression);
  if (classUnitId == null) {
    return [];
  }
  const purchaseHole = choiceHole({
    source: unitSource(classUnitId, EQUIPMENT_PURCHASE_CHOICE_KEY),
    cardinality: boundedChoiceCardinality({
      min: 1,
      max: supportedEquipmentPurchaseChoiceCount(input.supportProfile),
    }),
    options: supportedPurchasableEquipmentUnitIdsForClass(
      classUnitId,
      input.supportProfile,
    ).flatMap((unitId) => {
      const unit = input.unitLibrary.getUnit(unitId);
      /* v8 ignore start -- @preserve -- Supported purchasable equipment ids resolve to installed Units in this catalog. */
      return Option.isSome(unit) ? [unitOption(unit.value)] : [];
      /* v8 ignore stop -- @preserve */
    }),
  });
  const hasValidPurchaseSelection = hasValidEquipmentPurchaseSelectionForHole(
    input.draft,
    purchaseHole,
    input.supportProfile,
  );
  const loadoutEquipmentUnitIds = new Set([
    ...(hasValidPurchaseSelection
      ? (input.draft.selections.equipment?.selectedUnitIds ?? [])
      : []),
    ...selectedStartingEquipmentUnitIdsForDraft(input),
  ]);

  return [
    ...(hasSupportedStartingCurrencyEquipmentPath(input)
      ? unselectedPurchaseHole(input.draft, purchaseHole, input.supportProfile)
      : []),
    ...supportedLoadoutChoices(input.supportProfile).flatMap((loadoutChoice) =>
      loadoutEquipmentUnitIds.has(loadoutChoice.unitId)
        ? unselectedLoadoutHole(
            input.draft,
            choiceHole({
              source: loadoutSource(loadoutChoice.unitId, loadoutChoice.slot),
              cardinality: EXACTLY_ONE_CHOICE,
              options: [
                {
                  optionId: loadoutChoice.optionId,
                  label: loadoutChoice.label,
                  unitRef: { unitId: loadoutChoice.unitId },
                },
              ],
            }),
            true,
          )
        : [],
    ),
  ];
}

function selectedStartingEquipmentUnitIdsForDraft(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly UnitRecord["id"][] {
  const progression = input.draft.selections.progression;
  const classUnitId =
    progression == null ? undefined : startingClassUnitId(progression);
  return [
    ...selectedClassStartingEquipmentUnitIdsForDraft(input, classUnitId),
    ...selectedBackgroundStartingEquipmentUnitIdsForDraft(input),
  ];
}

function selectedClassStartingEquipmentUnitIdsForDraft(
  input: {
    readonly draft: CreationSelectionsInput;
    readonly unitLibrary: CreationUnitCatalog;
    readonly supportProfile: CharacterCreationSupportProfile;
  },
  classUnitId: UnitRecord["id"] | undefined,
): readonly UnitRecord["id"][] {
  if (classUnitId == null) return [];
  const classUnit = input.unitLibrary.getUnit(classUnitId);
  if (Option.isNone(classUnit)) return [];
  const classProjection = projectCharacterDefinition(classUnit.value);
  if (
    classProjection.tag !== "readable" ||
    classProjection.value.kind !== "class"
  ) {
    return [];
  }
  return startingEquipmentUnitIds(
    selectedStartingEquipmentChoice(
      input.draft,
      startingEquipmentChoiceHole(
        unitSource(classUnitId, CLASS_EQUIPMENT_CHOICE_KEY),
        classProjection.value.facts.startingEquipment,
      ),
      classProjection.value.facts.startingEquipment,
      input.supportProfile,
    ),
  );
}

function selectedBackgroundStartingEquipmentUnitIdsForDraft(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly UnitRecord["id"][] {
  const backgroundUnitId = input.draft.selections.background;
  if (backgroundUnitId == null) return [];
  const backgroundUnit = input.unitLibrary.getUnit(backgroundUnitId);
  if (Option.isNone(backgroundUnit)) return [];
  const backgroundProjection = projectCharacterDefinition(backgroundUnit.value);
  if (
    backgroundProjection.tag !== "readable" ||
    backgroundProjection.value.kind !== "background"
  ) {
    return [];
  }
  return startingEquipmentUnitIds(
    selectedStartingEquipmentChoice(
      input.draft,
      startingEquipmentChoiceHole(
        unitSource(backgroundUnitId, BACKGROUND_EQUIPMENT_CHOICE_KEY),
        backgroundProjection.value.facts.startingEquipment,
      ),
      backgroundProjection.value.facts.startingEquipment,
      input.supportProfile,
    ),
  );
}

export function startingEquipmentUnitIds(
  choice: StartingEquipmentChoice | undefined,
): readonly UnitRecord["id"][] {
  return choice?.kind === "item_bundle"
    ? choice.items.flatMap((item) =>
        item.kind === "unit_ref" ||
        item.kind === "unit_ref_with_spellcasting_focus"
          ? [authoredUnitId(item.unitId)]
          : [],
      )
    : [];
}

function classToolProficiencyChoiceHoles(
  draft: CreationSelectionsInput,
  classUnitId: UnitRecord["id"],
  facts: ReadableClassCreationFacts,
  supportProfile: CharacterCreationSupportProfile,
): readonly CreationHole[] {
  const proficiency = facts.toolProficiencies;
  if (proficiency.kind !== "choice") {
    return [];
  }

  return unselectedUnitChoiceHole(
    draft,
    choiceHole({
      source: unitSource(classUnitId, CLASS_TOOL_PROFICIENCY_CHOICE_KEY),
      cardinality: exactChoiceCardinality(proficiency.count),
      options: proficiency.options.flatMap(proficiencyGrantSubjectOptions),
    }),
    supportProfile,
  );
}

export function startingEquipmentChoiceHole(
  source: ChoiceCreationHoleSource,
  choices: readonly StartingEquipmentChoice[],
): CreationHole | undefined {
  return choiceHole({
    source,
    cardinality: EXACTLY_ONE_CHOICE,
    options: choices.map((choice) => ({
      optionId: creationChoiceOptionId(choice.id),
      label: startingEquipmentLabel(choice),
    })),
  });
}

type SupportedStartingCurrencyEquipmentPathInput = {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: CreationUnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
};

export function hasSupportedStartingCurrencyEquipmentPath(
  input: SupportedStartingCurrencyEquipmentPathInput,
): boolean {
  const facts = supportedStartingCurrencyEquipmentFacts(input);
  if (facts === undefined) return false;

  const classChoice = selectedStartingEquipmentChoice(
    input.draft,
    startingEquipmentChoiceHole(
      unitSource(facts.classUnitId, CLASS_EQUIPMENT_CHOICE_KEY),
      facts.classFacts.startingEquipment,
    ),
    facts.classFacts.startingEquipment,
    input.supportProfile,
  );
  const backgroundChoice = selectedStartingEquipmentChoice(
    input.draft,
    startingEquipmentChoiceHole(
      unitSource(facts.backgroundUnitId, BACKGROUND_EQUIPMENT_CHOICE_KEY),
      facts.backgroundFacts.startingEquipment,
    ),
    facts.backgroundFacts.startingEquipment,
    input.supportProfile,
  );

  if (classChoice === undefined || backgroundChoice === undefined) {
    return false;
  }

  return (classChoice.coinsGp ?? 0) > 0 || (backgroundChoice.coinsGp ?? 0) > 0;
}

function supportedStartingCurrencyEquipmentFacts(
  input: SupportedStartingCurrencyEquipmentPathInput,
) {
  const selectionIds = supportedStartingCurrencyEquipmentSelectionIds(input);
  if (selectionIds === undefined) return undefined;
  const classFacts = supportedStartingCurrencyEquipmentClassFacts(
    selectionIds.classUnitId,
    input.unitLibrary,
  );
  const backgroundFacts = supportedStartingCurrencyEquipmentBackgroundFacts(
    selectionIds.backgroundUnitId,
    input.unitLibrary,
  );
  return classFacts === undefined || backgroundFacts === undefined
    ? undefined
    : { ...selectionIds, classFacts, backgroundFacts };
}

function supportedStartingCurrencyEquipmentSelectionIds(
  input: SupportedStartingCurrencyEquipmentPathInput,
) {
  const progression = input.draft.selections.progression;
  const backgroundUnitId = input.draft.selections.background;
  if (progression === undefined || backgroundUnitId === undefined)
    return undefined;
  if (!isSupportedProgression(progression, input.supportProfile))
    return undefined;
  if (
    !isSupported(
      backgroundUnitId,
      supportedBackgroundUnitIds(input.supportProfile),
    )
  ) {
    return undefined;
  }
  return { classUnitId: startingClassUnitId(progression), backgroundUnitId };
}

function supportedStartingCurrencyEquipmentClassFacts(
  classUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
) {
  const classUnit = unitLibrary.getUnit(classUnitId);
  /* v8 ignore start -- @preserve -- Supported starting-currency-path admission resolves both selected Units and parses their creation facts in this catalog. */
  if (Option.isNone(classUnit)) return undefined;
  const classProjection = projectCharacterDefinition(classUnit.value);
  if (
    classProjection.tag !== "readable" ||
    classProjection.value.kind !== "class"
  ) {
    return undefined;
  }
  return classProjection.value.facts;
  /* v8 ignore stop -- @preserve */
}

function supportedStartingCurrencyEquipmentBackgroundFacts(
  backgroundUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
) {
  const backgroundUnit = unitLibrary.getUnit(backgroundUnitId);
  /* v8 ignore start -- @preserve -- Supported starting-currency-path admission resolves both selected Units and parses their creation facts in this catalog. */
  if (Option.isNone(backgroundUnit)) return undefined;
  const projection = projectCharacterDefinition(backgroundUnit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "background") {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */
  return projection.value.facts;
}

export function selectedCoinGrantStartingEquipmentChoice(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  choices: readonly StartingEquipmentChoice[],
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): StartingEquipmentChoice | undefined {
  const selectedChoice = selectedStartingEquipmentChoice(
    draft,
    hole,
    choices,
    supportProfile,
  );
  return selectedChoice?.kind === "coin_grant" ? selectedChoice : undefined;
}

export function selectedStartingEquipmentChoice(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  choices: readonly StartingEquipmentChoice[],
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): StartingEquipmentChoice | undefined {
  if (hole === undefined) {
    return undefined;
  }
  const selection = draft.selections.choices.find((candidate) =>
    choiceSelectionMatchesHole(candidate, hole, supportProfile),
  );
  if (selection?.options.length !== 1) {
    return undefined;
  }

  const optionId = selection.options[0]?.optionId;
  return choices.find((choice) => choice.id === optionId);
}

export function unselectedUnitChoiceHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): readonly CreationHole[] {
  if (hole === undefined) {
    return [];
  }
  return hasValidSelectionForHole(draft, hole, supportProfile) ? [] : [hole];
}

export function unselectedBackgroundAbilityScoreIncreaseHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
): readonly CreationHole[] {
  if (hole === undefined) {
    return [];
  }
  return hasValidBackgroundAbilityScoreIncreaseSelectionForHole(draft, hole)
    ? []
    : [hole];
}

export function unselectedPurchaseHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): readonly CreationHole[] {
  if (hole === undefined) {
    return [];
  }
  return hasValidEquipmentPurchaseSelectionForHole(draft, hole, supportProfile)
    ? []
    : [hole];
}

export function unselectedLoadoutHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  isOwned: boolean,
): readonly CreationHole[] {
  if (hole === undefined) {
    return [];
  }
  if (hole.source.tag !== "loadout") {
    return [];
  }
  return isOwned && !hasValidLoadoutSlotSelectionForHole(draft, hole)
    ? [hole]
    : [];
}

function hasValidLoadoutSlotSelectionForHole(
  draft: CreationSelectionsInput,
  hole: CreationHole,
): boolean {
  /* v8 ignore start -- @preserve -- This helper is called only after narrowing a loadout-sourced hole. */
  if (hole.source.tag !== "loadout") {
    return false;
  }
  /* v8 ignore stop -- @preserve */

  const slot = hole.source.slot;
  return draft.selections.choices.some(
    (selection) =>
      selection.kind === "loadout" && selection.source.slot === slot,
  );
}

export function hasValidEquipmentPurchaseSelectionForHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): boolean {
  if (draft.selections.equipment == null || hole === undefined) {
    return false;
  }

  return choiceOptionIdsFitHole(
    hole,
    draft.selections.equipment.selectedUnitIds.map((unitId) =>
      creationChoiceOptionId(unitId),
    ),
    supportProfile,
  );
}

export function hasPurchasedUnit(
  draft: CreationSelectionsInput,
  unitId: UnitRecord["id"],
): boolean {
  return draft.selections.equipment?.selectedUnitIds.includes(unitId) ?? false;
}

export function hasValidSelectionForHole(
  draft: CreationSelectionsInput,
  hole: CreationHole,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): boolean {
  return draft.selections.choices.some((selection) =>
    choiceSelectionMatchesHole(selection, hole, supportProfile),
  );
}

export function choiceSelectionMatchesHole(
  selection: CharacterChoiceSelection,
  hole: CreationHole,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): boolean {
  if (
    hole.kind !== "choice" ||
    !sameCreationHoleSource(selection.source, hole.source)
  ) {
    return false;
  }

  const optionIds = choiceSelectionOptionIds(selection);
  return (
    choiceOptionIdsFitHole(hole, optionIds, supportProfile) &&
    (selection.kind === "loadout"
      ? selection.options.every((selectedOption) =>
          loadoutSelectionOptionMatchesHole(selection, selectedOption, hole),
        )
      : selection.options.every((selectedOption) =>
          selectedChoiceOptionMatchesHole(selectedOption, hole),
        ))
  );
}

export function hasValidBackgroundAbilityScoreIncreaseSelectionForHole(
  draft: CreationSelectionsInput,
  hole: CreationHole,
): boolean {
  const selection = draft.selections.backgroundAbilityScoreIncrease;
  return (
    selection != null &&
    hole.kind === "choice" &&
    choiceOptionIdsFitHole(hole, [
      backgroundAbilityScoreIncreaseOptionId(selection),
    ])
  );
}

export function choiceOptionIdsFitHole(
  hole: CreationHole,
  optionIds: readonly CreationChoiceOptionId[],
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): boolean {
  const bounds =
    hole.kind === "choice" ? choiceCardinalityBounds(hole.cardinality) : null;
  return (
    hole.kind === "choice" &&
    bounds != null &&
    optionIds.length >= bounds.min &&
    optionIds.length <= bounds.max &&
    !hasDuplicateOptionIds(optionIds) &&
    optionIds.every((optionId) =>
      hole.options.some((option) => option.optionId === optionId),
    ) &&
    unsupportedHoleSelectionOptionId(hole, optionIds, supportProfile) == null
  );
}

export function selectedChoiceOptionMatchesHole(
  selectedOption: CharacterSelectedChoiceOption,
  hole: ChoiceCreationHole,
): boolean {
  return hole.options.some((option) =>
    sameSelectedChoiceOption(selectedOption, selectedChoiceOption(option)),
  );
}

function loadoutSelectionOptionMatchesHole(
  selection: Extract<CharacterChoiceSelection, { readonly kind: "loadout" }>,
  selectedOption: CharacterChoiceSelection["options"][number],
  hole: ChoiceCreationHole,
): boolean {
  return hole.options.some(
    (option) =>
      option.optionId === selectedOption.optionId &&
      option.unitRef?.unitId === selection.source.equipmentUnitId,
  );
}

export function hasDuplicateOptionIds(
  optionIds: readonly CreationChoiceOptionId[],
): boolean {
  return optionIds.some(
    (optionId, optionIndex) => optionIds.indexOf(optionId) !== optionIndex,
  );
}

export function sameCreationHoleSource(
  left: CreationHoleSource,
  right: CreationHoleSource,
): boolean {
  return Match.value(left).pipe(
    Match.when(
      { tag: "draft" },
      (source) => right.tag === "draft" && source.path === right.path,
    ),
    Match.when(
      { tag: "unitChoice" },
      (source) =>
        right.tag === "unitChoice" &&
        source.unitId === right.unitId &&
        source.choiceKey === right.choiceKey &&
        source.grantLevel === right.grantLevel,
    ),
    Match.when(
      { tag: "loadout" },
      (source) =>
        right.tag === "loadout" &&
        source.equipmentUnitId === right.equipmentUnitId &&
        source.slot === right.slot,
    ),
    Match.exhaustive,
  );
}

export function sameChoiceSelectionMultiset(
  left: readonly CharacterChoiceSelection[],
  right: readonly CharacterChoiceSelection[],
): boolean {
  return sameMultiset(left, right, sameChoiceSelection);
}

export function choiceSelectionOptionIds(
  selection: CharacterChoiceSelection,
): readonly CreationChoiceOptionId[] {
  return selection.options.map((option) => option.optionId);
}

export function sameChoiceSelection(
  left: CharacterChoiceSelection,
  right: CharacterChoiceSelection,
): boolean {
  if (left.kind !== right.kind) {
    return false;
  }

  return (
    sameCreationHoleSource(left.source, right.source) &&
    (left.kind === "loadout" && right.kind === "loadout"
      ? sameOptionIdMultiset(
          choiceSelectionOptionIds(left),
          choiceSelectionOptionIds(right),
        )
      : sameSelectedChoiceOptionMultiset(left.options, right.options))
  );
}

export function sameSelectedChoiceOptionMultiset(
  left: readonly CharacterSelectedChoiceOption[],
  right: readonly CharacterSelectedChoiceOption[],
): boolean {
  return sameMultiset(left, right, sameSelectedChoiceOption);
}

export function sameSelectedChoiceOption(
  left: CharacterSelectedChoiceOption,
  right: CharacterSelectedChoiceOption,
): boolean {
  return (
    left.optionId === right.optionId &&
    left.unitRef?.unitId === right.unitRef?.unitId
  );
}

export function sameOptionIdMultiset(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return sameMultiset(
    left,
    right,
    (leftValue, rightValue) => leftValue === rightValue,
  );
}

function sameMultiset<T>(
  left: readonly T[],
  right: readonly T[],
  sameElement: (leftElement: T, rightElement: T) => boolean,
): boolean {
  const remainingRight = [...right];
  for (const leftElement of left) {
    const matchIndex = remainingRight.findIndex((rightElement) =>
      sameElement(leftElement, rightElement),
    );
    if (matchIndex === -1) {
      return false;
    }

    remainingRight.splice(matchIndex, 1);
  }

  return left.length === right.length && remainingRight.length === 0;
}

export function discoverClassFeatureGrantHoles(
  featureUnitId: UnitRecord["id"],
  draft: CreationSelectionsInput,
  unitLibrary: CreationUnitCatalog,
  input: {
    readonly levels: ClassFeatureOccurrenceLevels;
    readonly deferOwnedSkillExpertiseChoices?: boolean;
    readonly grantLevel?: number;
    readonly supportProfile: CharacterCreationSupportProfile;
  },
): readonly CreationHole[] {
  return classFeatureGrantChoiceHoles(featureUnitId, unitLibrary, {
    ...input.levels,
    ...(input.grantLevel === undefined ? {} : { grantLevel: input.grantLevel }),
    deferOwnedSkillExpertiseChoices:
      input.deferOwnedSkillExpertiseChoices ?? false,
    ownedSkillExpertise: skillExpertiseFromChoiceSelections(
      draft.selections.choices,
      unitLibrary,
      (selection) =>
        isClassFeatureProficiencySelectionForGrant(
          selection,
          featureUnitId,
          input.grantLevel,
          unitLibrary,
        ),
    ),
    ownedSkillProficiencies: draftOwnedSkillProficiencies(
      draft,
      unitLibrary,
      (selection) =>
        selection.kind === "unitChoice" &&
        selection.source.unitId === featureUnitId &&
        selection.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    ),
    knownLanguages: draftKnownLanguages(draft, featureUnitId, unitLibrary),
    ...(draft.selections.progression === undefined
      ? {}
      : { progression: draft.selections.progression }),
    chosenWarlockCantripIds: chosenWarlockCantripIds({
      choices: draft.selections.choices,
      unitLibrary,
    }),
  }).flatMap((hole) =>
    unselectedClassFeatureChoiceHole(
      draft,
      hole,
      unitLibrary,
      input.supportProfile,
    ),
  );
}

export function classFeatureGrantChoiceHoles(
  featureUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
  input: ClassFeatureGrantChoiceInput = {},
): readonly ChoiceCreationHole[] {
  const feature = projectClassFeatureFacts(unitLibrary, featureUnitId);
  const holes = classFeatureGrantBaseChoiceHoles(
    featureUnitId,
    unitLibrary,
    input,
  );
  if (
    feature === undefined ||
    input.grantLevel === undefined ||
    input.grantLevel === feature.acquiredAtLevel
  )
    return holes;
  const grantLevel = characterClassLevel(input.grantLevel);
  return holes.map((hole) =>
    hole.source.tag === "unitChoice"
      ? {
          ...hole,
          source: { ...hole.source, grantLevel },
          holeId: holeIdForSource({ ...hole.source, grantLevel }),
        }
      : hole,
  );
}

function classFeatureGrantBaseChoiceHoles(
  featureUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
  input: ClassFeatureGrantChoiceInput = {},
): readonly ChoiceCreationHole[] {
  const feature = projectClassFeatureFacts(unitLibrary, featureUnitId);
  /* v8 ignore start -- @preserve -- Admitted class feature grants reference an installed class-feature Unit. */
  if (feature === undefined) {
    return [];
  }
  /* v8 ignore stop -- @preserve */
  const spellChoices = classFeatureSpellChoiceHoles(
    featureUnitId,
    feature,
    unitLibrary,
    input,
  );
  if (spellChoices !== undefined) return spellChoices;
  const optionChoices = classFeatureOptionChoiceHoles(
    featureUnitId,
    feature.mechanics,
    unitLibrary,
    input,
  );
  if (optionChoices !== undefined) return optionChoices;
  if (feature.mechanics.family === "passive")
    return passiveClassFeatureGrantChoiceHoles(
      featureUnitId,
      feature.mechanics,
      unitLibrary,
      input,
    );
  if (feature.mechanics.family === "weapon_mastery_choice") {
    const hole = weaponMasteryFeatureHoleSource(
      featureUnitId,
      unitLibrary,
      input,
    );
    /* v8 ignore start -- @preserve -- The admitted Weapon Mastery feature produces a well-formed choice hole. */
    return hole === undefined ? [] : [hole];
    /* v8 ignore stop -- @preserve */
  }
  return [];
}

type ClassFeatureGrantChoiceInput = {
  readonly classLevel?: number;
  readonly classLevelBeforeRepeatingExpertiseGrant?: number;
  readonly deferOwnedSkillExpertiseChoices?: boolean;
  readonly ownedSkillExpertise?: readonly Skill[];
  readonly ownedSkillProficiencies?: readonly Skill[];
  readonly ownedToolProficiencies?: readonly ToolProficiencyId[];
  readonly knownLanguages?: readonly Language[];
  readonly grantLevel?: number;
  /** The character's levels, whose number at the grant decides if an Epic Boon qualifies. */
  readonly progression?: CharacterProgression;
  /** Undefined while the Warlock's cantrips are still to be chosen. */
  readonly chosenWarlockCantripIds?: readonly UnitRecord["id"][] | undefined;
};

function classFeatureSpellChoiceHoles(
  featureUnitId: UnitRecord["id"],
  feature: CharacterCreationClassFeatureFacts,
  unitLibrary: CreationUnitCatalog,
  input: ClassFeatureGrantChoiceInput,
): readonly ChoiceCreationHole[] | undefined {
  const mechanics = feature.mechanics;
  if (mechanics.family === "chosen_prepared_spell_access")
    return chosenPreparedSpellAccessChoiceHoles(
      featureUnitId,
      feature.acquiredAtLevel,
      mechanics,
      unitLibrary,
      input.classLevel,
    );
  if (mechanics.family === "wizard_spellbook_learning")
    return wizardSpellbookLearningChoiceHoles(
      featureUnitId,
      feature.acquiredAtLevel,
      mechanics,
      unitLibrary,
      input,
    );
  return undefined;
}

function classFeatureOptionChoiceHoles(
  featureUnitId: UnitRecord["id"],
  mechanics: CharacterCreationClassFeatureFacts["mechanics"],
  unitLibrary: CreationUnitCatalog,
  input: ClassFeatureGrantChoiceInput,
): readonly ChoiceCreationHole[] | undefined {
  if (mechanics.family === "class_feature_acquisition_choice")
    return classFeatureAcquisitionChoiceHoles(featureUnitId, mechanics);
  if (mechanics.family === "feature_choice")
    return eldritchInvocationChoiceHoles(
      featureUnitId,
      mechanics,
      unitLibrary,
      input,
    );
  if (mechanics.family === "metamagic_options")
    return sorcererMetamagicChoiceHoles(featureUnitId, mechanics, input);
  if (
    mechanics.family === "hunters_prey" ||
    mechanics.family === "attack_roll_defense_choice"
  )
    return hunterFeatureChoiceHoles(featureUnitId, mechanics);
  return undefined;
}

function passiveClassFeatureGrantChoiceHoles(
  featureUnitId: UnitRecord["id"],
  mechanics: Extract<
    CharacterCreationClassFeatureFacts["mechanics"],
    { readonly family: "passive" }
  >,
  unitLibrary: CreationUnitCatalog,
  input: ClassFeatureGrantChoiceInput,
): readonly ChoiceCreationHole[] {
  const knownLanguages = uniqueLanguages([
    ...(input.knownLanguages ?? []),
    ...fixedPassiveGrantLanguages(mechanics.grants),
  ]);
  const { progression, grantLevel } = input;
  const levels =
    progression === undefined
      ? undefined
      : featureAcquisitionProgression({
          featureUnitId,
          grantLevel,
          progression,
          unitLibrary,
        });
  const passiveGrantHoles = mechanics.grants.flatMap((grant) =>
    passiveGrantChoiceHoles(featureUnitId, grant, unitLibrary, {
      ...input,
      ...(levels === undefined
        ? {}
        : { characterLevel: computeTotalLevel(levels) }),
      knownLanguages,
      excludedMagicInitiateSpellLists: [],
    }),
  );
  return passiveGrantHoles;
}

function classFeatureAcquisitionChoiceHoles(
  featureUnitId: UnitRecord["id"],
  mechanics: Extract<
    CharacterCreationClassFeatureFacts["mechanics"],
    { readonly family: "class_feature_acquisition_choice" }
  >,
): readonly ChoiceCreationHole[] {
  const choiceKey = unitChoiceKey(mechanics.choiceKey);
  /* v8 ignore start -- @preserve -- Supported acquisition-choice mechanics carry a canonical nonempty choice key and produce a choice hole. */
  if (Result.isFailure(choiceKey)) {
    return [];
  }

  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(featureUnitId, choiceKey.success),
      cardinality: EXACTLY_ONE_CHOICE,
      options: mechanics.options.map((option) => ({
        optionId: creationChoiceOptionId(option.id),
        label: option.displayName,
      })),
    }),
  );
  return hole === undefined ? [] : [hole];
  /* v8 ignore stop -- @preserve */
}

function hunterFeatureChoiceHoles(
  featureUnitId: UnitRecord["id"],
  mechanics: Extract<
    CharacterCreationClassFeatureFacts["mechanics"],
    { readonly family: "hunters_prey" | "attack_roll_defense_choice" }
  >,
): readonly ChoiceCreationHole[] {
  const choiceKey = unitChoiceKey(
    mechanics.family === "hunters_prey"
      ? HUNTERS_PREY_CHOICE_KEY
      : "attack_roll_defense_choice",
  );
  /* v8 ignore start -- @preserve -- The canonical Hunter's Prey key is a fixed valid UnitChoiceKey and its mechanics produce a choice hole. */
  if (Result.isFailure(choiceKey)) {
    return [];
  }
  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(featureUnitId, choiceKey.success),
      cardinality: EXACTLY_ONE_CHOICE,
      options: mechanics.options.map((option) => ({
        optionId: creationChoiceOptionId(option.id),
        label: option.id,
      })),
    }),
  );
  return hole === undefined ? [] : [hole];
  /* v8 ignore stop -- @preserve */
}

function chosenPreparedSpellAccessChoiceHoles(
  featureUnitId: UnitRecord["id"],
  acquiredAtLevel: number,
  mechanics: Extract<
    CharacterCreationClassFeatureFacts["mechanics"],
    { readonly family: "chosen_prepared_spell_access" }
  >,
  unitLibrary: CreationUnitCatalog,
  classLevel: number | undefined,
): readonly ChoiceCreationHole[] {
  const unit = unitLibrary.getUnit(featureUnitId);
  if (Option.isNone(unit) || unit.value.kind !== "class_feature") return [];
  const options = eligibleChosenPreparedSpellIds({
    feature: unit.value,
    classLevel: classLevel ?? acquiredAtLevel,
    unitLibrary,
  }).flatMap((id) => {
    const spell = unitLibrary.getUnit(id);
    return Option.isSome(spell) ? [unitOption(spell.value)] : [];
  });
  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(
        featureUnitId,
        CHOSEN_PREPARED_SPELL_ACCESS_CHOICE_KEY,
      ),
      cardinality: exactChoiceCardinality(mechanics.choiceCount),
      options,
    }),
  );
  return hole === undefined ? [] : [hole];
}

export function originFeatGrantChoiceHoles(
  featUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
  input: {
    readonly ownedSkillProficiencies?: readonly Skill[];
    readonly ownedToolProficiencies?: readonly ToolProficiencyId[];
    readonly proficiencyChoiceKey?: UnitChoiceKey;
  } = {},
): readonly ChoiceCreationHole[] {
  const feat = requireOriginFeat(unitLibrary, featUnitId);
  if (feat === undefined) {
    return [];
  }

  if (feat.mechanics.family === "magic_initiate") {
    const spellList = classSpellListForClassName({
      className: feat.mechanics.spellList,
      unitLibrary,
    });
    if (spellList === undefined) return [];

    const unitOptions = (unitIds: readonly UnitRecord["id"][]) =>
      unitIds.flatMap((unitId) => {
        const unit = unitLibrary.getUnit(unitId);
        return Option.isSome(unit) ? [unitOption(unit.value)] : [];
      });

    return [
      choiceHole({
        source: unitSource(
          featUnitId,
          ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY,
        ),
        cardinality: exactChoiceCardinality(
          MAGIC_INITIATE_SELECTED_CANTRIPS.count,
        ),
        options: unitOptions(spellList.cantrips),
      }),
      choiceHole({
        source: unitSource(
          featUnitId,
          ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY,
        ),
        cardinality: exactChoiceCardinality(
          MAGIC_INITIATE_SELECTED_LEVEL_ONE_SPELL.count,
        ),
        options: unitOptions(
          spellList.leveled.flatMap(({ spellId, spellLevel }) =>
            spellLevel === MAGIC_INITIATE_SELECTED_LEVEL_ONE_SPELL.spellLevel
              ? [spellId]
              : [],
          ),
        ),
      }),
      choiceHole({
        source: unitSource(
          featUnitId,
          ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY,
        ),
        cardinality: exactChoiceCardinality(1),
        options: MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS.map((ability) => ({
          optionId: creationChoiceOptionId(ability),
          label: ability,
        })),
      }),
    ].flatMap((hole) =>
      hole !== undefined && hole.kind === "choice" ? [hole] : [],
    );
  }

  if (feat.mechanics.family !== "passive") return [];

  return feat.mechanics.grants.flatMap((grant: EffectAtom) =>
    passiveGrantChoiceHoles(featUnitId, grant, unitLibrary, {
      ownedSkillProficiencies: input.ownedSkillProficiencies ?? [],
      ownedToolProficiencies: input.ownedToolProficiencies ?? [],
      proficiencyChoiceKey:
        input.proficiencyChoiceKey ?? ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      excludedMagicInitiateSpellLists: [],
    }),
  );
}

function wizardSpellbookLearningChoiceHoles(
  featureUnitId: UnitRecord["id"],
  acquiredAtLevel: number,
  mechanics: Extract<
    ClassFeatureRecord["mechanics"],
    { readonly family: "wizard_spellbook_learning" }
  >,
  unitLibrary: CreationUnitCatalog,
  input: { readonly classLevel?: number },
): readonly ChoiceCreationHole[] {
  const acquisitionGrant = mechanics.grants.find(
    (
      grant,
    ): grant is Extract<
      (typeof mechanics.grants)[number],
      { readonly timing: { readonly kind: "class_feature_acquisition" } }
    > => grant.timing.kind === "class_feature_acquisition",
  );
  /* v8 ignore start -- @preserve -- Supported spellbook-learning mechanics include an acquisition grant at the feature's admitted class level. */
  if (
    acquisitionGrant === undefined ||
    (input.classLevel ?? 1) < acquiredAtLevel
  ) {
    return [];
  }

  const cardinality = exactChoiceCardinality(acquisitionGrant.choiceCount);
  if (cardinality === undefined) {
    return [];
  }
  const options = wizardSpellbookLearningOptions({
    unitLibrary,
    eligibility: acquisitionGrant.eligibility,
  });
  if (choiceCardinalityMax(cardinality) > options.length) {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(featureUnitId, WIZARD_SPELLBOOK_CHOICE_KEY),
      cardinality,
      options,
    }),
  );
  /* v8 ignore start -- @preserve -- The admitted spellbook-learning grant produces a well-formed choice hole. */
  return hole === undefined ? [] : [hole];
  /* v8 ignore stop -- @preserve */
}

function wizardSpellbookLearningOptions(input: {
  readonly unitLibrary: CreationUnitCatalog;
  readonly eligibility: {
    readonly className: "wizard";
    readonly school: string;
    readonly maximumSpellLevel: number;
  };
}): readonly CreationChoiceOption[] {
  const wizard = input.unitLibrary
    .listUnits()
    .find(
      (unit) =>
        unit.kind === "class" &&
        unit.className === input.eligibility.className &&
        "spellcasting" in unit &&
        unit.spellcasting?.kind === "wizard_spellcasting_creation",
    );
  /* v8 ignore start -- @preserve -- Admitted Wizard spellbook-learning eligibility resolves the Wizard class and its spellbook facts in this catalog. */
  if (
    wizard === undefined ||
    !("spellcasting" in wizard) ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation"
  ) {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  return wizard.spellcasting.spellbookAccess.spells
    .filter((spellbookSpell) => {
      const spell = input.unitLibrary.getUnit(spellbookSpell.spellId);
      return (
        spellbookSpell.spellLevel <= input.eligibility.maximumSpellLevel &&
        Option.isSome(spell) &&
        spell.value.kind === "spell" &&
        spell.value.mechanics.level === spellbookSpell.spellLevel &&
        spell.value.mechanics.school === input.eligibility.school
      );
    })
    .sort(
      (left, right) =>
        /* v8 ignore start -- @preserve -- Catalog Unit ids are unique, so two spellbook options cannot compare equal. */
        left.spellId < right.spellId
          ? -1
          : left.spellId > right.spellId
            ? 1
            : 0,
      /* v8 ignore stop -- @preserve */
    )
    .map((spell) => ({
      optionId: creationChoiceOptionId(spell.spellId),
      label: spell.spellId,
      unitRef: { unitId: spell.spellId },
    }));
}

function sorcererMetamagicChoiceHoles(
  featureUnitId: UnitRecord["id"],
  mechanics: Extract<
    ClassFeatureRecord["mechanics"],
    { readonly family: "metamagic_options" }
  >,
  input: { readonly classLevel?: number },
): readonly ChoiceCreationHole[] {
  /* v8 ignore start -- @preserve -- Admitted Metamagic mechanics use the canonical Metamagic choice key and a positive table count. */
  if (mechanics.choiceKey !== SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY) {
    return [];
  }

  const cardinality = exactChoiceCardinality(
    classLevelChoiceCountAtLevel(mechanics.choiceCount, input.classLevel ?? 1),
  );
  if (cardinality === undefined) {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(featureUnitId, SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY),
      cardinality,
      options: mechanics.options.map((option) => ({
        optionId: creationChoiceOptionId(option.id),
        label: option.displayName,
      })),
    }),
  );

  /* v8 ignore start -- @preserve -- The admitted Metamagic mechanics produce a well-formed choice hole. */
  return hole === undefined ? [] : [hole];
  /* v8 ignore stop -- @preserve */
}

function eldritchInvocationChoiceHoles(
  featureUnitId: UnitRecord["id"],
  mechanics: FeatureChoiceMechanics,
  unitLibrary: CreationUnitCatalog,
  input: Pick<
    ClassFeatureGrantChoiceInput,
    "classLevel" | "chosenWarlockCantripIds"
  >,
): readonly ChoiceCreationHole[] {
  /* v8 ignore start -- @preserve -- Admitted invocation mechanics use the canonical invocation key. */
  if (mechanics.choiceKey !== ELDRITCH_INVOCATIONS_CHOICE_KEY) {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const warlockLevel = input.classLevel ?? 1;
  if (
    input.chosenWarlockCantripIds === undefined &&
    eldritchInvocationChoiceFollowsCantrips(warlockLevel)
  )
    return [];
  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(featureUnitId, ELDRITCH_INVOCATIONS_CHOICE_KEY),
      cardinality: exactChoiceCardinality(
        classLevelChoiceCountAtLevel(mechanics.choiceCount, warlockLevel),
      ),
      options: eldritchInvocationCreationChoiceOptions({
        unitLibrary,
        warlockLevel,
        knownWarlockCantripIds: input.chosenWarlockCantripIds ?? [],
      }),
    }),
  );
  return hole === undefined ? [] : [hole];
}

export function passiveGrantChoiceHoles(
  featureUnitId: UnitRecord["id"],
  grant: EffectAtom,
  unitLibrary: CreationUnitCatalog,
  input: {
    readonly classLevel?: number;
    readonly classLevelBeforeRepeatingExpertiseGrant?: number;
    readonly deferOwnedSkillExpertiseChoices?: boolean;
    readonly ownedSkillExpertise?: readonly Skill[];
    readonly ownedSkillProficiencies?: readonly Skill[];
    readonly ownedToolProficiencies?: readonly ToolProficiencyId[];
    readonly knownLanguages?: readonly Language[];
    readonly proficiencyChoiceKey?: UnitChoiceKey;
    readonly featChoiceKey?: UnitChoiceKey;
    readonly characterLevel?: number;
    readonly excludedMagicInitiateSpellLists: readonly ClassSpellListName[];
  },
): readonly ChoiceCreationHole[] {
  if (grant.kind === "grant_feat") {
    const hole = featGrantFeatureHoleSource(
      featureUnitId,
      grant,
      unitLibrary,
      input,
    );
    /* v8 ignore start -- @preserve -- The admitted feat grant produces a well-formed choice hole. */
    return hole === undefined ? [] : [hole];
    /* v8 ignore stop -- @preserve */
  }
  if (grant.kind === "grant_proficiency") {
    return proficiencyGrantChoiceHoles(
      featureUnitId,
      grant.proficiency,
      input.ownedSkillProficiencies ?? [],
      input.ownedToolProficiencies ?? [],
      input.proficiencyChoiceKey,
    );
  }
  if (grant.kind === "grant_expertise") {
    if (
      input.deferOwnedSkillExpertiseChoices === true &&
      grant.skills.kind === "owned_skill_proficiencies_without_expertise"
    ) {
      return [];
    }
    return expertiseGrantChoiceHole(
      featureUnitId,
      newlyEarnedExpertiseChoices(
        grant.choiceCount,
        input.classLevel ?? 1,
        input.classLevelBeforeRepeatingExpertiseGrant,
      ),
      grant.skills,
      input.ownedSkillProficiencies ?? [],
      input.ownedSkillExpertise ?? [],
    );
  }
  if (grant.kind === "grant_language_choice") {
    return languageGrantChoiceHole(
      featureUnitId,
      grant,
      input.knownLanguages ?? [],
    );
  }

  return [];
}

function newlyEarnedExpertiseChoices(
  choiceCount: Extract<
    EffectAtom,
    { readonly kind: "grant_expertise" }
  >["choiceCount"],
  classLevel: number,
  previousClassLevel: number | undefined,
): number {
  const earned = classLevelChoiceCountAtLevel(choiceCount, classLevel);
  return previousClassLevel === undefined
    ? earned
    : earned - classLevelChoiceCountAtLevel(choiceCount, previousClassLevel);
}

function languageGrantChoiceHole(
  sourceUnitId: UnitRecord["id"],
  grant: Extract<EffectAtom, { readonly kind: "grant_language_choice" }>,
  knownLanguages: readonly Language[],
): readonly ChoiceCreationHole[] {
  const cardinality = exactChoiceCardinality(grant.count);
  const options = languageChoiceOptionsForSource(grant.source, knownLanguages);
  /* v8 ignore start -- @preserve -- Supported language-choice grants have a positive count no larger than their remaining language table. */
  if (
    cardinality === undefined ||
    choiceCardinalityMax(cardinality) > options.length
  ) {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(sourceUnitId, CLASS_FEATURE_LANGUAGE_CHOICE_KEY),
      cardinality,
      options,
    }),
  );
  /* v8 ignore start -- @preserve -- The admitted language grant produces a well-formed choice hole. */
  return hole === undefined ? [] : [hole];
  /* v8 ignore stop -- @preserve */
}

function languageChoiceOptionsForSource(
  source: Extract<
    EffectAtom,
    { readonly kind: "grant_language_choice" }
  >["source"],
  knownLanguages: readonly Language[],
): readonly CreationChoiceOption[] {
  return Match.value(source).pipe(
    Match.when("character_creation_language_tables", () =>
      characterCreationLanguageTableOptions({
        knownLanguages: new Set(knownLanguages),
      }),
    ),
    Match.exhaustive,
  );
}

function fixedPassiveGrantLanguages(
  grants: readonly EffectAtom[],
): readonly Language[] {
  return uniqueLanguages(
    grants.flatMap((grant) => {
      if (grant.kind !== "grant_language") {
        return [];
      }
      const language = languageFromSurfaceLanguageId(grant.languageId);
      return Result.isSuccess(language) ? [language.success] : [];
    }),
  );
}

function draftKnownLanguages(
  draft: CreationSelectionsInput,
  languageChoiceSourceUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
): readonly Language[] {
  const originLanguages =
    draft.selections.languages ??
    (["Common"] as const satisfies readonly [Language]);
  return uniqueLanguages([
    ...originLanguages,
    ...selectedClassFeatureLanguageChoices(
      draft.selections.choices,
      languageChoiceSourceUnitId,
    ),
    ...draftOwnedFixedClassFeatureLanguages(
      draft,
      languageChoiceSourceUnitId,
      unitLibrary,
    ),
  ]);
}

function draftOwnedFixedClassFeatureLanguages(
  draft: CreationSelectionsInput,
  languageChoiceSourceUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
): readonly Language[] {
  const progression = draft.selections.progression;
  if (progression == null) {
    return [];
  }

  return uniqueLanguages(
    progressionClassUnitIds(progression).flatMap((classUnitId) => {
      const unit = unitLibrary.getUnit(classUnitId);
      /* v8 ignore start -- @preserve -- Progression admission resolves every retained class id and parses its facts in this catalog. */
      if (Option.isNone(unit)) {
        return [];
      }
      const projection = projectCharacterDefinition(unit.value);
      if (projection.tag !== "readable" || projection.value.kind !== "class") {
        return [];
      }
      /* v8 ignore stop -- @preserve */

      return projection.value.facts.featureGrants
        .filter(
          (grant) =>
            grant.level <= classLevelForUnit(progression, classUnitId) &&
            grant.unitId !== languageChoiceSourceUnitId,
        )
        .flatMap((grant) =>
          fixedClassFeatureLanguages(grant.unitId, unitLibrary),
        );
    }),
  );
}

function fixedClassFeatureLanguages(
  featureUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
): readonly Language[] {
  const unit = unitLibrary.getUnit(featureUnitId);
  if (Option.isNone(unit)) {
    return [];
  }
  const feature = projectCharacterCreationFeature(unit.value);
  if (
    feature.tag !== "readable" ||
    feature.value.kind !== "class_feature" ||
    feature.value.facts.mechanics.family !== "passive"
  )
    return [];

  return fixedPassiveGrantLanguages(feature.value.facts.mechanics.grants);
}

function selectedClassFeatureLanguageChoices(
  choices: readonly CharacterChoiceSelection[],
  languageChoiceSourceUnitId: UnitRecord["id"],
): readonly Language[] {
  return uniqueLanguages(
    choices.flatMap((selection) => {
      if (
        selection.kind !== "unitChoice" ||
        selection.source.choiceKey !== CLASS_FEATURE_LANGUAGE_CHOICE_KEY
      ) {
        return [];
      }
      if (selection.source.unitId === languageChoiceSourceUnitId) {
        return [];
      }

      return selection.options.flatMap((option) => {
        const language = languageFromCreationChoiceOptionId(option.optionId);
        /* v8 ignore start -- @preserve -- Supported language selections retain only ids emitted by the language codec. */
        return Result.isSuccess(language) ? [language.success] : [];
        /* v8 ignore stop -- @preserve */
      });
    }),
  );
}

function expertiseGrantChoiceHole(
  sourceUnitId: UnitRecord["id"],
  count: number,
  skills: GrantExpertiseSkillSource,
  ownedSkillProficiencies: readonly Skill[],
  ownedSkillExpertise: readonly Skill[],
): readonly ChoiceCreationHole[] {
  const options = eligibleExpertiseSkills(
    skills,
    ownedSkillProficiencies,
    ownedSkillExpertise,
  ).map(skillOption);
  const cardinality = exactChoiceCardinality(count);
  if (
    cardinality === undefined ||
    choiceCardinalityMax(cardinality) > options.length
  ) {
    return [];
  }

  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(sourceUnitId, CLASS_FEATURE_PROFICIENCY_CHOICE_KEY),
      cardinality,
      options,
    }),
  );
  /* v8 ignore start -- @preserve -- The admitted expertise grant produces a well-formed choice hole. */
  return hole === undefined ? [] : [hole];
  /* v8 ignore stop -- @preserve */
}

export function eligibleExpertiseSkills(
  skills: GrantExpertiseSkillSource,
  ownedSkillProficiencies: readonly Skill[],
  ownedSkillExpertise: readonly Skill[] = [],
): readonly Skill[] {
  const uniqueOwnedExpertise = uniqueSkills(ownedSkillExpertise);
  const uniqueOwnedSkills = uniqueSkills(ownedSkillProficiencies).filter(
    (skill) => !uniqueOwnedExpertise.includes(skill),
  );
  return Match.value(skills).pipe(
    Match.when(
      { kind: "owned_skill_proficiencies_without_expertise" },
      () => uniqueOwnedSkills,
    ),
    Match.when(
      { kind: "listed_owned_skill_proficiencies_without_expertise" },
      (listed) =>
        uniqueOwnedSkills.filter((skill) => listed.skills.includes(skill)),
    ),
    Match.exhaustive,
  );
}

export function skillExpertiseFromChoiceSelections(
  choices: readonly CharacterChoiceSelection[],
  unitLibrary: CreationUnitCatalog,
  shouldIgnoreSelection: (
    selection: CharacterChoiceSelection,
  ) => boolean = doNotIgnoreSelection,
): readonly Skill[] {
  return uniqueSkills(
    choices.flatMap((selection) => {
      if (shouldIgnoreSelection(selection)) {
        return [];
      }
      if (
        grantExpertiseSkillSourceForSelection(selection, unitLibrary) ===
        undefined
      ) {
        return [];
      }

      return selection.options.flatMap((option) => {
        const skill = skillFromChoiceOptionId(option.optionId);
        return skill === undefined ? [] : [skill];
      });
    }),
  );
}

export function grantExpertiseSkillSourceForSelection(
  selection: CharacterChoiceSelection,
  unitLibrary: CreationUnitCatalog,
): GrantExpertiseSkillSource | undefined {
  if (selection.kind !== "unitChoice") {
    return undefined;
  }
  const feature = unitLibrary.getUnit(selection.source.unitId);
  if (Option.isNone(feature)) {
    return undefined;
  }
  const projection = projectCharacterCreationFeature(feature.value);
  if (
    projection.tag !== "readable" ||
    projection.value.kind !== "class_feature" ||
    projection.value.facts.mechanics.family !== "passive"
  )
    return undefined;

  const grant = projection.value.facts.mechanics.grants.find(
    (candidate): candidate is GrantExpertiseEffect =>
      candidate.kind === "grant_expertise",
  );
  return grant?.skills;
}

function skillFromChoiceOptionId(
  optionId: CreationChoiceOptionId,
): Skill | undefined {
  return SKILLS.find((candidate) => candidate === optionId);
}

function draftOwnedSkillProficiencies(
  draft: CreationSelectionsInput,
  unitLibrary: CreationUnitCatalog,
  shouldIgnoreSelection: (selection: CharacterChoiceSelection) => boolean,
): readonly Skill[] {
  const backgroundSkills =
    draft.selections.background == null
      ? []
      : backgroundSkillProficiencies(draft.selections.background, unitLibrary);
  const selectedSkills = skillProficienciesFromChoiceSelections(
    draft.selections.choices,
    (selection) =>
      shouldIgnoreSelection(selection) ||
      (selection.kind === "unitChoice" &&
        grantExpertiseSkillSourceForSelection(selection, unitLibrary) !==
          undefined),
  );

  return uniqueSkills([...backgroundSkills, ...selectedSkills]);
}

function draftOwnedToolProficiencies(
  draft: CreationSelectionsInput,
  unitLibrary: CreationUnitCatalog,
  shouldIgnoreSelection: (
    selection: CharacterChoiceSelection,
  ) => boolean = doNotIgnoreSelection,
): readonly ToolProficiencyId[] {
  return uniqueToolProficiencies([
    ...draftBackgroundToolProficiencies(draft),
    ...draftFixedClassToolProficiencies(draft, unitLibrary),
    ...toolProficienciesFromChoiceSelections(
      draft.selections.choices,
      shouldIgnoreSelection,
    ),
  ]);
}

function draftBackgroundToolProficiencies(
  draft: CreationSelectionsInput,
): readonly ToolProficiencyId[] {
  const backgroundUnitId = draft.selections.background;
  if (backgroundUnitId == null) {
    return [];
  }

  const selection = draft.selections.choices.find(
    (candidate) =>
      candidate.kind === "unitChoice" &&
      candidate.source.unitId === backgroundUnitId &&
      candidate.source.choiceKey === BACKGROUND_TOOL_CHOICE_KEY,
  );
  if (selection === undefined) {
    return [];
  }

  return uniqueToolProficiencies(
    toolProficiencyIdsFromDirectToolOptionIds(
      choiceSelectionOptionIds(selection),
    ),
  );
}

function draftFixedClassToolProficiencies(
  draft: CreationSelectionsInput,
  unitLibrary: CreationUnitCatalog,
): readonly ToolProficiencyId[] {
  const progression = draft.selections.progression;
  if (progression == null) {
    return [];
  }

  const startingUnitId = startingClassUnitId(progression);
  return uniqueToolProficiencies(
    progressionClassUnitIds(progression).flatMap((classUnitId) => {
      const unit = unitLibrary.getUnit(classUnitId);
      /* v8 ignore start -- @preserve -- Progression admission resolves every retained class id and parses its facts in this catalog. */
      if (Option.isNone(unit)) {
        return [];
      }
      const projection = projectCharacterDefinition(unit.value);
      if (projection.tag !== "readable" || projection.value.kind !== "class") {
        return [];
      }
      /* v8 ignore stop -- @preserve */

      const subjects =
        classUnitId === startingUnitId
          ? fixedClassToolProficiencySubjects(
              projection.value.facts.toolProficiencies,
            )
          : fixedProficiencySubjects(
              projection.value.facts.multiclassProficiencies,
            );
      return toolProficiencyIdsFromSubjects(subjects);
    }),
  );
}

export function skillProficienciesFromChoiceSelections(
  choices: readonly CharacterChoiceSelection[],
  shouldIgnoreSelection: (
    selection: CharacterChoiceSelection,
  ) => boolean = doNotIgnoreSelection,
): readonly Skill[] {
  return uniqueSkills(
    choices.flatMap((selection) =>
      shouldIgnoreSelection(selection)
        ? []
        : skillProficienciesFromChoiceSelection(selection),
    ),
  );
}

function skillProficienciesFromChoiceSelection(
  selection: CharacterChoiceSelection,
): readonly Skill[] {
  return selection.kind === "unitChoice"
    ? selection.options.flatMap((option) => {
        const skill = SKILLS.find((candidate) => candidate === option.optionId);
        return skill == null ? [] : [skill];
      })
    : [];
}

function toolProficienciesFromChoiceSelections(
  choices: readonly CharacterChoiceSelection[],
  shouldIgnoreSelection: (
    selection: CharacterChoiceSelection,
  ) => boolean = doNotIgnoreSelection,
): readonly ToolProficiencyId[] {
  return uniqueToolProficiencies(
    choices.flatMap((selection) =>
      shouldIgnoreSelection(selection)
        ? []
        : toolProficienciesFromChoiceSelection(selection),
    ),
  );
}

function toolProficienciesFromChoiceSelection(
  selection: CharacterChoiceSelection,
): readonly ToolProficiencyId[] {
  if (selection.kind !== "unitChoice") {
    return [];
  }

  return toolProficiencyIdsFromProficiencyChoiceOptionIds(
    selection.options.map((option) => option.optionId),
  );
}

function backgroundSkillProficiencies(
  backgroundUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
): readonly Skill[] {
  const backgroundUnit = unitLibrary.getUnit(backgroundUnitId);
  /* v8 ignore start -- @preserve -- Background proficiency projection receives the admitted selected background from this catalog. */
  if (Option.isNone(backgroundUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(backgroundUnit.value);
  return projection.tag === "readable" && projection.value.kind === "background"
    ? projection.value.facts.skillProficiencies
    : [];
  /* v8 ignore stop -- @preserve */
}

function uniqueSkills(skills: readonly Skill[]): readonly Skill[] {
  return skills.filter((skill, index) => skills.indexOf(skill) === index);
}

function uniqueToolProficiencies(
  toolIds: readonly ToolProficiencyId[],
): readonly ToolProficiencyId[] {
  return toolIds.filter(
    (toolId, index) =>
      toolIds.findIndex((candidate) => candidate === toolId) === index,
  );
}

function uniqueUnitIds(
  unitIds: readonly UnitRecord["id"][],
): readonly UnitRecord["id"][] {
  return unitIds.filter((unitId, index) => unitIds.indexOf(unitId) === index);
}

function uniqueLanguages(languages: readonly Language[]): readonly Language[] {
  return [...new Set(languages)];
}

function fixedClassToolProficiencySubjects(
  proficiency: ReadableClassCreationFacts["toolProficiencies"],
): readonly ProficiencyGrantSubject[] {
  return proficiency.kind === "fixed" ? proficiency.proficiencies : [];
}

function fixedProficiencySubjects(
  proficiency: ProficiencyGrant,
): readonly ProficiencyGrantSubject[] {
  if (proficiency.kind === "fixed") {
    return proficiency.proficiencies;
  }
  if (proficiency.kind === "mixed") {
    return proficiency.fixed;
  }
  if (proficiency.kind === "mixed_choices") {
    return proficiency.fixed;
  }
  return [];
}

function projectClassFeatureFacts(
  unitLibrary: CreationUnitCatalog,
  featureUnitId: UnitRecord["id"],
): CharacterCreationClassFeatureFacts | undefined {
  const feature = unitLibrary.getUnit(featureUnitId);
  /* v8 ignore start -- @preserve -- Feature grants in admitted class facts reference installed class-feature Units. */
  if (Option.isNone(feature)) {
    return undefined;
  }
  const projection = projectCharacterCreationFeature(feature.value);
  if (
    projection.tag !== "readable" ||
    projection.value.kind !== "class_feature"
  ) {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */

  return projection.value.facts;
}

function requireOriginFeat(
  unitLibrary: CreationUnitCatalog,
  featUnitId: UnitRecord["id"],
): CharacterCreationFeatFacts | undefined {
  const feat = unitLibrary.getUnit(featUnitId);
  /* v8 ignore start -- @preserve -- Origin-feat grants in admitted creation facts reference installed Origin feat Units. */
  if (Option.isNone(feat)) {
    return undefined;
  }
  const projection = projectCharacterCreationFeature(feat.value);
  if (
    projection.tag !== "readable" ||
    projection.value.kind !== "feat" ||
    projection.value.facts.category !== "origin"
  )
    return undefined;
  /* v8 ignore stop -- @preserve */

  return projection.value.facts;
}

function featGrantFeatureHoleSource(
  featureUnitId: UnitRecord["id"],
  grant: Extract<EffectAtom, { readonly kind: "grant_feat" }>,
  unitLibrary: CreationUnitCatalog,
  input: {
    readonly featChoiceKey?: UnitChoiceKey;
    readonly characterLevel?: number;
    readonly excludedMagicInitiateSpellLists: readonly ClassSpellListName[];
  },
): ChoiceCreationHole | undefined {
  const categories = grantedFeatCategories(grant, input.characterLevel);
  const options = unitLibrary
    .listUnits()
    .filter(
      (unit): unit is AuthoredUnitFactsOf<"feat"> =>
        unit.kind === "feat" &&
        categories.includes(unit.category) &&
        !magicInitiateFeatUsesAnySpellList(
          unit,
          input.excludedMagicInitiateSpellLists,
        ),
    )
    .map(unitOption);

  return requireChoiceCreationHole(
    choiceHole({
      source: unitSource(
        featureUnitId,
        input.featChoiceKey ?? CLASS_FEATURE_FEAT_CHOICE_KEY,
      ),
      cardinality: EXACTLY_ONE_CHOICE,
      options,
    }),
  );
}

/**
 * The feat categories a grant offers. "Another feat of your choice for which you
 * qualify" includes an Epic Boon from character level 19.
 */
function grantedFeatCategories(
  grant: Extract<EffectAtom, { readonly kind: "grant_feat" }>,
  characterLevel = 1,
): readonly FeatRecord["category"][] {
  const categories = "category" in grant ? [grant.category] : grant.categories;
  return grant.openFallback === "any_qualifying_feat" &&
    characterLevel >= EPIC_BOON_CHARACTER_LEVEL
    ? [...categories, "epic_boon"]
    : categories;
}

export function isFeatHole({ source }: ChoiceCreationHole): boolean {
  return (
    source.tag === "unitChoice" &&
    source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY
  );
}

/** A feat that can be taken only once isn't offered again. */
export function withoutOwnedFeats(
  hole: ChoiceCreationHole,
  owned: ReadonlySet<UnitRecord["id"]>,
  unitLibrary: CreationUnitCatalog,
): ChoiceCreationHole {
  if (!isFeatHole(hole)) return hole;
  return {
    ...hole,
    options: hole.options.filter(({ unitRef }) => {
      if (unitRef === undefined || !owned.has(unitRef.unitId)) return true;
      const feat = Option.getOrUndefined(unitLibrary.getUnit(unitRef.unitId));
      return feat?.kind === "feat" && feat.repeatable === true;
    }),
  };
}

/** A class feature's open choice, without the feats that the draft's other choices take. */
function unselectedClassFeatureChoiceHole(
  draft: CreationSelectionsInput,
  hole: ChoiceCreationHole,
  unitLibrary: CreationUnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): readonly CreationHole[] {
  const otherFeats = draft.selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY &&
    holeIdForSource(selection.source) !== hole.holeId
      ? selection.options.flatMap(({ unitRef }) =>
          unitRef === undefined ? [] : [unitRef.unitId],
        )
      : [],
  );
  return unselectedUnitChoiceHole(
    draft,
    withoutOwnedFeats(hole, new Set(otherFeats), unitLibrary),
    supportProfile,
  );
}

function backgroundOriginFeatUnitIds(
  draft: CreationSelectionsInput,
  unitLibrary: CreationUnitCatalog,
): readonly UnitRecord["id"][] {
  const backgroundUnitId = draft.selections.background;
  if (backgroundUnitId == null) return [];
  const background = unitLibrary.getUnit(backgroundUnitId);
  if (Option.isNone(background)) return [];
  const projection = projectCharacterDefinition(background.value);
  return projection.tag === "readable" && projection.value.kind === "background"
    ? [projection.value.facts.originFeatId]
    : [];
}

export function magicInitiateSpellListsForUnitIds(
  unitIds: readonly UnitRecord["id"][],
  unitLibrary: CreationUnitCatalog,
): readonly ClassSpellListName[] {
  return unitIds.flatMap((unitId) => {
    const unit = unitLibrary.getUnit(unitId);
    if (Option.isNone(unit)) return [];
    const facts = readMagicInitiateSpellAccessSourceFacts(unit.value);
    if (facts.tag !== "readable") return [];
    return classSpellListForClassName({
      className: facts.value.spellList,
      unitLibrary,
    }) === undefined
      ? []
      : [facts.value.spellList];
  });
}

function magicInitiateFeatUsesAnySpellList(
  feat: AuthoredUnitFactsOf<"feat">,
  spellLists: readonly ClassSpellListName[],
): boolean {
  const facts = readMagicInitiateSpellAccessSourceFacts(feat);
  return facts.tag === "readable" && spellLists.includes(facts.value.spellList);
}

export function proficiencyGrantChoiceHoles(
  sourceUnitId: UnitRecord["id"],
  proficiency: ProficiencyGrant,
  ownedSkillProficiencies: readonly Skill[] = [],
  ownedToolProficiencies: readonly ToolProficiencyId[] = [],
  defaultChoiceKey: UnitChoiceKey = CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
): readonly ChoiceCreationHole[] {
  if (proficiency.kind === "choice") {
    return proficiencyGrantChoiceHole(
      sourceUnitId,
      defaultChoiceKey,
      proficiency.count,
      proficiency.options,
      ownedSkillProficiencies,
      ownedToolProficiencies,
    );
  }
  if (proficiency.kind === "mixed") {
    return proficiencyGrantChoiceHole(
      sourceUnitId,
      proficiency.choice.choiceKey,
      proficiency.choice.count,
      proficiency.choice.options,
      ownedSkillProficiencies,
      ownedToolProficiencies,
    );
  }
  if (proficiency.kind === "mixed_choices") {
    return proficiency.choices.flatMap((choice) =>
      proficiencyGrantChoiceHole(
        sourceUnitId,
        choice.choiceKey,
        choice.count,
        choice.options,
        ownedSkillProficiencies,
        ownedToolProficiencies,
      ),
    );
  }

  return [];
}

function proficiencyGrantChoiceHole(
  sourceUnitId: UnitRecord["id"],
  choiceKeyText: string,
  count: number,
  subjects: readonly ProficiencyGrantSubject[],
  ownedSkillProficiencies: readonly Skill[],
  ownedToolProficiencies: readonly ToolProficiencyId[],
): readonly ChoiceCreationHole[] {
  const choiceKey = unitChoiceKey(choiceKeyText);
  /* v8 ignore start -- @preserve -- Supported authored proficiency grants carry a canonical nonempty choice key and feasible positive count. */
  if (Result.isFailure(choiceKey)) {
    return [];
  }
  const ownedSkills = uniqueSkills(ownedSkillProficiencies);
  const ownedTools = new Set(
    uniqueToolProficiencies(ownedToolProficiencies).map(String),
  );
  const options = subjects.flatMap((subject) =>
    subject.kind === "skill" && ownedSkills.includes(subject.skill)
      ? []
      : proficiencyGrantSubjectOptions(subject).filter((option) => {
          const optionToolIds =
            toolProficiencyIdsFromProficiencyChoiceOptionIds([option.optionId]);
          return !optionToolIds.some((toolId) =>
            ownedTools.has(String(toolId)),
          );
        }),
  );
  const cardinality = exactChoiceCardinality(count);
  if (
    cardinality === undefined ||
    choiceCardinalityMax(cardinality) > options.length
  ) {
    return [];
  }
  /* v8 ignore stop -- @preserve */

  const hole = requireChoiceCreationHole(
    choiceHole({
      source: unitSource(sourceUnitId, choiceKey.success),
      cardinality,
      options,
    }),
  );
  /* v8 ignore start -- @preserve -- The admitted proficiency grant produces a well-formed choice hole. */
  return hole === undefined ? [] : [hole];
  /* v8 ignore stop -- @preserve */
}

export function abilityScoreIncreaseOptions(
  feat: AuthoredUnitFactsOf<"feat"> & {
    readonly abilityScoreIncreaseChoice: NonNullable<
      FeatRecord["abilityScoreIncreaseChoice"]
    >;
  },
): readonly CreationChoiceOption[] {
  return abilityScoreIncreaseChoiceOptions(feat.abilityScoreIncreaseChoice);
}

export function selectedFeatAbilityScoreIncreaseOptions(
  unit: AuthoredUnitFacts,
): readonly CreationChoiceOption[] {
  const projection = projectCharacterCreationFeature(unit);
  return projection.tag === "readable" &&
    projection.value.kind === "feat" &&
    projection.value.facts.abilityScoreIncreaseChoice != null
    ? abilityScoreIncreaseChoiceOptions(
        projection.value.facts.abilityScoreIncreaseChoice,
      )
    : [];
}

function weaponMasteryFeatureHoleSource(
  featureUnitId: UnitRecord["id"],
  unitLibrary: CreationUnitCatalog,
  input: { readonly classLevel?: number },
): ChoiceCreationHole | undefined {
  const profile = weaponMasteryChoiceProfileForFeature({
    featureUnitId,
    unitLibrary,
  });
  /* v8 ignore start -- @preserve -- An admitted Weapon Mastery choice feature has a profile covering its supported class level. */
  if (profile === undefined) {
    return undefined;
  }

  const projectedProfile =
    input.classLevel === undefined
      ? Option.some(profile)
      : weaponMasteryChoiceProfileForClassLevel(profile, input.classLevel);
  if (Option.isNone(projectedProfile)) return undefined;
  /* v8 ignore stop -- @preserve */
  const options = projectedProfile.value.eligibleWeapons.map(unitOption);

  return requireChoiceCreationHole(
    choiceHole({
      source: unitSource(featureUnitId, WEAPON_MASTERY_OPTIONS_CHOICE_KEY),
      cardinality: exactChoiceCardinality(projectedProfile.value.choiceCount),
      options,
    }),
  );
}

function requireChoiceCreationHole(
  hole: CreationHole | undefined,
): ChoiceCreationHole | undefined {
  /* v8 ignore start -- @preserve -- Call sites construct a choice hole immediately before narrowing it with this helper. */
  if (hole?.kind !== "choice") {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */

  return hole;
}

export function draftHole(
  path: (typeof INITIAL_CHARACTER_DRAFT_PATHS)[number],
  unitLibrary: CreationUnitCatalog,
  _draft?: CreationSelectionsInput,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): CreationHole | undefined {
  return Match.value(path).pipe(
    Match.when(INITIAL_PROGRESSION_DRAFT_PATH, () =>
      initialProgressionHole(unitLibrary, supportProfile),
    ),
    Match.when("draft.background", () =>
      choiceHole({
        source: draftSource("draft.background"),
        cardinality: EXACTLY_ONE_CHOICE,
        options: unitLibrary
          .listUnits()
          .filter((unit) => unit.kind === "background")
          .map(unitOption),
      }),
    ),
    Match.when("draft.species", () =>
      choiceHole({
        source: draftSource("draft.species"),
        cardinality: EXACTLY_ONE_CHOICE,
        options: unitLibrary
          .listUnits()
          .filter((unit) => unit.kind === "species")
          .map(unitOption),
      }),
    ),
    Match.when("draft.speciesSize", () =>
      speciesSizeDraftHole("draft.speciesSize", unitLibrary, _draft),
    ),
    Match.when("draft.draconicAncestry", () =>
      draconicAncestryDraftHole("draft.draconicAncestry", unitLibrary, _draft),
    ),
    Match.when("draft.abilityScoreGeneration", abilityScoreGenerationDraftHole),
    Match.when("draft.languages", () =>
      choiceHole({
        source: draftSource("draft.languages"),
        cardinality: exactChoiceCardinality(2),
        options: STANDARD_LANGUAGES.filter(
          (language): language is SelectableStandardLanguage =>
            language !== "Common",
        ).map((language) => ({
          optionId: creationChoiceOptionId(language),
          label: language,
        })),
      }),
    ),
    Match.when("draft.alignment", () =>
      choiceHole({
        source: draftSource("draft.alignment"),
        cardinality: EXACTLY_ONE_CHOICE,
        options: ALIGNMENT_CHOICES.map((alignment) => ({
          optionId: creationChoiceOptionId(alignmentOptionId(alignment)),
          label: alignmentLabel(alignment),
        })),
      }),
    ),
    Match.exhaustive,
  );
}

function abilityScoreGenerationDraftHole(): Extract<
  CreationHole,
  { readonly kind: "abilityScores" }
> {
  return {
    kind: "abilityScores",
    holeId: creationHoleId("cc:draft:draft.abilityScoreGeneration"),
    source: draftSource("draft.abilityScoreGeneration"),
    methods: SUPPORTED_ABILITY_SCORE_METHODS,
  };
}

function speciesSizeDraftHole(
  path: "draft.speciesSize",
  unitLibrary: CreationUnitCatalog,
  draft: CreationSelectionsInput | undefined,
): CreationHole | undefined {
  const speciesId = draft?.selections.species;
  if (speciesId === undefined) return undefined;
  const unit = unitLibrary.getUnit(speciesId);
  /* v8 ignore start -- @preserve -- A retained species id was selected from this catalog before dependent size-hole discovery. */
  if (Option.isNone(unit)) return undefined;
  /* v8 ignore stop -- @preserve */
  const projection = projectCharacterDefinition(unit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "species") {
    return undefined;
  }
  if (projection.value.facts.size.kind !== "choice") return undefined;
  return choiceHole({
    source: draftSource(path),
    cardinality: EXACTLY_ONE_CHOICE,
    options: projection.value.facts.size.options.map(speciesSizeOption),
  });
}

function draconicAncestryDraftHole(
  path: "draft.draconicAncestry",
  unitLibrary: CreationUnitCatalog,
  draft: CreationSelectionsInput | undefined,
): CreationHole | undefined {
  const speciesId = draft?.selections.species;
  if (speciesId === undefined) return undefined;
  const unit = unitLibrary.getUnit(speciesId);
  /* v8 ignore start -- @preserve -- A retained species id was selected from this catalog before ancestry-hole discovery. */
  if (Option.isNone(unit)) return undefined;
  /* v8 ignore stop -- @preserve */
  const projection = projectCharacterDefinition(unit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "species") {
    return undefined;
  }
  const source = draconicAncestryDamageTypeSource(projection.value.facts);
  if (source === undefined) return undefined;
  return choiceHole({
    source: draftSource(path),
    cardinality: EXACTLY_ONE_CHOICE,
    options: source.options.map(draconicAncestryOption),
  });
}

function speciesSizeOption(size: Extract<Size, "medium" | "small">) {
  return {
    optionId: creationChoiceOptionId(size),
    label: size === "medium" ? "Medium" : "Small",
  };
}

function draconicAncestryDamageTypeSource(
  facts: ReadableSpeciesCreationFacts,
): DragonbornSpeciesRecord["draconicAncestry"]["damageType"] | undefined {
  return "draconicAncestry" in facts
    ? facts.draconicAncestry.damageType
    : undefined;
}

function draconicAncestryOption(
  option: DragonbornSpeciesRecord["draconicAncestry"]["damageType"]["options"][number],
) {
  return {
    optionId: creationChoiceOptionId(option.id),
    label: option.displayName,
  };
}

function initialProgressionHole(
  unitLibrary: CreationUnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): ProgressionCreationHole {
  const classUnits = unitLibrary
    .listUnits()
    .filter((unit) => unit.kind === "class");
  const catalogClassIds = new Set(classUnits.map((unit) => unit.id));
  const capabilities = {
    classLevelFrontiers:
      supportProfile.progressionCapabilities.classLevelFrontiers.filter(
        (frontier) => catalogClassIds.has(frontier.classUnitId),
      ),
  };
  const classIds = new Set(
    capabilities.classLevelFrontiers.map((frontier) => frontier.classUnitId),
  );

  const source = draftSource(INITIAL_PROGRESSION_DRAFT_PATH);
  return {
    kind: "progression",
    holeId: holeIdForSource(source),
    source,
    capabilities,
    classes: classUnits
      .filter((unit) => classIds.has(unit.id))
      .map((unit) => ({
        classUnitId: classUnitId(unit.id),
        label: unit.name,
        hitPointDie: unit.hitPointDie,
      })),
  };
}
