import { Result } from "effect";
import {
  type CharacterBuildClassLevelGain,
  type CharacterBuildAdvancementIssue,
  type CharacterBuildFighterFightingStyleReplacementLevelGain,
  type CharacterBuildFightingStyleReplacementRoute,
  type CharacterBuildWarlockLevelGain,
  type CharacterBuildWarlockLevelGainRoute,
} from "./character-build-advancement.ts";
import type {
  CharacterDevelopmentIssue,
  CharacterMutableFeatureSelection,
  CharacterPreparedSpellSelection,
  RetainedCharacterEquipment,
  StoredCharacterBuild,
  StoredCharacterDevelopment,
} from "./character-development-types.ts";
import type { CharacterCreationSupportProfile } from "./support-gates.ts";
import {
  type CharacterBuild,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "./types.ts";
type CharacterBuildAdvanceInput = {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: CharacterBuildClassLevelGain;
  readonly supportProfile?: CharacterCreationSupportProfile;
};
export declare function advanceCharacterBuildClassLevel(
  input: CharacterBuildAdvanceInput,
): Result.Result<CharacterBuild, CharacterBuildAdvancementIssue>;
export declare function advanceCharacterBuildFightingStyleReplacementWithRoute<
  RouteEvent,
>(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: CharacterBuildFighterFightingStyleReplacementLevelGain;
  readonly route: readonly RouteEvent[];
}): Result.Result<
  CharacterBuildFightingStyleReplacementRoute<RouteEvent>,
  CharacterBuildAdvancementIssue
>;
export declare function applyCharacterBuildWarlockLevelGainWithRoute<
  RouteEvent,
>(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly levelGain: CharacterBuildWarlockLevelGain;
  readonly route: readonly RouteEvent[];
}): Result.Result<
  CharacterBuildWarlockLevelGainRoute<RouteEvent>,
  CharacterBuildAdvancementIssue
>;
export declare function retainCharacterBuild(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<StoredCharacterBuild, CharacterDevelopmentIssue>;
export declare function restoreCharacterDevelopment(input: {
  readonly development: StoredCharacterDevelopment;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterBuild, CharacterDevelopmentIssue>;
export declare function restoreCharacterBuild(input: {
  readonly retained: StoredCharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterBuild, CharacterDevelopmentIssue>;
type RetainedPreparationIssue = Extract<
  CharacterDevelopmentIssue,
  {
    readonly tag: "invalidRetainedPreparation";
  }
>;
type RetainedFeatureSelectionIssue = Extract<
  CharacterDevelopmentIssue,
  {
    readonly tag: "invalidRetainedFeatureSelection";
  }
>;
type RetainedEquipmentIssue = Extract<
  CharacterDevelopmentIssue,
  {
    readonly tag: "invalidRetainedEquipment";
  }
>;
export declare function restoreCharacterBuildPlayState(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly preparedSpells: readonly CharacterPreparedSpellSelection[];
  readonly equipment: RetainedCharacterEquipment;
  readonly mutableFeatureSelections: readonly CharacterMutableFeatureSelection[];
}): Result.Result<
  CharacterBuild,
  | RetainedPreparationIssue
  | RetainedEquipmentIssue
  | RetainedFeatureSelectionIssue
>;
export declare function validateRetainedCharacterEquipment(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "progression" | "proficiencyChoices" | "equipment"
  >;
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<void, RetainedEquipmentIssue>;
export {};
