import oracle.LifetimeAlternatives

namespace Dnd.LifetimeOwnershipControls

open TargetLifetimeExamples

def responseFeature : Feature := ⟨985⟩
def recipientFeature : Feature := ⟨986⟩
def responseMark : Mark := { id := 985 }

def freshEffect : EffectKind where
  id := ⟨985⟩
  contribution := { attackDice := Span.minus 1 6 }
  expiry := .startOfSource 10
  concentration := true
  perSource := true

def endStep : Instr := { op := .endConcentration .source }
def freshStep : Instr := { op := .applyEffect freshEffect .target }

def response : ReactionSpec where
  id := ⟨985⟩
  magic := .mundane
  trigger := .saveFailed
  role := .source
  requires := [.hasFeature responseFeature]
  targetRequires := [.hasFeature recipientFeature]
  aim := .target
  cost := { budget := { reactions := 1 }, marks := [responseMark] }
  body := [endStep, freshStep]

def rules : RuleSet := Basic.module.rules ++ Bane.module.rules ++
  { reactions := [response], effects := [freshEffect] }

def initial : State :=
  { TargetLifetimeExamples.initial with
    roster := [Creature.learn responseFeature none caster, plain,
      Creature.learn recipientFeature none plain, plain] }

def cast : Input := .command (.use Bane.action.id [1, 2, 3] {})
def accept : Input := .react response.id
def launched := advance rules initial cast
def firstCursed := advance rules launched failedSave
def offered := advance rules firstCursed failedSave
def responded := advance rules offered accept

def failedTest : Tested :=
  { save := some .cha, dc := 10, face := ⟨1, by decide, by decide⟩,
    mode := .normal, bonus := 0 }

def curseCtx : Ctx :=
  { source := 0, target := 2, saved := some false, tested := some failedTest,
    facts := Bane.action.told {} }

def finalCtx : Ctx := { source := 0, target := 3, facts := Bane.action.told {} }
def oldPending : List Frame :=
  [.proc curseCtx [Bane.curseStep], .proc finalCtx Bane.action.body]

def responseCtx : Ctx :=
  { source := 0, target := 2, tested := some failedTest,
    facts := { answers := some .saveFailed, stake := stakes response.body } }

def paid : State := answer rules offered (.offer 0 response curseCtx) oldPending accept
def postEvent := exec rules paid responseCtx endStep

def preserveResponse : List Frame :=
  .proc responseCtx [freshStep] :: oldPending.map (LifetimeAlternatives.invalidate 0)
def filterEverything : List Frame :=
  (.proc responseCtx [freshStep] :: oldPending).map (LifetimeAlternatives.invalidate 0)

def splitResult := unwind rules preserveResponse postEvent
def blanketResult := unwind rules filterEverything postEvent

def completed (s : State) := advance rules s failedSave
def firstTurn (s : State) := advance rules (completed s) TargetLifetimeExamples.endTurn
def middleTurn (s : State) := advance rules (firstTurn s) TargetLifetimeExamples.endTurn
def attackQuestion (s : State) := advance rules (middleTurn s) attack

theorem rules_wf : rules.WF := by decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial, TargetLifetimeExamples.initial] at hc
    rcases hc with rfl | rfl | rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem initial_ready : initial.Ready rules := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial, TargetLifetimeExamples.initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem public_prefix_is_accepted :
    step rules initial cast = .ok launched ∧
      step rules launched failedSave = .ok firstCursed ∧
      step rules firstCursed failedSave = .ok offered ∧
      step rules offered accept = .ok responded := by
  exact ⟨rfl, rfl, rfl, rfl⟩

theorem public_history_is_reached :
    run rules initial [cast, failedSave, failedSave, accept] = .ok responded := by
  exact run_cons_ok.mpr ⟨launched, public_prefix_is_accepted.1,
    run_cons_ok.mpr ⟨firstCursed, public_prefix_is_accepted.2.1,
      run_cons_ok.mpr ⟨offered, public_prefix_is_accepted.2.2.1,
        run_cons_ok.mpr ⟨responded, public_prefix_is_accepted.2.2.2,
          run_nil rules responded⟩⟩⟩⟩

theorem exact_response_boundary :
    offered.stack = .offer 0 response curseCtx :: oldPending ∧
      paid.stack = .proc responseCtx response.body :: oldPending ∧
      (need rules paid responseCtx endStep) = none ∧
      rules.holds paid responseCtx endStep.guard = true ∧
      runAuto rules responseCtx response.body paid =
        runAuto rules responseCtx [freshStep] postEvent := by
  exact ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem actual_loss_precedes_fresh_installation :
    paid.concentrates 0 = true ∧
      postEvent.concentrates 0 = false ∧
      (first postEvent).effects = [] ∧
      (middle postEvent).effects = [] ∧
      postEvent.leavers 0 = [] ∧
      (source postEvent).life = .alive ∧
      (source postEvent).has .incapacitated = false := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem public_unwind_crosses_event_and_fresh_tail :
    unwind rules paid.stack paid =
      unwind rules (.proc responseCtx [freshStep] :: oldPending) postEvent := by
  rw [exact_response_boundary.2.1]
  change unwindWith rules (unwindBody rules)
    (.proc responseCtx response.body :: oldPending) paid = _
  rw [unwindWith, exact_response_boundary.2.2.2.2]
  rfl

theorem old_and_fresh_share_source_but_differ_in_lifetime :
    responseCtx.source = curseCtx.source ∧
      preserveResponse =
        [.proc responseCtx [freshStep], .proc curseCtx [],
          .proc finalCtx [Bane.saveStep]] ∧
      filterEverything =
        [.proc responseCtx [], .proc curseCtx [], .proc finalCtx [Bane.saveStep]] := by
  exact ⟨rfl, rfl, rfl⟩

theorem split_preserves_fresh_penalty_and_blanket_loses_it :
    (middle splitResult).effects =
      [{ kind := freshEffect, source := 0, turnsLeft := 10, clock := 0 }] ∧
      (middle blanketResult).effects = [] ∧
      (first splitResult).effects = [] ∧ (first blanketResult).effects = [] ∧
      (last splitResult).effects = [] ∧ (last blanketResult).effects = [] ∧
      question rules splitResult = some (.d20 .normal {}) ∧
      question rules blanketResult = some (.d20 .normal {}) := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem later_save_and_attack_inputs_remain_accepted (s : State)
    (h : s = splitResult ∨ s = blanketResult) :
    step rules s failedSave = .ok (completed s) ∧
      step rules (completed s) TargetLifetimeExamples.endTurn = .ok (firstTurn s) ∧
      step rules (firstTurn s) TargetLifetimeExamples.endTurn = .ok (middleTurn s) ∧
      step rules (middleTurn s) attack = .ok (attackQuestion s) := by
  rcases h with rfl | rfl <;> exact ⟨rfl, rfl, rfl, rfl⟩

theorem next_actual_attack_distinguishes_blanket_filter :
    (middleTurn splitResult).actorId? = some 2 ∧
      (middleTurn blanketResult).actorId? = some 2 ∧
      question rules (attackQuestion splitResult) =
        some (.d20 .normal (Span.minus 1 6)) ∧
      question rules (attackQuestion blanketResult) = some (.d20 .normal {}) ∧
      (last (completed splitResult)).effects = [] ∧
      (last (completed blanketResult)).effects = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem split_and_blanket_keep_exact_payment (s : State)
    (h : s = splitResult ∨ s = blanketResult) :
    (source s).budget.actions = 0 ∧ (source s).budget.reactions = 0 ∧
      (source s).uses .spellSlot1 = 1 ∧
      (source s).marks = [responseMark, .slot] ∧
      (source s).hp = 40 ∧ (first s).hp = 40 ∧
      (middle s).hp = 40 ∧ (last s).hp = 40 := by
  rcases h with rfl | rfl <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem all_equal_source_frames_are_not_old_work :
    preserveResponse ≠ filterEverything := by decide

namespace Siblings

def endOnce : Instr :=
  { op := .endConcentration .source, guard := .target [.knows recipientFeature] }

def response : ReactionSpec :=
  { LifetimeOwnershipControls.response with
    aim := .each (.targetAnd .exempt), body := [endOnce, freshStep] }

def rules : RuleSet := Basic.module.rules ++ Bane.module.rules ++
  { reactions := [response], effects := [freshEffect] }

def accept : Input := .react response.id { said := [(3, .exempt)] }
def launched := advance rules initial cast
def firstCursed := advance rules launched failedSave
def offered := advance rules firstCursed failedSave
def awaitingVolley := advance rules offered accept
def volleyInput : Input := .dice []
def responded := advance rules awaitingVolley volleyInput
def facts : Facts := { said := [(3, .exempt)], stake := stakes response.body }
def responseCtx (target : CreatureId) : Ctx := { source := 0, target, facts }
def volley : Frame := .volley 0 [] [2, 3] facts response.body
def paid := answer rules awaitingVolley volley oldPending volleyInput
def postEvent := exec rules paid (responseCtx 2) endOnce

def preserveGroup : List Frame :=
  [.proc (responseCtx 2) [freshStep], .proc (responseCtx 3) response.body] ++
    oldPending.map (LifetimeAlternatives.invalidate 0)

def preserveCurrentOnly : List Frame :=
  .proc (responseCtx 2) [freshStep] ::
    (.proc (responseCtx 3) response.body :: oldPending).map (LifetimeAlternatives.invalidate 0)

def grouped := unwind rules preserveGroup postEvent
def currentOnly := unwind rules preserveCurrentOnly postEvent
def completed (s : State) := advance rules s failedSave
def firstTurn (s : State) := advance rules (completed s) TargetLifetimeExamples.endTurn
def middleTurn (s : State) := advance rules (firstTurn s) TargetLifetimeExamples.endTurn
def lastTurn (s : State) := advance rules (middleTurn s) TargetLifetimeExamples.endTurn
def attackQuestion (s : State) := advance rules (lastTurn s) attack

theorem rules_wf : rules.WF := by decide

theorem initial_ready : initial.Ready rules := by
  apply State.Ready.pending
  · exact ⟨LifetimeOwnershipControls.initial_wf, by decide,
      by simp [initial, TargetLifetimeExamples.initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem public_prefix_is_accepted :
    step rules initial cast = .ok launched ∧
      step rules launched failedSave = .ok firstCursed ∧
      step rules firstCursed failedSave = .ok offered ∧
      step rules offered accept = .ok awaitingVolley ∧
      step rules awaitingVolley volleyInput = .ok responded := by
  exact ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem public_history_is_reached :
    run rules initial [cast, failedSave, failedSave, accept, volleyInput] =
      .ok responded := by
  exact run_cons_ok.mpr ⟨launched, public_prefix_is_accepted.1,
    run_cons_ok.mpr ⟨firstCursed, public_prefix_is_accepted.2.1,
      run_cons_ok.mpr ⟨offered, public_prefix_is_accepted.2.2.1,
        run_cons_ok.mpr ⟨awaitingVolley, public_prefix_is_accepted.2.2.2.1,
          run_cons_ok.mpr ⟨responded, public_prefix_is_accepted.2.2.2.2,
            run_nil rules responded⟩⟩⟩⟩⟩

theorem actual_volley_has_two_fresh_sibling_procedures :
    awaitingVolley.stack = volley :: oldPending ∧
      paid.stack = [.proc (responseCtx 2) response.body,
        .proc (responseCtx 3) response.body] ++ oldPending ∧
      paid.concentrates 0 = true ∧ postEvent.concentrates 0 = false ∧
      rules.holds paid (responseCtx 2) endOnce.guard = true ∧
      rules.holds postEvent (responseCtx 3) endOnce.guard = false := by
  exact ⟨rfl, rfl, by decide, by decide, by decide, by decide⟩

theorem public_volley_answer_crosses_actual_loss :
    step rules awaitingVolley volleyInput = .ok (settle rules paid) ∧
      runAuto rules (responseCtx 2) response.body paid =
        runAuto rules (responseCtx 2) [freshStep] postEvent ∧
      unwind rules paid.stack paid =
        unwind rules (.proc (responseCtx 2) [freshStep] ::
          .proc (responseCtx 3) response.body :: oldPending) postEvent := by
  exact ⟨rfl, rfl, rfl⟩

theorem current_only_cut_removes_fresh_sibling :
    preserveGroup =
      [.proc (responseCtx 2) [freshStep], .proc (responseCtx 3) [endOnce, freshStep],
        .proc curseCtx [], .proc finalCtx [Bane.saveStep]] ∧
      preserveCurrentOnly =
      [.proc (responseCtx 2) [freshStep], .proc (responseCtx 3) [endOnce],
        .proc curseCtx [], .proc finalCtx [Bane.saveStep]] := by
  exact ⟨rfl, rfl⟩

theorem subsequent_attack_inputs_are_accepted (s : State)
    (h : s = grouped ∨ s = currentOnly) :
    step rules s failedSave = .ok (completed s) ∧
      step rules (completed s) TargetLifetimeExamples.endTurn = .ok (firstTurn s) ∧
      step rules (firstTurn s) TargetLifetimeExamples.endTurn = .ok (middleTurn s) ∧
      step rules (middleTurn s) TargetLifetimeExamples.endTurn = .ok (lastTurn s) ∧
      step rules (lastTurn s) attack = .ok (attackQuestion s) := by
  rcases h with rfl | rfl <;> exact ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem current_only_cut_loses_recipient_three_penalty :
    (middle grouped).effects =
      [{ kind := freshEffect, source := 0, turnsLeft := 10, clock := 0 }] ∧
      (middle currentOnly).effects = (middle grouped).effects ∧
      (last grouped).effects =
      [{ kind := freshEffect, source := 0, turnsLeft := 10, clock := 0 }] ∧
      (last currentOnly).effects = [] ∧
      question rules grouped = some (.d20 .normal {}) ∧
      question rules currentOnly = some (.d20 .normal {}) ∧
      question rules (attackQuestion grouped) = some (.d20 .normal (Span.minus 1 6)) ∧
      question rules (attackQuestion currentOnly) = some (.d20 .normal {}) := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem split_results_keep_exact_payment (s : State)
    (h : s = grouped ∨ s = currentOnly) :
    (source s).budget.actions = 0 ∧ (source s).budget.reactions = 0 ∧
      (source s).uses .spellSlot1 = 1 ∧
      (source s).marks = [responseMark, .slot] ∧
      (source s).hp = 40 ∧ (first s).hp = 40 ∧
      (middle s).hp = 40 ∧ (last s).hp = 40 := by
  rcases h with rfl | rfl <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

end Siblings

#print axioms rules_wf
#print axioms initial_ready
#print axioms public_history_is_reached
#print axioms exact_response_boundary
#print axioms actual_loss_precedes_fresh_installation
#print axioms public_unwind_crosses_event_and_fresh_tail
#print axioms split_preserves_fresh_penalty_and_blanket_loses_it
#print axioms next_actual_attack_distinguishes_blanket_filter
#print axioms split_and_blanket_keep_exact_payment
#print axioms Siblings.rules_wf
#print axioms Siblings.initial_ready
#print axioms Siblings.public_history_is_reached
#print axioms Siblings.actual_volley_has_two_fresh_sibling_procedures
#print axioms Siblings.public_volley_answer_crosses_actual_loss
#print axioms Siblings.current_only_cut_loses_recipient_three_penalty
#print axioms Siblings.split_results_keep_exact_payment

end Dnd.LifetimeOwnershipControls
