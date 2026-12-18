import { type Language } from "@dnd/shared/game-facts";
import { type ClassSpellListName } from "@dnd/surface/surface/unit-catalog-core";
import type {
  BackgroundToolProficiency,
  EffectAtom,
  FeatRecord,
  SpeciesLineageChoiceMechanics,
  Skill,
  StartingEquipmentChoice,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { INITIAL_CHARACTER_DRAFT_PATHS } from "./phase1-manifest.ts";
import {
  type CharacterChoiceSelection,
  type CharacterDraft,
  type CharacterSelectedChoiceOption,
  type ChoiceCardinality,
  type ChoiceCreationHole,
  type ChoiceCreationHoleSource,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type CreationHole,
  type CreationHoleSource,
  type ToolProficiencyId,
  type UnitCatalog,
  type UnitChoiceKey,
} from "./types.ts";
import { type CharacterCreationSupportProfile } from "./support-gates.ts";
import { type CharacterDefinitionProjection } from "./character-definition-projection.ts";
type GrantExpertiseSkillSource = Extract<
  EffectAtom,
  {
    readonly kind: "grant_expertise";
  }
>["skills"];
type CreationSelectionsInput = Pick<CharacterDraft, "selections">;
export declare const doNotIgnoreSelection: (
  selection: CharacterChoiceSelection,
) => boolean;
export declare function discoverCreationHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): readonly CreationHole[];
export declare function discoverInitialDraftHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[];
export declare function discoverClassGrantedHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[];
export type ReadableClassCreationFacts = Extract<
  CharacterDefinitionProjection,
  {
    readonly kind: "class";
  }
>["facts"];
export declare function classSpellcastingChoiceHoles(
  classUnitId: UnitRecord["id"],
  facts: ReadableClassCreationFacts,
  classLevel: number,
  unitLibrary: UnitCatalog,
): readonly ChoiceCreationHole[];
export declare function subclassChoiceHolesAtLevel(input: {
  readonly classUnitId: UnitRecord["id"];
  readonly classLevel: number;
  readonly facts: ReadableClassCreationFacts;
  readonly unitLibrary: UnitCatalog;
}): readonly ChoiceCreationHole[];
type SelectedClassFeatureAcquisitionGrantChoiceHolesInput = {
  readonly choices: readonly CharacterChoiceSelection[];
  readonly classUnitId: UnitRecord["id"];
  readonly classFacts: ReadableClassCreationFacts;
  readonly classLevel: number;
  readonly unitLibrary: UnitCatalog;
};
export declare function selectedClassFeatureAcquisitionGrantChoiceHoles(
  input: SelectedClassFeatureAcquisitionGrantChoiceHolesInput,
): readonly ChoiceCreationHole[];
export declare function discoverBackgroundGrantedHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[];
export declare function speciesLineageChoiceHoles(
  traitUnitId: UnitRecord["id"],
  mechanics: SpeciesLineageChoiceMechanics,
): readonly ChoiceCreationHole[];
export declare function backgroundToolChoiceHole(
  draft: CreationSelectionsInput,
  source: ChoiceCreationHoleSource,
  proficiency: BackgroundToolProficiency,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CreationHole[];
export declare function backgroundToolChoiceSpec(
  proficiency: BackgroundToolProficiency,
):
  | {
      readonly cardinality: ChoiceCardinality;
      readonly options: readonly CreationChoiceOption[];
    }
  | undefined;
export declare function discoverEquipmentHoles(input: {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
}): readonly CreationHole[];
export declare function startingEquipmentUnitIds(
  choice: StartingEquipmentChoice | undefined,
): readonly UnitRecord["id"][];
export declare function startingEquipmentChoiceHole(
  source: ChoiceCreationHoleSource,
  choices: readonly StartingEquipmentChoice[],
): CreationHole | undefined;
type SupportedStartingCurrencyEquipmentPathInput = {
  readonly draft: CreationSelectionsInput;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile: CharacterCreationSupportProfile;
};
export declare function hasSupportedStartingCurrencyEquipmentPath(
  input: SupportedStartingCurrencyEquipmentPathInput,
): boolean;
export declare function selectedCoinGrantStartingEquipmentChoice(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  choices: readonly StartingEquipmentChoice[],
  supportProfile?: CharacterCreationSupportProfile,
): StartingEquipmentChoice | undefined;
export declare function selectedStartingEquipmentChoice(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  choices: readonly StartingEquipmentChoice[],
  supportProfile?: CharacterCreationSupportProfile,
): StartingEquipmentChoice | undefined;
export declare function unselectedUnitChoiceHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CreationHole[];
export declare function unselectedBackgroundAbilityScoreIncreaseHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
): readonly CreationHole[];
export declare function unselectedPurchaseHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CreationHole[];
export declare function unselectedLoadoutHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  isOwned: boolean,
): readonly CreationHole[];
export declare function hasValidEquipmentPurchaseSelectionForHole(
  draft: CreationSelectionsInput,
  hole: CreationHole | undefined,
  supportProfile?: CharacterCreationSupportProfile,
): boolean;
export declare function hasPurchasedUnit(
  draft: CreationSelectionsInput,
  unitId: UnitRecord["id"],
): boolean;
export declare function hasValidSelectionForHole(
  draft: CreationSelectionsInput,
  hole: CreationHole,
  supportProfile?: CharacterCreationSupportProfile,
): boolean;
export declare function choiceSelectionMatchesHole(
  selection: CharacterChoiceSelection,
  hole: CreationHole,
  supportProfile?: CharacterCreationSupportProfile,
): boolean;
export declare function hasValidBackgroundAbilityScoreIncreaseSelectionForHole(
  draft: CreationSelectionsInput,
  hole: CreationHole,
): boolean;
export declare function choiceOptionIdsFitHole(
  hole: CreationHole,
  optionIds: readonly CreationChoiceOptionId[],
  supportProfile?: CharacterCreationSupportProfile,
): boolean;
export declare function selectedChoiceOptionMatchesHole(
  selectedOption: CharacterSelectedChoiceOption,
  hole: ChoiceCreationHole,
): boolean;
export declare function hasDuplicateOptionIds(
  optionIds: readonly CreationChoiceOptionId[],
): boolean;
export declare function sameCreationHoleSource(
  left: CreationHoleSource,
  right: CreationHoleSource,
): boolean;
export declare function sameChoiceSelectionMultiset(
  left: readonly CharacterChoiceSelection[],
  right: readonly CharacterChoiceSelection[],
): boolean;
export declare function choiceSelectionOptionIds(
  selection: CharacterChoiceSelection,
): readonly CreationChoiceOptionId[];
export declare function sameChoiceSelection(
  left: CharacterChoiceSelection,
  right: CharacterChoiceSelection,
): boolean;
export declare function sameSelectedChoiceOptionMultiset(
  left: readonly CharacterSelectedChoiceOption[],
  right: readonly CharacterSelectedChoiceOption[],
): boolean;
export declare function sameSelectedChoiceOption(
  left: CharacterSelectedChoiceOption,
  right: CharacterSelectedChoiceOption,
): boolean;
export declare function sameOptionIdMultiset(
  left: readonly string[],
  right: readonly string[],
): boolean;
export declare function discoverClassFeatureGrantHoles(
  featureUnitId: UnitRecord["id"],
  classLevel: number,
  draft: CreationSelectionsInput,
  unitLibrary: UnitCatalog,
  input: {
    readonly deferOwnedSkillExpertiseChoices?: boolean;
    readonly grantLevel?: number;
    readonly supportProfile: CharacterCreationSupportProfile;
  },
): readonly CreationHole[];
export declare function classFeatureGrantChoiceHoles(
  featureUnitId: UnitRecord["id"],
  unitLibrary: UnitCatalog,
  input?: ClassFeatureGrantChoiceInput & {
    readonly grantLevel?: number;
  },
): readonly ChoiceCreationHole[];
type ClassFeatureGrantChoiceInput = {
  readonly classLevel?: number;
  readonly classLevelBeforeRepeatingExpertiseGrant?: number;
  readonly deferOwnedSkillExpertiseChoices?: boolean;
  readonly ownedSkillExpertise?: readonly Skill[];
  readonly ownedSkillProficiencies?: readonly Skill[];
  readonly ownedToolProficiencies?: readonly ToolProficiencyId[];
  readonly knownLanguages?: readonly Language[];
};
export declare function originFeatGrantChoiceHoles(
  featUnitId: UnitRecord["id"],
  unitLibrary: UnitCatalog,
  input?: {
    readonly ownedSkillProficiencies?: readonly Skill[];
    readonly ownedToolProficiencies?: readonly ToolProficiencyId[];
    readonly proficiencyChoiceKey?: UnitChoiceKey;
  },
): readonly ChoiceCreationHole[];
export declare function passiveGrantChoiceHoles(
  featureUnitId: UnitRecord["id"],
  grant: EffectAtom,
  unitLibrary: UnitCatalog,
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
    readonly excludedMagicInitiateSpellLists: readonly ClassSpellListName[];
  },
): readonly ChoiceCreationHole[];
export declare function eligibleExpertiseSkills(
  skills: GrantExpertiseSkillSource,
  ownedSkillProficiencies: readonly Skill[],
  ownedSkillExpertise?: readonly Skill[],
): readonly Skill[];
export declare function skillExpertiseFromChoiceSelections(
  choices: readonly CharacterChoiceSelection[],
  unitLibrary: UnitCatalog,
  shouldIgnoreSelection?: (selection: CharacterChoiceSelection) => boolean,
): readonly Skill[];
export declare function grantExpertiseSkillSourceForSelection(
  selection: CharacterChoiceSelection,
  unitLibrary: UnitCatalog,
): GrantExpertiseSkillSource | undefined;
export declare function skillProficienciesFromChoiceSelections(
  choices: readonly CharacterChoiceSelection[],
  shouldIgnoreSelection?: (selection: CharacterChoiceSelection) => boolean,
): readonly Skill[];
export declare function magicInitiateSpellListsForUnitIds(
  unitIds: readonly UnitRecord["id"][],
  unitLibrary: UnitCatalog,
): readonly ClassSpellListName[];
export declare function abilityScoreIncreaseOptions(
  feat: FeatRecord & {
    readonly abilityScoreIncreaseChoice: NonNullable<
      FeatRecord["abilityScoreIncreaseChoice"]
    >;
  },
): readonly CreationChoiceOption[];
export declare function selectedFeatAbilityScoreIncreaseOptions(
  unit: UnitRecord,
): readonly CreationChoiceOption[];
export declare function draftHole(
  path: (typeof INITIAL_CHARACTER_DRAFT_PATHS)[number],
  unitLibrary: UnitCatalog,
  _draft?: CreationSelectionsInput,
  supportProfile?: CharacterCreationSupportProfile,
): CreationHole | undefined;
export {};
