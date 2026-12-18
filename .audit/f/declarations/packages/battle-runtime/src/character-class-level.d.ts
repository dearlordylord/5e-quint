import {
  ClassLevel,
  CharacterLevel,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { ClassName } from "@dnd/surface/surface/types";
import { Brand, Result } from "effect";
export type CharacterBattleClassLevelInit = {
  readonly className: ClassName;
  readonly level: number;
};
export type CharacterBattleClassLevel = {
  readonly className: ClassName;
  readonly level: ClassLevel;
};
export type CharacterBattleClassLevelInits =
  ReadonlyNonEmptyArray<CharacterBattleClassLevelInit>;
export type CharacterBattleClassLevels =
  ReadonlyNonEmptyArray<CharacterBattleClassLevel> &
    Brand.Brand<"CharacterBattleClassLevels">;
export type CharacterBattleClassLevelsIssue = {
  readonly tag: "characterBattleClassLevelsIssue";
  readonly messages: ReadonlyNonEmptyArray<string>;
};
export declare function parseCharacterBattleClassLevels(
  classLevels: CharacterBattleClassLevelInits,
): Result.Result<CharacterBattleClassLevels, CharacterBattleClassLevelsIssue>;
export declare function characterBattleLevel(
  classLevels: CharacterBattleClassLevels,
): CharacterLevel;
/** The character's level in the class, if they have any levels in it. */
export declare function findCharacterClassLevel(
  classLevels: readonly CharacterBattleClassLevel[],
  className: ClassName,
): ClassLevel | undefined;
