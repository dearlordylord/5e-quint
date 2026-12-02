// -*- mode: Bluespec; -*-

// SRD 5.2.1, classes.md:4848-4850. Each creature has its own expiry
// for the feature bearer. A roll uses the prior grant before its result
// can establish another one.
module unitFeatureStudiedAttacksCore {
  import d20TestRollMode.* from "./d20-test-roll-mode"

  type StudiedAttackGrant[t] = { target: t, expiresAtTurn: int }

  pure def studiedAttackRollMode(
    grants: Set[StudiedAttackGrant[t]],
    target: t,
    otherSources: D20TestRollModeSources,
  ): D20TestRollMode =
    d20TestRollModeFromSources({
      ...otherSources,
      advantage: otherSources.advantage or grants.exists(grant => grant.target == target),
    })

  pure def afterStudiedCreatureAttackRoll(
    grants: Set[StudiedAttackGrant[t]],
    target: t,
    hit: bool,
    expiresAtTurn: int,
  ): Set[StudiedAttackGrant[t]] = {
    val remaining = grants.filter(grant => grant.target != target)
    if (hit) remaining
    else remaining.union(Set({ target: target, expiresAtTurn: expiresAtTurn }))
  }

  pure def expireStudiedAttackGrants(
    grants: Set[StudiedAttackGrant[t]],
    endedTurn: int,
  ): Set[StudiedAttackGrant[t]] =
    grants.filter(grant => grant.expiresAtTurn > endedTurn)
}
