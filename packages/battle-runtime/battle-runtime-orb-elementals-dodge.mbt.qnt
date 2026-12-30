// SRD classes.md:7087 and spells.md:977-981,1270.
// Same visible Rogue5, ordinary Orb [4,4,5] + Elementals [2,3], all Cold.
// Whole damage is 18; source-local Orb pair grants leap in either choice.
module orbElementalsDodge {
  import unitFeatureReactionReductionCore.* from "../shared-algebras/proofs/rule-core/unit-feature-reaction-reduction-core"
  type State = { phase: int, hp: int, reaction: bool, leap: bool }
  var s: State
  action init = s' = { phase:0, hp:60, reaction:true, leap:false }
  action doDecline = all { s.phase == 0, s' = { phase:1, hp:60-(13+5), reaction:true, leap:true } }
  action doDodge = all { s.phase == 1, s' = { phase:2,
    hp:60-uncannyDodgeDamage({attackerSeen:true, hitWithAttackRoll:true, incomingDamage:13+5}),
    reaction:false, leap:true } }
  action step = any { doDecline, doDodge }
  val wholeAttack = s.phase != 2 or s.hp == 51
}
