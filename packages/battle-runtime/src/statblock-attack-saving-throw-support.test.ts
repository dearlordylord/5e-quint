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
/** The Cockatrice's Petrifying Bite, with these conditions in their places. */
const untilRepeatedSave = (
  first: "restrained" | "paralyzed",
  second: "petrified" | "stunned",
  hours = 24,
): HitEffect => ({
  ...savingThrow,
  onFail: {
    kind: "apply_condition_until_repeated_save",
    condition: first,
    repeatsSaveAt: { kind: "target_next_turn_end" },
    onSecondFailure: {
      condition: second,
      duration: { unit: "hour", amount: hours },
    },
  },
});
/** The Pit Fiend's Bite, with this condition in its place. */
const untilEndTurnSave = (
  condition: "poisoned" | "charmed",
  minutes = 1,
): HitEffect => ({
  ...savingThrow,
  onFail: {
    kind: "apply_condition_until_end_turn_save",
    condition,
    repeatsSaveAt: { kind: "target_each_turn_end" },
    duration: { unit: "minute", amount: minutes },
    whileAffected: {
      preventsHitPointRegain: true,
      turnStartDamage: {
        damageType: "poison",
        amount: { kind: "fixed", expr: { dice: 6, dieSize: 6 }, static: 21 },
      },
    },
  },
});
/** The Death Dog's Bite, with this condition in its place. */
const untilTimedSave = (
  condition: "poisoned" | "charmed",
  hours = 24,
): HitEffect => ({
  ...savingThrow,
  onFail: {
    kind: "apply_condition_until_timed_save",
    condition,
    repeatsSaveEvery: { unit: "hour", amount: hours },
    whileAffected: { longRestKeepsHitPointMaximumReduced: true },
    onSubsequentFailure: {
      hitPointMaximumDecrease: {
        kind: "fixed",
        expr: { dice: 1, dieSize: 10 },
        static: 5,
      },
    },
  },
});
/** The Bearded Devil's Infernal Glaive. */
const infernalWound = (minutes = 1): HitEffect => ({
  ...savingThrow,
  onFail: {
    kind: "receive_wound",
    wound: "infernal",
    onePerCreature: true,
    duration: { unit: "minute", amount: minutes },
    turnStartHitPointLoss: {
      kind: "fixed",
      expr: { dice: PositiveInteger(1), dieSize: 10 },
      static: PositiveInteger(5),
    },
    closesOnSpellHealing: true,
    stanch: {
      cost: "action",
      actor: "target_or_creature_within_5_feet",
      ability: "wis",
      skill: "medicine",
      dc: PositiveInteger(12),
    },
  },
});
/** The Homunculus's Bite, with these conditions in their places. */
const worseByFive = (
  lasting: "poisoned" | "charmed",
  dependent: "unconscious" | "blinded",
  minutes = 1,
): HitEffect => ({
  ...savingThrow,
  onFailByFiveOrMore: {
    kind: "apply_condition_for_duration",
    condition: lasting,
    duration: { unit: "minute", amount: minutes },
    whileAffected: { condition: dependent, endsEarlyOn: "any_damage" },
  },
});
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
  onFailure: {
    kind: "timedCondition",
    timedCondition: {
      condition: "paralyzed",
      expiresAt: "target_next_turn_end",
    },
  },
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
    [
      "one with a second failure",
      [damage, untilRepeatedSave("restrained", "petrified")],
      [
        {
          ...RIDER,
          onFailure: {
            kind: "conditionUntilRepeatedSave",
            condition: "restrained",
            secondFailure: { condition: "petrified", durationTicks: 14_400 },
          },
        },
      ],
    ],
    [
      "one the target repeats each turn, with damage each turn",
      [damage, untilEndTurnSave("poisoned")],
      [
        {
          ...RIDER,
          onFailure: {
            kind: "conditionUntilEndTurnSave",
            condition: "poisoned",
            durationTicks: 10,
            preventsHitPointRegain: true,
            turnStartDamage: {
              expr: { dice: 6, dieSize: 6 },
              damageType: "poison",
            },
          },
        },
      ],
    ],
    [
      "one the target repeats after the battle",
      [damage, untilTimedSave("poisoned")],
      [
        {
          ...RIDER,
          onFailure: {
            kind: "timedCondition",
            timedCondition: {
              condition: "poisoned",
              expiresAt: "after_battle",
              laterSave: {
                ability: RIDER.ability,
                dc: RIDER.dc,
                comes: { kind: "every", amount: 24, unit: "hour" },
                failureHitPointMaximumDecrease: { dice: 1, dieSize: 10 },
              },
            },
          },
        },
      ],
    ],
    [
      "one against a wound",
      [damage, infernalWound()],
      [
        {
          ...RIDER,
          onFailure: {
            kind: "wound",
            woundKind: "infernal",
            durationTicks: 10,
            turnStartHitPointLoss: { dice: 1, dieSize: 10 },
            stanchCheck: { ability: "wis", skill: "medicine", dc: 12 },
          },
        },
      ],
    ],
    [
      "one with a worse failure by 5 or more",
      [damage, worseByFive("poisoned", "unconscious")],
      [
        {
          ...RIDER,
          onFailureByFiveOrMore: {
            kind: "conditionForDuration",
            condition: "poisoned",
            durationTicks: 10,
            conditionUntilDamage: "unconscious",
          },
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
    [
      "against another first condition",
      [damage, untilRepeatedSave("paralyzed", "petrified")],
    ],
    [
      "against another second condition",
      [damage, untilRepeatedSave("restrained", "stunned")],
    ],
    [
      "against another condition that it repeats each turn",
      [damage, untilEndTurnSave("charmed")],
    ],
    [
      "against another condition that outlasts the battle",
      [damage, untilTimedSave("charmed")],
    ],
    [
      "against a condition that it repeats every half hour",
      [damage, untilTimedSave("poisoned", 0.5)],
    ],
    [
      "against another lasting condition",
      [damage, worseByFive("charmed", "unconscious")],
    ],
    [
      "against another dependent condition",
      [damage, worseByFive("poisoned", "blinded")],
    ],
    [
      "against a second condition for half an hour",
      [damage, untilRepeatedSave("restrained", "petrified", 0.5)],
    ],
    [
      "against a condition that it repeats for no time",
      [damage, untilEndTurnSave("poisoned", 0)],
    ],
    ["against a wound for half a minute", [damage, infernalWound(0.5)]],
    [
      "against a lasting condition for less than no time",
      [damage, worseByFive("poisoned", "unconscious", -1)],
    ],
  ])("refuses a saving throw %s", (_place, onHit) => {
    expect(
      supportedStatBlockAttackSavingThrowRiders(attackWith(onHit)),
    ).toBeNull();
    expect(statBlockAttackMechanicsSupport(attackWith(onHit)).kind).toBe(
      "unsupported",
    );
  });
});
