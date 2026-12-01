// -*- mode: Bluespec; -*-

module attackOutcomeTriggerCoreExamples {
  import attackOutcomeTriggerCore.* from "./attack-outcome-trigger-core"

  pure val weaponHitOnACreature: AttackOutcomeFacets = {
    ...unconstrainedFacets,
    attackSource: OnlyAttackSource(WeaponAttack),
    target: OnlyAttackTarget(CreatureTarget),
  }

  // Push, Sap and Topple: "If you hit a creature with this weapon".
  pure val creatureWeaponHitTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [weaponHitOnACreature],
  }

  // Cleave: "If you hit a creature with a melee attack roll using this weapon".
  pure val cleaveTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [{ ...weaponHitOnACreature, attackRange: OnlyAttackRange(MeleeAttack) }],
  }

  // Graze: "If your attack roll with this weapon misses a creature".
  pure val grazeTrigger: AttackOutcomeTrigger = {
    on: AttackMissed,
    anyOf: [weaponHitOnACreature],
  }

  // Slow and Vex: "If you hit a creature with this weapon and deal damage".
  pure val damagingWeaponHitTrigger: AttackOutcomeTrigger = {
    on: AttackDamageDealt,
    anyOf: [weaponHitOnACreature],
  }

  // Savage Attacker: "when you hit a target with a weapon".
  pure val savageAttackerTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [{ ...unconstrainedFacets, attackSource: OnlyAttackSource(WeaponAttack) }],
  }

  pure val meleeWeaponAttackOnACreature: AttackOutcomeFacts = {
    attackSource: WeaponAttack,
    attackRange: MeleeAttack,
    target: CreatureTarget,
  }

  run creatureWeaponHitFiresOnlyForAWeaponHitOnACreature = all {
    assert(attackOutcomeTriggerFires(creatureWeaponHitTrigger, AttackHit, meleeWeaponAttackOnACreature)),
    assert(attackOutcomeTriggerFires(
      creatureWeaponHitTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, attackRange: RangedAttack },
    )),
    assert(not(attackOutcomeTriggerFires(
      creatureWeaponHitTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, target: ObjectTarget },
    ))),
    assert(not(attackOutcomeTriggerFires(
      creatureWeaponHitTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, attackSource: UnarmedStrikeAttack },
    ))),
    assert(not(attackOutcomeTriggerFires(creatureWeaponHitTrigger, AttackMissed, meleeWeaponAttackOnACreature))),
    assert(not(attackOutcomeTriggerFires(creatureWeaponHitTrigger, AttackDamageDealt, meleeWeaponAttackOnACreature))),
  }

  // A thrown melee weapon makes a ranged attack roll, which isn't Cleave's
  // "melee attack roll".
  run cleaveFiresOnlyForAMeleeAttackRoll = all {
    assert(attackOutcomeTriggerFires(cleaveTrigger, AttackHit, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(
      cleaveTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, attackRange: RangedAttack },
    ))),
    assert(not(attackOutcomeTriggerFires(
      cleaveTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, target: ObjectTarget },
    ))),
  }

  run grazeAndDamagingHitsFireAtTheirOwnEvent = all {
    assert(attackOutcomeTriggerFires(grazeTrigger, AttackMissed, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(grazeTrigger, AttackHit, meleeWeaponAttackOnACreature))),
    assert(not(attackOutcomeTriggerFires(
      grazeTrigger,
      AttackMissed,
      { ...meleeWeaponAttackOnACreature, target: ObjectTarget },
    ))),
    assert(attackOutcomeTriggerFires(damagingWeaponHitTrigger, AttackDamageDealt, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(damagingWeaponHitTrigger, AttackHit, meleeWeaponAttackOnACreature))),
  }

  run savageAttackerFiresForAWeaponHitOnAnyTarget = all {
    assert(attackOutcomeTriggerFires(savageAttackerTrigger, AttackHit, meleeWeaponAttackOnACreature)),
    assert(attackOutcomeTriggerFires(
      savageAttackerTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, target: ObjectTarget },
    )),
    assert(not(attackOutcomeTriggerFires(
      savageAttackerTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, attackSource: UnarmedStrikeAttack },
    ))),
  }

  // An attack matches when it matches any alternative; an empty list matches
  // nothing.
  run anyAlternativeMatches = all {
    assert(attackOutcomeFilterMatches(
      [
        { ...unconstrainedFacets, attackSource: OnlyAttackSource(UnarmedStrikeAttack) },
        weaponHitOnACreature,
      ],
      meleeWeaponAttackOnACreature,
    )),
    assert(not(attackOutcomeFilterMatches(
      [{ ...unconstrainedFacets, attackSource: OnlyAttackSource(UnarmedStrikeAttack) }],
      meleeWeaponAttackOnACreature,
    ))),
    assert(attackOutcomeFilterMatches([unconstrainedFacets], meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeFilterMatches([], meleeWeaponAttackOnACreature))),
  }

  pure val onACreature: AttackOutcomeFacets = {
    ...unconstrainedFacets,
    target: OnlyAttackTarget(CreatureTarget),
  }

  // A mastery acts on the creature it attacked, at one point of the attack;
  // Cleave's second attack also needs a melee attack roll.
  run firesOnlyForNamesTheFacetInEveryAlternative = all {
    assert(attackOutcomeTriggerFiresOnlyFor(creatureWeaponHitTrigger, AttackHit, onACreature)),
    assert(not(attackOutcomeTriggerFiresOnlyFor(creatureWeaponHitTrigger, AttackMissed, onACreature))),
    assert(not(attackOutcomeTriggerFiresOnlyFor(savageAttackerTrigger, AttackHit, onACreature))),
    assert(attackOutcomeTriggerFiresOnlyFor(
      cleaveTrigger,
      AttackHit,
      { ...onACreature, attackRange: OnlyAttackRange(MeleeAttack) },
    )),
    assert(not(attackOutcomeTriggerFiresOnlyFor(
      creatureWeaponHitTrigger,
      AttackHit,
      { ...onACreature, attackRange: OnlyAttackRange(MeleeAttack) },
    ))),
    assert(not(attackOutcomeTriggerFiresOnlyFor(
      { on: AttackHit, anyOf: [weaponHitOnACreature, { ...weaponHitOnACreature, target: OnlyAttackTarget(ObjectTarget) }] },
      AttackHit,
      onACreature,
    ))),
    assert(attackOutcomeTriggerFiresOnlyFor(savageAttackerTrigger, AttackHit, unconstrainedFacets)),
  }
}
