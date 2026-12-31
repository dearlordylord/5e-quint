// The next legal hit deals its own 13: neither first-target defense belongs to it.
// SRD classes.md:7087 and spells.md:4632. Cantrip Resistance is not
// damage-type Resistance. No rule here selects between the two adjustments.
module orbDodgeResistance {
  import unitFeatureReactionReductionCore.* from "../shared-algebras/proofs/rule-core/unit-feature-reaction-reduction-core"
  pure def dodge(damage: int): int = uncannyDodgeDamage({attackerSeen:true, hitWithAttackRoll:true, incomingDamage:damage})
  pure def cantrip(damage: int): int = if (damage > 3) damage - 3 else 0
  type State = { nextDamage:int, phase:int, minDamage:int, maxDamage:int, reaction:bool, leap:bool }
  var s: State
  action init = s' = {nextDamage:0,phase:0,minDamage:0,maxDamage:0,reaction:true,leap:false}
  action doDecline = all {s.phase == 0, s' = {nextDamage:13,phase:1,minDamage:cantrip(13),maxDamage:cantrip(13),reaction:true,leap:true}}
  action doDodge = all {s.phase == 1, s' = {nextDamage:13,phase:2,minDamage:cantrip(dodge(13)),maxDamage:dodge(cantrip(13)),reaction:false,leap:true}}
  action step = any {doDecline, doDodge}
  val bothAdjustments = s.phase != 2 or (s.minDamage == 3 and s.maxDamage == 5)
}
