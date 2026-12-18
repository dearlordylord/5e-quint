import {
  type BackgroundAbilityScoreIncreaseSelection,
  type CharacterDraftPath,
  type CharacterDraftSelections,
  type ChoiceCardinality,
  type ChoiceCreationHoleSource,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type CreationHole,
  type CreationHoleId,
  type CreationHoleSource,
  type DraftCreationHoleSource,
  type CharacterSelectedChoiceOption,
  type LoadoutSlot,
  type LoadoutSource,
  type UnitChoiceKey,
  type UnitChoiceSource,
} from "./types.ts";
import type {
  Ability,
  Skill,
  StartingEquipmentChoice,
  UnitRecord,
} from "@dnd/surface/surface/types";
declare const BACKGROUND_ASI_ONE_EACH_OPTION_ID = "one_each";
declare const BACKGROUND_ASI_TWO_AND_ONE_OPTION_PREFIX = "two_and_one";
type BackgroundAbilityScoreTwoAndOneOptionIdText = {
  readonly [PlusTwo in Ability]: `${typeof BACKGROUND_ASI_TWO_AND_ONE_OPTION_PREFIX}:${PlusTwo}:${Exclude<Ability, PlusTwo>}`;
}[Ability];
export type BackgroundAbilityScoreIncreaseOptionIdText =
  | typeof BACKGROUND_ASI_ONE_EACH_OPTION_ID
  | BackgroundAbilityScoreTwoAndOneOptionIdText;
export declare function hasDraftSelection(
  selections: CharacterDraftSelections,
  path: CharacterDraftPath,
): boolean;
export declare function backgroundAbilityScoreIncreaseOptions(
  abilities: readonly Ability[],
): readonly CreationChoiceOption[];
export declare function backgroundAbilityScoreIncreaseOptionId(
  selection: BackgroundAbilityScoreIncreaseSelection,
): CreationChoiceOptionId;
export declare function parseBackgroundAbilityScoreIncreaseOptionId(
  optionId: CreationChoiceOptionId,
): BackgroundAbilityScoreIncreaseSelection | undefined;
export declare function choiceHole(input: {
  readonly source: ChoiceCreationHoleSource;
  readonly cardinality: ChoiceCardinality | undefined;
  readonly options: readonly CreationChoiceOption[];
}): CreationHole | undefined;
export declare function draftSource<Path extends CharacterDraftPath>(
  path: Path,
): DraftCreationHoleSource & {
  readonly path: Path;
};
export declare function unitSource(
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
  grantLevel?: UnitChoiceSource["grantLevel"],
): UnitChoiceSource;
export declare function loadoutSource(
  equipmentUnitId: UnitRecord["id"],
  slot: LoadoutSlot,
): LoadoutSource;
export declare function holeIdForSource(
  source: CreationHoleSource,
): CreationHoleId;
export declare function unitOption(unit: UnitRecord): CreationChoiceOption;
export declare function skillOption(skill: Skill): CreationChoiceOption;
export declare function selectedChoiceOption(
  option: CreationChoiceOption,
): CharacterSelectedChoiceOption;
export declare function startingEquipmentLabel(
  choice: StartingEquipmentChoice,
): string;
export declare function abilityLabel(ability: Ability): string;
export declare function skillLabel(skill: Skill): string;
export declare function isSupported<T extends string>(
  value: string,
  supportedValues: ReadonlyArray<T>,
): value is T;
export {};
