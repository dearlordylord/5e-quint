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
/** The Otyugh's Bite, with this condition in its place. */
const untilLongRestSave = (condition: "poisoned" | "charmed"): HitEffect => ({
  kind: "apply_condition_until_long_rest_save",
  condition,
  savesAt: { kind: "target_finishes_long_rest" },
  ability: "con",
  dc: 15,
  onFail: {
    kind: "decrease_hit_point_maximum",
    hitPointMaximumDecrease: {
      kind: "fixed",
      expr: { dice: 1, dieSize: 10 },
      static: 5,
    },
    lastsUntil: "condition_ends",
  },
});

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

  test("a condition saved against at a Long Rest outlasts the battle", () => {
    const attack = attackWith([damage, untilLongRestSave("poisoned")]);

    expect(statBlockAttackMechanicsSupport(attack)).toEqual({
      kind: "supported",
    });
    expect(supportedStatBlockAttackTimedConditionRiders(attack)).toEqual([
      {
        condition: "poisoned",
        expiresAt: "after_battle",
        laterSave: {
          ability: "con",
          dc: 15,
          comes: { kind: "afterEachLongRest" },
          failureHitPointMaximumDecrease: { dice: 1, dieSize: 10 },
        },
      },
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
      untilLongRestSave("charmed"),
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
