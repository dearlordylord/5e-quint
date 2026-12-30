import assert from "node:assert/strict";

import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";

import chainMailInput from "../../content/armor_chain_mail.json";
import hideInput from "../../content/armor_hide_armor.json";
import leatherInput from "../../content/armor_leather.json";
import shieldInput from "../../content/equipment_shield.json";
import adamantineInput from "../../content/magic_item_adamantine_armor.json";
import ammunitionTemplateInput from "../../content/magic_item_ammunition_1_2_or_3.json";
import armorTemplateInput from "../../content/magic_item_armor_1_2_or_3.json";
import defenderInput from "../../content/magic_item_defender.json";
import javelinOfLightningInput from "../../content/magic_item_javelin_of_lightning.json";
import mithralInput from "../../content/magic_item_mithral_armor.json";
import shieldTemplateInput from "../../content/magic_item_shield_1_2_or_3.json";
import weaponTemplateInput from "../../content/magic_item_weapon_1_2_or_3.json";
import javelinInput from "../../content/weapon_javelin.json";
import longbowInput from "../../content/weapon_longbow.json";
import longswordInput from "../../content/weapon_longsword.json";
import { decodeUnitRecordSync } from "./schema.ts";
import type { UnitRecord } from "./types.ts";
import {
  ammunitionMagicVariantIssueMessage,
  magicTemplateVariantIssueMessage,
  resolveAmmunitionMagicTemplateVariant,
  resolveMagicTemplateVariant,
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

function baseItem(input: unknown) {
  const unit = decodeUnitRecordSync(input);
  if (unit.kind !== "weapon" && unit.kind !== "armor" && unit.kind !== "shield")
    throw new Error(`${unit.id} is not a weapon, armor or a Shield.`);
  return unit;
}

const longsword = baseItem(longswordInput);
const longbow = baseItem(longbowInput);
const javelin = baseItem(javelinInput);
const chainMail = baseItem(chainMailInput);
const hide = baseItem(hideInput);
const leather = baseItem(leatherInput);
const shield = baseItem(shieldInput);
const weaponTemplate = decodeUnitRecordSync(weaponTemplateInput);
const unitCatalog = catalogOf([
  longsword,
  longbow,
  javelin,
  weaponTemplate,
  decodeUnitRecordSync(javelinOfLightningInput),
  decodeUnitRecordSync(defenderInput),
  decodeUnitRecordSync(ammunitionTemplateInput),
  decodeUnitRecordSync(armorTemplateInput),
  decodeUnitRecordSync(shieldTemplateInput),
  decodeUnitRecordSync(mithralInput),
  decodeUnitRecordSync(adamantineInput),
]);

describe("resolveMagicTemplateVariant", () => {
  test("finds the +2 variant of Weapon, +1, +2, or +3 for a Longsword", () => {
    const resolved = resolveMagicTemplateVariant({
      item: longsword,
      variantId: "magic_item_weapon_plus_2",
      unitCatalog,
    });
    assert(Result.isSuccess(resolved));
    expect(resolved.success.template.id).toBe("magic_item_weapon_1_2_or_3");
    expect(resolved.success.variant.id).toBe("magic_item_weapon_plus_2");
  });

  test("reports a variant id that no magic template defines", () => {
    expect(
      resolveMagicTemplateVariant({
        item: longsword,
        variantId: "magic_item_weapon_plus_9",
        unitCatalog,
      }),
    ).toEqual(
      Result.fail({
        tag: "missing",
        variantId: "magic_item_weapon_plus_9",
        itemUnitId: "weapon_longsword",
      }),
    );
  });

  test("reports a variant id that two magic templates define", () => {
    expect(
      resolveMagicTemplateVariant({
        item: longsword,
        variantId: "magic_item_weapon_plus_1",
        unitCatalog: catalogOf([longsword, weaponTemplate, weaponTemplate]),
      }),
    ).toEqual(
      Result.fail({
        tag: "ambiguous",
        variantId: "magic_item_weapon_plus_1",
        itemUnitId: "weapon_longsword",
        matchCount: 2,
      }),
    );
  });

  test("a melee-weapon template doesn't apply to a Longbow", () => {
    expect(
      resolveMagicTemplateVariant({
        item: longbow,
        variantId: "magic_item_defender",
        unitCatalog,
      }),
    ).toEqual(
      Result.fail({
        tag: "notApplicable",
        variantId: "magic_item_defender",
        templateUnitId: "magic_item_defender",
        itemUnitId: "weapon_longbow",
      }),
    );
  });

  test("a template for one named weapon applies to that weapon only", () => {
    const variantId = "magic_item_javelin_of_lightning";
    const resolved = resolveMagicTemplateVariant({
      item: javelin,
      variantId,
      unitCatalog,
    });
    assert(Result.isSuccess(resolved));
    expect(resolved.success.variant.id).toBe(variantId);
    expect(
      resolveMagicTemplateVariant({ item: longsword, variantId, unitCatalog }),
    ).toEqual(
      Result.fail({
        tag: "notApplicable",
        variantId,
        templateUnitId: variantId,
        itemUnitId: "weapon_longsword",
      }),
    );
  });

  test("an ammunition template applies to no weapon", () => {
    expect(
      resolveMagicTemplateVariant({
        item: longbow,
        variantId: "magic_item_ammunition_plus_1",
        unitCatalog,
      }),
    ).toEqual(
      Result.fail({
        tag: "notApplicable",
        variantId: "magic_item_ammunition_plus_1",
        templateUnitId: "magic_item_ammunition_1_2_or_3",
        itemUnitId: "weapon_longbow",
      }),
    );
  });

  test.each([
    [leather, "magic_item_armor_plus_1", "magic_item_armor_1_2_or_3"],
    [chainMail, "magic_item_mithral_armor", "magic_item_mithral_armor"],
    [chainMail, "magic_item_adamantine_armor", "magic_item_adamantine_armor"],
    [shield, "magic_item_shield_plus_3", "magic_item_shield_1_2_or_3"],
  ])("$0.id takes $1", (item, variantId, templateUnitId) => {
    const resolved = resolveMagicTemplateVariant({
      item,
      variantId,
      unitCatalog,
    });
    assert(Result.isSuccess(resolved));
    expect(resolved.success.template.id).toBe(templateUnitId);
    expect(resolved.success.variant.id).toBe(variantId);
  });

  // Mithral and Adamantine Armor are "Armor (Any Medium or Heavy, Except Hide
  // Armor)"; the other rows cross weapon, armor and Shield templates.
  test.each([
    [leather, "magic_item_mithral_armor", "magic_item_mithral_armor"],
    [hide, "magic_item_mithral_armor", "magic_item_mithral_armor"],
    [hide, "magic_item_adamantine_armor", "magic_item_adamantine_armor"],
    [chainMail, "magic_item_weapon_plus_1", "magic_item_weapon_1_2_or_3"],
    [chainMail, "magic_item_shield_plus_1", "magic_item_shield_1_2_or_3"],
    [shield, "magic_item_armor_plus_1", "magic_item_armor_1_2_or_3"],
    [longsword, "magic_item_shield_plus_1", "magic_item_shield_1_2_or_3"],
  ])("$0.id doesn't take $1", (item, variantId, templateUnitId) => {
    expect(
      resolveMagicTemplateVariant({ item, variantId, unitCatalog }),
    ).toEqual(
      Result.fail({
        tag: "notApplicable",
        variantId,
        templateUnitId,
        itemUnitId: item.id,
      }),
    );
  });

  test("says why a variant is refused", () => {
    const messageFor = (item: typeof hide, variantId: string) => {
      const resolved = resolveMagicTemplateVariant({
        item,
        variantId,
        unitCatalog,
      });
      assert(Result.isFailure(resolved));
      return magicTemplateVariantIssueMessage(resolved.failure);
    };
    expect(messageFor(hide, "magic_item_mithral_armor")).toBe(
      "Magic variant magic_item_mithral_armor of magic_item_mithral_armor doesn't apply to armor_hide_armor.",
    );
    expect(messageFor(shield, "magic_item_shield_plus_9")).toBe(
      "Magic variant magic_item_shield_plus_9 on equipment_shield names no single magic template in the Unit catalog.",
    );
  });
});

describe("resolveAmmunitionMagicTemplateVariant", () => {
  test("finds the +3 variant of Ammunition, +1, +2, or +3", () => {
    const resolved = resolveAmmunitionMagicTemplateVariant({
      variantId: "magic_item_ammunition_plus_3",
      unitCatalog,
    });
    assert(Result.isSuccess(resolved));
    expect(resolved.success.template.id).toBe("magic_item_ammunition_1_2_or_3");
    expect(resolved.success.variant.id).toBe("magic_item_ammunition_plus_3");
  });

  test("says why a variant is refused", () => {
    const messageFor = (variantId: string) => {
      const resolved = resolveAmmunitionMagicTemplateVariant({
        variantId,
        unitCatalog,
      });
      assert(Result.isFailure(resolved));
      return ammunitionMagicVariantIssueMessage(resolved.failure);
    };
    expect(messageFor("magic_item_weapon_plus_1")).toBe(
      "Magic variant magic_item_weapon_plus_1 of magic_item_weapon_1_2_or_3 doesn't apply to ammunition.",
    );
    expect(messageFor("magic_item_shield_plus_1")).toBe(
      "Magic variant magic_item_shield_plus_1 of magic_item_shield_1_2_or_3 doesn't apply to ammunition.",
    );
    expect(messageFor("magic_item_ammunition_plus_9")).toBe(
      "Magic variant magic_item_ammunition_plus_9 on ammunition names no single magic template in the Unit catalog.",
    );
  });
});
