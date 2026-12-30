// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-score
import {
  WORN_ITEM_BONUSES,
  WORN_ITEM_IMMUNE_CONDITIONS,
  abilityScoresWithWornItems,
  type WornItem,
  type WornItemBenefit,
} from "@dnd/shared-algebras/worn-item-algebra";
import {
  ABILITIES,
  AbilityScore,
  DAMAGE_TYPES,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Match, Option, Result, Schema } from "effect";

import { itemInstanceLacksAttunement } from "./character-build-attunement.ts";
import { wornThrownDetonationDefinition } from "./character-build-worn-detonation.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  nonEmptyReadonlyArray,
  type CharacterBuildAbilityScores,
  type CharacterBuildOwnedItemInstance,
  type CharacterBuildProjection,
  type NonEmptyReadonlyArray,
  type UnitCatalog,
} from "./types.ts";

export type CharacterBuildWornItemIssue = {
  readonly tag:
    | "wornItemDamageTypeUnsettled"
    | "wornItemHeld"
    | "wornItemNotOwned"
    | "wornItemRepeated"
    | "wornItemUnsupported";
  readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
};

const WornItemBonusDeltaSchema = Schema.Struct({
  kind: Schema.Literal("fixed_dice"),
  dice: Schema.Literals(WORN_ITEM_BONUSES),
  dieSize: Schema.Literal(1),
  sign: Schema.Literal("+"),
});
const WornArmorClassGrantSchema = Schema.Struct({
  kind: Schema.Literal("modify_ac"),
  delta: WornItemBonusDeltaSchema,
});
const WornSavingThrowGrantSchema = Schema.Struct({
  kind: Schema.Literal("modify_roll_numeric"),
  delta: WornItemBonusDeltaSchema,
  on: Schema.Tuple([Schema.Literal("saving_throw")]),
});
// Initiative is a Dexterity check, so the ability check bonus covers it.
const AbilityCheckAndSavingThrowGrantSchema = Schema.Struct({
  kind: Schema.Literal("modify_roll_numeric"),
  delta: WornItemBonusDeltaSchema,
  on: Schema.Tuple([
    Schema.Literal("ability_check"),
    Schema.Literal("initiative"),
    Schema.Literal("saving_throw"),
  ]),
});
const DamageTypeSchema = Schema.Literals(DAMAGE_TYPES);
const WornDamageResistanceGrantSchema = Schema.Struct({
  kind: Schema.Literal("grant_resistance"),
  damageType: Schema.Union([
    DamageTypeSchema,
    Schema.Struct({
      kind: Schema.Literal("hole"),
      holeId: Schema.String,
      label: Schema.String,
      value: Schema.Struct({
        kind: Schema.Literal("choice"),
        label: Schema.String,
        options: Schema.NonEmptyArray(DamageTypeSchema),
      }),
    }),
  ]),
});
const WornDamageImmunityGrantSchema = Schema.Struct({
  kind: Schema.Literal("grant_damage_immunity"),
  damageType: DamageTypeSchema,
});
const WornConditionImmunityGrantSchema = Schema.Struct({
  kind: Schema.Literal("grant_condition_immunity"),
  condition: Schema.Literals(WORN_ITEM_IMMUNE_CONDITIONS),
});
// The spell whose damage a worn item can negate. Battle knows it by its damage
// procedure, as it does for the Shield spell.
const NEGATED_DAMAGE_SPELL_ID = "magic_missile";
const WornSpellDamageImmunityGrantSchema = Schema.Struct({
  kind: Schema.Literal("negate_named_effect"),
  spellId: Schema.Literal(NEGATED_DAMAGE_SPELL_ID),
  scope: Schema.Literal("damage_only"),
});
const WornAbilityScoreGrantSchema = Schema.Struct({
  kind: Schema.Literal("set_ability_score"),
  ability: Schema.Literals(ABILITIES),
  value: AbilityScore,
  mode: Schema.Literal("floor"),
});
const WornItemMechanicsSchema = Schema.Union([
  Schema.Struct({
    family: Schema.Literal("passive"),
    condition: Schema.Struct({ kind: Schema.Literal("wearing_item") }),
    grants: Schema.NonEmptyArray(
      Schema.Union([
        WornArmorClassGrantSchema,
        WornSavingThrowGrantSchema,
        WornDamageResistanceGrantSchema,
        WornDamageImmunityGrantSchema,
        WornConditionImmunityGrantSchema,
        WornSpellDamageImmunityGrantSchema,
        WornAbilityScoreGrantSchema,
      ]),
    ),
  }),
  Schema.Struct({
    family: Schema.Literal("passive"),
    condition: Schema.Struct({
      kind: Schema.Literal("all_of"),
      predicates: Schema.Tuple([
        Schema.Struct({ kind: Schema.Literal("wearing_item") }),
        Schema.Struct({ kind: Schema.Literal("unarmored") }),
        Schema.Struct({ kind: Schema.Literal("not_wielding_shield") }),
      ]),
    }),
    grants: Schema.NonEmptyArray(WornArmorClassGrantSchema),
  }),
  Schema.Struct({
    family: Schema.Literal("passive"),
    condition: Schema.Struct({ kind: Schema.Literal("item_on_person") }),
    grants: Schema.NonEmptyArray(AbilityCheckAndSavingThrowGrantSchema),
  }),
]);
const decodeWornItemMechanics = Schema.decodeUnknownOption(
  WornItemMechanicsSchema,
  { onExcessProperty: "error" },
);

/**
 * What a worn item's record gives: a benefit, or Resistance to one of the
 * damage types it lists, which the GM settles for each copy.
 */
export type WornItemDefinitionBenefit =
  | WornItemBenefit
  | {
      readonly kind: "damageResistanceChoice";
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
    };

/**
 * The benefits of a magic item that works while it is worn, or undefined for
 * any other Unit and for one with a mechanic that doesn't run.
 */
export function wornItemDefinitionBenefits(
  unit: UnitRecord,
): ReadonlyNonEmptyArray<WornItemDefinitionBenefit> | undefined {
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    unit.destruction.kind !== "none"
  )
    return undefined;
  const mechanics = Option.getOrUndefined(
    decodeWornItemMechanics(unit.mechanics),
  );
  if (mechanics === undefined) return undefined;
  const requires =
    mechanics.condition.kind === "all_of"
      ? { requires: "noArmorOrShield" as const }
      : {};
  const benefitOf = (
    grant: Exclude<
      (typeof mechanics.grants)[number],
      { readonly kind: "modify_roll_numeric" }
    >,
  ): WornItemDefinitionBenefit =>
    Match.value(grant).pipe(
      Match.when({ kind: "modify_ac" }, ({ delta }) => ({
        kind: "armorClassBonus" as const,
        bonus: delta.dice,
        ...requires,
      })),
      Match.when({ kind: "grant_resistance" }, ({ damageType }) =>
        typeof damageType === "string"
          ? { kind: "damageResistance" as const, damageType }
          : {
              kind: "damageResistanceChoice" as const,
              damageTypes: damageType.value.options,
            },
      ),
      Match.when({ kind: "grant_damage_immunity" }, ({ damageType }) => ({
        kind: "damageImmunity" as const,
        damageType,
      })),
      Match.when({ kind: "grant_condition_immunity" }, ({ condition }) => ({
        kind: "conditionImmunity" as const,
        condition,
      })),
      Match.when({ kind: "negate_named_effect" }, () => ({
        kind: "repeatedDamageAllocationImmunity" as const,
      })),
      Match.when({ kind: "set_ability_score" }, ({ ability, value }) => ({
        kind: "abilityScoreFloor" as const,
        ability,
        score: value,
      })),
      Match.exhaustive,
    );
  const benefitsOf = (
    grant: (typeof mechanics.grants)[number],
  ): ReadonlyNonEmptyArray<WornItemDefinitionBenefit> =>
    grant.kind === "modify_roll_numeric"
      ? wornRollBonuses(grant)
      : [benefitOf(grant)];
  const [first, ...rest] = mechanics.grants;
  return [...benefitsOf(first), ...rest.flatMap(benefitsOf)];
}

/** What a grant adds to rolls: saving throws, and ability checks if it says so. */
function wornRollBonuses({
  delta,
  on,
}:
  | typeof WornSavingThrowGrantSchema.Type
  | typeof AbilityCheckAndSavingThrowGrantSchema.Type): ReadonlyNonEmptyArray<WornItemDefinitionBenefit> {
  const savingThrows = { kind: "savingThrowBonus", bonus: delta.dice } as const;
  return on[0] === "ability_check"
    ? [{ kind: "abilityCheckBonus", bonus: delta.dice }, savingThrows]
    : [savingThrows];
}

/** The damage types the GM chooses from for a copy of this worn item, if any. */
export function wornItemDamageTypeOptions(
  unit: UnitRecord,
): readonly DamageType[] {
  return (wornItemDefinitionBenefits(unit) ?? []).flatMap((benefit) =>
    benefit.kind === "damageResistanceChoice" ? benefit.damageTypes : [],
  );
}

/**
 * The benefits of one copy, undefined for a Unit without any while worn and
 * null while the copy's damage type is unsettled.
 */
function wornItemBenefits(
  { damageType, remaining }: CharacterBuildOwnedItemInstance,
  unit: UnitRecord,
  unitLibrary: UnitCatalog,
): ReadonlyNonEmptyArray<WornItemBenefit> | null | undefined {
  const thrown = wornThrownDetonationDefinition(unit, unitLibrary);
  if (thrown !== undefined)
    return [
      {
        kind: "thrownDetonation",
        detonation: thrown.detonation,
        remaining,
      },
    ];
  const benefits = wornItemDefinitionBenefits(unit);
  if (benefits === undefined) return undefined;
  const settled = benefits.flatMap((benefit): readonly WornItemBenefit[] => {
    if (benefit.kind !== "damageResistanceChoice") return [benefit];
    return damageType !== undefined && benefit.damageTypes.includes(damageType)
      ? [{ kind: "damageResistance", damageType }]
      : [];
  });
  return settled.length === benefits.length
    ? nonEmptyReadonlyArray(settled)
    : null;
}

/**
 * The magic items the character wears, or what is wrong with the loadout's
 * list of them. How many rings, cloaks or bracers fit at once is the table's
 * call: SRD 5.2.1 equipment.md "Multiple Items of the Same Kind" says what a
 * creature "can't normally wear" and that the "GM might make exceptions".
 */
export function characterBuildWornItems(input: {
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly WornItem[],
  NonEmptyReadonlyArray<CharacterBuildWornItemIssue>
> {
  const { heldItem, wornItems = [] } = input.equipment.loadout;
  const worn: WornItem[] = [];
  const issues: CharacterBuildWornItemIssue[] = [];
  for (const instanceId of new Set(wornItems)) {
    if (wornItems.filter((listed) => listed === instanceId).length > 1)
      issues.push({ tag: "wornItemRepeated", instanceId });
    if (instanceId === heldItem?.instanceId)
      issues.push({ tag: "wornItemHeld", instanceId });
    const item = wornItem({ ...input, instanceId });
    if (Result.isFailure(item)) issues.push(item.failure);
    else worn.push(item.success);
  }
  const failures = nonEmptyReadonlyArray(issues);
  return failures === undefined ? Result.succeed(worn) : Result.fail(failures);
}

/**
 * The character's ability scores while they wear their magic items. The build
 * keeps their own, which hold again once an item is off. Whatever uses a score
 * or its modifier in play reads this; what a level gain asks for reads the
 * build's own (ASSUMPTIONS.md A117). A build whose worn items are refused gets
 * nothing from them.
 */
export function characterBuildAbilityScoresInEffect(
  build: Pick<CharacterBuildProjection, "abilityScores" | "equipment">,
  unitLibrary: UnitCatalog,
): CharacterBuildAbilityScores {
  return abilityScoresWithWornItems(
    build.abilityScores,
    Result.getOrElse(
      characterBuildWornItems({ equipment: build.equipment, unitLibrary }),
      () => [],
    ),
  );
}

function wornItem(input: {
  readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
  readonly equipment: RetainedCharacterEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<WornItem, CharacterBuildWornItemIssue> {
  const { instanceId, equipment, unitLibrary } = input;
  const copy = equipment.owned.find(
    (item): item is CharacterBuildOwnedItemInstance =>
      item.kind === "itemInstance" && item.instanceId === instanceId,
  );
  if (copy === undefined)
    return Result.fail({ tag: "wornItemNotOwned", instanceId });
  const unit = Option.getOrUndefined(unitLibrary.getUnit(copy.definitionId));
  const benefits =
    unit === undefined ? undefined : wornItemBenefits(copy, unit, unitLibrary);
  if (unit === undefined || benefits === undefined)
    return Result.fail({ tag: "wornItemUnsupported", instanceId });
  if (benefits === null)
    return Result.fail({ tag: "wornItemDamageTypeUnsettled", instanceId });
  return Result.succeed({
    instanceId,
    unitId: copy.definitionId,
    benefits,
    ...(itemInstanceLacksAttunement({ unit, instanceId, equipment })
      ? { unattuned: true }
      : {}),
  });
}

export function characterBuildWornItemIssueMessage({
  tag,
  instanceId,
}: CharacterBuildWornItemIssue): string {
  return Match.value(tag).pipe(
    Match.when(
      "wornItemDamageTypeUnsettled",
      () =>
        `Worn item instance ${instanceId} needs one of its damage types chosen.`,
    ),
    Match.when(
      "wornItemHeld",
      () => `Worn item instance ${instanceId} is also held in a hand.`,
    ),
    Match.when(
      "wornItemNotOwned",
      () => `Worn item instance ${instanceId} is not owned.`,
    ),
    Match.when(
      "wornItemRepeated",
      () => `Worn item instance ${instanceId} is worn twice.`,
    ),
    Match.when(
      "wornItemUnsupported",
      () =>
        `Owned item instance ${instanceId} has no supported benefits while worn.`,
    ),
    Match.exhaustive,
  );
}
