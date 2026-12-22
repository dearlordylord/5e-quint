// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SAVING_THROW_ON_HIT
import { PositiveInteger } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";
import { supportedStatBlockAttackSavingThrowRiders } from "./statblock-attack-saving-throw-support.ts";

type HitEffect = CreatureAttackRollMechanics["onHit"][number];
type OnHit = CreatureAttackRollMechanics["onHit"];

const damage: HitEffect = {
  kind: "damage",
  damageType: "slashing",
  amount: { kind: "fixed", static: 4 },
};
const paralyzedOnFailure = {
  kind: "apply_condition",
  condition: "paralyzed",
  expiresAt: { kind: "target_next_turn_end" },
} as const;
const savingThrow: HitEffect = {
  kind: "target_saving_throw",
  ability: "con",
  dc: PositiveInteger(10),
  onFail: paralyzedOnFailure,
};
const ghoulsSavingThrow: HitEffect = {
  ...savingThrow,
  unaffectedCreatureTypes: ["undead"],
  elvesAreUnaffected: true,
};
const petrifying: HitEffect = {
  ...savingThrow,
  onFail: { ...paralyzedOnFailure, condition: "petrified" },
};
const alternative: HitEffect = {
  kind: "damage_with_alternative",
  damageType: "slashing",
  amount: { kind: "fixed", static: 4 },
  alternative: {
    when: { kind: "target_is_bloodied" },
    amount: { kind: "fixed", static: 7 },
  },
};

const RIDER = {
  ability: "con",
  dc: 10,
  onFailure: { condition: "paralyzed", expiresAt: "target_next_turn_end" },
};

const attackWith = (onHit: OnHit): CreatureAttackRollMechanics => ({
  attackAbility: "str",
  attackBonus: { kind: "literal", value: 5 },
  attackType: "melee",
  reachFeet: 5,
  onHit,
});

describe("Stat Block saving throw on a hit support", () => {
  test.each<readonly [string, OnHit, readonly object[]]>([
    ["no saving throw", [damage], []],
    ["one for any creature", [damage, savingThrow], [RIDER]],
    [
      "one that spares some creatures, after two damage types",
      [damage, damage, ghoulsSavingThrow],
      [
        {
          ...RIDER,
          unaffectedCreatureTypes: ["undead"],
          elvesAreUnaffected: true,
        },
      ],
    ],
  ])("reads %s", (_shape, onHit, riders) => {
    expect(statBlockAttackMechanicsSupport(attackWith(onHit))).toEqual({
      kind: "supported",
    });
    expect(
      supportedStatBlockAttackSavingThrowRiders(attackWith(onHit)),
    ).toEqual(riders);
  });

  test.each<readonly [string, OnHit]>([
    ["before the damage", [savingThrow, damage]],
    ["twice", [damage, savingThrow, savingThrow]],
    ["after another condition", [damage, paralyzedOnFailure, savingThrow]],
    ["after alternative damage", [alternative, savingThrow]],
    ["against a condition no hit gives", [damage, petrifying]],
  ])("refuses a saving throw %s", (_place, onHit) => {
    expect(
      supportedStatBlockAttackSavingThrowRiders(attackWith(onHit)),
    ).toBeNull();
    expect(statBlockAttackMechanicsSupport(attackWith(onHit)).kind).toBe(
      "unsupported",
    );
  });
});
