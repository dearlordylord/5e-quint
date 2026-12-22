// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WEAPON_BONUS_TEMPLATE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.weapon-bonus-template
import { Result, Schema } from "effect";

import type { UnitMechanicsAdmissionIssueDraft } from "@dnd/surface/surface/mechanics-admission";
import {
  unitMechanicsPath,
  type UnitMechanicsPath,
} from "@dnd/surface/surface/mechanics-graph-path";
import type { WeaponMagicTemplateVariantResolution } from "@dnd/surface/surface/unit-catalog-core";

import {
  WEAPON_MAGIC_BONUSES,
  type CharacterWeaponMagic,
} from "../character-weapon-execution-schema.ts";

type WeaponMagicTemplateAdmissionIssue =
  UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>;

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
 * The one variant shape Battle runs: a nonattuned passive bonus to the attack
 * rolls and the damage rolls made with this weapon, the same number on both.
 * SRD 5.2.1 magic-items.md "Weapon, +1, +2, or +3": "You have a bonus to
 * attack rolls and damage rolls made with this magic weapon."
 */
const WeaponBonusTemplateVariantMagicSchema = Schema.Struct({
  rarity: Schema.String,
  attunement: Schema.Struct({ requiresAttunement: Schema.Literal(false) }),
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
  destruction: Schema.Struct({ kind: Schema.Literal("none") }),
});

const decodeWeaponBonusTemplateVariantMagic = Schema.decodeUnknownResult(
  WeaponBonusTemplateVariantMagicSchema,
  { onExcessProperty: "error" },
);

/**
 * Admit a magic weapon template variant the catalog resolved for a weapon.
 * Only a +1, +2 or +3 bonus to attack and damage rolls runs in Battle; any
 * other variant (Defender's AC transfer, say) is refused.
 */
export function admitWeaponMagicTemplateVariant(
  resolution: WeaponMagicTemplateVariantResolution,
): Result.Result<
  CharacterWeaponMagic,
  readonly [WeaponMagicTemplateAdmissionIssue]
> {
  const { template, variant } = resolution;
  const magic = decodeWeaponBonusTemplateVariantMagic(variant.magic);
  if (Result.isFailure(magic))
    return Result.fail([
      {
        reason: "unsupported_mechanics",
        mechanicsPath: WEAPON_MAGIC_TEMPLATE_VARIANT_PATH,
        message: `Battle runs only a nonattuned +1, +2 or +3 bonus to a weapon's attack and damage rolls, not the mechanics of ${template.id} variant ${variant.id}.`,
      },
    ]);
  const [attackRoll, damageRoll] = magic.success.mechanics.grants;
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
