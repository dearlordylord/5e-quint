import { Brand, Schema } from "effect";
import {
  type AbilityModifier,
  type DifficultyClass,
} from "./check-difficulty.ts";
import type { ReadonlyNonEmptyArray } from "./non-empty-array.d.ts";
export declare const ATTACK_ROLL_DEFENSE_SELECTIONS: readonly [
  "opportunityAttackDisadvantage",
  "repeatAttackerAfterHitDisadvantage",
];
export type AttackRollDefenseSelection =
  (typeof ATTACK_ROLL_DEFENSE_SELECTIONS)[number];
export declare const AttackRollDefenseSelectionSchema: Schema.Literals<
  readonly [
    "opportunityAttackDisadvantage",
    "repeatAttackerAfterHitDisadvantage",
  ]
>;
export declare function isAttackRollDefenseSelection(
  value: unknown,
): value is AttackRollDefenseSelection;
export declare const AMMUNITION_KINDS: readonly [
  "arrow",
  "bolt",
  "bullet",
  "needle",
  "sling_bullet",
];
export type AmmunitionKind = (typeof AMMUNITION_KINDS)[number];
export declare const AmmunitionKindSchema: Schema.Literals<
  readonly ["arrow", "bolt", "bullet", "needle", "sling_bullet"]
>;
/** Dependency-safe authored identity vocabulary for execution projections. */
export declare const UnitId: Schema.brand<Schema.Trimmed, "UnitId">;
export type UnitId = typeof UnitId.Type;
export declare const unitId: (value: string) => UnitId;
/** Weapon records are authored units, so their identity uses the UnitId domain. */
export type WeaponId = UnitId;
export declare const StatBlockId: Schema.brand<Schema.Trimmed, "StatBlockId">;
export type StatBlockId = typeof StatBlockId.Type;
export declare const statBlockId: (value: string) => StatBlockId;
export declare const STANDARD_LANGUAGES: readonly [
  "Common",
  "Common Sign Language",
  "Draconic",
  "Dwarvish",
  "Elvish",
  "Giant",
  "Gnomish",
  "Goblin",
  "Halfling",
  "Orc",
];
export type StandardLanguage = (typeof STANDARD_LANGUAGES)[number];
export type SelectableStandardLanguage = Exclude<StandardLanguage, "Common">;
export type CharacterStartingLanguages = {
  readonly [First in SelectableStandardLanguage]: readonly [
    "Common",
    First,
    Exclude<SelectableStandardLanguage, First>,
  ];
}[SelectableStandardLanguage];
export declare const RARE_LANGUAGES: readonly [
  "Abyssal",
  "Celestial",
  "Deep Speech",
  "Druidic",
  "Infernal",
  "Primordial",
  "Sylvan",
  "Thieves' Cant",
  "Undercommon",
];
export type RareLanguage = (typeof RARE_LANGUAGES)[number];
export declare const LANGUAGES: readonly [
  "Common",
  "Common Sign Language",
  "Draconic",
  "Dwarvish",
  "Elvish",
  "Giant",
  "Gnomish",
  "Goblin",
  "Halfling",
  "Orc",
  "Abyssal",
  "Celestial",
  "Deep Speech",
  "Druidic",
  "Infernal",
  "Primordial",
  "Sylvan",
  "Thieves' Cant",
  "Undercommon",
];
export type Language = (typeof LANGUAGES)[number];
export declare const ABILITIES: readonly [
  "str",
  "dex",
  "con",
  "int",
  "wis",
  "cha",
];
export type Ability = (typeof ABILITIES)[number];
export declare const CLASS_NAMES: readonly [
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
];
export type ClassName = (typeof CLASS_NAMES)[number];
export declare const CONDITIONS: readonly [
  "blinded",
  "charmed",
  "deafened",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
];
export type Condition = (typeof CONDITIONS)[number];
export declare const SELF_RESTORATION_CONDITIONS: readonly [
  "charmed",
  "frightened",
  "poisoned",
];
export declare const SURFACE_CONDITIONS: readonly [
  "blinded",
  "charmed",
  "deafened",
  "exhaustion",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
];
export type SurfaceCondition = (typeof SURFACE_CONDITIONS)[number];
export declare const SKILLS: readonly [
  "acrobatics",
  "animalHandling",
  "arcana",
  "athletics",
  "deception",
  "history",
  "insight",
  "intimidation",
  "investigation",
  "medicine",
  "nature",
  "perception",
  "performance",
  "persuasion",
  "religion",
  "sleightOfHand",
  "stealth",
  "survival",
];
export type Skill = (typeof SKILLS)[number];
export declare function surfaceSkillId(skill: Skill): SurfaceSkill;
export declare const SURFACE_SKILLS: ReadonlyNonEmptyArray<SurfaceSkill>;
export type SurfaceSkill =
  | Exclude<Skill, "animalHandling" | "sleightOfHand">
  | "animal_handling"
  | "sleight_of_hand";
export declare const CREATURE_TYPES: readonly [
  "aberration",
  "beast",
  "celestial",
  "construct",
  "dragon",
  "elemental",
  "fey",
  "fiend",
  "giant",
  "humanoid",
  "monstrosity",
  "ooze",
  "plant",
  "undead",
];
export type CreatureType = (typeof CREATURE_TYPES)[number];
export declare const SPEED_TYPES: readonly [
  "walk",
  "fly",
  "swim",
  "climb",
  "burrow",
];
export type SpeedType = (typeof SPEED_TYPES)[number];
export declare const SURFACE_ABILITIES: readonly [
  "str",
  "dex",
  "con",
  "int",
  "wis",
  "cha",
];
export type SurfaceAbility = Ability;
export declare const CHARACTER_CLASS_LEVELS: readonly [
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9,
  10,
  11,
  12,
  13,
  14,
  15,
  16,
  17,
  18,
  19,
  20,
];
export type CharacterClassLevel = number & Brand.Brand<"CharacterClassLevel">;
export declare const CharacterClassLevelSchema: Schema.brand<
  Schema.Finite,
  "CharacterClassLevel"
>;
export declare const CharacterClassLevel: Brand.Constructor<
  number & Brand.Brand<"CharacterClassLevel">
>;
export declare const characterClassLevel: (
  value: number,
) => CharacterClassLevel;
export declare const ALIGNMENT_MORALITIES: readonly ["good", "neutral", "evil"];
export type AlignmentMorality = (typeof ALIGNMENT_MORALITIES)[number];
export declare const ALIGNMENT_ORDERS: readonly [
  "lawful",
  "neutral",
  "chaotic",
];
export type AlignmentOrder = (typeof ALIGNMENT_ORDERS)[number];
export type Alignment = {
  readonly order: AlignmentOrder;
  readonly morality: AlignmentMorality;
};
export declare const STANDARD_ACTION_KINDS: readonly [
  "attack",
  "dash",
  "disengage",
  "dodge",
  "help",
  "hide",
  "influence",
  "magic",
  "ready",
  "search",
  "study",
  "utilize",
];
export type StandardActionKind = (typeof STANDARD_ACTION_KINDS)[number];
export declare const StandardActionKindSchema: Schema.Literals<
  readonly [
    "attack",
    "dash",
    "disengage",
    "dodge",
    "help",
    "hide",
    "influence",
    "magic",
    "ready",
    "search",
    "study",
    "utilize",
  ]
>;
export declare const ActionRestrictionAllowedActionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly action: Schema.Literal<"attack">;
      readonly attackLimit: Schema.Struct<{
        readonly kind: Schema.Literal<"attack_count">;
        readonly count: Schema.Literal<1>;
      }>;
    }>,
    Schema.Struct<{
      readonly action: Schema.Literals<
        readonly ["dash", "disengage", "hide", "utilize"]
      >;
    }>,
  ]
>;
export type ActionRestrictionAllowedAction =
  typeof ActionRestrictionAllowedActionSchema.Type;
export declare const ActionRestrictionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"none">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"exclude">;
      readonly actions: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "attack",
            "dash",
            "disengage",
            "dodge",
            "help",
            "hide",
            "influence",
            "magic",
            "ready",
            "search",
            "study",
            "utilize",
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"allow_only">;
      readonly actions: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly action: Schema.Literal<"attack">;
              readonly attackLimit: Schema.Struct<{
                readonly kind: Schema.Literal<"attack_count">;
                readonly count: Schema.Literal<1>;
              }>;
            }>,
            Schema.Struct<{
              readonly action: Schema.Literals<
                readonly ["dash", "disengage", "hide", "utilize"]
              >;
            }>,
          ]
        >
      >;
    }>,
  ]
>;
export type ActionRestriction = typeof ActionRestrictionSchema.Type;
export type SrdActionKind = StandardActionKind;
export type AlignmentOptionId = `${AlignmentOrder}_${AlignmentMorality}`;
type OrderInitial = {
  readonly lawful: "L";
  readonly neutral: "N";
  readonly chaotic: "C";
};
type MoralityInitial = {
  readonly good: "G";
  readonly neutral: "N";
  readonly evil: "E";
};
export type AlignmentAbbreviationFor<
  O extends AlignmentOrder,
  M extends AlignmentMorality,
> = O extends "neutral"
  ? M extends "neutral"
    ? "N"
    : `${OrderInitial[O]}${MoralityInitial[M]}`
  : `${OrderInitial[O]}${MoralityInitial[M]}`;
export type AlignmentAbbreviation = {
  readonly [O in AlignmentOrder]: {
    readonly [M in AlignmentMorality]: AlignmentAbbreviationFor<O, M>;
  }[AlignmentMorality];
}[AlignmentOrder];
export declare function alignmentAbbreviation(
  alignment: Alignment,
): AlignmentAbbreviation;
export declare function alignmentLabel(alignment: Alignment): string;
export declare function alignmentOptionId(
  alignment: Alignment,
): AlignmentOptionId;
export declare const ALIGNMENTS: ReadonlyNonEmptyArray<AlignmentAbbreviation>;
export declare const ALIGNMENT_CHOICES: ReadonlyNonEmptyArray<Alignment>;
export declare function alignmentFromAbbreviation(
  abbreviation: AlignmentAbbreviation,
): Alignment | undefined;
export declare function alignmentFromOptionId(
  optionId: AlignmentOptionId,
): Alignment | undefined;
export declare function parseAlignmentOptionId(
  value: string,
): AlignmentOptionId | undefined;
/** Base value for recurring game save DC formulas: 8 + modifier + proficiency bonus. */
export declare const SAVE_DC_BASE = 8;
export declare const SPAWNED_COMPANION_CREATURE_TYPE_OVERRIDE_TYPES: readonly [
  "celestial",
  "fey",
  "fiend",
];
export type SpawnedCompanionCreatureTypeOverride =
  (typeof SPAWNED_COMPANION_CREATURE_TYPE_OVERRIDE_TYPES)[number];
export declare function featureSaveDC(
  abilityMod: AbilityModifier,
  profBonus: number,
): DifficultyClass;
/**
 * Whether a player character has Heroic Inspiration (Rules Glossary, "Heroic
 * Inspiration"). A character never has more than one instance, so the state is
 * binary.
 */
export type HeroicInspiration =
  | {
      readonly tag: "none";
    }
  | {
      readonly tag: "available";
    };
export declare const NO_HEROIC_INSPIRATION: {
  readonly tag: "none";
};
export declare const HEROIC_INSPIRATION_AVAILABLE: {
  readonly tag: "available";
};
export {};
