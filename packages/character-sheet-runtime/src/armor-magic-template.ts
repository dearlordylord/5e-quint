// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.critical-hit-suppression-template
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.initiative-perception-advantage-template
import {
  MAGIC_ARMOR_CLASS_BONUSES,
  type ArmorMagic,
  type HeldArmorMagic,
} from "@dnd/shared-algebras/armor-magic-algebra";
import { MagicItemAttunementSchema } from "@dnd/surface/surface/schema";
import type { MagicTemplateVariantResolution } from "@dnd/surface/surface/unit-catalog-core";
import { Match, Result, Schema } from "effect";

/**
 * A passive variant that works while its item is worn or held. A variant that
 * requires Attunement is only admitted for an attuned character.
 */
function passiveVariantMagicSchema<
  const Condition extends "wearing_item" | "holding_item",
  Grants extends Schema.Constraint,
>(condition: Condition, grants: Grants) {
  return Schema.Struct({
    rarity: Schema.String,
    attunement: MagicItemAttunementSchema,
    mechanics: Schema.Struct({
      family: Schema.Literal("passive"),
      condition: Schema.Struct({ kind: Schema.Literal(condition) }),
      grants,
    }),
    destruction: Schema.Struct({ kind: Schema.Literal("none") }),
  });
}

const ArmorClassBonusGrantsSchema = Schema.Tuple([
  Schema.Struct({
    kind: Schema.Literal("modify_ac"),
    delta: Schema.Struct({
      kind: Schema.Literal("fixed_dice"),
      dice: Schema.Literals(MAGIC_ARMOR_CLASS_BONUSES),
      dieSize: Schema.Literal(1),
      sign: Schema.Literal("+"),
    }),
  }),
]);
const CriticalHitSuppressionGrantsSchema = Schema.Tuple([
  Schema.Struct({ kind: Schema.Literal("suppress_incoming_critical_hit") }),
]);
const BurdenReliefGrantsSchema = Schema.Tuple([
  Schema.Struct({
    kind: Schema.Literal("suppress_roll_disadvantage"),
    on: Schema.Tuple([Schema.Literal("ability_check")]),
    skillFilter: Schema.Struct({
      kind: Schema.Literal("fixed"),
      skills: Schema.Tuple([Schema.Literal("stealth")]),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("remove_equipment_requirement"),
    requirement: Schema.Literal("strength"),
  }),
]);

const InitiativePerceptionAdvantageGrantsSchema = Schema.Tuple([
  Schema.Struct({
    kind: Schema.Literal("modify_roll_advantage"),
    mode: Schema.Literal("advantage"),
    on: Schema.Tuple([Schema.Literal("initiative")]),
  }),
  Schema.Struct({
    kind: Schema.Literal("modify_roll_advantage"),
    mode: Schema.Literal("advantage"),
    on: Schema.Tuple([Schema.Literal("ability_check")]),
    skillFilter: Schema.Struct({
      kind: Schema.Literal("fixed"),
      skills: Schema.Tuple([Schema.Literal("perception")]),
    }),
  }),
]);

const strict = { onExcessProperty: "error" } as const;
const decodeArmorVariantMagic = Schema.decodeUnknownResult(
  passiveVariantMagicSchema(
    "wearing_item",
    Schema.Union([
      ArmorClassBonusGrantsSchema,
      CriticalHitSuppressionGrantsSchema,
      BurdenReliefGrantsSchema,
    ]),
  ),
  strict,
);
const decodeShieldVariantMagic = Schema.decodeUnknownResult(
  passiveVariantMagicSchema(
    "holding_item",
    Schema.Union([
      ArmorClassBonusGrantsSchema,
      InitiativePerceptionAdvantageGrantsSchema,
    ]),
  ),
  strict,
);

/**
 * Admit a magic armor variant the catalog resolved for a suit of armor. Only
 * a +1, +2 or +3 bonus to Armor Class, Mithral's relief and Adamantine's
 * Critical Hit suppression run; the failure says why any other is refused.
 */
export function admitArmorMagicTemplateVariant(
  resolution: MagicTemplateVariantResolution,
): Result.Result<ArmorMagic, string> {
  const magic = decodeArmorVariantMagic(resolution.variant.magic);
  if (Result.isFailure(magic))
    return Result.fail(unsupportedVariantMessage("armor", resolution));
  const [grant] = magic.success.mechanics.grants;
  const variant = variantRef(resolution);
  return Result.succeed(
    Match.value(grant).pipe(
      Match.when(
        { kind: "modify_ac" },
        ({ delta }): ArmorMagic => ({
          kind: "bonusTemplate",
          ...variant,
          bonus: delta.dice,
        }),
      ),
      Match.when(
        { kind: "suppress_incoming_critical_hit" },
        (): ArmorMagic => ({
          kind: "criticalHitSuppressionTemplate",
          ...variant,
        }),
      ),
      Match.when(
        { kind: "suppress_roll_disadvantage" },
        (): ArmorMagic => ({ kind: "burdenReliefTemplate", ...variant }),
      ),
      Match.exhaustive,
    ),
  );
}

/**
 * Admit a magic Shield variant: a +1, +2 or +3 bonus to Armor Class, or
 * Advantage on Initiative rolls and Wisdom (Perception) checks.
 */
export function admitShieldMagicTemplateVariant(
  resolution: MagicTemplateVariantResolution,
): Result.Result<HeldArmorMagic, string> {
  const magic = decodeShieldVariantMagic(resolution.variant.magic);
  if (Result.isFailure(magic))
    return Result.fail(unsupportedVariantMessage("Shield", resolution));
  const [grant] = magic.success.mechanics.grants;
  const variant = variantRef(resolution);
  return Result.succeed(
    grant.kind === "modify_ac"
      ? { kind: "bonusTemplate", ...variant, bonus: grant.delta.dice }
      : { kind: "initiativePerceptionAdvantageTemplate", ...variant },
  );
}

function variantRef({ template, variant }: MagicTemplateVariantResolution) {
  return { templateUnitId: template.id, variantId: variant.id };
}

function unsupportedVariantMessage(
  item: "armor" | "Shield",
  { template, variant }: MagicTemplateVariantResolution,
): string {
  return `The mechanics of ${template.id} variant ${variant.id} aren't supported on ${item === "armor" ? "a suit of armor" : "a Shield"}.`;
}
