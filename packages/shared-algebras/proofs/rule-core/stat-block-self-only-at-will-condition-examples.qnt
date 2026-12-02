// RAW-COVERAGE: verification-owner:qnt-proof RAW-STAT-BLOCK-SPELL-INVOCATION-SELF-ONLY-AT-WILL-CONDITION-001
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof stat-block.spell-invocation.restricted-self-only-at-will-condition
// stat-block-self-only-at-will-condition-examples.qnt, beside the core
module statBlockSelfOnlyAtWillConditionExamples {
  import statBlockSelfOnlyAtWillCondition.* from "./stat-block-self-only-at-will-condition"
  import statBlockSpellcastingProcedure as proc from "./stat-block-spellcasting-procedure"
  import statBlockSpellInvocation as spell from "./stat-block-spell-invocation"
  import spellConcentrationSourceLifecycle as conc from "./spell-concentration-source-lifecycle"
  import attackDamageComposition.* from "./attack-damage-composition"

  pure val ready = {
    actionQuota: ActionAvailable, bonusActionAvailable: true, currentActorOwnsTurn: true,
  }
  pure val group = proc::AtWillGroup({ invocations: List(proc::Restricted) })
  pure val waived = proc::ListedComponents({
    value: { verbal: false, somatic: false, materialRequired: false },
  })
  pure val joined = {
    authoredSelfOnly: true, joinedSelfOnly: true, sourceTime: ActionWithoutRitual,
    definitionLevel: 2, levelOverride: spell::DefinitionSpellLevel,
  }
  pure val prior = {
    concentration: conc::SpellEffectSource(7),
    effects: Map(70 -> conc::ConcentrationMaintained(7), 80 -> conc::DurationMaintained),
  }

  run test_self_only_at_will_cast_and_cleanup = {
    val cast = spendForSelfOnlyCondition(ready, proc::SpellcastingBonusActions, group, 0, waived, joined, ImplicitSelf)
    val active = applySelfOnlyCondition(prior, cast, 9, 90)
    val repeated = spendForSelfOnlyCondition(cast.resources, proc::SpellcastingBonusActions, group, 0, waived, joined, ImplicitSelf)
    all {
      assert(cast.admitted),
      assert(cast.resources.actionQuota == ActionAvailable),
      assert(not(cast.resources.bonusActionAvailable)),
      assert(active.concentration == conc::SpellEffectSource(9)),
      assert(active.effects == Map(80 -> conc::DurationMaintained, 90 -> conc::ConcentrationMaintained(9))),
      assert(not(repeated.admitted)),
      assert(repeated.resources == cast.resources),
      assert(applySelfOnlyCondition(active, repeated, 9, 91) == active),
      assert(conc::endSourceConcentration(active) == {
        concentration: conc::NoConcentrationSource,
        effects: Map(80 -> conc::DurationMaintained),
      }),
    }
  }

  run test_self_only_at_will_rejections_are_atomic = {
    val suppliedTarget = spendForSelfOnlyCondition(ready, proc::SpellcastingBonusActions, group, 0, waived, joined, SuppliedTargetList)
    val wrongTime = spendForSelfOnlyCondition(ready, proc::SpellcastingBonusActions, group, 0, waived,
      joined.with("sourceTime", OtherCastingTime), ImplicitSelf)
    val wrongDefinitionLevel = spendForSelfOnlyCondition(ready, proc::SpellcastingBonusActions, group, 0, waived,
      joined.with("definitionLevel", 3), ImplicitSelf)
    all {
      assert(suppliedTarget == { resources: ready, admitted: false }),
      assert(wrongTime == { resources: ready, admitted: false }),
      assert(wrongDefinitionLevel == { resources: ready, admitted: false }),
      assert(applySelfOnlyCondition(prior, suppliedTarget, 9, 90) == prior),
      assert(applySelfOnlyCondition(prior, wrongTime, 9, 90) == prior),
      assert(applySelfOnlyCondition(prior, wrongDefinitionLevel, 9, 90) == prior),
    }
  }
}
