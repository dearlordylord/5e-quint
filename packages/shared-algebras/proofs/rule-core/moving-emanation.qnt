// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-spirit-guardians-moving-emanation

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Spirit Guardians": "Protective spirits
//   flit around you in a 15-foot Emanation for the duration." "When you cast
//   this spell, you can designate creatures to be unaffected by it. Any other
//   creature's Speed is halved in the Emanation, and whenever the Emanation
//   enters a creature's space and whenever a creature enters the Emanation or
//   ends its turn there, the creature must make a Wisdom saving throw. On a
//   failed save, the creature takes 3d8 Radiant damage (if you are good or
//   neutral) or 3d8 Necrotic damage (if you are evil). On a successful save,
//   the creature takes half as much damage. A creature makes this save only
//   once per turn." "Using a Higher-Level Spell Slot. The damage increases by
//   1d8 for each spell slot level above 3."
// - .references/srd-5.2.1/rules-glossary.md, "Emanation [Area of Effect]":
//   the Emanation moves with its origin, which isn't in its area unless its
//   creator decides otherwise.
// - .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects
//   of the same spell cast multiple times don't combine. Instead, the most
//   potent effect ... applies".
// - .references/srd-5.2.1/rules-glossary.md, "Speed": movement already spent
//   this turn counts against a changed Speed.
//
// Scope: who a moving Emanation affects, its once-per-turn save for full or
// half damage, the member list the table reports and the Speed its members
// keep. Where creatures are is the table's: it reports each save's trigger
// and the Emanation's members (ASSUMPTIONS.md A97).

module movingEmanation {
  type EmanationCreatureId = int
  // Castings of one spell share it: their effects don't combine.
  type EmanationSpellId = int

  type EmanationSaveTrigger =
    | EmanationEntersSpace
    | CreatureEntersEmanation
    | CreatureEndsTurnInEmanation

  type MovingEmanation = {
    originId: EmanationCreatureId,
    spell: EmanationSpellId,
    // The creatures its caster designated at casting.
    unaffected: Set[EmanationCreatureId],
    damageDice: int,
    speedNumerator: int,
    speedDenominator: int,
    // The creatures the table reports in the Emanation.
    members: Set[EmanationCreatureId],
    savedThisTurn: Set[EmanationCreatureId],
  }

  type EmanationSaveResult =
    | EmanationSaveRejected
    | EmanationSaveResolved({ emanation: MovingEmanation, damage: int })

  type EmanationMembersResult =
    | EmanationMembersRejected
    | EmanationMembersSettled(MovingEmanation)

  pure val baseSpellLevel = 3
  pure val baseDamageDice = 3

  // 3d8, and 1d8 more for each slot level above 3.
  pure def damageDiceForSlot(slotLevel: int): int =
    baseDamageDice + slotLevel - baseSpellLevel

  pure def castEmanation(
    originId: EmanationCreatureId,
    spell: EmanationSpellId,
    unaffected: Set[EmanationCreatureId],
    slotLevel: int,
  ): MovingEmanation = {
    originId: originId,
    spell: spell,
    unaffected: unaffected,
    damageDice: damageDiceForSlot(slotLevel),
    speedNumerator: 1,
    speedDenominator: 2,
    members: Set(),
    savedThisTurn: Set(),
  }

  // The origin isn't in its own Emanation, and the designated creatures are
  // unaffected by it.
  pure def affects(emanation: MovingEmanation, creature: EmanationCreatureId): bool =
    creature != emanation.originId and not(emanation.unaffected.contains(creature))

  // A creature ends its turn there only on its own turn.
  pure def triggerOnItsTurn(
    trigger: EmanationSaveTrigger,
    creature: EmanationCreatureId,
    currentActor: EmanationCreatureId,
  ): bool =
    match trigger {
      | CreatureEndsTurnInEmanation => creature == currentActor
      | EmanationEntersSpace => true
      | CreatureEntersEmanation => true
    }

  pure def resolveSave(
    emanation: MovingEmanation,
    creature: EmanationCreatureId,
    trigger: EmanationSaveTrigger,
    currentActor: EmanationCreatureId,
    succeeded: bool,
    rolledDamage: int,
  ): EmanationSaveResult =
    if (
      affects(emanation, creature)
        and not(emanation.savedThisTurn.contains(creature))
        and triggerOnItsTurn(trigger, creature, currentActor)
    )
      EmanationSaveResolved({
        emanation: { ...emanation, savedThisTurn: emanation.savedThisTurn.union(Set(creature)) },
        damage: if (succeeded) rolledDamage / 2 else rolledDamage,
      })
    else EmanationSaveRejected

  // Each turn, a creature can make the save once again.
  pure def turnStarted(emanation: MovingEmanation): MovingEmanation =
    { ...emanation, savedThisTurn: Set() }

  pure def reportMembers(
    emanation: MovingEmanation,
    memberIds: Set[EmanationCreatureId],
  ): EmanationMembersResult =
    if (memberIds.forall(creature => affects(emanation, creature)))
      EmanationMembersSettled({ ...emanation, members: memberIds })
    else EmanationMembersRejected

  // A smaller ratio slows more: of one spell's Emanations the creature is a
  // member of, the most potent applies.
  pure def slowsMore(first: MovingEmanation, second: MovingEmanation): bool =
    first.speedNumerator * second.speedDenominator
      < second.speedNumerator * first.speedDenominator

  // Of each spell's Emanations the creature is a member of, the one that
  // applies: the most potent, and of equally potent castings one only (which
  // one doesn't change the Speed).
  pure def applyingEmanations(
    emanations: Set[MovingEmanation],
    creature: EmanationCreatureId,
  ): Set[MovingEmanation] = {
    val memberOf = emanations.filter(emanation => emanation.members.contains(creature))
    memberOf.filter(emanation =>
      memberOf.forall(other =>
        other == emanation
          or other.spell != emanation.spell
          or slowsMore(emanation, other)
          or (not(slowsMore(other, emanation)) and emanation.originId < other.originId)
      )
    )
  }

  pure def speedFeet(
    baseSpeedFeet: int,
    emanations: Set[MovingEmanation],
    creature: EmanationCreatureId,
  ): int = {
    val applying = applyingEmanations(emanations, creature)
    val numerator = applying.fold(1, (product, emanation) => product * emanation.speedNumerator)
    val denominator = applying.fold(1, (product, emanation) => product * emanation.speedDenominator)
    baseSpeedFeet * numerator / denominator
  }

  pure def remainingMovementFeet(
    baseSpeedFeet: int,
    spentFeet: int,
    emanations: Set[MovingEmanation],
    creature: EmanationCreatureId,
  ): int = {
    val left = speedFeet(baseSpeedFeet, emanations, creature) - spentFeet
    if (left > 0) left else 0
  }
}
