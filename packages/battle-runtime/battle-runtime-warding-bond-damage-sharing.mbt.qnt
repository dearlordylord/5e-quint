// -*- mode: Bluespec; -*-

// Replays the Warding Bond damage-sharing core against production battles.
//
// The source may cast the spell on the ward before the first step. After that
// only a rival caster casts it, on the ward, the source or a bystander.
//
// Intentionally out of scope: a caster whose bond is active casting the spell
// on a third creature. Issue #1465 tracks that runtime bug.

module battleRuntimeWardingBondDamageSharingMbt {
  import battleRuntimeWardingBondDamageSharing.* from "./battle-runtime-warding-bond-damage-sharing"

  var qSourceHitPoints: int
  var qRivalHitPoints: int
  var qWardHitPoints: int
  var qSourceBondPresent: bool
  var qRivalBondPresent: bool
  // Scenario bound only: a third failed Death Saving Throw would kill the ward.
  var qHitsOnDownedWard: int

  pure val CONNECTION_RANGE_FEET = 60
  pure val POISON_SPRAY_DIE = 12

  def sourceBond: WardingBondDamageSharingState = {
    sourceHitPoints: qSourceHitPoints,
    wardHitPoints: qWardHitPoints,
    bondPresent: qSourceBondPresent,
    sourceTookSharedDamage: false,
  }

  def rivalBond: WardingBondDamageSharingState = {
    sourceHitPoints: qRivalHitPoints,
    wardHitPoints: qWardHitPoints,
    bondPresent: qRivalBondPresent,
    sourceTookSharedDamage: false,
  }

  action init = {
    nondet sourceHitPoints = 0.to(12).oneOf()
    nondet rivalHitPoints = 1.to(12).oneOf()
    nondet wardHitPoints = 0.to(12).oneOf()
    nondet bondPresent = Set(true, false).oneOf()
    val initial = wardingBondDamageSharingInitialState(
      sourceHitPoints,
      wardHitPoints,
      bondPresent,
    )
    all {
      not(bondPresent) or sourceHitPoints > 0,
      qSourceHitPoints' = initial.sourceHitPoints,
      qRivalHitPoints' = rivalHitPoints,
      qWardHitPoints' = initial.wardHitPoints,
      qSourceBondPresent' = initial.bondPresent,
      qRivalBondPresent' = false,
      qHitsOnDownedWard' = 0,
    }
  }

  // Everybody can take a few hits, and the source has bonded with the ward.
  action initWarded = {
    nondet sourceHitPoints = 30.to(40).oneOf()
    nondet rivalHitPoints = 30.to(40).oneOf()
    nondet wardHitPoints = 30.to(40).oneOf()
    all {
      qSourceHitPoints' = sourceHitPoints,
      qRivalHitPoints' = rivalHitPoints,
      qWardHitPoints' = wardHitPoints,
      qSourceBondPresent' = true,
      qRivalBondPresent' = false,
      qHitsOnDownedWard' = 0,
    }
  }

  // An incoming damage of 0 is an attack that misses.
  action doDamageWard = {
    nondet incomingDamage = 0.to(POISON_SPRAY_DIE).oneOf()
    val fill = { incomingDamage: incomingDamage }
    val hitsDownedWard = qWardHitPoints == 0 and incomingDamage > 0
    val fromSource = resolveWardingBondSharedDamage(sourceBond, fill)
    val fromRival = resolveWardingBondSharedDamage(rivalBond, fill)
    all {
      not(hitsDownedWard) or qHitsOnDownedWard < 2,
      qSourceHitPoints' = fromSource.sourceHitPoints,
      qRivalHitPoints' = fromRival.sourceHitPoints,
      qWardHitPoints' =
        if (qRivalBondPresent) fromRival.wardHitPoints else fromSource.wardHitPoints,
      qSourceBondPresent' = fromSource.bondPresent,
      qRivalBondPresent' = fromRival.bondPresent,
      qHitsOnDownedWard' = qHitsOnDownedWard + (if (hitsDownedWard) 1 else 0),
    }
  }

  // A Warhammer hits the ward: "If you hit a creature with this weapon, you can
  // push the creature up to 10 feet straight away from yourself"
  // (equipment.md:104). The attacker orders the push and the damage
  // (ASSUMPTIONS.md A88). `apartFeet` is how far the push leaves the ward from
  // whoever wears the other ring.
  action doStrikeAndPush = {
    nondet damage = 4.to(11).oneOf()
    nondet pushFirst = Set(true, false).oneOf()
    // 0 feet: the attacker declines the push.
    nondet apartFeet = Set(0, 60, 61, 65).oneOf()
    val separated = apartFeet > CONNECTION_RANGE_FEET
    val fill = { incomingDamage: damage }
    def struck(bond: WardingBondDamageSharingState): WardingBondDamageSharingState =
      if (pushFirst)
        resolveWardingBondSharedDamage(resolveWardingBondCleanup(bond, separated, false), fill)
      else
        resolveWardingBondCleanup(resolveWardingBondSharedDamage(bond, fill), separated, false)
    val fromSource = struck(sourceBond)
    val fromRival = struck(rivalBond)
    all {
      // A hit on a creature at 0 Hit Points from beside it is a Critical Hit.
      qWardHitPoints > 0,
      qSourceHitPoints' = fromSource.sourceHitPoints,
      qRivalHitPoints' = fromRival.sourceHitPoints,
      qWardHitPoints' =
        if (qRivalBondPresent) fromRival.wardHitPoints else fromSource.wardHitPoints,
      qSourceBondPresent' = fromSource.bondPresent,
      qRivalBondPresent' = fromRival.bondPresent,
      qHitsOnDownedWard' = qHitsOnDownedWard,
    }
  }

  action doMeasureDistance = {
    nondet distanceFeet = Set(5, 60, 61, 120).oneOf()
    val separated = distanceFeet > CONNECTION_RANGE_FEET
    all {
      qSourceBondPresent' =
        resolveWardingBondCleanup(sourceBond, separated, false).bondPresent,
      qRivalBondPresent' =
        resolveWardingBondCleanup(rivalBond, separated, false).bondPresent,
      qSourceHitPoints' = qSourceHitPoints,
      qRivalHitPoints' = qRivalHitPoints,
      qWardHitPoints' = qWardHitPoints,
      qHitsOnDownedWard' = qHitsOnDownedWard,
    }
  }

  action doRivalCast = {
    nondet target = Set("ward", "source", "bystander").oneOf()
    val onConnectedCreature = target != "bystander"
    all {
      qRivalHitPoints > 0,
      not(qRivalBondPresent) or target == "ward",
      qSourceBondPresent' =
        resolveWardingBondCleanup(sourceBond, false, onConnectedCreature).bondPresent,
      qRivalBondPresent' =
        wardingBondDamageSharingInitialState(
          qRivalHitPoints,
          qWardHitPoints,
          target == "ward",
        ).bondPresent,
      qSourceHitPoints' = qSourceHitPoints,
      qRivalHitPoints' = qRivalHitPoints,
      qWardHitPoints' = qWardHitPoints,
      qHitsOnDownedWard' = qHitsOnDownedWard,
    }
  }

  action step = any {
    doDamageWard,
    doStrikeAndPush,
    doMeasureDistance,
    doRivalCast,
  }

  // Few of `step`'s short traces push a warded creature too far. These do.
  action stepPushes = any {
    doStrikeAndPush,
    doRivalCast,
  }
}
