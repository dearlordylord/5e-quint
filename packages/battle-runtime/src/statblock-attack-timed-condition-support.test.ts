import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";
import { supportedStatBlockAttackTimedConditionRiders } from "./statblock-attack-timed-condition-support.ts";

type HitEffect = CreatureAttackRollMechanics["onHit"][number];
type TimedCondition = Extract<
  HitEffect,
  { readonly kind: "apply_condition"; readonly expiresAt: unknown }
>;

const damage: HitEffect = {
  kind: "damage",
  damageType: "piercing",
  amount: { kind: "fixed", static: 5 },
};
const drain: HitEffect = { kind: "decrease_hit_point_maximum_by_damage_taken" };
const poisoned: TimedCondition = {
  kind: "apply_condition",
  condition: "poisoned",
  expiresAt: { kind: "source_next_turn_start" },
  preventsHitPointRegain: true,
};
const blinded: TimedCondition = {
  kind: "apply_condition",
  condition: "blinded",
  expiresAt: { kind: "target_next_turn_end" },
};

const attackWith = (
  onHit: CreatureAttackRollMechanics["onHit"],
): CreatureAttackRollMechanics => ({
  attackAbility: "str",
  attackBonus: { kind: "literal", value: 5 },
  attackType: "melee",
  reachFeet: 5,
  onHit,
});

describe("Stat Block timed-condition-on-hit support", () => {
  test("the riders carry all that each condition prints", () => {
    const attack = attackWith([damage, damage, poisoned, blinded]);

    expect(statBlockAttackMechanicsSupport(attack)).toEqual({
      kind: "supported",
    });
    expect(supportedStatBlockAttackTimedConditionRiders(attack)).toEqual([
      {
        condition: "poisoned",
        expiresAt: "source_next_turn_start",
        preventsHitPointRegain: true,
      },
      { condition: "blinded", expiresAt: "target_next_turn_end" },
    ]);
  });

  test("a hit without one has no riders", () => {
    expect(
      supportedStatBlockAttackTimedConditionRiders(attackWith([damage])),
    ).toEqual([]);
  });

  test.each([
    ["before the damage", [poisoned, damage]],
    ["between damage", [damage, poisoned, damage]],
    ["beside a drain", [damage, drain, poisoned]],
    ["before a drain", [damage, poisoned, drain]],
    ["three times", [damage, poisoned, blinded, poisoned]],
  ] as const)("refuses a timed condition %s", (_place, onHit) => {
    expect(statBlockAttackMechanicsSupport(attackWith([...onHit])).kind).toBe(
      "unsupported",
    );
  });

  test("refuses a condition no attack gives until a turn, and one with no end", () => {
    for (const effect of [
      { ...poisoned, condition: "grappled" },
      { kind: "apply_condition", condition: "poisoned" },
    ] as const satisfies readonly HitEffect[]) {
      expect(
        statBlockAttackMechanicsSupport(attackWith([damage, effect])),
      ).toMatchObject({
        kind: "unsupported",
        issues: [{ kind: "unsupportedEffect", effectOrdinal: 2 }, {}],
      });
    }
  });
});
