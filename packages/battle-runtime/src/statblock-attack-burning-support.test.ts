// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.BURNING_ON_HIT
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { supportedStatBlockAttackBurningRiders } from "./statblock-attack-burning-support.ts";
import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";

type OnHit = CreatureAttackRollMechanics["onHit"];
type HitEffect = OnHit[number];

const damage: HitEffect = {
  kind: "damage",
  damageType: "fire",
  amount: { kind: "fixed", static: 5 },
};
const burning: HitEffect = {
  kind: "start_burning",
  flammableObjects: "not_worn_or_carried",
};
const burningObject: HitEffect = {
  kind: "start_burning",
  creaturesAreUnaffected: true,
  flammableObjects: "not_worn_or_carried",
};
const poisoned: HitEffect = {
  kind: "apply_condition",
  condition: "poisoned",
  expiresAt: { kind: "source_next_turn_start" },
};

const attackWith = (onHit: OnHit): CreatureAttackRollMechanics => ({
  attackAbility: "dex",
  attackBonus: { kind: "literal", value: 5 },
  attackType: "melee",
  reachFeet: 5,
  onHit,
});

describe("Stat Block burning hit support", () => {
  test.each<readonly [string, OnHit, readonly object[]]>([
    ["no fire", [damage], []],
    [
      "a fire",
      [damage, burning],
      [{ flammableObjects: "not_worn_or_carried" }],
    ],
    [
      "a fire for objects only",
      [damage, burningObject],
      [
        {
          creaturesAreUnaffected: true,
          flammableObjects: "not_worn_or_carried",
        },
      ],
    ],
  ])("reads %s", (_shape, onHit, riders) => {
    expect(supportedStatBlockAttackBurningRiders(attackWith(onHit))).toEqual(
      riders,
    );
    expect(statBlockAttackMechanicsSupport(attackWith(onHit))).toEqual({
      kind: "supported",
    });
  });

  test.each<readonly [string, OnHit]>([
    ["before the damage", [burning, damage]],
    ["beside a condition", [damage, poisoned, burning]],
  ])("refuses a fire %s", (_place, onHit) => {
    expect(supportedStatBlockAttackBurningRiders(attackWith(onHit))).toBeNull();
    expect(statBlockAttackMechanicsSupport(attackWith(onHit)).kind).toBe(
      "unsupported",
    );
  });
});
