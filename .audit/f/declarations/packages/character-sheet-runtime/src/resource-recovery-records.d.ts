import type { UnitCatalog } from "@dnd/character-creation-runtime/consumer-protocol";
import type {
  HalfClassLevelCap,
  ResourceRecovery,
  ResourceRecoveryAmount,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { type CharacterSheetClassFeatureFacts } from "./character-feature-projection.ts";
import {
  type CharacterSheet,
  type CharacterSheetRestFeatureUse,
  type SheetBuildHistory,
} from "./sheet-types.ts";
/** A resource recovery narrowed to one kind of recovered amount. */
export type ResourceRecoveryOf<Kind extends ResourceRecoveryAmount["kind"]> =
  ResourceRecovery & {
    readonly recovers: Extract<
      ResourceRecoveryAmount,
      {
        readonly kind: Kind;
      }
    >;
  };
/** Whether a resource recovery recovers the given kind of amount. */
export declare function recoversKind<
  Kind extends ResourceRecoveryAmount["kind"],
>(recovery: ResourceRecovery, kind: Kind): recovery is ResourceRecoveryOf<Kind>;
/** The resource recovery a class feature's mechanics name, if any. */
export declare function mechanicsResourceRecovery(
  mechanics: CharacterSheetClassFeatureFacts["mechanics"],
): ResourceRecovery | undefined;
/** The resource recovery a class feature's record names, if any. */
export declare function featureResourceRecovery(
  unit: UnitRecord,
): ResourceRecovery | undefined;
/** Half the owning class's level, rounded as the record's cap says. */
export declare function halfClassLevelCap(
  cap: HalfClassLevelCap,
  classLevel: number,
): number;
/** Whether a recorded rest feature use is this feature's recovery lockout. */
export declare function isResourceRecoveryRestUse(
  use: CharacterSheetRestFeatureUse,
  featureUnitId: UnitRecord["id"],
): boolean;
/** Whether a recorded rest feature use locks a recovery of Spell Slots. */
export declare function isSpellSlotRecoveryRestUse(
  use: CharacterSheetRestFeatureUse,
  unitLibrary: UnitCatalog,
): boolean;
/** Whether the feature's recovery is locked until the next Long Rest. */
export declare function resourceRecoveryUsedSinceLongRest(
  sheet: CharacterSheet<SheetBuildHistory>,
  featureUnitId: UnitRecord["id"],
): boolean;
/** The rest feature uses after an earned feature's recovery, read from its record. */
export declare function restFeatureUsesAfterFeatureRecovery(input: {
  readonly restFeatureUses: readonly CharacterSheetRestFeatureUse[];
  readonly featureUnitId: UnitRecord["id"];
  readonly unitLibrary: UnitCatalog;
}): readonly CharacterSheetRestFeatureUse[];
/** The sheet's rest feature uses after a recovery, with its lockout if limited. */
export declare function restFeatureUsesAfterRecovery(input: {
  readonly restFeatureUses: readonly CharacterSheetRestFeatureUse[];
  readonly featureUnitId: UnitRecord["id"];
  readonly recovery: ResourceRecovery;
}): readonly CharacterSheetRestFeatureUse[];
