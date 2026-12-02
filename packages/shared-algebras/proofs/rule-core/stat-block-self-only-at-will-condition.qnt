// RAW-COVERAGE: qnt-owner RAW-STAT-BLOCK-SPELL-INVOCATION-SELF-ONLY-AT-WILL-CONDITION-001
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_RESTRICTED_SELF_ONLY_AT_WILL_CONDITION
// UNIT-PROFILE-COVERAGE: qnt-owner stat-block.spell-invocation.restricted-self-only-at-will-condition
// stat-block-self-only-at-will-condition.qnt
// SRD 5.2.1 monsters-A-Z.md:12654-12658, monsters.md:401-409,
// spells.md:3411-3422, playing-the-game.md:683-689, rules-glossary.md:451-459.
module statBlockSelfOnlyAtWillCondition {
  import statBlockSpellcastingProcedure as proc from "./stat-block-spellcasting-procedure"
  import statBlockAtWillSpellcastingGroup as atWill from "./stat-block-at-will-spellcasting-group"
  import statBlockSpellInvocation as spell from "./stat-block-spell-invocation"
  import actionTurnProcedures as turn from "./action-turn-procedures"
  import spellConcentrationSourceLifecycle as conc from "./spell-concentration-source-lifecycle"

  type SourceTime = | ActionWithoutRitual | OtherCastingTime
  type Targeting = | ImplicitSelf | SuppliedTargetList
  type JoinedCondition = {
    authoredSelfOnly: bool,
    joinedSelfOnly: bool,
    sourceTime: SourceTime,
    definitionLevel: int,
    levelOverride: spell::StatBlockSpellCastLevelOverride,
  }

  pure def spendForSelfOnlyCondition(
    resources: turn::ActionResourceState,
    section: proc::StatBlockSpellcastingActionSection,
    group: proc::StatBlockSpellcastingGroup,
    ordinal: int,
    components: proc::StatBlockSpellcastingOptionalComponents,
    joined: JoinedCondition,
    targeting: Targeting
  ): turn::ActionResourceSpendResult = {
    val noComponents = components == proc::ListedComponents({
      value: { verbal: false, somatic: false, materialRequired: false },
    })
    val outcomes = proc::statBlockSpellcastingInvocationOutcomes(group)
    val selectedRestricted =
      if (ordinal >= 0 and ordinal < outcomes.length())
        outcomes.nth(ordinal) == proc::Restricted
      else false
    val admitted = section == proc::SpellcastingBonusActions and selectedRestricted and
      noComponents and joined.authoredSelfOnly and joined.joinedSelfOnly and
      joined.sourceTime == ActionWithoutRitual and targeting == ImplicitSelf and
      joined.definitionLevel == 2 and
      spell::statBlockSpellCastLevel(joined.definitionLevel, joined.levelOverride) ==
        spell::EffectiveSpellLevel(joined.definitionLevel)
    atWill::invokeAtWillSpellcastingGroup(resources, section, group, ordinal, admitted)
  }

  pure def applySelfOnlyCondition(
    prior: conc::SourceConcentrationState,
    spend: turn::ActionResourceSpendResult,
    procedure: int,
    occurrence: int
  ): conc::SourceConcentrationState =
    if (not(spend.admitted)) prior
    else {
      val ended = conc::endSourceConcentration(prior)
      {
        concentration: conc::SpellEffectSource(procedure),
        effects: ended.effects.put(occurrence, conc::ConcentrationMaintained(procedure)),
      }
    }
}
