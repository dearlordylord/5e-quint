// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.TURN_END_ETHEREAL_PHASE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-turn-end-ethereal-phase

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Blink": "Roll 1d6 at the end of each of
//   your turns for the duration. On a roll of 4-6, you vanish from your current
//   plane of existence and appear in the Ethereal Plane".
// - Same entry: "You can affect and be affected only by other creatures on the
//   Ethereal Plane, and creatures on the other plane can't perceive you unless
//   they have a special ability that lets them perceive things on the Ethereal
//   Plane."
// - Same entry: "You return to the other plane at the start of your next turn
//   and when the spell ends if you are on the Ethereal Plane."
//
// Scope: the caster's own turns while the spell lasts, counted in the turn
// ends left to roll at. The space the caster returns to is the table's fact.
// ASSUMPTIONS.md A173: the minute covers ten turn ends, the turn of the casting
// included, and ends as the round after the last of them starts. A caster that
// the last roll took away returns then, or at the start of its next turn if that
// comes first. A dead caster rolls nothing.

module spellTurnEndEtherealPhase {
  type Plane = OriginPlane | EtherealPlane

  type Caster = {
    plane: Plane,
    turnEndsLeft: int,
    dead: bool,
  }

  // A roll of the spell's die takes the caster away from this number up.
  type PhaseRoll = { dieSize: int, phasesOnAtLeast: int }

  // One round a turn end: a spell of one minute covers ten.
  pure def cast(caster: Caster, durationRounds: int): Caster =
    { ...caster, turnEndsLeft: durationRounds }

  pure def rollsAtTurnEnd(caster: Caster): bool =
    caster.turnEndsLeft > 0 and not(caster.dead)

  pure def rollIsValid(roll: PhaseRoll, face: int): bool =
    1 <= face and face <= roll.dieSize

  // Everything else that ends with the turn has settled before this roll.
  pure def turnEnds(caster: Caster, roll: PhaseRoll, face: int): Caster =
    if (not(rollsAtTurnEnd(caster))) caster
    else {
      ...caster,
      turnEndsLeft: caster.turnEndsLeft - 1,
      plane: if (face >= roll.phasesOnAtLeast) EtherealPlane else caster.plane,
    }

  // Before anything else the turn starts with.
  pure def turnStarts(caster: Caster): Caster =
    { ...caster, plane: OriginPlane }

  // The minute runs out between two rounds, not as a turn of the caster starts.
  pure def roundStarts(caster: Caster): Caster =
    if (caster.turnEndsLeft > 0) caster else spellEnds(caster)

  // However the spell ends, a caster on the Ethereal Plane returns then.
  pure def spellEnds(caster: Caster): Caster =
    { ...caster, turnEndsLeft: 0, plane: OriginPlane }

  pure def affects(actor: Plane, other: Plane): bool = actor == other

  // "Dispel Magic" ends the spell on a creature that its caster can reach.
  pure def dispelledFrom(caster: Caster, dispeller: Plane): Caster =
    if (affects(dispeller, caster.plane)) spellEnds(caster)
    else caster

  pure def isPerceived(
    caster: Caster, observer: Plane, observerSeesEtherealPlane: bool
  ): bool =
    caster.plane == observer or
      (caster.plane == EtherealPlane and observerSeesEtherealPlane)
}
