import { Match, Option } from "effect";
import {
  CHARACTER_CLASS_LEVELS,
  characterClassLevel,
  type CharacterClassLevel,
} from "@dnd/shared/game-facts";
import type {
  ClassFeatureRecord,
  AuthoredUnitFacts,
  AuthoredUnitFactsOf,
  ClassLevelChoiceCount,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { weaponMatchesProficiency } from "@dnd/shared-algebras/weapon-proficiency-algebra";
import { classLevelChoiceCountAtLevel } from "./class-level-scaling.ts";
import {
  classLevelForUnit,
  type CharacterProgression,
} from "./character-progression-types.ts";
import type { UnitCatalog } from "./types.ts";

const byKind = Match.discriminator("kind");

type WeaponMasteryChoiceMechanics = Extract<
  ClassFeatureRecord["mechanics"],
  { readonly family: "weapon_mastery_choice" }
>;

export type WeaponMasteryChoiceFeature<
  Entry extends AuthoredUnitFacts = AuthoredUnitFacts,
> = Extract<Entry, { readonly kind: "class_feature" }> & {
  readonly mechanics: WeaponMasteryChoiceMechanics;
};

export type WeaponMasteryChoiceProfile<
  Entry extends AuthoredUnitFacts = AuthoredUnitFacts,
> = {
  readonly feature: WeaponMasteryChoiceFeature<Entry>;
  readonly classRecord: Extract<Entry, { readonly kind: "class" }>;
  readonly choiceCount: number;
  readonly longRestChangeCount: number;
  readonly eligibleWeapons: readonly Extract<
    Entry,
    { readonly kind: "weapon" }
  >[];
};

export type WeaponMasteryChoiceProfileAtClassLevel<
  Entry extends AuthoredUnitFacts = AuthoredUnitFacts,
> = Omit<WeaponMasteryChoiceProfile<Entry>, "choiceCount"> & {
  readonly classLevel: CharacterClassLevel;
  readonly choiceCount: number;
};

export function weaponMasteryChoiceProfileForFeature<
  Entry extends AuthoredUnitFacts,
>(input: {
  readonly featureUnitId: UnitRecord["id"];
  readonly unitLibrary: UnitCatalog<Entry>;
}): WeaponMasteryChoiceProfile<Entry> | undefined {
  const featureUnit = input.unitLibrary.getUnit(input.featureUnitId);
  if (Option.isNone(featureUnit)) return undefined;
  const feature = featureUnit.value;
  if (!isWeaponMasteryChoiceFeature(feature)) return undefined;
  const classRecord = classRecordForFeature(feature, input.unitLibrary);
  if (classRecord === undefined) return undefined;

  return {
    feature,
    classRecord,
    choiceCount: weaponMasteryChoiceCountAtClassLevel(
      feature.mechanics.choose,
      feature.acquiredAtLevel,
    ),
    longRestChangeCount: feature.mechanics.changeOn.count,
    eligibleWeapons: eligibleWeaponMasteryWeapons({
      feature,
      classRecord,
      unitLibrary: input.unitLibrary,
    }),
  };
}

export function weaponMasteryChoiceProfileAtClassLevel<
  Entry extends AuthoredUnitFacts,
>(
  profile: WeaponMasteryChoiceProfile<Entry>,
  classLevel: CharacterClassLevel,
): WeaponMasteryChoiceProfileAtClassLevel<Entry> {
  return {
    ...profile,
    classLevel,
    choiceCount: weaponMasteryChoiceCountAtClassLevel(
      profile.feature.mechanics.choose,
      classLevel,
    ),
  };
}

export function weaponMasteryChoiceProfileForProgression<
  Entry extends AuthoredUnitFacts,
>(
  profile: WeaponMasteryChoiceProfile<Entry>,
  progression: CharacterProgression,
): Option.Option<WeaponMasteryChoiceProfileAtClassLevel<Entry>> {
  const classLevel = classLevelForUnit(progression, profile.classRecord.id);
  return weaponMasteryChoiceProfileForClassLevel(profile, classLevel);
}

export function weaponMasteryChoiceProfileForClassLevel<
  Entry extends AuthoredUnitFacts,
>(
  profile: WeaponMasteryChoiceProfile<Entry>,
  classLevel: number,
): Option.Option<WeaponMasteryChoiceProfileAtClassLevel<Entry>> {
  const supportedClassLevel = CHARACTER_CLASS_LEVELS.find(
    (level) => level === classLevel,
  );
  return supportedClassLevel === undefined
    ? Option.none()
    : Option.some(
        weaponMasteryChoiceProfileAtClassLevel(
          profile,
          characterClassLevel(supportedClassLevel),
        ),
      );
}

export function weaponMasteryChoiceCountAtClassLevel(
  choiceCount: number | ClassLevelChoiceCount,
  classLevel: number,
): number {
  return typeof choiceCount === "number"
    ? choiceCount
    : classLevelChoiceCountAtLevel(choiceCount, classLevel);
}

export function isWeaponMasteryChoiceFeature<Entry extends AuthoredUnitFacts>(
  unit: Entry,
): unit is WeaponMasteryChoiceFeature<Entry> {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "weapon_mastery_choice"
  );
}

function eligibleWeaponMasteryWeapons<Entry extends AuthoredUnitFacts>(input: {
  readonly feature: WeaponMasteryChoiceFeature<Entry>;
  readonly classRecord: AuthoredUnitFactsOf<"class">;
  readonly unitLibrary: UnitCatalog<Entry>;
}): readonly Extract<Entry, { readonly kind: "weapon" }>[] {
  return input.unitLibrary
    .listUnits()
    .filter(
      (unit): unit is Extract<Entry, { readonly kind: "weapon" }> =>
        unit.kind === "weapon" &&
        weaponMatchesMasteryEligibility(
          unit,
          input.feature.mechanics.eligibleWeapons,
          input.classRecord,
        ),
    );
}

function classRecordForFeature<Entry extends AuthoredUnitFacts>(
  feature: AuthoredUnitFactsOf<"class_feature">,
  unitLibrary: UnitCatalog<Entry>,
): Extract<Entry, { readonly kind: "class" }> | undefined {
  return unitLibrary
    .listUnits()
    .find(
      (unit): unit is Extract<Entry, { readonly kind: "class" }> =>
        unit.kind === "class" && unit.className === feature.className,
    );
}

function weaponMatchesMasteryEligibility(
  weapon: AuthoredUnitFactsOf<"weapon">,
  eligibility: WeaponMasteryChoiceMechanics["eligibleWeapons"],
  classRecord: AuthoredUnitFactsOf<"class">,
): boolean {
  return Match.value(eligibility).pipe(
    byKind(
      "class_proficient_weapons",
      (classProficientWeapons) =>
        (classProficientWeapons.usage === undefined ||
          weapon.usage === classProficientWeapons.usage) &&
        classRecord.weaponProficiencies.some((proficiency) =>
          weaponMatchesProficiency(weapon, proficiency),
        ),
    ),
    Match.exhaustive,
  );
}
