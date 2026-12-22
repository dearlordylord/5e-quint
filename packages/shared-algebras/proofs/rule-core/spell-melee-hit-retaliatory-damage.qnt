// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MELEE_HIT_RETALIATORY_DAMAGE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-melee-hit-retaliatory-damage

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Fire Shield": "The flames provide you
//   with a warm shield or a chill shield, as you choose. The warm shield
//   grants you Resistance to Cold damage, and the chill shield grants you
//   Resistance to Fire damage. In addition, whenever a creature within 5 feet
//   of you hits you with a melee attack roll, the shield erupts with flame.
//   The attacker takes 2d8 Fire damage from a warm shield or 2d8 Cold damage
//   from a chill shield."
// - .references/srd-5.2.1/spells.md, "Combining Spell Effects": "the effects
//   of the same spell cast multiple times don't combine. Instead, the most
//   potent effect ... applies".
//
// Scope: which hits make the shield erupt, when the damage is dealt, once per
// attack roll and after the attack (ASSUMPTIONS.md A111), and which mode a
// creature with several castings has. The damage roll's total, what changes it
// and what taking it causes are the damage owners'.

module spellMeleeHitRetaliatoryDamage {
  type ShieldCreatureId = int
  type ShieldAttackRollId = int
  // A damage type, by number.
  type ShieldDamageType = int

  type ShieldMode = {
    dealtDamageType: ShieldDamageType,
    resistedDamageType: ShieldDamageType,
  }

  type RetaliatingShield = {
    ownerId: ShieldCreatureId,
    mode: ShieldMode,
    attackerWithinFeet: int,
  }

  // What the hit tells of how far the attacker is from the creature it hit:
  // the table stated it, the attack's reach bounds it, or nothing does.
  type AttackerDistance =
    | DistanceStated(int)
    | DistanceWithinReach(int)
    | DistanceNotGiven

  type AttackHit = {
    attackRollId: ShieldAttackRollId,
    attackerId: ShieldCreatureId,
    hitCreatureId: ShieldCreatureId,
    meleeAttackRoll: bool,
    distance: AttackerDistance,
  }

  type Eruption =
    | NoEruption
    | EruptionDue
    // The table is asked the distance before the damage is rolled.
    | EruptionTurnsOnDistance

  type PendingEruption = {
    attackRollId: ShieldAttackRollId,
    attackerId: ShieldCreatureId,
    ownerId: ShieldCreatureId,
    damageType: ShieldDamageType,
    distanceAsked: bool,
  }

  pure def castShield(
    ownerId: ShieldCreatureId,
    mode: ShieldMode,
    attackerWithinFeet: int,
  ): RetaliatingShield =
    { ownerId: ownerId, mode: mode, attackerWithinFeet: attackerWithinFeet }

  // Castings of one spell don't combine: a creature's new shield replaces the
  // one it had.
  pure def withShield(
    shields: Set[RetaliatingShield],
    shield: RetaliatingShield,
  ): Set[RetaliatingShield] =
    shields.filter(other => other.ownerId != shield.ownerId).union(Set(shield))

  pure def shieldResists(
    shields: Set[RetaliatingShield],
    creatureId: ShieldCreatureId,
    damageType: ShieldDamageType,
  ): bool =
    shields.exists(shield =>
      shield.ownerId == creatureId
        and shield.mode.resistedDamageType == damageType
    )

  pure def eruption(shield: RetaliatingShield, hit: AttackHit): Eruption =
    if (not(hit.meleeAttackRoll) or hit.hitCreatureId != shield.ownerId)
      NoEruption
    else
      match hit.distance {
        | DistanceStated(feet) =>
            if (feet <= shield.attackerWithinFeet) EruptionDue else NoEruption
        | DistanceWithinReach(reachFeet) =>
            if (reachFeet <= shield.attackerWithinFeet) EruptionDue
            else EruptionTurnsOnDistance
        | DistanceNotGiven => EruptionTurnsOnDistance
      }

  pure def pendingEruption(
    shield: RetaliatingShield,
    hit: AttackHit,
    distanceAsked: bool,
  ): PendingEruption =
    {
      attackRollId: hit.attackRollId,
      attackerId: hit.attackerId,
      ownerId: shield.ownerId,
      damageType: shield.mode.dealtDamageType,
      distanceAsked: distanceAsked,
    }

  pure def eruptionNoted(
    pending: List[PendingEruption],
    hit: AttackHit,
  ): bool =
    pending.indices().exists(index =>
      pending[index].attackRollId == hit.attackRollId
        and pending[index].attackerId == hit.attackerId
        and pending[index].ownerId == hit.hitCreatureId
    )

  // The eruptions due after a hit. An attack that a Reaction interrupted
  // settles its hit again, so one attack roll's hit erupts once.
  pure def afterHit(
    pending: List[PendingEruption],
    shield: RetaliatingShield,
    hit: AttackHit,
  ): List[PendingEruption] =
    if (eruptionNoted(pending, hit)) pending
    else
      match eruption(shield, hit) {
        | NoEruption => pending
        | EruptionDue => pending.append(pendingEruption(shield, hit, false))
        | EruptionTurnsOnDistance =>
            pending.append(pendingEruption(shield, hit, true))
      }

  // The eruptions to deal now: none until every attack and what interrupted
  // it is over, then the first hit's first. The shield's owner having dropped
  // or its spell having ended by then changes nothing; an attacker that died
  // takes no damage.
  pure def dueEruptions(
    pending: List[PendingEruption],
    procedureOpen: bool,
    deadCreatures: Set[ShieldCreatureId],
  ): List[PendingEruption] =
    if (procedureOpen) []
    else pending.select(erupting => not(deadCreatures.contains(erupting.attackerId)))

  // Whether an eruption deals its damage, once the table said how far the
  // attacker is when that was asked.
  pure def eruptionDealsDamage(
    erupting: PendingEruption,
    shield: RetaliatingShield,
    answeredFeet: int,
  ): bool =
    not(erupting.distanceAsked) or answeredFeet <= shield.attackerWithinFeet
}
