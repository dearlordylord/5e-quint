// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
import { grantedSense } from "./battle-reducer/observer-senses.ts";
import type { BattleObserverSense } from "./battle-reducer/observer-sight.ts";
import {
  findCharacterClassLevel,
  type CharacterBattleClassLevel,
} from "./character-class-level.ts";
import {
  battleUnitPassiveGrants,
  type BattleSpeciesLineageId,
  type BattleUnitSupportSource,
} from "./unit-feature-support.ts";

/** A sense that a character always has, and which kind of Unit grants it. */
export type CharacterPassiveSense = {
  readonly grantedBy: "classFeature" | "speciesTrait";
  readonly sense: BattleObserverSense;
};

/** The senses that a character's class features and species traits grant it. */
export function characterPassiveSenses(input: {
  readonly unitRefs: readonly { readonly unit: BattleUnitSupportSource }[];
  readonly classLevels: readonly CharacterBattleClassLevel[];
  readonly speciesLineageId: BattleSpeciesLineageId | undefined;
}): readonly CharacterPassiveSense[] {
  return input.unitRefs.flatMap(({ unit }) =>
    passiveFeatureSenses(unit, input.classLevels, input.speciesLineageId).map(
      (sense) => ({
        grantedBy:
          unit.kind === "species_trait"
            ? ("speciesTrait" as const)
            : ("classFeature" as const),
        sense,
      }),
    ),
  );
}

/** A class feature counts once its class reaches the feature's level. */
function classFeatureAcquired(
  unit: BattleUnitSupportSource,
  classLevels: readonly CharacterBattleClassLevel[],
): boolean {
  if (unit.kind !== "class_feature") return true;
  if (!("className" in unit)) return false;
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  return classLevel !== undefined && classLevel >= unit.acquiredAtLevel;
}

/** A passive Unit whose own condition or suppressor limits it grants no sense. */
function passiveUnitIsLimited(
  unit: Extract<
    BattleUnitSupportSource,
    { readonly kind: "class_feature" | "species_trait" }
  >,
): boolean {
  return (
    unit.mechanics.family === "passive" &&
    (unit.mechanics.condition !== undefined ||
      unit.mechanics.suppressedBy !== undefined)
  );
}

function passiveFeatureSenses(
  unit: BattleUnitSupportSource,
  classLevels: readonly CharacterBattleClassLevel[],
  speciesLineageId: BattleSpeciesLineageId | undefined,
): readonly BattleObserverSense[] {
  if (
    (unit.kind !== "class_feature" && unit.kind !== "species_trait") ||
    (unit.kind === "class_feature" && !("className" in unit)) ||
    passiveUnitIsLimited(unit) ||
    !classFeatureAcquired(unit, classLevels)
  ) {
    return [];
  }
  return battleUnitPassiveGrants({ unit, speciesLineageId }).flatMap((grant) =>
    grant.kind === "grant_sense" && grant.rangeFeet > 0
      ? [grantedSense(grant)]
      : [],
  );
}
