// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.WORN_THROWN_DETONATION

module battleRuntimeWornItemDetonationMbt {
  import wornItemDetonationCore.* from "../shared-algebras/proofs/rule-core/worn-item-detonation-core"

  // RAW anchor: .references/srd-5.2.1/magic-items.md, Necklace of Fireballs, and
  // .references/srd-5.2.1/spells.md, Antimagic Field, Gaseous Form and Resilient
  // Sphere.
  //
  // The wearer throws charges on its turns until none are left. A spell on the
  // wearer or on a creature near it can be in the way for the whole trace. The
  // runtime offers the numbers of charges that the model lets it throw, lists the
  // creatures that the model lets the detonation reach, and deals what it deals.

  pure val WEARER = "wearer"
  pure val NEAR = "near"
  pure val FAR = "far"
  pure val CREATURES = Set(WEARER, NEAR, FAR)
  // More than one trace can deal, so nobody falls.
  pure val HIT_POINTS = 1000

  pure val PRINT: Detonation = {
    throwRangeFeet: 60,
    saveDc: 15,
    dieSize: 6,
    dice: 8,
    dicePerFurtherCharge: 1,
    maximumDice: 12,
  }

  type DetonationWitnessState = {
    qItem: ThrowingItem,
    qCreatures: str -> AreaCreature,
    qOffered: Set[int],
    qReached: Set[str],
  }

  var qState: DetonationWitnessState

  pure def observed(
    necklace: ThrowingItem,
    creatures: str -> AreaCreature,
  ): DetonationWitnessState = {
    qItem: necklace,
    qCreatures: creatures,
    qOffered: 1.to(9).filter(count => canThrowCharges(necklace, count)),
    qReached: CREATURES.filter(name => detonationReaches(creatures.get(name))),
  }

  action init = {
    nondet charges = 1.to(9).oneOf()
    nondet spell = Set("none", "gaseousForm", "antimagicField", "resilientSphere").oneOf()
    nondet spellOn = Set(WEARER, NEAR).oneOf()
    qState' = observed(
      {
        charges: charges,
        worn: true,
        wearerCanHandleObjects: not(spell == "gaseousForm" and spellOn == WEARER),
        wearerInsideAntimagic: spell == "antimagicField" and spellOn == WEARER,
        magicActionAvailable: true,
      },
      CREATURES.mapBy(name => {
        hitPoints: HIT_POINTS,
        insideAntimagic: spell == "antimagicField" and spellOn == name,
        // The barrier parts whoever is inside it from everybody else.
        behindBarrier: spell == "resilientSphere" and (spellOn == WEARER) != (spellOn == name),
      })
    )
  }

  action doThrow = {
    nondet count = 1.to(9).oneOf()
    nondet affected = CREATURES.powerset().oneOf()
    // Every die shows this face.
    nondet face = 1.to(6).oneOf()
    // The others roll one less than the DC.
    nondet saved = CREATURES.powerset().oneOf()
    val rolled = face * detonationDice(PRINT, count)
    all {
      qState.qOffered.contains(count),
      affected.subseteq(qState.qReached),
      match throwCharges(
        qState.qItem,
        PRINT,
        { count: count, distanceFeet: PRINT.throwRangeFeet, rolled: rolled }
      ) {
        | RejectedThrow => qState' = qState
        | ResolvedThrow(left) => qState' = observed(
            left,
            CREATURES.mapBy(name => {
              val creature = qState.qCreatures.get(name)
              val saveTotal = if (saved.contains(name)) PRINT.saveDc else PRINT.saveDc - 1
              if (affected.contains(name)) afterDetonation(PRINT, rolled, creature, saveTotal)
              else creature
            })
          )
      },
    }
  }

  action doNextRound =
    qState' = observed({ ...qState.qItem, magicActionAvailable: true }, qState.qCreatures)

  action step = any {
    doThrow,
    doNextRound,
  }
}
