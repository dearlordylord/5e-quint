import assert from "node:assert/strict";

import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";

import ammunitionTemplateInput from "../../content/magic_item_ammunition_1_2_or_3.json";
import defenderInput from "../../content/magic_item_defender.json";
import weaponTemplateInput from "../../content/magic_item_weapon_1_2_or_3.json";
import longbowInput from "../../content/weapon_longbow.json";
import longswordInput from "../../content/weapon_longsword.json";
import { decodeUnitRecordSync } from "./schema.ts";
import type { UnitRecord } from "./types.ts";
import {
  resolveWeaponMagicTemplateVariant,
  type UnitCatalog,
} from "./unit-catalog-core.ts";

function catalogOf(units: readonly UnitRecord[]): UnitCatalog {
  return {
    getUnit: (id) => Option.fromNullishOr(units.find((unit) => unit.id === id)),
    listUnits: () => units,
    requireUnit: (id) => {
      const unit = units.find((candidate) => candidate.id === id);
      if (unit === undefined) throw new Error(`No unit ${id}.`);
      return unit;
    },
  };
}

function weapon(input: unknown) {
  const unit = decodeUnitRecordSync(input);
  if (unit.kind !== "weapon") throw new Error(`${unit.id} is not a weapon.`);
  return unit;
}

const longsword = weapon(longswordInput);
const longbow = weapon(longbowInput);
const weaponTemplate = decodeUnitRecordSync(weaponTemplateInput);
const unitCatalog = catalogOf([
  longsword,
  longbow,
  weaponTemplate,
  decodeUnitRecordSync(defenderInput),
  decodeUnitRecordSync(ammunitionTemplateInput),
]);

describe("resolveWeaponMagicTemplateVariant", () => {
  test("finds the +2 variant of Weapon, +1, +2, or +3 for a Longsword", () => {
    const resolved = resolveWeaponMagicTemplateVariant({
      weapon: longsword,
      variantId: "magic_item_weapon_plus_2",
      unitCatalog,
    });
    assert(Result.isSuccess(resolved));
    expect(resolved.success.template.id).toBe("magic_item_weapon_1_2_or_3");
    expect(resolved.success.variant.id).toBe("magic_item_weapon_plus_2");
  });

  test("reports a variant id that no weapon template defines", () => {
    expect(
      resolveWeaponMagicTemplateVariant({
        weapon: longsword,
        variantId: "magic_item_weapon_plus_9",
        unitCatalog,
      }),
    ).toEqual(
      Result.fail({ tag: "missing", variantId: "magic_item_weapon_plus_9" }),
    );
  });

  test("reports a variant id that two weapon templates define", () => {
    expect(
      resolveWeaponMagicTemplateVariant({
        weapon: longsword,
        variantId: "magic_item_weapon_plus_1",
        unitCatalog: catalogOf([longsword, weaponTemplate, weaponTemplate]),
      }),
    ).toEqual(
      Result.fail({
        tag: "ambiguous",
        variantId: "magic_item_weapon_plus_1",
        matchCount: 2,
      }),
    );
  });

  test("a melee-weapon template doesn't apply to a Longbow", () => {
    expect(
      resolveWeaponMagicTemplateVariant({
        weapon: longbow,
        variantId: "magic_item_defender",
        unitCatalog,
      }),
    ).toEqual(
      Result.fail({
        tag: "notApplicable",
        variantId: "magic_item_defender",
        templateUnitId: "magic_item_defender",
        weaponUnitId: "weapon_longbow",
      }),
    );
  });

  test("an ammunition template applies to no weapon", () => {
    expect(
      resolveWeaponMagicTemplateVariant({
        weapon: longbow,
        variantId: "magic_item_ammunition_plus_1",
        unitCatalog,
      }),
    ).toEqual(
      Result.fail({
        tag: "notApplicable",
        variantId: "magic_item_ammunition_plus_1",
        templateUnitId: "magic_item_ammunition_1_2_or_3",
        weaponUnitId: "weapon_longbow",
      }),
    );
  });
});
