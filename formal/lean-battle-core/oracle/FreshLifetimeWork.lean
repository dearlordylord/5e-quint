import oracle.TargetLifetimeExamples

namespace Dnd.FreshLifetimeWork

open TargetLifetimeExamples (plain failedSave successfulSave attack advance question)

def responseFeature : Feature := ⟨982⟩
def recipientFeature : Feature := ⟨983⟩
def responseResource : Resource := ⟨982⟩
def responseMark : Mark := { id := 982 }

/-- A visibly synthetic fresh effect: its source gains one d6 on attacks. -/
def freshBoon : EffectKind where
  id := ⟨982⟩
  contribution := { attackDice := Span.plus 1 6 }
  expiry := .startOfSource 10
  concentration := true
  perSource := true

def endStep (breaksOld : Bool) : Instr :=
  { op := .endConcentration (if breaksOld then .source else .target) }
def freshStep : Instr := { op := .applyEffect freshBoon .source }
def responseTail (breaksOld : Bool) : List Instr := if breaksOld then [freshStep] else []

/-- The caster pays for this response without spending another spell slot. -/
def response (breaksOld : Bool) : ReactionSpec where
  id := ⟨982⟩
  magic := .mundane
  trigger := .saveFailed
  role := .source
  requires := [.hasFeature responseFeature]
  targetRequires := [.hasFeature recipientFeature]
  aim := .target
  cost := { budget := { reactions := 1 }, resource := some (responseResource, 1), marks := [responseMark] }
  body := [endStep breaksOld] ++ responseTail breaksOld

def rules (breaksOld : Bool) : RuleSet := Basic.module.rules ++ Bane.module.rules ++
  { reactions := [response breaksOld], effects := [freshBoon] }
def caster : Creature := Creature.learn responseFeature (some (responseResource, 2))
  TargetLifetimeExamples.caster
def recipient : Creature := Creature.learn recipientFeature none plain
def initial : State := { roster := [caster, plain, recipient, plain], order := [0, 1, 2, 3], turn := 0 }
def source (s : State) : Creature := (s.creature? 0).getD caster
def first (s : State) : Creature := (s.creature? 1).getD plain
def middle (s : State) : Creature := (s.creature? 2).getD recipient
def last (s : State) : Creature := (s.creature? 3).getD plain

def cast : Input := .command (.use Bane.action.id [1, 2, 3] {})
def firstInput (established : Bool) : Input := if established then failedSave else successfulSave
def acceptResponse : Input := .react ⟨982⟩
def paidCaster : Creature := (caster.pay (Bane.action.upfront {})).pay Bane.action.later
def curse : EffectInstance :=
  { kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }
def saveCtx (target : CreatureId) : Ctx :=
  { source := 0, target := target, facts := Bane.action.told {} }
def failedTest : Tested :=
  { save := some .cha, dc := 10, face := ⟨1, by decide, by decide⟩, mode := .normal, bonus := 0 }
def curseCtx : Ctx :=
  { source := 0, target := 2, saved := some false, tested := some failedTest,
    facts := Bane.action.told {} }
def oldContinuation : List Frame :=
  [.proc curseCtx [Bane.curseStep], .proc (saveCtx 3) Bane.action.body]

def launched : State :=
  { initial with
    roster := [paidCaster, plain, recipient, plain],
    stack := [.proc (saveCtx 1) Bane.action.body, .proc (saveCtx 2) Bane.action.body,
      .proc (saveCtx 3) Bane.action.body] }
def firstAnswered (established : Bool) : State :=
  { launched with
    roster := [paidCaster, { plain with effects := if established then [curse] else [] },
      recipient, plain],
    stack := [.proc (saveCtx 2) Bane.action.body, .proc (saveCtx 3) Bane.action.body] }
def offered (breaksOld established : Bool) : State :=
  { firstAnswered established with stack := .offer 0 (response breaksOld) curseCtx :: oldContinuation }
def paid (breaksOld established : Bool) : State :=
  answer (rules breaksOld) (offered breaksOld established)
    (.offer 0 (response breaksOld) curseCtx) oldContinuation acceptResponse
def responseCtx (breaksOld : Bool) : Ctx :=
  { source := 0, target := 2, tested := some failedTest,
    facts := { answers := some .saveFailed, stake := stakes (response breaksOld).body } }

/-- Actual state after the loss instruction, before the fresh suffix runs. -/
def postEvent (breaksOld established : Bool) : State :=
  exec (rules breaksOld) (paid breaksOld established) (responseCtx breaksOld) (endStep breaksOld)
def afterFresh (breaksOld established : Bool) : State :=
  if breaksOld then exec (rules breaksOld) (postEvent breaksOld established) (responseCtx breaksOld) freshStep
  else postEvent breaksOld established
def responded (breaksOld established : Bool) : State :=
  advance (rules breaksOld) (offered breaksOld established) acceptResponse
def completed (breaksOld established : Bool) : State :=
  advance (rules breaksOld) (responded breaksOld established) failedSave

theorem rules_wf (b : Bool) : (rules b).WF := by cases b <;> decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl | rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem initial_ready (b : Bool) : initial.Ready (rules b) := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem cast_accepted (b : Bool) : step (rules b) initial cast = .ok launched := by
  cases b <;> rfl
theorem first_save_accepted (b e : Bool) :
    step (rules b) launched (firstInput e) = .ok (firstAnswered e) := by
  cases b <;> cases e <;> rfl
theorem second_save_accepted (b e : Bool) :
    step (rules b) (firstAnswered e) failedSave = .ok (offered b e) := by
  cases b <;> cases e <;> rfl
theorem response_accepted (b e : Bool) :
    step (rules b) (offered b e) acceptResponse = .ok (responded b e) := by
  cases b <;> cases e <;> rfl
theorem last_save_accepted (b e : Bool) :
    step (rules b) (responded b e) failedSave = .ok (completed b e) := by
  cases b <;> cases e <;> rfl

theorem paid_stack (b e : Bool) :
    (paid b e).stack = .proc (responseCtx b) (response b).body :: oldContinuation := by
  cases b <;> cases e <;> rfl
theorem public_response_is_answer_then_settle (b e : Bool) :
    step (rules b) (offered b e) acceptResponse = .ok (settle (rules b) (paid b e)) := by
  cases b <;> cases e <;> rfl
theorem actual_automatic_loss_boundary (b e : Bool) :
    runAuto (rules b) (responseCtx b) (response b).body (paid b e) =
      runAuto (rules b) (responseCtx b) (responseTail b) (postEvent b e) := by
  cases b <;> cases e <;> rfl
theorem actual_fresh_suffix_runs (b e : Bool) :
    runAuto (rules b) (responseCtx b) (responseTail b) (postEvent b e) =
      (afterFresh b e, responseCtx b, []) := by
  cases b <;> cases e <;> rfl

/-- This is an internal decomposition of the accepted response, not a public pause. -/
theorem public_unwind_crosses_loss_before_fresh (b e : Bool) :
    unwind (rules b) (paid b e).stack (paid b e) =
      unwind (rules b) (.proc (responseCtx b) (responseTail b) :: oldContinuation) (postEvent b e) := by
  rw [paid_stack]
  change unwindWith (rules b) (unwindBody (rules b))
      (.proc (responseCtx b) (response b).body :: oldContinuation) (paid b e) = _
  rw [unwindWith, actual_automatic_loss_boundary]
  change _ = unwindWith (rules b) (unwindBody (rules b))
    (.proc (responseCtx b) (responseTail b) :: oldContinuation) (postEvent b e)
  rw [unwindWith]
theorem public_unwind_preserves_fresh_before_old (b e : Bool) :
    unwind (rules b) (paid b e).stack (paid b e) =
      unwind (rules b) oldContinuation (afterFresh b e) := by
  rw [public_unwind_crosses_loss_before_fresh]
  change unwindWith (rules b) (unwindBody (rules b))
      (.proc (responseCtx b) (responseTail b) :: oldContinuation) (postEvent b e) = _
  rw [unwindWith, actual_fresh_suffix_runs]
  rfl

theorem reached_response (b e : Bool) :
    run (rules b) initial [cast, firstInput e, failedSave, acceptResponse] =
      .ok (responded b e) := by
  exact run_cons_ok.mpr ⟨launched, cast_accepted b,
    run_cons_ok.mpr ⟨firstAnswered e, first_save_accepted b e,
      run_cons_ok.mpr ⟨offered b e, second_save_accepted b e,
        run_cons_ok.mpr ⟨responded b e, response_accepted b e,
          run_nil (rules b) (responded b e)⟩⟩⟩⟩

def throughCast (e : Bool) : List Input := [cast, firstInput e, failedSave, acceptResponse, failedSave]

theorem reached_cast (b e : Bool) :
    run (rules b) initial (throughCast e) = .ok (completed b e) := by
  change run (rules b) initial
    ([cast, firstInput e, failedSave, acceptResponse] ++ [failedSave]) = _
  rw [run_append, reached_response]
  exact run_cons_ok.mpr ⟨completed b e, last_save_accepted b e,
    run_nil (rules b) (completed b e)⟩

theorem established_loss_and_empty_lapse_are_real :
    (paid true true).concentrates 0 = true ∧
      (postEvent true true).concentrates 0 = false ∧
      (first (paid true true)).effects = [curse] ∧
      (first (postEvent true true)).effects = [] ∧
      (paid true false).concentrates 0 = false ∧
      (postEvent true false).concentrates 0 = false ∧
      (source (postEvent true true)).effects = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩
theorem fresh_and_old_share_source_but_have_different_owners :
    (responseCtx true).source = curseCtx.source ∧
      responseTail true = [freshStep] ∧
      oldContinuation = [.proc curseCtx [Bane.curseStep], .proc (saveCtx 3) Bane.action.body] ∧
      (postEvent true true).stack =
        .proc (responseCtx true) (response true).body :: oldContinuation := by
  exact ⟨rfl, rfl, rfl, rfl⟩
theorem fresh_suffix_establishes_its_own_effect (e : Bool) :
    (source (afterFresh true e)).effects =
      [{ kind := freshBoon, source := 0, turnsLeft := 10, clock := 0 }] ∧
      (middle (afterFresh true e)).effects = [] ∧
      (afterFresh true e).concentrates 0 = true := by
  cases e <;> exact ⟨by decide, by decide, by decide⟩
theorem current_resumption_recreates_old_bane_beside_fresh_work (b e : Bool) :
    (source (responded b e)).effects =
      (if b then [{ kind := freshBoon, source := 0, turnsLeft := 10, clock := 0 }] else []) ∧
      (middle (responded b e)).effects = [curse] ∧
      question (rules b) (responded b e) = some (.d20 .normal {}) ∧
      (last (responded b e)).effects = [] ∧
      (last (completed b e)).effects = [curse] := by
  cases b <;> cases e <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩
theorem intact_and_never_established_controls :
    (first (responded false true)).effects = [curse] ∧
      (first (responded true false)).effects = [] ∧
      (middle (responded false true)).effects = [curse] ∧
      (middle (responded true false)).effects = [curse] := by
  exact ⟨by decide, by decide, by decide, by decide⟩
theorem exact_payments_and_health (b e : Bool) :
    (source (completed b e)).budget.actions = 0 ∧
      (source (completed b e)).budget.reactions = 0 ∧
      (source (completed b e)).uses .spellSlot1 = 1 ∧
      (source (completed b e)).uses responseResource = 1 ∧
      (source (completed b e)).marks = [responseMark, .slot] ∧
      (source (completed b e)).life = .alive ∧
      (source (completed b e)).has .incapacitated = false ∧
      (source (completed b e)).hp = 40 ∧ (first (completed b e)).hp = 40 ∧
      (middle (completed b e)).hp = 40 ∧ (last (completed b e)).hp = 40 := by
  cases b <;> cases e <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide, by decide,
      by decide, by decide, by decide, by decide, by decide⟩

def endTurnInput : Input := TargetLifetimeExamples.endTurn

def firstTurn (b e : Bool) := advance (rules b) (completed b e) endTurnInput
def firstAttack (b e : Bool) := advance (rules b) (firstTurn b e) attack
def middleTurn (b e : Bool) := advance (rules b) (firstTurn b e) endTurnInput
def lastTurn (b e : Bool) := advance (rules b) (middleTurn b e) endTurnInput
def lastAttack (b e : Bool) := advance (rules b) (lastTurn b e) attack
def sourceTurn (b e : Bool) := advance (rules b) (lastTurn b e) endTurnInput
def sourceAttackInput : Input := .command (.use Basic.attack.id [1] {})
def sourceAttack (b e : Bool) := advance (rules b) (sourceTurn b e) sourceAttackInput

theorem actual_attack_questions (b e : Bool) :
    step (rules b) (completed b e) endTurnInput = .ok (firstTurn b e) ∧
      step (rules b) (firstTurn b e) attack = .ok (firstAttack b e) ∧
      question (rules b) (firstAttack b e) =
        some (.d20 .normal (if b || !e then {} else Span.minus 1 4)) ∧
      step (rules b) (firstTurn b e) endTurnInput = .ok (middleTurn b e) ∧
      step (rules b) (middleTurn b e) endTurnInput = .ok (lastTurn b e) ∧
      step (rules b) (lastTurn b e) attack = .ok (lastAttack b e) ∧
      question (rules b) (lastAttack b e) = some (.d20 .normal (Span.minus 1 4)) ∧
      step (rules b) (lastTurn b e) endTurnInput = .ok (sourceTurn b e) ∧
      step (rules b) (sourceTurn b e) sourceAttackInput = .ok (sourceAttack b e) ∧
      question (rules b) (sourceAttack b e) = some (.d20 .normal (if b then Span.plus 1 6 else {})) := by
  cases b <;> cases e <;>
    exact ⟨rfl, rfl, by decide, rfl, rfl, rfl, by decide, rfl, rfl, by decide⟩

theorem source_turn_reached (b e : Bool) :
    run (rules b) initial (throughCast e ++ List.replicate 4 endTurnInput) =
      .ok (sourceTurn b e) := by
  rw [run_append, reached_cast]
  exact run_cons_ok.mpr ⟨firstTurn b e, (actual_attack_questions b e).1,
    run_cons_ok.mpr ⟨middleTurn b e, (actual_attack_questions b e).2.2.2.1,
      run_cons_ok.mpr ⟨lastTurn b e, (actual_attack_questions b e).2.2.2.2.1,
        run_cons_ok.mpr ⟨sourceTurn b e, (actual_attack_questions b e).2.2.2.2.2.2.2.1,
          run_nil (rules b) (sourceTurn b e)⟩⟩⟩⟩

def recastInput : Input := .command (.use Bane.action.id [1] {})
def recastLaunched (b e : Bool) := advance (rules b) (sourceTurn b e) recastInput
def recastCompleted (b e : Bool) := advance (rules b) (recastLaunched b e) failedSave

theorem later_native_recast_remains_legal (b e : Bool) :
    step (rules b) (sourceTurn b e) recastInput = .ok (recastLaunched b e) ∧
      step (rules b) (recastLaunched b e) failedSave = .ok (recastCompleted b e) ∧
      (source (recastLaunched b e)).effects = [] ∧
      (middle (recastLaunched b e)).effects = [] ∧
      (last (recastLaunched b e)).effects = [] ∧
      (first (recastCompleted b e)).effects = [curse] ∧
      (source (recastCompleted b e)).uses .spellSlot1 = 0 ∧
      (source (recastCompleted b e)).uses responseResource = 1 := by
  cases b <;> cases e <;>
    exact ⟨rfl, rfl, by decide, by decide, by decide, by decide, by decide, by decide⟩

#print axioms reached_response
#print axioms public_unwind_crosses_loss_before_fresh
#print axioms established_loss_and_empty_lapse_are_real
#print axioms fresh_suffix_establishes_its_own_effect
#print axioms current_resumption_recreates_old_bane_beside_fresh_work
#print axioms actual_attack_questions
#print axioms source_turn_reached
#print axioms later_native_recast_remains_legal

end Dnd.FreshLifetimeWork
