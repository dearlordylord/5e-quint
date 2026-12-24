import { PositiveInteger } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";

import { statBlockAttackMechanicsSupport } from "./statblock-attack-execution-mechanics.ts";
import { supportedStatBlockAttackGrappleRiders } from "./statblock-attack-grapple-support.ts";

type HitEffect = CreatureAttackRollMechanics["onHit"][number];
type Grapple = Extract<HitEffect, { readonly kind: "grapple_target" }>;

const damage: HitEffect = {
  kind: "damage",
  damageType: "piercing",
  amount: { kind: "fixed", static: 5 },
};
const drain: HitEffect = { kind: "decrease_hit_point_maximum_by_damage_taken" };
const grapple: Grapple = {
  kind: "grapple_target",
  escapeDc: PositiveInteger(15),
  maxCreatureSize: "large",
  creatureLimit: PositiveInteger(2),
  conditionWhileGrappled: "restrained",
  barredProcedureOrdinal: 3,
  escapeCheckRollMode: "disadvantage",
};

const smothering: NonNullable<Grapple["smothering"]> = {
  replacesHitDamage: "attacker_may_choose",
  sourceAttacks: "cannot_repeat_this_attack",
  condition: "blinded",
  suffocating: true,
  turnStartDamage: {
    damageType: "bludgeoning",
    amount: {
      kind: "fixed",
      static: 10,
      expr: { dice: 2, dieSize: 6, flat: 3 },
    },
  },
  halvesDamageAndTargetTakesTheSame: true,
};

const attackWith = (
  onHit: CreatureAttackRollMechanics["onHit"],
): CreatureAttackRollMechanics => ({
  attackAbility: "str",
  attackBonus: { kind: "literal", value: 5 },
  attackType: "melee",
  reachFeet: 10,
  onHit,
});

describe("Stat Block grapple-on-hit support", () => {
  test("the rider carries all the grapple prints, at the attack's reach", () => {
    const attack = attackWith([damage, grapple]);

    expect(statBlockAttackMechanicsSupport(attack)).toEqual({
      kind: "supported",
    });
    expect(supportedStatBlockAttackGrappleRiders(attack)).toEqual([
      {
        escapeDc: 15,
        reachFeet: 10,
        targetSizePredicate: {
          kind: "targetCreatureSizeAtMost",
          maxCreatureSize: "large",
        },
        creatureLimit: 2,
        conditionWhileGrappled: "restrained",
        barredProcedureOrdinal: 3,
        escapeCheckRollMode: "disadvantage",
      },
    ]);
  });

  test("a plain grapple has none of the optional parts", () => {
    expect(
      supportedStatBlockAttackGrappleRiders(
        attackWith([
          damage,
          {
            kind: "grapple_target",
            escapeDc: PositiveInteger(20),
            creatureLimit: PositiveInteger(1),
          },
        ]),
      ),
    ).toEqual([{ escapeDc: 20, reachFeet: 10, creatureLimit: 1 }]);
  });

  test("a grapple can keep its target from teleporting, or smother it", () => {
    expect(
      supportedStatBlockAttackGrappleRiders(
        attackWith([
          damage,
          {
            kind: "grapple_target",
            escapeDc: PositiveInteger(20),
            creatureLimit: PositiveInteger(1),
            preventsTeleportation: true,
            smothering,
          },
        ]),
      ),
    ).toEqual([
      {
        escapeDc: 20,
        reachFeet: 10,
        creatureLimit: 1,
        preventsTeleportation: true,
        smothering: {
          condition: "blinded",
          turnStartDamage: {
            expr: { dice: 2, dieSize: 6, flat: 3 },
            damageType: "bludgeoning",
          },
        },
      },
    ]);
  });

  test("refuses smothering under another condition than Blinded", () => {
    expect(
      statBlockAttackMechanicsSupport(
        attackWith([
          damage,
          {
            ...grapple,
            smothering: { ...smothering, condition: "deafened" },
          },
        ]),
      ).kind,
    ).toBe("unsupported");
  });

  test.each([
    ["before the damage", [grapple, damage]],
    ["twice", [damage, grapple, grapple]],
    ["beside a drain", [damage, drain, grapple]],
  ] as const)("refuses a grapple %s", (_place, onHit) => {
    expect(statBlockAttackMechanicsSupport(attackWith([...onHit])).kind).toBe(
      "unsupported",
    );
  });

  test("refuses a grapple on a ranged attack, which has no reach to hold it at", () => {
    const { reachFeet: _reach, ...attack } = attackWith([damage, grapple]);

    expect(
      statBlockAttackMechanicsSupport({
        ...attack,
        attackType: "ranged",
        rangeFeet: { normal: 30, long: 60 },
      }).kind,
    ).toBe("unsupported");
  });

  test.each<readonly [string, HitEffect]>([
    ["holds part of a creature", { ...grapple, creatureLimit: 1.5 }],
    ["holds no creature", { ...grapple, creatureLimit: 0 }],
    [
      "bars an attack no section can number",
      { ...grapple, barredProcedureOrdinal: 0.5 },
    ],
  ])("refuses a grapple that %s", (_defect, malformed) => {
    expect(
      statBlockAttackMechanicsSupport(attackWith([damage, malformed])).kind,
    ).toBe("unsupported");
  });

  test("refuses a condition while Grappled that the battle can't apply", () => {
    expect(
      statBlockAttackMechanicsSupport(
        attackWith([
          damage,
          { ...grapple, conditionWhileGrappled: "poisoned" },
        ]),
      ),
    ).toMatchObject({
      kind: "unsupported",
      issues: [{ kind: "unsupportedEffect", effectOrdinal: 2 }, {}],
    });
  });
});
