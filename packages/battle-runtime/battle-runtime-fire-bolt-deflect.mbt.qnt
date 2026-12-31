// SRD classes.md:5178,5180,5234. No ward or second damage reduction.
module fireBoltDeflect {
  import unitFeatureReactionReductionCore.* from "../shared-algebras/proofs/rule-core/unit-feature-reaction-reduction-core"
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  pure val focus = {usesRemaining:1, maximumUses:13}
  pure val reduction = resolveDeflectAttacksReductionReaction(initialTurnProcedureState, {
    incomingDamage:9, hitDamageTypes:Set(FireDamage), realizedDamageTypes:Set(FireDamage),
    deflectRoll:10, dexterityModifier:3, monkLevel:13,
  })
  pure def redirect(saved:bool): DeflectAttacksRedirectResult = resolveDeflectAttacksZeroDamageRedirect(focus, reduction, {
    target:{targetSeen:true,attackWasMelee:false,targetWithinFiveFeet:false,targetWithinSixtyFeet:true,targetBehindTotalCover:false},
    save:if (saved) RedirectSaveSucceeded else RedirectSaveFailed({typeDecision:NoRedirectTypeDecision,dice:RolledRedirectDice({first:5,second:5})}),
    dexterityModifier:3,
  })
  type State = {phase:int,monkHp:int,thirdHp:int,focus:int,reaction:bool}
  var s:State
  pure def declined(phase:int): State = {phase:phase,monkHp:60-reduction.reducedAmount,thirdHp:60,focus:focus.usesRemaining,reaction:reduction.turn.reactionAvailable}
  pure def used(phase:int,saved:bool): State = match redirect(saved) {
    | DeflectRedirectSaved(pool) => {phase:phase,monkHp:60-reduction.reducedAmount,thirdHp:60,focus:pool.usesRemaining,reaction:reduction.turn.reactionAvailable}
    | DeflectRedirectDamage(damage) => {phase:phase,monkHp:60-reduction.reducedAmount,thirdHp:60-damage.amount,focus:damage.pool.usesRemaining,reaction:reduction.turn.reactionAvailable}
    | _ => {phase:phase,monkHp:-1,thirdHp:-1,focus:-1,reaction:true}
  }
  action init = s' = {phase:0,monkHp:60,thirdHp:60,focus:1,reaction:true}
  // Each action starts the same legal attack with a fresh Reaction and Focus.
  action doDecline = all {s.phase == 0,s' = declined(1)}
  action doDeclineTarget = all {s.phase == 1,s' = declined(2)}
  action doSaved = all {s.phase == 2,s' = used(3,true)}
  action doFailed = all {s.phase == 3,s' = used(4,false)}
  action step = any {doDecline,doDeclineTarget,doSaved,doFailed}
}
