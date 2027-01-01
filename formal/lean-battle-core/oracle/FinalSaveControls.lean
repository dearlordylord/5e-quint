import oracle.FinalSaveConsequence

namespace Dnd.FinalSaveControls

open FinalSaveConsequence

/-- A private stale-result fault. Find the actual nearest saved procedure and
restore failure. The count records whether that saved result really changed. -/
def restoreFailure : List Frame → List Frame × Nat
  | .proc ctx todo :: rest =>
    if ctx.saved.isSome then
      (.proc { ctx with saved := some false } todo :: rest,
        if ctx.saved == some false then 0 else 1)
    else
      let changed := restoreFailure rest
      (.proc ctx todo :: changed.1, changed.2)
  | frame :: rest =>
    let changed := restoreFailure rest
    (frame :: changed.1, changed.2)
  | [] => ([], 0)

def staleResult (s : State) : State × Nat :=
  let changed := restoreFailure s.stack
  ({ s with stack := changed.1 }, changed.2)

theorem fault_changes_only_the_continuation (s : State) :
    { (staleResult s).1 with stack := s.stack } = s := by
  rfl

def mutated := staleResult rawAnswer
def wrongPending := settle rules mutated.1
def wrongCompleted := advance wrongPending weaponDamage

def rawDeclined : State := answer rules resistanceOffered
  (.offer 1 resistance saveCtx)
  (.proc saveCtx [FinalSaveConsequence.consequence] :: outerTail) .decline

theorem public_history_reaches_the_offered_save :
    run rules initial history = .ok resistanceOffered ∧
      resistanceOffered.stack =
        .offer 1 resistance saveCtx ::
          .proc saveCtx [FinalSaveConsequence.consequence] :: outerTail :=
  ⟨failure_reached, actual_offered_stack⟩

theorem actual_answer_is_the_injection_site :
    rawAnswer = (match resistanceOffered.stack with
      | frame :: rest => answer rules resistanceOffered frame rest acceptResistance
      | [] => resistanceOffered) ∧
      settle rules rawAnswer = accepted := by
  exact ⟨by decide, by decide⟩

theorem accepted_success_is_really_replaced_before_consequence :
    rawAnswer.stack =
        [response resistanceOffered saveCtx 1 resistance {},
          .proc { saveCtx with saved := some true }
            [FinalSaveConsequence.consequence]] ++ outerTail ∧
      mutated.2 = 1 ∧
      mutated.1.stack =
        [response resistanceOffered saveCtx 1 resistance {},
          .proc saveCtx [FinalSaveConsequence.consequence]] ++ outerTail ∧
      mutated.1.roster = rawAnswer.roster ∧
      (target rawAnswer).has .prone = false ∧
      (target mutated.1).has .prone = false := by
  exact ⟨by decide, by decide, by decide, rfl, by decide, by decide⟩

theorem first_wrong_condition :
    (target accepted).has .prone = false ∧
      (target wrongPending).has .prone = true := by
  exact ⟨final_condition_and_costs.1, by decide⟩

theorem fault_keeps_original_damage_question :
      question wrongPending = question accepted ∧
      question wrongPending = some (.dice [{ count := 1, sides := 6 }]) ∧
      wrongPending.stack = outerTail := by
  have hquestion : question wrongPending = some (.dice [{ count := 1, sides := 6 }]) := by rfl
  exact ⟨hquestion.trans accepted_question.symm, hquestion, by decide⟩

theorem fault_keeps_health :
      wrongPending.roster.map (·.hp) = accepted.roster.map (·.hp) ∧
      wrongPending.roster.map (·.hp) = [40, 40] := by
  exact ⟨by decide, by decide⟩

theorem fault_keeps_all_paid_budgets_and_resources :
      (source wrongPending).budget = (source accepted).budget ∧
      (target wrongPending).budget = (target accepted).budget ∧
      (source wrongPending).resources = (source accepted).resources ∧
      (target wrongPending).resources = (target accepted).resources ∧
      (source wrongPending).budget.actions = 0 ∧
      (target wrongPending).budget.reactions = 0 ∧
      (target wrongPending).uses ⟨347⟩ = 2 := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem original_halved_hit_still_completes_under_the_fault :
    step rules wrongPending weaponDamage = .ok wrongCompleted ∧
      wrongCompleted.roster.map (·.hp) = [40, 37] ∧
      wrongCompleted.stack = [] ∧
      (target wrongCompleted).has .prone = true ∧
      (target acceptedCompleted).has .prone = false := by
  exact ⟨rfl, by decide, by decide, by decide, by decide⟩

theorem declined_save_is_a_reached_unaffected_control :
    run rules initial history = .ok resistanceOffered ∧
      step rules resistanceOffered .decline = .ok declined ∧
      staleResult rawDeclined = (rawDeclined, 0) ∧
      settle rules (staleResult rawDeclined).1 = declined ∧
      (target declined).has .prone = true ∧
      (target declined).uses ⟨347⟩ = 3 ∧
      (target declined).budget.reactions = 0 ∧
      question declined = some (.dice [{ count := 1, sides := 6 }]) ∧
      step rules declined weaponDamage = .ok declinedCompleted := by
  exact ⟨failure_reached, FinalSaveConsequence.decline_accepted, by decide, by decide, by decide,
    by decide, by decide, declined_question, rfl⟩

#print axioms fault_changes_only_the_continuation
#print axioms public_history_reaches_the_offered_save
#print axioms actual_answer_is_the_injection_site
#print axioms accepted_success_is_really_replaced_before_consequence
#print axioms first_wrong_condition
#print axioms fault_keeps_original_damage_question
#print axioms fault_keeps_health
#print axioms fault_keeps_all_paid_budgets_and_resources
#print axioms original_halved_hit_still_completes_under_the_fault
#print axioms declined_save_is_a_reached_unaffected_control

#eval (mutated.2, (staleResult rawDeclined).2,
  (target accepted).has .prone, (target wrongPending).has .prone,
  question wrongPending == question accepted,
  wrongCompleted.roster.map (·.hp))

end Dnd.FinalSaveControls
