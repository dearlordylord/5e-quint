import { PositiveInteger } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { supportedStatBlockAttackDamage } from "./statblock-attack-damage-support.ts";
import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";

type HitEffect = CreatureAttackRollMechanics["onHit"][number];

const bites = {
  kind: "damage_with_alternative",
  damageType: "piercing",
  amount: { kind: "fixed", static: 5 },
  alternative: {
    when: { kind: "source_is_bloodied" },
    amount: { kind: "fixed", expr: { dice: 1, dieSize: 4 }, static: 2 },
  },
} as const satisfies HitEffect;
const poison: HitEffect = {
  kind: "damage",
  damageType: "poison",
  amount: { kind: "fixed", static: 10 },
};
const prone: HitEffect = {
  kind: "apply_condition_if_target_size_at_most",
  condition: "prone",
  maxCreatureSize: "medium",
};
const advantageBonus: HitEffect = {
  kind: "conditional_bonus_damage",
  when: { kind: "attack_roll_had_advantage" },
  damageType: "piercing",
  amount: { kind: "fixed", static: 2 },
};
const straightMovementRider: HitEffect = {
  kind: "straight_movement_rider",
  minimumMovementFeet: PositiveInteger(20),
  maxCreatureSize: "large",
  condition: "prone",
};

const supportOf = (onHit: CreatureAttackRollMechanics["onHit"]) =>
  statBlockAttackMechanicsSupport({
    attackAbility: "dex",
    attackBonus: { kind: "literal", value: 4 },
    attackType: "melee",
    reachFeet: 5,
    onHit,
  }).kind;

describe("Stat Block alternative damage support", () => {
  test("reads the alternative beside the damage it replaces and any other damage", () => {
    expect(supportedStatBlockAttackDamage({ onHit: [bites, poison] })).toEqual({
      baseComponents: [
        {
          componentRef: { kind: "baseDamageComponent", ordinal: 1 },
          damageType: "piercing",
          static: 5,
        },
        {
          componentRef: { kind: "baseDamageComponent", ordinal: 2 },
          damageType: "poison",
          static: 10,
        },
      ],
      alternative: {
        when: { kind: "sourceIsBloodied" },
        component: {
          componentRef: { kind: "alternativeDamageComponent" },
          damageType: "piercing",
          expr: { dice: 1, dieSize: 4 },
          static: 2,
        },
      },
    });
  });

  test.each([
    ["alone", [bites]],
    ["before other damage", [bites, poison]],
    ["before a size-gated condition", [bites, prone]],
  ] as const)("runs an alternative %s", (_place, onHit) => {
    expect(supportOf([...onHit])).toBe("supported");
  });

  test.each([
    ["after other damage", [poison, bites]],
    ["twice", [bites, bites]],
    ["beside an Advantage bonus", [bites, advantageBonus]],
    ["beside a straight-movement rider", [bites, straightMovementRider]],
  ] as const)("refuses an alternative %s", (_place, onHit) => {
    expect(supportOf([...onHit])).toBe("unsupported");
  });
});
