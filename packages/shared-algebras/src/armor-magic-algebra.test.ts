import { unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";

import {
  MAGIC_ARMOR_CLASS_BONUSES,
  armorBurdensApply,
  criticalHitsOnWearerApply,
  type ArmorMagic,
} from "./armor-magic-algebra.ts";

function variant(templateUnitId: string) {
  return { templateUnitId: unitId(templateUnitId), variantId: templateUnitId };
}

const bonuses = MAGIC_ARMOR_CLASS_BONUSES.map(
  (bonus): ArmorMagic => ({
    kind: "bonusTemplate",
    ...variant("synthetic_bonus_armor"),
    bonus,
  }),
);
const burdenRelief: ArmorMagic = {
  kind: "burdenReliefTemplate",
  ...variant("synthetic_mithral"),
};
const criticalHitSuppression: ArmorMagic = {
  kind: "criticalHitSuppressionTemplate",
  ...variant("synthetic_adamantine"),
};

test("only burden relief lifts the armor's burdens", () => {
  expect(armorBurdensApply(burdenRelief)).toBe(false);
  for (const magic of [undefined, ...bonuses, criticalHitSuppression])
    expect(armorBurdensApply(magic)).toBe(true);
});

test("only Critical Hit suppression stops a Critical Hit on the wearer", () => {
  expect(criticalHitsOnWearerApply(criticalHitSuppression)).toBe(false);
  for (const magic of [undefined, ...bonuses, burdenRelief])
    expect(criticalHitsOnWearerApply(magic)).toBe(true);
});
