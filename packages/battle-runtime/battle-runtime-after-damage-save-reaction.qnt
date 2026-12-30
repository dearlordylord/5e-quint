// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY

module battleRuntimeAfterDamageSaveReaction {
  // The save is the damager's, so there is none to ask for once it is dead
  // (ASSUMPTIONS.md A73, A88). A dying creature is still alive.
  pure def afterDamageSaveReactionEligible(
    triggerMatches: bool,
    damagerIsAlive: bool,
    procedureAvailable: bool,
    reactionAvailable: bool,
    paymentAvailable: bool,
  ): bool =
    triggerMatches and damagerIsAlive and procedureAvailable and reactionAvailable and paymentAvailable

  pure def afterDamageSaveReactionDamageDice(castLevel: int, baseDamageDice: int): int =
    if (castLevel < 1) 0 else baseDamageDice + (castLevel - 1)
}
