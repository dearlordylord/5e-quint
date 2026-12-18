import {
  type CharacterBuildProjection,
  type CharacterBuildResource,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { DieRollResult, type ResourceCount } from "@dnd/shared/types";
import { type UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { type CharacterSheetClassFeatureFacts } from "./character-feature-projection.ts";
import {
  type CharacterSheet,
  type CharacterSheetSpellAccessFreeCastKey,
  type CharacterSheetSpellAccessFreeCastResource,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetMonkUncannyMetabolismInitiativeInput,
  type CharacterSheetMonkUncannyMetabolismUseState,
  type CharacterSheetMonksFocusSaveDc,
  type CharacterSheetPointPoolResourceUnitId,
  type CharacterSheetResourceExpenditure,
  type CharacterSheetResourceState,
  type CharacterSheetSorcerousRestorationInput,
} from "./sheet-types.ts";
export declare function characterSheetResources(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<readonly CharacterSheetResourceState[], CharacterSheetIssue>;
export declare function characterSheetMonksFocusSaveDc(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterSheetMonksFocusSaveDc | undefined,
  CharacterSheetIssue
>;
export declare function characterSheetMonkUncannyMetabolismUseState(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterSheetMonkUncannyMetabolismUseState | undefined,
  CharacterSheetIssue
>;
export declare function useMonkUncannyMetabolismWhenRollingInitiative<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetMonkUncannyMetabolismInitiativeInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function useRangerTirelessTemporaryHitPoints<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly tirelessRoll: DieRollResult;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function resourceExpendituresFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "resourceExpenditures" | "unitLibrary"
  >,
): Result.Result<
  readonly CharacterSheetResourceExpenditure[],
  CharacterSheetIssue
>;
export declare function recoverShortRestUseCountResources<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function replacePointPoolResourceExpenditure(input: {
  readonly expenditures: readonly CharacterSheetResourceExpenditure[];
  readonly unitId: CharacterSheetPointPoolResourceUnitId;
  readonly expended: ResourceCount;
}): CharacterSheetResourceExpenditure[];
/**
 * The free casts of spells the character's species traits grant, one
 * resource per spell, with each count resolved at the build's level.
 */
export declare function characterSheetSpeciesTraitSpellFreeCastResources(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterSheetSpellAccessFreeCastResource[],
  CharacterSheetIssue
>;
export declare function spendCharacterSheetSpellAccessFreeCast<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly resource: CharacterSheetSpellAccessFreeCastKey;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function recoverSorceryPointsWithSorcerousRestoration<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetSorcerousRestorationInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
type CharacterSheetResourceCapacityInput = {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly resource: CharacterBuildResource;
};
/** The level of the class that grants a feature, from the build's progression. */
export declare function classFeatureOwnerLevel(
  input: Pick<CharacterSheetResourceCapacityInput, "build" | "unitLibrary">,
  feature: CharacterSheetClassFeatureFacts,
): Result.Result<number, CharacterSheetIssue>;
export declare function replaceUseCountResourceExpenditure(input: {
  readonly expenditures: readonly CharacterSheetResourceExpenditure[];
  readonly unitId: UnitRecord["id"];
  readonly expended: ResourceCount;
}): CharacterSheetResourceExpenditure[];
export {};
