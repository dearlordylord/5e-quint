// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.ATTACH_ON_HIT
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { supportedStatBlockAttackAttachRiders } from "./statblock-attack-attachment-support.ts";
import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";

type OnHit = CreatureAttackRollMechanics["onHit"];
type HitEffect = OnHit[number];
type AttachEffect = Extract<HitEffect, { readonly kind: "attach_to_target" }>;

const damage: HitEffect = {
  kind: "damage",
  damageType: "piercing",
  amount: { kind: "fixed", static: 5 },
};
const attach: AttachEffect = {
  kind: "attach_to_target",
  whileAttached: { sourceAttacks: "cannot_repeat_this_attack" },
  detach: { sourceMovementFeet: 5, action: { actor: "target" } },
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

describe("Stat Block attaching hit support", () => {
  test.each<readonly [string, OnHit, readonly object[]]>([
    ["no attachment", [damage], []],
    [
      "one with the fewest facts",
      [damage, attach],
      [
        {
          sourceAttacks: "cannot_repeat_this_attack",
          detach: { sourceMovementFeet: 5, actionBy: "target" },
        },
      ],
    ],
    [
      "one with a size limit and a check",
      [
        damage,
        {
          ...attach,
          maxCreatureSize: "large",
          detach: {
            sourceMovementFeet: 5,
            action: {
              actor: "target",
              check: { ability: "str", skill: "athletics", dc: 14 },
            },
          },
        },
      ],
      [
        {
          sourceAttacks: "cannot_repeat_this_attack",
          targetSizePredicate: {
            kind: "targetCreatureSizeAtMost",
            maxCreatureSize: "large",
          },
          detach: {
            sourceMovementFeet: 5,
            actionBy: "target",
            check: { ability: "str", skill: "athletics", dc: 14 },
          },
        },
      ],
    ],
  ])("reads %s", (_shape, onHit, riders) => {
    expect(supportedStatBlockAttackAttachRiders(attackWith(onHit))).toEqual(
      riders,
    );
    expect(statBlockAttackMechanicsSupport(attackWith(onHit))).toEqual({
      kind: "supported",
    });
  });

  test.each<readonly [string, OnHit]>([
    ["before the damage", [attach, damage]],
    ["beside a condition", [damage, poisoned, attach]],
    [
      "that gives a condition other than Blinded",
      [
        damage,
        {
          ...attach,
          whileAttached: {
            ...attach.whileAttached,
            targetCondition: "poisoned",
          },
        },
      ],
    ],
  ])("refuses an attachment %s", (_place, onHit) => {
    expect(supportedStatBlockAttackAttachRiders(attackWith(onHit))).toBeNull();
    expect(statBlockAttackMechanicsSupport(attackWith(onHit)).kind).toBe(
      "unsupported",
    );
  });
});
