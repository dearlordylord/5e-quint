// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE

module battleRuntimeCleaveTurn {
  // RAW anchor: .references/srd-5.2.1/equipment.md, "Cleave": "If you hit a
  // creature with a melee attack roll using this weapon, you can make a melee
  // attack roll with the weapon against a second creature ... You can make this
  // extra attack only once per turn." The hit can be a Reaction attack's, on
  // another creature's turn (ASSUMPTIONS.md A228).

  type CleaveTurn = {
    // The creature whose turn it is.
    turnOf: str,
    // The attackers that made Cleave's extra attack in this turn.
    usedBy: Set[str],
  }

  pure def cleaveIsOffered(turn: CleaveTurn, attacker: str, hit: bool): bool =
    hit and not(turn.usedBy.contains(attacker))

  // The attacker's use, whatever creature has the turn, whether the extra attack hits.
  pure def afterCleaveAttack(turn: CleaveTurn, attacker: str): CleaveTurn =
    { ...turn, usedBy: turn.usedBy.union(Set(attacker)) }

  // A turn starts with a use for every attacker.
  pure def cleaveTurnOf(turnOf: str): CleaveTurn =
    { turnOf: turnOf, usedBy: Set() }
}
