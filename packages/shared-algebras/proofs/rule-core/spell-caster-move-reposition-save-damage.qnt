// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CASTER_MOVE_REPOSITION_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-caster-move-reposition-save-damage

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Conjure Animals": "You have Advantage on
//   Strength saving throws while you're within 5 feet of the pack, and when you
//   move on your turn, you can also move the pack up to 30 feet to an
//   unoccupied space you can see. Whenever the pack moves within 10 feet of a
//   creature you can see and whenever a creature you can see enters a space
//   within 10 feet of the pack or ends its turn there, you can force that
//   creature to make a Dexterity saving throw. On a failed save, the creature
//   takes 3d10 Slashing damage. A creature makes this save only once per turn."
//
// Scope: one pack, its caster and the creatures that save against it. The table
// says what the caster sees, how far the pack moves, and when the pack or a
// creature comes within 10 feet of the other.
// ASSUMPTIONS.md A150: the pack moves only once its caster has spent movement
// this turn, and up to 30 feet over the turn, in as many parts as the caster
// likes; only a pack moved on this turn has moved near a creature; a creature
// makes one save on a turn at most, whichever trigger comes
// first; the pack's appearance gives none.

module spellCasterMoveRepositionSaveDamage {
  type CreatureId = int

  type Moment =
    | PackAppears
    | PackMovesNear
    | CreatureEnters
    | CreatureEndsTurn

  type Pack =
    | Ended
    | Present({
        caster: CreatureId,
        movedFeet: int,
        savedThisTurn: Set[CreatureId],
      })

  // A move the caster asks for with the pack.
  type PackMove = {
    currentActor: CreatureId,
    // How much movement the caster has spent this turn.
    casterMovedFeet: int,
    distanceFeet: int,
    casterSeesDestination: bool,
  }

  type MoveResult =
    | CannotMove
    | Moved(Pack)

  // One save the caster forces, as the table reports and rolls it.
  type Occurrence = {
    creature: CreatureId,
    moment: Moment,
    currentActor: CreatureId,
    casterSeesCreature: bool,
    succeeded: bool,
    rolledDamage: int,
  }

  type SaveResult =
    | NoSave
    | Saved({ damageTaken: int, pack: Pack })

  type SavingThrowAbility =
    | StrengthSave
    | OtherSave

  pure val MOVE_FEET = 30
  pure val SPELL_LEVEL = 3
  pure val DAMAGE_DICE = 3

  pure def appeared(caster: CreatureId): Pack =
    Present({ caster: caster, movedFeet: 0, savedThisTurn: Set() })

  // How many d10s a slot of this level deals.
  pure def damageDice(slotLevel: int): int =
    DAMAGE_DICE + slotLevel - SPELL_LEVEL

  pure def movePack(pack: Pack, move: PackMove): MoveResult =
    match pack {
      | Ended => CannotMove
      | Present(present) =>
          if (
            move.currentActor == present.caster and
              move.casterMovedFeet > 0 and
              move.distanceFeet > 0 and
              present.movedFeet + move.distanceFeet <= MOVE_FEET and
              move.casterSeesDestination
          )
            Moved(
              Present({
                ...present,
                movedFeet: present.movedFeet + move.distanceFeet,
              })
            )
          else CannotMove
    }

  // The pack comes near a creature only on a turn its caster moved it, and a
  // creature ends its turn only on its own. A creature may enter on any turn: it
  // may be pushed in.
  pure def momentGivesSave(movedFeet: int, occurrence: Occurrence): bool =
    match occurrence.moment {
      | PackMovesNear => movedFeet > 0
      | CreatureEnters => true
      | CreatureEndsTurn => occurrence.creature == occurrence.currentActor
      | PackAppears => false
    }

  pure def saveAgainst(pack: Pack, occurrence: Occurrence): SaveResult =
    match pack {
      | Ended => NoSave
      | Present(present) =>
          if (
            occurrence.casterSeesCreature and
              momentGivesSave(present.movedFeet, occurrence) and
              not(present.savedThisTurn.contains(occurrence.creature))
          )
            Saved({
              damageTaken:
                if (occurrence.succeeded) 0 else occurrence.rolledDamage,
              pack:
                Present({
                  ...present,
                  savedThisTurn:
                    present.savedThisTurn.union(Set(occurrence.creature)),
                }),
            })
          else NoSave
    }

  // Any creature's turn starting frees every creature to save again, and only
  // the caster's own turn lets the pack move.
  pure def onNextTurn(pack: Pack): Pack =
    match pack {
      | Ended => Ended
      | Present(present) =>
          Present({ ...present, movedFeet: 0, savedThisTurn: Set() })
    }

  // The Advantage the pack gives: its caster's, near it, on Strength saves.
  pure def givesSaveAdvantage(
    pack: Pack,
    creature: CreatureId,
    withinFiveFeet: bool,
    ability: SavingThrowAbility
  ): bool =
    match pack {
      | Ended => false
      | Present(present) =>
          creature == present.caster and
            withinFiveFeet and
            ability == StrengthSave
    }
}
