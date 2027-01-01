import oracle.PaidHitOwnership

namespace Dnd.PaidHitControls

open PaidHitOwnership

/-- A deliberately lossy description omits which occurrence is pending. -/
def sameDescription (left right : Ctx) : Bool :=
  left.attack.isSome && right.attack.isSome &&
    left.source == right.source && left.target == right.target &&
    left.attack.bind (·.weapon) == right.attack.bind (·.weapon)

/-- Private fault. Retain only the nearest pending attack with this description.
The second component counts real frames discarded from the reached continuation. -/
def compress (s : State) : State × Nat :=
  match s.stack with
  | .proc ctx todo :: rest =>
    let kept := rest.filter fun frame => match frame with
      | .proc other _ => !sameDescription ctx other
      | _ => true
    ({ s with stack := .proc ctx todo :: kept }, rest.length - kept.length)
  | _ => (s, 0)

theorem compression_changes_only_the_continuation (s : State) :
    { (compress s).1 with stack := s.stack } = s := by
  unfold compress
  split <;> rfl

def compressed := compress bothPaid
def wrongAfter := advance compressed.1 childDamage

def singlePending := advance outerRepeat .decline
def singleCompleted := advance singlePending parentDamage
def singleHistory : List Input := [attack, roll, .decline, acceptRider, .decline]

theorem single_followup_declined :
    step rules outerRepeat .decline = .ok singlePending := by rfl

theorem single_pending_reached :
    run rules initial singleHistory = .ok singlePending := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨outerDodge, outer_roll_accepted,
      run_cons_ok.mpr ⟨outerRider, outer_dodge_declined,
        run_cons_ok.mpr ⟨outerRepeat, outer_rider_accepted,
          run_cons_ok.mpr ⟨singlePending, single_followup_declined,
            run_nil rules singlePending⟩⟩⟩⟩⟩

theorem descriptions_match_but_obligations_differ :
    sameDescription childCtx parentCtx = true ∧ childCtx ≠ parentCtx := by
  exact ⟨by decide, by decide⟩

theorem public_history_reaches_real_compression :
    run rules initial history = .ok bothPaid ∧
      bothPaid.stack = [.proc childCtx damageBody, .proc parentCtx damageBody] ∧
      compressed.2 = 1 ∧
      compressed.1.stack = [.proc childCtx damageBody] := by
  exact ⟨both_paid_reached, by decide, by decide, by decide⟩

theorem injection_preserves_payment_and_child_question :
    compressed.1.roster = bothPaid.roster ∧
      (source compressed.1).budget.actions = 0 ∧
      (source compressed.1).budget.reactions = 0 ∧
      (source compressed.1).uses riderUses = 0 ∧
      (target compressed.1).budget.reactions = 0 ∧
      question compressed.1 = question bothPaid ∧
      question compressed.1 =
        some (.dice [{ count := 1, sides := 6 }, { count := 1, sides := 4 }]) := by
  exact ⟨rfl, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem child_answer_is_accepted_after_compression :
    step rules compressed.1 childDamage = .ok wrongAfter := by rfl

theorem first_wrong_question_precedes_any_health_or_cost_difference :
    question parentPending =
        some (.dice [{ count := 1, sides := 6 }, { count := 1, sides := 4 }]) ∧
      question wrongAfter = none ∧ wrongAfter.stack = [] ∧
      wrongAfter.winner = none ∧ wrongAfter.actorId? = some 0 ∧
      (target wrongAfter).hp = 36 ∧
      { wrongAfter with stack := parentPending.stack } = parentPending ∧
      (target wrongAfter).hp = (target parentPending).hp ∧
      (source wrongAfter).resources = (source parentPending).resources ∧
      (source wrongAfter).budget = (source parentPending).budget ∧
      (target wrongAfter).budget = (target parentPending).budget := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide,
    rfl, by decide, by decide, by decide, by decide⟩

theorem lost_parent_answer_is_refused :
    step rules wrongAfter parentDamage = .error .unexpectedInput ∧
      step rules parentPending parentDamage = .ok completed := by
  exact ⟨rfl, parent_damage_accepted⟩

theorem lawful_single_occurrence_is_transparent :
    compress singlePending = (singlePending, 0) ∧
      step rules (compress singlePending).1 parentDamage = .ok singleCompleted ∧
      singlePending.stack = [.proc parentCtx damageBody] ∧
      (source singlePending).budget.actions = 0 ∧
      (source singlePending).budget.reactions = 1 ∧
      (source singlePending).uses riderUses = 1 ∧
      (target singlePending).budget.reactions = 1 := by
  exact ⟨by decide, rfl, by decide, by decide, by decide, by decide, by decide⟩

#print axioms compression_changes_only_the_continuation
#print axioms single_pending_reached
#print axioms descriptions_match_but_obligations_differ
#print axioms public_history_reaches_real_compression
#print axioms injection_preserves_payment_and_child_question
#print axioms child_answer_is_accepted_after_compression
#print axioms first_wrong_question_precedes_any_health_or_cost_difference
#print axioms lost_parent_answer_is_refused
#print axioms lawful_single_occurrence_is_transparent

end Dnd.PaidHitControls
