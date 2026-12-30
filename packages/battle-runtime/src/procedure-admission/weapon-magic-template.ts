// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WEAPON_BONUS_TEMPLATE BATTLE.ITEM.THROWN_WEAPON_BOLT
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.weapon-bonus-template magic-item.ammunition-bonus-template magic-item.thrown-weapon-bolt
import { Result, Schema } from "effect";

import { DifficultyClass, movementFeet } from "@dnd/shared/types";
import {
  MagicItemAttunementSchema,
  type ThrownWeaponBoltMagicItemMechanics,
} from "@dnd/surface/surface/schema";
import type { UnitMechanicsAdmissionIssueDraft } from "@dnd/surface/surface/mechanics-admission";
import {
  unitMechanicsPath,
  type UnitMechanicsPath,
} from "@dnd/surface/surface/mechanics-graph-path";
import type { MagicTemplateVariantResolution } from "@dnd/surface/surface/unit-catalog-core";

import {
  WEAPON_MAGIC_BONUSES,
  type WeaponBonusTemplateMagic,
  type WeaponThrownBoltTemplateMagic,
} from "../character-weapon-execution-schema.ts";

type WeaponMagicTemplateAdmissionIssue =
  UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>;

type WeaponMagicTemplateAdmission<Magic = WeaponBonusTemplateMagic> =
  Result.Result<Magic, readonly [WeaponMagicTemplateAdmissionIssue]>;

const WEAPON_MAGIC_TEMPLATE_VARIANT_PATH = unitMechanicsPath([
  { kind: "singleton", role: "recordMechanics" },
]);

const BonusDeltaSchema = Schema.Struct({
  kind: Schema.Literal("fixed_dice"),
  dice: Schema.Literals(WEAPON_MAGIC_BONUSES),
  dieSize: Schema.Literal(1),
  sign: Schema.Literal("+"),
});
const SourceItemFilterSchema = Schema.Struct({
  kind: Schema.Literal("source_item"),
});

/**
 * The one mechanics shape Battle runs: a passive bonus to the attack rolls and
 * the damage rolls made with this item, the same number on both.
 */
const BonusTemplateVariantMagicFields = {
  rarity: Schema.String,
  mechanics: Schema.Struct({
    family: Schema.Literal("passive"),
    grants: Schema.Tuple([
      Schema.Struct({
        kind: Schema.Literal("modify_roll_numeric"),
        on: Schema.Tuple([Schema.Literal("attack_roll")]),
        delta: BonusDeltaSchema,
        weaponFilter: SourceItemFilterSchema,
      }),
      Schema.Struct({
        kind: Schema.Literal("modify_damage_numeric"),
        delta: BonusDeltaSchema,
        weaponFilter: SourceItemFilterSchema,
      }),
    ]),
  }),
} as const;

/**
 * SRD 5.2.1 magic-items.md "Weapon, +1, +2, or +3": "You have a bonus to
 * attack rolls and damage rolls made with this magic weapon." A variant that
 * requires Attunement is only admitted for an attuned wielder.
 */
const WeaponBonusTemplateVariantMagicSchema = Schema.Struct({
  ...BonusTemplateVariantMagicFields,
  attunement: MagicItemAttunementSchema,
  destruction: Schema.Struct({ kind: Schema.Literal("none") }),
});

/**
 * SRD 5.2.1 magic-items.md "Ammunition, +1, +2, or +3": "Once it hits a target,
 * the ammunition is no longer magical." Battle expends the piece with the
 * attack that fires it, hit or miss, so no later roll in the battle can use it.
 */
const AmmunitionBonusTemplateVariantMagicSchema = Schema.Struct({
  ...BonusTemplateVariantMagicFields,
  attunement: Schema.Struct({ requiresAttunement: Schema.Literal(false) }),
  destruction: Schema.Struct({
    kind: Schema.Literal("becomes_nonmagical_on_hit"),
  }),
});

const decodeWeaponBonusTemplateVariantMagic = Schema.decodeUnknownResult(
  WeaponBonusTemplateVariantMagicSchema,
  { onExcessProperty: "error" },
);
const decodeAmmunitionBonusTemplateVariantMagic = Schema.decodeUnknownResult(
  AmmunitionBonusTemplateVariantMagicSchema,
  { onExcessProperty: "error" },
);

/**
 * Admit a magic weapon template variant the catalog resolved for a weapon. A
 * +1, +2 or +3 bonus to attack and damage rolls runs in Battle, and so does a
 * thrown weapon that can become a bolt; any other variant (Defender's AC
 * transfer, say) is refused.
 */
export function admitWeaponMagicTemplateVariant(
  resolution: MagicTemplateVariantResolution,
): WeaponMagicTemplateAdmission<
  WeaponBonusTemplateMagic | WeaponThrownBoltTemplateMagic
> {
  const { template, variant } = resolution;
  if (variant.magic.mechanics.family === "thrown_weapon_bolt")
    return admitThrownBoltVariant(
      template.id,
      variant,
      variant.magic.mechanics,
    );
  return admitBonusTemplateVariant(
    resolution,
    "a weapon",
    Result.map(
      decodeWeaponBonusTemplateVariantMagic(resolution.variant.magic),
      ({ mechanics }) => mechanics,
    ),
  );
}

/**
 * Admit a magic ammunition template variant the catalog resolved. Only a +1,
 * +2 or +3 bonus to attack and damage rolls runs in Battle; Ammunition of
 * Slaying's save and extra damage are refused.
 */
export function admitAmmunitionMagicTemplateVariant(
  resolution: MagicTemplateVariantResolution,
): WeaponMagicTemplateAdmission {
  return admitBonusTemplateVariant(
    resolution,
    "ammunition",
    Result.map(
      decodeAmmunitionBonusTemplateVariantMagic(resolution.variant.magic),
      ({ mechanics }) => mechanics,
    ),
  );
}

/**
 * SRD 5.2.1 magic-items.md "Javelin of Lightning". The weapon works for anyone
 * who holds it: Battle keeps the spent use on the weapon itself, and ending an
 * Attunement would drop that.
 */
function admitThrownBoltVariant(
  templateUnitId: MagicTemplateVariantResolution["template"]["id"],
  { id, magic }: MagicTemplateVariantResolution["variant"],
  { hitDamage, bolt }: ThrownWeaponBoltMagicItemMechanics,
): WeaponMagicTemplateAdmission<WeaponThrownBoltTemplateMagic> {
  if (magic.attunement.requiresAttunement || magic.destruction.kind !== "none")
    return Result.fail([
      {
        reason: "unsupported_mechanics",
        mechanicsPath: WEAPON_MAGIC_TEMPLATE_VARIANT_PATH,
        message: `Battle runs a thrown weapon's bolt only for a weapon that needs no Attunement and is never destroyed, not ${templateUnitId} variant ${id}.`,
      },
    ]);
  return Result.succeed({
    kind: "thrownBoltTemplate",
    templateUnitId,
    variantId: id,
    hitDamageType: { from: hitDamage.from, to: hitDamage.to },
    bolt: {
      targetRangeFeet: movementFeet(bolt.targetRangeFeet),
      lineWidthFeet: movementFeet(bolt.line.widthFeet),
      save: {
        ability: bolt.save.ability,
        dc: DifficultyClass.make(bolt.save.dc.dc),
      },
      damage: {
        damageType: bolt.damage.damageType,
        dice: bolt.damage.amount.dice,
        dieSize: bolt.damage.amount.dieSize,
      },
    },
    boltState: "ready",
  });
}

function admitBonusTemplateVariant(
  { template, variant }: MagicTemplateVariantResolution,
  item: "a weapon" | "ammunition",
  mechanics: Result.Result<
    typeof BonusTemplateVariantMagicFields.mechanics.Type,
    unknown
  >,
): WeaponMagicTemplateAdmission {
  if (Result.isFailure(mechanics))
    return Result.fail([
      {
        reason: "unsupported_mechanics",
        mechanicsPath: WEAPON_MAGIC_TEMPLATE_VARIANT_PATH,
        message: `Battle runs only a +1, +2 or +3 bonus to ${item}'s attack and damage rolls, not the mechanics of ${template.id} variant ${variant.id}.`,
      },
    ]);
  const [attackRoll, damageRoll] = mechanics.success.grants;
  if (attackRoll.delta.dice !== damageRoll.delta.dice)
    return Result.fail([
      {
        reason: "ambiguous_mechanics",
        mechanicsPath: WEAPON_MAGIC_TEMPLATE_VARIANT_PATH,
        message: `${template.id} variant ${variant.id} gives attack rolls and damage rolls different bonuses.`,
      },
    ]);
  return Result.succeed({
    kind: "bonusTemplate",
    templateUnitId: template.id,
    variantId: variant.id,
    bonus: attackRoll.delta.dice,
  });
}
