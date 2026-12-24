// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.retaliation-reaction-attack
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
module battleRuntimeRetaliation {
  // RAW anchors:
  // - classes.md Level 10, Retaliation: when a creature within
  //   5 feet damages you, you can take a Reaction to make one melee attack
  //   against that creature, using a weapon or Unarmed Strike.
  // - UBIQUITOUS_LANGUAGE.md: Reaction, Attack, Unarmed Strike.

  // What the table said of the damage source. The distance of its attack or
  // spell is enough; a question that asks for no distance names the missing fact
  // instead, and saying nothing offers no Retaliation.
  type DamageSourceReport =
    | NothingReported
    | DistanceReported(int)
    | WithinFiveFeetReported

  type RetaliationReactionFacts = {
    positiveDamage: bool,
    damageSourceIsSelf: bool,
    damageSourceReport: DamageSourceReport,
    reactorHasReaction: bool,
    reactorHasRetaliation: bool,
    attackIsMeleeWeaponOrUnarmedStrike: bool,
  }

  pure def damageSourceReportedWithinFiveFeet(
    report: DamageSourceReport,
  ): bool =
    match report {
      | NothingReported => false
      | DistanceReported(feet) => feet <= 5
      | WithinFiveFeetReported => true
    }

  // One answer can't report a distance beyond 5 feet and a source within them.
  pure def damageSourceReportsAgree(
    distanceFeet: int,
    withinFiveFeetReported: bool,
  ): bool =
    not(withinFiveFeetReported and distanceFeet > 5)

  // Whether a question that brings damage to the creature names the missing fact.
  pure def questionNamesDamageSourceFact(
    distanceIsAsked: bool,
    reactorHasReaction: bool,
    reactorHasRetaliation: bool,
  ): bool =
    reactorHasReaction and reactorHasRetaliation and not(distanceIsAsked)

  pure def retaliationReactionAttackAvailable(
    facts: RetaliationReactionFacts,
  ): bool =
    facts.positiveDamage
      and not(facts.damageSourceIsSelf)
      and damageSourceReportedWithinFiveFeet(facts.damageSourceReport)
      and facts.reactorHasReaction
      and facts.reactorHasRetaliation
      and facts.attackIsMeleeWeaponOrUnarmedStrike

  pure def retaliationReactionAttackTargetIsDamageSource(
    available: bool,
    damageSourceId: int,
    selectedTargetId: int,
  ): bool =
    available and selectedTargetId == damageSourceId
}
