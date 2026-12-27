// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER
// Mirrors proofs/rule-core/attack-outcome-trigger-core-examples.qnt.
import { describe, expect, expectTypeOf, test } from "vitest";

import {
  attackOutcomeFilterMatches,
  attackOutcomeTriggerFires,
  attackOutcomeTriggerFiresForEveryAttack,
  attackOutcomeTriggerFiresOnlyFor,
  attackOutcomeTriggerFiresOnlyForAnyOf,
  type AttackOutcomeFacets,
  type AttackOutcomeFacts,
  type AttackOutcomeTrigger,
  type AttackWeaponFacts,
} from "./attack-outcome-trigger-algebra.ts";

test("weapon facets constrain only compatible attack sources", () => {
  expectTypeOf<{
    attackSource: "unarmedStrike";
    weaponCategory: "simple";
  }>().not.toExtend<AttackOutcomeFacets>();
  expectTypeOf<{ weaponCategory: "simple" }>().toExtend<AttackOutcomeFacets>();
});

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

const longsword: AttackWeaponFacts = {
  category: "martial",
  usage: "melee",
  properties: ["versatile"],
};

const meleeWeaponAttackOnACreature: AttackOutcomeFacts = {
  attackSource: "weapon",
  weapon: longsword,
  weaponMastery: "usable",
  attackRange: "melee",
  target: "creature",
  attackAbility: "str",
  turn: "attackersTurn",
  grantedBy: "attackAction",
};

const unarmedStrikeOnACreature: AttackOutcomeFacts = {
  attackSource: "unarmedStrike",
  attackRange: "melee",
  target: "creature",
  attackAbility: "dex",
  turn: "attackersTurn",
  grantedBy: "attackAction",
};

// Stunning Strike: "when you hit a creature with a Monk weapon or an Unarmed
// Strike"; Martial Arts: Monk weapons are "Simple Melee weapons" and "Martial
// Melee weapons that have the Light property".
const monkWeaponOrUnarmedStrikeOnACreature: readonly [
  AttackOutcomeFacets,
  ...AttackOutcomeFacets[],
] = [
  { attackSource: "unarmedStrike", target: "creature" },
  { weaponCategory: "simple", weaponUsage: "melee", target: "creature" },
  {
    weaponCategory: "martial",
    weaponUsage: "melee",
    weaponProperties: ["light"],
    target: "creature",
  },
];
const stunningStrikeTrigger: AttackOutcomeTrigger = {
  on: "attackHit",
  filter: { anyOf: monkWeaponOrUnarmedStrikeOnACreature },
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
    expect(fires("attackHit", unarmedStrikeOnACreature)).toBe(false);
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
      attackOutcomeTriggerFires(
        savageAttackerTrigger,
        "attackHit",
        unarmedStrikeOnACreature,
      ),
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

  // Remarkable Athlete: "immediately after you score a Critical Hit".
  test("a critical hit trigger fires only at the critical hit", () => {
    const remarkableAthlete: AttackOutcomeTrigger = {
      on: "criticalHit",
      filter: { anyOf: [{}] },
    };

    expect(
      attackOutcomeTriggerFires(
        remarkableAthlete,
        "criticalHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(
        remarkableAthlete,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(false);
  });

  // Brutal Strike: "one Strength-based attack roll of your choice on your
  // turn"; Tactical Master: "When you attack with a weapon whose mastery
  // property you can use".
  test("ability, turn and weapon mastery facets read the attack", () => {
    const brutalStrike: AttackOutcomeTrigger = {
      on: "attackHit",
      filter: { anyOf: [{ attackAbility: "str", turn: "attackersTurn" }] },
    };
    const tacticalMaster: AttackOutcomeTrigger = {
      on: "attackMade",
      filter: { anyOf: [{ attackSource: "weapon", weaponMastery: "usable" }] },
    };

    expect(
      attackOutcomeTriggerFires(
        brutalStrike,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(brutalStrike, "attackHit", {
        ...meleeWeaponAttackOnACreature,
        attackAbility: "dex",
      }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(brutalStrike, "attackHit", {
        ...meleeWeaponAttackOnACreature,
        turn: "anotherTurn",
      }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(
        tacticalMaster,
        "attackMade",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(tacticalMaster, "attackMade", {
        ...meleeWeaponAttackOnACreature,
        weaponMastery: "none",
      }),
    ).toBe(false);
  });

  test("a usable mastery filter excludes an Unarmed Strike in the Attack action", () => {
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ weaponMastery: "usable" }] },
        unarmedStrikeOnACreature,
      ),
    ).toBe(false);
  });

  // Alter Self's Natural Weapons use the spellcasting ability, whichever it
  // is, so a Strength-based filter doesn't match them.
  test("a spellcasting ability attack isn't a Strength-based attack", () => {
    const brutalStrike: AttackOutcomeTrigger = {
      on: "attackHit",
      filter: { anyOf: [{ attackAbility: "str", turn: "attackersTurn" }] },
    };

    expect(
      attackOutcomeTriggerFires(brutalStrike, "attackHit", {
        ...unarmedStrikeOnACreature,
        attackAbility: "spellcasting",
      }),
    ).toBe(false);
  });

  // Remarkable Athlete and Peerless Aim act on any attack, a spell attack too.
  test("fires for every attack only with an alternative that names no facet", () => {
    const peerlessAim: AttackOutcomeTrigger = {
      on: "attackMissed",
      filter: { anyOf: [{}] },
    };

    expect(
      attackOutcomeTriggerFiresForEveryAttack(peerlessAim, "attackMissed"),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFiresForEveryAttack(peerlessAim, "attackHit"),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresForEveryAttack(
        savageAttackerTrigger,
        "attackHit",
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresForEveryAttack(
        {
          on: "attackHit",
          filter: { anyOf: [weaponAttackOnACreature, {}] },
        },
        "attackHit",
      ),
    ).toBe(true);
  });

  test("weapon facets read the weapon the attack is made with", () => {
    const thrownDagger: AttackOutcomeFacts = {
      ...meleeWeaponAttackOnACreature,
      attackRange: "ranged",
      weapon: {
        category: "simple",
        usage: "melee",
        properties: ["finesse", "light", "thrown"],
      },
    };
    const shortsword: AttackOutcomeFacts = {
      ...meleeWeaponAttackOnACreature,
      weapon: {
        category: "martial",
        usage: "melee",
        properties: ["finesse", "light", "versatile"],
      },
    };

    // A thrown dagger is still a Simple Melee weapon.
    expect(
      attackOutcomeTriggerFires(
        stunningStrikeTrigger,
        "attackHit",
        thrownDagger,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(stunningStrikeTrigger, "attackHit", shortsword),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(
        stunningStrikeTrigger,
        "attackHit",
        unarmedStrikeOnACreature,
      ),
    ).toBe(true);
    // A longsword is a Martial weapon without the Light property.
    expect(
      attackOutcomeTriggerFires(
        stunningStrikeTrigger,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(stunningStrikeTrigger, "attackHit", {
        ...thrownDagger,
        weapon: {
          category: "simple",
          usage: "ranged",
          properties: [],
        },
      }),
    ).toBe(false);
    // An Unarmed Strike has no weapon, so no weapon facet matches it.
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ weaponCategory: "simple" }] },
        unarmedStrikeOnACreature,
      ),
    ).toBe(false);
  });

  test("the grant facet reads the act that granted the attack", () => {
    // Open Hand Technique: "Whenever you hit a creature with an attack granted
    // by your Flurry of Blows".
    const openHandTechnique: AttackOutcomeTrigger = {
      on: "attackHit",
      filter: { anyOf: [{ target: "creature", grantedBy: "flurryOfBlows" }] },
    };
    const flurryOfBlowsStrike: AttackOutcomeFacts = {
      ...unarmedStrikeOnACreature,
      grantedBy: "flurryOfBlows",
    };

    expect(
      attackOutcomeTriggerFires(
        openHandTechnique,
        "attackHit",
        flurryOfBlowsStrike,
      ),
    ).toBe(true);
    // Martial Arts' Bonus Unarmed Strike is not one of Flurry's strikes.
    expect(
      attackOutcomeTriggerFires(openHandTechnique, "attackHit", {
        ...unarmedStrikeOnACreature,
        grantedBy: "martialArtsBonusUnarmedStrike",
      }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyFor(openHandTechnique, "attackHit", {
        target: "creature",
        grantedBy: "flurryOfBlows",
      }),
    ).toBe(true);
    // Any Unarmed Strike hit is wider than an attack Flurry of Blows grants.
    expect(
      attackOutcomeTriggerFiresOnlyFor(
        {
          on: "attackHit",
          filter: {
            anyOf: [{ attackSource: "unarmedStrike", target: "creature" }],
          },
        },
        "attackHit",
        { target: "creature", grantedBy: "flurryOfBlows" },
      ),
    ).toBe(false);
  });

  test("fires only for any of several alternatives, each at least as narrow", () => {
    expect(
      attackOutcomeTriggerFiresOnlyForAnyOf(
        stunningStrikeTrigger,
        "attackHit",
        monkWeaponOrUnarmedStrikeOnACreature,
      ),
    ).toBe(true);
    // Naming more properties is narrower.
    expect(
      attackOutcomeTriggerFiresOnlyForAnyOf(
        {
          on: "attackHit",
          filter: {
            anyOf: [
              {
                weaponCategory: "martial",
                weaponUsage: "melee",
                weaponProperties: ["light", "finesse"],
                target: "creature",
              },
            ],
          },
        },
        "attackHit",
        monkWeaponOrUnarmedStrikeOnACreature,
      ),
    ).toBe(true);
    // A Martial melee weapon without Light isn't a Monk weapon.
    expect(
      attackOutcomeTriggerFiresOnlyForAnyOf(
        {
          on: "attackHit",
          filter: {
            anyOf: [
              {
                weaponCategory: "martial",
                weaponUsage: "melee",
                target: "creature",
              },
            ],
          },
        },
        "attackHit",
        monkWeaponOrUnarmedStrikeOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyForAnyOf(
        stunningStrikeTrigger,
        "attackMissed",
        monkWeaponOrUnarmedStrikeOnACreature,
      ),
    ).toBe(false);
  });

  // Sneak Attack: "one creature you hit with an attack roll ... and the attack
  // uses a Finesse or a Ranged weapon".
  const finesseOrRangedWeaponOnACreature: readonly [
    AttackOutcomeFacets,
    ...AttackOutcomeFacets[],
  ] = [
    {
      attackSource: "weapon",
      target: "creature",
      weaponProperties: ["finesse"],
    },
    { attackSource: "weapon", target: "creature", weaponUsage: "ranged" },
  ];
  const sneakAttackTrigger: AttackOutcomeTrigger = {
    on: "attackHit",
    filter: { anyOf: finesseOrRangedWeaponOnACreature },
  };
  const thrownDaggerOnACreature: AttackOutcomeFacts = {
    ...meleeWeaponAttackOnACreature,
    attackRange: "ranged",
    weapon: {
      category: "simple",
      usage: "melee",
      properties: ["finesse", "light", "thrown"],
    },
  };

  test("Sneak Attack fires for a Finesse or a Ranged weapon hit on a creature", () => {
    const fires = (facts: AttackOutcomeFacts) =>
      attackOutcomeTriggerFires(sneakAttackTrigger, "attackHit", facts);
    expect(fires(thrownDaggerOnACreature)).toBe(true);
    expect(
      fires({
        ...meleeWeaponAttackOnACreature,
        attackRange: "ranged",
        weapon: {
          category: "simple",
          usage: "ranged",
          properties: ["ammunition"],
        },
      }),
    ).toBe(true);
    // A longsword is neither a Finesse nor a Ranged weapon.
    expect(fires(meleeWeaponAttackOnACreature)).toBe(false);
    expect(fires(unarmedStrikeOnACreature)).toBe(false);
    expect(fires({ ...thrownDaggerOnACreature, target: "object" })).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyForAnyOf(
        sneakAttackTrigger,
        "attackHit",
        finesseOrRangedWeaponOnACreature,
      ),
    ).toBe(true);
    // A weapon hit on a creature isn't always made with a Finesse or a Ranged
    // weapon.
    expect(
      attackOutcomeTriggerFiresOnlyForAnyOf(
        {
          on: "attackHit",
          filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
        },
        "attackHit",
        finesseOrRangedWeaponOnACreature,
      ),
    ).toBe(false);
  });

  // Frenzy: "the first target you hit on your turn with a Strength-based
  // attack". The trigger names no target kind and no source.
  const strengthAttackOnYourTurn: AttackOutcomeFacets = {
    attackAbility: "str",
    turn: "attackersTurn",
  };
  const frenzyTrigger: AttackOutcomeTrigger = {
    on: "attackHit",
    filter: { anyOf: [strengthAttackOnYourTurn] },
  };
  // A monster's Bite: a stat block's own attack, neither a weapon, an Unarmed
  // Strike nor a Wild Shape form's attack.
  const statBlockBiteOnACreature: AttackOutcomeFacts = {
    attackSource: "statBlockAttack",
    attackRange: "melee",
    target: "creature",
    attackAbility: "str",
    turn: "attackersTurn",
    grantedBy: "attackAction",
  };

  test("Frenzy fires for a Strength-based hit on your turn on any target", () => {
    const fires = (facts: AttackOutcomeFacts) =>
      attackOutcomeTriggerFires(frenzyTrigger, "attackHit", facts);
    expect(fires(meleeWeaponAttackOnACreature)).toBe(true);
    expect(fires({ ...unarmedStrikeOnACreature, attackAbility: "str" })).toBe(
      true,
    );
    expect(fires({ ...meleeWeaponAttackOnACreature, target: "object" })).toBe(
      true,
    );
    expect(
      fires({ ...meleeWeaponAttackOnACreature, turn: "anotherTurn" }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFiresOnlyFor(
        frenzyTrigger,
        "attackHit",
        strengthAttackOnYourTurn,
      ),
    ).toBe(true);
  });

  test("a stat block attack matches only a filter that names no source", () => {
    expect(
      attackOutcomeTriggerFires(
        frenzyTrigger,
        "attackHit",
        statBlockBiteOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(
        sneakAttackTrigger,
        "attackHit",
        statBlockBiteOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(
        stunningStrikeTrigger,
        "attackHit",
        statBlockBiteOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ attackSource: "weapon" }] },
        statBlockBiteOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ weaponMastery: "none" }] },
        statBlockBiteOnACreature,
      ),
    ).toBe(true);
  });

  // The Bite of the Beast form a Druid assumed with Wild Shape.
  const wildShapeFormBiteOnACreature: AttackOutcomeFacts = {
    ...statBlockBiteOnACreature,
    attackSource: "wildShapeFormAttack",
  };
  // Primal Strike: "when you hit a creature with an attack roll using a weapon
  // or a Beast form's attack in Wild Shape", "once on each of your turns".
  const primalStrikeTrigger: AttackOutcomeTrigger = {
    on: "attackHit",
    filter: {
      anyOf: [
        { attackSource: "weapon", target: "creature", turn: "attackersTurn" },
        {
          attackSource: "wildShapeFormAttack",
          target: "creature",
          turn: "attackersTurn",
        },
      ],
    },
  };

  test("a Wild Shape form's attack matches a filter that names its source", () => {
    const fires = (facts: AttackOutcomeFacts) =>
      attackOutcomeTriggerFires(primalStrikeTrigger, "attackHit", facts);
    expect(fires(wildShapeFormBiteOnACreature)).toBe(true);
    expect(fires(meleeWeaponAttackOnACreature)).toBe(true);
    expect(fires(statBlockBiteOnACreature)).toBe(false);
    expect(fires(unarmedStrikeOnACreature)).toBe(false);
    expect(
      fires({ ...wildShapeFormBiteOnACreature, turn: "anotherTurn" }),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(
        savageAttackerTrigger,
        "attackHit",
        wildShapeFormBiteOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(
        stunningStrikeTrigger,
        "attackHit",
        wildShapeFormBiteOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ weaponMastery: "none" }] },
        wildShapeFormBiteOnACreature,
      ),
    ).toBe(true);
  });

  // The Unarmed Strike of a Monk who assumed a Beast form with Wild Shape.
  test("an Unarmed Strike in a Wild Shape form matches both of its sources", () => {
    const strike: AttackOutcomeFacts = {
      ...unarmedStrikeOnACreature,
      attackSource: "wildShapeFormUnarmedStrike",
    };
    const fires = (trigger: AttackOutcomeTrigger) =>
      attackOutcomeTriggerFires(trigger, "attackHit", strike);
    expect(fires(primalStrikeTrigger)).toBe(true);
    expect(fires(stunningStrikeTrigger)).toBe(true);
    expect(fires(savageAttackerTrigger)).toBe(false);
  });

  // Fire Bolt's ranged spell attack on a creature.
  const fireBoltOnACreature: AttackOutcomeFacts = {
    attackSource: "spellAttack",
    attackRange: "ranged",
    target: "creature",
    attackAbility: "spellcasting",
    turn: "attackersTurn",
    grantedBy: "spell",
  };
  // Divine Favor: "your attacks with weapons deal an extra 1d4 Radiant damage
  // on a hit".
  const divineFavorTrigger: AttackOutcomeTrigger = {
    on: "attackHit",
    filter: { anyOf: [{ attackSource: "weapon" }] },
  };

  test("a spell attack matches only a filter that names no source", () => {
    expect(
      attackOutcomeFilterMatches(
        { anyOf: [{ target: "creature" }] },
        fireBoltOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(
        divineFavorTrigger,
        "attackHit",
        meleeWeaponAttackOnACreature,
      ),
    ).toBe(true);
    expect(
      attackOutcomeTriggerFires(
        divineFavorTrigger,
        "attackHit",
        fireBoltOnACreature,
      ),
    ).toBe(false);
    expect(
      attackOutcomeTriggerFires(
        sneakAttackTrigger,
        "attackHit",
        fireBoltOnACreature,
      ),
    ).toBe(false);
  });
});
