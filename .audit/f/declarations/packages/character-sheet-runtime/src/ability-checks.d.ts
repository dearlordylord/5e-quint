import {
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { type CharacterLevel, type ProficiencyBonus } from "@dnd/shared/types";
import { Result } from "effect";
import {
  type CharacterSheetAbilityCheckAbility,
  type CharacterSheetAbilityCheckAbilityInput,
  type CharacterSheetAbilityCheckProficiencyBonusProjection,
  type CharacterSheetAbilityCheckProficiencyBonus,
  type CharacterSheetAbilityCheckProficiencyBonusInput,
  type CharacterSheetIssue,
  type CharacterSheetJumpDistanceAbility,
  type CharacterSheetJumpDistanceAbilityInput,
  type CharacterSheetLinkedSpeedGrant,
} from "./sheet-types.ts";
export declare function characterSheetProficiencyBonusForCharacterLevel(
  totalLevel: CharacterLevel,
): ProficiencyBonus;
export declare function characterSheetAbilityCheckProficiencyBonus(
  input: CharacterSheetAbilityCheckProficiencyBonusInput,
): Result.Result<
  CharacterSheetAbilityCheckProficiencyBonus,
  CharacterSheetIssue
>;
export declare function characterSheetAbilityCheckProficiencyBonusProjection(
  input: CharacterSheetAbilityCheckProficiencyBonusInput,
): Result.Result<
  CharacterSheetAbilityCheckProficiencyBonusProjection,
  CharacterSheetIssue
>;
export declare function characterSheetAbilityCheckAbility(
  input: CharacterSheetAbilityCheckAbilityInput,
): Result.Result<CharacterSheetAbilityCheckAbility, CharacterSheetIssue>;
export declare function characterSheetJumpDistanceAbility(
  input: CharacterSheetJumpDistanceAbilityInput,
): Result.Result<CharacterSheetJumpDistanceAbility, CharacterSheetIssue>;
export declare function characterSheetLinkedSpeedGrants(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterSheetLinkedSpeedGrant[],
  CharacterSheetIssue
>;
