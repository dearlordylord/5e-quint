// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.THROWN_WEAPON_BOLT

module battleRuntimeThrownWeaponBoltMbt {
  import thrownWeaponBoltCore.* from "../shared-algebras/proofs/rule-core/thrown-weapon-bolt-core"

  // RAW anchor: .references/srd-5.2.1/magic-items.md, Javelin of Lightning, and
  // .references/srd-5.2.1/spells.md, Antimagic Field, Gaseous Form and Resilient
  // Sphere.
  //
  // A Fighter has one or two javelins, in hand, at the belt or on the ground, and
  // makes one or two attacks with each Attack action. A spell on the Fighter or on
  // a creature near them can be in the way for the whole trace. The runtime offers
  // the bolts that the model lets the Fighter throw, lists the creatures that the
  // model lets a bolt reach, and deals what it deals. A bolt can go where it reaches
  // nobody.

  pure val THROWER = "thrower"
  pure val NEAR = "near"
  pure val FAR = "far"
  pure val OTHERS = Set(NEAR, FAR)
  // Two bolts deal 48 at most, so nobody falls.
  pure val HIT_POINTS = 1000

  pure val PRINT: BoltPrint = {
    targetRangeFeet: 120,
    saveDc: 13,
    dice: 4,
    dieSize: 6,
  }

  type BoltWitnessState = {
    qAttacks: int,
    qThrower: BoltThrower,
    qWeapons: str -> BoltWeapon,
    qOthers: str -> LineCreature,
    qReached: Set[str],
    qOffered: Set[str],
  }

  var qState: BoltWitnessState

  pure def observed(
    attacks: int,
    thrower: BoltThrower,
    weapons: str -> BoltWeapon,
    others: str -> LineCreature,
  ): BoltWitnessState = {
    val reached = OTHERS.filter(name => boltReaches(others.get(name)))
    {
      qAttacks: attacks,
      qThrower: thrower,
      qWeapons: weapons,
      qOthers: others,
      qReached: reached,
      qOffered: weapons.keys().filter(name => canThrowBolt(thrower, weapons.get(name))),
    }
  }

  pure def armed(
    arrangement: str,
    firstReady: bool,
    secondReady: bool,
  ): str -> BoltWeapon = {
    pure def alone(place: WeaponPlace): str -> BoltWeapon =
      Set("first").mapBy(_ => { place: place, boltReady: firstReady })
    pure def both(first: WeaponPlace, second: WeaponPlace): str -> BoltWeapon =
      Set("first", "second").mapBy(name =>
      if (name == "first") { place: first, boltReady: firstReady }
      else { place: second, boltReady: secondReady }
    )
    if (arrangement == "held") both(Held, Carried(true))
    else if (arrangement == "handsFull") both(Carried(false), Held)
    else if (arrangement == "belt") alone(Carried(true))
    else alone(OnGround)
  }

  action init = {
    nondet arrangement = Set("held", "handsFull", "belt", "ground").oneOf()
    nondet firstReady = Bool.oneOf()
    nondet secondReady = Bool.oneOf()
    nondet attacks = Set(1, 2).oneOf()
    nondet spell = Set("none", "gaseousForm", "antimagicField", "resilientSphere").oneOf()
    nondet spellOn = Set(THROWER, NEAR).oneOf()
    qState' = observed(
      attacks,
      {
        attacksLeft: attacks,
        formWieldsWeapon: true,
        canAttack: not(spell == "gaseousForm" and spellOn == THROWER),
        insideAntimagic: spell == "antimagicField" and spellOn == THROWER,
      },
      armed(arrangement, firstReady, secondReady),
      OTHERS.mapBy(name => {
        hitPoints: HIT_POINTS,
        insideAntimagic: spell == "antimagicField" and spellOn == name,
        // The barrier parts whoever is inside it from everybody else.
        behindBarrier: spell == "resilientSphere" and (spellOn == THROWER or spellOn == name),
      })
    )
  }

  action doBolt = {
    nondet name = Set("first", "second").oneOf()
    nondet affected = OTHERS.powerset().oneOf()
    // Every die shows this face.
    nondet face = 1.to(6).oneOf()
    // The others roll one less than the DC.
    nondet saved = OTHERS.powerset().oneOf()
    // Nobody rolls for a bolt that no creature is in.
    val rolled = if (affected == Set()) 0 else face * PRINT.dice
    all {
      qState.qOffered.contains(name),
      affected.subseteq(qState.qReached),
      match throwBolt(
        qState.qThrower,
        qState.qWeapons.get(name),
        PRINT,
        {
          targetDistanceFeet: PRINT.targetRangeFeet,
          creaturesInLine: affected.size(),
          rolled: rolled,
        }
      ) {
        | RejectedBolt => qState' = qState
        | ResolvedBolt(after) => qState' = observed(
            qState.qAttacks,
            after.thrower,
            qState.qWeapons.set(name, after.weapon),
            OTHERS.mapBy(other => {
              val creature = qState.qOthers.get(other)
              val saveTotal = if (saved.contains(other)) PRINT.saveDc else PRINT.saveDc - 1
              if (affected.contains(other)) afterBolt(PRINT, rolled, creature, saveTotal)
              else creature
            })
          )
      },
    }
  }

  // An ordinary attack that misses costs the same attack.
  action doMiss = all {
    qState.qThrower.canAttack,
    qState.qThrower.attacksLeft >= 1,
    not(qState.qOthers.get(FAR).behindBarrier),
    qState' = observed(
      qState.qAttacks,
      { ...qState.qThrower, attacksLeft: qState.qThrower.attacksLeft - 1 },
      qState.qWeapons,
      qState.qOthers
    ),
  }

  action doNextRound = qState' = observed(
    qState.qAttacks,
    { ...qState.qThrower, attacksLeft: qState.qAttacks },
    qState.qWeapons,
    qState.qOthers
  )

  action step = any {
    doBolt,
    doMiss,
    doNextRound,
  }
}
