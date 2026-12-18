import { Brand, Option, Result, Schema } from "effect";
import { type CharacterClassLevel } from "@dnd/shared/game-facts";
import {
  type DieRollResult,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
export type ClassUnitId = UnitRecord["id"] & Brand.Brand<"ClassUnitId">;
export declare const classUnitId: (value: UnitRecord["id"]) => ClassUnitId;
export type LevelOneCharacterClassLevel = CharacterClassLevel &
  Brand.Brand<"LevelOneCharacterClassLevel">;
export type PostLevelOneCharacterClassLevel = CharacterClassLevel &
  Brand.Brand<"PostLevelOneCharacterClassLevel">;
export type LevelOneClassHitPointRule = {
  readonly tag: "levelOneMaximumHitDie";
};
export declare const FixedHigherLevelClassHitPointRuleSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"fixedHigherLevelGain">;
}>;
export declare const RolledHigherLevelClassHitPointRuleSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"rolledHigherLevelGain">;
  readonly hitDieResult: Schema.brand<
    Schema.brand<Schema.Number, "PositiveInteger">,
    "DieRollResult"
  >;
}>;
export declare const HigherLevelClassHitPointRuleSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"fixedHigherLevelGain">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"rolledHigherLevelGain">;
      readonly hitDieResult: Schema.brand<
        Schema.brand<Schema.Number, "PositiveInteger">,
        "DieRollResult"
      >;
    }>,
  ]
>;
export type FixedHigherLevelClassHitPointRule =
  typeof FixedHigherLevelClassHitPointRuleSchema.Type;
/** The class's Hit Die as the player rolled it for a level after 1. */
export type RolledHigherLevelClassHitPointRule =
  typeof RolledHigherLevelClassHitPointRuleSchema.Type;
export type HigherLevelClassHitPointRule =
  typeof HigherLevelClassHitPointRuleSchema.Type;
export type ClassHitPointRule =
  | LevelOneClassHitPointRule
  | HigherLevelClassHitPointRule;
export type CharacterTotalLevelHitPointRule =
  | {
      readonly totalLevel: LevelOneCharacterClassLevel;
      readonly hitPointRule: LevelOneClassHitPointRule;
    }
  | {
      readonly totalLevel: PostLevelOneCharacterClassLevel;
      readonly hitPointRule: HigherLevelClassHitPointRule;
    };
export declare const CharacterProgressionEntrySchema: Schema.Struct<{
  readonly classUnitId: Schema.brand<
    Schema.brand<Schema.Trimmed, "UnitId">,
    "ClassUnitId"
  >;
  readonly hitPointRule: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly tag: Schema.Literal<"fixedHigherLevelGain">;
      }>,
      Schema.Struct<{
        readonly tag: Schema.Literal<"rolledHigherLevelGain">;
        readonly hitDieResult: Schema.brand<
          Schema.brand<Schema.Number, "PositiveInteger">,
          "DieRollResult"
        >;
      }>,
    ]
  >;
}>;
export type CharacterProgressionEntry =
  typeof CharacterProgressionEntrySchema.Type;
export declare const CharacterProgressionSchema: Schema.Struct<{
  readonly startingClass: Schema.brand<
    Schema.brand<Schema.Trimmed, "UnitId">,
    "ClassUnitId"
  >;
  readonly advancements: Schema.$Array<
    Schema.Struct<{
      readonly classUnitId: Schema.brand<
        Schema.brand<Schema.Trimmed, "UnitId">,
        "ClassUnitId"
      >;
      readonly hitPointRule: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"fixedHigherLevelGain">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"rolledHigherLevelGain">;
            readonly hitDieResult: Schema.brand<
              Schema.brand<Schema.Number, "PositiveInteger">,
              "DieRollResult"
            >;
          }>,
        ]
      >;
    }>
  >;
}>;
export type CharacterProgression = typeof CharacterProgressionSchema.Type;
/**
 * Decodes the Constitution modifier a level records: a whole number no lower
 * than the lowest ability score's modifier.
 */
export declare const ConstitutionModifierAtGainSchema: Schema.Number;
/**
 * A level after 1 as a built character records it: its Hit Point rule and the
 * Constitution modifier the character had when gaining it, before that level's
 * own score increases. A later increase adds 1 per level from that modifier.
 */
export type CharacterBuildProgressionEntry = CharacterProgressionEntry & {
  readonly constitutionModifierAtGain: number;
};
/** A built character's class levels, each recording its gain's Constitution modifier. */
export type CharacterBuildProgression = {
  readonly startingClass: ClassUnitId;
  readonly advancements: readonly CharacterBuildProgressionEntry[];
};
export type CharacterProgressionClassLevel = {
  readonly classUnitId: ClassUnitId;
  readonly classLevel: CharacterClassLevel;
};
export type CharacterProgressionLevelIssue =
  | {
      readonly code: "invalidCharacterClassLevel";
      readonly classLevel: number;
    }
  | {
      readonly code: "invalidHitPointRuleForLevel";
      readonly totalLevel: CharacterClassLevel;
      readonly hitPointRule: ClassHitPointRule;
    };
export declare function characterTotalLevelHitPointRule(input: {
  readonly totalLevel: CharacterClassLevel;
  readonly hitPointRule: ClassHitPointRule;
}): Result.Result<
  CharacterTotalLevelHitPointRule,
  CharacterProgressionLevelIssue
>;
export declare function characterProgressionEntry(input: {
  readonly classUnitId: ClassUnitId;
  readonly characterLevel: CharacterClassLevel;
  readonly hitPointRule: HigherLevelClassHitPointRule;
}): Result.Result<CharacterProgressionEntry, CharacterProgressionLevelIssue>;
export declare function characterProgressionNextLevel(
  progression: CharacterBuildProgression,
): Result.Result<CharacterClassLevel, CharacterProgressionLevelIssue>;
export declare function characterProgressionWithClassLevelGain(input: {
  readonly progression: CharacterBuildProgression;
  readonly classUnitId: ClassUnitId;
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly constitutionModifierAtGain: number;
}): Result.Result<CharacterBuildProgression, CharacterProgressionLevelIssue>;
export declare function hitPointRuleOptionSuffix(
  rule: ClassHitPointRule,
): "maximum_hit_die" | "fixed_hp_gain" | "rolled_hp_gain";
export declare function hitPointRuleLabel(
  rule: ClassHitPointRule,
):
  | "Level 1 Hit Point maximum"
  | "Fixed higher-level HP gain"
  | "Rolled higher-level HP gain";
/** A level's rolled Hit Die result that is above the class's Hit Die. */
export type RolledHitDieResultAboveHitDie = {
  readonly classUnitId: UnitRecord["id"];
  readonly hitDieResult: DieRollResult;
  readonly hitDieSize: number;
};
/**
 * The roll a level's Hit Point rule records, when it is above the class's Hit
 * Die. A fixed gain records no roll.
 */
export declare function rolledHitDieResultAboveHitDie(input: {
  readonly classUnitId: UnitRecord["id"];
  readonly hitPointRule: HigherLevelClassHitPointRule;
  readonly hitPointDie: number;
}): Option.Option<RolledHitDieResultAboveHitDie>;
export declare function rolledHitDieResultAboveHitDieMessage(
  issue: RolledHitDieResultAboveHitDie,
): string;
/**
 * A level that records a higher Constitution modifier than the character has
 * now. A built character's scores only rise, so a stored sheet or direct input
 * that lowers Constitution afterwards has no Level Advancement reading.
 */
export type ConstitutionModifierAtGainAboveCurrent = {
  readonly characterLevel: CharacterClassLevel;
  readonly constitutionModifierAtGain: number;
  readonly constitutionModifier: number;
};
/** The levels that record a higher Constitution modifier than the current one. */
export declare function constitutionModifiersAtGainAboveCurrent(
  progression: CharacterBuildProgression,
  constitutionModifier: number,
): readonly ConstitutionModifierAtGainAboveCurrent[];
/**
 * A level that records a lower Constitution modifier than an earlier level. A
 * built character's scores only rise, so a later level can't have gained with
 * a lower modifier.
 */
export type ConstitutionModifierAtGainBelowEarlier = {
  readonly characterLevel: CharacterClassLevel;
  readonly constitutionModifierAtGain: number;
  readonly earlierCharacterLevel: CharacterClassLevel;
  readonly earlierConstitutionModifierAtGain: number;
};
/** The levels that record a lower Constitution modifier than the level before. */
export declare function constitutionModifiersAtGainBelowEarlier(
  progression: CharacterBuildProgression,
): readonly ConstitutionModifierAtGainBelowEarlier[];
export declare function constitutionModifierAtGainBelowEarlierMessage(
  issue: ConstitutionModifierAtGainBelowEarlier,
): string;
export declare function constitutionModifierAtGainAboveCurrentMessage(
  issue: ConstitutionModifierAtGainAboveCurrent,
): string;
export declare function computeTotalLevel(
  progression: CharacterProgression,
): CharacterClassLevel;
export declare function startingClassUnitId(
  progression: CharacterProgression,
): ClassUnitId;
export declare function finalAdvancementEntry(
  progression: CharacterProgression,
): CharacterProgressionEntry | undefined;
export declare function classLevelForUnit(
  progression: CharacterProgression,
  classUnitId: UnitRecord["id"],
): number;
export declare function progressionClassPath(
  progression: CharacterProgression,
): ReadonlyNonEmptyArray<ClassUnitId>;
export declare function progressionClassUnitIds(
  progression: CharacterProgression,
): ReadonlyNonEmptyArray<ClassUnitId>;
export declare function progressionClassLevels(
  progression: CharacterProgression,
): ReadonlyNonEmptyArray<CharacterProgressionClassLevel>;
