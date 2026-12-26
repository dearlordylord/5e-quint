import type {
  CharacterCreationChoiceDecision,
  CharacterCreationDecisionIssue,
  CharacterCreationDecisions,
} from "./character-development-types.ts";
import { decodeCharacterBuildSpeciesChoiceFacts } from "./oracle-facts.ts";
import {
  resolveFeatSelectionScoreSequence,
  type FeatScoreSelection,
} from "./feat-selection-score-sequence.ts";
// KERNEL-COVERAGE: runtime-owner CREATION.FEATURE.PROFICIENCY_CHOICE
// KERNEL-COVERAGE: runtime-owner CREATION.MULTICLASS.PREREQUISITE_ADMISSION
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.class-feature-proficiency-choice
// KERNEL-COVERAGE: runtime-owner CREATION.FEAT_GRANT_OCCURRENCE.CHOICE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.feat-grant-occurrences
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.ranger-tireless
import {
  selectedPreparedSpellAccess,
  CHOSEN_PREPARED_SPELL_ACCESS_CHOICE_KEY,
} from "./chosen-prepared-spell-access.ts";
// KERNEL-COVERAGE: runtime-owner CREATION.CLASS_FEATURE_FEAT.CHOICE_FINALIZATION CREATION.WEAPON_MASTERY.CHOICE_FINALIZATION CREATION.WIZARD_SPELLBOOK_LEARNING.CHOICE_FINALIZATION CREATION.MAGIC_INITIATE.CHOICE_FINALIZATION
// KERNEL-COVERAGE: runtime-owner CREATION.SPELL_ACCESS.PACT_MAGIC_PROGRESSION CREATION.ELDRITCH_INVOCATION.CHOICE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner CREATION.CLASS_FEATURE_OPTION.PROJECTION CREATION.SKILL_EXPERTISE.CHOICE_FINALIZATION
// KERNEL-COVERAGE: runtime-owner CREATION.CLASS_FEATURE_RESOURCE.PROJECTION
// KERNEL-COVERAGE: runtime-owner CREATION.DRAFT.FILL_BATCH_SLICE_REPLAY
// KERNEL-COVERAGE: runtime-owner SHEET.HIT_POINTS.MAXIMUM_DERIVATION
// KERNEL-COVERAGE: runtime-owner CHARACTER.LIFECYCLE.LAYER_PROJECTION
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-prepared-spell-access
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.grappler-general-feat character-creation.wizard-spellbook-learning-choice character-creation.origin-feat-proficiency-choice character-creation.species-trait-proficiency-choice character-creation.species-origin-feat-choice character-creation.species-origin-feat-proficiency-choice
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.hit-point-maximum-projection unit-feature.hunters-prey character-creation.species-lineage-choice
// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.species-ancestry-benefit-choice
import {
  CHARACTER_CLASS_LEVELS,
  unitId as authoredUnitId,
  type CharacterClassLevel,
} from "@dnd/shared/game-facts";
import { Array as EffectArray, Result, Match, Option } from "effect";
import { isValidAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import { traverseValidation } from "@dnd/shared/validation";
import { zeroHitPointReplacementUnitProfile } from "@dnd/shared-algebras/zero-hit-point-replacement-algebra";
import {
  NonNegativeInteger,
  PositiveInteger,
  abilityScore,
  hp,
} from "@dnd/shared/types";
import {
  MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS,
  readMagicInitiateSpellAccessSourceFacts,
  type SurfaceReadIssue,
  type UnitReaderResult,
} from "@dnd/surface/surface/character-creation-readers";
import {
  d20TestFeatureDieOwnUse,
  shortRestExhaustionActivation,
} from "@dnd/surface/surface/mechanics-admission";
import {
  classFeatureAcquisitionOptionPassiveGrants,
  SKILLS,
} from "@dnd/surface/surface/types";
import type {
  Ability,
  ArmorTrainingCategory,
  ClassFeatureRecord,
  DiceExpr,
  DiceExprDelta,
  ProficiencyGrant,
  ProficiencyGrantSubject,
  Skill,
  StartingEquipmentChoice,
  EffectAtom,
  SpeciesAncestryBenefitChoiceMechanics,
  SpeciesLineageChoiceMechanics,
  PassiveMechanics,
  DragonbornSpeciesRecord,
  UnitRecord,
  WizardSpellcastingCreation,
} from "@dnd/surface/surface/types";
import {
  discoverCreationHoles,
  originFeatGrantChoiceHoles,
  passiveGrantChoiceHoles,
  selectedClassFeatureAcquisitionGrantChoiceHoles,
  speciesAncestryBenefitChoiceHoles,
  speciesLineageChoiceHoles,
  magicInitiateSpellListsForUnitIds,
} from "./discovery.ts";
import { characterBuildSpeciesOriginFeatUnitIds } from "./magic-initiate-spell-access.ts";
import { type CharacterProgression } from "./character-progression-algebra.ts";
import {
  classLevelForUnit,
  computeTotalLevel,
  progressionClassUnitIds,
  progressionClassLevels,
  constitutionModifierAtGainAboveCurrentMessage,
  constitutionModifierAtGainBelowEarlierMessage,
  constitutionModifiersAtGainAboveCurrent,
  constitutionModifiersAtGainBelowEarlier,
  startingClassUnitId,
  type CharacterBuildProgression,
  type HigherLevelClassHitPointRule,
  rolledHitDieResultAboveHitDie,
  rolledHitDieResultAboveHitDieMessage,
} from "./character-progression-types.ts";
import {
  multiclassPrerequisiteShortfall,
  multiclassPrerequisiteShortfallMessage,
} from "./multiclass-prerequisites.ts";
import { spellcastingSlotPoolForProgression } from "./multiclass-spell-slots.ts";
import {
  backgroundToolChoiceSpec,
  classFeatureGrantChoiceHoles,
  classFeatureOccurrenceLevels,
  classSpellcastingChoiceHoles,
  isClassFeatureProficiencySelectionForGrant,
  choiceOptionIdsFitHole,
  choiceSelectionOptionIds,
  choiceSelectionMatchesHole,
  doNotIgnoreSelection,
  eligibleExpertiseSkills,
  grantExpertiseSkillSourceForSelection,
  sameCreationHoleSource,
  selectedFeatAbilityScoreIncreaseOptions,
  skillExpertiseFromChoiceSelections,
  skillProficienciesFromChoiceSelections,
  startingEquipmentChoiceHole,
  startingEquipmentUnitIds,
} from "./discovery.ts";
import {
  projectCharacterDefinition,
  type CharacterDefinitionBackgroundFacts,
  type CharacterDefinitionClassFacts,
  type CharacterDefinitionProjection,
  type CharacterDefinitionSpeciesFacts,
} from "./character-definition-projection.ts";
import {
  projectCharacterCreationClassFeatureSources,
  projectCharacterCreationFeature,
  type CharacterCreationClassFeatureFacts,
  type CharacterCreationSpeciesTraitFacts,
} from "./character-feature-projection.ts";
import { characterBuildAbilityScoresInEffect } from "./character-build-worn-items.ts";
import {
  characterBuildClassFeatureOwner,
  characterBuildClassFeatureOwnerLevel,
} from "./class-feature-facts.ts";
import {
  decodeAbilityScoreIncreaseOptionId,
  decodeProficiencyGrantSubjectOptionId,
  parseToolProficiencyId,
  proficiencyGrantSubjectOptionId,
  proficiencyGrantSubjectOptions,
  toolProficiencyIdsFromDirectToolOptionIds,
  toolProficiencyIdsFromProficiencyChoiceOptionIds,
  toolProficiencyIdsFromSubjects,
  type AbilityScoreIncreaseDeltaWithCap,
  type ChoiceOptionCodecIssue,
  type ParsedProficiencyGrantSubject,
} from "./choice-option-codecs.ts";
import {
  choiceHole,
  loadoutSource,
  selectedChoiceOption,
  skillOption,
  unitSource,
} from "./hole-factories.ts";
import {
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  BACKGROUND_TOOL_CHOICE_KEY,
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  CLASS_EQUIPMENT_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
  EXACTLY_ONE_CHOICE,
  MULTICLASS_PROFICIENCY_CHOICE_KEYS,
  ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY,
  ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY,
  SPECIES_ORIGIN_FEAT_CHOICE_KEY,
  SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
  SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
  WIZARD_CANTRIP_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
  HUNTERS_PREY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  chosenWarlockCantripIds,
  eldritchInvocationSelectionIssue,
  knownWarlockCantripIds,
  selectedEldritchInvocationFeatures,
} from "./eldritch-invocations.ts";
import { classLevelChoiceCountAtLevel } from "./class-level-scaling.ts";
import {
  availableSpellSlotLevels,
  classSpellcastingCreationAtLevel,
  isListPreparedSpellcastingCreation,
  isPactMagicSpellcastingCreation,
  isWizardSpellcastingCreation,
  type ReadableClassSpellcasting,
} from "./class-spellcasting.ts";
import { preparedSpellsFitListExpansions } from "./prepared-spell-list-expansion.ts";
import {
  languageFromCreationChoiceOptionId,
  languageFromSurfaceLanguageId,
} from "./language-codecs.ts";
import {
  CHARACTER_CREATION_SUPPORT_PROFILE,
  isSupportedProgression,
  supportedBackgroundUnitIds,
  supportedLoadoutChoiceForSource,
  supportedLoadoutChoices,
  supportedPurchasableEquipmentUnitIdsForClass,
  finalizableSpeciesUnitIds,
  speciesUnitIdsWithSupportedTraitChoices,
  supportsCharacterBuildResourceUnitId,
  unitRefsForSupportedSelectedUnitChoice,
  type CharacterCreationSupportProfile,
} from "./support-gates.ts";
import {
  characterEquipmentItemId,
  characterEquipmentItemSourceFromId,
  characterEquipmentItemUnitId,
  characterEquipmentItemUnitIdFromLoadoutEquipmentUnitId,
  creationChoiceOptionId,
  choiceCardinalityBounds,
  exactChoiceCardinality,
  copperPieceAmount,
  hitDieSize,
  hitDieTotal,
  nonEmptyReadonlyArray,
  isCopperPieceAmount,
  loadoutSourceKey,
  isCharacterBuildToolProficiencyId,
  sorcererMetamagicOptionId,
  unitChoiceKey,
  unitChoiceSourceKey,
  type AbilityScoreAssignment,
  type BackgroundAbilityScoreIncreaseSelection,
  type CharacterBuild,
  type CharacterBuildProjection,
  type CharacterBuildOwnedEquipmentItem,
  type CharacterBuildEquipment,
  type CharacterEquipmentItemSlot,
  type CharacterBuildClassFeatureLanguage,
  type CharacterBuildSpeciesChoiceFacts,
  type CharacterBuildSpeciesLineageId,
  type CharacterBuildSpeciesLineageSpellcastingAbility,
  type CharacterBuildFeature,
  type CharacterBuildMagicInitiateSpellAccess,
  type MagicInitiateSpellcastingAbility,
  type CharacterBuildHitPoints,
  type CharacterBuildLoadout,
  type CharacterBuildProficiencies,
  type CharacterBuildProficiencyChoiceSubject,
  type CharacterBuildProjectionCause,
  type CharacterBuildProjectionIssue,
  type CopperPieceAmount,
  type CharacterBuildResource,
  type CharacterBuildPactMagicSlotPool,
  type CharacterBuildSpellcasting,
  type CharacterBuildSpellcastingSource,
  type CharacterBuildSpellSlotCapacity,
  type CreationChoiceOption,
  type CreationChoiceOptionDecodeCause,
  type CreationChoiceOptionId,
  type CharacterChoiceSelection,
  type ChoiceCreationHole,
  type CreationHole,
  type CharacterDraft,
  type CreationFinalizationIssue,
  type CreationFinalizationIllegalCause,
  type CreationFinalizationResult,
  type CreationFinalizationLookupUnitRole,
  type CreationFinalizationReadableUnitRole,
  type CreationFinalizationUnsupportedCause,
  type FinalizedCharacterSelections,
  type NonEmptyReadonlyArray,
  type ToolProficiencyId,
  type UnitCatalog,
  type LoadoutEquipmentUnitId,
  type LoadoutSource,
  type LoadoutSourceKey,
  type UnitChoiceSourceKey,
  type UnitChoiceSource,
  type UnitChoiceKey,
  type UnitRef,
  type UnitRefSelectedOption,
} from "./types.ts";

type UnitChoiceCreationHole = ChoiceCreationHole & {
  readonly source: UnitChoiceSource;
};

type LoadoutCreationHole = ChoiceCreationHole & {
  readonly source: Extract<ChoiceCreationHole["source"], { tag: "loadout" }>;
};

type UnitChoiceSelection = Extract<
  CharacterChoiceSelection,
  { readonly kind: "unitChoice" }
>;

type LoadoutChoiceSelection = Extract<
  CharacterChoiceSelection,
  { readonly kind: "loadout" }
>;
type ModifyRollNumericGrant = Extract<
  EffectAtom,
  { readonly kind: "modify_roll_numeric" }
>;
type FixedModifyRollAbilityFilter = Extract<
  NonNullable<ModifyRollNumericGrant["abilityFilter"]>,
  readonly Ability[]
>;

const BACKGROUND_ABILITY_SCORE_INCREASE_MAX_SCORE = 20;

type BackgroundAbilityScoreIncreaseDelta = {
  readonly ability: Ability;
  readonly increase: number;
};

type ClassCreationFacts = CharacterDefinitionClassFacts;
type SpeciesCreationFacts = CharacterDefinitionSpeciesFacts;

type ClassFactsByUnitId = ReadonlyMap<UnitRecord["id"], ClassCreationFacts>;
type FinalizationIssues = NonEmptyReadonlyArray<CreationFinalizationIssue>;
type ProjectionIssues = NonEmptyReadonlyArray<CharacterBuildProjectionIssue>;
type HitPointMaximumDelta = Extract<
  EffectAtom,
  { readonly kind: "modify_max_hp" }
>["delta"];

export function finalizeCharacterDraft(input: {
  readonly draft: CharacterDraft;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): CreationFinalizationResult {
  const supportProfile =
    input.supportProfile ?? CHARACTER_CREATION_SUPPORT_PROFILE;
  const openHoles = openFinalizationHoles({ ...input, supportProfile });
  if (openHoles != null) {
    return {
      tag: "incomplete",
      holes: openHoles,
    };
  }

  const selections = finalizedSelectionsAfterHoleClosure(input.draft);
  /* v8 ignore start -- @preserve -- No open holes plus a parsed CharacterDraft necessarily produces FinalizedCharacterSelections. */
  if (selections == null) {
    return {
      tag: "invalid",
      issues: [illegalFinalizationIssue({ tag: "draftIncomplete" })],
    };
  }
  /* v8 ignore stop -- @preserve */

  const build = finalizeCompleteSelections({
    selections,
    unitLibrary: input.unitLibrary,
    supportProfile,
  });
  if (Result.isFailure(build)) {
    return { tag: "invalid", issues: build.failure };
  }

  return { tag: "ready", build: build.success };
}

export function finalizeCharacterDecisions(input: {
  readonly decisions: CharacterCreationDecisions;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterBuild, CharacterCreationDecisionIssue> {
  const { decisions, unitLibrary } = input;
  const supportProfile =
    input.supportProfile ?? CHARACTER_CREATION_SUPPORT_PROFILE;
  return Result.flatMap(
    projectCreationChoiceDecisions(decisions, unitLibrary, supportProfile),
    (
      selections,
    ): Result.Result<CharacterBuild, CharacterCreationDecisionIssue> => {
      const missing = openFinalizationHoles({
        draft: { selections },
        unitLibrary,
        supportProfile,
      });
      if (missing !== undefined) {
        return Result.fail({
          tag: "missingCreationChoices",
          sources: EffectArray.map(missing, (hole) => hole.source),
        });
      }
      return Result.mapError(
        finalizeCompleteSelections({ selections, unitLibrary, supportProfile }),
        (issues) => ({ tag: "invalidCreation", issues }),
      );
    },
  );
}

function projectCreationChoiceDecisions(
  decisions: CharacterCreationDecisions,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): Result.Result<FinalizedCharacterSelections, CharacterCreationDecisionIssue> {
  const issue = creationDecisionSupportIssue(
    decisions,
    unitLibrary,
    supportProfile,
  );
  if (issue !== undefined) return Result.fail(issue);

  const choices = new Map<number, CharacterChoiceSelection>();
  const selectedChoices = () =>
    decisions.choices.flatMap((_, index) => {
      const selected = choices.get(index);
      return selected === undefined ? [] : [selected];
    });
  while (choices.size < decisions.choices.length) {
    const selections = { ...decisions, choices: selectedChoices() };
    const context = finalizedChoiceSupportContext(
      selections,
      unitLibrary,
      supportProfile,
    );
    if (context === undefined) {
      return Result.fail({
        tag: "invalidCreation",
        issues: nonEmptyReadonlyArray(
          executableSupportIssues(selections, unitLibrary, supportProfile),
        ) ?? [unsupportedFinalizationIssue({ tag: "unsupportedChoices" })],
      });
    }
    const previousSize = choices.size;
    decisions.choices.forEach((decision, index) => {
      if (choices.has(index)) return;
      const choice = projectedCreationChoice(decision, context, supportProfile);
      if (choice !== undefined) choices.set(index, choice);
    });
    if (choices.size === previousSize) {
      const unresolved = nonEmptyReadonlyArray(
        decisions.choices.filter((_, index) => !choices.has(index)),
      );
      if (unresolved !== undefined) {
        return Result.fail({
          tag: "invalidCreationChoices",
          choices: unresolved,
        });
      }
    }
  }
  return Result.succeed({ ...decisions, choices: selectedChoices() });
}

function creationDecisionSupportIssue(
  decisions: CharacterCreationDecisions,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): CharacterCreationDecisionIssue | undefined {
  const duplicatedChoices = nonEmptyReadonlyArray(
    decisions.choices.filter(({ source }, index) =>
      overlappingChoiceSource(decisions.choices, source, index),
    ),
  );
  if (duplicatedChoices !== undefined) {
    return {
      tag: "invalidCreationChoices",
      choices: duplicatedChoices,
    };
  }
  if (
    !CHARACTER_CLASS_LEVELS.some(
      (level) => level === 1 + decisions.progression.advancements.length,
    )
  ) {
    return {
      tag: "invalidCreation",
      issues: [unsupportedFinalizationIssue({ tag: "unsupportedProgression" })],
    };
  }
  if (!isSupportedProgression(decisions.progression, supportProfile)) {
    const issues = executableSupportIssues(
      { ...decisions, choices: [] },
      unitLibrary,
      supportProfile,
    );
    return {
      tag: "invalidCreation",
      issues: nonEmptyReadonlyArray(issues) ?? [
        unsupportedFinalizationIssue({ tag: "unsupportedProgression" }),
      ],
    };
  }
  return undefined;
}

function projectedCreationChoice(
  decision: CharacterCreationChoiceDecision,
  context: NonNullable<ReturnType<typeof finalizedChoiceSupportContext>>,
  supportProfile: CharacterCreationSupportProfile,
): CharacterChoiceSelection | undefined {
  const { source, optionIds } = decision;
  return Match.value(source).pipe(
    Match.when({ tag: "loadout" }, (source) => {
      const hole = context.supportedLoadoutHoles.get(loadoutSourceKey(source));
      return hole !== undefined &&
        choiceOptionIdsFitHole(hole, optionIds, supportProfile)
        ? {
            kind: "loadout" as const,
            source,
            options: [{ optionId: optionIds[0] }] as const,
          }
        : undefined;
    }),
    Match.when({ tag: "unitChoice" }, (source) => {
      const hole = context.supportedUnitHolesBySource.get(
        unitChoiceSourceKey(source),
      );
      if (
        hole === undefined ||
        !choiceOptionIdsFitHole(hole, optionIds, supportProfile)
      ) {
        return undefined;
      }
      const options = optionIds.flatMap((optionId) => {
        const option = hole.options.find(
          (candidate) => candidate.optionId === optionId,
        );
        return option === undefined ? [] : [selectedChoiceOption(option)];
      });
      return { kind: "unitChoice" as const, source, options };
    }),
    Match.exhaustive,
  );
}

function finalizeCompleteSelections(input: {
  readonly selections: FinalizedCharacterSelections;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): Result.Result<CharacterBuild, FinalizationIssues> {
  const { selections, unitLibrary, supportProfile } = input;
  const supported = executableSupportSelections(
    selections,
    unitLibrary,
    supportProfile,
  );
  if (Result.isFailure(supported)) return Result.fail(supported.failure);

  const retainedChoices = traverseValidation(
    selections.choices,
    (
      choice,
    ): Result.Result<
      CharacterCreationChoiceDecision,
      CreationFinalizationIssue
    > =>
      Match.value(choice).pipe(
        Match.when({ kind: "loadout" }, ({ source, options }) =>
          Result.succeed({ source, optionIds: [options[0].optionId] as const }),
        ),
        Match.when({ kind: "unitChoice" }, ({ source, options }) => {
          const optionIds = nonEmptyReadonlyArray(
            options.map((option) => option.optionId),
          );
          return optionIds === undefined
            ? Result.fail(
                unsupportedFinalizationIssue({ tag: "unsupportedChoices" }),
              )
            : Result.succeed({ source, optionIds });
        }),
        Match.exhaustive,
      ),
  );
  if (Result.isFailure(retainedChoices))
    return Result.fail(retainedChoices.failure);

  const { startingClass, advancements } = selections.progression;
  const decisions: CharacterCreationDecisions = {
    ...selections,
    progression: {
      startingClass,
      advancements: advancements.map(({ classUnitId, hitPointRule }) => ({
        classUnitId,
        hitPointRule,
      })),
    },
    choices: retainedChoices.success,
  };
  return Result.map(
    Result.flatMap(
      buildCharacterBuild({
        supportedSelections: supported.success,
        unitLibrary,
        supportProfile,
      }),
      (projection) => withLegalEldritchInvocations(projection, unitLibrary),
    ),
    (projection) => ({
      ...projection,
      development: { creation: decisions, levelGains: [] },
    }),
  );
}

function withLegalEldritchInvocations(
  projection: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildProjection, FinalizationIssues> {
  const issues = nonEmptyReadonlyArray(
    characterBuildFeatureUnitIds(projection, unitLibrary).flatMap(
      (featureUnitId) =>
        eldritchInvocationFeatureIssues({
          build: projection,
          unitLibrary,
          featureUnitId,
        }),
    ),
  );
  return issues === undefined
    ? Result.succeed(projection)
    : Result.fail(issues);
}

function eldritchInvocationFeatureIssues(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitRecord["id"];
}): readonly CreationFinalizationIssue[] {
  const feature = eldritchInvocationFeatureFacts(
    input.unitLibrary,
    input.featureUnitId,
  );
  if (feature === undefined) return [];
  const owner = characterBuildClassFeatureOwner({ ...input, feature });
  /* v8 ignore start -- @preserve -- An earned class feature's class is in the progression. */
  if (Result.isFailure(owner)) return [];
  /* v8 ignore stop -- @preserve */
  const selections = input.build.features.flatMap((selected) =>
    selected.kind === "selectedEldritchInvocation" &&
    selected.selectedFromUnitId === input.featureUnitId
      ? [selected.selection]
      : [],
  );
  const warlockLevel = owner.success.classLevel;
  const expectedCount = classLevelChoiceCountAtLevel(
    feature.mechanics.choiceCount,
    warlockLevel,
  );
  if (selections.length !== expectedCount)
    return [
      characterBuildProjectionIssue({
        tag: "invalidEldritchInvocationSelectionCount",
        featureUnitId: input.featureUnitId,
        warlockLevel: PositiveInteger(warlockLevel),
        expectedCount: NonNegativeInteger(expectedCount),
        actualCount: NonNegativeInteger(selections.length),
      }),
    ];
  const issue = eldritchInvocationSelectionIssue({
    selections,
    unitLibrary: input.unitLibrary,
    warlockLevel,
    knownWarlockCantripIds: knownWarlockCantripIds({
      ...input,
      classUnitId: owner.success.classUnitId,
    }),
  });
  if (issue === undefined) return [];
  /* v8 ignore start -- @preserve -- Supported choices match the question, which ties a Repeatable invocation only to a chosen cantrip. */
  if (issue.code !== "unmetEldritchInvocationPrerequisite")
    return [unsupportedFinalizationIssue({ tag: "unsupportedChoices" })];
  /* v8 ignore stop -- @preserve */
  return [
    characterBuildProjectionIssue({
      tag: issue.code,
      invocationId: issue.invocationId,
      prerequisite: issue.prerequisite,
    }),
  ];
}

function eldritchInvocationFeatureFacts(
  unitLibrary: UnitCatalog,
  featureUnitId: UnitRecord["id"],
) {
  const unit = unitLibrary.getUnit(featureUnitId);
  if (Option.isNone(unit)) return undefined;
  const projection = projectCharacterCreationFeature(unit.value);
  if (
    projection.tag !== "readable" ||
    projection.value.kind !== "class_feature"
  )
    return undefined;
  const { className, mechanics } = projection.value.facts;
  return mechanics.family === "feature_choice" &&
    mechanics.choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY
    ? { className, mechanics }
    : undefined;
}

function finalizedSelectionsAfterHoleClosure(
  draft: CharacterDraft,
): FinalizedCharacterSelections | undefined {
  return finalizedSelections({
    ...draft,
    selections: {
      ...draft.selections,
      equipment: draft.selections.equipment ?? { selectedUnitIds: [] },
    },
  });
}

function openFinalizationHoles(input: {
  readonly draft: Pick<CharacterDraft, "selections">;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): NonEmptyReadonlyArray<CreationHole> | undefined {
  return nonEmptyReadonlyArray(
    discoverCreationHoles(input).filter(
      (hole) => !hasCardinalityCompleteChoiceSelection(input.draft, hole),
    ),
  );
}

function hasCardinalityCompleteChoiceSelection(
  draft: Pick<CharacterDraft, "selections">,
  hole: CreationHole,
): boolean {
  if (hole.kind !== "choice") {
    return false;
  }

  const selection = draft.selections.choices.find((candidate) =>
    sameCreationHoleSource(candidate.source, hole.source),
  );
  if (selection === undefined) {
    return false;
  }

  const bounds = choiceCardinalityBounds(hole.cardinality);
  const optionCount = choiceSelectionOptionIds(selection).length;
  return optionCount >= bounds.min && optionCount <= bounds.max;
}

export function finalizedSelections(
  draft: CharacterDraft,
): FinalizedCharacterSelections | undefined {
  // Narrow an in-progress draft's optional selections into the complete
  // finalization shape. Projection code below should consume this required
  // shape instead of repeatedly re-checking draft fields for undefined.
  const selections = draft.selections;
  if (
    selections.progression == null ||
    selections.background == null ||
    selections.abilityScoreGeneration == null ||
    selections.backgroundAbilityScoreIncrease == null ||
    selections.species == null ||
    selections.languages == null ||
    selections.alignment == null ||
    selections.equipment == null
  ) {
    return undefined;
  }

  return {
    progression: selections.progression,
    background: selections.background,
    abilityScoreGeneration: selections.abilityScoreGeneration,
    backgroundAbilityScoreIncrease: selections.backgroundAbilityScoreIncrease,
    species: selections.species,
    ...(selections.speciesSize === undefined
      ? {}
      : { speciesSize: selections.speciesSize }),
    ...(selections.draconicAncestry === undefined
      ? {}
      : { draconicAncestry: selections.draconicAncestry }),
    languages: selections.languages,
    alignment: selections.alignment,
    choices: selections.choices,
    equipment: selections.equipment,
  };
}

// Executable support gate. This is narrower than rules legality: it rejects
// complete drafts that are legal for the active rules corpus but that this
// runtime cannot yet project or execute.
export function executableSupportIssues(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): readonly CreationFinalizationIssue[] {
  const dependencies = executableSupportDependencies(selections, unitLibrary);

  return [
    ...dependencyIssues(dependencies.background),
    ...dependencyIssues(dependencies.species),
    ...dependencies.classFactsByUnitId.issues,
    ...dependencies.selectedFeatUnits.issues,
    ...(Result.isSuccess(dependencies.background)
      ? [
          ...expectedValueIssue(
            supportedBackgroundUnitIds(supportProfile).includes(
              selections.background,
            ),
            { tag: "unsupportedBackground" },
          ),
          ...expectedValueIssue(
            isSupportedBackgroundAbilityScoreIncrease(
              selections.backgroundAbilityScoreIncrease,
              unitLibrary,
              selections.background,
              selections.abilityScoreGeneration.assignedScores,
            ),
            { tag: "unsupportedBackgroundAbilityScoreIncrease" },
          ),
        ]
      : []),
    ...(Result.isSuccess(dependencies.species)
      ? [
          ...expectedValueIssue(
            finalizableSpeciesUnitIds().includes(selections.species),
            { tag: "unsupportedSpecies" },
          ),
          ...expectedValueIssue(
            speciesSizeSelectionMatchesSurface(
              selections,
              dependencies.species.success.speciesFacts,
            ),
            { tag: "speciesSizeMismatch" },
          ),
          ...expectedValueIssue(
            draconicAncestrySelectionMatchesSurface(
              selections,
              dependencies.species.success.speciesFacts,
            ),
            { tag: "draconicAncestryMismatch" },
          ),
        ]
      : []),
    ...(dependencies.classFactsByUnitId.issues.length === 0
      ? expectedValueIssue(
          isSupportedFinalizableProgression(selections, supportProfile),
          { tag: "unsupportedProgression" },
        )
      : []),
    ...draftRolledHitDieResultIssues(
      selections.progression,
      dependencies.classFactsByUnitId,
    ),
    ...expectedValueIssue(
      isValidAbilityScoreAssignment(
        selections.abilityScoreGeneration.method,
        selections.abilityScoreGeneration.assignedScores,
      ),
      { tag: "unsupportedAbilityScoreGeneration" },
    ),
    ...expectedValueIssue(
      selections.languages.every(
        (language) =>
          language === "Common" ||
          supportProfile.manifest.languages.includes(language),
      ),
      { tag: "manifestLanguagesMismatch" },
    ),
    ...expectedValueIssue(
      supportProfile.manifest.alignments.some(
        (alignment) =>
          selections.alignment.morality === alignment.morality &&
          selections.alignment.order === alignment.order,
      ),
      { tag: "manifestAlignmentMismatch" },
    ),
    ...(Result.isSuccess(dependencies.background) &&
    Result.isSuccess(dependencies.species) &&
    dependencies.classFactsByUnitId.issues.length === 0 &&
    dependencies.selectedFeatUnits.issues.length === 0
      ? expectedValueIssue(
          allFinalizedChoicesSupported(selections, unitLibrary, supportProfile),
          { tag: "unsupportedChoices" },
        )
      : []),
    ...(Result.isSuccess(dependencies.background)
      ? expectedValueIssue(
          selectedFeatPrerequisitesSupported(
            selections,
            dependencies.background.success.scoresAfterBackground,
            dependencies.selectedFeatUnits.value,
            unitLibrary,
          ),
          { tag: "selectedFeatPrerequisitesNotMet" },
        )
      : []),
    ...multiclassPrerequisiteIssues(
      selections,
      dependencies.background,
      unitLibrary,
      supportProfile,
    ),
    ...expectedValueIssue(
      magicInitiateSpellListsAreDistinct(selections, unitLibrary),
      { tag: "duplicateMagicInitiateSpellList" },
    ),
    ...expectedValueIssue(
      spellcastingFactsAuthoredForSelectedClassLevels(
        selections,
        dependencies.classFactsByUnitId.value,
      ),
      { tag: "missingSpellcastingFacts" },
    ),
    ...expectedValueIssue(
      selectedPreparedSpellsAreInSelectedSpellbook(
        selections,
        dependencies.classFactsByUnitId.value,
      ),
      { tag: "preparedSpellSelectionMismatch" },
    ),
    ...expectedValueIssue(
      selectedPreparedSpellsFitSpellListExpansions(
        selections,
        dependencies.classFactsByUnitId.value,
        unitLibrary,
      ),
      { tag: "preparedSpellListExpansionExceeded" },
    ),
    ...expectedValueIssue(
      finalizedWizardSpellbookSelectionsAreDistinct(selections),
      { tag: "duplicateWizardSpellbookSelection" },
    ),
    ...(dependencies.classFactsByUnitId.value.has(
      startingClassUnitId(selections.progression),
    )
      ? expectedValueIssue(
          isSupportedEquipmentSelection(
            selections,
            unitLibrary,
            supportProfile,
          ),
          { tag: "unsupportedEquipmentSelection" },
        )
      : []),
  ];
}

/**
 * A new class asks for the scores the character has when gaining it: the
 * background's, raised by the class features of earlier levels. Unsupported
 * paths and unresolved score choices have their own issues; the scores as of
 * each level aren't known for them.
 */
function multiclassPrerequisiteIssues(
  selections: FinalizedCharacterSelections,
  background: ExecutableSupportDependencies["background"],
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): readonly CreationFinalizationIssue[] {
  const { progression } = selections;
  if (
    Result.isFailure(background) ||
    !isSupportedProgression(progression, supportProfile)
  ) {
    return [];
  }
  const increases = classFeatureAbilityScoreIncreaseAcquisitions({
    selections,
    progression,
    unitLibrary,
  });
  if (Result.isFailure(increases)) return [];
  return progression.advancements.flatMap(({ classUnitId }, index) => {
    const earlierProgression = {
      ...progression,
      advancements: progression.advancements.slice(0, index),
    };
    const abilityScores = applyClassFeatureAbilityScoreIncreases(
      background.success.scoresAfterBackground,
      abilityScoreIncreasesThrough(
        increases.success,
        computeTotalLevel(earlierProgression),
      ),
    );
    if (Result.isFailure(abilityScores)) return [];
    return Option.match(
      multiclassPrerequisiteShortfall({
        abilityScores: abilityScores.success,
        currentClassUnitIds: progressionClassUnitIds(earlierProgression),
        gainedClassUnitId: classUnitId,
        unitLibrary,
      }),
      {
        onNone: () => [],
        onSome: (shortfall) => [
          illegalFinalizationIssue({
            tag: "multiclassPrerequisitesNotMet",
            ...shortfall,
          }),
        ],
      },
    );
  });
}

function magicInitiateSpellListsAreDistinct(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): boolean {
  const background = unitLibrary.getUnit(selections.background);
  const backgroundFacts = Option.isSome(background)
    ? projectCharacterDefinition(background.value)
    : undefined;
  const backgroundFeatUnitIds =
    backgroundFacts?.tag === "readable" &&
    backgroundFacts.value.kind === "background"
      ? [backgroundFacts.value.facts.originFeatId]
      : [];
  const features = finalizedClassChoiceFeaturesForSupportedChoices(
    unitChoiceSelections(selections),
  );
  const spellLists = [
    ...backgroundFeatUnitIds,
    ...characterBuildSpeciesOriginFeatUnitIds({
      species: selections.species,
      features,
      unitLibrary,
    }),
  ].flatMap((unitId) => {
    const unit = unitLibrary.getUnit(unitId);
    if (Option.isNone(unit)) return [];
    const facts = readMagicInitiateSpellAccessSourceFacts(unit.value);
    return facts.tag === "readable" ? [facts.value.spellList] : [];
  });
  return new Set(spellLists).size === spellLists.length;
}

type ExecutableSupportDependencies = {
  readonly background: Result.Result<
    { readonly scoresAfterBackground: AbilityScoreAssignment },
    ProjectionIssues
  >;
  readonly species: Result.Result<
    {
      readonly speciesFacts: SpeciesCreationFacts;
      readonly speciesUnit: UnitRecord;
    },
    ProjectionIssues
  >;
  readonly classFactsByUnitId: SupportDependencyCollection<ClassFactsByUnitId>;
  readonly selectedFeatUnits: SupportDependencyCollection<
    ReadonlyMap<UnitRecord["id"], UnitRecord>
  >;
};

type SupportDependencyCollection<T> = {
  readonly value: T;
  readonly issues: readonly CharacterBuildProjectionIssue[];
};

function executableSupportDependencies(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): ExecutableSupportDependencies {
  return {
    background: backgroundSupportDependencies(selections, unitLibrary),
    species: speciesSupportDependencies(selections, unitLibrary),
    classFactsByUnitId: classFactsForSupport(
      selections.progression,
      unitLibrary,
    ),
    selectedFeatUnits: selectedFeatUnitsForFinalization(
      selections,
      unitLibrary,
    ),
  };
}

function dependencyIssues<T>(
  dependency: Result.Result<T, ProjectionIssues>,
): readonly CharacterBuildProjectionIssue[] {
  return Result.isFailure(dependency) ? dependency.failure : [];
}

function backgroundSupportDependencies(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): Result.Result<
  { readonly scoresAfterBackground: AbilityScoreAssignment },
  ProjectionIssues
> {
  const backgroundUnit = unitForFinalization(
    unitLibrary,
    selections.background,
    "background",
  );
  if (Result.isFailure(backgroundUnit)) {
    return Result.fail([backgroundUnit.failure]);
  }
  const backgroundProjection = projectForFinalization(
    backgroundUnit.success,
    selections.background,
    "background",
  );
  /* v8 ignore start -- @preserve -- The selected background was admitted as readable from this catalog before score projection. */
  if (
    Result.isFailure(backgroundProjection) ||
    backgroundProjection.success.kind !== "background"
  ) {
    return Result.fail([
      Result.isFailure(backgroundProjection)
        ? backgroundProjection.failure
        : unsupportedCharacterDefinitionKind(
            selections.background,
            "background",
          ),
    ]);
  }
  /* v8 ignore stop -- @preserve */
  const scoresAfterBackground = applyBackgroundAbilityScoreIncrease(
    selections.abilityScoreGeneration.assignedScores,
    selections.backgroundAbilityScoreIncrease,
    backgroundProjection.success.facts.abilityScoreIncrease.abilities,
  );
  if (Result.isFailure(scoresAfterBackground)) {
    return Result.fail([scoresAfterBackground.failure]);
  }
  return Result.succeed({
    scoresAfterBackground: scoresAfterBackground.success,
  });
}

function speciesSupportDependencies(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): Result.Result<
  {
    readonly speciesFacts: SpeciesCreationFacts;
    readonly speciesUnit: UnitRecord;
  },
  ProjectionIssues
> {
  const speciesUnit = unitForFinalization(
    unitLibrary,
    selections.species,
    "species",
  );
  if (Result.isFailure(speciesUnit)) return Result.fail([speciesUnit.failure]);
  const speciesProjection = projectForFinalization(
    speciesUnit.success,
    selections.species,
    "species",
  );
  /* v8 ignore start -- @preserve -- The selected species was admitted as readable from this catalog before dependency projection. */
  return Result.isFailure(speciesProjection) ||
    speciesProjection.success.kind !== "species"
    ? Result.fail([
        Result.isFailure(speciesProjection)
          ? speciesProjection.failure
          : unsupportedCharacterDefinitionKind(selections.species, "species"),
      ])
    : Result.succeed({
        speciesFacts: speciesProjection.success.facts,
        speciesUnit: speciesUnit.success,
      });
  /* v8 ignore stop -- @preserve */
}

function selectedFeatUnitsForFinalization(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): SupportDependencyCollection<ReadonlyMap<UnitRecord["id"], UnitRecord>> {
  const units = new Map<UnitRecord["id"], UnitRecord>();
  const issues: CharacterBuildProjectionIssue[] = [];
  for (const selection of unitChoiceSelections(selections)) {
    if (selection.source.choiceKey !== CLASS_FEATURE_FEAT_CHOICE_KEY) continue;
    for (const option of selection.options) {
      const featUnitId = option.unitRef?.unitId;
      if (featUnitId === undefined || units.has(featUnitId)) continue;
      const unit = unitForFinalization(unitLibrary, featUnitId, "feat");
      if (Result.isFailure(unit)) issues.push(unit.failure);
      else units.set(featUnitId, unit.success);
    }
  }
  return { value: units, issues };
}

function selectedFeatPrerequisitesSupported(
  selections: FinalizedCharacterSelections,
  scoresAfterBackground: AbilityScoreAssignment,
  selectedFeatUnits: ReadonlyMap<UnitRecord["id"], UnitRecord>,
  unitLibrary: UnitCatalog,
): boolean {
  const choices = unitChoiceSelections(selections);
  const selectedChoices = choices.filter(
    (selection) => selection.source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY,
  );
  const ordered = selectedChoices
    .flatMap((selection) => {
      const acquisitionProgression = selectedFeatAcquisitionProgression(
        selection,
        selections.progression,
        unitLibrary,
      );
      return acquisitionProgression === undefined
        ? []
        : [{ selection, acquisitionProgression }];
    })
    .sort(
      (left, right) =>
        computeTotalLevel(left.acquisitionProgression) -
        computeTotalLevel(right.acquisitionProgression),
    );
  if (ordered.length !== selectedChoices.length) return false;
  const seen = new Set<UnitRecord["id"]>();
  const scoreSelections: FeatScoreSelection[] = [];
  for (const { selection, acquisitionProgression } of ordered) {
    const scoreIncreases = selectedFeatScoreIncreases(selection, choices);
    if (scoreIncreases === undefined) return false;
    const occurrences = selectedFeatScoreOccurrences(
      selection,
      acquisitionProgression,
      scoreIncreases,
      selectedFeatUnits,
      seen,
    );
    if (occurrences === undefined) return false;
    scoreSelections.push(...occurrences);
  }
  const resolved = resolveFeatSelectionScoreSequence(
    scoresAfterBackground,
    scoreSelections,
  );
  return Result.isSuccess(resolved)
    ? true
    : Match.value(resolved.failure.kind).pipe(
        Match.when("prerequisiteNotMet", () => false),
        Match.when("abilityScoreCapExceeded", () => true),
        Match.exhaustive,
      );
}

function selectedFeatAcquisitionProgression(
  selection: UnitChoiceSelection,
  progression: FinalizedCharacterSelections["progression"],
  unitLibrary: UnitCatalog,
): FinalizedCharacterSelections["progression"] | undefined {
  const sourceUnit = Option.getOrUndefined(
    unitLibrary.getUnit(selection.source.unitId),
  );
  if (sourceUnit?.kind !== "class_feature") return undefined;
  const owner = progressionClassUnitIds(progression).find((classId) => {
    const unit = Option.getOrUndefined(unitLibrary.getUnit(classId));
    return unit?.kind === "class" && unit.className === sourceUnit.className;
  });
  if (owner === undefined) return undefined;
  const grantLevel = selection.source.grantLevel ?? sourceUnit.acquiredAtLevel;
  const advancementIndex =
    grantLevel === 1
      ? -1
      : progression.advancements.findIndex(
          (entry, index) =>
            entry.classUnitId === owner &&
            classLevelForUnit(
              {
                ...progression,
                advancements: progression.advancements.slice(0, index + 1),
              },
              owner,
            ) === grantLevel,
        );
  if (grantLevel !== 1 && advancementIndex < 0) return undefined;
  return {
    ...progression,
    advancements: progression.advancements.slice(0, advancementIndex + 1),
  };
}

function selectedFeatScoreIncreases(
  selection: UnitChoiceSelection,
  choices: readonly UnitChoiceSelection[],
): readonly AbilityScoreIncreaseDeltaWithCap[] | undefined {
  const scoreIncreases: AbilityScoreIncreaseDeltaWithCap[] = [];
  const matching = choices.filter(
    (choice) =>
      choice.source.unitId === selection.source.unitId &&
      choice.source.grantLevel === selection.source.grantLevel &&
      choice.source.choiceKey ===
        CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  );
  for (const scoreChoice of matching) {
    for (const option of scoreChoice.options) {
      const delta = decodeAbilityScoreIncreaseOptionId(option.optionId);
      if (Result.isFailure(delta)) return undefined;
      scoreIncreases.push(...delta.success);
    }
  }
  return scoreIncreases;
}

function selectedFeatUnitForOption(
  option: UnitChoiceSelection["options"][number],
  selectedFeatUnits: ReadonlyMap<UnitRecord["id"], UnitRecord>,
): UnitRecord | undefined {
  return option.unitRef === undefined
    ? undefined
    : selectedFeatUnits.get(option.unitRef.unitId);
}

function selectedFeatScoreOccurrences(
  selection: UnitChoiceSelection,
  acquisitionProgression: FinalizedCharacterSelections["progression"],
  scoreIncreases: readonly AbilityScoreIncreaseDeltaWithCap[],
  selectedFeatUnits: ReadonlyMap<UnitRecord["id"], UnitRecord>,
  seen: Set<UnitRecord["id"]>,
): readonly FeatScoreSelection[] | undefined {
  const occurrences: FeatScoreSelection[] = [];
  for (const option of selection.options) {
    const feat = selectedFeatUnitForOption(option, selectedFeatUnits);
    if (feat === undefined) return undefined;
    const projected = projectCharacterCreationFeature(feat);
    if (projected.tag !== "readable" || projected.value.kind !== "feat")
      return undefined;
    if (seen.has(feat.id) && projected.value.facts.repeatability === "once")
      return undefined;
    seen.add(feat.id);
    occurrences.push({
      facts: projected.value.facts,
      acquisitionProgression,
      scoreIncreases,
    });
  }
  return occurrences;
}

function spellcastingFactsAuthoredForSelectedClassLevels(
  selections: Pick<FinalizedCharacterSelections, "progression">,
  classFactsByUnitId: ClassFactsByUnitId,
): boolean {
  return [...classFactsByUnitId].every(([classUnitId, classFacts]) => {
    const classLevel = classLevelForUnit(selections.progression, classUnitId);
    return (
      !("spellcasting" in classFacts) ||
      classFacts.spellcasting == null ||
      classFacts.spellcasting.featureLevel > classLevel ||
      classSpellcastingCreation(classFacts, classLevel) !== undefined
    );
  });
}

function selectedPreparedSpellsAreInSelectedSpellbook(
  selections: FinalizedCharacterSelections,
  classFactsByUnitId: ClassFactsByUnitId,
): boolean {
  return [...classFactsByUnitId].every(([classUnitId, classFacts]) => {
    const spellcasting = classSpellcastingCreation(
      classFacts,
      classLevelForUnit(selections.progression, classUnitId),
    );
    return (
      spellcasting === undefined ||
      !isWizardSpellcastingCreation(spellcasting) ||
      preparedSpellsAreInSpellbook(selections, spellcasting)
    );
  });
}

function selectedPreparedSpellsFitSpellListExpansions(
  selections: FinalizedCharacterSelections,
  classFactsByUnitId: ClassFactsByUnitId,
  unitLibrary: UnitCatalog,
): boolean {
  return [...classFactsByUnitId].every(([classUnitId, facts]) =>
    preparedSpellsFitListExpansions({
      facts,
      classLevel: classLevelForUnit(selections.progression, classUnitId),
      preparedSpellIds: selectedUnitRefsForChoiceSource(
        unitChoiceSelections(selections),
        unitSource(classUnitId, CLASS_PREPARED_SPELL_CHOICE_KEY),
      ),
      unitLibrary,
    }),
  );
}

function preparedSpellsAreInSpellbook(
  selections: FinalizedCharacterSelections,
  spellcasting: WizardSpellcastingCreation,
): boolean {
  const unitChoices = unitChoiceSelections(selections);
  const selectedSpellbook = new Set(
    selectedWizardSpellbookUnitRefs(unitChoices),
  );
  const selectedPrepared = selectedUnitRefsForChoice(
    unitChoices,
    WIZARD_PREPARED_SPELL_CHOICE_KEY,
  );
  const slotLevels = availableSpellSlotLevels(
    spellcasting.spellSlotProjection.slots,
  );
  const spellbookLevels = new Map(
    spellcasting.spellbookAccess.spells.map((spell) => [
      spell.spellId,
      spell.spellLevel,
    ]),
  );

  return selectedPrepared.every((spellId) => {
    const spellLevel = spellbookLevels.get(spellId);
    return (
      selectedSpellbook.has(spellId) &&
      spellLevel != null &&
      slotLevels.has(spellLevel)
    );
  });
}

function finalizedWizardSpellbookSelectionsAreDistinct(
  selections: FinalizedCharacterSelections,
): boolean {
  const spellbookSpellIds = selectedWizardSpellbookUnitRefs(
    unitChoiceSelections(selections),
  );
  return spellbookSpellIds.every(
    (spellId, index) => spellbookSpellIds.indexOf(spellId) === index,
  );
}

const ExecutableSupportSelections = Symbol("ExecutableSupportSelections");

type ExecutableSupportSelections = {
  readonly selections: FinalizedCharacterSelections;
  readonly progression: CharacterProgression;
  readonly unitChoices: readonly UnitChoiceSelection[];
  readonly loadoutChoices: readonly LoadoutChoiceSelection[];
  readonly [ExecutableSupportSelections]: true;
};

function executableSupportSelections(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): Result.Result<
  ExecutableSupportSelections,
  NonEmptyReadonlyArray<CreationFinalizationIssue>
> {
  const issues = nonEmptyReadonlyArray([
    ...executableSupportIssues(selections, unitLibrary, supportProfile),
  ]);
  if (issues != null) {
    return Result.fail(issues);
  }

  return Result.succeed({
    selections,
    progression: selections.progression,
    unitChoices: unitChoiceSelections(selections),
    loadoutChoices: loadoutChoiceSelections(selections),
    [ExecutableSupportSelections]: true,
  });
}

function unitChoiceSelections(
  selections: FinalizedCharacterSelections,
): readonly UnitChoiceSelection[] {
  return selections.choices.flatMap((choice) =>
    choice.kind === "unitChoice" ? [choice] : [],
  );
}

function loadoutChoiceSelections(
  selections: FinalizedCharacterSelections,
): readonly LoadoutChoiceSelection[] {
  return selections.choices.flatMap((choice) =>
    choice.kind === "loadout" ? [choice] : [],
  );
}

export function expectedValueIssue(
  condition: boolean,
  cause: CreationFinalizationUnsupportedCause,
): readonly CreationFinalizationIssue[] {
  return condition ? [] : [unsupportedFinalizationIssue(cause)];
}

function speciesSizeSelectionMatchesSurface(
  selections: Pick<FinalizedCharacterSelections, "species" | "speciesSize">,
  facts: SpeciesCreationFacts,
): boolean {
  if (facts.size.kind === "fixed") {
    return selections.speciesSize === undefined;
  }

  return (
    selections.speciesSize !== undefined &&
    facts.size.options.some((size) => size === selections.speciesSize)
  );
}

function draconicAncestrySelectionMatchesSurface(
  selections: Pick<
    FinalizedCharacterSelections,
    "species" | "draconicAncestry"
  >,
  speciesFacts: SpeciesCreationFacts,
): boolean {
  const source = draconicAncestryDamageTypeSource(speciesFacts);
  if (source === undefined) {
    return selections.draconicAncestry === undefined;
  }

  return (
    selections.draconicAncestry !== undefined &&
    source.options.some((option) => option.id === selections.draconicAncestry)
  );
}

function draconicAncestryDamageTypeSource(
  facts: SpeciesCreationFacts,
): DragonbornSpeciesRecord["draconicAncestry"]["damageType"] | undefined {
  return "draconicAncestry" in facts
    ? facts.draconicAncestry.damageType
    : undefined;
}

export type CharacterBuildSpeciesChoiceFactsIssue = {
  readonly tag: "characterBuildSpeciesChoiceFactsIssue";
  readonly message: string;
};

function speciesChoiceFactsIssue(
  message: string,
): CharacterBuildSpeciesChoiceFactsIssue {
  return { tag: "characterBuildSpeciesChoiceFactsIssue", message };
}

export function parseCharacterBuildSpeciesChoiceFacts(input: {
  readonly species: UnitRecord["id"];
  readonly value: unknown;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildSpeciesChoiceFacts | undefined,
  CharacterBuildSpeciesChoiceFactsIssue
> {
  return Result.gen(function* () {
    const species = yield* characterBuildSpeciesFacts(
      input.species,
      input.unitLibrary,
    ).pipe(
      Result.mapError((issues) =>
        speciesChoiceFactsIssue(characterCreationIssueMessage(issues[0])),
      ),
    );
    const draconicSource = draconicAncestryDamageTypeSource(species.facts);
    const traitChoiceSource = yield* speciesTraitChoiceSource(
      species.unit,
      species.facts,
      input.unitLibrary,
    ).pipe(
      Result.mapError((issues) =>
        speciesChoiceFactsIssue(characterCreationIssueMessage(issues[0])),
      ),
    );
    if (draconicSource !== undefined && traitChoiceSource !== undefined) {
      return yield* Result.fail(
        speciesChoiceFactsIssue(
          "Character Build species has conflicting species choice sources.",
        ),
      );
    }
    if (input.value === undefined) {
      return yield* draconicSource !== undefined
        ? Result.fail(
            speciesChoiceFactsIssue(
              "Character Build requires selected Draconic Ancestry fact for species with a Draconic Ancestry source.",
            ),
          )
        : traitChoiceSource !== undefined
          ? Result.fail(
              speciesChoiceFactsIssue(
                isSpeciesLineageChoiceSource(traitChoiceSource)
                  ? "Character Build requires selected species lineage fact for species with a species lineage source."
                  : "Character Build requires selected Giant Ancestry fact for species with a Giant Ancestry source.",
              ),
            )
          : Result.succeed(undefined);
    }
    const facts = yield* decodeCharacterBuildSpeciesChoiceFacts(
      input.value,
    ).pipe(
      Result.mapError(() =>
        speciesChoiceFactsIssue(
          "Character Build species choice facts must contain exactly supported species choice facts.",
        ),
      ),
    );
    return yield* Match.value(facts).pipe(
      Match.when(
        { draconicAncestry: { kind: "draconicAncestry" } },
        (facts) => {
          if (draconicSource === undefined) {
            return Result.fail(
              speciesChoiceFactsIssue(
                "Character Build cannot carry Draconic Ancestry fact for species without a Draconic Ancestry source.",
              ),
            );
          }
          return draconicSource.options.some(
            (option) => option.id === facts.draconicAncestry.ancestorId,
          )
            ? Result.succeed(facts)
            : Result.fail(
                speciesChoiceFactsIssue(
                  "Character Build Draconic Ancestry fact must reference the selected species source table.",
                ),
              );
        },
      ),
      Match.when({ speciesLineage: { kind: "speciesLineage" } }, (facts) => {
        const lineageSource =
          traitChoiceSource !== undefined &&
          isSpeciesLineageChoiceSource(traitChoiceSource)
            ? traitChoiceSource
            : undefined;
        if (lineageSource === undefined) {
          return Result.fail(
            speciesChoiceFactsIssue(
              "Character Build cannot carry species lineage fact for species without a species lineage source.",
            ),
          );
        }
        return lineageSource.mechanics.options.some(
          (option) => option.id === facts.speciesLineage.lineageId,
        ) &&
          lineageSource.mechanics.spellcastingAbilityChoice.abilities.some(
            (ability) => ability === facts.speciesLineage.spellcastingAbility,
          )
          ? Result.succeed(facts)
          : Result.fail(
              speciesChoiceFactsIssue(
                "Character Build species lineage fact must reference the selected species trait option and spellcasting ability rosters.",
              ),
            );
      }),
      Match.when({ giantAncestry: { kind: "giantAncestry" } }, (facts) => {
        if (
          traitChoiceSource === undefined ||
          isSpeciesLineageChoiceSource(traitChoiceSource)
        ) {
          return Result.fail(
            speciesChoiceFactsIssue(
              "Character Build cannot carry Giant Ancestry fact for species without a Giant Ancestry source.",
            ),
          );
        }
        return traitChoiceSource.mechanics.options.some(
          (option) => option.id === facts.giantAncestry.benefitId,
        )
          ? Result.succeed(facts)
          : Result.fail(
              speciesChoiceFactsIssue(
                "Character Build Giant Ancestry fact must reference the selected species trait option roster.",
              ),
            );
      }),
      Match.exhaustive,
    );
  });
}

function finalizedSpeciesChoiceFacts(
  selections: Pick<
    FinalizedCharacterSelections,
    "choices" | "draconicAncestry"
  >,
  species: UnitRecord,
  speciesFacts: SpeciesCreationFacts,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterBuildSpeciesChoiceFacts | undefined,
  FinalizationIssues
> {
  const draconicSource = draconicAncestryDamageTypeSource(speciesFacts);
  const traitChoiceSource = speciesTraitChoiceSource(
    species,
    speciesFacts,
    unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Support admission rejects unreadable, conflicting, or absent species-choice sources before projection. */
  if (Result.isFailure(traitChoiceSource)) {
    return Result.fail(traitChoiceSource.failure);
  }
  if (draconicSource !== undefined && traitChoiceSource.success !== undefined) {
    return Result.fail([
      illegalFinalizationIssue({
        tag: "conflictingSpeciesChoiceSources",
        speciesUnitId: species.id,
      }),
    ]);
  }
  if (draconicSource !== undefined) {
    return finalizedDraconicAncestryChoiceFacts(
      selections,
      species,
      draconicSource,
    );
  }
  if (traitChoiceSource.success !== undefined) {
    return isSpeciesLineageChoiceSource(traitChoiceSource.success)
      ? finalizedSpeciesLineageChoiceFacts(
          selections,
          traitChoiceSource.success,
        )
      : finalizedGiantAncestryChoiceFacts(
          selections,
          traitChoiceSource.success,
        );
  }

  return selections.draconicAncestry === undefined
    ? Result.succeed(undefined)
    : Result.fail([
        illegalFinalizationIssue({
          tag: "missingDraconicAncestrySource",
          speciesUnitId: species.id,
        }),
      ]);
  /* v8 ignore stop -- @preserve */
}

function finalizedDraconicAncestryChoiceFacts(
  selections: Pick<FinalizedCharacterSelections, "draconicAncestry">,
  species: UnitRecord,
  source: DragonbornSpeciesRecord["draconicAncestry"]["damageType"],
): Result.Result<CharacterBuildSpeciesChoiceFacts, FinalizationIssues> {
  const selected = source.options.find(
    (option) => option.id === selections.draconicAncestry,
  );
  /* v8 ignore start -- @preserve -- Support admission retains a Draconic Ancestry id only after matching this exact species option roster. */
  if (selected === undefined || selections.draconicAncestry === undefined) {
    return Result.fail([
      illegalFinalizationIssue({
        tag: "invalidDraconicAncestrySelection",
        speciesUnitId: species.id,
      }),
    ]);
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    draconicAncestry: {
      kind: "draconicAncestry",
      ancestorId: selections.draconicAncestry,
    },
  });
}

type SpeciesLineageChoiceSource = {
  readonly traitUnitId: UnitRecord["id"];
  readonly mechanics: SpeciesLineageChoiceMechanics;
};

type SpeciesAncestryBenefitChoiceSource = {
  readonly traitUnitId: UnitRecord["id"];
  readonly mechanics: SpeciesAncestryBenefitChoiceMechanics;
};

type SpeciesTraitChoiceSource =
  | SpeciesLineageChoiceSource
  | SpeciesAncestryBenefitChoiceSource;

function isSpeciesLineageChoiceSource(
  source: SpeciesTraitChoiceSource,
): source is SpeciesLineageChoiceSource {
  return source.mechanics.family === "species_lineage_choice";
}

/** The species trait whose option is chosen with the species: a lineage, legacy or Giant Ancestry. */
function speciesTraitChoiceSource(
  species: UnitRecord,
  speciesFacts: SpeciesCreationFacts,
  unitLibrary: UnitCatalog,
): Result.Result<SpeciesTraitChoiceSource | undefined, FinalizationIssues> {
  const traits = traverseValidation(
    Object.values(speciesFacts.traits),
    (traitUnitId) => {
      const traitUnit = unitLibrary.getUnit(traitUnitId);
      if (Option.isNone(traitUnit)) {
        return Result.fail(
          unsupportedFinalizationIssue({ tag: "unsupportedSpecies" }),
        );
      }
      const trait = projectCharacterCreationFeature(traitUnit.value);
      return trait.tag === "readable" && trait.value.kind === "species_trait"
        ? Result.succeed({
            traitUnitId: traitUnit.value.id,
            facts: trait.value.facts,
          })
        : Result.fail(
            unsupportedFinalizationIssue({ tag: "unsupportedSpecies" }),
          );
    },
  );
  if (Result.isFailure(traits)) return Result.fail(traits.failure);
  const sources = traits.success.flatMap(
    ({ traitUnitId, facts: { mechanics } }): SpeciesTraitChoiceSource[] => {
      if (mechanics.family === "species_lineage_choice") {
        return [{ traitUnitId, mechanics }];
      }
      return mechanics.family === "species_ancestry_benefit_choice"
        ? [{ traitUnitId, mechanics }]
        : [];
    },
  );
  /* v8 ignore start -- @preserve -- The supported species catalog admits at most one trait whose option is chosen with the species. */
  if (sources.length > 1) {
    return Result.fail([
      illegalFinalizationIssue({
        tag: "multipleSpeciesLineageSources",
        speciesUnitId: species.id,
      }),
    ]);
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed(sources[0]);
}

function finalizedSpeciesLineageChoiceFacts(
  selections: Pick<FinalizedCharacterSelections, "choices">,
  source: SpeciesLineageChoiceSource,
): Result.Result<CharacterBuildSpeciesChoiceFacts, FinalizationIssues> {
  const lineageId = selectedSpeciesLineageId(selections, source);
  const spellcastingAbility = selectedSpeciesLineageSpellcastingAbility(
    selections,
    source,
  );
  /* v8 ignore start -- @preserve -- Support admission retains both lineage choices only after matching the installed trait's option rosters. */
  if (lineageId === undefined || spellcastingAbility === undefined) {
    return Result.fail([
      illegalFinalizationIssue({
        tag: "invalidSpeciesLineageSelection",
        traitUnitId: source.traitUnitId,
      }),
    ]);
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    speciesLineage: {
      kind: "speciesLineage",
      lineageId,
      spellcastingAbility,
    },
  });
}

function finalizedGiantAncestryChoiceFacts(
  selections: Pick<FinalizedCharacterSelections, "choices">,
  source: SpeciesAncestryBenefitChoiceSource,
): Result.Result<CharacterBuildSpeciesChoiceFacts, FinalizationIssues> {
  const selectedOptionId = selectedSingleUnitChoiceOptionId(
    selections,
    source.traitUnitId,
    source.mechanics.choiceKey,
  );
  const benefitId = source.mechanics.options.find(
    (option) => option.id === selectedOptionId,
  )?.id;
  /* v8 ignore start -- @preserve -- Support admission retains the benefit choice only after matching the installed trait's option roster. */
  if (benefitId === undefined) {
    return Result.fail([
      illegalFinalizationIssue({
        tag: "invalidSpeciesLineageSelection",
        traitUnitId: source.traitUnitId,
      }),
    ]);
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    giantAncestry: { kind: "giantAncestry", benefitId },
  });
}

function selectedSpeciesLineageId(
  selections: Pick<FinalizedCharacterSelections, "choices">,
  source: SpeciesLineageChoiceSource,
): CharacterBuildSpeciesLineageId | undefined {
  const selectedOptionId = selectedSingleUnitChoiceOptionId(
    selections,
    source.traitUnitId,
    source.mechanics.choiceKey,
  );
  return source.mechanics.options.find(
    (option) => option.id === selectedOptionId,
  )?.id;
}

function selectedSpeciesLineageSpellcastingAbility(
  selections: Pick<FinalizedCharacterSelections, "choices">,
  source: SpeciesLineageChoiceSource,
): CharacterBuildSpeciesLineageSpellcastingAbility | undefined {
  const selectedOptionId = selectedSingleUnitChoiceOptionId(
    selections,
    source.traitUnitId,
    SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
  );
  return source.mechanics.spellcastingAbilityChoice.abilities.find(
    (ability) => ability === selectedOptionId,
  );
}

function selectedSingleUnitChoiceOptionId(
  selections: Pick<FinalizedCharacterSelections, "choices">,
  traitUnitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): CreationChoiceOptionId | undefined {
  const selection = selections.choices.find(
    (candidate) =>
      candidate.kind === "unitChoice" &&
      candidate.source.unitId === traitUnitId &&
      candidate.source.choiceKey === choiceKey,
  );
  /* v8 ignore start -- @preserve -- A one-option retained selection necessarily has an element at index zero. */
  return selection?.options.length === 1
    ? selection.options[0]?.optionId
    : undefined;
  /* v8 ignore stop -- @preserve */
}

export function illegalFinalizationIssue(
  cause: CreationFinalizationIllegalCause,
): CreationFinalizationIssue {
  return {
    tag: "illegalFinalization",
    cause,
  };
}

/* v8 ignore start -- @preserve -- Supported selections have already decoded these option ids; only malformed direct projections reach this translator. */
function choiceOptionCodecProjectionIssue(
  issue: ChoiceOptionCodecIssue,
): CharacterBuildProjectionIssue {
  return {
    tag: "characterBuildProjection",
    cause: {
      tag: "invalidChoiceOption",
      optionId: issue.optionId,
      reason: issue.cause,
    },
  };
}
/* v8 ignore stop -- @preserve */

export function unsupportedFinalizationIssue(
  cause: CreationFinalizationUnsupportedCause,
): CreationFinalizationIssue {
  return {
    tag: "unsupportedFinalization",
    cause,
  };
}

function characterBuildProjectionIssue(
  cause: CharacterBuildProjectionCause,
): CharacterBuildProjectionIssue {
  return { tag: "characterBuildProjection", cause };
}

export function characterCreationIssueMessage(
  issue: CreationFinalizationIssue,
): string {
  return Match.value(issue).pipe(
    Match.when({ tag: "illegalFinalization" }, ({ cause }) =>
      illegalFinalizationCauseMessage(cause),
    ),
    Match.when({ tag: "unsupportedFinalization" }, ({ cause }) =>
      unsupportedFinalizationCauseMessage(cause),
    ),
    Match.when({ tag: "characterBuildProjection" }, ({ cause }) =>
      characterBuildProjectionCauseMessage(cause),
    ),
    Match.exhaustive,
  );
}

function illegalFinalizationCauseMessage(
  cause: CreationFinalizationIllegalCause,
): string {
  return Match.value(cause).pipe(
    Match.when({ tag: "draftIncomplete" }, () => "Draft is incomplete."),
    Match.when(
      { tag: "conflictingSpeciesChoiceSources" },
      ({ speciesUnitId }) =>
        `Cannot project multiple species choice source facts for species: ${speciesUnitId}.`,
    ),
    Match.when(
      { tag: "missingDraconicAncestrySource" },
      ({ speciesUnitId }) =>
        `Cannot project Draconic Ancestry for species without a Draconic Ancestry source fact: ${speciesUnitId}.`,
    ),
    Match.when(
      { tag: "invalidDraconicAncestrySelection" },
      ({ speciesUnitId }) =>
        `Cannot project selected Draconic Ancestry for species: ${speciesUnitId}.`,
    ),
    Match.when(
      { tag: "multipleSpeciesLineageSources" },
      ({ speciesUnitId }) =>
        `Cannot project multiple species lineage choice source facts for species: ${speciesUnitId}.`,
    ),
    Match.when(
      { tag: "invalidSpeciesLineageSelection" },
      ({ traitUnitId }) =>
        `Cannot project selected species lineage for species trait: ${traitUnitId}.`,
    ),
    Match.when(
      { tag: "multiplePactMagicSlotPools" },
      () => "Cannot finalize multiple Pact Magic slot pools.",
    ),
    Match.when(
      { tag: "multiclassPrerequisitesNotMet" },
      multiclassPrerequisiteShortfallMessage,
    ),
    Match.exhaustive,
  );
}

function unsupportedFinalizationCauseMessage(
  cause: CreationFinalizationUnsupportedCause,
): string {
  return Match.value(cause).pipe(
    Match.when(
      { tag: "unsupportedBackground" },
      () => "Finalized build must use a supported background.",
    ),
    Match.when(
      { tag: "unsupportedSpecies" },
      () => "Finalized build must use a supported species.",
    ),
    Match.when(
      { tag: "speciesSizeMismatch" },
      () =>
        "Finalized build species size selection must match the selected species Surface facts.",
    ),
    Match.when(
      { tag: "draconicAncestryMismatch" },
      () =>
        "Finalized build Draconic Ancestry selection must match the selected species Surface facts.",
    ),
    Match.when(
      { tag: "unsupportedProgression" },
      () =>
        "Finalized build progression must fall within the supported character-creation progression capabilities.",
    ),
    Match.when(
      { tag: "unsupportedAbilityScoreGeneration" },
      () =>
        "Finalized build must use a supported ability-score generation method.",
    ),
    Match.when(
      { tag: "unsupportedBackgroundAbilityScoreIncrease" },
      () =>
        "Finalized build must use a supported background ability-score increase.",
    ),
    Match.when(
      { tag: "manifestLanguagesMismatch" },
      () => "Finalized build must use the supported profile languages.",
    ),
    Match.when(
      { tag: "manifestAlignmentMismatch" },
      () => "Finalized build must use a supported profile alignment.",
    ),
    Match.when(
      { tag: "unsupportedChoices" },
      () =>
        "Finalized build must carry exactly the supported choices for the selected progression.",
    ),
    Match.when(
      { tag: "selectedFeatPrerequisitesNotMet" },
      () =>
        "Selected feat prerequisites must be met before applying its Ability Score Increase.",
    ),
    Match.when(
      { tag: "duplicateMagicInitiateSpellList" },
      () => "Magic Initiate can be selected only once for each spell list.",
    ),
    Match.when(
      { tag: "missingSpellcastingFacts" },
      () =>
        "Finalized build must have authored spellcasting facts for the selected class levels.",
    ),
    Match.when(
      { tag: "preparedSpellSelectionMismatch" },
      () =>
        "Finalized prepared spells must be selected from the spellbook and match available Spell Slot levels.",
    ),
    Match.when(
      { tag: "preparedSpellListExpansionExceeded" },
      () =>
        "Finalized prepared spells from added spell lists exceed what gained and replaced prepared spells allow.",
    ),
    Match.when(
      { tag: "duplicateWizardSpellbookSelection" },
      () =>
        "Finalized spellbook selections must be distinct across class and feature grants.",
    ),
    Match.when(
      { tag: "unsupportedEquipmentSelection" },
      () => "Finalized build must own supported purchased equipment.",
    ),
    Match.exhaustive,
  );
}

function characterBuildProjectionCauseMessage(
  cause: CharacterBuildProjectionCause,
): string {
  return Match.value(cause).pipe(
    Match.when(
      { tag: "missingStartingClassFacts" },
      ({ projection, classUnitId }) =>
        `Cannot derive ${projection} without starting class facts: ${classUnitId}.`,
    ),
    Match.when(
      { tag: "missingHitPointMaximumGrantSourceUnit" },
      ({ sourceUnitId }) =>
        `Cannot derive Hit Point maximum without grant source Unit: ${sourceUnitId}.`,
    ),
    Match.when(
      { tag: "unsupportedHitPointMaximumGrant" },
      ({ sourceUnitId }) =>
        `Hit Point maximum grant on Unit ${sourceUnitId} must use a supported deterministic amount and level axis.`,
    ),
    Match.when(
      { tag: "unsupportedClassFeatureLanguage" },
      ({ featureUnitId, languageId }) =>
        `Unsupported class-feature language id ${languageId} on Unit ${featureUnitId}.`,
    ),
    Match.when(
      { tag: "duplicateClassFeatureLanguage" },
      ({ featureUnitId, language }) =>
        `Duplicate Character Build language ${language} from class feature Unit ${featureUnitId}.`,
    ),
    Match.when(
      { tag: "missingClassFeatureLanguageChoice" },
      ({ featureUnitId }) =>
        `Missing class-feature language choice for Unit ${featureUnitId}.`,
    ),
    Match.when(
      { tag: "classFeatureLanguageChoiceCountMismatch" },
      ({ featureUnitId, mismatch }) => {
        const counts =
          mismatch.tag === "missing"
            ? {
                expected: mismatch.receivedCount + mismatch.missingCount,
                received: mismatch.receivedCount,
              }
            : {
                expected: mismatch.expectedCount,
                received: mismatch.expectedCount + mismatch.extraCount,
              };
        return `Class-feature language choice on Unit ${featureUnitId} expected ${counts.expected} selection(s), received ${counts.received}.`;
      },
    ),
    Match.when(
      { tag: "unsupportedClassFeatureLanguageChoice" },
      ({ featureUnitId, optionId }) =>
        `Unsupported class-feature language choice option ${optionId} on Unit ${featureUnitId}.`,
    ),
    Match.when(
      { tag: "duplicateClassFeatureLanguageChoice" },
      ({ featureUnitId, language }) =>
        `Duplicate Character Build language ${language} from class feature choice Unit ${featureUnitId}.`,
    ),
    Match.when(
      { tag: "unprojectableAbilityCheckBonus" },
      ({ featureUnitId, optionId }) =>
        `Cannot project class-feature acquisition ability-check bonus for ${featureUnitId}:${optionId}.`,
    ),
    Match.when(
      { tag: "unsupportedEquipmentUnitId" },
      ({ equipmentUnitId }) =>
        `Unsupported equipment Unit id for Character Build: ${equipmentUnitId}.`,
    ),
    Match.when(
      { tag: "unsupportedEquipmentCost" },
      ({ equipmentUnitId, costGp }) =>
        `Equipment Unit ${equipmentUnitId} has unsupported GP cost ${costGp}.`,
    ),
    Match.when(
      { tag: "unsupportedStartingCurrency" },
      ({ sourceUnitId, coinsGp }) =>
        `Starting-equipment source ${sourceUnitId} has unsupported GP currency ${coinsGp}.`,
    ),
    Match.when(
      { tag: "currencySumOutsideCopperPieceAmountRange" },
      ({ source, components }) =>
        `The ${source} CP values cannot be represented as one Copper Piece Amount: ${components.join(", ")}.`,
    ),
    Match.when(
      { tag: "startingCurrencyInsufficientForEquipmentPurchases" },
      ({ availableCp, purchaseCostCp }) =>
        `Starting equipment purchases cost ${purchaseCostCp} CP but only ${availableCp} CP is available.`,
    ),
    Match.when({ tag: "unreadableUnit" }, ({ role, unitId, issues }) =>
      [
        `Cannot read ${role} Unit ${unitId}`,
        ...issues.map(surfaceReadIssueCauseMessage),
      ].join(": "),
    ),
    Match.when(
      { tag: "unknownUnit" },
      ({ role, unitId }) => `Cannot find ${role} Unit: ${unitId}.`,
    ),
    Match.when({ tag: "abilityScoreCapExceeded" }, (cap) =>
      abilityScoreCapExceededMessage(cap),
    ),
    Match.when(
      { tag: "unsupportedToolProficiency" },
      ({ source, toolId }) =>
        `Unsupported ${source} tool proficiency for Character Build: ${toolId}.`,
    ),
    Match.orElse(characterBuildProjectionCauseMessageRemaining),
  );
}

type RemainingCharacterBuildProjectionCause = Extract<
  CharacterBuildProjectionCause,
  {
    readonly tag:
      | "invalidChoiceOption"
      | "rolledHitDieResultAboveHitDie"
      | "constitutionModifierAtGainAboveCurrent"
      | "constitutionModifierAtGainBelowEarlier"
      | "invalidEldritchInvocationSelectionCount"
      | "unmetEldritchInvocationPrerequisite";
  }
>;

function characterBuildProjectionCauseMessageRemaining(
  cause: RemainingCharacterBuildProjectionCause,
): string {
  return Match.value(cause).pipe(
    Match.when(
      { tag: "invalidChoiceOption" },
      ({ optionId, reason }) =>
        `${choiceOptionDecodeCauseMessage(reason)} Selected option: ${optionId}`,
    ),
    Match.when(
      { tag: "rolledHitDieResultAboveHitDie" },
      ({ tag: _tag, ...issue }) => rolledHitDieResultAboveHitDieMessage(issue),
    ),
    Match.when(
      { tag: "constitutionModifierAtGainAboveCurrent" },
      ({ tag: _tag, ...issue }) =>
        constitutionModifierAtGainAboveCurrentMessage(issue),
    ),
    Match.when(
      { tag: "constitutionModifierAtGainBelowEarlier" },
      ({ tag: _tag, ...issue }) =>
        constitutionModifierAtGainBelowEarlierMessage(issue),
    ),
    Match.when(
      { tag: "invalidEldritchInvocationSelectionCount" },
      ({ warlockLevel, expectedCount, actualCount }) =>
        `A level ${warlockLevel} Warlock knows ${expectedCount} Eldritch Invocations; this build has ${actualCount}.`,
    ),
    Match.when(
      { tag: "unmetEldritchInvocationPrerequisite" },
      ({ invocationId }) =>
        `${invocationId} does not meet its Eldritch Invocation prerequisite.`,
    ),
    Match.exhaustive,
  );
}

function abilityScoreCapExceededMessage(
  cause: Extract<
    CharacterBuildProjectionCause,
    { readonly tag: "abilityScoreCapExceeded" }
  >,
): string {
  return Match.value(cause).pipe(
    Match.when({ source: "background" }, ({ ability, excess }) => {
      const maximum = BACKGROUND_ABILITY_SCORE_INCREASE_MAX_SCORE;
      return `Cannot apply background ability-score increase: ${ability} ${maximum + excess} would exceed ${maximum} by ${excess}.`;
    }),
    Match.when(
      { source: "classFeature" },
      ({ ability, maximum, excess }) =>
        `Cannot apply classFeature ability-score increase: ${ability} ${maximum + excess} would exceed ${maximum} by ${excess}.`,
    ),
    Match.exhaustive,
  );
}

function choiceOptionDecodeCauseMessage(
  cause: CreationChoiceOptionDecodeCause,
): string {
  return Match.value(cause).pipe(
    Match.when(
      { tag: "unsupportedAbility" },
      () => "Choice option encodes an unsupported ability score.",
    ),
    Match.when(
      { tag: "duplicateAbilities" },
      () => "Choice option must encode two distinct ability scores.",
    ),
    Match.when(
      { tag: "invalidAbilityScoreIncreaseValue" },
      ({ field, reason }) =>
        `Choice option has an invalid ability-score ${field}: ${reason}.`,
    ),
    Match.when(
      { tag: "invalidAbilityScoreIncreaseEncoding" },
      () => "Choice option does not encode an ability-score increase.",
    ),
    Match.when(
      { tag: "unsupportedWeaponCategory" },
      () => "Choice option encodes an unsupported weapon category.",
    ),
    Match.when(
      { tag: "unsupportedArmorCategory" },
      () => "Choice option encodes an unsupported armor category.",
    ),
    Match.when(
      { tag: "unsupportedToolProficiencyId" },
      () => "Choice option encodes an unsupported tool proficiency id.",
    ),
    Match.when(
      { tag: "invalidProficiencyEncoding" },
      () => "Choice option does not encode a proficiency grant subject.",
    ),
    Match.when(
      { tag: "unsupportedCharacterBuildToolProficiencyId" },
      () => "Expected a supported Character Build tool proficiency id.",
    ),
    Match.exhaustive,
  );
}

function surfaceReadIssueCauseMessage(
  issue: Extract<
    CharacterBuildProjectionCause,
    { tag: "unreadableUnit" }
  >["issues"][number],
): string {
  return Match.value(issue).pipe(
    Match.when({ code: "unsupportedUnitKind" }, () => "unsupported Unit kind"),
    Match.exhaustive,
  );
}

export function isSupportedFinalizableProgression(
  selections: Pick<FinalizedCharacterSelections, "progression">,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): boolean {
  return isSupportedProgression(selections.progression, supportProfile);
}

export function isSupportedBackgroundAbilityScoreIncrease(
  selection: BackgroundAbilityScoreIncreaseSelection,
  unitLibrary: UnitCatalog,
  backgroundUnitId: UnitRecord["id"],
  baseScores: AbilityScoreAssignment,
): boolean {
  const backgroundOption = unitLibrary.getUnit(backgroundUnitId);
  if (Option.isNone(backgroundOption)) return false;
  const background = backgroundOption.value;
  const projection = projectCharacterDefinition(background);
  if (projection.tag !== "readable" || projection.value.kind !== "background") {
    return false;
  }

  const eligible = projection.value.facts.abilityScoreIncrease.abilities;
  if (selection.kind === "oneEach") {
    return backgroundAbilityScoreIncreaseFitsCap(
      baseScores,
      backgroundAbilityScoreIncreaseDeltas(selection, eligible),
    );
  }

  return (
    eligible.includes(selection.plusTwo) &&
    eligible.includes(selection.plusOne) &&
    backgroundAbilityScoreIncreaseFitsCap(
      baseScores,
      backgroundAbilityScoreIncreaseDeltas(selection, eligible),
    )
  );
}

function allClassFactsForFinalization(
  progression: CharacterProgression,
  unitLibrary: UnitCatalog,
): Result.Result<ClassFactsByUnitId, ProjectionIssues> {
  return Result.map(
    traverseValidation(progressionClassUnitIds(progression), (classUnitId) =>
      classFactsEntryForFinalization(unitLibrary, classUnitId),
    ),
    (entries) => new Map(entries),
  );
}

function classFactsForSupport(
  progression: CharacterProgression,
  unitLibrary: UnitCatalog,
): SupportDependencyCollection<ClassFactsByUnitId> {
  const entries: Array<readonly [UnitRecord["id"], ClassCreationFacts]> = [];
  const issues: CharacterBuildProjectionIssue[] = [];
  for (const classUnitId of progressionClassUnitIds(progression)) {
    const entry = classFactsEntryForFinalization(unitLibrary, classUnitId);
    if (Result.isFailure(entry)) issues.push(entry.failure);
    else entries.push(entry.success);
  }
  return { value: new Map(entries), issues };
}

function classFactsEntryForFinalization(
  unitLibrary: UnitCatalog,
  classUnitId: UnitRecord["id"],
): Result.Result<
  readonly [UnitRecord["id"], ClassCreationFacts],
  CharacterBuildProjectionIssue
> {
  const classUnit = unitForFinalization(unitLibrary, classUnitId, "class");
  if (Result.isFailure(classUnit)) return Result.fail(classUnit.failure);
  const projection = projectForFinalization(
    classUnit.success,
    classUnitId,
    "class",
  );
  if (Result.isFailure(projection)) return Result.fail(projection.failure);
  if (projection.success.kind !== "class") {
    return Result.fail(
      unsupportedCharacterDefinitionKind(classUnitId, "class"),
    );
  }
  return Result.succeed([classUnitId, projection.success.facts]);
}

function fixedMulticlassProficiencySubjects(
  selections: Pick<FinalizedCharacterSelections, "progression">,
  classFactsByUnitId: ClassFactsByUnitId,
): readonly ProficiencyGrantSubject[] {
  const startingUnitId = startingClassUnitId(selections.progression);
  return [...classFactsByUnitId].flatMap(([classUnitId, facts]) =>
    classUnitId !== startingUnitId
      ? fixedProficiencySubjects(facts.multiclassProficiencies)
      : [],
  );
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

function characterBuildOriginFacts(
  selections: FinalizedCharacterSelections,
  progression: CharacterProgression,
  unitLibrary: UnitCatalog,
): Result.Result<
  {
    readonly classFactsByUnitId: ClassFactsByUnitId;
    readonly backgroundFacts: CharacterDefinitionBackgroundFacts;
    readonly speciesUnit: Extract<UnitRecord, { readonly kind: "species" }>;
    readonly speciesFacts: SpeciesCreationFacts;
  },
  FinalizationIssues
> {
  const classFactsByUnitId = characterBuildClassFacts(progression, unitLibrary);
  if (Result.isFailure(classFactsByUnitId))
    return Result.fail(classFactsByUnitId.failure);
  const backgroundFacts = characterBuildBackgroundFacts(
    selections.background,
    unitLibrary,
  );
  if (Result.isFailure(backgroundFacts))
    return Result.fail(backgroundFacts.failure);
  const species = characterBuildSpeciesFacts(selections.species, unitLibrary);
  if (Result.isFailure(species)) return Result.fail(species.failure);
  return Result.succeed({
    classFactsByUnitId: classFactsByUnitId.success,
    backgroundFacts: backgroundFacts.success,
    speciesUnit: species.success.unit,
    speciesFacts: species.success.facts,
  });
}

function characterBuildClassFacts(
  progression: CharacterProgression,
  unitLibrary: UnitCatalog,
): Result.Result<ClassFactsByUnitId, FinalizationIssues> {
  const facts = allClassFactsForFinalization(progression, unitLibrary);
  if (Result.isFailure(facts)) return Result.fail(facts.failure);
  const startingClassId = startingClassUnitId(progression);
  return facts.success.has(startingClassId)
    ? Result.succeed(facts.success)
    : Result.fail([
        characterBuildProjectionIssue({
          tag: "missingStartingClassFacts",
          projection: "characterBuild",
          classUnitId: startingClassId,
        }),
      ]);
}

function characterBuildBackgroundFacts(
  backgroundUnitId: UnitRecord["id"],
  unitLibrary: UnitCatalog,
): Result.Result<CharacterDefinitionBackgroundFacts, FinalizationIssues> {
  const unit = unitForFinalization(unitLibrary, backgroundUnitId, "background");
  if (Result.isFailure(unit)) return Result.fail([unit.failure]);
  const projection = projectForFinalization(
    unit.success,
    backgroundUnitId,
    "background",
  );
  if (Result.isFailure(projection)) return Result.fail([projection.failure]);
  return projection.success.kind === "background"
    ? Result.succeed(projection.success.facts)
    : Result.fail([
        unsupportedCharacterDefinitionKind(backgroundUnitId, "background"),
      ]);
}

function characterBuildSpeciesFacts(
  speciesUnitId: UnitRecord["id"],
  unitLibrary: UnitCatalog,
): Result.Result<
  {
    readonly unit: Extract<UnitRecord, { readonly kind: "species" }>;
    readonly facts: SpeciesCreationFacts;
  },
  FinalizationIssues
> {
  const unit = unitForFinalization(unitLibrary, speciesUnitId, "species");
  if (Result.isFailure(unit)) return Result.fail([unit.failure]);
  const projection = projectForFinalization(
    unit.success,
    speciesUnitId,
    "species",
  );
  if (Result.isFailure(projection)) return Result.fail([projection.failure]);
  return projection.success.kind === "species" &&
    unit.success.kind === "species"
    ? Result.succeed({ unit: unit.success, facts: projection.success.facts })
    : Result.fail([
        unsupportedCharacterDefinitionKind(speciesUnitId, "species"),
      ]);
}

type CharacterBuildScoresAndProgression = {
  readonly abilityScores: AbilityScoreAssignment;
  readonly progression: CharacterBuildProgression;
};

function characterBuildScoresAndProgression(
  selections: FinalizedCharacterSelections,
  progression: CharacterProgression,
  backgroundFacts: CharacterDefinitionBackgroundFacts,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildScoresAndProgression, FinalizationIssues> {
  const backgroundScores = applyBackgroundAbilityScoreIncrease(
    selections.abilityScoreGeneration.assignedScores,
    selections.backgroundAbilityScoreIncrease,
    backgroundFacts.abilityScoreIncrease.abilities,
  );
  if (Result.isFailure(backgroundScores))
    return Result.fail([backgroundScores.failure]);
  const increases = classFeatureAbilityScoreIncreaseAcquisitions({
    selections,
    progression,
    unitLibrary,
  });
  if (Result.isFailure(increases)) return Result.fail(increases.failure);
  const abilityScores = applyClassFeatureAbilityScoreIncreases(
    backgroundScores.success,
    increases.success.flatMap(({ deltas }) => deltas),
  );
  if (Result.isFailure(abilityScores))
    return Result.fail(abilityScores.failure);
  return Result.succeed({
    abilityScores: abilityScores.success,
    progression: characterBuildProgression({
      progression,
      constitutionAfterBackground: backgroundScores.success.con,
      increases: increases.success,
    }),
  });
}

/**
 * The draft's levels after 1, each recording the Constitution modifier before
 * its own class-feature score increases (Level Advancement steps 2 and 5).
 */
function characterBuildProgression(input: {
  readonly progression: CharacterProgression;
  readonly constitutionAfterBackground: number;
  readonly increases: readonly ClassFeatureAbilityScoreIncreaseAcquisition[];
}): CharacterBuildProgression {
  return {
    ...input.progression,
    advancements: input.progression.advancements.map((advancement, index) => {
      const levelBefore = computeTotalLevel({
        ...input.progression,
        advancements: input.progression.advancements.slice(0, index),
      });
      return {
        ...advancement,
        constitutionModifierAtGain: abilityModifier(
          abilityScoreIncreasesThrough(input.increases, levelBefore)
            .filter(({ ability }) => ability === "con")
            .reduce(
              (score, { increase }) => score + increase,
              input.constitutionAfterBackground,
            ),
        ),
      };
    }),
  };
}

type ClassFeatureAbilityScoreIncreaseAcquisition = {
  readonly acquiredAtLevel: CharacterClassLevel;
  readonly deltas: readonly AbilityScoreIncreaseDeltaWithCap[];
};

/** The score increases a character has gained by the end of `characterLevel`. */
function abilityScoreIncreasesThrough(
  increases: readonly ClassFeatureAbilityScoreIncreaseAcquisition[],
  characterLevel: CharacterClassLevel,
): readonly AbilityScoreIncreaseDeltaWithCap[] {
  return increases
    .filter(({ acquiredAtLevel }) => acquiredAtLevel <= characterLevel)
    .flatMap(({ deltas }) => deltas);
}

function classFeatureAbilityScoreIncreaseAcquisitions(input: {
  readonly selections: FinalizedCharacterSelections;
  readonly progression: CharacterProgression;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly ClassFeatureAbilityScoreIncreaseAcquisition[],
  FinalizationIssues
> {
  const selections = unitChoiceSelections(input.selections).filter(
    (selection) =>
      selection.source.choiceKey ===
      CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  );
  const acquisitions = traverseValidation(
    selections,
    (
      selection,
    ): Result.Result<
      ClassFeatureAbilityScoreIncreaseAcquisition,
      FinalizationIssues
    > => {
      const acquisition = selectedFeatAcquisitionProgression(
        selection,
        input.progression,
        input.unitLibrary,
      );
      /* v8 ignore next -- @preserve -- The feat prerequisite gate resolves the acquisition of each supported score choice. */
      if (acquisition === undefined)
        return Result.fail([
          unsupportedFinalizationIssue({
            tag: "selectedFeatPrerequisitesNotMet",
          }),
        ]);
      const deltas = traverseValidation(
        choiceSelectionOptionIds(selection),
        (optionId) =>
          Result.mapError(
            decodeAbilityScoreIncreaseOptionId(optionId),
            choiceOptionCodecProjectionIssue,
          ),
      );
      /* v8 ignore next -- @preserve -- Supported score choices retain codec-emitted ids. */
      if (Result.isFailure(deltas)) return Result.fail(deltas.failure);
      return Result.succeed({
        acquiredAtLevel: computeTotalLevel(acquisition),
        deltas: deltas.success.flat(),
      });
    },
  );
  return Result.mapError(acquisitions, EffectArray.flatten);
}

type CharacterBuildProjectionInput = {
  readonly supportedSelections: ExecutableSupportSelections;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
};

function characterBuildMechanics(
  input: CharacterBuildProjectionInput,
  selections: FinalizedCharacterSelections,
  progression: CharacterProgression,
  classFactsByUnitId: ClassFactsByUnitId,
): Result.Result<
  {
    readonly proficiencyChoices: readonly CharacterBuildProficiencyChoiceSubject[];
    readonly buildSpellcasting: CharacterBuildSpellcasting | undefined;
    readonly buildFeatures: readonly CharacterBuildFeature[];
    readonly classFeatureLanguages: readonly CharacterBuildClassFeatureLanguage[];
    readonly buildEquipment: CharacterBuildEquipment;
  },
  FinalizationIssues
> {
  const proficiencyChoices = selectedBuildProficiencyChoiceSubjects(
    selections,
    input.unitLibrary,
  );
  if (Result.isFailure(proficiencyChoices))
    return Result.fail(proficiencyChoices.failure);
  const buildSpellcasting = finalizedBuildSpellcasting({
    classFactsByUnitId,
    selections,
    supportedSelections: input.supportedSelections,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(buildSpellcasting))
    return Result.fail(buildSpellcasting.failure);
  const bonusFeatures =
    finalizedClassFeatureAcquisitionAbilityCheckBonusFeatures(
      input.supportedSelections.unitChoices,
      input.unitLibrary,
    );
  if (Result.isFailure(bonusFeatures))
    return Result.fail(bonusFeatures.failure);
  const buildFeatures: readonly CharacterBuildFeature[] = [
    ...finalizedClassChoiceFeaturesForSupportedChoices(
      input.supportedSelections.unitChoices,
    ),
    ...classFeatureAcquisitionOptionFeatures(
      input.supportedSelections.unitChoices,
      input.unitLibrary,
    ),
    ...bonusFeatures.success,
  ];
  const classFeatureLanguages = finalizedClassFeatureLanguages({
    progression,
    originLanguages: selections.languages,
    features: buildFeatures,
    unitChoices: input.supportedSelections.unitChoices,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(classFeatureLanguages))
    return Result.fail(classFeatureLanguages.failure);
  const buildEquipment = finalizedBuildEquipmentForSupportedLoadoutChoices(
    selections,
    input.supportedSelections.loadoutChoices,
    input.unitLibrary,
    input.supportProfile,
  );
  if (Result.isFailure(buildEquipment))
    return Result.fail(buildEquipment.failure);
  return Result.succeed({
    proficiencyChoices: proficiencyChoices.success,
    buildSpellcasting: buildSpellcasting.success,
    buildFeatures,
    classFeatureLanguages: classFeatureLanguages.success,
    buildEquipment: buildEquipment.success,
  });
}

function buildCharacterBuild(
  input: CharacterBuildProjectionInput,
): Result.Result<CharacterBuildProjection, FinalizationIssues> {
  const { selections } = input.supportedSelections;
  const progression = input.supportedSelections.progression;
  const origins = characterBuildOriginFacts(
    selections,
    progression,
    input.unitLibrary,
  );
  if (Result.isFailure(origins)) return Result.fail(origins.failure);
  const { classFactsByUnitId, backgroundFacts, speciesUnit, speciesFacts } =
    origins.success;
  const speciesChoiceFacts = finalizedSpeciesChoiceFacts(
    selections,
    speciesUnit,
    speciesFacts,
    input.unitLibrary,
  );
  /* v8 ignore start -- @preserve -- The support gate already proved the species source agrees with its selected choices. */
  if (Result.isFailure(speciesChoiceFacts)) {
    return Result.fail(speciesChoiceFacts.failure);
  }
  /* v8 ignore stop -- @preserve */
  const scoresAndProgression = characterBuildScoresAndProgression(
    selections,
    progression,
    backgroundFacts,
    input.unitLibrary,
  );
  if (Result.isFailure(scoresAndProgression))
    return Result.fail(scoresAndProgression.failure);
  const mechanics = characterBuildMechanics(
    input,
    selections,
    progression,
    classFactsByUnitId,
  );
  if (Result.isFailure(mechanics)) return Result.fail(mechanics.failure);
  const {
    proficiencyChoices,
    buildSpellcasting,
    buildFeatures,
    classFeatureLanguages,
    buildEquipment,
  } = mechanics.success;
  const magicInitiateSpellAccesses = finalizedMagicInitiateSpellAccesses(
    selections,
    buildFeatures,
    input.unitLibrary,
  );
  return Result.succeed({
    progression: scoresAndProgression.success.progression,
    background: selections.background,
    species: selections.species,
    ...(selections.speciesSize === undefined
      ? {}
      : { speciesSize: selections.speciesSize }),
    ...(speciesChoiceFacts.success === undefined
      ? {}
      : { speciesChoiceFacts: speciesChoiceFacts.success }),
    originLanguages: selections.languages,
    classFeatureLanguages,
    alignment: selections.alignment,
    abilityScores: scoresAndProgression.success.abilityScores,
    proficiencyChoices,
    features: buildFeatures,
    ...(buildSpellcasting == null ? {} : { spellcasting: buildSpellcasting }),
    magicInitiateSpellAccesses,
    equipment: buildEquipment,
  });
}

function finalizedMagicInitiateSpellAccesses(
  selections: FinalizedCharacterSelections,
  features: readonly CharacterBuildFeature[],
  unitLibrary: UnitCatalog,
): readonly CharacterBuildMagicInitiateSpellAccess[] {
  const selectedFeatUnitIds = [
    ...(() => {
      const background = unitLibrary.getUnit(selections.background);
      if (Option.isNone(background)) return [];
      const projection = projectCharacterDefinition(background.value);
      return projection.tag === "readable" &&
        projection.value.kind === "background"
        ? [projection.value.facts.originFeatId]
        : [];
    })(),
    ...characterBuildSpeciesOriginFeatUnitIds({
      species: selections.species,
      features,
      unitLibrary,
    }),
  ];

  return selectedFeatUnitIds.flatMap((featUnitId) =>
    finalizedMagicInitiateSpellAccessForFeat({
      selections,
      featUnitId,
      unitLibrary,
    }),
  );
}

function finalizedMagicInitiateSpellAccessForFeat(input: {
  readonly selections: FinalizedCharacterSelections;
  readonly featUnitId: UnitRecord["id"];
  readonly unitLibrary: UnitCatalog;
}): readonly CharacterBuildMagicInitiateSpellAccess[] {
  const featUnit = input.unitLibrary.getUnit(input.featUnitId);
  if (Option.isNone(featUnit)) return [];
  const facts = readMagicInitiateSpellAccessSourceFacts(featUnit.value);
  if (facts.tag !== "readable") return [];
  const cantrips = selectedUnitChoiceOptionUnitIds(
    input.selections,
    input.featUnitId,
    ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY,
  );
  const levelOneSpells = selectedUnitChoiceOptionUnitIds(
    input.selections,
    input.featUnitId,
    ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY,
  );
  const abilityOptionIds = selectedUnitChoiceOptionIds(
    input.selections,
    input.featUnitId,
    ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY,
  );
  const firstCantrip = cantrips[0];
  const secondCantrip = cantrips[1];
  const levelOneSpell = levelOneSpells[0];
  const spellcastingAbility = magicInitiateSpellcastingAbility(
    abilityOptionIds[0],
  );
  const selection = finalizedMagicInitiateSpellAccessSelection({
    cantrips,
    expectedCantripCount: facts.value.selectedCantrips.count,
    firstCantrip,
    secondCantrip,
    levelOneSpells,
    expectedLevelOneSpellCount: facts.value.selectedLevelOneSpell.count,
    levelOneSpell,
    spellcastingAbility,
    abilityOptionCount: abilityOptionIds.length,
  });
  return selection === undefined
    ? []
    : [
        {
          featUnitId: input.featUnitId,
          spellcastingAbility: selection.spellcastingAbility,
          cantrips: selection.cantrips,
          levelOneSpell: selection.levelOneSpell,
        },
      ];
}

function finalizedMagicInitiateSpellAccessSelection(input: {
  readonly cantrips: readonly UnitRecord["id"][];
  readonly expectedCantripCount: number;
  readonly firstCantrip: UnitRecord["id"] | undefined;
  readonly secondCantrip: UnitRecord["id"] | undefined;
  readonly levelOneSpells: readonly UnitRecord["id"][];
  readonly expectedLevelOneSpellCount: number;
  readonly levelOneSpell: UnitRecord["id"] | undefined;
  readonly spellcastingAbility:
    | CharacterBuildMagicInitiateSpellAccess["spellcastingAbility"]
    | undefined;
  readonly abilityOptionCount: number;
}):
  | {
      readonly spellcastingAbility: CharacterBuildMagicInitiateSpellAccess["spellcastingAbility"];
      readonly cantrips: readonly [UnitRecord["id"], UnitRecord["id"]];
      readonly levelOneSpell: UnitRecord["id"];
    }
  | undefined {
  if (
    input.firstCantrip === undefined ||
    input.secondCantrip === undefined ||
    input.cantrips.length !== input.expectedCantripCount ||
    input.levelOneSpell === undefined ||
    input.levelOneSpells.length !== input.expectedLevelOneSpellCount ||
    input.spellcastingAbility === undefined ||
    input.abilityOptionCount !== 1
  ) {
    return undefined;
  }
  return {
    spellcastingAbility: input.spellcastingAbility,
    cantrips: [input.firstCantrip, input.secondCantrip],
    levelOneSpell: input.levelOneSpell,
  };
}

function selectedUnitChoiceOptionIds(
  selections: FinalizedCharacterSelections,
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): readonly CreationChoiceOptionId[] {
  return selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.unitId === unitId &&
    selection.source.choiceKey === choiceKey
      ? selection.options.map(({ optionId }) => optionId)
      : [],
  );
}

function selectedUnitChoiceOptionUnitIds(
  selections: FinalizedCharacterSelections,
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): readonly UnitRecord["id"][] {
  return selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.unitId === unitId &&
    selection.source.choiceKey === choiceKey
      ? selection.options.flatMap(({ unitRef }) =>
          unitRef === undefined ? [] : [unitRef.unitId],
        )
      : [],
  );
}

function magicInitiateSpellcastingAbility(
  optionId: CreationChoiceOptionId | undefined,
): MagicInitiateSpellcastingAbility | undefined {
  return MAGIC_INITIATE_SPELLCASTING_ABILITY_OPTIONS.find(
    (ability) => ability === optionId,
  );
}

type HigherLevelHitPointGainFacts = {
  readonly hitPointDie: number;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly constitutionModifierAtGain: number;
};

type CharacterHitPointMaximumFacts = {
  readonly startingHitPointDie: number;
  readonly constitutionModifier: number;
  readonly higherLevelHitPointGains: readonly HigherLevelHitPointGainFacts[];
  readonly hitPointMaximumBonus: number;
};

function higherLevelHitDieValue(facts: HigherLevelHitPointGainFacts): number {
  return Match.value(facts.hitPointRule).pipe(
    Match.when(
      { tag: "fixedHigherLevelGain" },
      () => Math.floor(facts.hitPointDie / 2) + 1,
    ),
    Match.when(
      { tag: "rolledHigherLevelGain" },
      ({ hitDieResult }) => hitDieResult,
    ),
    Match.exhaustive,
  );
}

/**
 * RAW: character-creation.md Level Advancement. Step 2 gains the Hit Die value
 * plus the modifier at the time, minimum 1; step 5 adds 1 for each later +1.
 * The caller has checked that no level records a modifier above the current.
 */
function higherLevelHitPointGain(input: {
  readonly gain: HigherLevelHitPointGainFacts;
  readonly constitutionModifier: number;
}): number {
  return (
    Math.max(
      1,
      higherLevelHitDieValue(input.gain) +
        input.gain.constitutionModifierAtGain,
    ) +
    input.constitutionModifier -
    input.gain.constitutionModifierAtGain
  );
}

function normalHitPointMaximum(facts: CharacterHitPointMaximumFacts): number {
  return (
    facts.startingHitPointDie +
    facts.constitutionModifier +
    facts.higherLevelHitPointGains.reduce(
      (total, gain) =>
        total +
        higherLevelHitPointGain({
          gain,
          constitutionModifier: facts.constitutionModifier,
        }),
      0,
    ) +
    facts.hitPointMaximumBonus
  );
}

/**
 * A draft's rolled Hit Die results above their Hit Dice, once every class has
 * its facts. A class without facts already has its own finalization issue.
 */
function draftRolledHitDieResultIssues(
  progression: CharacterProgression,
  classFacts: SupportDependencyCollection<ClassFactsByUnitId>,
): readonly CharacterBuildProjectionIssue[] {
  return classFacts.issues.length === 0
    ? rolledHitDieResultIssues(progression, classFacts.value)
    : [];
}

/**
 * A built character's levels that its Hit Point maximum can't count: a rolled
 * result above the Hit Die, or a recorded modifier below an earlier level's or
 * above the current one.
 */
function characterBuildHitPointLevelIssues(
  progression: CharacterBuildProgression,
  classFactsByUnitId: ClassFactsByUnitId,
  constitutionModifier: number,
): readonly CharacterBuildProjectionIssue[] {
  return [
    ...rolledHitDieResultIssues(progression, classFactsByUnitId),
    ...constitutionModifiersAtGainAboveCurrent(
      progression,
      constitutionModifier,
    ).map((issue) =>
      characterBuildProjectionIssue({
        tag: "constitutionModifierAtGainAboveCurrent",
        ...issue,
      }),
    ),
    ...constitutionModifiersAtGainBelowEarlier(progression).map((issue) =>
      characterBuildProjectionIssue({
        tag: "constitutionModifierAtGainBelowEarlier",
        ...issue,
      }),
    ),
  ];
}

/**
 * A level's rolled Hit Die result above its class's Hit Die. A draft, a level
 * gain and a stored sheet are all checked against the class facts.
 */
function rolledHitDieResultIssues(
  progression: CharacterProgression,
  classFactsByUnitId: ClassFactsByUnitId,
): readonly CharacterBuildProjectionIssue[] {
  return progression.advancements.flatMap((advancement) => {
    const classFacts = classFactsByUnitId.get(advancement.classUnitId);
    /* v8 ignore next -- @preserve -- Both callers run this only once class facts exist for every class in the progression. */
    if (classFacts === undefined) return [];
    return Option.match(
      rolledHitDieResultAboveHitDie({
        classUnitId: advancement.classUnitId,
        hitPointRule: advancement.hitPointRule,
        hitPointDie: classFacts.hitPointDie,
      }),
      {
        onNone: () => [],
        onSome: (issue) => [
          characterBuildProjectionIssue({
            tag: "rolledHitDieResultAboveHitDie",
            ...issue,
          }),
        ],
      },
    );
  });
}

export function characterBuildHitPoints(
  build: Pick<
    CharacterBuild,
    "progression" | "species" | "abilityScores" | "equipment" | "features"
  >,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildHitPoints, ProjectionIssues> {
  const classFactsByUnitId = allClassFactsForFinalization(
    build.progression,
    unitLibrary,
  );
  if (Result.isFailure(classFactsByUnitId)) {
    return Result.fail(classFactsByUnitId.failure);
  }

  const startingClassFacts = classFactsByUnitId.success.get(
    startingClassUnitId(build.progression),
  );
  /* v8 ignore start -- @preserve -- allClassFactsForFinalization just populated this map from the same nonempty progression. */
  if (startingClassFacts == null) {
    return Result.fail([
      characterBuildProjectionIssue({
        tag: "missingStartingClassFacts",
        projection: "hitPoints",
        classUnitId: startingClassUnitId(build.progression),
      }),
    ]);
  }
  /* v8 ignore stop -- @preserve */

  const hitPointMaximumGrantBonus = hitPointMaximumGrantBonusTotal(
    build,
    unitLibrary,
  );
  if (Result.isFailure(hitPointMaximumGrantBonus)) {
    return Result.fail(hitPointMaximumGrantBonus.failure);
  }

  const levelIssues = nonEmptyReadonlyArray(
    characterBuildHitPointLevelIssues(
      build.progression,
      classFactsByUnitId.success,
      abilityModifier(build.abilityScores.con),
    ),
  );
  if (levelIssues !== undefined) return Result.fail(levelIssues);

  const maximum = normalHitPointMaximum({
    startingHitPointDie: startingClassFacts.hitPointDie,
    constitutionModifier: abilityModifier(
      characterBuildAbilityScoresInEffect(build, unitLibrary).con,
    ),
    higherLevelHitPointGains: build.progression.advancements.flatMap(
      (advancement) => {
        const facts = classFactsByUnitId.success.get(advancement.classUnitId);
        /* v8 ignore start -- @preserve -- allClassFactsForFinalization populated this map from the same progression advancements. */
        return facts == null
          ? []
          : [
              {
                hitPointDie: facts.hitPointDie,
                hitPointRule: advancement.hitPointRule,
                constitutionModifierAtGain:
                  advancement.constitutionModifierAtGain,
              },
            ];
        /* v8 ignore stop -- @preserve */
      },
    ),
    hitPointMaximumBonus: hitPointMaximumGrantBonus.success,
  });

  return Result.succeed({
    maximum: hp(maximum),
    hitDice: progressionClassLevels(build.progression).flatMap((entry) => {
      const facts = classFactsByUnitId.success.get(entry.classUnitId);
      /* v8 ignore start -- @preserve -- allClassFactsForFinalization populated this map from the same progression class ids. */
      return facts == null
        ? []
        : [
            {
              classUnitId: entry.classUnitId,
              dieSize: hitDieSize(facts.hitPointDie),
              total: hitDieTotal(entry.classLevel),
            },
          ];
      /* v8 ignore stop -- @preserve */
    }),
  });
}

function hitPointMaximumGrantBonusTotal(
  build: Pick<CharacterBuild, "progression" | "species" | "features">,
  unitLibrary: UnitCatalog,
): Result.Result<number, ProjectionIssues> {
  let total = 0;
  const issues: CharacterBuildProjectionIssue[] = [];

  const speciesTraitIds = speciesTraitUnitIdsForHitPointProjection(
    build,
    unitLibrary,
  );
  if (Result.isFailure(speciesTraitIds)) {
    issues.push(speciesTraitIds.failure);
  }
  const sourceUnitIds = uniqueValues([
    ...characterBuildFeatureUnitIds(build, unitLibrary),
    ...(Result.isSuccess(speciesTraitIds) ? speciesTraitIds.success : []),
  ]);
  for (const sourceUnitId of sourceUnitIds) {
    const projection = hitPointMaximumGrantBonusForSourceUnit({
      build,
      unitLibrary,
      sourceUnitId,
    });
    total += projection.total;
    issues.push(...projection.issues);
  }

  const collectedIssues = nonEmptyReadonlyArray(issues);
  return collectedIssues === undefined
    ? Result.succeed(total)
    : Result.fail(collectedIssues);
}

type HitPointMaximumGrantProjection = {
  readonly total: number;
  readonly issues: readonly CharacterBuildProjectionIssue[];
};

function hitPointMaximumGrantBonusForSourceUnit(input: {
  readonly build: Pick<CharacterBuild, "progression">;
  readonly unitLibrary: UnitCatalog;
  readonly sourceUnitId: UnitRecord["id"];
}): HitPointMaximumGrantProjection {
  const unit = input.unitLibrary.getUnit(input.sourceUnitId);
  if (Option.isNone(unit)) {
    return {
      total: 0,
      issues: [
        characterBuildProjectionIssue({
          tag: "missingHitPointMaximumGrantSourceUnit",
          sourceUnitId: input.sourceUnitId,
        }),
      ],
    };
  }
  const feature = projectCharacterCreationFeature(unit.value);
  if (feature.tag !== "readable") {
    return { total: 0, issues: [] };
  }
  const sourceClassLevelResult =
    feature.value.kind === "class_feature"
      ? characterBuildClassFeatureOwnerLevel({
          build: input.build,
          unitLibrary: input.unitLibrary,
          feature: feature.value.facts,
        })
      : undefined;
  const sourceClassLevel =
    sourceClassLevelResult !== undefined &&
    Result.isSuccess(sourceClassLevelResult)
      ? sourceClassLevelResult.success
      : undefined;
  const components: PassiveMechanics[] =
    feature.value.facts.mechanics.family === "composite"
      ? feature.value.facts.mechanics.parts.filter(
          (part): part is PassiveMechanics => part.family === "passive",
        )
      : feature.value.facts.mechanics.family === "passive"
        ? [feature.value.facts.mechanics]
        : [];
  return hitPointMaximumGrantBonusForComponents({
    components,
    characterLevel: computeTotalLevel(input.build.progression),
    sourceClassLevel,
    sourceUnitId: input.sourceUnitId,
  });
}

function hitPointMaximumGrantBonusForComponents(input: {
  readonly components: readonly PassiveMechanics[];
  readonly characterLevel: number;
  readonly sourceClassLevel: number | undefined;
  readonly sourceUnitId: UnitRecord["id"];
}): HitPointMaximumGrantProjection {
  let total = 0;
  const issues: CharacterBuildProjectionIssue[] = [];
  for (const component of input.components) {
    for (const grant of component.grants) {
      if (grant.kind !== "modify_max_hp" || grant.direction !== "increase") {
        continue;
      }
      const bonus = deterministicHitPointMaximumDelta(grant.delta, {
        characterLevel: input.characterLevel,
        sourceClassLevel: input.sourceClassLevel,
      });
      if (bonus === undefined) {
        issues.push(
          characterBuildProjectionIssue({
            tag: "unsupportedHitPointMaximumGrant",
            sourceUnitId: input.sourceUnitId,
          }),
        );
        continue;
      }
      total += bonus;
    }
  }
  return { total, issues };
}

function deterministicHitPointMaximumDelta(
  delta: HitPointMaximumDelta,
  levels: {
    readonly characterLevel: number;
    readonly sourceClassLevel: number | undefined;
  },
): number | undefined {
  return Match.value(delta).pipe(
    Match.when({ kind: "fixed" }, (fixed) =>
      deterministicFlatDiceExpr(fixed.expr),
    ),
    Match.when({ kind: "linear_per_level" }, (linear) => {
      const scaleLevel =
        linear.axis === "character"
          ? levels.characterLevel
          : linear.axis === "class"
            ? levels.sourceClassLevel
            : undefined;
      if (scaleLevel === undefined) return undefined;
      const base = deterministicFlatDiceExpr(linear.base);
      const perLevel = deterministicFlatDiceDelta(linear.perLevel);
      if (base === undefined || perLevel === undefined) return undefined;
      return base + Math.max(0, scaleLevel - linear.startingAtLevel) * perLevel;
    }),
    Match.when({ kind: "threshold_tiers" }, () => undefined),
    Match.when({ kind: "threshold_tiers_exploding_max_die" }, () => undefined),
    Match.when({ kind: "resource_spent" }, () => undefined),
    Match.when({ kind: "proficiency_bonus" }, () => undefined),
    Match.when({ kind: "resource_spent_linear" }, () => undefined),
    Match.when({ kind: "linked" }, () => undefined),
    Match.exhaustive,
  );
}

function deterministicFlatDiceExpr(amount: DiceExpr): number | undefined {
  /* v8 ignore start -- @preserve -- This helper exists only to reject malformed nondeterministic maximum-HP grants; admitted grants use explicit flat expressions. */
  return amount.dice === 0 ? (amount.flat ?? 0) : undefined;
  /* v8 ignore stop -- @preserve */
}

function deterministicFlatDiceDelta(amount: DiceExprDelta): number | undefined {
  /* v8 ignore start -- @preserve -- This helper exists only to reject malformed nondeterministic maximum-HP deltas; admitted grants use explicit flat deltas. */
  return (amount.dice ?? 0) === 0 ? (amount.flat ?? 0) : undefined;
  /* v8 ignore stop -- @preserve */
}

// UNIT-PROFILE-COVERAGE: runtime-owner character-creation.saving-throw-proficiency-grant
export function characterBuildProficiencies(
  build: Pick<
    CharacterBuild,
    "progression" | "background" | "proficiencyChoices"
  >,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildProficiencies, ProjectionIssues> {
  const classFactsByUnitId = allClassFactsForFinalization(
    build.progression,
    unitLibrary,
  );
  if (Result.isFailure(classFactsByUnitId)) {
    return Result.fail(classFactsByUnitId.failure);
  }

  const startingClassFacts = classFactsByUnitId.success.get(
    startingClassUnitId(build.progression),
  );
  /* v8 ignore start -- @preserve -- allClassFactsForFinalization just populated this map from the same nonempty progression. */
  if (startingClassFacts == null) {
    return Result.fail([
      characterBuildProjectionIssue({
        tag: "missingStartingClassFacts",
        projection: "proficiencies",
        classUnitId: startingClassUnitId(build.progression),
      }),
    ]);
  }
  /* v8 ignore stop -- @preserve */

  const backgroundUnit = unitForFinalization(
    unitLibrary,
    build.background,
    "background",
  );
  if (Result.isFailure(backgroundUnit))
    return Result.fail([backgroundUnit.failure]);
  const backgroundProjection = projectForFinalization(
    backgroundUnit.success,
    build.background,
    "background",
  );
  if (Result.isFailure(backgroundProjection)) {
    return Result.fail([backgroundProjection.failure]);
  }
  if (backgroundProjection.success.kind !== "background") {
    return Result.fail([
      unsupportedCharacterDefinitionKind(build.background, "background"),
    ]);
  }

  const multiclassSubjects = fixedMulticlassProficiencySubjects(
    {
      progression: build.progression,
    },
    classFactsByUnitId.success,
  );
  const multiclassTools =
    finalizedBuildSurfaceToolProficiencyIds(multiclassSubjects);
  /* v8 ignore start -- @preserve -- Supported multiclass tool grants already carry ids admitted by the shared tool codec. */
  if (Result.isFailure(multiclassTools))
    return Result.fail(multiclassTools.failure);
  /* v8 ignore stop -- @preserve */
  const startingClassTools = finalizedBuildSurfaceToolProficiencyIds(
    fixedToolProficiencySubjects(startingClassFacts.toolProficiencies),
  );
  /* v8 ignore start -- @preserve -- Supported starting-class tool grants already carry ids admitted by the shared tool codec. */
  if (Result.isFailure(startingClassTools)) {
    return Result.fail(startingClassTools.failure);
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    savingThrows: uniqueValues([
      ...startingClassFacts.savingThrowProficiencies,
      ...projectCharacterCreationClassFeatureSources(
        [...classFactsByUnitId.success].flatMap(([classUnitId, facts]) =>
          earnedClassFeatureUnitIds(
            facts,
            classLevelForUnit(build.progression, classUnitId),
          ),
        ),
        unitLibrary,
      ).flatMap(({ facts: { mechanics } }) =>
        mechanics.family === "saving_throw_proficiency_grant"
          ? mechanics.abilities
          : [],
      ),
    ]),
    skills: uniqueValues([
      ...backgroundProjection.success.facts.skillProficiencies,
      ...build.proficiencyChoices.flatMap((subject) =>
        subject.kind === "skill" || subject.kind === "skill_expertise"
          ? [subject.skill]
          : [],
      ),
    ]),
    expertise: uniqueValues(
      build.proficiencyChoices.flatMap((subject) =>
        subject.kind === "skill_expertise" ? [subject.skill] : [],
      ),
    ),
    weapon: uniqueValues([
      ...startingClassFacts.weaponProficiencies.flatMap((proficiency) =>
        proficiency.kind === "weapon_category" ? [proficiency.category] : [],
      ),
      ...multiclassSubjects.flatMap((subject) =>
        subject.kind === "weapon_category" ? [subject.category] : [],
      ),
      ...build.proficiencyChoices.flatMap((subject) =>
        subject.kind === "weapon_category" ? [subject.category] : [],
      ),
    ]),
    weaponPropertyFilters: uniqueValues(
      startingClassFacts.weaponProficiencies.flatMap((proficiency) =>
        proficiency.kind === "weapon_category_with_properties"
          ? [proficiency]
          : [],
      ),
    ),
    tools: uniqueValues([
      ...startingClassTools.success,
      ...multiclassTools.success,
      ...build.proficiencyChoices.flatMap((subject) =>
        subject.kind === "tool" ? [subject.toolId] : [],
      ),
    ]),
  });
}

export function characterBuildArmorTraining(
  build: Pick<CharacterBuild, "progression" | "proficiencyChoices">,
  unitLibrary: UnitCatalog,
): Result.Result<readonly ArmorTrainingCategory[], ProjectionIssues> {
  const classFactsByUnitId = allClassFactsForFinalization(
    build.progression,
    unitLibrary,
  );
  if (Result.isFailure(classFactsByUnitId)) {
    return Result.fail(classFactsByUnitId.failure);
  }

  const startingClassFacts = classFactsByUnitId.success.get(
    startingClassUnitId(build.progression),
  );
  /* v8 ignore start -- @preserve -- allClassFactsForFinalization just populated this map from the same nonempty progression. */
  if (startingClassFacts == null) {
    return Result.fail([
      characterBuildProjectionIssue({
        tag: "missingStartingClassFacts",
        projection: "armorTraining",
        classUnitId: startingClassUnitId(build.progression),
      }),
    ]);
  }
  /* v8 ignore stop -- @preserve */

  const multiclassSubjects = fixedMulticlassProficiencySubjects(
    {
      progression: build.progression,
    },
    classFactsByUnitId.success,
  );
  return Result.succeed(
    uniqueValues([
      ...startingClassFacts.armorTraining,
      ...multiclassSubjects.flatMap((subject) =>
        subject.kind === "armor_category" ? [subject.category] : [],
      ),
      ...build.proficiencyChoices.flatMap((subject) =>
        subject.kind === "armor_category" ? [subject.category] : [],
      ),
    ]),
  );
}

function earnedClassFeatureUnitIds(
  facts: Pick<CharacterDefinitionClassFacts, "featureGrants">,
  classLevel: number,
): readonly UnitRecord["id"][] {
  return facts.featureGrants
    .filter((grant) => grant.level <= classLevel)
    .map((grant) => grant.unitId);
}

export function characterBuildFeatureUnitIds(
  build: Pick<CharacterBuild, "features"> & {
    readonly progression: CharacterProgression;
  },
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][] {
  const selectedClassChoiceUnitIds = build.features.flatMap((feature) =>
    feature.kind === "selectedClassChoice" ? [feature.unitId] : [],
  );
  return uniqueValues([
    ...progressionClassUnitIds(build.progression).flatMap((classUnitId) => {
      const unit = unitLibrary.getUnit(classUnitId);
      if (Option.isNone(unit)) return [];
      const projection = projectCharacterDefinition(unit.value);
      if (projection.tag !== "readable" || projection.value.kind !== "class") {
        return [];
      }
      return earnedClassFeatureUnitIds(
        projection.value.facts,
        classLevelForUnit(build.progression, classUnitId),
      );
    }),
    ...selectedClassChoiceUnitIds,
    ...selectedSubclassFeatureGrantUnitIds({
      build,
      selectedClassChoiceUnitIds,
      unitLibrary,
    }),
  ]);
}

function selectedSubclassFeatureGrantUnitIds(input: {
  readonly build: { readonly progression: CharacterProgression };
  readonly selectedClassChoiceUnitIds: readonly UnitRecord["id"][];
  readonly unitLibrary: UnitCatalog;
}): readonly UnitRecord["id"][] {
  return input.selectedClassChoiceUnitIds.flatMap((unitId) => {
    const unit = input.unitLibrary.getUnit(unitId);
    if (Option.isNone(unit)) {
      return [];
    }
    const projection = projectCharacterDefinition(unit.value);
    if (projection.tag !== "readable" || projection.value.kind !== "subclass") {
      return [];
    }
    const classUnitId = classUnitIdForSubclass({
      build: input.build,
      subclassClassName: projection.value.facts.className,
      unitLibrary: input.unitLibrary,
    });
    if (classUnitId === undefined) {
      return [];
    }
    const classLevel = classLevelForUnit(input.build.progression, classUnitId);
    return projection.value.facts.featureGrants
      .filter((grant) => grant.level <= classLevel)
      .map((grant) => grant.unitId);
  });
}

function classUnitIdForSubclass(input: {
  readonly build: { readonly progression: CharacterProgression };
  readonly subclassClassName: Extract<
    UnitRecord,
    { readonly kind: "subclass" }
  >["className"];
  readonly unitLibrary: UnitCatalog;
}): UnitRecord["id"] | undefined {
  return progressionClassUnitIds(input.build.progression).find(
    (classUnitId) => {
      const unit = input.unitLibrary.getUnit(classUnitId);
      return (
        Option.isSome(unit) &&
        unit.value.kind === "class" &&
        unit.value.className === input.subclassClassName
      );
    },
  );
}

type FinalizedClassFeatureLanguagesInput = Pick<
  CharacterBuild,
  "originLanguages" | "features"
> & {
  readonly progression: CharacterProgression;
  readonly unitChoices: readonly UnitChoiceSelection[];
  readonly unitLibrary: UnitCatalog;
};

function finalizedClassFeatureLanguages(
  input: FinalizedClassFeatureLanguagesInput,
): Result.Result<
  readonly CharacterBuildClassFeatureLanguage[],
  ProjectionIssues
> {
  return classFeatureLanguagesOfFeatures({
    featureUnitIds: characterBuildFeatureUnitIds(input, input.unitLibrary),
    ownedLanguages: input.originLanguages,
    ownedGrantedLanguage: "issue",
    unitChoices: input.unitChoices,
    unitLibrary: input.unitLibrary,
  });
}

/**
 * The languages these features give. A character who gains a class later may
 * already know the language it grants, such as a Rogue who chose Druidic:
 * `ownedGrantedLanguage` says whether that is an issue or adds nothing.
 */
export function classFeatureLanguagesOfFeatures(input: {
  readonly featureUnitIds: readonly UnitRecord["id"][];
  readonly ownedLanguages: readonly CharacterBuildClassFeatureLanguage["language"][];
  readonly ownedGrantedLanguage: "issue" | "skip";
  readonly unitChoices: readonly UnitChoiceSelection[];
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBuildClassFeatureLanguage[],
  ProjectionIssues
> {
  const issues: CharacterBuildProjectionIssue[] = [];
  const classFeatureLanguages: CharacterBuildClassFeatureLanguage[] = [];
  const knownLanguages = new Set(input.ownedLanguages);

  for (const unitId of input.featureUnitIds) {
    collectFinalizedClassFeatureLanguages({
      ...input,
      unitId,
      issues,
      classFeatureLanguages,
      knownLanguages,
    });
  }

  const nonEmptyIssues = nonEmptyReadonlyArray(issues);
  return nonEmptyIssues === undefined
    ? Result.succeed(classFeatureLanguages)
    : Result.fail(nonEmptyIssues);
}

type ClassFeatureLanguageCollection = Pick<
  Parameters<typeof classFeatureLanguagesOfFeatures>[0],
  "ownedGrantedLanguage" | "unitChoices" | "unitLibrary"
> & {
  readonly unitId: UnitRecord["id"];
  readonly issues: CharacterBuildProjectionIssue[];
  readonly classFeatureLanguages: CharacterBuildClassFeatureLanguage[];
  readonly knownLanguages: Set<CharacterBuildClassFeatureLanguage["language"]>;
};

function collectFinalizedClassFeatureLanguages(
  input: ClassFeatureLanguageCollection,
): void {
  const unit = input.unitLibrary.getUnit(input.unitId);
  if (Option.isNone(unit)) return;
  const feature = projectCharacterCreationFeature(unit.value);
  if (feature.tag !== "readable" || feature.value.kind !== "class_feature")
    return;
  if (feature.value.facts.mechanics.family !== "passive") return;
  for (const grant of feature.value.facts.mechanics.grants) {
    if (grant.kind === "grant_language")
      collectFixedClassFeatureLanguage(input, grant);
    if (grant.kind === "grant_language_choice")
      collectChosenClassFeatureLanguages(input, grant);
  }
}

function collectFixedClassFeatureLanguage(
  input: ClassFeatureLanguageCollection,
  grant: Extract<EffectAtom, { readonly kind: "grant_language" }>,
): void {
  const language = languageFromSurfaceLanguageId(grant.languageId);
  if (Result.isFailure(language)) {
    input.issues.push(
      characterBuildProjectionIssue({
        tag: "unsupportedClassFeatureLanguage",
        featureUnitId: input.unitId,
        languageId: grant.languageId,
      }),
    );
    return;
  }
  if (input.knownLanguages.has(language.success)) {
    if (input.ownedGrantedLanguage === "skip") return;
    input.issues.push(
      characterBuildProjectionIssue({
        tag: "duplicateClassFeatureLanguage",
        featureUnitId: input.unitId,
        language: language.success,
      }),
    );
    return;
  }
  input.knownLanguages.add(language.success);
  input.classFeatureLanguages.push({
    kind: "classFeatureLanguageGrant",
    sourceUnitId: input.unitId,
    language: language.success,
  });
}

function collectChosenClassFeatureLanguages(
  input: ClassFeatureLanguageCollection,
  grant: Extract<EffectAtom, { readonly kind: "grant_language_choice" }>,
): void {
  const selection = classFeatureLanguageChoiceSelection(
    input.unitChoices,
    input.unitId,
  );
  if (selection === undefined) {
    input.issues.push(
      characterBuildProjectionIssue({
        tag: "missingClassFeatureLanguageChoice",
        featureUnitId: input.unitId,
      }),
    );
    return;
  }
  if (selection.options.length !== grant.count) {
    input.issues.push(
      characterBuildProjectionIssue({
        tag: "classFeatureLanguageChoiceCountMismatch",
        featureUnitId: input.unitId,
        mismatch: classFeatureLanguageChoiceCountMismatch(
          selection.options.length,
          grant.count,
        ),
      }),
    );
    return;
  }
  for (const option of classFeatureLanguageChoiceOptions(grant, selection))
    collectClassFeatureLanguageChoice(input, option);
}

type ClassFeatureLanguageChoiceCountMismatch = Extract<
  CharacterBuildProjectionCause,
  { readonly tag: "classFeatureLanguageChoiceCountMismatch" }
>["mismatch"];

function classFeatureLanguageChoiceCountMismatch(
  received: number,
  expected: number,
): ClassFeatureLanguageChoiceCountMismatch {
  return received < expected
    ? {
        tag: "missing",
        receivedCount: NonNegativeInteger(received),
        missingCount: PositiveInteger(expected - received),
      }
    : {
        tag: "extra",
        expectedCount: PositiveInteger(expected),
        extraCount: PositiveInteger(received - expected),
      };
}

function collectClassFeatureLanguageChoice(
  input: ClassFeatureLanguageCollection,
  option: ParsedClassFeatureLanguageChoiceOption,
): void {
  if (Result.isFailure(option.language)) {
    input.issues.push(
      characterBuildProjectionIssue({
        tag: "unsupportedClassFeatureLanguageChoice",
        featureUnitId: input.unitId,
        optionId: option.optionId,
      }),
    );
    return;
  }
  if (input.knownLanguages.has(option.language.success)) {
    input.issues.push(
      characterBuildProjectionIssue({
        tag: "duplicateClassFeatureLanguageChoice",
        featureUnitId: input.unitId,
        language: option.language.success,
      }),
    );
    return;
  }
  input.knownLanguages.add(option.language.success);
  input.classFeatureLanguages.push({
    kind: "classFeatureLanguageChoice",
    sourceUnitId: input.unitId,
    language: option.language.success,
  });
}

function classFeatureLanguageChoiceSelection(
  unitChoices: readonly UnitChoiceSelection[],
  sourceUnitId: UnitRecord["id"],
): UnitChoiceSelection | undefined {
  return unitChoices.find(
    (selection) =>
      selection.source.unitId === sourceUnitId &&
      selection.source.choiceKey === CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  );
}

type ParsedClassFeatureLanguageChoiceOption = {
  readonly optionId: CreationChoiceOptionId;
  readonly language: ReturnType<typeof languageFromCreationChoiceOptionId>;
};

function classFeatureLanguageChoiceOptions(
  grant: Extract<EffectAtom, { readonly kind: "grant_language_choice" }>,
  selection: UnitChoiceSelection,
): readonly ParsedClassFeatureLanguageChoiceOption[] {
  return Match.value(grant.source).pipe(
    Match.when("character_creation_language_tables", () =>
      selection.options.map((option) => ({
        optionId: option.optionId,
        language: languageFromCreationChoiceOptionId(option.optionId),
      })),
    ),
    Match.exhaustive,
  );
}

export function characterBuildResources(
  build: Pick<
    CharacterBuild,
    "progression" | "features" | "species" | "speciesChoiceFacts"
  >,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): readonly CharacterBuildResource[] {
  return uniqueValues([
    ...characterBuildFeatureUnitIds(build, unitLibrary),
    ...speciesTraitUnitIds(build, unitLibrary),
  ]).flatMap((unitId) => {
    const unit = unitLibrary.getUnit(unitId);
    return Option.isSome(unit)
      ? characterBuildResourcesForUnit(
          unit.value,
          supportProfile,
          build.speciesChoiceFacts,
        )
      : [];
  });
}

export function characterBuildSpellcastingSlotCapacity(
  build: Pick<CharacterBuild, "spellcasting">,
): readonly CharacterBuildSpellSlotCapacity[] {
  return build.spellcasting?.slotPools.spellcasting?.slots ?? [];
}

export function allFinalizedChoicesSupported(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): boolean {
  const context = finalizedChoiceSupportContext(
    selections,
    unitLibrary,
    supportProfile,
  );
  if (context === undefined) return false;
  return (
    finalizedChoiceSourcesAreUnique(
      context.unitChoices,
      context.loadoutChoices,
    ) &&
    context.unitChoices.every((choice) =>
      finalizedUnitChoiceSupported(choice, context, supportProfile),
    ) &&
    context.loadoutChoices.every((choice) =>
      finalizedLoadoutChoiceSupported(
        choice,
        context.supportedLoadoutHoles,
        supportProfile,
      ),
    )
  );
}

function finalizedChoiceSupportContext(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
) {
  const selectedClassUnitId = startingClassUnitId(selections.progression);
  const classFacts = finalizedChoiceSupportClassFacts(
    selectedClassUnitId,
    unitLibrary,
  );
  if (classFacts === undefined) return undefined;
  const classFactsByUnitId = allClassFactsForFinalization(
    selections.progression,
    unitLibrary,
  );
  if (Result.isFailure(classFactsByUnitId)) return undefined;
  const backgroundFacts = finalizedChoiceSupportBackgroundFacts(
    selections.background,
    unitLibrary,
  );
  if (backgroundFacts === undefined) return undefined;
  const classEquipmentHole = requireUnitChoiceCreationHole(
    startingEquipmentChoiceHole(
      unitSource(selectedClassUnitId, CLASS_EQUIPMENT_CHOICE_KEY),
      classFacts.startingEquipment,
    ),
  );
  const backgroundEquipmentHole = requireUnitChoiceCreationHole(
    startingEquipmentChoiceHole(
      unitSource(selections.background, BACKGROUND_EQUIPMENT_CHOICE_KEY),
      backgroundFacts.startingEquipment,
    ),
  );
  /* v8 ignore start -- @preserve -- Supported class and background equipment choices each produce a Unit-sourced choice hole. */
  if (
    classEquipmentHole === undefined ||
    backgroundEquipmentHole === undefined
  ) {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */
  const supportedHoles = supportedFinalizationChoiceHoles({
    selections,
    classFacts,
    classFactsByUnitId: classFactsByUnitId.success,
    backgroundFacts,
    unitLibrary,
    classEquipmentHole,
    backgroundEquipmentHole,
    supportProfile,
  });
  const supportedUnitHolesBySource = supportedChoiceHolesBySource(
    supportedHoles.flatMap((hole) =>
      isUnitChoiceCreationHole(hole) ? [hole] : [],
    ),
  );
  const supportedLoadoutHoles = supportedLoadoutHolesBySource(
    supportedHoles.flatMap((hole) =>
      isLoadoutCreationHole(hole) ? [hole] : [],
    ),
  );
  const unitChoices = selections.choices.flatMap((choice) =>
    choice.kind === "unitChoice" ? [choice] : [],
  );
  const loadoutChoices = selections.choices.flatMap((choice) =>
    choice.kind === "loadout" ? [choice] : [],
  );
  return {
    selections,
    selectedClassUnitId,
    classFacts,
    backgroundFacts,
    classEquipmentHole,
    backgroundEquipmentHole,
    supportedUnitHolesBySource,
    supportedLoadoutHoles,
    unitChoices,
    loadoutChoices,
  };
}

function finalizedChoiceSupportClassFacts(
  classUnitId: UnitRecord["id"],
  unitLibrary: UnitCatalog,
) {
  const unit = unitLibrary.getUnit(classUnitId);
  if (Option.isNone(unit)) return undefined;
  const projection = projectCharacterDefinition(unit.value);
  return projection.tag === "readable" && projection.value.kind === "class"
    ? projection.value.facts
    : undefined;
}

function finalizedChoiceSupportBackgroundFacts(
  backgroundUnitId: UnitRecord["id"],
  unitLibrary: UnitCatalog,
) {
  const unit = unitLibrary.getUnit(backgroundUnitId);
  if (Option.isNone(unit)) return undefined;
  const projection = projectCharacterDefinition(unit.value);
  return projection.tag === "readable" && projection.value.kind === "background"
    ? projection.value.facts
    : undefined;
}

function finalizedChoiceSourcesAreUnique(
  unitChoices: readonly UnitChoiceSelection[],
  loadoutChoices: readonly LoadoutChoiceSelection[],
): boolean {
  const choices = [...unitChoices, ...loadoutChoices];
  return !choices.some(({ source }, index) =>
    overlappingChoiceSource(choices, source, index),
  );
}

function overlappingChoiceSource(
  choices: readonly { readonly source: UnitChoiceSource | LoadoutSource }[],
  source: UnitChoiceSource | LoadoutSource,
  index: number,
): boolean {
  return choices.some(
    ({ source: candidate }, candidateIndex) =>
      candidateIndex !== index &&
      (source.tag === "loadout"
        ? candidate.tag === "loadout" && candidate.slot === source.slot
        : sameCreationHoleSource(source, candidate)),
  );
}

function finalizedUnitChoiceSupported(
  choice: UnitChoiceSelection,
  context: NonNullable<ReturnType<typeof finalizedChoiceSupportContext>>,
  supportProfile: CharacterCreationSupportProfile,
): boolean {
  const supportedHole = context.supportedUnitHolesBySource.get(
    unitChoiceSourceKey(choice.source),
  );
  if (
    supportedHole === undefined ||
    !choiceSelectionMatchesHole(choice, supportedHole, supportProfile)
  )
    return false;
  if (
    sameCreationHoleSource(choice.source, context.classEquipmentHole.source)
  ) {
    return supportedStartingEquipmentChoice(
      choice,
      context.selectedClassUnitId,
      CLASS_EQUIPMENT_CHOICE_KEY,
      context.classFacts.startingEquipment,
      supportProfile,
    );
  }
  if (
    sameCreationHoleSource(
      choice.source,
      context.backgroundEquipmentHole.source,
    )
  ) {
    return supportedStartingEquipmentChoice(
      choice,
      context.selections.background,
      BACKGROUND_EQUIPMENT_CHOICE_KEY,
      context.backgroundFacts.startingEquipment,
      supportProfile,
    );
  }
  return true;
}

function finalizedLoadoutChoiceSupported(
  choice: LoadoutChoiceSelection,
  supportedHoles: ReadonlyMap<LoadoutSourceKey, LoadoutCreationHole>,
  supportProfile: CharacterCreationSupportProfile,
): boolean {
  const hole = supportedHoles.get(loadoutSourceKey(choice.source));
  return (
    hole !== undefined &&
    choiceSelectionMatchesHole(choice, hole, supportProfile)
  );
}

export function supportedChoiceHolesBySource(
  holes: readonly UnitChoiceCreationHole[],
): ReadonlyMap<UnitChoiceSourceKey, UnitChoiceCreationHole> {
  const bySource = new Map<UnitChoiceSourceKey, UnitChoiceCreationHole>();
  for (const hole of holes) {
    const sourceKey = unitChoiceSourceKey(hole.source);
    const existing = bySource.get(sourceKey);
    if (existing == null) {
      bySource.set(sourceKey, hole);
      continue;
    }

    const merged = mergeChoiceHoles(existing, hole);
    if (merged !== undefined) {
      bySource.set(sourceKey, merged);
    }
  }

  return bySource;
}

export function supportedLoadoutHolesBySource(
  holes: readonly LoadoutCreationHole[],
): ReadonlyMap<LoadoutSourceKey, LoadoutCreationHole> {
  const bySource = new Map<LoadoutSourceKey, LoadoutCreationHole>();
  for (const hole of holes) {
    bySource.set(loadoutSourceKey(hole.source), hole);
  }

  return bySource;
}

function mergeChoiceHoles(
  left: UnitChoiceCreationHole,
  right: UnitChoiceCreationHole,
): UnitChoiceCreationHole | undefined {
  if (!sameChoiceCardinality(left, right)) {
    return undefined;
  }

  return {
    ...left,
    options: mergeChoiceHoleOptions(left.options, right.options),
  };
}

function sameChoiceCardinality(
  left: UnitChoiceCreationHole,
  right: UnitChoiceCreationHole,
): boolean {
  const leftBounds = choiceCardinalityBounds(left.cardinality);
  const rightBounds = choiceCardinalityBounds(right.cardinality);
  return (
    leftBounds.min === rightBounds.min && leftBounds.max === rightBounds.max
  );
}

function mergeChoiceHoleOptions(
  left: readonly CreationChoiceOption[],
  right: readonly CreationChoiceOption[],
): readonly CreationChoiceOption[] {
  const merged = [...left];
  for (const option of right) {
    const alreadyPresent = merged.some(
      (existing) =>
        existing.optionId === option.optionId &&
        existing.unitRef?.unitId === option.unitRef?.unitId,
    );
    if (!alreadyPresent) {
      merged.push(option);
    }
  }

  return merged;
}

type SupportedFinalizationChoiceHoleInput = {
  readonly selections: FinalizedCharacterSelections;
  readonly classFacts: ClassCreationFacts;
  readonly classFactsByUnitId: ClassFactsByUnitId;
  readonly backgroundFacts: CharacterDefinitionBackgroundFacts;
  readonly unitLibrary: UnitCatalog;
  readonly classEquipmentHole: UnitChoiceCreationHole;
  readonly backgroundEquipmentHole: UnitChoiceCreationHole;
  readonly supportProfile: CharacterCreationSupportProfile;
};

function supportedFinalizationChoiceHoles(
  input: SupportedFinalizationChoiceHoleInput,
): readonly ChoiceCreationHole[] {
  const classSkillHole = requireUnitChoiceCreationHole(
    choiceHole({
      source: unitSource(
        startingClassUnitId(input.selections.progression),
        CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
      ),
      cardinality: exactChoiceCardinality(
        input.classFacts.skillProficiencyChoice.choose,
      ),
      options: input.classFacts.skillProficiencyChoice.options.map(skillOption),
    }),
  );
  const classFeatureHoles = [...input.classFactsByUnitId]
    .flatMap(([classUnitId, facts]) =>
      facts.featureGrants
        .filter(
          (grant) =>
            grant.level <=
            classLevelForUnit(input.selections.progression, classUnitId),
        )
        .map((grant) => ({
          classUnitId,
          featureGrants: facts.featureGrants,
          grant,
        })),
    )
    .flatMap(({ classUnitId, featureGrants, grant }) =>
      classFeatureGrantChoiceHoles(grant.unitId, input.unitLibrary, {
        grantLevel: grant.level,
        ...classFeatureOccurrenceLevels(
          featureGrants,
          grant,
          classLevelForUnit(input.selections.progression, classUnitId),
          input.unitLibrary,
        ),
        ownedSkillExpertise: skillExpertiseFromChoiceSelections(
          input.selections.choices,
          input.unitLibrary,
          (selection) =>
            isClassFeatureProficiencySelectionForGrant(
              selection,
              grant.unitId,
              grant.level,
              input.unitLibrary,
            ),
        ),
        ownedSkillProficiencies: selectedSkillProficiencies(
          input.selections,
          input.unitLibrary,
          (selection) =>
            selection.kind === "unitChoice" &&
            selection.source.unitId === grant.unitId &&
            selection.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        ),
        chosenWarlockCantripIds: chosenWarlockCantripIds({
          choices: input.selections.choices,
          unitLibrary: input.unitLibrary,
        }),
      }),
    )
    .flatMap((hole) => {
      const unitHole = requireUnitChoiceCreationHole(hole);
      /* v8 ignore start -- @preserve -- Admitted class-feature grant mechanics produce a Unit-sourced choice hole here. */
      return unitHole === undefined ? [] : [unitHole];
      /* v8 ignore stop -- @preserve */
    });
  const subclassHoles = [...input.classFactsByUnitId].flatMap(
    ([classUnitId, facts]) =>
      facts.subclassChoices
        .filter(
          (choice) =>
            choice.level <=
            classLevelForUnit(input.selections.progression, classUnitId),
        )
        .flatMap((choice) =>
          compact([
            requireUnitChoiceCreationHole(
              choiceHole({
                source: unitSource(classUnitId, CLASS_SUBCLASS_CHOICE_KEY),
                cardinality: EXACTLY_ONE_CHOICE,
                options: choice.options.flatMap((unitId) => {
                  const unit = input.unitLibrary.getUnit(unitId);
                  /* v8 ignore start -- @preserve -- Supported subclass choice facts reference installed subclass Units in this catalog. */
                  return Option.isSome(unit)
                    ? [
                        {
                          optionId: creationChoiceOptionId(unit.value.id),
                          label: unit.value.name,
                          unitRef: { unitId: unit.value.id },
                        },
                      ]
                    : [];
                  /* v8 ignore stop -- @preserve */
                }),
              }),
            ),
          ]),
        ),
  );
  const subclassFeatureHoles = selectedSubclassFeatureGrantChoiceHoles({
    selections: input.selections,
    classFactsByUnitId: input.classFactsByUnitId,
    unitLibrary: input.unitLibrary,
  });
  const multiclassProficiencyHoles = [...input.classFactsByUnitId].flatMap(
    ([classUnitId, facts]) =>
      classUnitId === startingClassUnitId(input.selections.progression)
        ? []
        : multiclassProficiencyChoiceHoles(classUnitId, facts),
  );
  const classToolProficiencyHoles =
    input.classFacts.toolProficiencies.kind === "choice"
      ? compact([
          requireUnitChoiceCreationHole(
            choiceHole({
              source: unitSource(
                startingClassUnitId(input.selections.progression),
                CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
              ),
              cardinality: exactChoiceCardinality(
                input.classFacts.toolProficiencies.count,
              ),
              options: input.classFacts.toolProficiencies.options.flatMap(
                proficiencyGrantSubjectOptions,
              ),
            }),
          ),
        ])
      : [];
  const selectedFeatAbilityScoreHoles = selectedFeatAbilityScoreChoiceHoles(
    input.selections,
    input.unitLibrary,
  );
  const originFeatProficiencyHoles = originFeatGrantChoiceHoles(
    input.backgroundFacts.originFeatId,
    input.unitLibrary,
    {
      ownedSkillProficiencies: selectedSkillProficiencies(
        input.selections,
        input.unitLibrary,
        (selection) =>
          selection.kind === "unitChoice" &&
          selection.source.unitId === input.backgroundFacts.originFeatId &&
          selection.source.choiceKey === ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      ),
      ownedToolProficiencies: originFeatOwnedToolProficiencies({
        selections: input.selections,
        classFacts: input.classFacts,
        classFactsByUnitId: input.classFactsByUnitId,
        originFeatUnitId: input.backgroundFacts.originFeatId,
        originFeatProficiencyChoiceKey: ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      }),
    },
  ).flatMap((hole) => compact([requireUnitChoiceCreationHole(hole)]));
  const speciesTraitHoles = speciesTraitGrantChoiceHolesForFinalization(
    input,
  ).flatMap((hole) => compact([requireUnitChoiceCreationHole(hole)]));
  const speciesOriginFeatProficiencyHoles =
    speciesSelectedOriginFeatGrantChoiceHolesForFinalization(input).flatMap(
      (hole) => compact([requireUnitChoiceCreationHole(hole)]),
    );
  const spellcastingHoles = [...input.classFactsByUnitId].flatMap(
    ([classUnitId, facts]) =>
      classSpellcastingChoiceHoles(
        classUnitId,
        facts,
        classLevelForUnit(input.selections.progression, classUnitId),
        input.unitLibrary,
      ).flatMap((hole) => compact([requireUnitChoiceCreationHole(hole)])),
  );
  const selectedClassFeatureAcquisitionGrantHoles = [
    ...input.classFactsByUnitId,
  ].flatMap(([classUnitId, facts]) =>
    selectedClassFeatureAcquisitionGrantChoiceHoles({
      choices: input.selections.choices,
      classUnitId,
      classFacts: facts,
      classLevel: classLevelForUnit(input.selections.progression, classUnitId),
      unitLibrary: input.unitLibrary,
    }).flatMap((hole) => compact([requireUnitChoiceCreationHole(hole)])),
  );
  const backgroundToolHole = backgroundToolChoiceSpec(
    input.backgroundFacts.toolProficiency,
  );
  const selectedEquipment = new Set([
    ...input.selections.equipment.selectedUnitIds,
    ...startingEquipmentUnitIds(
      selectedStartingEquipmentForBuild(
        input.selections,
        startingClassUnitId(input.selections.progression),
        CLASS_EQUIPMENT_CHOICE_KEY,
        input.classFacts.startingEquipment,
      ),
    ),
    ...startingEquipmentUnitIds(
      selectedStartingEquipmentForBuild(
        input.selections,
        input.selections.background,
        BACKGROUND_EQUIPMENT_CHOICE_KEY,
        input.backgroundFacts.startingEquipment,
      ),
    ),
  ]);

  return [
    classSkillHole,
    ...classToolProficiencyHoles,
    ...classFeatureHoles,
    ...subclassHoles,
    ...subclassFeatureHoles,
    ...multiclassProficiencyHoles,
    ...selectedFeatAbilityScoreHoles,
    ...originFeatProficiencyHoles,
    ...speciesTraitHoles,
    ...speciesOriginFeatProficiencyHoles,
    ...spellcastingHoles,
    ...selectedClassFeatureAcquisitionGrantHoles,
    ...(backgroundToolHole == null
      ? []
      : compact([
          requireUnitChoiceCreationHole(
            choiceHole({
              source: unitSource(
                input.selections.background,
                BACKGROUND_TOOL_CHOICE_KEY,
              ),
              cardinality: backgroundToolHole.cardinality,
              options: backgroundToolHole.options,
            }),
          ),
        ])),
    input.classEquipmentHole,
    input.backgroundEquipmentHole,
    ...supportedLoadoutChoices(input.supportProfile).flatMap(
      (loadoutChoice) => {
        const selectedInSlot = input.selections.choices.find(
          (selection) =>
            selection.kind === "loadout" &&
            selection.source.slot === loadoutChoice.slot,
        );
        return selectedEquipment.has(loadoutChoice.unitId) &&
          (selectedInSlot === undefined ||
            (selectedInSlot.kind === "loadout" &&
              String(selectedInSlot.source.equipmentUnitId) ===
                String(loadoutChoice.unitId)))
          ? compact([
              requireLoadoutCreationHole(
                choiceHole({
                  source: loadoutSource(
                    loadoutChoice.unitId,
                    loadoutChoice.slot,
                  ),
                  cardinality: EXACTLY_ONE_CHOICE,
                  options: [
                    {
                      optionId: loadoutChoice.optionId,
                      label: loadoutChoice.label,
                      unitRef: { unitId: loadoutChoice.unitId },
                    },
                  ],
                }),
              ),
            ])
          : [];
      },
    ),
  ].filter(isPresent);
}

function speciesTraitGrantChoiceHolesForFinalization(
  input: SupportedFinalizationChoiceHoleInput,
): readonly ChoiceCreationHole[] {
  const background = input.unitLibrary.getUnit(input.selections.background);
  const backgroundFacts = Option.isSome(background)
    ? projectCharacterDefinition(background.value)
    : undefined;
  const excludedMagicInitiateSpellLists = magicInitiateSpellListsForUnitIds(
    backgroundFacts?.tag === "readable" &&
      backgroundFacts.value.kind === "background"
      ? [backgroundFacts.value.facts.originFeatId]
      : [],
    input.unitLibrary,
  );
  return selectedSpeciesTraitUnitsForFinalization(input).flatMap((trait) => {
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
        ownedSkillProficiencies: selectedSkillProficiencies(
          input.selections,
          input.unitLibrary,
          (selection) =>
            selection.kind === "unitChoice" &&
            selection.source.unitId === trait.unitId &&
            selection.source.choiceKey === SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
        ),
        ownedToolProficiencies: selectedAndFixedToolProficiencies({
          selections: input.selections,
          classFacts: input.classFacts,
          classFactsByUnitId: input.classFactsByUnitId,
          shouldIgnoreSelection: (selection) =>
            selection.kind === "unitChoice" &&
            selection.source.unitId === trait.unitId &&
            selection.source.choiceKey === SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
        }),
        proficiencyChoiceKey: SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
        featChoiceKey: SPECIES_ORIGIN_FEAT_CHOICE_KEY,
        excludedMagicInitiateSpellLists,
      }),
    );
  });
}

function speciesSelectedOriginFeatGrantChoiceHolesForFinalization(
  input: SupportedFinalizationChoiceHoleInput,
): readonly ChoiceCreationHole[] {
  return selectedSpeciesOriginFeatUnitIds(input.selections).flatMap(
    (featUnitId) =>
      originFeatGrantChoiceHoles(featUnitId, input.unitLibrary, {
        ownedSkillProficiencies: selectedSkillProficiencies(
          input.selections,
          input.unitLibrary,
          (selection) =>
            selection.kind === "unitChoice" &&
            selection.source.unitId === featUnitId &&
            selection.source.choiceKey ===
              SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
        ),
        ownedToolProficiencies: originFeatOwnedToolProficiencies({
          selections: input.selections,
          classFacts: input.classFacts,
          classFactsByUnitId: input.classFactsByUnitId,
          originFeatUnitId: featUnitId,
          originFeatProficiencyChoiceKey:
            SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
        }),
        proficiencyChoiceKey: SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      }),
  );
}

function selectedSpeciesTraitUnitsForFinalization(
  input: Pick<
    SupportedFinalizationChoiceHoleInput,
    "selections" | "unitLibrary"
  >,
): readonly {
  readonly unitId: UnitRecord["id"];
  readonly facts: CharacterCreationSpeciesTraitFacts;
}[] {
  if (
    !speciesUnitIdsWithSupportedTraitChoices().includes(
      input.selections.species,
    )
  ) {
    return [];
  }

  const speciesUnit = input.unitLibrary.getUnit(input.selections.species);
  /* v8 ignore start -- @preserve -- Support admission resolves this selected species, parses its facts, and retains installed species-trait references. */
  if (Option.isNone(speciesUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(speciesUnit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "species") {
    return [];
  }

  return Object.values(projection.value.facts.traits).flatMap((traitUnitId) => {
    const traitUnit = input.unitLibrary.getUnit(traitUnitId);
    if (Option.isNone(traitUnit)) return [];
    const trait = projectCharacterCreationFeature(traitUnit.value);
    return trait.tag === "readable" && trait.value.kind === "species_trait"
      ? [{ unitId: traitUnit.value.id, facts: trait.value.facts }]
      : [];
  });
  /* v8 ignore stop -- @preserve */
}

function selectedSpeciesOriginFeatUnitIds(
  selections: FinalizedCharacterSelections,
): readonly UnitRecord["id"][] {
  return uniqueValues(
    selections.choices.flatMap((selection) =>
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

function selectedSubclassFeatureGrantChoiceHoles(input: {
  readonly selections: FinalizedCharacterSelections;
  readonly classFactsByUnitId: ClassFactsByUnitId;
  readonly unitLibrary: UnitCatalog;
}): readonly UnitChoiceCreationHole[] {
  return [...input.classFactsByUnitId].flatMap(([classUnitId, facts]) => {
    const classLevel = classLevelForUnit(
      input.selections.progression,
      classUnitId,
    );
    const selectedSubclassIds = input.selections.choices.flatMap((choice) =>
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
      /* v8 ignore start -- @preserve -- Support admission retains only an installed subclass owned by the selected class and projects its creation facts. */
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

      return subclassProjection.value.facts.featureGrants
        .filter((grant) => grant.level <= classLevel)
        .flatMap((grant) =>
          classFeatureGrantChoiceHoles(grant.unitId, input.unitLibrary, {
            grantLevel: grant.level,
            classLevel,
            ownedSkillProficiencies: selectedSkillProficiencies(
              input.selections,
              input.unitLibrary,
              (selection) =>
                selection.kind === "unitChoice" &&
                selection.source.unitId === grant.unitId &&
                selection.source.choiceKey ===
                  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
            ),
          }),
        )
        .flatMap((hole) => compact([requireUnitChoiceCreationHole(hole)]));
    });
  });
}

function multiclassProficiencyChoiceHoles(
  classUnitId: UnitRecord["id"],
  classFacts: ClassCreationFacts,
): readonly UnitChoiceCreationHole[] {
  const proficiency = classFacts.multiclassProficiencies;
  if (proficiency.kind === "choice") {
    return multiclassProficiencyChoiceHole(
      classUnitId,
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
      proficiency.count,
      proficiency.options,
    );
  }
  if (proficiency.kind === "mixed") {
    return multiclassProficiencyChoiceHole(
      classUnitId,
      proficiency.choice.choiceKey,
      proficiency.choice.count,
      proficiency.choice.options,
    );
  }
  if (proficiency.kind === "mixed_choices") {
    return proficiency.choices.flatMap((choice) =>
      multiclassProficiencyChoiceHole(
        classUnitId,
        choice.choiceKey,
        choice.count,
        choice.options,
      ),
    );
  }

  return [];
}

function multiclassProficiencyChoiceHole(
  classUnitId: UnitRecord["id"],
  choiceKeyText: string,
  count: number,
  subjects: readonly ProficiencyGrantSubject[],
): readonly UnitChoiceCreationHole[] {
  const choiceKey = unitChoiceKey(choiceKeyText);
  /* v8 ignore start -- @preserve -- Supported multiclass proficiency facts carry a canonical nonempty choice key. */
  if (Result.isFailure(choiceKey)) {
    return [];
  }
  /* v8 ignore stop -- @preserve */
  const options = subjects.flatMap(proficiencyGrantSubjectOptions);
  return compact([
    requireUnitChoiceCreationHole(
      choiceHole({
        source: unitSource(classUnitId, choiceKey.success),
        cardinality: exactChoiceCardinality(count),
        options,
      }),
    ),
  ]);
}

function selectedFeatAbilityScoreChoiceHoles(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): readonly UnitChoiceCreationHole[] {
  return unitChoiceSelections(selections).flatMap((selection) => {
    if (selection.source.choiceKey !== CLASS_FEATURE_FEAT_CHOICE_KEY) {
      return [];
    }

    return selection.options.flatMap((option) => {
      const featUnitId = option.unitRef?.unitId;
      if (featUnitId == null) return [];
      const unit = unitLibrary.getUnit(featUnitId);
      /* v8 ignore start -- @preserve -- Supported feat selections retain an installed feat Unit reference from this catalog. */
      if (Option.isNone(unit)) return [];
      /* v8 ignore stop -- @preserve */
      const options = selectedFeatAbilityScoreIncreaseOptions(unit.value);
      if (options.length === 0) return [];

      return compact([
        requireUnitChoiceCreationHole(
          choiceHole({
            source: unitSource(
              selection.source.unitId,
              CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
              selection.source.grantLevel,
            ),
            cardinality: EXACTLY_ONE_CHOICE,
            options,
          }),
        ),
      ]);
    });
  });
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

function isUnitChoiceCreationHole(
  hole: ChoiceCreationHole,
): hole is UnitChoiceCreationHole {
  return hole.source.tag === "unitChoice";
}

function requireUnitChoiceCreationHole(
  hole: CreationHole | undefined,
): UnitChoiceCreationHole | undefined {
  const choice = requireChoiceCreationHole(hole);
  /* v8 ignore start -- @preserve -- Call sites construct a Unit-sourced choice hole immediately before narrowing it. */
  if (choice === undefined || !isUnitChoiceCreationHole(choice)) {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */

  return choice;
}

function isLoadoutCreationHole(
  hole: ChoiceCreationHole,
): hole is LoadoutCreationHole {
  return hole.source.tag === "loadout";
}

function requireLoadoutCreationHole(
  hole: CreationHole | undefined,
): LoadoutCreationHole | undefined {
  const choice = requireChoiceCreationHole(hole);
  /* v8 ignore start -- @preserve -- Call sites construct a loadout-sourced choice hole immediately before narrowing it. */
  if (choice === undefined || !isLoadoutCreationHole(choice)) {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */

  return choice;
}

function compact<T>(values: readonly (T | undefined)[]): readonly T[] {
  return values.filter(isPresent);
}

function isPresent<T>(value: T | undefined): value is T {
  return value !== undefined;
}

function supportedStartingEquipmentChoice(
  selection: Extract<CharacterChoiceSelection, { readonly kind: "unitChoice" }>,
  unitId: UnitRecord["id"],
  choiceKey:
    | typeof CLASS_EQUIPMENT_CHOICE_KEY
    | typeof BACKGROUND_EQUIPMENT_CHOICE_KEY,
  choices: readonly StartingEquipmentChoice[],
  supportProfile: CharacterCreationSupportProfile,
): boolean {
  /* v8 ignore start -- @preserve -- This support helper receives a selection already matched to the expected equipment owner and choice key. */
  if (
    selection.source.unitId !== unitId ||
    selection.source.choiceKey !== choiceKey
  ) {
    return false;
  }
  /* v8 ignore stop -- @preserve */

  const hole = startingEquipmentChoiceHole(
    unitSource(unitId, choiceKey),
    choices,
  );
  /* v8 ignore start -- @preserve -- Supported equipment choices produce a well-formed hole and the retained selection matches that exact roster. */
  if (hole === undefined) {
    return false;
  }
  if (!choiceSelectionMatchesHole(selection, hole, supportProfile)) {
    return false;
  }
  /* v8 ignore stop -- @preserve */

  return true;
}

function isSupportedEquipmentSelection(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile = CHARACTER_CREATION_SUPPORT_PROFILE,
): boolean {
  const supportedUnitIds = supportedPurchasableEquipmentUnitIdsForClass(
    startingClassUnitId(selections.progression),
    supportProfile,
  );
  if (!supportedEquipmentUnitIdsAreSupported(selections, supportedUnitIds)) {
    return false;
  }
  return isSupportedStartingCurrencyEquipmentSelection(selections, unitLibrary);
}

function supportedEquipmentUnitIdsAreSupported(
  selections: FinalizedCharacterSelections,
  supportedUnitIds: readonly UnitRecord["id"][],
): boolean {
  return selections.equipment.selectedUnitIds.every((unitId) =>
    (supportedUnitIds as readonly string[]).includes(unitId),
  );
}

function isSupportedStartingCurrencyEquipmentSelection(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): boolean {
  if (selections.equipment.selectedUnitIds.length === 0) return true;

  const startingClassId = startingClassUnitId(selections.progression);
  const classUnit = unitLibrary.getUnit(startingClassId);
  const backgroundUnit = unitLibrary.getUnit(selections.background);
  if (Option.isNone(classUnit) || Option.isNone(backgroundUnit)) return false;
  const classProjection = projectCharacterDefinition(classUnit.value);
  const backgroundProjection = projectCharacterDefinition(backgroundUnit.value);
  if (
    classProjection.tag !== "readable" ||
    classProjection.value.kind !== "class" ||
    backgroundProjection.tag !== "readable" ||
    backgroundProjection.value.kind !== "background"
  ) {
    return false;
  }
  const classChoice = selectedStartingEquipmentForBuild(
    selections,
    startingClassId,
    CLASS_EQUIPMENT_CHOICE_KEY,
    classProjection.value.facts.startingEquipment,
  );
  const backgroundChoice = selectedStartingEquipmentForBuild(
    selections,
    selections.background,
    BACKGROUND_EQUIPMENT_CHOICE_KEY,
    backgroundProjection.value.facts.startingEquipment,
  );
  return [classChoice, backgroundChoice].some(hasStartingCurrency);
}

function hasStartingCurrency(
  choice: StartingEquipmentChoice | undefined,
): boolean {
  return (choice?.coinsGp ?? 0) > 0;
}

export function characterBuildUnitRefs(
  build: Pick<
    CharacterBuild,
    | "progression"
    | "background"
    | "species"
    | "features"
    | "equipment"
    | "spellcasting"
    | "magicInitiateSpellAccesses"
  >,
  unitLibrary?: UnitCatalog,
): readonly UnitRef[] {
  const derivedFeatureUnitIds =
    unitLibrary === undefined
      ? []
      : characterBuildDerivedFeatureUnitIds(build, unitLibrary);
  const selectedSubclassFeatureUnitIds =
    unitLibrary === undefined
      ? []
      : characterBuildSelectedSubclassFeatureUnitIds(build, unitLibrary);
  return uniqueUnitRefs([
    ...unitRefs(
      ...progressionClassUnitIds(build.progression),
      build.background,
      build.species,
      ...derivedFeatureUnitIds,
      ...selectedSubclassFeatureUnitIds,
    ),
    ...build.features.flatMap((feature) =>
      feature.kind === "selectedClassChoice"
        ? [unitRefForSelectedClassChoice(feature)]
        : [],
    ),
    ...unitRefs(
      ...build.equipment.owned.flatMap((item) =>
        item.kind === "catalogItem" || item.kind === "authoredCatalogItem"
          ? [characterEquipmentItemSourceFromId(item.itemId).unitId]
          : [],
      ),
      ...(build.spellcasting?.sources.flatMap((source) => [
        source.sourceUnitId,
        ...source.cantrips,
        ...source.spellbook,
        ...source.preparedSpells,
        ...(source.bookOfShadows === undefined
          ? []
          : [
              ...source.bookOfShadows.cantrips,
              ...source.bookOfShadows.ritualSpells,
            ]),
      ]) ?? []),
      ...build.magicInitiateSpellAccesses.flatMap((access) => [
        access.featUnitId,
        ...access.cantrips,
        access.levelOneSpell,
      ]),
    ),
  ]);
}

function unitRefForSelectedClassChoice(
  feature: Extract<
    CharacterBuildFeature,
    { readonly kind: "selectedClassChoice" }
  >,
): UnitRef {
  return {
    unitId: feature.unitId,
    ...(feature.selectedOption === undefined
      ? {}
      : { selectedOption: feature.selectedOption }),
  };
}

function huntersPreySelectedOption(
  optionId: CreationChoiceOptionId | undefined,
): UnitRefSelectedOption | undefined {
  // authored-id-dispatch-allow: character-creation-selected-choice-runtime-projection-boundary
  if (optionId === "colossus_slayer") {
    return { kind: "huntersPrey", selection: "woundedTargetWeaponDamage" };
  }
  // authored-id-dispatch-allow: character-creation-selected-choice-runtime-projection-boundary
  if (optionId === "horde_breaker") {
    return {
      kind: "huntersPrey",
      selection: "nearbyDifferentTargetSameWeaponAttack",
    };
    /* v8 ignore start -- @preserve -- Support admission retains a Hunter's Prey selection only from the feature's closed two-option roster. */
  }
  return undefined;
}
/* v8 ignore stop -- @preserve */

function characterBuildDerivedFeatureUnitIds(
  build: Pick<CharacterBuild, "progression" | "background" | "species">,
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][] {
  return [
    ...progressionClassUnitIds(build.progression).flatMap((classUnitId) => {
      const unit = unitLibrary.getUnit(classUnitId);
      if (Option.isNone(unit)) return [];
      const projection = projectCharacterDefinition(unit.value);
      if (projection.tag !== "readable" || projection.value.kind !== "class") {
        return [];
      }
      return earnedClassFeatureUnitIds(
        projection.value.facts,
        classLevelForUnit(build.progression, classUnitId),
      );
    }),
    ...backgroundOriginFeatUnitIds(build, unitLibrary),
    ...speciesTraitUnitIds(build, unitLibrary),
  ];
}

function characterBuildSelectedSubclassFeatureUnitIds(
  build: Pick<CharacterBuild, "progression" | "features">,
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][] {
  return build.features.flatMap((feature) => {
    if (feature.kind !== "selectedClassChoice") return [];
    const unit = unitLibrary.getUnit(feature.unitId);
    if (Option.isNone(unit)) return [];
    const subclassProjection = projectCharacterDefinition(unit.value);
    if (
      subclassProjection.tag !== "readable" ||
      subclassProjection.value.kind !== "subclass"
    ) {
      return [];
    }
    const subclassFacts = subclassProjection.value.facts;
    const classLevel = progressionClassUnitIds(build.progression).reduce(
      (level, classUnitId) => {
        const classUnit = unitLibrary.getUnit(classUnitId);
        if (
          Option.isSome(classUnit) &&
          classUnit.value.kind === "class" &&
          classUnit.value.className === subclassFacts.className
        ) {
          return classLevelForUnit(build.progression, classUnitId);
        }
        return level;
      },
      0,
    );
    return subclassFacts.featureGrants
      .filter((grant) => grant.level <= classLevel)
      .map((grant) => grant.unitId);
  });
}

function backgroundOriginFeatUnitIds(
  build: Pick<CharacterBuild, "background">,
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][] {
  const unit = unitLibrary.getUnit(build.background);
  if (Option.isNone(unit)) return [];
  const projection = projectCharacterDefinition(unit.value);
  return projection.tag === "readable" && projection.value.kind === "background"
    ? [projection.value.facts.originFeatId]
    : [];
}

// The species traits a build has at its character level: a trait with an
// acquisition level joins at that level (SRD 5.2.1 character-origins.md:
// "When you reach character level 5").
function speciesTraitUnitIds(
  build: Pick<CharacterBuild, "species" | "progression">,
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][] {
  const unit = unitLibrary.getUnit(build.species);
  if (Option.isNone(unit)) return [];
  const projection = projectCharacterDefinition(unit.value);
  if (projection.tag !== "readable" || projection.value.kind !== "species") {
    return [];
  }
  const characterLevel = Number(computeTotalLevel(build.progression));
  return Object.values(projection.value.facts.traits)
    .map(authoredUnitId)
    .filter((traitUnitId) => {
      const trait = unitLibrary.getUnit(traitUnitId);
      return (
        Option.isNone(trait) ||
        trait.value.kind !== "species_trait" ||
        (trait.value.acquiredAtCharacterLevel ?? 1) <= characterLevel
      );
    });
}

function speciesTraitUnitIdsForHitPointProjection(
  build: Pick<CharacterBuild, "species">,
  unitLibrary: UnitCatalog,
): Result.Result<readonly UnitRecord["id"][], CharacterBuildProjectionIssue> {
  const speciesUnit = unitForFinalization(
    unitLibrary,
    build.species,
    "species",
  );
  if (Result.isFailure(speciesUnit)) return Result.fail(speciesUnit.failure);
  const speciesProjection = projectForFinalization(
    speciesUnit.success,
    build.species,
    "species",
  );
  if (Result.isFailure(speciesProjection))
    return Result.fail(speciesProjection.failure);
  if (speciesProjection.success.kind !== "species") {
    return Result.fail(
      unsupportedCharacterDefinitionKind(build.species, "species"),
    );
  }
  return Result.succeed(
    Object.values(speciesProjection.success.facts.traits).map(authoredUnitId),
  );
}

export function finalizedClassChoiceFeatures(
  selections: FinalizedCharacterSelections,
): readonly CharacterBuildFeature[] {
  return finalizedClassChoiceFeaturesForSupportedChoices(
    unitChoiceSelections(selections),
  );
}

function selectedClassChoiceOption(selection: UnitChoiceSelection) {
  return selection.source.choiceKey === HUNTERS_PREY_CHOICE_KEY
    ? huntersPreySelectedOption(selection.options[0]?.optionId)
    : selection.source.choiceKey === "attack_roll_defense_choice"
      ? attackRollDefenseSelectedOption(selection.options[0]?.optionId)
      : undefined;
}

export function finalizedClassChoiceFeaturesForSupportedChoices(
  unitChoices: readonly UnitChoiceSelection[],
): readonly CharacterBuildFeature[] {
  return unitChoices.flatMap((selection): readonly CharacterBuildFeature[] => {
    if (
      selection.source.choiceKey === CHOSEN_PREPARED_SPELL_ACCESS_CHOICE_KEY
    ) {
      const selected = selectedPreparedSpellAccess({
        featureUnitId: selection.source.unitId,
        spellIds: selection.options.flatMap((option) =>
          option.unitRef === undefined ? [] : [option.unitRef.unitId],
        ),
      });
      // Supported selections have passed the exact two-choice hole and membership checks.
      if (Result.isFailure(selected)) throw new Error(selected.failure);
      return [selected.success];
    }
    if (selection.source.choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY) {
      return selectedEldritchInvocationFeatures({
        selectedFromUnitId: selection.source.unitId,
        optionIds: selection.options.map((option) => option.optionId),
      });
    }

    if (selection.source.choiceKey === SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY) {
      return selectedSorcererMetamagicOptionFeatures({
        selectedFromUnitId: selection.source.unitId,
        optionIds: selection.options.map((option) => option.optionId),
      });
    }

    const selectedOption = selectedClassChoiceOption(selection);
    return unitRefsForSupportedSelectedUnitChoice(
      selection.source,
      selection.options,
    ).map((unitId) => ({
      kind: "selectedClassChoice" as const,
      unitId,
      selectedFromUnitId: selection.source.unitId,
      ...(selection.source.grantLevel === undefined
        ? {}
        : { selectedFromGrantLevel: selection.source.grantLevel }),
      ...(selectedOption === undefined ? {} : { selectedOption }),
    }));
  });
}

function selectedSorcererMetamagicOptionFeatures(input: {
  readonly selectedFromUnitId: UnitRecord["id"];
  readonly optionIds: readonly CreationChoiceOptionId[];
}): readonly CharacterBuildFeature[] {
  return input.optionIds.flatMap((optionId) => {
    const parsed = sorcererMetamagicOptionId(optionId);
    return Result.isSuccess(parsed)
      ? [
          {
            kind: "selectedSorcererMetamagicOption" as const,
            selectedFromUnitId: input.selectedFromUnitId,
            optionId: parsed.success,
          },
        ]
      : [];
  });
}

/**
 * The option chosen for a class feature acquisition choice whose mechanics the
 * build cannot fold in (an on-hit trigger, a damage modifier or a composite),
 * retained as a selected class choice so that they reach the battle. A passive
 * option's grants are folded into the build where it is finalized, and nothing
 * more is retained.
 */
export function classFeatureAcquisitionOptionFeatures(
  unitChoices: readonly UnitChoiceSelection[],
  unitLibrary: UnitCatalog,
): readonly CharacterBuildFeature[] {
  return unitChoices.flatMap((selection): readonly CharacterBuildFeature[] => {
    const mechanics = classFeatureAcquisitionChoiceMechanicsForSource(
      selection.source,
      unitLibrary,
    );
    if (mechanics === undefined) return [];
    const optionIds = new Set(choiceSelectionOptionIds(selection));
    return mechanics.options
      .filter(
        (option) =>
          optionIds.has(creationChoiceOptionId(option.id)) &&
          isRetainedClassFeatureAcquisitionOption(option),
      )
      .map((option) =>
        classFeatureOptionFeature(
          selection.source,
          creationChoiceOptionId(option.id),
        ),
      );
  });
}

/**
 * Whether a chosen acquisition option is retained in the build as a selected
 * class choice: its mechanics (an on-hit trigger, a damage modifier or a
 * composite with such a part) run in battle. A passive option's grants are
 * folded into the build instead.
 */
function isRetainedClassFeatureAcquisitionOption(
  option: ClassFeatureAcquisitionChoiceMechanics["options"][number],
): boolean {
  return Match.value(option.mechanics).pipe(
    Match.discriminatorsExhaustive("family")({
      passive: () => false,
      on_hit_trigger: () => true,
      class_cantrip_damage_ability_modifier: () => true,
      composite: () => true,
    }),
  );
}

function classFeatureOptionFeature(
  source: UnitChoiceSelection["source"],
  optionId: CreationChoiceOptionId,
): CharacterBuildFeature {
  return {
    kind: "selectedClassChoice",
    unitId: source.unitId,
    selectedFromUnitId: source.unitId,
    ...(source.grantLevel === undefined
      ? {}
      : { selectedFromGrantLevel: source.grantLevel }),
    selectedOption: { kind: "classFeatureOption", optionId },
  };
}

export function finalizedClassFeatureAcquisitionAbilityCheckBonusFeatures(
  unitChoices: readonly UnitChoiceSelection[],
  unitLibrary: UnitCatalog,
): Result.Result<readonly CharacterBuildFeature[], ProjectionIssues> {
  const features: CharacterBuildFeature[] = [];
  const issues: CharacterBuildProjectionIssue[] = [];
  for (const selection of unitChoices) {
    const mechanics = classFeatureAcquisitionChoiceMechanicsForSource(
      selection.source,
      unitLibrary,
    );
    if (mechanics === undefined) {
      continue;
    }

    const optionIds = new Set(choiceSelectionOptionIds(selection));
    for (const option of mechanics.options) {
      if (!optionIds.has(creationChoiceOptionId(option.id))) {
        continue;
      }

      for (const grant of classFeatureAcquisitionOptionPassiveGrants(option)) {
        if (grant.kind !== "modify_roll_numeric") {
          continue;
        }

        const projected = classFeatureAcquisitionAbilityCheckBonusFeature(
          selection.source.unitId,
          grant,
        );
        /* v8 ignore start -- @preserve -- Support admission retains only acquisition grants whose typed shape projects an ability-check bonus. */
        if (projected === undefined) {
          issues.push(
            characterBuildProjectionIssue({
              tag: "unprojectableAbilityCheckBonus",
              featureUnitId: selection.source.unitId,
              optionId: option.id,
            }),
          );
          continue;
        }
        /* v8 ignore stop -- @preserve */
        features.push(projected);
      }
    }
  }

  const collectedIssues = nonEmptyReadonlyArray(issues);
  /* v8 ignore start -- @preserve -- Support admission retains only acquisition grants that project a supported ability-check bonus. */
  return collectedIssues == null
    ? Result.succeed(features)
    : Result.fail(collectedIssues);
  /* v8 ignore stop -- @preserve */
}

function classFeatureAcquisitionAbilityCheckBonusFeature(
  selectedFromUnitId: UnitRecord["id"],
  grant: ModifyRollNumericGrant,
): CharacterBuildFeature | undefined {
  const abilityFilter = fixedModifyRollAbilityFilter(grant.abilityFilter);
  /* v8 ignore start -- @preserve -- Support admission retains only the fixed single-ability ability-check bonus grant shape projected below. */
  if (
    grant.on.length !== 1 ||
    grant.on[0] !== "ability_check" ||
    grant.delta.kind !== "ability_modifier" ||
    grant.delta.sign !== "+" ||
    grant.delta.minimum === undefined ||
    grant.skillFilter?.kind !== "fixed" ||
    abilityFilter?.length !== 1 ||
    grant.count !== undefined
  ) {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */

  return {
    kind: "abilityCheckBonus",
    selectedFromUnitId,
    ability: abilityFilter[0],
    skills: grant.skillFilter.skills,
    bonus: {
      kind: "abilityModifier",
      ability: grant.delta.ability,
      minimum: grant.delta.minimum,
    },
  };
}

function fixedModifyRollAbilityFilter(
  abilityFilter: ModifyRollNumericGrant["abilityFilter"],
): FixedModifyRollAbilityFilter | undefined {
  /* v8 ignore start -- @preserve -- Supported acquisition ability-check bonuses carry the fixed ability-array form. */
  return abilityFilter === undefined || "kind" in abilityFilter
    ? undefined
    : abilityFilter;
  /* v8 ignore stop -- @preserve */
}

// KERNEL-COVERAGE: runtime-owner CREATION.EQUIPMENT.STARTING_CURRENCY_FINALIZATION
export function finalizedBuildEquipment(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildEquipment, ProjectionIssues> {
  return finalizedBuildEquipmentForSupportedLoadoutChoices(
    selections,
    loadoutChoiceSelections(selections),
    unitLibrary,
    CHARACTER_CREATION_SUPPORT_PROFILE,
  );
}

function finalizedBuildEquipmentForSupportedLoadoutChoices(
  selections: FinalizedCharacterSelections,
  loadoutChoices: readonly LoadoutChoiceSelection[],
  unitLibrary: UnitCatalog,
  supportProfile: CharacterCreationSupportProfile,
): Result.Result<CharacterBuildEquipment, ProjectionIssues> {
  const loadout = loadoutChoices.reduce<CharacterBuildLoadout>(
    (equipment, selection) => {
      const loadoutChoice = supportedLoadoutChoiceForSource(
        selection.source,
        supportProfile,
      );
      const selectedUnitId = selectedUnitIdForLoadoutChoice(
        selection,
        loadoutChoice,
      );
      /* v8 ignore start -- @preserve -- Supported loadout selections retain a matched loadout choice and its selected equipment Unit id. */
      if (loadoutChoice == null || selectedUnitId == null) {
        return equipment;
      }
      /* v8 ignore stop -- @preserve */

      if (loadoutChoice.buildSlot === "armor") {
        return {
          ...equipment,
          armor: characterEquipmentItemId({
            slot: "armor",
            unitId:
              characterEquipmentItemUnitIdFromLoadoutEquipmentUnitId(
                selectedUnitId,
              ),
          }),
        };
      }

      if (loadoutChoice.buildSlot === "shield") {
        return {
          ...equipment,
          shield: characterEquipmentItemId({
            slot: "shield",
            unitId:
              characterEquipmentItemUnitIdFromLoadoutEquipmentUnitId(
                selectedUnitId,
              ),
          }),
        };
      }

      const itemId = characterEquipmentItemId({
        slot: "main",
        unitId:
          characterEquipmentItemUnitIdFromLoadoutEquipmentUnitId(
            selectedUnitId,
          ),
      });
      return {
        ...equipment,
        weapon: { itemId, grip: loadoutChoice.grip },
      };
    },
    {},
  );
  const purchased = traverseValidation(
    selections.equipment.selectedUnitIds,
    (unitId) => {
      const itemUnitId = characterEquipmentItemUnitId(unitId);
      const unit = unitLibrary.getUnit(unitId);
      /* v8 ignore start -- @preserve -- Supported equipment selections retain only ids accepted by the equipment-item id constructor. */
      if (Result.isFailure(itemUnitId) || Option.isNone(unit)) {
        return Result.fail(
          characterBuildProjectionIssue({
            tag: "unsupportedEquipmentUnitId",
            equipmentUnitId: unitId,
          }),
        );
      }
      if (
        unit.value.kind !== "armor" &&
        unit.value.kind !== "shield" &&
        unit.value.kind !== "weapon"
      ) {
        return Result.fail(
          characterBuildProjectionIssue({
            tag: "unsupportedEquipmentUnitId",
            equipmentUnitId: unitId,
          }),
        );
      }
      const costCopperPieces = goldPieceValueInCopperPieces(unit.value.costGp);
      return Option.isNone(costCopperPieces)
        ? Result.fail(
            characterBuildProjectionIssue({
              tag: "unsupportedEquipmentCost",
              equipmentUnitId: unitId,
              costGp: unit.value.costGp,
            }),
          )
        : Result.succeed({
            costCopperPieces: costCopperPieces.value,
            item: {
              kind: "catalogItem",
              itemId: characterEquipmentItemId({
                slot: ownedEquipmentDefaultSlot(unitLibrary, unitId),
                unitId: itemUnitId.success,
              }),
              quantity: PositiveInteger(1),
            } satisfies CharacterBuildOwnedEquipmentItem,
          });
      /* v8 ignore stop -- @preserve */
    },
  );
  /* v8 ignore start -- @preserve -- Supported equipment selections retain only ids accepted by the item-id projection above. */
  if (Result.isFailure(purchased)) {
    return Result.fail(purchased.failure);
  }
  /* v8 ignore stop -- @preserve */

  const starting = finalizedStartingEquipment(selections, unitLibrary);
  if (Result.isFailure(starting)) {
    return Result.fail(starting.failure);
  }

  const availableCopperPieces = starting.success.currencyCopperPieces;
  const purchaseCostComponents = purchased.success.map(
    ({ costCopperPieces }) => costCopperPieces,
  );
  const purchaseCostCopperPieces = sumCopperPieceAmounts(
    purchaseCostComponents,
  );
  if (Option.isNone(purchaseCostCopperPieces)) {
    return Result.fail([
      characterBuildProjectionIssue({
        tag: "currencySumOutsideCopperPieceAmountRange",
        source: "selectedEquipmentPurchases",
        components: purchaseCostComponents,
      }),
    ]);
  }
  if (purchaseCostCopperPieces.value > availableCopperPieces) {
    return Result.fail([
      characterBuildProjectionIssue({
        tag: "startingCurrencyInsufficientForEquipmentPurchases",
        availableCp: availableCopperPieces,
        purchaseCostCp: purchaseCostCopperPieces.value,
      }),
    ]);
  }

  return Result.succeed({
    startingEquipmentCurrencyRemainderCp: copperPieceAmount(
      availableCopperPieces - purchaseCostCopperPieces.value,
    ),
    owned: combineCatalogEquipment([
      ...purchased.success.map(({ item }) => item),
      ...starting.success.items,
    ]),
    loadout,
  });
}

function goldPieceValueInCopperPieces(
  gp: number,
): Option.Option<CopperPieceAmount> {
  if (!Number.isFinite(gp) || gp < 0 || Number(gp.toFixed(2)) !== gp) {
    return Option.none();
  }
  const copperPieceValue = gp * 100;
  const roundedCopperPieceValue = Math.round(copperPieceValue);
  return isCopperPieceAmount(roundedCopperPieceValue)
    ? Option.some(copperPieceAmount(roundedCopperPieceValue))
    : Option.none();
}

function sumCopperPieceAmounts(
  components: readonly CopperPieceAmount[],
): Option.Option<CopperPieceAmount> {
  const total = components.reduce((sum, component) => sum + component, 0);
  return isCopperPieceAmount(total)
    ? Option.some(copperPieceAmount(total))
    : Option.none();
}

function startingCurrencyCopperPieces(
  choices: readonly {
    readonly sourceUnitId: UnitRecord["id"];
    readonly choice: StartingEquipmentChoice | undefined;
  }[],
): Result.Result<CopperPieceAmount, ProjectionIssues> {
  const amounts = traverseValidation(choices, ({ sourceUnitId, choice }) => {
    const coinsGp = choice?.coinsGp ?? 0;
    const amount = goldPieceValueInCopperPieces(coinsGp);
    return Option.isNone(amount)
      ? Result.fail(
          characterBuildProjectionIssue({
            tag: "unsupportedStartingCurrency",
            sourceUnitId,
            coinsGp,
          }),
        )
      : Result.succeed(amount.value);
  });
  if (Result.isFailure(amounts)) {
    return Result.fail(amounts.failure);
  }
  const total = sumCopperPieceAmounts(amounts.success);
  return Option.isSome(total)
    ? Result.succeed(total.value)
    : Result.fail([
        characterBuildProjectionIssue({
          tag: "currencySumOutsideCopperPieceAmountRange",
          source: "startingEquipmentGrants",
          components: amounts.success,
        }),
      ]);
}

function finalizedStartingEquipment(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): Result.Result<
  {
    readonly items: readonly CharacterBuildOwnedEquipmentItem[];
    readonly currencyCopperPieces: CopperPieceAmount;
  },
  ProjectionIssues
> {
  const startingClassId = startingClassUnitId(selections.progression);
  const choices = startingEquipmentChoicesForBuild(
    selections,
    unitLibrary,
    startingClassId,
  );
  if (Result.isFailure(choices)) return Result.fail(choices.failure);
  const currencyCopperPieces = startingCurrencyCopperPieces(choices.success);
  if (Result.isFailure(currencyCopperPieces)) {
    return Result.fail(currencyCopperPieces.failure);
  }
  const selectedToolIds = selectedBackgroundToolProficiencies(selections);
  const items = choices.success.flatMap(({ choice }) =>
    choice?.kind === "item_bundle" ? choice.items : [],
  );
  const projected = traverseValidation(items, (item) =>
    Match.value(item).pipe(
      Match.when({ kind: "unit_ref" }, (unitRef) => {
        const unitId = authoredUnitId(unitRef.unitId);
        const itemUnitId = characterEquipmentItemUnitId(unitId);
        return Result.isFailure(itemUnitId)
          ? Result.fail(
              characterBuildProjectionIssue({
                tag: "unsupportedEquipmentUnitId",
                equipmentUnitId: unitId,
              }),
            )
          : Result.succeed<CharacterBuildOwnedEquipmentItem[]>([
              {
                kind: "catalogItem",
                itemId: characterEquipmentItemId({
                  slot: ownedEquipmentDefaultSlot(unitLibrary, unitId),
                  unitId: itemUnitId.success,
                }),
                quantity: PositiveInteger(unitRef.quantity ?? 1),
              },
            ]);
      }),
      Match.when(
        { kind: "unit_ref_with_spellcasting_focus" },
        (authoredCatalogItem) => {
          const unitId = authoredUnitId(authoredCatalogItem.unitId);
          const itemUnitId = characterEquipmentItemUnitId(unitId);
          return Result.isFailure(itemUnitId)
            ? Result.fail(
                characterBuildProjectionIssue({
                  tag: "unsupportedEquipmentUnitId",
                  equipmentUnitId: unitId,
                }),
              )
            : Result.succeed<CharacterBuildOwnedEquipmentItem[]>([
                {
                  kind: "authoredCatalogItem",
                  itemId: characterEquipmentItemId({
                    slot: ownedEquipmentDefaultSlot(unitLibrary, unitId),
                    unitId: itemUnitId.success,
                  }),
                  authoredItemId: authoredCatalogItem.authoredItemId,
                  spellcastingFocusKind:
                    authoredCatalogItem.spellcastingFocusKind,
                  quantity: PositiveInteger(authoredCatalogItem.quantity ?? 1),
                },
              ]);
        },
      ),
      Match.when({ kind: "draft_owned_item" }, (authoredItem) =>
        Result.succeed<CharacterBuildOwnedEquipmentItem[]>([
          {
            kind: "authoredStartingItem",
            itemName: authoredItem.itemName,
            quantity: PositiveInteger(authoredItem.quantity ?? 1),
          },
        ]),
      ),
      Match.when({ kind: "selected_tool_proficiency" }, () =>
        Result.succeed<CharacterBuildOwnedEquipmentItem[]>(
          selectedToolIds.map((toolProficiencyId) => ({
            kind: "selectedToolItem",
            toolProficiencyId,
            quantity: PositiveInteger(1),
          })),
        ),
      ),
      Match.exhaustive,
    ),
  );
  return Result.isFailure(projected)
    ? Result.fail(projected.failure)
    : Result.succeed({
        items: projected.success.flat(),
        currencyCopperPieces: currencyCopperPieces.success,
      });
}

type StartingEquipmentChoiceForBuild = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly choice: StartingEquipmentChoice | undefined;
};

function startingEquipmentChoiceForBuild(input: {
  readonly selections: FinalizedCharacterSelections;
  readonly unitLibrary: UnitCatalog;
  readonly sourceUnitId: UnitRecord["id"];
  readonly lookupRole: CreationFinalizationLookupUnitRole;
  readonly definitionKind: "class" | "background";
  readonly choiceKey:
    | typeof CLASS_EQUIPMENT_CHOICE_KEY
    | typeof BACKGROUND_EQUIPMENT_CHOICE_KEY;
}): Result.Result<
  StartingEquipmentChoiceForBuild,
  CharacterBuildProjectionIssue
> {
  const unit = unitForFinalization(
    input.unitLibrary,
    input.sourceUnitId,
    input.lookupRole,
  );
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  const projection = projectForFinalization(
    unit.success,
    input.sourceUnitId,
    input.definitionKind,
  );
  if (Result.isFailure(projection)) return Result.fail(projection.failure);
  if (projection.success.kind !== input.definitionKind) {
    return Result.fail(
      unsupportedCharacterDefinitionKind(
        input.sourceUnitId,
        input.definitionKind,
      ),
    );
  }
  return Result.succeed({
    sourceUnitId: input.sourceUnitId,
    choice: selectedStartingEquipmentForBuild(
      input.selections,
      input.sourceUnitId,
      input.choiceKey,
      projection.success.facts.startingEquipment,
    ),
  });
}

function startingEquipmentChoicesForBuild(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  startingClassId: UnitRecord["id"],
): Result.Result<
  readonly [StartingEquipmentChoiceForBuild, StartingEquipmentChoiceForBuild],
  ProjectionIssues
> {
  const classChoice = startingEquipmentChoiceForBuild({
    selections,
    unitLibrary,
    sourceUnitId: startingClassId,
    lookupRole: "class",
    definitionKind: "class",
    choiceKey: CLASS_EQUIPMENT_CHOICE_KEY,
  });
  const backgroundChoice = startingEquipmentChoiceForBuild({
    selections,
    unitLibrary,
    sourceUnitId: selections.background,
    lookupRole: "background",
    definitionKind: "background",
    choiceKey: BACKGROUND_EQUIPMENT_CHOICE_KEY,
  });
  if (Result.isFailure(classChoice) && Result.isFailure(backgroundChoice)) {
    return Result.fail([classChoice.failure, backgroundChoice.failure]);
  }
  if (Result.isFailure(classChoice)) return Result.fail([classChoice.failure]);
  if (Result.isFailure(backgroundChoice)) {
    return Result.fail([backgroundChoice.failure]);
  }
  return Result.succeed([classChoice.success, backgroundChoice.success]);
}

function selectedStartingEquipmentForBuild(
  selections: FinalizedCharacterSelections,
  unitId: UnitRecord["id"],
  choiceKey:
    | typeof CLASS_EQUIPMENT_CHOICE_KEY
    | typeof BACKGROUND_EQUIPMENT_CHOICE_KEY,
  choices: readonly StartingEquipmentChoice[],
): StartingEquipmentChoice | undefined {
  const selection = selections.choices.find(
    (candidate) =>
      candidate.kind === "unitChoice" &&
      candidate.source.unitId === unitId &&
      candidate.source.choiceKey === choiceKey,
  );
  const optionId = selection?.options[0]?.optionId;
  return choices.find((choice) => choice.id === optionId);
}

function combineCatalogEquipment(
  items: readonly CharacterBuildOwnedEquipmentItem[],
): readonly CharacterBuildOwnedEquipmentItem[] {
  const combined: CharacterBuildOwnedEquipmentItem[] = [];
  for (const item of items) {
    if (item.kind !== "catalogItem") {
      combined.push(item);
      continue;
    }
    const priorIndex = combined.findIndex(
      (candidate) =>
        candidate.kind === "catalogItem" && candidate.itemId === item.itemId,
    );
    const prior = combined[priorIndex];
    if (prior?.kind !== "catalogItem") {
      combined.push(item);
      continue;
    }
    combined[priorIndex] = {
      ...prior,
      quantity: PositiveInteger(prior.quantity + item.quantity),
    };
  }
  return combined;
}

type FinalizedSpellcastingSourceProjection = {
  readonly source: CharacterBuildSpellcastingSource;
  readonly pactMagicSlotPool?: CharacterBuildPactMagicSlotPool;
};

type ClassSpellcastingSourceInput = {
  readonly classUnitId: UnitRecord["id"];
  readonly classFacts: ClassCreationFacts;
  readonly classLevel: number;
  readonly unitChoices: readonly UnitChoiceSelection[];
  readonly unitLibrary: UnitCatalog;
};

export function finalizedBuildSpellcasting(input: {
  readonly classFactsByUnitId: ClassFactsByUnitId;
  readonly selections: FinalizedCharacterSelections;
  readonly supportedSelections: ExecutableSupportSelections;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterBuildSpellcasting | undefined, FinalizationIssues> {
  const projections = [...input.classFactsByUnitId].flatMap(
    ([classUnitId, classFacts]) => {
      const projection = finalizedBuildSpellcastingSource({
        classUnitId,
        classFacts,
        classLevel: classLevelForUnit(
          input.selections.progression,
          classUnitId,
        ),
        unitChoices: input.supportedSelections.unitChoices,
        unitLibrary: input.unitLibrary,
      });
      return projection === undefined ? [] : [projection];
    },
  );
  const sources = nonEmptyReadonlyArray(
    projections.map((projection) => projection.source),
  );
  if (sources === undefined) {
    return Result.succeed(undefined);
  }

  const pactMagicSlotPool = singlePactMagicSlotPool(projections);
  /* v8 ignore start -- @preserve -- Support admission rejects a second Pact Magic pool projection. */
  if (Result.isFailure(pactMagicSlotPool)) {
    return Result.fail([pactMagicSlotPool.failure]);
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    sources,
    slotPools: {
      ...spellcastingSlotPoolForProgression({
        progression: input.selections.progression,
        unitLibrary: input.unitLibrary,
      }),
      ...(pactMagicSlotPool.success === undefined
        ? {}
        : { pactMagic: pactMagicSlotPool.success }),
    },
  });
}

export function finalizedBuildSpellcastingSource(
  input: ClassSpellcastingSourceInput,
): FinalizedSpellcastingSourceProjection | undefined {
  const { classUnitId, classFacts, classLevel, unitChoices } = input;
  const spellcasting = classSpellcastingCreation(classFacts, classLevel);
  if (spellcasting == null) {
    return undefined;
  }

  if (isListPreparedSpellcastingCreation(spellcasting)) {
    const cantrips = [
      ...(spellcasting.cantripAccess == null
        ? []
        : selectedUnitRefsForChoiceSource(
            unitChoices,
            unitSource(classUnitId, CLASS_CANTRIP_CHOICE_KEY),
          )),
      ...selectedClassFeatureAcquisitionCantripUnitRefs(input),
    ];
    const preparedSpells = selectedUnitRefsForChoiceSource(
      unitChoices,
      unitSource(classUnitId, CLASS_PREPARED_SPELL_CHOICE_KEY),
    );

    return {
      source: {
        sourceUnitId: classUnitId,
        spellcastingAbility: spellcasting.spellcastingAbility,
        cantrips,
        spellbook: [],
        preparedSpells,
        spellcastingFocuses: [spellcasting.spellcastingFocus],
      },
    };
  }

  if (isPactMagicSpellcastingCreation(spellcasting)) {
    const cantrips = selectedUnitRefsForChoiceSource(
      unitChoices,
      unitSource(classUnitId, CLASS_CANTRIP_CHOICE_KEY),
    );
    const preparedSpells = selectedUnitRefsForChoiceSource(
      unitChoices,
      unitSource(classUnitId, CLASS_PREPARED_SPELL_CHOICE_KEY),
    );

    return {
      source: {
        sourceUnitId: classUnitId,
        spellcastingAbility: spellcasting.spellcastingAbility,
        cantrips,
        spellbook: [],
        preparedSpells,
        spellcastingFocuses: [spellcasting.spellcastingFocus],
      },
      pactMagicSlotPool: {
        kind: "pactMagic",
        slotLevel: spellcasting.pactSlotProjection.spellLevel,
        count: spellcasting.pactSlotProjection.count,
      },
    };
  }

  if (!isWizardSpellcastingCreation(spellcasting)) {
    return undefined;
  }

  const cantrips = selectedUnitRefsForChoiceSource(
    unitChoices,
    unitSource(classUnitId, WIZARD_CANTRIP_CHOICE_KEY),
  );
  const spellbook = selectedUnitRefsForChoiceSource(
    unitChoices,
    unitSource(classUnitId, WIZARD_SPELLBOOK_CHOICE_KEY),
  );
  const featureSpellbook = selectedWizardSpellbookUnitRefs(unitChoices).filter(
    (spellId) => !spellbook.includes(spellId),
  );
  const preparedSpells = selectedUnitRefsForChoiceSource(
    unitChoices,
    unitSource(classUnitId, WIZARD_PREPARED_SPELL_CHOICE_KEY),
  );

  return {
    source: {
      sourceUnitId: classUnitId,
      spellcastingAbility: spellcasting.spellcastingAbility,
      cantrips,
      spellbook: [...spellbook, ...featureSpellbook],
      preparedSpells,
      spellcastingFocuses: spellcasting.spellcastingFocuses,
    },
  };
}

function selectedClassFeatureAcquisitionCantripUnitRefs(
  input: ClassSpellcastingSourceInput,
): readonly UnitRecord["id"][] {
  return selectedClassFeatureAcquisitionGrantChoiceHoles({
    choices: input.unitChoices,
    classUnitId: input.classUnitId,
    classFacts: input.classFacts,
    classLevel: input.classLevel,
    unitLibrary: input.unitLibrary,
  }).flatMap((hole) => {
    const unitHole = requireUnitChoiceCreationHole(hole);
    return unitHole === undefined ||
      unitHole.source.choiceKey !== CLASS_CANTRIP_CHOICE_KEY
      ? []
      : selectedUnitRefsForChoiceSource(input.unitChoices, unitHole.source);
  });
}

function singlePactMagicSlotPool(
  projections: readonly FinalizedSpellcastingSourceProjection[],
): Result.Result<
  CharacterBuildPactMagicSlotPool | undefined,
  CreationFinalizationIssue
> {
  const pools = projections.flatMap((projection) =>
    projection.pactMagicSlotPool === undefined
      ? []
      : [projection.pactMagicSlotPool],
  );
  const first = pools[0];
  if (first === undefined) {
    return Result.succeed(undefined);
  }
  if (pools.length === 1) {
    return Result.succeed(first);
    /* v8 ignore start -- @preserve -- Support admission rejects a second Pact Magic slot pool before finalization. */
  }
  return Result.fail(
    illegalFinalizationIssue({ tag: "multiplePactMagicSlotPools" }),
  );
}
/* v8 ignore stop -- @preserve */

function ownedEquipmentDefaultSlot(
  unitLibrary: UnitCatalog,
  unitId: UnitRecord["id"],
): CharacterEquipmentItemSlot {
  const unit = unitLibrary.getUnit(unitId);
  if (Option.isSome(unit)) {
    if (unit.value.kind === "armor") return "armor";
    if (unit.value.kind === "shield") return "shield";
  }

  return "main";
}

function classSpellcastingCreation(
  facts: ClassCreationFacts,
  classLevel: number,
): ReadableClassSpellcasting | undefined {
  return classSpellcastingCreationAtLevel(
    "spellcasting" in facts ? facts.spellcasting : undefined,
    classLevel,
  );
}

function selectedUnitRefsForChoice(
  unitChoices: readonly UnitChoiceSelection[],
  choiceKey: UnitChoiceKey,
): readonly UnitRecord["id"][] {
  return unitChoices
    .filter((choice) => choice.source.choiceKey === choiceKey)
    .flatMap((choice) =>
      choice.options.flatMap(
        (option) =>
          /* v8 ignore start -- @preserve -- Supported spell selections retain Unit references on every option. */
          option.unitRef == null ? [] : [option.unitRef.unitId],
        /* v8 ignore stop -- @preserve */
      ),
    );
}

function selectedWizardSpellbookUnitRefs(
  unitChoices: readonly UnitChoiceSelection[],
): readonly UnitRecord["id"][] {
  return selectedUnitRefsForChoice(unitChoices, WIZARD_SPELLBOOK_CHOICE_KEY);
}

function selectedUnitRefsForChoiceSource(
  unitChoices: readonly UnitChoiceSelection[],
  source: UnitChoiceSource,
): readonly UnitRecord["id"][] {
  return unitChoices
    .filter((choice) => sameCreationHoleSource(choice.source, source))
    .flatMap((choice) =>
      choice.options.flatMap(
        (option) =>
          /* v8 ignore start -- @preserve -- Supported selected spell choices retain Unit references on every option. */
          option.unitRef == null ? [] : [option.unitRef.unitId],
        /* v8 ignore stop -- @preserve */
      ),
    );
}

function selectedUnitIdForLoadoutChoice(
  selection: LoadoutChoiceSelection,
  loadoutChoice: ReturnType<typeof supportedLoadoutChoiceForSource>,
): LoadoutEquipmentUnitId | undefined {
  /* v8 ignore start -- @preserve -- The support gate resolves this exact loadout choice and validates its sole selected option. */
  if (loadoutChoice == null) {
    return undefined;
  }

  const option = selection.options[0];
  return option?.optionId === loadoutChoice.optionId
    ? selection.source.equipmentUnitId
    : undefined;
  /* v8 ignore stop -- @preserve */
}

export function optionalUnitId(
  unitId: UnitRecord["id"] | undefined,
): readonly UnitRecord["id"][] {
  return unitId == null ? [] : [unitId];
}

/**
 * Finalization's root lookup boundary projects a Character Definition once;
 * downstream helpers receive this source-free projection rather than
 * re-reading the authored Unit shape.
 */
function projectForFinalization(
  unit: UnitRecord,
  unitId: UnitRecord["id"],
  role: CreationFinalizationReadableUnitRole,
): Result.Result<CharacterDefinitionProjection, CharacterBuildProjectionIssue> {
  return readableForFinalization(
    projectCharacterDefinition(unit),
    unitId,
    role,
  );
}

function unsupportedCharacterDefinitionKind(
  unitId: UnitRecord["id"],
  role: CreationFinalizationReadableUnitRole,
): CharacterBuildProjectionIssue {
  return characterBuildProjectionIssue({
    tag: "unreadableUnit",
    role,
    unitId,
    issues: [{ code: "unsupportedUnitKind" }],
  });
}

function readableForFinalization<T>(
  result: UnitReaderResult<T>,
  unitId: UnitRecord["id"],
  role: CreationFinalizationReadableUnitRole,
): Result.Result<T, CharacterBuildProjectionIssue> {
  if (result.tag === "unreadable") {
    const [firstIssue, ...remainingIssues] = result.issues;
    return Result.fail(
      characterBuildProjectionIssue({
        tag: "unreadableUnit",
        role,
        unitId,
        issues: [
          surfaceReadIssueCause(firstIssue),
          ...remainingIssues.map(surfaceReadIssueCause),
        ],
      }),
    );
  }

  return Result.succeed(result.value);
}

function surfaceReadIssueCause(
  issue: SurfaceReadIssue,
): Extract<
  CharacterBuildProjectionCause,
  { tag: "unreadableUnit" }
>["issues"][number] {
  return Match.value(issue).pipe(
    Match.when({ code: "unsupportedUnitKind" }, (unsupported) => {
      const {
        code,
        unitId: _unitId,
        message: _message,
        ...unprojected
      } = unsupported;
      noUnprojectedSurfaceReadIssueFields(unprojected);
      return { code };
    }),
    Match.exhaustive,
  );
}

function noUnprojectedSurfaceReadIssueFields(
  fields: Readonly<Record<PropertyKey, never>>,
): void;
function noUnprojectedSurfaceReadIssueFields(): void {}

function unitForFinalization(
  unitLibrary: UnitCatalog,
  unitId: UnitRecord["id"],
  role: CreationFinalizationLookupUnitRole,
): Result.Result<UnitRecord, CharacterBuildProjectionIssue> {
  const unit = unitLibrary.getUnit(unitId);
  return Option.isSome(unit)
    ? Result.succeed(unit.value)
    : Result.fail(
        characterBuildProjectionIssue({ tag: "unknownUnit", role, unitId }),
      );
}

export function applyBackgroundAbilityScoreIncrease(
  baseScores: AbilityScoreAssignment,
  selection: BackgroundAbilityScoreIncreaseSelection,
  eligibleAbilities: readonly Ability[],
): Result.Result<AbilityScoreAssignment, CharacterBuildProjectionIssue> {
  const deltas = backgroundAbilityScoreIncreaseDeltas(
    selection,
    eligibleAbilities,
  );
  const capIssue = backgroundAbilityScoreIncreaseCapIssue(baseScores, deltas);
  if (capIssue != null) {
    return Result.fail(capIssue);
  }

  if (selection.kind === "oneEach") {
    return Result.succeed(
      eligibleAbilities.reduce(
        (scores, ability) => ({
          ...scores,
          [ability]: abilityScore(scores[ability] + 1),
        }),
        baseScores,
      ),
    );
  }

  return Result.succeed({
    ...baseScores,
    [selection.plusTwo]: abilityScore(baseScores[selection.plusTwo] + 2),
    [selection.plusOne]: abilityScore(baseScores[selection.plusOne] + 1),
  });
}

function applyClassFeatureAbilityScoreIncreases(
  baseScores: AbilityScoreAssignment,
  deltasWithCaps: readonly AbilityScoreIncreaseDeltaWithCap[],
): Result.Result<AbilityScoreAssignment, ProjectionIssues> {
  const capIssues: CharacterBuildProjectionIssue[] = [];
  let scores = baseScores;
  for (const delta of deltasWithCaps) {
    const currentScore = scores[delta.ability];
    if (currentScore + delta.increase > delta.maxScore) {
      capIssues.push(
        characterBuildProjectionIssue({
          tag: "abilityScoreCapExceeded",
          source: "classFeature",
          ability: delta.ability,
          maximum: delta.maxScore,
          excess: PositiveInteger(
            currentScore + delta.increase - delta.maxScore,
          ),
        }),
      );
      continue;
    }

    scores = {
      ...scores,
      [delta.ability]: abilityScore(currentScore + delta.increase),
    };
  }
  const collectedCapIssues = nonEmptyReadonlyArray(capIssues);
  if (collectedCapIssues != null) {
    return Result.fail(collectedCapIssues);
  }

  return Result.succeed(scores);
}

function backgroundAbilityScoreIncreaseDeltas(
  selection: BackgroundAbilityScoreIncreaseSelection,
  eligibleAbilities: readonly Ability[],
): readonly BackgroundAbilityScoreIncreaseDelta[] {
  const deltas =
    selection.kind === "oneEach"
      ? eligibleAbilities.map((ability) => ({
          ability,
          increase: 1,
        }))
      : [
          { ability: selection.plusTwo, increase: 2 },
          { ability: selection.plusOne, increase: 1 },
        ];

  return totalBackgroundAbilityScoreIncreaseDeltas(deltas);
}

function totalBackgroundAbilityScoreIncreaseDeltas(
  deltas: readonly BackgroundAbilityScoreIncreaseDelta[],
): readonly BackgroundAbilityScoreIncreaseDelta[] {
  const totals = new Map<Ability, number>();
  for (const delta of deltas) {
    totals.set(
      delta.ability,
      (totals.get(delta.ability) ?? 0) + delta.increase,
    );
  }

  return [...totals].map(([ability, increase]) => ({ ability, increase }));
}

function backgroundAbilityScoreIncreaseFitsCap(
  baseScores: AbilityScoreAssignment,
  deltas: readonly BackgroundAbilityScoreIncreaseDelta[],
): boolean {
  return deltas.every(
    (delta) =>
      baseScores[delta.ability] + delta.increase <=
      BACKGROUND_ABILITY_SCORE_INCREASE_MAX_SCORE,
  );
}

function backgroundAbilityScoreIncreaseCapIssue(
  baseScores: AbilityScoreAssignment,
  deltas: readonly BackgroundAbilityScoreIncreaseDelta[],
): CharacterBuildProjectionIssue | undefined {
  const overCapDelta = deltas.find(
    (delta) =>
      baseScores[delta.ability] + delta.increase >
      BACKGROUND_ABILITY_SCORE_INCREASE_MAX_SCORE,
  );
  if (overCapDelta == null) {
    return undefined;
  }

  return characterBuildProjectionIssue({
    tag: "abilityScoreCapExceeded",
    source: "background",
    ability: overCapDelta.ability,
    excess: PositiveInteger(
      baseScores[overCapDelta.ability] +
        overCapDelta.increase -
        BACKGROUND_ABILITY_SCORE_INCREASE_MAX_SCORE,
    ),
  });
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

function skillsFromChoiceSelection(
  selection: UnitChoiceSelection | undefined,
): readonly Skill[] {
  /* v8 ignore start -- @preserve -- Supported proficiency selections retain only option ids from the closed skill roster. */
  return selection == null
    ? []
    : choiceSelectionOptionIds(selection).flatMap((optionId) => {
        const skill = SKILLS.find((candidate) => candidate === optionId);
        return skill == null ? [] : [skill];
      });
  /* v8 ignore stop -- @preserve */
}

function selectedBuildProficiencyChoiceSubjects(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterBuildProficiencyChoiceSubject[],
  ProjectionIssues
> {
  const unitProficiencySubjects = decodedUnitProficiencySubjects(
    selections,
    unitLibrary,
  );
  /* v8 ignore start -- @preserve -- Support admission already decoded every retained proficiency and tool option id. */
  if (Result.isFailure(unitProficiencySubjects)) {
    return Result.fail(unitProficiencySubjects.failure);
  }

  const toolProficiencies = finalizedBuildToolProficiencies(selections);
  if (Result.isFailure(toolProficiencies)) {
    return Result.fail(toolProficiencies.failure);
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed([
    ...skillsFromChoiceSelection(
      selections.choices.find(
        (selection): selection is UnitChoiceSelection =>
          selection.kind === "unitChoice" &&
          sameCreationHoleSource(
            selection.source,
            unitSource(
              startingClassUnitId(selections.progression),
              CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
            ),
          ),
      ),
    ).map((skill) => ({ kind: "skill" as const, skill })),
    ...toolProficiencies.success.map((toolId) => ({
      kind: "tool" as const,
      toolId,
    })),
    ...decodedClassToolProficiencySubjects(selections),
    ...unitProficiencySubjects.success,
  ]);
}

function decodedClassToolProficiencySubjects(
  selections: FinalizedCharacterSelections,
): readonly ParsedProficiencyGrantSubject[] {
  return selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    sameCreationHoleSource(
      selection.source,
      unitSource(
        startingClassUnitId(selections.progression),
        CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
      ),
    )
      ? choiceSelectionOptionIds(selection).flatMap((optionId) => {
          const subject = decodeProficiencyGrantSubjectOptionId(optionId);
          return Result.isSuccess(subject) && subject.success.kind === "tool"
            ? [subject.success]
            : [];
        })
      : [],
  );
}

function fixedToolProficiencySubjects(
  proficiency: ClassCreationFacts["toolProficiencies"],
): readonly ProficiencyGrantSubject[] {
  return proficiency.kind === "fixed" ? proficiency.proficiencies : [];
}

function finalizedBuildToolProficiencies(
  selections: FinalizedCharacterSelections,
): Result.Result<readonly ToolProficiencyId[], ProjectionIssues> {
  const toolSelection = selections.choices.find(
    (selection) =>
      selection.kind === "unitChoice" &&
      sameCreationHoleSource(
        selection.source,
        unitSource(selections.background, BACKGROUND_TOOL_CHOICE_KEY),
      ),
  );

  const backgroundToolIds: ToolProficiencyId[] = [];
  if (toolSelection != null) {
    for (const optionId of choiceSelectionOptionIds(toolSelection)) {
      /* v8 ignore start -- @preserve -- Supported background tool choices are decoded before finalization and retain only admitted tool ids. */
      if (!isCharacterBuildToolProficiencyId(String(optionId))) {
        return Result.fail([
          characterBuildProjectionIssue({
            tag: "unsupportedToolProficiency",
            source: "background",
            toolId: String(optionId),
          }),
        ]);
      }
      const parsed = parseToolProficiencyId(String(optionId));
      if (Result.isFailure(parsed)) {
        return Result.fail([choiceOptionCodecProjectionIssue(parsed.failure)]);
      }
      /* v8 ignore stop -- @preserve */
      backgroundToolIds.push(parsed.success);
    }
  }

  return Result.succeed(uniqueValues(backgroundToolIds));
}

function finalizedBuildSurfaceToolProficiencyIds(
  subjects: readonly ProficiencyGrantSubject[],
): Result.Result<readonly ToolProficiencyId[], ProjectionIssues> {
  const toolIds: ToolProficiencyId[] = [];
  for (const subject of subjects) {
    if (subject.kind !== "tool") continue;
    /* v8 ignore start -- @preserve -- Supported Surface tool grants retain only ids accepted by the shared tool codec. */
    if (!isCharacterBuildToolProficiencyId(subject.toolId)) {
      return Result.fail([
        characterBuildProjectionIssue({
          tag: "unsupportedToolProficiency",
          source: "surfaceGrant",
          toolId: subject.toolId,
        }),
      ]);
    }
    const parsed = parseToolProficiencyId(subject.toolId);
    if (Result.isFailure(parsed)) {
      return Result.fail([choiceOptionCodecProjectionIssue(parsed.failure)]);
    }
    /* v8 ignore stop -- @preserve */
    toolIds.push(parsed.success);
  }
  return Result.succeed(toolIds);
}

function decodedUnitProficiencySubjects(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterBuildProficiencyChoiceSubject[],
  ProjectionIssues
> {
  const subjects: CharacterBuildProficiencyChoiceSubject[] = [];
  const issues: CharacterBuildProjectionIssue[] = [];
  for (const selection of selections.choices) {
    if (selection.kind !== "unitChoice") {
      continue;
    }

    if (
      selection.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY ||
      selection.source.choiceKey === ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY ||
      selection.source.choiceKey === SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY ||
      selection.source.choiceKey === SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY
    ) {
      if (
        selection.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY &&
        isGrantExpertiseSelection(selection, unitLibrary)
      ) {
        subjects.push(
          ...expertiseSubjectsForSelection(selection, selections, unitLibrary),
        );
        continue;
      }

      for (const optionId of choiceSelectionOptionIds(selection)) {
        const decoded = decodeProficiencyGrantSubjectOptionId(optionId);
        /* v8 ignore start -- @preserve -- Supported proficiency selections retain only ids emitted by the shared proficiency codec. */
        if (Result.isFailure(decoded)) {
          issues.push(choiceOptionCodecProjectionIssue(decoded.failure));
          continue;
        }
        /* v8 ignore stop -- @preserve */
        subjects.push(decoded.success);
      }
      continue;
    }

    if (
      classFeatureAcquisitionChoiceMechanicsForSource(
        selection.source,
        unitLibrary,
      ) !== undefined
    ) {
      subjects.push(
        ...classFeatureAcquisitionFixedProficiencySubjects(
          selection,
          unitLibrary,
        ),
      );
      continue;
    }

    if (!isMulticlassProficiencyChoiceKey(selection.source.choiceKey)) {
      continue;
    }

    for (const optionId of choiceSelectionOptionIds(selection)) {
      const decoded = decodeProficiencyGrantSubjectOptionId(optionId);
      /* v8 ignore start -- @preserve -- Supported multiclass proficiency selections retain only ids emitted by the shared proficiency codec. */
      if (Result.isFailure(decoded)) {
        issues.push(choiceOptionCodecProjectionIssue(decoded.failure));
        continue;
      }
      /* v8 ignore stop -- @preserve */
      subjects.push(decoded.success);
    }
  }

  const collectedIssues = nonEmptyReadonlyArray(issues);
  /* v8 ignore start -- @preserve -- Supported proficiency choices retain only ids emitted by the shared proficiency codec. */
  return collectedIssues == null
    ? Result.succeed(subjects)
    : Result.fail(collectedIssues);
  /* v8 ignore stop -- @preserve */
}

function expertiseSubjectsForSelection(
  selection: UnitChoiceSelection,
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): readonly CharacterBuildProficiencyChoiceSubject[] {
  const skillSource = grantExpertiseSkillSourceForSelection(
    selection,
    unitLibrary,
  );
  /* v8 ignore start -- @preserve -- isGrantExpertiseSelection immediately established this selection's expertise source. */
  if (skillSource === undefined) {
    return [];
  }
  /* v8 ignore stop -- @preserve */
  const ownedSkills = selectedSkillProficiencies(selections, unitLibrary);
  const ownedSkillExpertise = skillExpertiseFromChoiceSelections(
    selections.choices,
    unitLibrary,
    (candidate) =>
      candidate.kind === "unitChoice" &&
      sameCreationHoleSource(candidate.source, selection.source),
  );
  const eligibleSkills = eligibleExpertiseSkills(
    skillSource,
    ownedSkills,
    ownedSkillExpertise,
  );
  return choiceSelectionOptionIds(selection).flatMap((optionId) => {
    const skill = SKILLS.find((candidate) => candidate === optionId);
    /* v8 ignore start -- @preserve -- Support admission retains expertise options only from the eligible owned-skill roster. */
    return skill != null && eligibleSkills.includes(skill)
      ? [{ kind: "skill_expertise" as const, skill }]
      : [];
    /* v8 ignore stop -- @preserve */
  });
}

function selectedSkillProficiencies(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  shouldIgnoreSelection: (
    selection: CharacterChoiceSelection,
  ) => boolean = doNotIgnoreSelection,
): readonly Skill[] {
  const backgroundSkills = backgroundSkillProficiencies(
    selections.background,
    unitLibrary,
  );
  const selectedSkills = skillProficienciesFromChoiceSelections(
    selections.choices,
    (selection) =>
      shouldIgnoreSelection(selection) ||
      (selection.kind === "unitChoice" &&
        isGrantExpertiseSelection(selection, unitLibrary)),
  );

  return uniqueValues([...backgroundSkills, ...selectedSkills]);
}

function originFeatOwnedToolProficiencies(input: {
  readonly selections: FinalizedCharacterSelections;
  readonly classFacts: ClassCreationFacts;
  readonly classFactsByUnitId: ClassFactsByUnitId;
  readonly originFeatUnitId: UnitRecord["id"];
  readonly originFeatProficiencyChoiceKey: UnitChoiceKey;
}): readonly ToolProficiencyId[] {
  return selectedAndFixedToolProficiencies({
    selections: input.selections,
    classFacts: input.classFacts,
    classFactsByUnitId: input.classFactsByUnitId,
    shouldIgnoreSelection: (selection) =>
      selection.kind === "unitChoice" &&
      selection.source.unitId === input.originFeatUnitId &&
      selection.source.choiceKey === input.originFeatProficiencyChoiceKey,
  });
}

function selectedAndFixedToolProficiencies(input: {
  readonly selections: FinalizedCharacterSelections;
  readonly classFacts: ClassCreationFacts;
  readonly classFactsByUnitId: ClassFactsByUnitId;
  readonly shouldIgnoreSelection?: (
    selection: CharacterChoiceSelection,
  ) => boolean;
}): readonly ToolProficiencyId[] {
  return uniqueValues([
    ...selectedToolProficiencies(input.selections, input.shouldIgnoreSelection),
    ...toolProficiencyIdsFromSubjects(
      fixedToolProficiencySubjects(input.classFacts.toolProficiencies),
    ),
    ...toolProficiencyIdsFromSubjects(
      fixedMulticlassProficiencySubjects(
        { progression: input.selections.progression },
        input.classFactsByUnitId,
      ),
    ),
  ]);
}

function selectedToolProficiencies(
  selections: FinalizedCharacterSelections,
  shouldIgnoreSelection: (
    selection: CharacterChoiceSelection,
  ) => boolean = doNotIgnoreSelection,
): readonly ToolProficiencyId[] {
  return uniqueValues([
    ...selectedBackgroundToolProficiencies(selections),
    ...toolProficienciesFromChoiceSelections(
      selections.choices,
      shouldIgnoreSelection,
    ),
  ]);
}

function selectedBackgroundToolProficiencies(
  selections: FinalizedCharacterSelections,
): readonly ToolProficiencyId[] {
  const selection = selections.choices.find(
    (candidate) =>
      candidate.kind === "unitChoice" &&
      candidate.source.unitId === selections.background &&
      candidate.source.choiceKey === BACKGROUND_TOOL_CHOICE_KEY,
  );
  if (selection === undefined) {
    return [];
  }

  return uniqueValues(
    toolProficiencyIdsFromDirectToolOptionIds(
      choiceSelectionOptionIds(selection),
    ),
  );
}

function toolProficienciesFromChoiceSelections(
  choices: readonly CharacterChoiceSelection[],
  shouldIgnoreSelection: (
    selection: CharacterChoiceSelection,
  ) => boolean = doNotIgnoreSelection,
): readonly ToolProficiencyId[] {
  return uniqueValues(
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

function isGrantExpertiseSelection(
  selection: UnitChoiceSelection,
  unitLibrary: UnitCatalog,
): boolean {
  return grantExpertiseSkillSourceForSelection(selection, unitLibrary) != null;
}

function backgroundSkillProficiencies(
  backgroundUnitId: UnitRecord["id"],
  unitLibrary: UnitCatalog,
): readonly Skill[] {
  const backgroundUnit = unitLibrary.getUnit(backgroundUnitId);
  /* v8 ignore start -- @preserve -- Supported finalized selections resolve their admitted background id and readable facts in this catalog. */
  if (Option.isNone(backgroundUnit)) {
    return [];
  }
  const projection = projectCharacterDefinition(backgroundUnit.value);
  return projection.tag === "readable" && projection.value.kind === "background"
    ? projection.value.facts.skillProficiencies
    : [];
  /* v8 ignore stop -- @preserve */
}

type ClassFeatureAcquisitionChoiceMechanics = Extract<
  ClassFeatureRecord["mechanics"],
  { readonly family: "class_feature_acquisition_choice" }
>;

/**
 * Passive grant kinds that no build path folds in: the battle reads them from
 * the retained feature itself, so a level-up need not carry them.
 */
const RETAINED_FEATURE_PASSIVE_GRANT_KINDS = ["grant_resistance"] as const;

/**
 * Whether a choice source is a class feature acquisition choice whose every
 * option is retained in the build as a selected class choice (an on-hit
 * trigger, a damage modifier, or a composite of those), and whose options
 * carry no passive grant that the build would have to fold in. Such a choice
 * can be gained on a class level-up as it stands.
 */
export function isRetainedClassFeatureAcquisitionChoice(
  source: Pick<UnitChoiceSelection["source"], "unitId" | "choiceKey">,
  unitLibrary: UnitCatalog,
): boolean {
  const mechanics = classFeatureAcquisitionChoiceMechanicsForSource(
    source,
    unitLibrary,
  );
  return (
    mechanics !== undefined &&
    mechanics.options.every(
      (option) =>
        isRetainedClassFeatureAcquisitionOption(option) &&
        classFeatureAcquisitionOptionPassiveGrants(option).every((grant) =>
          RETAINED_FEATURE_PASSIVE_GRANT_KINDS.some(
            (kind) => kind === grant.kind,
          ),
        ),
    )
  );
}

function classFeatureAcquisitionChoiceMechanicsForSource(
  source: Pick<UnitChoiceSelection["source"], "unitId" | "choiceKey">,
  unitLibrary: UnitCatalog,
): ClassFeatureAcquisitionChoiceMechanics | undefined {
  const feature = unitLibrary.getUnit(source.unitId);
  if (Option.isNone(feature)) {
    return undefined;
  }
  const projection = projectCharacterCreationFeature(feature.value);
  if (
    projection.tag !== "readable" ||
    projection.value.kind !== "class_feature" ||
    projection.value.facts.mechanics.family !==
      "class_feature_acquisition_choice"
  )
    return undefined;
  const mechanics = projection.value.facts.mechanics;
  const featureChoiceKey = unitChoiceKey(mechanics.choiceKey);
  return Result.isSuccess(featureChoiceKey) &&
    featureChoiceKey.success === source.choiceKey
    ? mechanics
    : undefined;
}

export function classFeatureAcquisitionFixedProficiencySubjects(
  selection: UnitChoiceSelection,
  unitLibrary: UnitCatalog,
): readonly ParsedProficiencyGrantSubject[] {
  const mechanics = classFeatureAcquisitionChoiceMechanicsForSource(
    selection.source,
    unitLibrary,
  );
  if (mechanics === undefined) return [];
  const optionIds = new Set(choiceSelectionOptionIds(selection));
  return mechanics.options
    .filter((option) => optionIds.has(creationChoiceOptionId(option.id)))
    .flatMap((option) =>
      classFeatureAcquisitionOptionPassiveGrants(option).flatMap((grant) =>
        grant.kind === "grant_proficiency"
          ? fixedProficiencySubjects(grant.proficiency)
          : [],
      ),
    )
    .flatMap((subject) => {
      const decoded = decodeProficiencyGrantSubjectOptionId(
        proficiencyGrantSubjectOptionId(subject),
      );
      /* v8 ignore start -- @preserve -- Supported fixed proficiency grants use subjects emitted by the shared proficiency codec. */
      return Result.isSuccess(decoded) ? [decoded.success] : [];
      /* v8 ignore stop -- @preserve */
    });
}

export function isMulticlassProficiencyChoiceKey(
  choiceKey: UnitChoiceKey,
): boolean {
  return MULTICLASS_PROFICIENCY_CHOICE_KEYS.some(
    (multiclassChoiceKey) => multiclassChoiceKey === choiceKey,
  );
}

function characterBuildResourcesForUnit(
  unit: UnitRecord,
  supportProfile: CharacterCreationSupportProfile,
  speciesChoiceFacts: CharacterBuild["speciesChoiceFacts"],
): readonly CharacterBuildResource[] {
  const supportedResource = supportedCharacterBuildResourceForUnit(
    unit,
    supportProfile,
    speciesChoiceFacts,
  );
  if (supportedResource !== undefined) return [supportedResource];
  const zeroHitPointReplacement = zeroHitPointReplacementUnitProfile(unit);
  return zeroHitPointReplacement === null
    ? []
    : [{ unitId: unit.id, resource: zeroHitPointReplacement.resource }];
}

function supportedCharacterBuildResourceForUnit(
  unit: UnitRecord,
  supportProfile: CharacterCreationSupportProfile,
  speciesChoiceFacts: CharacterBuild["speciesChoiceFacts"],
): CharacterBuildResource | undefined {
  const projection = projectCharacterCreationFeature(unit);
  if (projection.tag !== "readable") return undefined;
  if (projection.value.kind === "species_trait") {
    return speciesTraitBuildResource(
      unit.id,
      projection.value.facts,
      speciesChoiceFacts,
    );
  }
  if (projection.value.kind !== "class_feature") return undefined;
  const mechanics = projection.value.facts.mechanics;
  const projectedResource = classFeatureExecutionResource(mechanics);
  if (projectedResource !== undefined) {
    return { unitId: unit.id, resource: projectedResource };
  }
  if (!supportsCharacterBuildResourceUnitId(unit.id, supportProfile))
    return undefined;
  const resource = Match.value(mechanics).pipe(
    Match.when(
      { family: Match.is("activation", "resource_container", "resource_pool") },
      (mechanics) => mechanics.resource,
    ),
    Match.option,
    Option.getOrUndefined,
  );
  return resource === undefined ? undefined : { unitId: unit.id, resource };
}

function speciesTraitBuildResource(
  unitId: UnitRecord["id"],
  { mechanics }: CharacterCreationSpeciesTraitFacts,
  speciesChoiceFacts: CharacterBuild["speciesChoiceFacts"],
): CharacterBuildResource | undefined {
  if (mechanics.family === "species_ancestry_benefit_choice") {
    // The build counts a chosen benefit's uses once a battle can spend them.
    const benefitId = speciesChoiceFacts?.giantAncestry?.benefitId;
    return mechanics.options.some(
      (option) =>
        option.id === benefitId &&
        ("afterHit" in option || "damageTaken" in option),
    )
      ? { unitId, resource: mechanics.resource }
      : undefined;
  }
  return mechanics.family === "activation" && mechanics.resource !== undefined
    ? { unitId, resource: mechanics.resource }
    : undefined;
}

function classFeatureExecutionResource(
  mechanics: CharacterCreationClassFeatureFacts["mechanics"],
): CharacterBuildResource["resource"] | undefined {
  if (
    mechanics.family === "martial_arts_self_healing" ||
    mechanics.family === "failed_saving_throw_reroll"
  ) {
    return mechanics.resource;
  }
  if (mechanics.family === "circle_spell_recovery") {
    return mechanics.preparedSpellFreeCast.resource;
  }
  const restExhaustionActivation = shortRestExhaustionActivation(mechanics);
  if (restExhaustionActivation !== undefined) {
    return restExhaustionActivation.resource;
  }
  return d20TestFeatureDieOwnUse(mechanics)?.resource;
}

export function unitRefs(
  ...unitIds: readonly UnitRecord["id"][]
): readonly UnitRef[] {
  return uniqueValues(unitIds).map((unitId) => ({ unitId }));
}

function uniqueUnitRefs(refs: readonly UnitRef[]): readonly UnitRef[] {
  const byUnitId = new Map<UnitRecord["id"], UnitRef>();
  for (const ref of refs) {
    const existing = byUnitId.get(ref.unitId);
    byUnitId.set(
      ref.unitId,
      existing?.selectedOption !== undefined && ref.selectedOption === undefined
        ? existing
        : ref,
    );
  }
  return [...byUnitId.values()];
}

export function uniqueValues<T>(values: readonly T[]): readonly T[] {
  return values.filter((value, index) => values.indexOf(value) === index);
}

function attackRollDefenseSelectedOption(
  optionId: CreationChoiceOptionId | undefined,
): UnitRefSelectedOption | undefined {
  // The supported choice boundary has validated membership; retain its chosen
  // authored option as an identity-free defense selection for Sheet and Battle.
  // authored-id-dispatch-allow: character-creation-selected-choice-runtime-projection-boundary
  if (optionId === "escape_the_horde")
    return {
      kind: "attackRollDefense",
      selection: "opportunityAttackDisadvantage",
    };
  // authored-id-dispatch-allow: character-creation-selected-choice-runtime-projection-boundary
  if (optionId === "multiattack_defense")
    return {
      kind: "attackRollDefense",
      selection: "repeatAttackerAfterHitDisadvantage",
    };
  return undefined;
}
