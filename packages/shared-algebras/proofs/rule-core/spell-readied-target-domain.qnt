// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.READIED_RESPONSE_PROCEDURE

module spellReadiedTargetDomain {
  // RAW anchors:
  // - rules-glossary.md: Ready [Action] and Spell Attack.
  // - spells.md: Fire Bolt.
  // - UBIQUITOUS_LANGUAGE.md: Readied Spell Response and Spell Invocation.
  // - rules-glossary.md: Cover ("Total Cover").

  // A creature-or-object spell chooses its release domain once.  Keeping the
  // alternatives in one union prevents a release from carrying both target
  // records as if they were independent choices.
  type ReadiedSpellTargetDomain =
    | ReadiedSpellCreatureTarget
    | ReadiedSpellObjectTarget

  type ReadiedSpellTargetSelection =
    | NoReadiedSpellTargetSelection
    | ReadiedSpellTargetSelected({ domain: ReadiedSpellTargetDomain })
    | ConflictingReadiedSpellTargetSelection

  // What the table reports of the one target that a release names, or how many
  // creatures share the repeated effects of a spell such as Magic Missile.
  type ReadiedSpellTargetReport =
    | NoReadiedSpellTargetReport
    | ReadiedSpellTargetPlaced({ distanceFeet: int, rangeFeet: int, totalCover: bool })
    | ReadiedSpellEffectsAllocated({ targetCount: int })

  pure def readiedSpellTargetIsOutOfReach(report: ReadiedSpellTargetReport): bool =
    match report {
      | NoReadiedSpellTargetReport => false
      | ReadiedSpellTargetPlaced(placed) =>
        placed.distanceFeet > placed.rangeFeet or placed.totalCover
      | ReadiedSpellEffectsAllocated(allocated) => allocated.targetCount == 0
    }

  pure def readiedSpellTargetSelection(
    creatureTargetSelected: bool,
    objectTargetSelected: bool,
  ): ReadiedSpellTargetSelection =
    if (creatureTargetSelected and objectTargetSelected) {
      ConflictingReadiedSpellTargetSelection
    } else if (creatureTargetSelected) {
      ReadiedSpellTargetSelected({ domain: ReadiedSpellCreatureTarget })
    } else if (objectTargetSelected) {
      ReadiedSpellTargetSelected({ domain: ReadiedSpellObjectTarget })
    } else {
      NoReadiedSpellTargetSelection
    }

  pure def readiedSpellTargetSelectionLabel(
    selection: ReadiedSpellTargetSelection,
  ): str = match selection {
    | NoReadiedSpellTargetSelection => "none"
    | ReadiedSpellTargetSelected(data) => match data.domain {
        | ReadiedSpellCreatureTarget => "creature"
        | ReadiedSpellObjectTarget => "object"
      }
    | ConflictingReadiedSpellTargetSelection => "invalid"
  }
}
