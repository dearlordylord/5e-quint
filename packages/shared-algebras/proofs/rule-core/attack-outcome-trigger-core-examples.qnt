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

  pure val longsword: AttackWeaponFacts = {
    category: MartialWeapon,
    usage: MeleeWeapon,
    properties: Set(VersatileProperty),
  }

  pure val meleeWeaponAttackOnACreature: AttackOutcomeFacts = {
    madeWith: MadeWithWeapon({ weapon: longsword, mastery: UsableWeaponMastery }),
    attackRange: MeleeAttack,
    target: CreatureTarget,
    attackAbility: NamedAbilityAttack(StrengthAttack),
    turn: AttackersTurn,
    grantedBy: AttackActionGrant,
  }

  // Stunning Strike: "when you hit a creature with a Monk weapon or an Unarmed
  // Strike"; Monk weapons are "Simple Melee weapons" and "Martial Melee
  // weapons that have the Light property".
  pure val monkWeaponOrUnarmedStrikeOnACreature: List[AttackOutcomeFacets] = [
    {
      ...unconstrainedFacets,
      attackSource: OnlyAttackSource(UnarmedStrikeAttack),
      target: OnlyAttackTarget(CreatureTarget),
    },
    {
      ...unconstrainedFacets,
      weaponCategory: OnlyWeaponCategory(SimpleWeapon),
      weaponUsage: OnlyWeaponUsage(MeleeWeapon),
      target: OnlyAttackTarget(CreatureTarget),
    },
    {
      ...unconstrainedFacets,
      weaponCategory: OnlyWeaponCategory(MartialWeapon),
      weaponUsage: OnlyWeaponUsage(MeleeWeapon),
      weaponProperties: AllWeaponProperties(Set(LightProperty)),
      target: OnlyAttackTarget(CreatureTarget),
    },
  ]

  pure val stunningStrikeTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: monkWeaponOrUnarmedStrikeOnACreature,
  }

  // A thrown dagger is still a Simple Melee weapon.
  pure val thrownDaggerOnACreature: AttackOutcomeFacts = {
    ...meleeWeaponAttackOnACreature,
    attackRange: RangedAttack,
    madeWith: MadeWithWeapon({
      weapon: {
        category: SimpleWeapon,
        usage: MeleeWeapon,
        properties: Set(FinesseProperty, LightProperty, ThrownProperty),
      },
      mastery: UsableWeaponMastery,
    }),
  }

  pure val unarmedStrikeOnACreature: AttackOutcomeFacts = {
    ...meleeWeaponAttackOnACreature,
    madeWith: MadeWithUnarmedStrike,
  }

  // Open Hand Technique: "Whenever you hit a creature with an attack granted
  // by your Flurry of Blows".
  pure val flurryOfBlowsHitOnACreature: AttackOutcomeFacets = {
    ...unconstrainedFacets,
    grantedBy: OnlyGrantedBy(FlurryOfBlowsGrant),
    target: OnlyAttackTarget(CreatureTarget),
  }

  pure val openHandTechniqueTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [flurryOfBlowsHitOnACreature],
  }

  pure val flurryOfBlowsStrikeOnACreature: AttackOutcomeFacts = {
    ...unarmedStrikeOnACreature,
    grantedBy: FlurryOfBlowsGrant,
  }

  // Remarkable Athlete: "immediately after you score a Critical Hit".
  pure val remarkableAthleteTrigger: AttackOutcomeTrigger = {
    on: CriticalHit,
    anyOf: [unconstrainedFacets],
  }

  // Brutal Strike: "one Strength-based attack roll of your choice on your turn".
  pure val brutalStrikeTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [{
      ...unconstrainedFacets,
      attackAbility: OnlyAttackAbility(StrengthAttack),
      turn: OnlyAttackTurn(AttackersTurn),
    }],
  }

  // Tactical Master: "When you attack with a weapon whose mastery property you
  // can use".
  pure val tacticalMasterTrigger: AttackOutcomeTrigger = {
    on: AttackMade,
    anyOf: [{
      ...unconstrainedFacets,
      attackSource: OnlyAttackSource(WeaponAttack),
      weaponMastery: OnlyWeaponMastery(UsableWeaponMastery),
    }],
  }

  // Sneak Attack: "one creature you hit with an attack roll ... and the attack
  // uses a Finesse or a Ranged weapon".
  pure val finesseOrRangedWeaponOnACreature: List[AttackOutcomeFacets] = [
    { ...weaponHitOnACreature, weaponProperties: AllWeaponProperties(Set(FinesseProperty)) },
    { ...weaponHitOnACreature, weaponUsage: OnlyWeaponUsage(RangedWeapon) },
  ]

  pure val sneakAttackTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: finesseOrRangedWeaponOnACreature,
  }

  // Frenzy: "the first target you hit on your turn with a Strength-based
  // attack". The trigger names no target kind and no source.
  pure val strengthAttackOnYourTurn: AttackOutcomeFacets = {
    ...unconstrainedFacets,
    attackAbility: OnlyAttackAbility(StrengthAttack),
    turn: OnlyAttackTurn(AttackersTurn),
  }

  pure val frenzyTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [strengthAttackOnYourTurn],
  }

  // A monster's Bite: a stat block's own attack, neither a weapon, an Unarmed
  // Strike nor a Wild Shape form's attack.
  pure val statBlockBiteOnACreature: AttackOutcomeFacts = {
    ...meleeWeaponAttackOnACreature,
    madeWith: MadeWithStatBlockAttack,
  }

  // The Bite of the Beast form a Druid assumed with Wild Shape.
  pure val wildShapeFormBiteOnACreature: AttackOutcomeFacts = {
    ...meleeWeaponAttackOnACreature,
    madeWith: MadeWithWildShapeFormAttack,
  }

  // The Unarmed Strike of a Monk in such a form.
  pure val wildShapeFormUnarmedStrikeOnACreature: AttackOutcomeFacts = {
    ...unarmedStrikeOnACreature,
    madeWith: MadeWithWildShapeFormUnarmedStrike,
  }

  // Primal Strike: "when you hit a creature with an attack roll using a weapon
  // or a Beast form's attack in Wild Shape", "once on each of your turns".
  pure val primalStrikeTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [
      { ...weaponHitOnACreature, turn: OnlyAttackTurn(AttackersTurn) },
      {
        ...unconstrainedFacets,
        attackSource: OnlyAttackSource(WildShapeFormAttack),
        target: OnlyAttackTarget(CreatureTarget),
        turn: OnlyAttackTurn(AttackersTurn),
      },
    ],
  }

  // Fire Bolt's ranged spell attack on a creature.
  pure val fireBoltOnACreature: AttackOutcomeFacts = {
    ...meleeWeaponAttackOnACreature,
    madeWith: MadeWithSpellAttack,
    attackRange: RangedAttack,
    attackAbility: SpellcastingAbilityAttack,
    grantedBy: SpellGrant,
  }

  // Divine Favor: "your attacks with weapons deal an extra 1d4 Radiant damage
  // on a hit".
  pure val divineFavorTrigger: AttackOutcomeTrigger = {
    on: AttackHit,
    anyOf: [{ ...unconstrainedFacets, attackSource: OnlyAttackSource(WeaponAttack) }],
  }

  run criticalHitTriggerFiresOnlyAtTheCriticalHit = all {
    assert(attackOutcomeTriggerFires(remarkableAthleteTrigger, CriticalHit, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(remarkableAthleteTrigger, AttackHit, meleeWeaponAttackOnACreature))),
  }

  run abilityTurnAndWeaponMasteryFacetsReadTheAttack = all {
    assert(attackOutcomeTriggerFires(brutalStrikeTrigger, AttackHit, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(
      brutalStrikeTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, attackAbility: NamedAbilityAttack(DexterityAttack) },
    ))),
    // Alter Self's Natural Weapons use the spellcasting ability, whichever it
    // is, so the attack isn't Strength-based.
    assert(not(attackOutcomeTriggerFires(
      brutalStrikeTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, attackAbility: SpellcastingAbilityAttack },
    ))),
    assert(not(attackOutcomeTriggerFires(
      brutalStrikeTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, turn: AnotherTurn },
    ))),
    assert(attackOutcomeTriggerFires(tacticalMasterTrigger, AttackMade, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(
      tacticalMasterTrigger,
      AttackMade,
      {
        ...meleeWeaponAttackOnACreature,
        madeWith: MadeWithWeapon({ weapon: longsword, mastery: NoWeaponMastery }),
      },
    ))),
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
      unarmedStrikeOnACreature,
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
      unarmedStrikeOnACreature,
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

  // Remarkable Athlete and Peerless Aim act on any attack, a spell attack too,
  // so their trigger must fire for every attack at its event.
  pure val peerlessAimTrigger: AttackOutcomeTrigger = {
    on: AttackMissed,
    anyOf: [unconstrainedFacets],
  }

  run firesForEveryAttackNeedsAnUnconstrainedAlternative = all {
    assert(attackOutcomeTriggerFiresForEveryAttack(remarkableAthleteTrigger, CriticalHit)),
    assert(attackOutcomeTriggerFiresForEveryAttack(peerlessAimTrigger, AttackMissed)),
    assert(not(attackOutcomeTriggerFiresForEveryAttack(peerlessAimTrigger, AttackHit))),
    assert(not(attackOutcomeTriggerFiresForEveryAttack(savageAttackerTrigger, AttackHit))),
    assert(attackOutcomeTriggerFiresForEveryAttack(
      { on: AttackHit, anyOf: [weaponHitOnACreature, unconstrainedFacets] },
      AttackHit,
    )),
    assert(not(attackOutcomeTriggerFiresForEveryAttack({ on: AttackHit, anyOf: [] }, AttackHit))),
  }

  run weaponFacetsReadTheWeaponTheAttackIsMadeWith = all {
    assert(attackOutcomeTriggerFires(stunningStrikeTrigger, AttackHit, thrownDaggerOnACreature)),
    assert(attackOutcomeTriggerFires(stunningStrikeTrigger, AttackHit, unarmedStrikeOnACreature)),
    assert(attackOutcomeTriggerFires(
      stunningStrikeTrigger,
      AttackHit,
      {
        ...meleeWeaponAttackOnACreature,
        madeWith: MadeWithWeapon({
          weapon: {
            category: MartialWeapon,
            usage: MeleeWeapon,
            properties: Set(FinesseProperty, LightProperty, VersatileProperty),
          },
          mastery: UsableWeaponMastery,
        }),
      },
    )),
    // A longsword is a Martial weapon without the Light property.
    assert(not(attackOutcomeTriggerFires(stunningStrikeTrigger, AttackHit, meleeWeaponAttackOnACreature))),
    // An Unarmed Strike has no weapon, so no weapon facet matches it.
    assert(not(attackOutcomeFacetsHold(
      { ...unconstrainedFacets, weaponCategory: OnlyWeaponCategory(SimpleWeapon) },
      unarmedStrikeOnACreature,
    ))),
  }

  run firesOnlyForAnyOfNeedsEachAlternativeAtLeastAsNarrow = all {
    assert(attackOutcomeTriggerFiresOnlyForAnyOf(
      stunningStrikeTrigger,
      AttackHit,
      monkWeaponOrUnarmedStrikeOnACreature,
    )),
    // Naming more properties is narrower.
    assert(attackOutcomeTriggerFiresOnlyForAnyOf(
      {
        on: AttackHit,
        anyOf: [{
          ...unconstrainedFacets,
          weaponCategory: OnlyWeaponCategory(MartialWeapon),
          weaponUsage: OnlyWeaponUsage(MeleeWeapon),
          weaponProperties: AllWeaponProperties(Set(LightProperty, FinesseProperty)),
          target: OnlyAttackTarget(CreatureTarget),
        }],
      },
      AttackHit,
      monkWeaponOrUnarmedStrikeOnACreature,
    )),
    // A Martial melee weapon without Light isn't a Monk weapon.
    assert(not(attackOutcomeTriggerFiresOnlyForAnyOf(
      {
        on: AttackHit,
        anyOf: [{
          ...unconstrainedFacets,
          weaponCategory: OnlyWeaponCategory(MartialWeapon),
          weaponUsage: OnlyWeaponUsage(MeleeWeapon),
          target: OnlyAttackTarget(CreatureTarget),
        }],
      },
      AttackHit,
      monkWeaponOrUnarmedStrikeOnACreature,
    ))),
    assert(not(attackOutcomeTriggerFiresOnlyForAnyOf(
      stunningStrikeTrigger,
      AttackMissed,
      monkWeaponOrUnarmedStrikeOnACreature,
    ))),
  }

  run grantedByReadsTheActThatGrantedTheAttack = all {
    assert(attackOutcomeTriggerFires(openHandTechniqueTrigger, AttackHit, flurryOfBlowsStrikeOnACreature)),
    // Martial Arts' Bonus Unarmed Strike isn't granted by Flurry of Blows.
    assert(not(attackOutcomeTriggerFires(
      openHandTechniqueTrigger,
      AttackHit,
      { ...flurryOfBlowsStrikeOnACreature, grantedBy: MartialArtsBonusUnarmedStrikeGrant },
    ))),
    assert(not(attackOutcomeTriggerFires(
      openHandTechniqueTrigger,
      AttackHit,
      { ...flurryOfBlowsStrikeOnACreature, target: ObjectTarget },
    ))),
    assert(not(attackOutcomeTriggerFires(openHandTechniqueTrigger, AttackMissed, flurryOfBlowsStrikeOnACreature))),
    assert(attackOutcomeTriggerFiresOnlyFor(openHandTechniqueTrigger, AttackHit, flurryOfBlowsHitOnACreature)),
    // An Unarmed Strike hit on a creature isn't always granted by Flurry of
    // Blows.
    assert(not(attackOutcomeTriggerFiresOnlyFor(
      {
        on: AttackHit,
        anyOf: [{
          ...unconstrainedFacets,
          attackSource: OnlyAttackSource(UnarmedStrikeAttack),
          target: OnlyAttackTarget(CreatureTarget),
        }],
      },
      AttackHit,
      flurryOfBlowsHitOnACreature,
    ))),
  }

  run sneakAttackFiresForAFinesseOrRangedWeaponHitOnACreature = all {
    assert(attackOutcomeTriggerFires(sneakAttackTrigger, AttackHit, thrownDaggerOnACreature)),
    assert(attackOutcomeTriggerFires(
      sneakAttackTrigger,
      AttackHit,
      {
        ...meleeWeaponAttackOnACreature,
        attackRange: RangedAttack,
        madeWith: MadeWithWeapon({
          weapon: { category: SimpleWeapon, usage: RangedWeapon, properties: Set(AmmunitionProperty) },
          mastery: UsableWeaponMastery,
        }),
      },
    )),
    // A longsword is neither a Finesse nor a Ranged weapon.
    assert(not(attackOutcomeTriggerFires(sneakAttackTrigger, AttackHit, meleeWeaponAttackOnACreature))),
    assert(not(attackOutcomeTriggerFires(sneakAttackTrigger, AttackHit, unarmedStrikeOnACreature))),
    assert(not(attackOutcomeTriggerFires(
      sneakAttackTrigger,
      AttackHit,
      { ...thrownDaggerOnACreature, target: ObjectTarget },
    ))),
    assert(attackOutcomeTriggerFiresOnlyForAnyOf(
      sneakAttackTrigger,
      AttackHit,
      finesseOrRangedWeaponOnACreature,
    )),
    // A weapon hit on a creature isn't always made with a Finesse or a Ranged
    // weapon.
    assert(not(attackOutcomeTriggerFiresOnlyForAnyOf(
      creatureWeaponHitTrigger,
      AttackHit,
      finesseOrRangedWeaponOnACreature,
    ))),
  }

  run frenzyFiresForAStrengthBasedHitOnYourTurnOnAnyTarget = all {
    assert(attackOutcomeTriggerFires(frenzyTrigger, AttackHit, meleeWeaponAttackOnACreature)),
    assert(attackOutcomeTriggerFires(frenzyTrigger, AttackHit, unarmedStrikeOnACreature)),
    assert(attackOutcomeTriggerFires(
      frenzyTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, target: ObjectTarget },
    )),
    assert(not(attackOutcomeTriggerFires(
      frenzyTrigger,
      AttackHit,
      { ...meleeWeaponAttackOnACreature, turn: AnotherTurn },
    ))),
    assert(attackOutcomeTriggerFiresOnlyFor(frenzyTrigger, AttackHit, strengthAttackOnYourTurn)),
    assert(not(attackOutcomeTriggerFiresOnlyFor(brutalStrikeTrigger, AttackMade, strengthAttackOnYourTurn))),
  }

  run aStatBlockAttackMatchesOnlyAFilterNamingNoSource = all {
    assert(attackOutcomeTriggerFires(frenzyTrigger, AttackHit, statBlockBiteOnACreature)),
    assert(not(attackOutcomeTriggerFires(savageAttackerTrigger, AttackHit, statBlockBiteOnACreature))),
    assert(not(attackOutcomeTriggerFires(stunningStrikeTrigger, AttackHit, statBlockBiteOnACreature))),
    assert(not(attackOutcomeTriggerFires(sneakAttackTrigger, AttackHit, statBlockBiteOnACreature))),
    assert(not(attackOutcomeTriggerFires(tacticalMasterTrigger, AttackMade, statBlockBiteOnACreature))),
    // Only a weapon has a mastery property to use.
    assert(attackOutcomeFacetsHold(
      { ...unconstrainedFacets, weaponMastery: OnlyWeaponMastery(NoWeaponMastery) },
      statBlockBiteOnACreature,
    )),
  }

  run aWildShapeFormAttackMatchesAFilterNamingItsSource = all {
    assert(attackOutcomeTriggerFires(primalStrikeTrigger, AttackHit, wildShapeFormBiteOnACreature)),
    assert(attackOutcomeTriggerFires(primalStrikeTrigger, AttackHit, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(primalStrikeTrigger, AttackHit, statBlockBiteOnACreature))),
    assert(not(attackOutcomeTriggerFires(primalStrikeTrigger, AttackHit, unarmedStrikeOnACreature))),
    assert(not(attackOutcomeTriggerFires(
      primalStrikeTrigger,
      AttackHit,
      { ...wildShapeFormBiteOnACreature, turn: AnotherTurn },
    ))),
    // A filter naming a weapon or an Unarmed Strike doesn't match it.
    assert(not(attackOutcomeTriggerFires(savageAttackerTrigger, AttackHit, wildShapeFormBiteOnACreature))),
    assert(not(attackOutcomeTriggerFires(stunningStrikeTrigger, AttackHit, wildShapeFormBiteOnACreature))),
    assert(attackOutcomeTriggerFires(frenzyTrigger, AttackHit, wildShapeFormBiteOnACreature)),
  }

  run anUnarmedStrikeInAWildShapeFormMatchesBothOfItsSources = all {
    assert(attackOutcomeTriggerFires(primalStrikeTrigger, AttackHit, wildShapeFormUnarmedStrikeOnACreature)),
    assert(attackOutcomeTriggerFires(stunningStrikeTrigger, AttackHit, wildShapeFormUnarmedStrikeOnACreature)),
    assert(not(attackOutcomeTriggerFires(savageAttackerTrigger, AttackHit, wildShapeFormUnarmedStrikeOnACreature))),
    assert(not(attackOutcomeTriggerFires(sneakAttackTrigger, AttackHit, wildShapeFormUnarmedStrikeOnACreature))),
  }

  run aSpellAttackMatchesOnlyAFilterNamingNoSource = all {
    assert(attackOutcomeTriggerFires(
      { on: AttackHit, anyOf: [unconstrainedFacets] },
      AttackHit,
      fireBoltOnACreature,
    )),
    assert(attackOutcomeTriggerFires(divineFavorTrigger, AttackHit, meleeWeaponAttackOnACreature)),
    assert(not(attackOutcomeTriggerFires(divineFavorTrigger, AttackHit, fireBoltOnACreature))),
    assert(not(attackOutcomeTriggerFires(stunningStrikeTrigger, AttackHit, fireBoltOnACreature))),
    assert(not(attackOutcomeTriggerFires(sneakAttackTrigger, AttackHit, fireBoltOnACreature))),
  }
}
