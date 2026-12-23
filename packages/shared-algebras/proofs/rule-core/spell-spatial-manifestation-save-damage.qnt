// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SPATIAL_MANIFESTATION_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-spatial-manifestation-save-damage

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Guardian of Faith": "Any enemy that
//   moves to a space within 10 feet of the guardian for the first time on a
//   turn or starts its turn there makes a Dexterity saving throw, taking 20
//   Radiant damage on a failed save or half as much damage on a successful one.
//   The guardian vanishes when it has dealt a total of 60 damage."
// - .references/srd-5.2.1/rules-glossary.md, "Resistance": "damage of that type
//   is halved against you (round down)."
//
// Scope: one guardian and the creatures that save against it. The table says
// who is an enemy of the caster and when one enters the area or starts its turn
// there.
// ASSUMPTIONS.md A146: a creature makes one save on a turn at most, whichever
// trigger comes first; the damage a creature takes counts towards the total,
// with what its Temporary Hit Points absorb and what is left over at 0 Hit
// Points; the damage of a curse on it doesn't; and the damage that reaches the
// total is dealt in full.

module spellSpatialManifestationSaveDamage {
  type CreatureId = int

  type Moment =
    | ManifestationAppears
    | CreatureEnters
    | CreatureStartsTurn
    | CreatureEndsTurn

  type Defense =
    | OrdinaryDefense
    | ResistantToDamage
    | ImmuneToDamage

  type Manifestation =
    | Vanished
    | Present({ damageDealt: int, savedThisTurn: Set[CreatureId] })

  // One creature's save, as the table reports and rolls it.
  type Occurrence = {
    creature: CreatureId,
    isEnemy: bool,
    moment: Moment,
    currentActor: CreatureId,
    succeeded: bool,
    defense: Defense,
    // The extra damage of the caster's curse on the creature, after its own
    // defenses. No save halves it.
    curseDamage: int,
  }

  type SaveResult =
    | NoSave
    | Saved({ damageTaken: int, manifestation: Manifestation })

  pure val FIXED_DAMAGE = 20
  pure val DAMAGE_TOTAL = 60

  pure val appeared: Manifestation =
    Present({ damageDealt: 0, savedThisTurn: Set() })

  // A creature starts its turn only on its own turn. It enters on any.
  pure def momentGivesSave(occurrence: Occurrence): bool =
    match occurrence.moment {
      | CreatureEnters => true
      | CreatureStartsTurn => occurrence.creature == occurrence.currentActor
      | ManifestationAppears => false
      | CreatureEndsTurn => false
    }

  pure def afterDefense(damage: int, defense: Defense): int =
    match defense {
      | OrdinaryDefense => damage
      | ResistantToDamage => damage / 2
      | ImmuneToDamage => 0
    }

  // The spell's own damage to the creature.
  pure def ownDamage(occurrence: Occurrence): int =
    afterDefense(
      if (occurrence.succeeded) FIXED_DAMAGE / 2 else FIXED_DAMAGE,
      occurrence.defense
    )

  pure def saveAgainst(
    manifestation: Manifestation,
    occurrence: Occurrence
  ): SaveResult =
    match manifestation {
      | Vanished => NoSave
      | Present(guardian) =>
          if (
            not(occurrence.isEnemy) or
              not(momentGivesSave(occurrence)) or
              guardian.savedThisTurn.contains(occurrence.creature)
          )
            NoSave
          else {
            val own = ownDamage(occurrence)
            val dealt = guardian.damageDealt + own
            Saved({
              damageTaken: own + occurrence.curseDamage,
              manifestation:
                if (dealt >= DAMAGE_TOTAL) Vanished
                else
                  Present({
                    damageDealt: dealt,
                    savedThisTurn:
                      guardian.savedThisTurn.union(Set(occurrence.creature)),
                  }),
            })
          }
    }

  // Any creature's turn starting frees every creature to save again.
  pure def onNextTurn(manifestation: Manifestation): Manifestation =
    match manifestation {
      | Vanished => Vanished
      | Present(guardian) => Present({ ...guardian, savedThisTurn: Set() })
    }
}
