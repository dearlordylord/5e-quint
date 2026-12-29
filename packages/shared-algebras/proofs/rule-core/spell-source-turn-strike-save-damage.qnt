// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SOURCE_TURN_STRIKE_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-source-turn-strike-save-damage

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Faithful Hound": "The hound remains for
//   the duration or until the two of you are more than 300 feet apart from each
//   other." "At the start of each of your turns, the hound attempts to bite one
//   enemy within 5 feet of it. That enemy must succeed on a Dexterity saving
//   throw or take 4d8 Force damage." "On your later turns, you can take a Magic
//   action to move the hound up to 30 feet."
// - .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects of
//   the same spell cast multiple times don't combine."
//
// Scope: the hounds of one caster, and the creatures they bite. The table says
// who is an enemy of the caster, how far each creature is from a hound, and how
// far the caster is from it.
// ASSUMPTIONS.md A219: the hound bites whenever an enemy is near enough; two
// hounds of one caster don't bite one creature on the same turn; and the table
// says as the caster's turn starts how far apart the two have been since the
// casting, at the most.

module spellSourceTurnStrikeSaveDamage {
  type CreatureId = str
  type HoundId = int

  // The turns are numbered as they start.
  type Hound = { id: HoundId, castOnTurn: int, struckThisTurn: Set[CreatureId] }

  // Where one creature is as the hound looks for one to bite.
  type Prey = { creature: CreatureId, isEnemy: bool, feetFromHound: int }

  // What a bite leaves: the damage the creature takes, and the hounds.
  type Bite = { damageTaken: int, hounds: Set[Hound] }

  pure val REACH_FEET = 5
  pure val MOVE_FEET = 30
  pure val SEPARATION_FEET = 300
  pure val BITE_DICE = 4

  pure def appeared(hounds: Set[Hound], id: HoundId, turn: int): Set[Hound] =
    hounds.union(Set({ id: id, castOnTurn: turn, struckThisTurn: Set() }))

  // Any creature's turn starting frees every creature to be bitten again.
  pure def onNextTurn(hounds: Set[Hound]): Set[Hound] =
    hounds.map(hound => { ...hound, struckThisTurn: Set() })

  pure def struckByAnother(hounds: Set[Hound], id: HoundId): Set[CreatureId] =
    hounds.filter(hound => hound.id != id).map(hound => hound.struckThisTurn).flatten()

  // Whether the hound can bite the creature, wherever it is.
  pure def isCandidate(hounds: Set[Hound], id: HoundId, creature: CreatureId): bool =
    not(struckByAnother(hounds, id).contains(creature))

  pure def canBite(hounds: Set[Hound], id: HoundId, prey: Prey): bool = and {
    hounds.exists(hound => hound.id == id),
    prey.isEnemy,
    prey.feetFromHound <= REACH_FEET,
    isCandidate(hounds, id, prey.creature),
  }

  // The save avoids the damage altogether, so Evasion has nothing to halve.
  pure def afterBite(
    hounds: Set[Hound],
    id: HoundId,
    creature: CreatureId,
    succeeded: bool,
    rolled: int
  ): Bite = {
    damageTaken: if (succeeded) 0 else rolled,
    hounds: hounds.map(hound =>
      if (hound.id == id) { ...hound, struckThisTurn: Set(creature) } else hound),
  }

  pure def staysWith(mostFeetFromHound: int): bool =
    mostFeetFromHound <= SEPARATION_FEET

  pure def afterSeparation(hounds: Set[Hound], id: HoundId, mostFeetFromHound: int): Set[Hound] =
    if (staysWith(mostFeetFromHound)) hounds
    else hounds.filter(hound => hound.id != id)

  // A Magic action on one of the caster's turns after that of the casting.
  pure def isMovable(hound: Hound, turn: int, actionAvailable: bool): bool =
    actionAvailable and hound.castOnTurn < turn

  pure def moveReaches(feet: int): bool = 0 < feet and feet <= MOVE_FEET
}
