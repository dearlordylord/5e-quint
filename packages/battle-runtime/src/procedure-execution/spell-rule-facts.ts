import {
  ClassNameSchema,
  CastingTimeSchema,
  DurationSchema,
  RangeSchema,
  SpellLevelSchema,
  SpellSchoolSchema,
} from "@dnd/surface/surface/schema";
import {
  AbilityModifier,
  AttackBonus,
  DifficultyClass,
  MovementFeet,
  difficultyClass,
  type ReadonlyNonEmptyArray,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import type {
  CastingTime,
  DcSource,
  Duration,
  Range,
  SpellLevel,
  SpellSchool,
} from "@dnd/surface/surface/types";
import type { ClassName } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import type { BattleCompelledBehaviorOption } from "../active-effect/execution-vocabulary.ts";
import { COMPELLED_BEHAVIOR_OPTIONS } from "../battle-reducer/domain-constants.ts";
import {
  BattleSpellAccessExecutionRef,
  StatBlockSpellInvocationRefSchema,
} from "../identity.ts";

/** The dynamic caster/access fact joined to a static Spell Definition. */
export type CharacterSpellCastingSource =
  | {
      readonly tag: "classSpellcasting";
      readonly className: ClassName;
      readonly abilityModifier: AbilityModifier;
    }
  | {
      readonly tag: "spellAccess";
      readonly spellAccessRef: BattleSpellAccessExecutionRef;
      readonly abilityModifier: AbilityModifier;
      /** The save DC a magic item prints for a spell cast from it. */
      readonly printedSaveDc?: DifficultyClass;
      /** The length of the Cone an item gives its spell. */
      readonly printedConeLengthFeet?: MovementFeet;
      /** The options an item limits its spell to. */
      readonly printedOptions?: ReadonlyNonEmptyArray<BattleCompelledBehaviorOption>;
    };

export type StatBlockSpellCastingSource =
  typeof StatBlockSpellCastingSourceSchema.Type;

export type SpellCastingSource =
  | CharacterSpellCastingSource
  | StatBlockSpellCastingSource;

/** The save DC that a magic item prints for its spell, or else the spell's. */
export function castingSaveDc(
  castingSource: SpellCastingSource,
  spellDc: DcSource,
): DcSource {
  return castingSource.tag === "spellAccess" &&
    castingSource.printedSaveDc !== undefined
    ? { kind: "fixed", dc: castingSource.printedSaveDc }
    : spellDc;
}

/**
 * What a character's casting source makes its spell save DC, before a feature
 * raises it for a while in battle: the DC that a magic item prints, or else the
 * one of the character's own spellcasting, if it has any.
 */
export function characterCastingSaveDc(
  castingSource: CharacterSpellCastingSource,
  proficiencyBonus: number | undefined,
): DifficultyClass | null {
  if (
    castingSource.tag === "spellAccess" &&
    castingSource.printedSaveDc !== undefined
  )
    return castingSource.printedSaveDc;
  return proficiencyBonus === undefined
    ? null
    : difficultyClass(
        8 + Number(castingSource.abilityModifier) + proficiencyBonus,
      );
}

/** Spell Definition facts carried across the admission/execution boundary. */
export type SpellDefinitionRuleFacts = {
  readonly level: SpellLevel;
  readonly school: SpellSchool;
  readonly range: Range;
  readonly duration: Duration;
  /** The casting time of a spell that takes a minute or more to cast. */
  readonly longCastingTime?: LongCastingTime;
  readonly components: {
    readonly verbal: boolean;
    readonly somatic: boolean;
    readonly hasMaterial: boolean;
    readonly hasPricedOrConsumedMaterial: boolean;
  };
  readonly twinnedTargetCount: {
    readonly base: number;
    readonly baseLevel: number;
  } | null;
};

/** The duration of the highest tier the slot reaches, or the base below all. */
function slotTieredDurationAt(
  tiered: Extract<Duration, { readonly kind: "slot_tiered" }>,
  slotLevel: SpellSlotLevel,
): Duration {
  return tiered.tiers.reduce<{
    readonly atSlot: number;
    readonly duration: Duration;
  }>(
    (reached, tier) =>
      tier.atSlot <= slotLevel && tier.atSlot > reached.atSlot ? tier : reached,
    { atSlot: 0, duration: tiered.base },
  ).duration;
}

type TimeSpan = Extract<Duration, { readonly kind: "timed" }>["value"];

/** The time span of the highest upcast tier the slot reaches, or its base. */
export function timeSpanAtSlotLevel(
  { unit, amount, upcastTiers }: TimeSpan,
  slotLevel: SpellSlotLevel,
): TimeSpan {
  return {
    unit,
    amount: (upcastTiers ?? []).reduce(
      (reached, tier) => (tier.atSlot <= slotLevel ? tier.amount : reached),
      amount,
    ),
  };
}

/** The rule facts of a casting at this level, whose duration it settles. */
export function spellDefinitionRuleFactsAtSlotLevel(
  facts: SpellDefinitionRuleFacts,
  slotLevel: SpellSlotLevel,
): SpellDefinitionRuleFacts {
  if (facts.duration.kind === "slot_tiered") {
    return spellDefinitionRuleFactsAtSlotLevel(
      { ...facts, duration: slotTieredDurationAt(facts.duration, slotLevel) },
      slotLevel,
    );
  }
  const { duration } = facts;
  if (duration.kind === "concentration") {
    const upTo = timeSpanAtSlotLevel(duration.upTo, slotLevel);
    return { ...facts, duration: { ...duration, upTo } };
  }
  if (duration.kind === "timed") {
    const value = timeSpanAtSlotLevel(duration.value, slotLevel);
    return { ...facts, duration: { ...duration, value } };
  }
  return facts;
}

/** Static Definition facts plus the cast's dynamic caster/access source. */
export type SpellRuleExecutionFacts = SpellDefinitionRuleFacts & {
  readonly castingSource: SpellCastingSource;
};

/** Join dynamic caster/access state after static Definition projection. */
export function spellRuleExecutionFactsWithCastingSource(
  definition: SpellDefinitionRuleFacts,
  castingSource: SpellCastingSource,
): SpellRuleExecutionFacts {
  return { ...definition, castingSource };
}

export type LongCastingTime = Extract<
  CastingTime,
  { readonly kind: "minutes" | "hours" }
>;
export function isLongCastingTime(
  value: CastingTime,
): value is LongCastingTime {
  return value.kind === "minutes" || value.kind === "hours";
}
const LongCastingTimeSchema = Schema.refine<
  typeof CastingTimeSchema,
  LongCastingTime
>(isLongCastingTime)(CastingTimeSchema);
type ShortCastingTime = Exclude<CastingTime, LongCastingTime>;
const ShortCastingTimeSchema = Schema.refine<
  typeof CastingTimeSchema,
  ShortCastingTime
>((value): value is ShortCastingTime => !isLongCastingTime(value))(
  CastingTimeSchema,
);
const StatBlockCastingSourceFields = {
  tag: Schema.Literal("statBlock"),
  invocationRef: StatBlockSpellInvocationRefSchema,
  abilityModifier: AbilityModifier,
  spellSaveDc: Schema.OptionFromNullOr(DifficultyClass),
  spellAttackBonus: Schema.OptionFromNullOr(AttackBonus),
};
export const StatBlockSpellCastingSourceSchema = Schema.Union([
  Schema.Struct({
    ...StatBlockCastingSourceFields,
    castingTime: CastingTimeSchema,
    actionCost: Schema.Literal("magicAction"),
  }),
  Schema.Struct({
    ...StatBlockCastingSourceFields,
    castingTime: ShortCastingTimeSchema,
    actionCost: Schema.Literal("bonusAction"),
  }),
]);
export const ClassSpellCastingSourceSchema = Schema.Struct({
  tag: Schema.Literal("classSpellcasting"),
  className: ClassNameSchema,
  abilityModifier: AbilityModifier,
});
export const AccessSpellCastingSourceSchema = Schema.Struct({
  tag: Schema.Literal("spellAccess"),
  spellAccessRef: BattleSpellAccessExecutionRef,
  abilityModifier: AbilityModifier,
  printedSaveDc: Schema.optionalKey(DifficultyClass),
  printedConeLengthFeet: Schema.optionalKey(MovementFeet),
  printedOptions: Schema.optionalKey(
    Schema.NonEmptyArray(Schema.Literals(COMPELLED_BEHAVIOR_OPTIONS)),
  ),
});
export const SpellCastingSourceSchema = Schema.Union([
  StatBlockSpellCastingSourceSchema,
  ClassSpellCastingSourceSchema,
  AccessSpellCastingSourceSchema,
]);

export const SpellDefinitionRuleFactsSchema = Schema.Struct({
  level: SpellLevelSchema,
  school: SpellSchoolSchema,
  range: RangeSchema,
  duration: DurationSchema,
  longCastingTime: Schema.optionalKey(LongCastingTimeSchema),
  components: Schema.Struct({
    verbal: Schema.Boolean,
    somatic: Schema.Boolean,
    hasMaterial: Schema.Boolean,
    hasPricedOrConsumedMaterial: Schema.Boolean,
  }),
  twinnedTargetCount: Schema.Union([
    Schema.Struct({
      base: Schema.Finite,
      baseLevel: Schema.Finite,
    }),
    Schema.Null,
  ]),
});

export const SpellRuleExecutionFactsSchema = Schema.Struct({
  castingSource: SpellCastingSourceSchema,
  ...SpellDefinitionRuleFactsSchema.fields,
});
