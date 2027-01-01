import oracle.ResponseOwnershipExamples

namespace Dnd.ResponseOwnershipControls

open ResponseOwnership
open ResponseOwnershipExamples

def forgetAtPause (c : Cursor) : Cursor :=
  match c.erase.stack with
  | [] => ⟨c.erase, [], []⟩
  | f :: rest => ⟨c.erase, [f], rest⟩

theorem forgetting_preserves_erased_state (c : Cursor) :
    (forgetAtPause c).erase = c.erase := by
  unfold forgetAtPause
  split
  · rename_i h
    change { c.erase with stack := [] } = c.erase
    rw [← h]
  · rename_i f rest h
    change { c.erase with stack := f :: rest } = c.erase
    rw [← h]

theorem alterRoll_without_alterations (ctx : Ctx) (rest : List Frame) :
    alterRoll ctx [] rest = rest := by
  induction rest with
  | nil => rfl
  | cons f rest ih =>
    cases f with
    | offer r spec x => simp [alterRoll, ih]
    | proc x todo =>
      simp only [alterRoll, List.foldl_nil]
      split <;> simp_all
    | volley a packets targets facts body => rfl
    | cast a spec targets facts => rfl
    | window r => rfl

theorem save_answer_cannot_sway_caller (s : State) (ctx : Ctx)
    (ability : Ability) (dc : DcSource) (cover : Bool) (input : Input)
    (rest : List Frame) :
    sway s ctx (.saveRoll ability dc cover) input rest = rest := by
  unfold sway
  split
  · simp only [Op.alterations, alterRoll_without_alterations]
  · rfl

theorem save_answer_respects_ownership_boundary (s : State) (ctx : Ctx)
    (ability : Ability) (dc : DcSource) (cover : Bool) (input : Input)
    (group caller : List Frame) :
    sway s ctx (.saveRoll ability dc cover) input (group ++ caller) =
      sway s ctx (.saveRoll ability dc cover) input group ++ caller := by
  simp only [save_answer_cannot_sway_caller]

def pauseContext (b : Bool) : Ctx :=
  match (firstPause b).group with
  | .proc ctx _ :: _ => ctx
  | _ => { source := 0, target := 0 }

def pauseResolution (b : Bool) (input : Input) : State × Ctx × Option Trigger :=
  let s := (firstPause b).erase
  resolve (rules b) s (pauseContext b) pauseStep input (answerable (rules b) s (pauseContext b))

theorem selected_rules_have_only_the_paid_response (b : Bool) :
    (rules b).reactions = [ResponseOwnershipExamples.response b] := rfl

theorem actual_save_answers_create_no_nested_offer (b : Bool) :
    (pauseResolution b TargetLifetimeExamples.successfulSave).2.2 = none ∧
      spawn? (rules b) (pauseResolution b TargetLifetimeExamples.successfulSave).1
        (pauseResolution b TargetLifetimeExamples.successfulSave).2.1
        (pauseResolution b TargetLifetimeExamples.successfulSave).2.2 = [] ∧
      (pauseResolution b TargetLifetimeExamples.failedSave).2.2 = some .saveFailed ∧
      spawn? (rules b) (pauseResolution b TargetLifetimeExamples.failedSave).1
        (pauseResolution b TargetLifetimeExamples.failedSave).2.1
        (pauseResolution b TargetLifetimeExamples.failedSave).2.2 = [] ∧
      (source ((firstPause b).erase)).lacks (ResponseOwnershipExamples.response b).price =
        some .noReactionLeft := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩

def actualAnsweredPause : State :=
  match (firstPause true).group with
  | f :: rest => Dnd.answer (rules true) (firstPause true).erase f
      (rest ++ (firstPause true).caller)
      TargetLifetimeExamples.successfulSave
  | [] => (firstPause true).erase

def lossContext : Ctx :=
  match actualAnsweredPause.stack with
  | .proc ctx _ :: _ => ctx
  | _ => { source := 0, target := 0 }

def actualAfterLoss := exec (rules true) actualAnsweredPause lossContext (endOnce true)

theorem accepted_pause_answer_reaches_genuine_loss :
    actualAnsweredPause.stack.head? = some (.proc lossContext [endOnce true, freshStep]) ∧
      actualAnsweredPause.concentrates 0 = true ∧
      need (rules true) actualAnsweredPause lossContext (endOnce true) = none ∧
      (rules true).holds actualAnsweredPause lossContext (endOnce true).guard = true ∧
      actualAfterLoss.concentrates 0 = false ∧ actualAfterLoss.leavers 0 = [] ∧
      OwnedLifetimeContinuation.runResponseAuto (rules true) lossContext
        [endOnce true, freshStep] (firstPause true).caller actualAnsweredPause =
        OwnedLifetimeContinuation.runResponseAuto (rules true) lossContext [freshStep]
          (OwnedLifetimeContinuation.oldAtEvent (rules true) actualAnsweredPause lossContext
            (endOnce true) (firstPause true).caller) actualAfterLoss := by
  exact ⟨rfl, by decide, rfl, by decide, by decide, by decide, rfl⟩

def forgotten := forgetAtPause (firstPause true)

theorem public_history_reaches_injection :
    run (rules true) initial
      [ResponseOwnershipExamples.cast, TargetLifetimeExamples.failedSave,
        TargetLifetimeExamples.failedSave, accept, volleyInput] = .ok forgotten.erase := by
  unfold forgotten
  rw [forgetting_preserves_erased_state, (before_loss_boundary_erases_to_ordinary true).2]
  exact run_cons_ok.mpr ⟨launched true, (ordinary_inputs_accepted true).1,
    run_cons_ok.mpr ⟨firstCursed true, (ordinary_inputs_accepted true).2.1,
      run_cons_ok.mpr ⟨ResponseOwnershipExamples.offered true,
        (ordinary_inputs_accepted true).2.2.1,
        run_cons_ok.mpr ⟨awaitingVolley true, (ordinary_inputs_accepted true).2.2.2.1,
          run_cons_ok.mpr ⟨ordinaryFirstPause true,
            (ordinary_inputs_accepted true).2.2.2.2.1,
            run_nil (rules true) (ordinaryFirstPause true)⟩⟩⟩⟩⟩

def wrongSecondPause : State :=
  ((ResponseOwnership.answer (rules true) forgotten TargetLifetimeExamples.successfulSave).toOption.getD
    (.complete initial)).erase
def wrongAfterResponse : State :=
  TargetLifetimeExamples.advance (rules true) wrongSecondPause TargetLifetimeExamples.successfulSave

theorem negative_control_is_injected_after_a_reached_real_pause :
    (ResponseOwnership.begin (rules true) (ResponseOwnershipExamples.offered true) accept =
        .ok (opened true)) ∧
      ResponseOwnership.answer (rules true) (waitingVolley true) volleyInput =
        .ok (.paused (firstPause true)) ∧
      forgotten.erase = (firstPause true).erase ∧
      TargetLifetimeExamples.question (rules true) forgotten.erase = some (.d20 .normal {}) ∧
      ResponseOwnership.answer (rules true) forgotten TargetLifetimeExamples.successfulSave =
        .ok (.complete wrongSecondPause) ∧
      TargetLifetimeExamples.question (rules true) wrongSecondPause = some (.d20 .normal {}) ∧
      step (rules true) wrongSecondPause TargetLifetimeExamples.successfulSave =
        .ok wrongAfterResponse := by
  exact ⟨rfl, rfl, forgetting_preserves_erased_state _, by decide, rfl, by decide, rfl⟩

theorem first_difference_is_pending_sibling_work :
    { wrongSecondPause with stack := (secondPause true).erase.stack } =
      (secondPause true).erase ∧
      wrongSecondPause.stack ≠ (secondPause true).erase.stack ∧
      (middle wrongAfterResponse).effects = [fresh] ∧
      (last wrongAfterResponse).effects = [] ∧
      (last (afterResponse true)).effects = [fresh] ∧
      TargetLifetimeExamples.question (rules true) wrongAfterResponse = some (.d20 .normal {}) := by
  exact ⟨rfl, by decide, by decide, by decide, by decide, by decide⟩

def wrongCompleted := TargetLifetimeExamples.advance (rules true) wrongAfterResponse
  TargetLifetimeExamples.failedSave
def wrongFirstTurn := TargetLifetimeExamples.advance (rules true) wrongCompleted TargetLifetimeExamples.endTurn
def wrongMiddleTurn := TargetLifetimeExamples.advance (rules true) wrongFirstTurn TargetLifetimeExamples.endTurn
def wrongLastTurn := TargetLifetimeExamples.advance (rules true) wrongMiddleTurn TargetLifetimeExamples.endTurn
def wrongAttack := TargetLifetimeExamples.advance (rules true) wrongLastTurn TargetLifetimeExamples.attack

theorem remaining_original_save_and_later_attack_are_accepted :
    step (rules true) wrongAfterResponse TargetLifetimeExamples.failedSave = .ok wrongCompleted ∧
      step (rules true) wrongCompleted TargetLifetimeExamples.endTurn = .ok wrongFirstTurn ∧
      step (rules true) wrongFirstTurn TargetLifetimeExamples.endTurn = .ok wrongMiddleTurn ∧
      step (rules true) wrongMiddleTurn TargetLifetimeExamples.endTurn = .ok wrongLastTurn ∧
      wrongLastTurn.actorId? = some 3 ∧
      step (rules true) wrongLastTurn TargetLifetimeExamples.attack = .ok wrongAttack ∧
      TargetLifetimeExamples.question (rules true) wrongAttack = some (.d20 .normal {}) ∧
      TargetLifetimeExamples.question (rules true) (attackOffered true) =
        some (.d20 .normal (Span.minus 1 6)) := by
  exact ⟨rfl, rfl, rfl, rfl, by decide, rfl, by decide, by decide⟩

theorem negative_keeps_exact_payment :
    (source wrongCompleted).budget.actions = 0 ∧
      (source wrongCompleted).budget.reactions = 0 ∧
      (source wrongCompleted).uses .spellSlot1 = 1 ∧
      (source wrongCompleted).uses responseResource = 1 ∧
      (source wrongCompleted).marks = [responseMark, .slot] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem negative_keeps_health_and_first_fresh_effect :
    (source wrongCompleted).hp = 40 ∧ (first wrongCompleted).hp = 40 ∧
      (middle wrongCompleted).hp = 40 ∧ (last wrongCompleted).hp = 40 ∧
      (first wrongCompleted).effects = [] ∧ (middle wrongCompleted).effects = [fresh] ∧
      (last wrongCompleted).effects = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

def forgottenControl := forgetAtPause (firstPause false)
def controlSecondPause : State :=
  ((ResponseOwnership.answer (rules false) forgottenControl TargetLifetimeExamples.successfulSave).toOption.getD
    (.complete initial)).erase
def controlAfterResponse := TargetLifetimeExamples.advance (rules false) controlSecondPause
  TargetLifetimeExamples.successfulSave

theorem same_forgetting_on_intact_control_remains_accepted :
    forgottenControl.erase = (firstPause false).erase ∧
      ResponseOwnership.answer (rules false) forgottenControl TargetLifetimeExamples.successfulSave =
        .ok (.complete controlSecondPause) ∧
      step (rules false) controlSecondPause TargetLifetimeExamples.successfulSave =
        .ok controlAfterResponse := by
  exact ⟨forgetting_preserves_erased_state _, rfl, rfl⟩

theorem intact_second_pause_is_ordinary :
    controlSecondPause = ordinarySecondPause false := by rfl

theorem same_forgetting_on_intact_control_is_ordinary :
    controlAfterResponse = afterResponse false := by
  rw [ResponseOwnershipExamples.intact_control_erases_to_ordinary.2]
  change TargetLifetimeExamples.advance (rules false) controlSecondPause
    TargetLifetimeExamples.successfulSave = ordinaryLastSave false
  rw [intact_second_pause_is_ordinary]
  rfl

#print axioms forgetting_preserves_erased_state
#print axioms save_answer_cannot_sway_caller
#print axioms save_answer_respects_ownership_boundary
#print axioms selected_rules_have_only_the_paid_response
#print axioms actual_save_answers_create_no_nested_offer
#print axioms accepted_pause_answer_reaches_genuine_loss
#print axioms public_history_reaches_injection
#print axioms negative_control_is_injected_after_a_reached_real_pause
#print axioms first_difference_is_pending_sibling_work
#print axioms remaining_original_save_and_later_attack_are_accepted
#print axioms negative_keeps_exact_payment
#print axioms negative_keeps_health_and_first_fresh_effect
#print axioms same_forgetting_on_intact_control_remains_accepted
#print axioms same_forgetting_on_intact_control_is_ordinary

end Dnd.ResponseOwnershipControls
