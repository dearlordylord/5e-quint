// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SHORT_LIVED_EFFECT_ON_HIT
import { PositiveInteger } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";
import { supportedStatBlockAttackLimitRiders } from "./statblock-attack-limit-support.ts";

type OnHit = CreatureAttackRollMechanics["onHit"];
type HitEffect = OnHit[number];

const damage: HitEffect = {
  kind: "damage",
  damageType: "force",
  amount: { kind: "fixed", static: 5 },
};
const noReactions: HitEffect = {
  kind: "prevent_reactions",
  expiresAt: { kind: "source_next_turn_start" },
};
const slower: HitEffect = {
  kind: "decrease_speed",
  feet: PositiveInteger(10),
  expiresAt: { kind: "target_next_turn_end" },
};
const webbed: HitEffect = {
  kind: "reduce_speed_to_zero",
  expiresAt: { kind: "source_next_turn_start" },
};
const poisoned: HitEffect = {
  kind: "apply_condition",
  condition: "poisoned",
  expiresAt: { kind: "source_next_turn_start" },
};

const attackWith = (onHit: OnHit): CreatureAttackRollMechanics => ({
  attackAbility: "str",
  attackBonus: { kind: "literal", value: 5 },
  attackType: "melee",
  reachFeet: 5,
  onHit,
});

describe("Stat Block hit limit support", () => {
  test.each<readonly [string, OnHit, readonly object[]]>([
    ["no limit", [damage], []],
    [
      "no Reactions",
      [damage, damage, noReactions],
      [{ kind: "reactionsPrevented", expiresAt: "source_next_turn_start" }],
    ],
    [
      "a Speed decrease",
      [damage, slower],
      [
        {
          kind: "speedDecreased",
          feet: 10,
          expiresAt: "target_next_turn_end",
        },
      ],
    ],
    [
      "Speed 0",
      [damage, webbed],
      [{ kind: "speedReducedToZero", expiresAt: "source_next_turn_start" }],
    ],
  ])("reads %s", (_shape, onHit, riders) => {
    expect(supportedStatBlockAttackLimitRiders(attackWith(onHit))).toEqual(
      riders,
    );
    expect(statBlockAttackMechanicsSupport(attackWith(onHit))).toEqual({
      kind: "supported",
    });
  });

  test.each<readonly [string, OnHit]>([
    ["before the damage", [slower, damage]],
    ["beside another limit", [damage, noReactions, slower]],
    ["beside a condition", [damage, poisoned, noReactions]],
  ])("refuses a limit %s", (_place, onHit) => {
    expect(supportedStatBlockAttackLimitRiders(attackWith(onHit))).toBeNull();
    expect(statBlockAttackMechanicsSupport(attackWith(onHit)).kind).toBe(
      "unsupported",
    );
  });
});
