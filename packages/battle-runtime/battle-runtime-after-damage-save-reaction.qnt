// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY

module battleRuntimeAfterDamageSaveReaction {
  pure def afterDamageSaveReactionEligible(
    triggerMatches: bool,
    procedureAvailable: bool,
    reactionAvailable: bool,
    paymentAvailable: bool,
  ): bool =
    triggerMatches and procedureAvailable and reactionAvailable and paymentAvailable

  pure def afterDamageSaveReactionDamageDice(castLevel: int, baseDamageDice: int): int =
    if (castLevel < 1) 0 else baseDamageDice + (castLevel - 1)
}
