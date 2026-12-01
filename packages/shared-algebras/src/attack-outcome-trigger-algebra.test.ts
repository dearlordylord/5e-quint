// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER
// Mirrors proofs/rule-core/attack-outcome-trigger-core-examples.qnt.
import { describe, expect, test } from "vitest";

import {
  attackOutcomeFilterMatches,
  attackOutcomeTriggerFires,
  attackOutcomeTriggerFiresOnlyFor,
  type AttackOutcomeFacets,
  type AttackOutcomeFacts,
  type AttackOutcomeTrigger,
} from "./attack-outcome-trigger-algebra.ts";

const weaponAttackOnACreature: AttackOutcomeFacets = {
  attackSource: "weapon",
  target: "creature",
};

// Push, Sap and Topple: "If you hit a creature with this weapon".
const creatureWeaponHitTrigger: AttackOutcomeTrigger = {
  on: "attackHit",
  filter: { anyOf: [weaponAttackOnACreature] },
};

// Cleave: "If you hit a creature with a melee attack roll using this weapon".
const cleaveTrigger: AttackOutcomeTrigger = {
  on: "attackHit",
  filter: { anyOf: [{ ...weaponAttackOnACreature, attackRange: "melee" }] },
};

// Graze: "If your attack roll with this weapon misses a creature".
const grazeTrigger: AttackOutcomeTrigger = {
  on: "attackMissed",
  filter: { anyOf: [weaponAttackOnACreature] },
};

// Slow and Vex: "If you hit a creature with this weapon and deal damage".
const damagingWeaponHitTrigger: AttackOutcomeTrigger = {
  on: "attackDamageDealt",
  filter: { anyOf: [weaponAttackOnACreature] },
};

// Savage Attacker: "when you hit a target with a weapon".
const savageAttackerTrigger: AttackOutcomeTrigger = {
  on: "attackHit",
  filter: { anyOf: [{ attackSource: "weapon" }] },
};

const meleeWeaponAttackOnACreature: AttackOutcomeFacts = {
  attackSource: "weapon",
  attackRange: "melee",
  target: "creature",
};

describe("attack outcome trigger algebra", () => {
  test("a creature weapon hit fires only for a weapon hit on a creature", () => {
    const fires = (
      event: AttackOutcomeTrigger["on"],
      facts: AttackOutcomeFacts,
    ) => attackOutcomeTriggerFires(creatureWeaponHitTrigger, event, facts);

    expect(fires("attackHit", meleeWeaponAttackOnACreature)).toBe(true);
    expect(
      fires("attackHit", {
        ...meleeWeaponAttackOnACreature,
        attackRange: "ranged",
      }),
    ).toBe(true);
    expect(
      fires("attackHit", { ...meleeWeaponAttackOnACreature, target: "object" }),
    ).toBe(false);
    expect(
      fires("attackHit", {
        ...meleeWeaponAttackOnACreature,
        attackSource: "unarmedStrike",
      }),
    ).toBe(false);
    expect(fires("attackMissed", meleeWeaponAttackOnACreature)).toBe(false);
    expect(fires("attackDamageDealt", meleeWeaponAttackOnACreature)).toBe(
      false,
    );
  });

  // A thrown melee weapon makes a ranged attack roll, which isn't Cleave's
  // "melee attack roll".
  test("Cleave fires only for a melee attack roll", () => {
    expect(
      attackOutcomeTriggerFires(
        cleaveTrigger,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(cleaveTrigger, "attackHit", {
        ...meleeWeaponAttackOnACreature,
        attackRange: "ranged",
      }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(cleaveTrigger, "attackHit", {
        ...meleeWeaponAttackOnACreature,
        target: "object",
      }),
    ).toBe(false);
  });

  test("Graze and damaging hits fire at their own event", () => {
    expect(
      attackOutcomeTriggerFires(
        grazeTrigger,
        "attackMissed",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(
        grazeTrigger,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(grazeTrigger, "attackMissed", {
        ...meleeWeaponAttackOnACreature,
        target: "object",
      }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(
        damagingWeaponHitTrigger,
        "attackDamageDealt",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(
        damagingWeaponHitTrigger,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(false);
  });

  test("Savage Attacker fires for a weapon hit on any target", () => {
    expect(
      attackOutcomeTriggerFires(
        savageAttackerTrigger,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(savageAttackerTrigger, "attackHit", {
        ...meleeWeaponAttackOnACreature,
        target: "object",
      }),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(savageAttackerTrigger, "attackHit", {
        ...meleeWeaponAttackOnACreature,
        attackSource: "unarmedStrike",
      }),
    ).toBe(false);
  });

  test("an attack matches when it matches any alternative", () => {
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ attackSource: "unarmedStrike" }, weaponAttackOnACreature] },
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ attackSource: "unarmedStrike" }] },
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeFilterMatches({ anyOf: [{}] }, meleeWeaponAttackOnACreature),
    ).toBe(true);
  });

  // A mastery acts on the creature it attacked, at one point of the attack;
  // Cleave's second attack also needs a melee attack roll.
  test("a trigger fires only for a facet every alternative names", () => {
    const onACreature: AttackOutcomeFacets = { target: "creature" };

    expect(
      attackOutcomeTriggerFiresOnlyFor(
        creatureWeaponHitTrigger,
        "attackHit",
        onACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFiresOnlyFor(
        creatureWeaponHitTrigger,
        "attackMissed",
        onACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyFor(
        savageAttackerTrigger,
        "attackHit",
        onACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyFor(cleaveTrigger, "attackHit", {
        ...onACreature,
        attackRange: "melee",
      }),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFiresOnlyFor(creatureWeaponHitTrigger, "attackHit", {
        ...onACreature,
        attackRange: "melee",
      }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyFor(
        {
          on: "attackHit",
          filter: {
            anyOf: [
              weaponAttackOnACreature,
              { attackSource: "weapon", target: "object" },
            ],
          },
        },
        "attackHit",
        onACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyFor(savageAttackerTrigger, "attackHit", {}),
    ).toBe(true);
  });
});
