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

export function isArrayOfOne<T>(value: readonly T[]): value is readonly [T] {
  return value.length === 1;
}

const defaultGetOnlyOneError = (length: number): Error =>
  new Error(`Expected exactly one value, got ${length}`);

export const getOnlyOne = <T, E = Error>(
  value: readonly T[],
  error?: (length: number) => E,
): Result.Result<T, E | Error> =>
  isArrayOfOne(value)
    ? Result.succeed(value[0])
    : Result.fail((error ?? defaultGetOnlyOneError)(value.length));

export const getOnlyOneStrict = <T>(value: readonly [T]): T => {
  return value[0];
};

export const INCAP_SOURCES = [
  "paralyzed",
  "petrified",
  "stunned",
  "unconscious",
  "direct",
] as const;
export type IncapSource = (typeof INCAP_SOURCES)[number];

export const EQUIPMENT_HANDS = ["left", "right"] as const;
export type EquipmentHand = (typeof EQUIPMENT_HANDS)[number];
export const OwnedItemInstanceIdSchema = Schema.Trimmed.pipe(
  Schema.check(Schema.isNonEmpty()),
  Schema.brand("OwnedItemInstanceId"),
);
export type OwnedItemInstanceId = typeof OwnedItemInstanceIdSchema.Type;
export const HeldOwnedItemSchema = Schema.Struct({
  instanceId: OwnedItemInstanceIdSchema,
  hand: Schema.Literals(EQUIPMENT_HANDS),
});
export type HeldOwnedItem = typeof HeldOwnedItemSchema.Type;

export const HAND_USES = [
  "free",
  "mainWeapon",
  "offWeapon",
  "shield",
  "grapple",
  "spellCreatedHeldObject",
] as const;
export type HandUse = (typeof HAND_USES)[number];

export const PHYSICAL_DAMAGE_TYPES = [
  "bludgeoning",
  "piercing",
  "slashing",
] as const;
export type PhysicalDamageType = (typeof PHYSICAL_DAMAGE_TYPES)[number];

export const MAGICAL_DAMAGE_TYPES = [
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
] as const;
export type MagicalDamageType = (typeof MAGICAL_DAMAGE_TYPES)[number];

export const DAMAGE_TYPES = [
  ...PHYSICAL_DAMAGE_TYPES,
  ...MAGICAL_DAMAGE_TYPES,
] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

export const DAMAGE_DIE_SIZES = [
  4, 6, 8, 10, 12,
] as const satisfies ReadonlyArray<number>;
export type DamageDieSize = (typeof DAMAGE_DIE_SIZES)[number];
export const DamageDieSizeSchema = Schema.Literals(DAMAGE_DIE_SIZES);

export const DAMAGE_QUALIFIERS = ["adamantine", "magical", "silvered"] as const;
export type DamageQualifier = (typeof DAMAGE_QUALIFIERS)[number];

export const WEAPON_PROPERTIES = [
  "ammunition",
  "finesse",
  "heavy",
  "light",
  "loading",
  "reach",
  "thrown",
  "twoHanded",
  "versatile",
] as const;
export type WeaponProperty = (typeof WEAPON_PROPERTIES)[number];

/**
 * How a creature holds its main weapon. A Two-Handed weapon needs the
 * `two_handed` grip when attacking; either grip can hold it.
 */
export const WEAPON_GRIPS = ["one_handed", "two_handed"] as const;
export type WeaponGrip = (typeof WEAPON_GRIPS)[number];
export const WeaponGripSchema = Schema.Literals(WEAPON_GRIPS);

export const ACTIVATION_TIMINGS = [
  "action",
  "bonusAction",
  "reaction",
] as const;
export type ActivationTiming = (typeof ACTIVATION_TIMINGS)[number];

export const COVER_TYPES = ["none", "half", "threeQuarters", "total"] as const;
export type CoverType = (typeof COVER_TYPES)[number];
/**
 * A degree of cover the table rules on a creature target. A target the table
 * rules no cover for has none stated, so "none" isn't one of these.
 */
export const RULED_COVER_TYPES = [
  "half",
  "threeQuarters",
  "total",
] as const satisfies readonly CoverType[];
export type RuledCoverType = (typeof RULED_COVER_TYPES)[number];
/**
 * A degree of cover that adds a bonus to a target's AC and Dexterity saving
 * throws: Half Cover or Three-Quarters Cover.
 */
export const BONUS_COVER_TYPES = [
  "half",
  "threeQuarters",
] as const satisfies readonly RuledCoverType[];
export type BonusCoverType = (typeof BONUS_COVER_TYPES)[number];

export const ARMOR_CATEGORIES = ["light", "medium", "heavy"] as const;
export type ArmorCategory = (typeof ARMOR_CATEGORIES)[number];

export const ARMOR_WEIGHTS = ["none", ...ARMOR_CATEGORIES] as const;
export type ArmorWeight = (typeof ARMOR_WEIGHTS)[number];

export const SIZES = [
  "tiny",
  "small",
  "medium",
  "large",
  "huge",
  "gargantuan",
] as const;
export type Size = (typeof SIZES)[number];

export const SHOVE_CHOICES = ["prone", "push"] as const;
export type ShoveChoice = (typeof SHOVE_CHOICES)[number];

export const SPELL_SCHOOLS = [
  "abjuration",
  "conjuration",
  "divination",
  "enchantment",
  "evocation",
  "illusion",
  "necromancy",
  "transmutation",
] as const;
export type SpellSchool = (typeof SPELL_SCHOOLS)[number];

export type Integer = number & Brand.Brand<"Integer">;
export const Integer = Brand.make<Integer>((n: number) => Number.isInteger(n));

export type NonNegativeInteger = number & Brand.Brand<"NonNegativeInteger">;
export const NonNegativeInteger = Brand.all(
  Integer,
  Brand.make<NonNegativeInteger>((n: number) => n >= 0),
);

export type CopperPieceAmount = NonNegativeInteger &
  Brand.Brand<"CopperPieceAmount">;
export const isCopperPieceAmount = (
  value: unknown,
): value is CopperPieceAmount =>
  typeof value === "number" && value >= 0 && Number.isSafeInteger(value);
export const CopperPieceAmount = Brand.all(
  NonNegativeInteger,
  Brand.make<CopperPieceAmount>(isCopperPieceAmount),
);
export const copperPieceAmount: (value: number) => CopperPieceAmount =
  CopperPieceAmount;

export type PositiveInteger = number & Brand.Brand<"PositiveInteger">;
export const PositiveInteger = Brand.all(
  Integer,
  Brand.make<PositiveInteger>((n: number) => n > 0),
);

export type DieRollResult = PositiveInteger & Brand.Brand<"DieRollResult">;
export const DieRollResult = Brand.all(
  PositiveInteger,
  Brand.nominal<DieRollResult>(),
);

/** Decodes a die roll result: a whole number of at least 1. */
export const DieRollResultSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("PositiveInteger"),
  Schema.brand("DieRollResult"),
);

export const D6_ROLL_RESULTS = [1, 2, 3, 4, 5, 6] as const;
export type D6RollResult = DieRollResult & Brand.Brand<"D6RollResult">;
export const D6RollResult = Brand.all(
  DieRollResult,
  Brand.check<D6RollResult>(
    Schema.makeFilter((value: number) =>
      D6_ROLL_RESULTS.some((rollResult) => rollResult === value)
        ? undefined
        : `Expected ${value} to be a d6 roll result`,
    ),
  ),
);

export type Initiative = Integer & Brand.Brand<"Initiative">;
export const Initiative = Brand.all(Integer, Brand.nominal<Initiative>());

export type Index = NonNegativeInteger & Brand.Brand<"Index">;
export const Index = Brand.all(NonNegativeInteger, Brand.nominal<Index>());

export type Hp = NonNegativeInteger & Brand.Brand<"Hp">;
export const Hp = Brand.all(NonNegativeInteger, Brand.nominal<Hp>());

export const CASTER_CLASSES = [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
] as const;
export type CasterClass = (typeof CASTER_CLASSES)[number];

export const CASTER_CLASS_TO_TYPE = {
  bard: "full",
  cleric: "full",
  druid: "full",
  paladin: "half",
  ranger: "half",
  sorcerer: "full",
  warlock: "full",
  wizard: "full",
} as const satisfies Readonly<Record<CasterClass, "full" | "half" | "third">>;
export const CASTER_TYPES = ["full", "half", "third"] as const;
export type CasterType = (typeof CASTER_TYPES)[number];

export type SpellSlots = ReadonlyArray<number>;

export type Round = PositiveInteger & Brand.Brand<"Round">;
export const Round = Brand.all(PositiveInteger, Brand.nominal<Round>());

export const CreatureId = Schema.Trimmed.pipe(
  Schema.check(Schema.isNonEmpty()),
  Schema.brand("CreatureId"),
);
export type CreatureId = typeof CreatureId.Type;

export const BattleObjectId = Schema.Trimmed.pipe(
  Schema.check(Schema.isNonEmpty()),
  Schema.brand("BattleObjectId"),
);
export type BattleObjectId = typeof BattleObjectId.Type;
export const battleObjectId: (value: string) => BattleObjectId =
  BattleObjectId.make;

export type BattleProcedureExecutionRef = string &
  Brand.Brand<"BattleProcedureExecutionRef">;
export type BattleEffectExecutionRef = string &
  Brand.Brand<"BattleEffectExecutionRef">;
export type BattleStatBlockProcedureExecutionRef = BattleProcedureExecutionRef &
  Brand.Brand<"BattleStatBlockProcedureExecutionRef">;

export const HP = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("HP"),
);
export type HP = typeof HP.Type;
export function hp(n: number): HP {
  return HP.make(Math.max(0, Math.floor(n)));
}

export const TempHP = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("TempHP"),
);
export type TempHP = typeof TempHP.Type;
export function tempHp(n: number): TempHP {
  return TempHP.make(Math.max(0, Math.floor(n)));
}

export const DamageAmount = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("DamageAmount"),
);
export type DamageAmount = typeof DamageAmount.Type;
export function damageAmount(n: number): DamageAmount {
  return DamageAmount.make(Math.max(0, Math.floor(n)));
}

export const HealAmount = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("HealAmount"),
);
export type HealAmount = typeof HealAmount.Type;
export function healAmount(n: number): HealAmount {
  return HealAmount.make(Math.max(1, Math.floor(n)));
}

export const DEATH_SAVE_COUNTS = [0, 1, 2, 3] as const;
export const DeathSaveCount = Schema.Literals(DEATH_SAVE_COUNTS).pipe(
  Schema.brand("DeathSaveCount"),
);
export type DeathSaveCount = typeof DeathSaveCount.Type;
export const DEATH_SAVING_THROW_COUNTS = [0, 1, 2] as const;
export const DeathSavingThrowCount = Schema.Literals(
  DEATH_SAVING_THROW_COUNTS,
).pipe(Schema.brand("DeathSaveCount"));
export type DeathSavingThrowCount = typeof DeathSavingThrowCount.Type;
export function deathSaveCount(n: 0): DeathSaveCount & 0;
export function deathSaveCount(n: 1): DeathSaveCount & 1;
export function deathSaveCount(n: 2): DeathSaveCount & 2;
export function deathSaveCount(n: 3): DeathSaveCount & 3;
export function deathSaveCount(n: 0 | 1 | 2): DeathSavingThrowCount;
export function deathSaveCount(n: number): DeathSaveCount;
export function deathSaveCount(n: number): DeathSaveCount {
  const normalized = Number.isNaN(n) ? 0 : n;
  const index = Math.max(0, Math.min(3, Math.floor(normalized)));
  return DeathSaveCount.make(DEATH_SAVE_COUNTS[index]!);
}

export const D20Roll = Schema.Number.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(1),
    Schema.isLessThanOrEqualTo(20),
  ),
  Schema.brand("PositiveInteger"),
  Schema.brand("DieRollResult"),
  Schema.brand("D20Roll"),
);
export type D20Roll = typeof D20Roll.Type;
export function d20Roll(n: number): D20Roll {
  const MIN = 1;
  const MAX = 20;
  const normalized = Number.isNaN(n) ? MIN : n;
  return D20Roll.make(Math.max(MIN, Math.min(MAX, Math.floor(normalized))));
}

export const EXHAUSTION_LEVELS = [0, 1, 2, 3, 4, 5, 6] as const;
export const ExhaustionLevel = Schema.Literals(EXHAUSTION_LEVELS).pipe(
  Schema.brand("ExhaustionLevel"),
);
export type ExhaustionLevel = typeof ExhaustionLevel.Type;
export function exhaustionLevel(n: number): ExhaustionLevel {
  const MAX = 6;
  const index = Math.max(0, Math.min(MAX, Math.floor(n)));
  return ExhaustionLevel.make(EXHAUSTION_LEVELS[index]!);
}

/** The lowest and highest ability scores. */
export const ABILITY_SCORE_MIN = 1;
export const ABILITY_SCORE_MAX = 30;

export const AbilityScore = Schema.Number.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(ABILITY_SCORE_MIN),
    Schema.isLessThanOrEqualTo(ABILITY_SCORE_MAX),
  ),
  Schema.brand("AbilityScore"),
);
export type AbilityScore = typeof AbilityScore.Type;
export function abilityScore(n: number): AbilityScore {
  return AbilityScore.make(
    Math.max(ABILITY_SCORE_MIN, Math.min(ABILITY_SCORE_MAX, Math.floor(n))),
  );
}

export const PROFICIENCY_BONUSES = [2, 3, 4, 5, 6] as const;
export const ProficiencyBonus = Schema.Literals(PROFICIENCY_BONUSES).pipe(
  Schema.brand("ProficiencyBonus"),
);
export type ProficiencyBonus = typeof ProficiencyBonus.Type;
export function proficiencyBonus(n: number): ProficiencyBonus {
  const MIN = 2;
  const MAX = 6;
  const value = Math.max(MIN, Math.min(MAX, Math.floor(n)));
  return ProficiencyBonus.make(PROFICIENCY_BONUSES[value - MIN]!);
}

export const DistanceFeet = Schema.Number.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(0),
    Schema.isLessThanOrEqualTo(Number.MAX_SAFE_INTEGER),
  ),
  Schema.brand("DistanceFeet"),
);
export type DistanceFeet = typeof DistanceFeet.Type;

export const MovementFeet = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("MovementFeet"),
);
export type MovementFeet = typeof MovementFeet.Type;
export function movementFeet(n: number): MovementFeet {
  return MovementFeet.make(Math.max(0, Math.floor(n)));
}

export const MovementDeltaFeet = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.brand("MovementDeltaFeet"),
);
export type MovementDeltaFeet = typeof MovementDeltaFeet.Type;
export function movementDeltaFeet(n: number): MovementDeltaFeet {
  return MovementDeltaFeet.make(Math.floor(n));
}

export const ClassLevel = Schema.Number.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(1),
    Schema.isLessThanOrEqualTo(20),
  ),
  Schema.brand("ClassLevel"),
);
export type ClassLevel = typeof ClassLevel.Type;
export function classLevel(n: number): ClassLevel {
  const MAX = 20;
  return ClassLevel.make(Math.max(1, Math.min(MAX, Math.floor(n))));
}

export const CharacterLevel = Schema.Number.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(1),
    Schema.isLessThanOrEqualTo(20),
  ),
  Schema.brand("CharacterLevel"),
);
export type CharacterLevel = typeof CharacterLevel.Type;
export function characterLevel(n: number): CharacterLevel {
  const MAX = 20;
  return CharacterLevel.make(Math.max(1, Math.min(MAX, Math.floor(n))));
}

export function proficiencyBonusForCharacterLevel(
  totalLevel: CharacterLevel,
): ProficiencyBonus {
  return proficiencyBonus(2 + Math.floor((totalLevel - 1) / 4));
}

export const ArmorClass = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("ArmorClass"),
);
export type ArmorClass = typeof ArmorClass.Type;
export function armorClass(n: number): ArmorClass {
  return ArmorClass.make(Math.max(1, Math.floor(n)));
}

export const AttackBonus = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.brand("AttackBonus"),
);
export type AttackBonus = typeof AttackBonus.Type;
export function attackBonus(n: number): AttackBonus {
  return AttackBonus.make(Math.floor(n));
}

/**
 * RAW: .references/srd-5.2.1/rules-glossary.md, "Round Down": "Whenever you
 * divide or multiply a number in the game, round down if you end up with a
 * fraction, even if the fraction is one-half or greater."
 */
export function roundDown(n: number): number {
  return Math.floor(n);
}

/** SRD ability score to modifier: floor((score - 10) / 2). */
export function abilityScoreToMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

export const SPELL_SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const MIN_SPELL_SLOT_LEVEL = Math.min(...SPELL_SLOT_LEVELS);
const MAX_SPELL_SLOT_LEVEL = Math.max(...SPELL_SLOT_LEVELS);

export const SpellSlotLevel = Schema.Number.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isGreaterThanOrEqualTo(MIN_SPELL_SLOT_LEVEL),
    Schema.isLessThanOrEqualTo(MAX_SPELL_SLOT_LEVEL),
  ),
  Schema.brand("SpellSlotLevel"),
);
export type SpellSlotLevel = typeof SpellSlotLevel.Type;
export function spellSlotLevel(n: number): SpellSlotLevel {
  return SpellSlotLevel.make(
    Math.max(
      MIN_SPELL_SLOT_LEVEL,
      Math.min(MAX_SPELL_SLOT_LEVEL, Math.floor(n)),
    ),
  );
}

/**
 * What gives a Spell Slot: the Spellcasting feature, whose slots all of a
 * character's Spellcasting classes share, or the Warlock's Pact Magic. Slots of
 * the same level from the two are spent and recovered apart.
 */
export const SpellSlotPool = Schema.Literals(["spellcasting", "pactMagic"]);
export type SpellSlotPool = typeof SpellSlotPool.Type;

export const ResourceCount = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("ResourceCount"),
);
export type ResourceCount = typeof ResourceCount.Type;
export function resourceCount(n: number): ResourceCount {
  return ResourceCount.make(Math.max(0, Math.floor(n)));
}
