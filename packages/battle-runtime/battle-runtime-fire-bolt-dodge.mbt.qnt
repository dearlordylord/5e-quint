// SRD classes.md:7087. The existing Core procedure owns the reduction and cost.
module fireBoltDodge {
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import unitFeatureUncannyDodgeCore.* from "../shared-algebras/proofs/rule-core/unit-feature-uncanny-dodge-core"
  type State = { phase: int, damage: int, reactionSpent: bool, actionSpent: bool }
  var s: State
  action init = s' = { phase: 0, damage: 0, reactionSpent: true, actionSpent: false }
  action doDecline = all {
    s.phase == 0,
    s' = { phase: 1, damage: 9, reactionSpent: true, actionSpent: true },
  }
  action doDodge = {
    val damage = uncannyDodgeDamage({
      attackerSeen: true, hitWithAttackRoll: true, incomingDamage: 9,
    })
    val turn = spendReaction(initialTurnProcedureState)
    all {
      s.phase == 1,
      s' = { phase: 2, damage: damage,
             reaction: turn.reactionAvailable, actionSpent: true },
    }
  }
  action step = any { doDecline, doDodge }
}
