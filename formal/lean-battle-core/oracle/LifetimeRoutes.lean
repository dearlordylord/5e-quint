import oracle.TargetLifetimeExamples

namespace Dnd.LifetimeRoutes

theorem accepted_command_requires_empty_stack {rs : RuleSet} {s t : State}
    {command : Command} (hw : s.winner = none)
    (h : step rs s (.command command) = .ok t) : s.stack = [] := by
  cases command with
  | endTurn fs =>
    cases (step_ok_iff hw).mp h with
    | endTurn hole => exact hole
    | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]
  | use id targets facts =>
    cases (step_ok_iff hw).mp h with
    | use hole => exact hole
    | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

open TargetLifetimeExamples

theorem old_target_work_is_publicly_pending (b : Bool) :
    run (rules b) initial [cast, failedSave] = .ok (firstCursed b) ∧
      question (rules b) (firstCursed b) = some (.d20 .normal {}) ∧
      step (rules b) (firstCursed b) cast = .error .unexpectedInput := by
  cases b <;> exact ⟨rfl, rfl, rfl⟩

theorem empty_lapse_attempt_preserves_initial_cast :
    absenceFirstSaved.concentrates 0 = false ∧
      absenceFirstSaved.lapse 0 = absenceFirstSaved := by
  exact ⟨by decide, rfl⟩

theorem actual_loss_is_visible_before_cleanup :
    (TargetLifetimeExamples.offered true).concentrates 0 = true ∧
      ((TargetLifetimeExamples.offered true).lapse 0).concentrates 0 = false ∧
      ((TargetLifetimeExamples.offered true).lapse 0).stack = (TargetLifetimeExamples.offered true).stack ∧
      (source ((TargetLifetimeExamples.offered true).lapse 0)).life = .alive ∧
      (source ((TargetLifetimeExamples.offered true).lapse 0)).has .incapacitated = false := by
  exact ⟨by decide, by decide, rfl, by decide, by decide⟩

def freshTurn := advance (rules true) (lastTurn true) TargetLifetimeExamples.endTurn
def recastInput : Input := .command (.use Bane.action.id [1] {})
def recastLaunched := advance (rules true) freshTurn recastInput
def recastCompleted := advance (rules true) recastLaunched failedSave

theorem later_native_recast_is_accepted :
    step (rules true) (lastTurn true) TargetLifetimeExamples.endTurn = .ok freshTurn ∧
      freshTurn.actorId? = some 0 ∧
      step (rules true) freshTurn recastInput = .ok recastLaunched ∧
      step (rules true) recastLaunched failedSave = .ok recastCompleted ∧
      (first recastCompleted).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (middle recastCompleted).effects = [] ∧
      (last recastCompleted).effects = [] ∧
      (source recastCompleted).uses .spellSlot1 = 0 := by
  exact ⟨rfl, rfl, rfl, rfl, by decide, by decide, by decide, by decide⟩

#print axioms accepted_command_requires_empty_stack
#print axioms old_target_work_is_publicly_pending
#print axioms empty_lapse_attempt_preserves_initial_cast
#print axioms actual_loss_is_visible_before_cleanup
#print axioms later_native_recast_is_accepted

end Dnd.LifetimeRoutes
