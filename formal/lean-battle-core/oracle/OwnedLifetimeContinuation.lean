import oracle.LifetimeAlternatives
import oracle.FreshLifetimeWork

namespace Dnd.OwnedLifetimeContinuation

/-- Only the suspended old segment is eligible. The current response body stays
separate even if it shares the old casting's source. No leavers are covered. -/
def oldAtEvent (rs : RuleSet) (before : State) (ctx : Ctx) (i : Instr)
    (old : List Frame) : List Frame :=
  match i.op with
  | .endConcentration on =>
    let source := if on = .source then ctx.source else ctx.target
    if rs.holds before ctx i.guard && before.concentrates source then
      old.map (LifetimeAlternatives.invalidate source)
    else old
  | _ => old

/-- An oracle experiment at runAuto's actual todo/rest boundary. `old` must be
one older casting's bounded continuation, with no fresh response siblings or
summoned leavers. This does not infer ownership from an arbitrary rest list.
Only one automatic response proc is covered, not resumption after a new hole. -/
def runResponseAuto (rs : RuleSet) (ctx : Ctx) :
    List Instr → List Frame → State → State × Ctx × List Instr × List Frame
  | [], old, s => (s, ctx, [], old)
  | i :: todo, old, s =>
    if (need rs s ctx i).isSome ∨ (i.op = .cancel ∧ rs.holds s ctx i.guard) then
      (s, ctx, i :: todo, old)
    else runResponseAuto rs (ctx.skip i) todo (oldAtEvent rs s ctx i old)
      (exec rs s ctx i)

/-- Finish the one automatic response proc, then hand its changed caller to
ordinary unwind. A stopped response is retained without reinterpreting it. -/
def resumeResponse (rs : RuleSet) (ctx : Ctx) (body : List Instr)
    (old : List Frame) (s : State) : State :=
  match runResponseAuto rs ctx body old s with
  | (s, _, [], old) => unwind rs old s
  | (s, ctx, todo, old) => { s with stack := .proc ctx todo :: old }

def currentResult (r : State × Ctx × List Instr × List Frame) : State × Ctx × List Instr :=
  (r.1, r.2.1, r.2.2.1)

/-- The experiment leaves every current-response operation and register exactly
as runAuto would execute them, including fresh same-source installations. -/
theorem current_response_is_exact (rs : RuleSet) (ctx : Ctx) (body : List Instr)
    (old : List Frame) (s : State) :
    currentResult (runResponseAuto rs ctx body old s) = runAuto rs ctx body s := by
  induction body generalizing ctx old s with
  | nil => rfl
  | cons i body ih =>
    simp only [runResponseAuto, runAuto]
    split
    · rfl
    · exact ih _ _ _

theorem other_source_old_proc_is_exact (rs : RuleSet) (s : State)
    (ctx other : Ctx) (on : Subject) (g : Guard) (todo : List Instr)
    (h : other.source ≠ (if on = .source then ctx.source else ctx.target)) :
    oldAtEvent rs s ctx { op := .endConcentration on, guard := g }
      [.proc other todo] = [.proc other todo] := by
  simp [oldAtEvent, LifetimeAlternatives.invalidate, h]

theorem other_source_old_volley_is_exact (rs : RuleSet) (s : State)
    (ctx : Ctx) (on : Subject) (g : Guard) (caster : CreatureId)
    (packets : List Packet) (targets : List CreatureId) (facts : Facts) (body : List Instr)
    (h : caster ≠ (if on = .source then ctx.source else ctx.target)) :
    oldAtEvent rs s ctx { op := .endConcentration on, guard := g }
      [.volley caster packets targets facts body] =
        [.volley caster packets targets facts body] := by
  simp [oldAtEvent, LifetimeAlternatives.invalidate, h]

theorem old_save_damage_marks_keep_order (rs : RuleSet) (s : State) (ctx : Ctx)
    (g : Guard) (oldCtx : Ctx) (packets : List Packet) (mark : Mark)
    (hsource : oldCtx.source = ctx.source)
    (hguard : rs.holds s ctx g = true) (hcon : s.concentrates ctx.source = true) :
    oldAtEvent rs s ctx { op := .endConcentration .source, guard := g }
      [.proc oldCtx [Bane.saveStep, { op := .damage packets }, Bane.curseStep,
        { op := .mark mark .source }]] =
      [.proc oldCtx [Bane.saveStep, { op := .damage packets },
        { op := .mark mark .source }]] := by
  simp [oldAtEvent, hguard, hcon, LifetimeAlternatives.invalidate, hsource,
    LifetimeAlternatives.saves_immediate_damage_and_marks_keep_order]

theorem empty_response_is_ordinary_resume (rs : RuleSet) (ctx : Ctx)
    (old : List Frame) (s : State) :
    resumeResponse rs ctx [] old s = unwind rs old s := rfl

theorem guarded_out_loss_preserves_old (rs : RuleSet) (s : State) (ctx : Ctx)
    (on : Subject) (g : Guard) (old : List Frame)
    (h : rs.holds s ctx g = false) :
    oldAtEvent rs s ctx { op := .endConcentration on, guard := g } old = old := by
  simp [oldAtEvent, h]

theorem empty_lapse_preserves_old (rs : RuleSet) (s : State) (ctx : Ctx)
    (on : Subject) (g : Guard) (old : List Frame)
    (h : s.concentrates (if on = .source then ctx.source else ctx.target) = false) :
    oldAtEvent rs s ctx { op := .endConcentration on, guard := g } old = old := by
  simp [oldAtEvent, h]

open LifetimeDistinction

/-- These entry arguments are exactly those passed by the accepted response's
answer decomposition. No manufactured post-event State.stack is consulted. -/
def repaired (b e : Bool) : State :=
  resumeResponse (TargetLifetimeExamples.rules b) (responseCtx b) [endStep b]
    continuation (paid b e)

theorem reached_response_entry (b e : Bool) :
    run (TargetLifetimeExamples.rules b) TargetLifetimeExamples.initial
      [LifetimeDistinction.cast, firstInput e, TargetLifetimeExamples.failedSave] =
        .ok (LifetimeDistinction.offered b e) ∧
      (paid b e).stack = .proc (responseCtx b) [endStep b] :: continuation := by
  constructor
  · exact run_cons_ok.mpr ⟨launched b, LifetimeDistinction.cast_accepted b,
      run_cons_ok.mpr ⟨firstAnswered b e, LifetimeDistinction.first_save_accepted b e,
        run_cons_ok.mpr ⟨LifetimeDistinction.offered b e, LifetimeDistinction.second_save_accepted b e,
          run_nil (TargetLifetimeExamples.rules b) (LifetimeDistinction.offered b e)⟩⟩⟩
  · exact paid_stack b e

theorem actual_event_changes_owned_continuation :
    oldAtEvent (TargetLifetimeExamples.rules true) (paid true true)
      (responseCtx true) (endStep true) continuation = [.proc curseCtx []] ∧
      oldAtEvent (TargetLifetimeExamples.rules true) (paid true false)
        (responseCtx true) (endStep true) continuation = continuation ∧
      oldAtEvent (TargetLifetimeExamples.rules false) (paid false true)
        (responseCtx false) (endStep false) continuation = continuation := by
  exact ⟨by decide, by decide, by decide⟩

theorem reached_loss_is_not_a_stack_edit :
    runResponseAuto (TargetLifetimeExamples.rules true) (responseCtx true)
      [endStep true] continuation (paid true true) =
        (postEvent true true, responseCtx true, [], [.proc curseCtx []]) ∧
      (postEvent true true).stack =
        .proc (responseCtx true) [endStep true] :: continuation := by
  exact ⟨by decide, post_event_stack true true⟩

theorem bounded_resumption_matches_checked_alternative (b e : Bool) :
    repaired b e = LifetimeAlternatives.resumed b e := by
  cases b <;> cases e <;> rfl

theorem broken_old_cast_stays_ended_and_controls_install :
    (TargetLifetimeExamples.first (repaired true true)).effects = [] ∧
      (TargetLifetimeExamples.middle (repaired true true)).effects = [] ∧
      (TargetLifetimeExamples.middle (repaired true false)).effects = [curse] ∧
      (TargetLifetimeExamples.middle (repaired false true)).effects = [curse] ∧
      (repaired true true).stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem exact_payments_remain (b e : Bool) :
    (TargetLifetimeExamples.source (repaired b e)).budget.actions = 0 ∧
      (TargetLifetimeExamples.source (repaired b e)).uses .spellSlot1 = 1 ∧
      (TargetLifetimeExamples.source (repaired b e)).marks = [.slot] ∧
      (TargetLifetimeExamples.middle (repaired b e)).budget.reactions = 0 ∧
      (TargetLifetimeExamples.middle (repaired b e)).uses .spellSlot2 = 1 ∧
      (TargetLifetimeExamples.middle (repaired b e)).marks =
        [TargetLifetimeExamples.syntheticResponseMark, .slot] := by
  cases b <;> cases e <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

#print axioms reached_response_entry
#print axioms current_response_is_exact
#print axioms other_source_old_proc_is_exact
#print axioms other_source_old_volley_is_exact
#print axioms old_save_damage_marks_keep_order
#print axioms actual_event_changes_owned_continuation
#print axioms reached_loss_is_not_a_stack_edit
#print axioms bounded_resumption_matches_checked_alternative
#print axioms broken_old_cast_stays_ended_and_controls_install
#print axioms exact_payments_remain

namespace Fresh

/-- The fresh empty-lapse case preserves current execution only. A230 is checked
by the no-fresh Wave24 control above; it does not settle simultaneous lasting
work after a different synthetic Concentration effect is installed. -/
def repaired (b e : Bool) : State :=
  resumeResponse (FreshLifetimeWork.rules b) (FreshLifetimeWork.responseCtx b) (FreshLifetimeWork.response b).body FreshLifetimeWork.oldContinuation (FreshLifetimeWork.paid b e)
def completed (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b) (repaired b e) TargetLifetimeExamples.failedSave

theorem reached_entry (b e : Bool) :
    run (FreshLifetimeWork.rules b) FreshLifetimeWork.initial
      [FreshLifetimeWork.cast, FreshLifetimeWork.firstInput e, TargetLifetimeExamples.failedSave] =
        .ok (FreshLifetimeWork.offered b e) ∧
      (FreshLifetimeWork.paid b e).stack = .proc (FreshLifetimeWork.responseCtx b) (FreshLifetimeWork.response b).body :: FreshLifetimeWork.oldContinuation := by
  constructor
  · exact run_cons_ok.mpr ⟨FreshLifetimeWork.launched, FreshLifetimeWork.cast_accepted b,
      run_cons_ok.mpr ⟨FreshLifetimeWork.firstAnswered e, FreshLifetimeWork.first_save_accepted b e,
        run_cons_ok.mpr ⟨FreshLifetimeWork.offered b e, FreshLifetimeWork.second_save_accepted b e,
          run_nil (FreshLifetimeWork.rules b) (FreshLifetimeWork.offered b e)⟩⟩⟩
  · exact FreshLifetimeWork.paid_stack b e

theorem reached_body_is_preserved_exactly (b e : Bool) :
    currentResult (runResponseAuto (FreshLifetimeWork.rules b) (FreshLifetimeWork.responseCtx b) (FreshLifetimeWork.response b).body
      FreshLifetimeWork.oldContinuation (FreshLifetimeWork.paid b e)) =
        (FreshLifetimeWork.afterFresh b e, FreshLifetimeWork.responseCtx b, []) := by
  rw [current_response_is_exact, FreshLifetimeWork.actual_automatic_loss_boundary,
    FreshLifetimeWork.actual_fresh_suffix_runs]

theorem genuine_loss_changes_only_old_segment :
    oldAtEvent (FreshLifetimeWork.rules true) (FreshLifetimeWork.paid true true) (FreshLifetimeWork.responseCtx true)
      (FreshLifetimeWork.endStep true) FreshLifetimeWork.oldContinuation =
        [.proc FreshLifetimeWork.curseCtx [],
          .proc (FreshLifetimeWork.saveCtx 3) [Bane.saveStep]] ∧
      oldAtEvent (FreshLifetimeWork.rules true) (FreshLifetimeWork.paid true false) (FreshLifetimeWork.responseCtx true)
        (FreshLifetimeWork.endStep true) FreshLifetimeWork.oldContinuation = FreshLifetimeWork.oldContinuation ∧
      oldAtEvent (FreshLifetimeWork.rules false) (FreshLifetimeWork.paid false true) (FreshLifetimeWork.responseCtx false)
        (FreshLifetimeWork.endStep false) FreshLifetimeWork.oldContinuation = FreshLifetimeWork.oldContinuation := by
  exact ⟨by decide, by decide, by decide⟩

theorem fresh_survives_while_ended_old_effects_do_not (b e : Bool) :
    (FreshLifetimeWork.source (repaired b e)).effects =
        (if b then [{ kind := FreshLifetimeWork.freshBoon, source := 0, turnsLeft := 10, clock := 0 }] else []) ∧
      (FreshLifetimeWork.first (repaired b e)).effects = (if b || !e then [] else [FreshLifetimeWork.curse]) ∧
      (FreshLifetimeWork.middle (repaired b e)).effects = (if b && e then [] else [FreshLifetimeWork.curse]) ∧
      TargetLifetimeExamples.question (FreshLifetimeWork.rules b) (repaired b e) = some (.d20 .normal {}) ∧
      (FreshLifetimeWork.last (repaired b e)).effects = [] ∧
      step (FreshLifetimeWork.rules b) (repaired b e) TargetLifetimeExamples.failedSave = .ok (completed b e) ∧
      (FreshLifetimeWork.last (completed b e)).effects = (if b && e then [] else [FreshLifetimeWork.curse]) ∧
      (completed b e).stack = [] := by
  cases b <;> cases e <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide, rfl, by decide, by decide⟩

theorem exact_payments_and_health (b e : Bool) :
    (FreshLifetimeWork.source (completed b e)).budget.actions = 0 ∧
      (FreshLifetimeWork.source (completed b e)).budget.reactions = 0 ∧
      (FreshLifetimeWork.source (completed b e)).uses .spellSlot1 = 1 ∧
      (FreshLifetimeWork.source (completed b e)).uses FreshLifetimeWork.responseResource = 1 ∧
      (FreshLifetimeWork.source (completed b e)).marks = [FreshLifetimeWork.responseMark, .slot] ∧
      (FreshLifetimeWork.source (completed b e)).hp = 40 ∧ (FreshLifetimeWork.first (completed b e)).hp = 40 ∧
      (FreshLifetimeWork.middle (completed b e)).hp = 40 ∧ (FreshLifetimeWork.last (completed b e)).hp = 40 := by
  cases b <;> cases e <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide,
      by decide, by decide, by decide, by decide⟩

def firstTurn (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b) (completed b e) TargetLifetimeExamples.endTurn
def firstAttack (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b) (firstTurn b e) TargetLifetimeExamples.attack
def middleTurn (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b) (firstTurn b e) TargetLifetimeExamples.endTurn
def lastTurn (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b) (middleTurn b e) TargetLifetimeExamples.endTurn
def lastAttack (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b) (lastTurn b e) TargetLifetimeExamples.attack
def sourceTurn (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b) (lastTurn b e) TargetLifetimeExamples.endTurn
def sourceAttack (b e : Bool) := TargetLifetimeExamples.advance (FreshLifetimeWork.rules b)
  (sourceTurn b e) FreshLifetimeWork.sourceAttackInput

theorem actual_later_attacks_distinguish_old_and_fresh (b e : Bool) :
    step (FreshLifetimeWork.rules b) (completed b e) TargetLifetimeExamples.endTurn = .ok (firstTurn b e) ∧
      step (FreshLifetimeWork.rules b) (firstTurn b e) TargetLifetimeExamples.attack = .ok (firstAttack b e) ∧
      TargetLifetimeExamples.question (FreshLifetimeWork.rules b) (firstAttack b e) =
        some (.d20 .normal (if b || !e then {} else Span.minus 1 4)) ∧
      step (FreshLifetimeWork.rules b) (firstTurn b e) TargetLifetimeExamples.endTurn = .ok (middleTurn b e) ∧
      step (FreshLifetimeWork.rules b) (middleTurn b e) TargetLifetimeExamples.endTurn = .ok (lastTurn b e) ∧
      step (FreshLifetimeWork.rules b) (lastTurn b e) TargetLifetimeExamples.attack = .ok (lastAttack b e) ∧
      TargetLifetimeExamples.question (FreshLifetimeWork.rules b) (lastAttack b e) =
        some (.d20 .normal (if b && e then {} else Span.minus 1 4)) ∧
      step (FreshLifetimeWork.rules b) (lastTurn b e) TargetLifetimeExamples.endTurn = .ok (sourceTurn b e) ∧
      step (FreshLifetimeWork.rules b) (sourceTurn b e) FreshLifetimeWork.sourceAttackInput = .ok (sourceAttack b e) ∧
      TargetLifetimeExamples.question (FreshLifetimeWork.rules b) (sourceAttack b e) =
        some (.d20 .normal (if b then Span.plus 1 6 else {})) := by
  cases b <;> cases e <;>
    exact ⟨rfl, rfl, by decide, rfl, rfl, rfl, by decide, rfl, rfl, by decide⟩

def recast : Input := .command (.use Bane.action.id [1] {})
def relaunched := TargetLifetimeExamples.advance (FreshLifetimeWork.rules true) (sourceTurn true true) recast
def reapplied := TargetLifetimeExamples.advance (FreshLifetimeWork.rules true) relaunched TargetLifetimeExamples.failedSave

theorem later_native_recast_is_lawful :
    step (FreshLifetimeWork.rules true) (sourceTurn true true) recast = .ok relaunched ∧
      step (FreshLifetimeWork.rules true) relaunched TargetLifetimeExamples.failedSave = .ok reapplied ∧
      (FreshLifetimeWork.source reapplied).uses .spellSlot1 = 0 ∧
      (FreshLifetimeWork.source reapplied).effects = [] ∧
      (FreshLifetimeWork.first reapplied).effects = [FreshLifetimeWork.curse] ∧ reapplied.stack = [] := by
  exact ⟨rfl, rfl, by decide, by decide, by decide, by decide⟩

#print axioms reached_entry
#print axioms reached_body_is_preserved_exactly
#print axioms genuine_loss_changes_only_old_segment
#print axioms fresh_survives_while_ended_old_effects_do_not
#print axioms exact_payments_and_health
#print axioms actual_later_attacks_distinguish_old_and_fresh
#print axioms later_native_recast_is_lawful

end Fresh

end Dnd.OwnedLifetimeContinuation
