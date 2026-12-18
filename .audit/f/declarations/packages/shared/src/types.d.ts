import { Brand, Result, Schema } from "effect";
export {
  ABILITIES,
  CONDITIONS,
  type Ability,
  type Condition,
} from "./game-facts.ts";
export * from "./check-difficulty.ts";
export type {
  NonEmptyArray,
  ReadonlyNonEmptyArray,
} from "./non-empty-array.d.ts";
export declare function isArrayOfOne<T>(
  value: readonly T[],
): value is readonly [T];
export declare const getOnlyOne: <T, E = Error>(
  value: readonly T[],
  error?: (length: number) => E,
) => Result.Result<T, E | Error>;
export declare const getOnlyOneStrict: <T>(value: readonly [T]) => T;
export declare const INCAP_SOURCES: readonly [
  "paralyzed",
  "petrified",
  "stunned",
  "unconscious",
  "direct",
];
export type IncapSource = (typeof INCAP_SOURCES)[number];
export declare const EQUIPMENT_HANDS: readonly ["left", "right"];
export type EquipmentHand = (typeof EQUIPMENT_HANDS)[number];
export declare const OwnedItemInstanceIdSchema: Schema.brand<
  Schema.Trimmed,
  "OwnedItemInstanceId"
>;
export declare const HeldOwnedItemSchema: Schema.Struct<{
  readonly instanceId: Schema.brand<Schema.Trimmed, "OwnedItemInstanceId">;
  readonly hand: Schema.Literals<readonly ["left", "right"]>;
}>;
export type HeldOwnedItem = typeof HeldOwnedItemSchema.Type;
export declare const HAND_USES: readonly [
  "free",
  "mainWeapon",
  "offWeapon",
  "shield",
  "grapple",
  "spellCreatedHeldObject",
];
export type HandUse = (typeof HAND_USES)[number];
export declare const PHYSICAL_DAMAGE_TYPES: readonly [
  "bludgeoning",
  "piercing",
  "slashing",
];
export type PhysicalDamageType = (typeof PHYSICAL_DAMAGE_TYPES)[number];
export declare const MAGICAL_DAMAGE_TYPES: readonly [
  "acid",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "poison",
  "psychic",
  "radiant",
  "thunder",
];
export type MagicalDamageType = (typeof MAGICAL_DAMAGE_TYPES)[number];
export declare const DAMAGE_TYPES: readonly [
  "bludgeoning",
  "piercing",
  "slashing",
  "acid",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "poison",
  "psychic",
  "radiant",
  "thunder",
];
export type DamageType = (typeof DAMAGE_TYPES)[number];
export declare const DAMAGE_DIE_SIZES: readonly [4, 6, 8, 10, 12];
export type DamageDieSize = (typeof DAMAGE_DIE_SIZES)[number];
export declare const DamageDieSizeSchema: Schema.Literals<
  readonly [4, 6, 8, 10, 12]
>;
export declare const DAMAGE_QUALIFIERS: readonly [
  "adamantine",
  "magical",
  "silvered",
];
export type DamageQualifier = (typeof DAMAGE_QUALIFIERS)[number];
export declare const WEAPON_PROPERTIES: readonly [
  "ammunition",
  "finesse",
  "heavy",
  "light",
  "loading",
  "reach",
  "thrown",
  "twoHanded",
  "versatile",
];
export type WeaponProperty = (typeof WEAPON_PROPERTIES)[number];
/**
 * How a creature holds its main weapon. A Two-Handed weapon needs the
 * `two_handed` grip when attacking; either grip can hold it.
 */
export declare const WEAPON_GRIPS: readonly ["one_handed", "two_handed"];
export type WeaponGrip = (typeof WEAPON_GRIPS)[number];
export declare const WeaponGripSchema: Schema.Literals<
  readonly ["one_handed", "two_handed"]
>;
export declare const ACTIVATION_TIMINGS: readonly [
  "action",
  "bonusAction",
  "reaction",
];
export type ActivationTiming = (typeof ACTIVATION_TIMINGS)[number];
export declare const COVER_TYPES: readonly [
  "none",
  "half",
  "threeQuarters",
  "total",
];
export type CoverType = (typeof COVER_TYPES)[number];
/**
 * A degree of cover the table rules on a creature target. A target the table
 * rules no cover for has none stated, so "none" isn't one of these.
 */
export declare const RULED_COVER_TYPES: readonly [
  "half",
  "threeQuarters",
  "total",
];
export type RuledCoverType = (typeof RULED_COVER_TYPES)[number];
/**
 * A degree of cover that adds a bonus to a target's AC and Dexterity saving
 * throws: Half Cover or Three-Quarters Cover.
 */
export declare const BONUS_COVER_TYPES: readonly ["half", "threeQuarters"];
export type BonusCoverType = (typeof BONUS_COVER_TYPES)[number];
export declare const ARMOR_CATEGORIES: readonly ["light", "medium", "heavy"];
export type ArmorCategory = (typeof ARMOR_CATEGORIES)[number];
export declare const ARMOR_WEIGHTS: readonly [
  "none",
  "light",
  "medium",
  "heavy",
];
export type ArmorWeight = (typeof ARMOR_WEIGHTS)[number];
export declare const SIZES: readonly [
  "tiny",
  "small",
  "medium",
  "large",
  "huge",
  "gargantuan",
];
export type Size = (typeof SIZES)[number];
export declare const SHOVE_CHOICES: readonly ["prone", "push"];
export type ShoveChoice = (typeof SHOVE_CHOICES)[number];
export declare const SPELL_SCHOOLS: readonly [
  "abjuration",
  "conjuration",
  "divination",
  "enchantment",
  "evocation",
  "illusion",
  "necromancy",
  "transmutation",
];
export type SpellSchool = (typeof SPELL_SCHOOLS)[number];
export type Integer = number & Brand.Brand<"Integer">;
export declare const Integer: Brand.Constructor<Integer>;
export type NonNegativeInteger = number & Brand.Brand<"NonNegativeInteger">;
export declare const NonNegativeInteger: Brand.Constructor<
  number & Brand.Brand<"Integer"> & Brand.Brand<"NonNegativeInteger">
>;
export type CopperPieceAmount = NonNegativeInteger &
  Brand.Brand<"CopperPieceAmount">;
export declare const isCopperPieceAmount: (
  value: unknown,
) => value is CopperPieceAmount;
export declare const CopperPieceAmount: Brand.Constructor<
  number &
    Brand.Brand<"NonNegativeInteger"> &
    Brand.Brand<"CopperPieceAmount"> &
    Brand.Brand<"Integer">
>;
export declare const copperPieceAmount: (value: number) => CopperPieceAmount;
export type PositiveInteger = number & Brand.Brand<"PositiveInteger">;
export declare const PositiveInteger: Brand.Constructor<
  number & Brand.Brand<"Integer"> & Brand.Brand<"PositiveInteger">
>;
export type DieRollResult = PositiveInteger & Brand.Brand<"DieRollResult">;
export declare const DieRollResult: Brand.Constructor<
  number &
    Brand.Brand<"PositiveInteger"> &
    Brand.Brand<"DieRollResult"> &
    Brand.Brand<"Integer">
>;
/** Decodes a die roll result: a whole number of at least 1. */
export declare const DieRollResultSchema: Schema.brand<
  Schema.brand<Schema.Number, "PositiveInteger">,
  "DieRollResult"
>;
export declare const D6_ROLL_RESULTS: readonly [1, 2, 3, 4, 5, 6];
export type D6RollResult = DieRollResult & Brand.Brand<"D6RollResult">;
export declare const D6RollResult: Brand.Constructor<
  number &
    Brand.Brand<"PositiveInteger"> &
    Brand.Brand<"DieRollResult"> &
    Brand.Brand<"D6RollResult"> &
    Brand.Brand<"Integer">
>;
export type Initiative = Integer & Brand.Brand<"Initiative">;
export declare const Initiative: Brand.Constructor<
  number & Brand.Brand<"Integer"> & Brand.Brand<"Initiative">
>;
export type Index = NonNegativeInteger & Brand.Brand<"Index">;
export declare const Index: Brand.Constructor<
  number &
    Brand.Brand<"NonNegativeInteger"> &
    Brand.Brand<"Index"> &
    Brand.Brand<"Integer">
>;
export type Hp = NonNegativeInteger & Brand.Brand<"Hp">;
export declare const Hp: Brand.Constructor<
  number &
    Brand.Brand<"NonNegativeInteger"> &
    Brand.Brand<"Hp"> &
    Brand.Brand<"Integer">
>;
export declare const CASTER_CLASSES: readonly [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
];
export type CasterClass = (typeof CASTER_CLASSES)[number];
export declare const CASTER_CLASS_TO_TYPE: {
  readonly bard: "full";
  readonly cleric: "full";
  readonly druid: "full";
  readonly paladin: "half";
  readonly ranger: "half";
  readonly sorcerer: "full";
  readonly warlock: "full";
  readonly wizard: "full";
};
export declare const CASTER_TYPES: readonly ["full", "half", "third"];
export type CasterType = (typeof CASTER_TYPES)[number];
export type SpellSlots = ReadonlyArray<number>;
export type Round = PositiveInteger & Brand.Brand<"Round">;
export declare const Round: Brand.Constructor<
  number &
    Brand.Brand<"PositiveInteger"> &
    Brand.Brand<"Round"> &
    Brand.Brand<"Integer">
>;
export declare const CreatureId: Schema.brand<Schema.Trimmed, "CreatureId">;
export type CreatureId = typeof CreatureId.Type;
export declare const BattleObjectId: Schema.brand<
  Schema.Trimmed,
  "BattleObjectId"
>;
export type BattleObjectId = typeof BattleObjectId.Type;
export declare const battleObjectId: (value: string) => BattleObjectId;
export type BattleProcedureExecutionRef = string &
  Brand.Brand<"BattleProcedureExecutionRef">;
export type BattleEffectExecutionRef = string &
  Brand.Brand<"BattleEffectExecutionRef">;
export type BattleStatBlockProcedureExecutionRef = BattleProcedureExecutionRef &
  Brand.Brand<"BattleStatBlockProcedureExecutionRef">;
export declare const HP: Schema.brand<Schema.Number, "HP">;
export type HP = typeof HP.Type;
export declare function hp(n: number): HP;
export declare const TempHP: Schema.brand<Schema.Number, "TempHP">;
export type TempHP = typeof TempHP.Type;
export declare function tempHp(n: number): TempHP;
export declare const DamageAmount: Schema.brand<Schema.Number, "DamageAmount">;
export type DamageAmount = typeof DamageAmount.Type;
export declare function damageAmount(n: number): DamageAmount;
export declare const HealAmount: Schema.brand<Schema.Number, "HealAmount">;
export type HealAmount = typeof HealAmount.Type;
export declare function healAmount(n: number): HealAmount;
export declare const DEATH_SAVE_COUNTS: readonly [0, 1, 2, 3];
export declare const DeathSaveCount: Schema.brand<
  Schema.Literals<readonly [0, 1, 2, 3]>,
  "DeathSaveCount"
>;
export type DeathSaveCount = typeof DeathSaveCount.Type;
export declare const DEATH_SAVING_THROW_COUNTS: readonly [0, 1, 2];
export declare const DeathSavingThrowCount: Schema.brand<
  Schema.Literals<readonly [0, 1, 2]>,
  "DeathSaveCount"
>;
export type DeathSavingThrowCount = typeof DeathSavingThrowCount.Type;
export declare function deathSaveCount(n: 0): DeathSaveCount & 0;
export declare function deathSaveCount(n: 1): DeathSaveCount & 1;
export declare function deathSaveCount(n: 2): DeathSaveCount & 2;
export declare function deathSaveCount(n: 3): DeathSaveCount & 3;
export declare function deathSaveCount(n: 0 | 1 | 2): DeathSavingThrowCount;
export declare function deathSaveCount(n: number): DeathSaveCount;
export declare const D20Roll: Schema.brand<
  Schema.brand<Schema.brand<Schema.Number, "PositiveInteger">, "DieRollResult">,
  "D20Roll"
>;
export type D20Roll = typeof D20Roll.Type;
export declare function d20Roll(n: number): D20Roll;
export declare const EXHAUSTION_LEVELS: readonly [0, 1, 2, 3, 4, 5, 6];
export declare const ExhaustionLevel: Schema.brand<
  Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6]>,
  "ExhaustionLevel"
>;
export type ExhaustionLevel = typeof ExhaustionLevel.Type;
export declare function exhaustionLevel(n: number): ExhaustionLevel;
/** The lowest and highest ability scores. */
export declare const ABILITY_SCORE_MIN = 1;
export declare const ABILITY_SCORE_MAX = 30;
export declare const AbilityScore: Schema.brand<Schema.Number, "AbilityScore">;
export type AbilityScore = typeof AbilityScore.Type;
export declare function abilityScore(n: number): AbilityScore;
export declare const PROFICIENCY_BONUSES: readonly [2, 3, 4, 5, 6];
export declare const ProficiencyBonus: Schema.brand<
  Schema.Literals<readonly [2, 3, 4, 5, 6]>,
  "ProficiencyBonus"
>;
export type ProficiencyBonus = typeof ProficiencyBonus.Type;
export declare function proficiencyBonus(n: number): ProficiencyBonus;
export declare const DistanceFeet: Schema.brand<Schema.Number, "DistanceFeet">;
export type DistanceFeet = typeof DistanceFeet.Type;
export declare const MovementFeet: Schema.brand<Schema.Number, "MovementFeet">;
export type MovementFeet = typeof MovementFeet.Type;
export declare function movementFeet(n: number): MovementFeet;
export declare const MovementDeltaFeet: Schema.brand<
  Schema.Number,
  "MovementDeltaFeet"
>;
export type MovementDeltaFeet = typeof MovementDeltaFeet.Type;
export declare function movementDeltaFeet(n: number): MovementDeltaFeet;
export declare const ClassLevel: Schema.brand<Schema.Number, "ClassLevel">;
export type ClassLevel = typeof ClassLevel.Type;
export declare function classLevel(n: number): ClassLevel;
export declare const CharacterLevel: Schema.brand<
  Schema.Number,
  "CharacterLevel"
>;
export type CharacterLevel = typeof CharacterLevel.Type;
export declare function characterLevel(n: number): CharacterLevel;
export declare function proficiencyBonusForCharacterLevel(
  totalLevel: CharacterLevel,
): ProficiencyBonus;
export declare const ArmorClass: Schema.brand<Schema.Number, "ArmorClass">;
export type ArmorClass = typeof ArmorClass.Type;
export declare function armorClass(n: number): ArmorClass;
export declare const AttackBonus: Schema.brand<Schema.Number, "AttackBonus">;
export type AttackBonus = typeof AttackBonus.Type;
export declare function attackBonus(n: number): AttackBonus;
/** SRD ability score to modifier: floor((score - 10) / 2). */
export declare function abilityScoreToMod(score: number): number;
export declare const SPELL_SLOT_LEVELS: readonly [1, 2, 3, 4, 5, 6, 7, 8, 9];
export declare const SpellSlotLevel: Schema.brand<
  Schema.Number,
  "SpellSlotLevel"
>;
export type SpellSlotLevel = typeof SpellSlotLevel.Type;
export declare function spellSlotLevel(n: number): SpellSlotLevel;
export declare const ResourceCount: Schema.brand<
  Schema.Number,
  "ResourceCount"
>;
export type ResourceCount = typeof ResourceCount.Type;
export declare function resourceCount(n: number): ResourceCount;
