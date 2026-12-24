import { PositiveInteger } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { supportedStatBlockAttackDamage } from "./statblock-attack-damage-support.ts";
import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";
import {
  statBlockAttackStraightMovementRider,
  supportedStatBlockAttackStraightMovementRiderEffects,
} from "./statblock-attack-straight-movement-support.ts";

type HitEffect = CreatureAttackRollMechanics["onHit"][number];
type StraightMovementRider = Extract<
  HitEffect,
  { readonly kind: "straight_movement_rider" }
>;

const damage: HitEffect = {
  kind: "damage",
  damageType: "piercing",
  amount: { kind: "fixed", static: 5 },
};
const advantageBonus: HitEffect = {
  kind: "conditional_bonus_damage",
  when: { kind: "attack_roll_had_advantage" },
  damageType: "piercing",
  amount: { kind: "fixed", static: 2 },
};
const drain: HitEffect = { kind: "decrease_hit_point_maximum_by_damage_taken" };
const rider: StraightMovementRider = {
  kind: "straight_movement_rider",
  minimumMovementFeet: PositiveInteger(20),
  maxCreatureSize: "large",
  condition: "prone",
  extraDamage: { damageType: "fire", amount: { kind: "fixed", static: 3 } },
};
const { extraDamage: _extraDamage, ...proneOnlyRider } = rider;

const attackWith = (
  onHit: CreatureAttackRollMechanics["onHit"],
): CreatureAttackRollMechanics => ({
  attackAbility: "str",
  attackBonus: { kind: "literal", value: 5 },
  attackType: "melee",
  reachFeet: 5,
  onHit,
});

describe("Stat Block straight-movement rider support", () => {
  test("runs one rider after the hit's base damage, with or without extra damage", () => {
    for (const effect of [rider, proneOnlyRider]) {
      expect(
        statBlockAttackMechanicsSupport(attackWith([damage, effect])),
      ).toEqual({ kind: "supported" });
    }
  });

  test("the extra damage keeps its own type, and a rider without it adds none", () => {
    expect(
      supportedStatBlockAttackDamage({ onHit: [damage, rider] })
        ?.straightMovementBonus,
    ).toEqual({
      componentRef: { kind: "straightMovementBonusDamageComponent" },
      damageType: "fire",
      static: 3,
    });
    expect(
      supportedStatBlockAttackDamage({ onHit: [damage, proneOnlyRider] }),
    ).not.toHaveProperty("straightMovementBonus");
  });

  test("the rider keeps the attack its hit grants, and names none without one", () => {
    const optionRider = (effect: StraightMovementRider) =>
      supportedStatBlockAttackStraightMovementRiderEffects({
        onHit: [damage, effect],
      })?.map(statBlockAttackStraightMovementRider);
    const carried = {
      minimumMovementFeet: 20,
      targetSizePredicate: {
        kind: "targetCreatureSizeAtMost",
        maxCreatureSize: "large",
      },
      condition: "prone",
    };

    expect(optionRider(proneOnlyRider)).toEqual([carried]);
    expect(
      optionRider({ ...proneOnlyRider, grantedAttackProcedureOrdinal: 1 }),
    ).toEqual([{ ...carried, grantedAttackProcedureOrdinal: 1 }]);
  });

  test.each([
    ["before the damage", [rider, damage]],
    ["twice", [damage, rider, rider]],
    ["beside a drain", [damage, drain, rider]],
    ["beside an Advantage bonus", [damage, advantageBonus, rider]],
  ] as const)("refuses a rider %s", (_place, onHit) => {
    expect(statBlockAttackMechanicsSupport(attackWith([...onHit])).kind).toBe(
      "unsupported",
    );
  });

  test.each([0.5, 0, -1])(
    "refuses a rider that grants an attack no section can number (%d)",
    (grantedAttackProcedureOrdinal) => {
      expect(
        statBlockAttackMechanicsSupport(
          attackWith([
            damage,
            { ...proneOnlyRider, grantedAttackProcedureOrdinal },
          ]),
        ).kind,
      ).toBe("unsupported");
    },
  );

  test("refuses another condition and names the effect", () => {
    expect(
      statBlockAttackMechanicsSupport(
        attackWith([damage, { ...rider, condition: "stunned" }]),
      ),
    ).toMatchObject({
      kind: "unsupported",
      issues: [{ kind: "unsupportedEffect", effectOrdinal: 2 }, {}],
    });
  });
});
