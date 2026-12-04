// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH529-WEAPON-MASTERY-VEX mastery_vex
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  unitLibrary,
  unitMechanicsVariant,
} from "../unit-profile-admission-catalog.test-support.ts";
import { battleUnitSupportProfilesForUnit } from "../unit-feature-support.ts";
import { admitWeaponMasteryProcedure } from "./weapon-mastery.ts";

const weaponAttackOnACreature = { attackSource: "weapon", target: "creature" };

// Each mastery's trigger, from its own text: Cleave "If you hit a creature with
// a melee attack roll using this weapon"; Graze "If your attack roll with this
// weapon misses a creature"; Push, Sap and Topple "If you hit a creature with
// this weapon"; Slow "If you hit a creature with this weapon and deal damage to
// it".
const canonicalMasteries = [
  [
    "mastery_cleave",
    {
      kind: "weaponMasteryCleave",
      trigger: {
        on: "attackHit",
        filter: {
          anyOf: [{ ...weaponAttackOnACreature, attackRange: "melee" }],
        },
      },
      // Cleave: "a second creature within 5 feet of the first that is also
      // within your reach ... don't add your ability modifier to that damage
      // unless that modifier is negative."
      followUpAttack: {
        weapon: "sameWeapon",
        attackRange: "melee",
        target: {
          kind: "differentCreatureNearFirstTarget",
          withinFeetOfFirstTarget: 5,
          alsoWithin: "yourReach",
          notAttackedThisTurn: false,
        },
        damageAbilityModifier: "negativeOnly",
      },
    },
  ],
  [
    "mastery_graze",
    {
      kind: "weaponMasteryGraze",
      trigger: {
        on: "attackMissed",
        filter: { anyOf: [weaponAttackOnACreature] },
      },
    },
  ],
  [
    "mastery_push",
    {
      kind: "weaponMasteryPush",
      trigger: {
        on: "attackHit",
        filter: { anyOf: [weaponAttackOnACreature] },
      },
    },
  ],
  [
    "mastery_sap",
    {
      kind: "weaponMasterySap",
      trigger: {
        on: "attackHit",
        filter: { anyOf: [weaponAttackOnACreature] },
      },
    },
  ],
  [
    "mastery_slow",
    {
      kind: "weaponMasterySlow",
      trigger: {
        on: "attackDamageDealt",
        filter: { anyOf: [weaponAttackOnACreature] },
      },
    },
  ],
  [
    "mastery_topple",
    {
      kind: "weaponMasteryTopple",
      trigger: {
        on: "attackHit",
        filter: { anyOf: [weaponAttackOnACreature] },
      },
    },
  ],
  [
    "mastery_vex",
    {
      kind: "weaponMasteryVex",
      trigger: {
        on: "attackDamageDealt",
        filter: { anyOf: [weaponAttackOnACreature] },
      },
    },
  ],
] as const;

const canonicalUnsupportedMasteries = ["mastery_nick"] as const;

describe("atomic Weapon Mastery procedure admission", () => {
  test.each(canonicalMasteries)(
    "%s projects source-free ready facts with exact whole-root evidence",
    (unitId, facts) => {
      const unit = unitLibrary.requireUnit(unitId);

      expect(admitWeaponMasteryProcedure(unit)).toEqual({
        tag: "admitted",
        procedure: {
          binding: "ready",
          facts,
          evidence: {
            consumed: [
              {
                family: "unit",
                nodes: [{ kind: "singleton", role: "recordMechanics" }],
              },
            ],
            unowned: [],
          },
        },
      });
    },
  );

  test.each(canonicalUnsupportedMasteries)(
    "%s remains represented but unsupported by Battle admission",
    (unitId) => {
      const unit = unitLibrary.requireUnit(unitId);

      expect(admitWeaponMasteryProcedure(unit)).toMatchObject({
        tag: "rejected",
        issues: [
          {
            procedure: "unrecognizedWeaponMastery",
          },
        ],
      });
    },
  );

  test.each(canonicalMasteries)(
    "%s admission is unchanged by synthetic authored identity",
    (unitId) => {
      const unit = unitLibrary.requireUnit(unitId);
      const renamed = decodeUnitRecordSync({
        ...unit,
        id: `synthetic_${unitId}`,
        name: `Synthetic ${unitId}`,
        provenance: { kind: "synthetic-test", section: unitId },
      });

      expect(admitWeaponMasteryProcedure(renamed)).toEqual(
        admitWeaponMasteryProcedure(unit),
      );
    },
  );

  test.each([
    ["mastery_push", { maxDistanceFeet: 5 }],
    ["mastery_sap", { count: 2 }],
    ["mastery_slow", { deltaFeet: -5 }],
    ["mastery_vex", { count: 2 }],
  ] as const)(
    "%s rejects malformed atomic mechanics",
    (unitId, effectPatch) => {
      const unit = unitLibrary.requireUnit(unitId);
      if (
        unit.kind !== "mastery" ||
        unit.mechanics.family !== "on_hit_trigger"
      ) {
        throw new Error("Expected a mastery record.");
      }
      const malformed = unitMechanicsVariant(unit, {
        id: `synthetic_malformed_${unitId}`,
        mechanics: {
          ...unit.mechanics,
          effect: { ...unit.mechanics.effect, ...effectPatch },
        },
      });

      expect(admitWeaponMasteryProcedure(malformed)).toMatchObject({
        tag: "rejected",
        issues: [
          {
            tag: "weaponMasteryProcedureAdmissionIssue",
            mechanicsPath: {
              family: "unit",
              nodes: [{ kind: "singleton", role: "recordMechanics" }],
            },
          },
        ],
      });
    },
  );

  test("rejects malformed Topple and Cleave nested effects", () => {
    const topple = unitLibrary.requireUnit("mastery_topple");
    const cleave = unitLibrary.requireUnit("mastery_cleave");
    if (
      topple.kind !== "mastery" ||
      topple.mechanics.family !== "on_hit_trigger" ||
      cleave.kind !== "mastery" ||
      cleave.mechanics.family !== "on_hit_trigger" ||
      cleave.mechanics.effect.kind !== "follow_up_attack"
    ) {
      throw new Error("Expected mastery records.");
    }
    const malformedTopple = unitMechanicsVariant(topple, {
      id: "synthetic_malformed_mastery_topple",
      mechanics: {
        ...topple.mechanics,
        effect: {
          ...topple.mechanics.effect,
          dc: { kind: "weapon_attack_dc", base: 7 },
        },
      },
    });
    const malformedCleave = unitMechanicsVariant(cleave, {
      id: "synthetic_malformed_mastery_cleave",
      mechanics: {
        ...cleave.mechanics,
        effect: {
          ...cleave.mechanics.effect,
          target: {
            ...cleave.mechanics.effect.target,
            alsoWithin: "weapon_range",
          },
        },
      },
    });

    expect(admitWeaponMasteryProcedure(malformedTopple).tag).toBe("rejected");
    expect(admitWeaponMasteryProcedure(malformedCleave).tag).toBe("rejected");
  });

  // Each mastery's effect acts on the creature the attack was made against,
  // at one point of the attack.
  test.each([
    {
      unitId: "mastery_sap",
      name: "fires at another point of the attack",
      trigger: {
        kind: "attack_outcome",
        on: "attack_missed",
        filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
      },
    },
    {
      unitId: "mastery_slow",
      name: "fires before damage is dealt",
      trigger: {
        kind: "attack_outcome",
        on: "attack_hit",
        filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
      },
    },
    {
      unitId: "mastery_push",
      name: "fires for an object target",
      trigger: {
        kind: "attack_outcome",
        on: "attack_hit",
        filter: { anyOf: [{ attackSource: "weapon" }] },
      },
    },
    {
      unitId: "mastery_cleave",
      name: "fires for a ranged attack roll",
      trigger: {
        kind: "attack_outcome",
        on: "attack_hit",
        filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
      },
    },
    {
      unitId: "mastery_graze",
      name: "fires for an object in one alternative",
      trigger: {
        kind: "attack_outcome",
        on: "attack_missed",
        filter: {
          anyOf: [
            { attackSource: "weapon", target: "creature" },
            { attackSource: "weapon", target: "object" },
          ],
        },
      },
    },
    {
      unitId: "mastery_graze",
      name: "fires on a hit",
      trigger: {
        kind: "attack_outcome",
        on: "attack_hit",
        filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
      },
    },
    {
      unitId: "mastery_vex",
      name: "restricts damage to melee attacks",
      trigger: {
        kind: "attack_outcome",
        on: "attack_damage_dealt",
        filter: {
          anyOf: [{ ...weaponAttackOnACreature, attackRange: "melee" }],
        },
      },
    },
  ] as const)("$unitId rejects a trigger that $name", ({ unitId, trigger }) => {
    const procedure = canonicalMasteries.find(([id]) => id === unitId)?.[1]
      .kind;
    const unit = unitLibrary.requireUnit(unitId);
    if (unit.kind !== "mastery") {
      throw new Error("Expected a mastery record.");
    }
    const malformed = unitMechanicsVariant(unit, {
      id: `synthetic_trigger_${unitId}`,
      mechanics: { ...unit.mechanics, trigger },
    });

    expect(admitWeaponMasteryProcedure(malformed)).toMatchObject({
      tag: "rejected",
      issues: [{ procedure }],
    });
  });

  test("rejects a mismatched Advantage mastery and an unknown mechanics family", () => {
    const sap = unitLibrary.requireUnit("mastery_sap");
    if (sap.kind !== "mastery" || sap.mechanics.family !== "on_hit_trigger") {
      throw new Error("Expected Sap mastery.");
    }
    const vexStyle = unitMechanicsVariant(sap, {
      id: "synthetic_vex_style_mastery",
      mechanics: {
        ...sap.mechanics,
        effect: { ...sap.mechanics.effect, mode: "advantage" },
      },
    });
    expect(admitWeaponMasteryProcedure(vexStyle)).toMatchObject({
      tag: "rejected",
    });
    const push = unitLibrary.requireUnit("mastery_push");
    const wrongFamily = unitMechanicsVariant(push, {
      id: "synthetic_mastery_wrong_family",
      mechanics: { family: "synthetic_mastery_family" },
    });
    expect(admitWeaponMasteryProcedure(wrongFamily)).toMatchObject({
      tag: "rejected",
    });
  });

  test.each(canonicalMasteries)(
    "%s feeds the existing aggregate exactly once",
    (unitId, facts) => {
      const aggregate = battleUnitSupportProfilesForUnit({
        unit: unitLibrary.requireUnit(unitId),
      });

      expect(
        Result.isSuccess(aggregate) ? aggregate.success : aggregate,
      ).toEqual([facts]);
    },
  );
});
