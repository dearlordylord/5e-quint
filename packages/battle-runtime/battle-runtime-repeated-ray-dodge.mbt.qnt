// SRD classes.md:7087; spells.md:4632,4721. Three rays, two hits and a miss.
// The first hit admits either order of the two adjustments. The next hit
// receives neither a spent Reaction nor the once-per-turn cantrip benefit.
module repeatedRayDodge {
  import unitFeatureUncannyDodgeCore.* from "../shared-algebras/proofs/rule-core/unit-feature-uncanny-dodge-core"
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  pure def dodge(damage: int): int = uncannyDodgeDamage({attackerSeen:true, hitWithAttackRoll:true, incomingDamage:damage})
  pure def ward(damage: int): int = damage - cappedReduction(damage,3)
  type State = {phase:int,min:int,max:int,second:int,reaction:bool}
  var s: State
  action init = s' = {phase:0,min:0,max:0,second:0,reaction:true}
  action doDecline = all {s.phase == 0,s' = {phase:1,min:ward(9),max:ward(9),second:9,reaction:true}}
  action doDodge = all {s.phase == 1,s' = {phase:2,min:ward(dodge(9)),max:dodge(ward(9)),second:9,reaction:false}}
  action step = any {doDecline,doDodge}
}
