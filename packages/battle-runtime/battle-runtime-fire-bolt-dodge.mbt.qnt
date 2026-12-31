// SRD classes.md:7087. The existing Core procedure owns the reduction and cost.
module fireBoltDodge {
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import unitFeatureReactionReductionCore.* from "../shared-algebras/proofs/rule-core/unit-feature-reaction-reduction-core"
  type State = { phase: int, damage: int, reaction: bool, action: bool }
  var s: State
  action init = s' = { phase: 0, damage: 0, reaction: true, action: false }
  action doDecline = all {
    s.phase == 0,
    s' = { phase: 1, damage: 9, reaction: true, action: true },
  }
  action doDodge = {
    val resolved = resolveUncannyDodgeReaction(initialTurnProcedureState, {
      attackerSeen: true, hitWithAttackRoll: true, incomingDamage: 9,
    })
    all {
      s.phase == 1,
      s' = { phase: 2, damage: resolved.reducedAmount,
             reaction: resolved.turn.reactionAvailable, action: true },
    }
  }
  action step = any { doDecline, doDodge }
}
