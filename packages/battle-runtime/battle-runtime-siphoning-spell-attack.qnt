// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SIPHONING_ATTACK_REPEAT
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-siphoning-attack-repeat

module battleRuntimeSiphoningSpellAttack {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  // .references/srd-5.2.1/spells.md:5744–5757, "Vampiric Touch".
  // The active occurrence and reach are observations from Concentration and the
  // table respectively. The selected target is supplied afresh for each attack.
  type SiphoningAttackOccurrence = { caster: int, slotLevel: int }
  type SiphoningRepeatFacts = {
    occurrence: SiphoningAttackOccurrence,
    actionActor: int,
    activeActor: int,
    witnessedTurn: int,
    activeTurn: int,
    concentrating: bool,
    durationRemaining: bool,
    magicActionAvailable: bool,
    targetInReach: bool,
  }

  pure def siphoningRepeatAdmitted(facts: SiphoningRepeatFacts): bool = all {
    facts.actionActor == facts.occurrence.caster,
    facts.activeActor == facts.occurrence.caster,
    facts.witnessedTurn == facts.activeTurn,
    facts.concentrating,
    facts.durationRemaining,
    facts.magicActionAvailable,
    facts.targetInReach,
  }

  pure def siphoningDamageDice(occurrence: SiphoningAttackOccurrence): int =
    3 + (occurrence.slotLevel - 3)

  pure def siphoningRepeatSettlement(hit: bool, dealtNecroticDamage: int,
      casterHitPoints: int, casterMaximum: int): { magicActions: int, spellSlots: int, casterHitPoints: int } =
    {
      magicActions: 1,
      spellSlots: 0,
      casterHitPoints: if (hit)
        clampHitPoints(casterHitPoints + dealtNecroticDamage / 2, casterMaximum)
      else casterHitPoints,
    }
}
