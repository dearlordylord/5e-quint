import oracle.TargetLifetimeExamples

namespace Dnd.LifetimeDistinction

open TargetLifetimeExamples

def cast : Input := .command (.use Bane.action.id [1, 2] {})
def firstInput (established : Bool) : Input := if established then failedSave else successfulSave

def failedTest : Tested :=
  { save := some .cha, dc := 10, face := ⟨1, by decide, by decide⟩, mode := .normal, bonus := 0 }

def curseCtx : Ctx :=
  { source := 0, target := 2, saved := some false, tested := some failedTest,
    facts := Bane.action.told {} }

def continuation : List Frame := [.proc curseCtx [Bane.curseStep]]

def paidCaster : Creature := (caster.pay (Bane.action.upfront {})).pay Bane.action.later

def curse : EffectInstance :=
  { kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }

def saveCtx (recipient : CreatureId) : Ctx :=
  { source := 0, target := recipient, facts := Bane.action.told {} }

def launched (_breaksCast : Bool) : State :=
  { initial with
    roster := [paidCaster, plain, reactor, plain],
    stack := [.proc (saveCtx 1) Bane.action.body, .proc (saveCtx 2) Bane.action.body] }

def firstAnswered (breaksCast established : Bool) : State :=
  { launched breaksCast with
    roster := [paidCaster, { plain with effects := if established then [curse] else [] }, reactor, plain],
    stack := [.proc (saveCtx 2) Bane.action.body] }

def offered (breaksCast established : Bool) : State :=
  { firstAnswered breaksCast established with
    stack := .offer 2 (syntheticResponse breaksCast) curseCtx :: continuation }

def completed (breaksCast established : Bool) : State :=
  advance (rules breaksCast) (offered breaksCast established) acceptResponse

def paid (breaksCast established : Bool) : State :=
  answer (rules breaksCast) (offered breaksCast established)
    (.offer 2 (syntheticResponse breaksCast) curseCtx) continuation acceptResponse

def responseFacts (breaksCast : Bool) : Facts :=
  { answers := some .saveFailed, stake := stakes (syntheticResponse breaksCast).body }

def responseCtx (breaksCast : Bool) : Ctx :=
  { source := 2, target := 0, tested := some failedTest, facts := responseFacts breaksCast }

def endStep (breaksCast : Bool) : Instr :=
  { op := .endConcentration (if breaksCast then .target else .source) }

def postEvent (breaksCast established : Bool) : State :=
  exec (rules breaksCast) (paid breaksCast established) (responseCtx breaksCast)
    (endStep breaksCast)

/-- The same state with its stack synchronized to the explicit unwind argument. -/
def boundary (breaksCast established : Bool) : State :=
  { postEvent breaksCast established with stack := continuation }

def lostBoundary : State := boundary true true
def neverBoundary : State := boundary true false
def intactBoundary : State := boundary false true

theorem cast_accepted (b : Bool) : step (rules b) initial cast = .ok (launched b) := by
  cases b <;> rfl

theorem first_save_accepted (b e : Bool) :
    step (rules b) (launched b) (firstInput e) = .ok (firstAnswered b e) := by
  cases b <;> cases e <;> rfl

theorem second_save_accepted (b e : Bool) :
    step (rules b) (firstAnswered b e) failedSave = .ok (offered b e) := by
  cases b <;> cases e <;> rfl

theorem offered_stack (b e : Bool) :
    (offered b e).stack = .offer 2 (syntheticResponse b) curseCtx :: continuation := by
  cases b <;> cases e <;> rfl

theorem paid_stack (b e : Bool) :
    (paid b e).stack = .proc (responseCtx b) [endStep b] :: continuation := by
  cases b <;> cases e <;> rfl

theorem response_accepted (b e : Bool) :
    step (rules b) (offered b e) acceptResponse = .ok (completed b e) := by
  cases b <;> cases e <;> rfl

theorem public_response_is_answer_then_settle (b e : Bool) :
    step (rules b) (offered b e) acceptResponse = .ok (settle (rules b) (paid b e)) := by
  cases b <;> cases e <;> rfl

theorem response_automatic_step (b e : Bool) :
    runAuto (rules b) (responseCtx b) [endStep b] (paid b e) =
      (exec (rules b) (paid b e) (responseCtx b) (endStep b), responseCtx b, []) := by
  cases b <;> cases e <;> rfl

/-- The exact internal call after the response's automatic instruction, before
running the second target's curse. `unwind` carries the continuation separately. -/
theorem public_unwind_crosses_post_event (b e : Bool) :
    unwind (rules b) (paid b e).stack (paid b e) =
      unwind (rules b) continuation (postEvent b e) := by
  rw [paid_stack]
  change unwindWith (rules b) (unwindBody (rules b))
      (.proc (responseCtx b) [endStep b] :: continuation) (paid b e) = _
  rw [unwindWith, response_automatic_step]
  rfl

theorem synchronized_boundary_has_same_resume (b e : Bool) :
    unwind (rules b) (boundary b e).stack (boundary b e) =
      unwind (rules b) continuation (postEvent b e) :=
  unwind_stack continuation continuation (postEvent b e)

private theorem settle_same_unwind {rs : RuleSet} {s t : State}
    (hs : s.outcome? = none) (ht : t.outcome? = none)
    (hu : unwind rs s.stack s = unwind rs t.stack t) : settle rs s = settle rs t := by
  have same : unwindTurn rs s = unwindTurn rs t := by unfold unwindTurn; rw [hu]
  simp only [settle, hs, ht, same]

/-- The public response crosses the internal boundary without another input. -/
theorem public_response_crosses_boundary (b e : Bool) :
    step (rules b) (offered b e) acceptResponse = .ok (settle (rules b) (boundary b e)) := by
  rw [public_response_is_answer_then_settle]
  congr 1
  apply settle_same_unwind
  · cases b <;> cases e <;> decide
  · cases b <;> cases e <;> decide
  · exact (public_unwind_crosses_post_event b e).trans
      (synchronized_boundary_has_same_resume b e).symm

theorem response_history_reached (b e : Bool) :
    run (rules b) initial [cast, firstInput e, failedSave, acceptResponse] =
      .ok (completed b e) := by
  exact run_cons_ok.mpr ⟨launched b, cast_accepted b,
    run_cons_ok.mpr ⟨firstAnswered b e, first_save_accepted b e,
      run_cons_ok.mpr ⟨offered b e, second_save_accepted b e,
        run_cons_ok.mpr ⟨completed b e, response_accepted b e,
          run_nil (rules b) (completed b e)⟩⟩⟩⟩

theorem genuine_loss_and_empty_lapse_differ_before_event :
    (firstAnswered true true).concentrates 0 = true ∧
      (first (firstAnswered true true)).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (paid true true).concentrates 0 = true ∧
      (firstAnswered true false).concentrates 0 = false ∧
      (first (firstAnswered true false)).effects = [] ∧
      (paid true false).concentrates 0 = false := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem full_boundary_states_equal : lostBoundary = neverBoundary := by rfl

theorem post_event_stack (b e : Bool) :
    (postEvent b e).stack = .proc (responseCtx b) [endStep b] :: continuation := by
  cases b <;> cases e <;> rfl

/-- These are the actual states supplied to `unwind`'s continuation argument,
including the stale `State.stack` that `unwind` does not consult. -/
theorem full_post_event_states_equal : postEvent true true = postEvent true false := by rfl

theorem every_native_guard_agrees (guard : Guard) :
    (rules true).holds (postEvent true true) curseCtx guard =
      (rules true).holds (postEvent true false) curseCtx guard :=
  congrArg (fun s => (rules true).holds s curseCtx guard) full_post_event_states_equal

theorem pending_curse_is_automatic (b e : Bool) :
    need (rules b) (postEvent b e) curseCtx Bane.curseStep = none ∧
      (rules b).holds (postEvent b e) curseCtx Bane.curseStep.guard = true := by
  cases b <;> cases e <;> exact ⟨by decide, rfl⟩

theorem full_curse_context_is_shared :
    lostBoundary.stack = [.proc curseCtx [Bane.curseStep]] ∧
      neverBoundary.stack = [.proc curseCtx [Bane.curseStep]] ∧
      curseCtx.source = 0 ∧ curseCtx.target = 2 ∧
      curseCtx.saved = some false ∧ curseCtx.facts = Bane.action.told {} := by
  exact ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

/-- This projection includes whole source and recipient records, the current
Concentration test, every procedure register and the native spell identities. -/
structure GuardInputs where
  source : Option Creature
  recipient : Option Creature
  concentrates : Bool
  ctx : Ctx
  spell : ActionId
  effect : EffectId
  deriving DecidableEq, Repr

def guardInputs (s : State) : GuardInputs :=
  ⟨s.creature? curseCtx.source, s.creature? curseCtx.target,
    s.concentrates curseCtx.source, curseCtx, Bane.action.id, Bane.effect.id⟩

theorem projected_boundary_inputs_equal :
    guardInputs lostBoundary = guardInputs neverBoundary :=
  congrArg guardInputs full_boundary_states_equal

theorem no_projected_guard_separates (guard : GuardInputs → Bool) :
    ¬ (guard (guardInputs lostBoundary) = false ∧
      guard (guardInputs neverBoundary) = true) := by
  rw [projected_boundary_inputs_equal]
  simp

/-- An observed loss event compares actual pre-instruction and post-instruction
Concentration. An empty lapse attempt is false. -/
def genuineLoss (b e : Bool) : Bool :=
  (paid b e).concentrates curseCtx.source && !(boundary b e).concentrates curseCtx.source

theorem opposite_loss_events : genuineLoss true true = true ∧ genuineLoss true false = false := by
  exact ⟨by decide, by decide⟩

/-- No function of this projection reconstructs the observed genuine-loss event
for both reached histories. The required lasting-effect rule uses that event. -/
theorem no_projected_loss_decider :
    ¬ ∃ guard : GuardInputs → Bool,
      guard (guardInputs lostBoundary) = genuineLoss true true ∧
        guard (guardInputs neverBoundary) = genuineLoss true false := by
  rintro ⟨guard, lost, never⟩
  have same := congrArg guard projected_boundary_inputs_equal
  rw [lost, never, opposite_loss_events.1, opposite_loss_events.2] at same
  cases same

theorem boundary_has_no_curse_but_can_concentrate :
    lostBoundary.concentrates 0 = false ∧
      (source lostBoundary).life = .alive ∧
      (source lostBoundary).has .incapacitated = false ∧
      (first lostBoundary).effects = [] ∧ (middle lostBoundary).effects = [] ∧
      (source lostBoundary).budget.actions = 0 ∧
      (source lostBoundary).uses .spellSlot1 = 1 ∧
      (source lostBoundary).marks = [.slot] ∧
      (middle lostBoundary).budget.reactions = 0 ∧
      (middle lostBoundary).uses .spellSlot2 = 1 ∧
      (middle lostBoundary).marks = [syntheticResponseMark, .slot] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide, by decide, by decide⟩

theorem intact_boundary_keeps_earlier_curse :
    intactBoundary.concentrates 0 = true ∧
      (first intactBoundary).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (middle intactBoundary).effects = [] ∧
      intactBoundary.stack = continuation ∧ genuineLoss false true = false := by
  exact ⟨by decide, by decide, by decide, rfl, by decide⟩

theorem current_automatic_curse_applies_in_all_histories (b e : Bool) :
    (middle (completed b e)).effects =
      [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (completed b e).concentrates 0 = true ∧
      (completed b e).stack = [] ∧
      (source (completed b e)).budget.actions = 0 ∧
      (source (completed b e)).uses .spellSlot1 = 1 ∧
      (source (completed b e)).marks = [.slot] ∧
      (middle (completed b e)).budget.reactions = 0 ∧
      (middle (completed b e)).uses .spellSlot2 = 1 ∧
      (middle (completed b e)).marks = [syntheticResponseMark, .slot] := by
  cases b <;> cases e <;> exact ⟨by decide, by decide, by decide, by decide,
    by decide, by decide, by decide, by decide, by decide⟩

end Dnd.LifetimeDistinction
