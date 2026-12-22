import assert from "node:assert/strict";

import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import defenderInput from "../../../surface/content/magic_item_defender.json";
import weaponTemplateInput from "../../../surface/content/magic_item_weapon_1_2_or_3.json";
import { admitWeaponMagicTemplateVariant } from "./weapon-magic-template.ts";

function weaponTemplate(input: unknown) {
  const unit = decodeUnitRecordSync(input);
  assert(unit.kind === "weapon_template");
  return unit;
}

function onlyVariant(template: ReturnType<typeof weaponTemplate>, id: string) {
  const variant = template.variants.find((candidate) => candidate.id === id);
  assert(variant !== undefined);
  return variant;
}

describe("admitWeaponMagicTemplateVariant", () => {
  const plusN = weaponTemplate(weaponTemplateInput);

  test("admits the +3 variant as a +3 bonus", () => {
    expect(
      admitWeaponMagicTemplateVariant({
        template: plusN,
        variant: onlyVariant(plusN, "magic_item_weapon_plus_3"),
      }),
    ).toEqual(
      Result.succeed({
        kind: "bonusTemplate",
        templateUnitId: "magic_item_weapon_1_2_or_3",
        variantId: "magic_item_weapon_plus_3",
        bonus: 3,
      }),
    );
  });

  test("refuses Defender, whose bonus needs Attunement and a choice", () => {
    const defender = weaponTemplate(defenderInput);
    const admitted = admitWeaponMagicTemplateVariant({
      template: defender,
      variant: onlyVariant(defender, "magic_item_defender"),
    });
    assert(Result.isFailure(admitted));
    expect(admitted.failure[0].reason).toBe("unsupported_mechanics");
  });

  test("refuses a variant whose attack and damage bonuses differ", () => {
    const variant = onlyVariant(plusN, "magic_item_weapon_plus_1");
    assert(variant.magic.mechanics.family === "passive");
    const [attackRoll, damageRoll] = variant.magic.mechanics.grants;
    assert(attackRoll !== undefined && damageRoll !== undefined);
    assert(damageRoll.kind === "modify_damage_numeric");
    const uneven = {
      ...variant,
      magic: {
        ...variant.magic,
        mechanics: {
          ...variant.magic.mechanics,
          grants: [
            attackRoll,
            { ...damageRoll, delta: { ...damageRoll.delta, dice: 2 } },
          ],
        },
      },
    };
    const admitted = admitWeaponMagicTemplateVariant({
      template: plusN,
      variant: uneven,
    });
    assert(Result.isFailure(admitted));
    expect(admitted.failure[0].reason).toBe("ambiguous_mechanics");
  });
});
