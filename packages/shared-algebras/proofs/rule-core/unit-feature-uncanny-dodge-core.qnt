// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// SRD classes.md:7087. The original reaction-reduction owner imports this rule.
module unitFeatureUncannyDodgeCore {
  import hitPointDamage.* from "./hit-point-damage"

  type UncannyDodgeFacts = {
    attackerSeen: bool,
    hitWithAttackRoll: bool,
    incomingDamage: int,
  }

  pure def uncannyDodgeDamage(facts: UncannyDodgeFacts): int =
    if (facts.attackerSeen and facts.hitWithAttackRoll) nonnegative(facts.incomingDamage) / 2
    else nonnegative(facts.incomingDamage)
}
