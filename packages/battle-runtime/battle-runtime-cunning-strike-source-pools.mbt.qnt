// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: parity-witness unit-feature.cunning-strike

module battleRuntimeCunningStrikeSourcePools {
  import unitFeatureCunningStrikeCore.* from "../shared-algebras/proofs/rule-core/unit-feature-cunning-strike-core"

  // SRD 5.2.1 classes.md:7073,7081: pay with the triggering damage dice
  // before rolling, then ask for the Trip save immediately after damage.
  // The synthetic author names Reef Edge as the trigger. The other two
  // contributions also offer 3d6, independently of Reef Edge and each other.
  type Pool = SneakAttack | ReefEdge | PlainEdge
  type Choice = SourceDeclined | TripDeclined | TripPaid
  type Phase =
    | Fresh
    | TargetNeeded
    | AttackRollNeeded
    | RidersNeeded
    | TripChoiceNeeded
    | DamageRollNeeded
    | TripSaveNeeded
    | AttackComplete
    | NextTurn

  type DamageDice = { count: int, sides: int }

  type Hit = {
    choice: Choice,
    phase: Phase,
    source: Pool,
    dice: Pool -> DamageDice,
    targetHp: int,
    targetTempHp: int,
    rolledDamage: int,
    tripSaveSucceeds: bool,
    prone: bool,
  }

  var hit: Hit

  pure val namedSource: Pool = ReefEdge
  pure val pools: Set[Pool] = Set(SneakAttack, ReefEdge, PlainEdge)
  pure val noDice: Pool -> DamageDice = pools.mapBy(_ => { count: 0, sides: 6 })
  pure val initialTempHp: int = 40

  val phase = hit.phase

  action initFor(choice: Choice, tripSaveSucceeds: bool): bool = hit' = {
    choice: choice,
    phase: Fresh,
    source: namedSource,
    dice: noDice,
    targetHp: 7,
    targetTempHp: initialTempHp,
    rolledDamage: 0,
    tripSaveSucceeds: tripSaveSucceeds,
    prone: false,
  }

  action initSourceDeclined = initFor(SourceDeclined, false)
  action initTripDeclined = initFor(TripDeclined, false)
  action initTripPaidSaveFailed = initFor(TripPaid, false)
  action initTripPaidSaveSucceeded = initFor(TripPaid, true)

  action doOpenAttack = {
    // Registration order is irrelevant to the rule. The real character
    // admission receives this order when the driver creates the combatants.
    nondet reverseRegistration = Set(false, true).oneOf()
    all {
      phase == Fresh,
      Set(false, true).contains(reverseRegistration),
      hit' = { ...hit, phase: TargetNeeded },
    }
  }

  action doSelectTarget = all {
    phase == TargetNeeded,
    hit' = { ...hit, phase: AttackRollNeeded },
  }

  action doHit = all {
    phase == AttackRollNeeded,
    hit' = { ...hit, phase: RidersNeeded },
  }

  pure def chosenPools(source: Pool, useSource: bool): Pool -> DamageDice =
    pools.mapBy(pool => {
      count: if (pool == source and not(useSource)) 0 else 3,
      sides: 6,
    })

  action doChooseRiders = {
    nondet useSource = Set(hit.choice != SourceDeclined).oneOf()
    all {
      phase == RidersNeeded,
      if (useSource)
        hit' = { ...hit, phase: TripChoiceNeeded }
      else
        hit' = { ...hit, phase: DamageRollNeeded, dice: chosenPools(hit.source, useSource) },
    }
  }

  action doChooseTrip = {
    nondet useTrip = Set(hit.choice == TripPaid).oneOf()
    val acceptedDice = chosenPools(hit.source, true)
    val sourceDice = acceptedDice.get(hit.source)
    val sourceFacts = {
      dealtSneakAttackDamage: true,
      sneakAttackDiceAvailable: sourceDice.count,
    }
    all {
      phase == TripChoiceNeeded,
      cunningStrikeAvailable(sourceFacts, CunningStrikeTrip),
      sourceDice.sides == cunningStrikeCostDieSize,
      hit' = {
        ...hit,
        phase: DamageRollNeeded,
        dice: if (useTrip)
          acceptedDice.set(hit.source, {
            ...sourceDice,
            count: cunningStrikeSneakAttackDiceAfterCost(sourceFacts, CunningStrikeTrip),
          })
        else
          acceptedDice,
      },
    }
  }

  action doRollDamage = {
    nondet weaponPip = 1.to(4).oneOf()
    nondet reefPip = 1.to(6).oneOf()
    // Dagger plus ability modifier, then each actual pool's dice.
    val damage = weaponPip + 3 + hit.dice.get(SneakAttack).count * 2
      + hit.dice.get(ReefEdge).count * reefPip + hit.dice.get(PlainEdge).count * 3
    all {
      phase == DamageRollNeeded,
      // SRD playing-the-game.md:1205,1255: the roll can only spend
      // Temporary HP here, so there is no Knock Out choice. The ordinary
      // checkpoint exposes this damage only when the attack settles.
      if (hit.choice == TripPaid)
        hit' = { ...hit, phase: TripSaveNeeded, rolledDamage: damage }
      else
        hit' = { ...hit, phase: AttackComplete, targetTempHp: initialTempHp - damage },
    }
  }

  action doAnswerTripSave = {
    nondet succeeds = Set(hit.tripSaveSucceeds).oneOf()
    all {
      phase == TripSaveNeeded,
      hit' = {
        ...hit,
        phase: AttackComplete,
        targetTempHp: initialTempHp - hit.rolledDamage,
        prone: not(succeeds),
      },
    }
  }

  action doEndTurn = all {
    phase == AttackComplete,
    hit' = { ...hit, phase: NextTurn },
  }

  action step = any {
    doOpenAttack,
    doSelectTarget,
    doHit,
    doChooseRiders,
    doChooseTrip,
    doRollDamage,
    doAnswerTripSave,
    doEndTurn,
  }
}
