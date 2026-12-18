import { Option } from "effect";
import { type CharacterClassLevel } from "@dnd/shared/game-facts";
import type {
  ClassFeatureRecord,
  ClassRecord,
  ClassLevelChoiceCount,
  UnitRecord,
  WeaponRecord,
} from "@dnd/surface/surface/types";
import { type CharacterProgression } from "./character-progression-types.ts";
import type { UnitCatalog } from "./types.ts";
type WeaponMasteryChoiceMechanics = Extract<
  ClassFeatureRecord["mechanics"],
  {
    readonly family: "weapon_mastery_choice";
  }
>;
export type WeaponMasteryChoiceFeature = ClassFeatureRecord & {
  readonly mechanics: WeaponMasteryChoiceMechanics;
};
export type WeaponMasteryChoiceProfile = {
  readonly feature: WeaponMasteryChoiceFeature;
  readonly classRecord: ClassRecord;
  readonly choiceCount: number;
  readonly longRestChangeCount: number;
  readonly eligibleWeapons: readonly WeaponRecord[];
};
export type WeaponMasteryChoiceProfileAtClassLevel = Omit<
  WeaponMasteryChoiceProfile,
  "choiceCount"
> & {
  readonly classLevel: CharacterClassLevel;
  readonly choiceCount: number;
};
export declare function weaponMasteryChoiceProfileForFeature(input: {
  readonly featureUnitId: UnitRecord["id"];
  readonly unitLibrary: UnitCatalog;
}): WeaponMasteryChoiceProfile | undefined;
export declare function weaponMasteryChoiceProfileAtClassLevel(
  profile: WeaponMasteryChoiceProfile,
  classLevel: CharacterClassLevel,
): WeaponMasteryChoiceProfileAtClassLevel;
export declare function weaponMasteryChoiceProfileForProgression(
  profile: WeaponMasteryChoiceProfile,
  progression: CharacterProgression,
): Option.Option<WeaponMasteryChoiceProfileAtClassLevel>;
export declare function weaponMasteryChoiceProfileForClassLevel(
  profile: WeaponMasteryChoiceProfile,
  classLevel: number,
): Option.Option<WeaponMasteryChoiceProfileAtClassLevel>;
export declare function weaponMasteryChoiceCountAtClassLevel(
  choiceCount: number | ClassLevelChoiceCount,
  classLevel: number,
): number;
export declare function isWeaponMasteryChoiceFeature(
  unit: UnitRecord,
): unit is WeaponMasteryChoiceFeature;
export {};
