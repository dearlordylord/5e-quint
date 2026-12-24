// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.retaliation-reaction-attack
module battleRuntimeRetaliationTests {
  import battleRuntimeRetaliation.* from "./battle-runtime-retaliation"

  def eligibleFacts = {
    positiveDamage: true,
    damageSourceIsSelf: false,
    damageSourceReport: DistanceReported(5),
    reactorHasReaction: true,
    reactorHasRetaliation: true,
    attackIsMeleeWeaponOrUnarmedStrike: true,
  }

  run test_retaliation_available_for_nearby_positive_damage = all {
    val available = retaliationReactionAttackAvailable(eligibleFacts)
    all {
      assert(available),
      assert(retaliationReactionAttackTargetIsDamageSource(available, 2, 2)),
      assert(not(retaliationReactionAttackTargetIsDamageSource(available, 2, 3))),
    }
  }

  run test_retaliation_rejects_missing_required_fact = all {
    all {
      assert(not(retaliationReactionAttackAvailable({ ...eligibleFacts, positiveDamage: false }))),
      assert(not(retaliationReactionAttackAvailable({ ...eligibleFacts, damageSourceIsSelf: true }))),
      assert(not(retaliationReactionAttackAvailable({ ...eligibleFacts, damageSourceReport: DistanceReported(10) }))),
      assert(not(retaliationReactionAttackAvailable({ ...eligibleFacts, reactorHasReaction: false }))),
      assert(not(retaliationReactionAttackAvailable({ ...eligibleFacts, reactorHasRetaliation: false }))),
      assert(not(retaliationReactionAttackAvailable({ ...eligibleFacts, attackIsMeleeWeaponOrUnarmedStrike: false }))),
    }
  }

  run test_retaliation_reads_the_reports_of_the_damage_source = all {
    all {
      assert(retaliationReactionAttackAvailable({ ...eligibleFacts, damageSourceReport: WithinFiveFeetReported })),
      assert(not(retaliationReactionAttackAvailable({ ...eligibleFacts, damageSourceReport: NothingReported }))),
      assert(damageSourceReportsAgree(5, true)),
      assert(damageSourceReportsAgree(10, false)),
      assert(not(damageSourceReportsAgree(10, true))),
    }
  }

  run test_question_names_the_missing_fact_only_for_a_reaction_that_could_come = all {
    all {
      assert(questionNamesDamageSourceFact(false, true, true)),
      assert(not(questionNamesDamageSourceFact(true, true, true))),
      assert(not(questionNamesDamageSourceFact(false, false, true))),
      assert(not(questionNamesDamageSourceFact(false, true, false))),
    }
  }
}
