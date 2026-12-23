// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
import { PositiveInteger } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";
import { supportedStatBlockAttackMovementAndNextAttackRiders } from "./statblock-attack-forced-movement-support.ts";

type HitEffect = CreatureAttackRollMechanics["onHit"][number];

const damage: HitEffect = {
  kind: "damage",
  damageType: "bludgeoning",
  amount: { kind: "fixed", static: 5 },
};
const push: HitEffect = {
  kind: "forced_movement",
  direction: "straight_away_from_source",
  distance: { kind: "up_to", feet: PositiveInteger(15) },
};
const pull: HitEffect = {
  kind: "forced_movement",
  direction: "straight_toward_source",
  distance: { kind: "exactly", feet: PositiveInteger(5) },
  maxCreatureSize: "medium",
};
const nextAttackRoll: HitEffect = {
  kind: "next_attack_roll_disadvantage",
  expiresAt: { kind: "target_next_turn_end" },
};
const advantageAgainstTarget: HitEffect = {
  kind: "next_attack_roll_advantage",
  appliesTo: "rolls_against_target",
  expiresAt: { kind: "source_next_turn_start" },
};
const advantageForAttacker: HitEffect = {
  kind: "next_attack_roll_advantage",
  appliesTo: "rolls_by_source",
  expiresAt: { kind: "current_turn_end" },
};
const prone: HitEffect = {
  kind: "apply_condition_if_target_size_at_most",
  condition: "prone",
  maxCreatureSize: "medium",
};
const drain: HitEffect = { kind: "decrease_hit_point_maximum_by_damage_taken" };
const alternative: HitEffect = {
  kind: "damage_with_alternative",
  damageType: "bludgeoning",
  amount: { kind: "fixed", static: 5 },
  alternative: {
    when: { kind: "target_is_bloodied" },
    amount: { kind: "fixed", static: 7 },
  },
};

const PUSH_RIDER = {
  direction: "awayFromAttacker",
  distance: { kind: "upTo", feet: 15 },
};
const PULL_RIDER = {
  direction: "towardAttacker",
  distance: { kind: "exactly", feet: 5 },
  targetSizePredicate: {
    kind: "targetCreatureSizeAtMost",
    maxCreatureSize: "medium",
  },
};
const NEXT_ATTACK_ROLL_RIDER = {
  mode: "disadvantage",
  rolls: "byTarget",
  expiresAt: "target_next_turn_end",
};

type OnHit = CreatureAttackRollMechanics["onHit"];

const attackWith = (onHit: OnHit): CreatureAttackRollMechanics => ({
  attackAbility: "str",
  attackBonus: { kind: "literal", value: 5 },
  attackType: "melee",
  reachFeet: 5,
  onHit,
});

describe("Stat Block push, pull and next-attack-roll support", () => {
  test.each<readonly [string, OnHit, object]>([
    ["no such rider", [damage], {}],
    ["a push", [damage, push], { forcedMovementRider: PUSH_RIDER }],
    [
      "a pull after two damage types",
      [damage, damage, pull],
      { forcedMovementRider: PULL_RIDER },
    ],
    [
      "a push, then Disadvantage",
      [damage, push, nextAttackRoll],
      {
        forcedMovementRider: PUSH_RIDER,
        nextAttackRollRider: NEXT_ATTACK_ROLL_RIDER,
      },
    ],
    [
      "Disadvantage alone",
      [damage, nextAttackRoll],
      { nextAttackRollRider: NEXT_ATTACK_ROLL_RIDER },
    ],
    [
      "Advantage against the target",
      [damage, advantageAgainstTarget],
      {
        nextAttackRollRider: {
          mode: "advantage",
          rolls: "againstTarget",
          expiresAt: "source_next_turn_start",
        },
      },
    ],
    [
      "Advantage for the attacker",
      [damage, advantageForAttacker],
      {
        nextAttackRollRider: {
          mode: "advantage",
          rolls: "byAttacker",
          expiresAt: "current_turn_end",
        },
      },
    ],
    [
      "a pull, then Prone",
      [damage, pull, prone],
      { forcedMovementRider: PULL_RIDER },
    ],
  ])("reads %s", (_shape, onHit, riders) => {
    expect(statBlockAttackMechanicsSupport(attackWith(onHit))).toEqual({
      kind: "supported",
    });
    expect(
      supportedStatBlockAttackMovementAndNextAttackRiders(attackWith(onHit)),
    ).toEqual(riders);
  });

  test.each<readonly [string, OnHit]>([
    ["before the damage", [push, damage]],
    ["twice", [damage, push, pull]],
    ["after the condition", [damage, prone, pull]],
    ["after the Disadvantage", [damage, nextAttackRoll, push]],
    ["beside a drain", [damage, drain, push]],
    ["after alternative damage", [alternative, push]],
    ["before Advantage", [damage, push, advantageAgainstTarget]],
  ])("refuses a push or pull %s", (_place, onHit) => {
    expect(
      supportedStatBlockAttackMovementAndNextAttackRiders(attackWith(onHit)),
    ).toBeNull();
    expect(statBlockAttackMechanicsSupport(attackWith(onHit)).kind).toBe(
      "unsupported",
    );
  });
});
