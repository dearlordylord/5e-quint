// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
import { DieRollResult, Index } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { replaceHeroicInspirationDamageDie } from "./heroic-inspiration-damage-die.ts";
import type { AttackDamageComponent } from "./statblock-attacks.ts";

const components: readonly AttackDamageComponent[] = [
  { damageType: "piercing", expr: { dice: 2, dieSize: 6 } },
  { damageType: "radiant", expr: { dice: 1, dieSize: 6 } },
  { damageType: "fire", expr: { dice: 1, dieSize: 8 } },
];

const groups = [[5, 4], [6], [7]].map((results) => ({
  results: results.map(DieRollResult),
}));

function replace(groupIndex: number, dieIndex: number, replacement: number) {
  return replaceHeroicInspirationDamageDie({
    components,
    groups,
    position: { groupIndex: Index(groupIndex), dieIndex: Index(dieIndex) },
    replacement: DieRollResult(replacement),
  });
}

describe("Heroic Inspiration damage die replacement", () => {
  test("uses a lower face and preserves other dice in separate same-sized damage groups", () => {
    const result = replace(0, 1, 2);
    expect(result).toEqual({
      tag: "accepted",
      groups: [{ results: [5, 2] }, { results: [6] }, { results: [7] }],
    });
    expect(groups[0]?.results).toEqual([5, 4]);
    if (result.tag === "accepted") {
      expect(result.groups[1]).toBe(groups[1]);
      expect(result.groups[2]).toBe(groups[2]);
    }
  });

  test("accepts a reroll that produces the original face", () => {
    expect(replace(0, 1, 4)).toEqual({ tag: "accepted", groups });
  });

  test("rejects a position outside the admitted groups or their dice", () => {
    expect(replace(3, 0, 4)).toEqual({ tag: "invalidDiePosition" });
    expect(replace(1, 1, 4)).toEqual({ tag: "invalidDiePosition" });
  });

  test("checks the replacement against the sides of the selected group", () => {
    expect(replace(1, 0, 8)).toEqual({
      tag: "invalidReplacementFace",
      reason: "filled die roll 8 is outside d6",
    });
    expect(replace(2, 0, 8)).toEqual({
      tag: "accepted",
      groups: [{ results: [5, 4] }, { results: [6] }, { results: [8] }],
    });
  });
});
