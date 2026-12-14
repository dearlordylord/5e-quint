// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.use-count-resource-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.short-rest-spell-slot-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.sorcerous-restoration-sorcery-point-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.pact-slot-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.monk-uncanny-metabolism-initiative-recovery
import type { UnitCatalog } from "@dnd/character-creation-runtime/consumer-protocol";
import type {
  HalfClassLevelCap,
  ResourceRecovery,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { Match, Option } from "effect";
import {
  type CharacterSheetClassFeatureFacts,
  projectCharacterSheetClassFeature,
} from "./character-feature-projection.ts";
import {
  type CharacterSheet,
  type CharacterSheetRestFeatureUse,
  RESOURCE_RECOVERY_REST_FEATURE_TAG,
  type SheetBuildHistory,
} from "./sheet-types.ts";

/** The resource recovery a class feature's mechanics name, if any. */
export function mechanicsResourceRecovery(
  mechanics: CharacterSheetClassFeatureFacts["mechanics"],
): ResourceRecovery | undefined {
  return mechanics.family === "resource_recovery" ||
    mechanics.family === "circle_spell_recovery" ||
    mechanics.family === "initiative_focus_recovery"
    ? mechanics.recovery
    : undefined;
}

/** The resource recovery a class feature's record names, if any. */
export function featureResourceRecovery(
  unit: UnitRecord,
): ResourceRecovery | undefined {
  const projection = projectCharacterSheetClassFeature(unit);
  return Option.isNone(projection)
    ? undefined
    : mechanicsResourceRecovery(projection.value.mechanics);
}

/** Half the owning class's level, rounded as the record's cap says. */
export function halfClassLevelCap(
  cap: HalfClassLevelCap,
  classLevel: number,
): number {
  return Match.value(cap).pipe(
    Match.when({ kind: "half_class_level_rounded_down" }, () =>
      Math.floor(classLevel / 2),
    ),
    Match.when({ kind: "half_class_level_rounded_up" }, () =>
      Math.ceil(classLevel / 2),
    ),
    Match.exhaustive,
  );
}

/** Whether a recorded rest feature use is this feature's recovery lockout. */
export function isResourceRecoveryRestUse(
  use: CharacterSheetRestFeatureUse,
  featureUnitId: UnitRecord["id"],
): boolean {
  return (
    use.tag === RESOURCE_RECOVERY_REST_FEATURE_TAG &&
    use.featureUnitId === featureUnitId
  );
}

/** Whether a recorded rest feature use locks a recovery of Spell Slots. */
export function isSpellSlotRecoveryRestUse(
  use: CharacterSheetRestFeatureUse,
  unitLibrary: UnitCatalog,
): boolean {
  if (use.tag !== RESOURCE_RECOVERY_REST_FEATURE_TAG) return false;
  const unit = unitLibrary.getUnit(use.featureUnitId);
  return (
    Option.isSome(unit) &&
    featureResourceRecovery(unit.value)?.recovers.kind ===
      "expended_spell_slots_by_combined_level"
  );
}

/** Whether the feature's recovery is locked until the next Long Rest. */
export function resourceRecoveryUsedSinceLongRest(
  sheet: CharacterSheet<SheetBuildHistory>,
  featureUnitId: UnitRecord["id"],
): boolean {
  return sheet.restFeatureUses.some((use) =>
    isResourceRecoveryRestUse(use, featureUnitId),
  );
}

/** The sheet's rest feature uses after a recovery, with its lockout if limited. */
export function restFeatureUsesAfterRecovery(input: {
  readonly restFeatureUses: readonly CharacterSheetRestFeatureUse[];
  readonly featureUnitId: UnitRecord["id"];
  readonly recovery: ResourceRecovery;
}): readonly CharacterSheetRestFeatureUse[] {
  return input.recovery.limit === undefined
    ? input.restFeatureUses
    : [
        ...input.restFeatureUses,
        {
          tag: RESOURCE_RECOVERY_REST_FEATURE_TAG,
          featureUnitId: input.featureUnitId,
          usedSinceLongRest: true,
        },
      ];
}
