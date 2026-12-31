import oracle.LifetimeDistinction

namespace Dnd.LifetimeAlternatives

/-- The experiment removes only instructions that install Concentration effects. -/
def installsConcentration (i : Instr) : Bool :=
  match i.op with
  | .applyEffect kind _ => kind.concentration
  | _ => false

def withoutLasting (todo : List Instr) : List Instr :=
  todo.filter (!installsConcentration ·)

/-- This source-only experiment assumes one casting generation and no leavers.
It acts on the continuation explicitly, before `unwindWith` resumes it. -/
def invalidate (source : CreatureId) : Frame → Frame
  | .proc ctx todo =>
    .proc ctx (if ctx.source == source then withoutLasting todo else todo)
  | .volley caster packets targets facts body =>
    .volley caster packets targets facts
      (if caster == source then withoutLasting body else body)
  | frame => frame

/-- A no-effect lapse before first establishment does not revoke pending work. -/
def continuationAtLoss (before : State) (source : CreatureId)
    (pending : List Frame) : List Frame :=
  if before.concentrates source then pending.map (invalidate source) else pending

def lossWithPending (before : State) (source : CreatureId)
    (pending : List Frame) : State :=
  { before.lapse source with stack := continuationAtLoss before source pending }

theorem absent_lapse_preserves_pending {before : State} {source : CreatureId}
    {pending : List Frame} (h : before.concentrates source = false) :
    (lossWithPending before source pending).stack = pending := by
  simp [lossWithPending, continuationAtLoss, h]

theorem actual_loss_invalidates_pending {before : State} {source : CreatureId}
    {pending : List Frame} (h : before.concentrates source = true) :
    (lossWithPending before source pending).stack = pending.map (invalidate source) := by
  simp [lossWithPending, continuationAtLoss, h]

theorem other_source_proc_unchanged {ctx : Ctx} {source : CreatureId}
    {todo : List Instr} (h : ctx.source ≠ source) :
    invalidate source (.proc ctx todo) = .proc ctx todo := by
  simp [invalidate, h]

theorem other_source_volley_unchanged {caster source : CreatureId}
    {packets : List Packet} {targets : List CreatureId} {facts : Facts}
    {body : List Instr} (h : caster ≠ source) :
    invalidate source (.volley caster packets targets facts body) =
      .volley caster packets targets facts body := by
  simp [invalidate, h]

theorem every_nonlasting_instruction_is_kept {i : Instr} {todo : List Instr}
    (hi : i ∈ todo) (h : installsConcentration i = false) :
    i ∈ withoutLasting todo := by
  simp [withoutLasting, hi, h]

theorem only_concentration_installers_are_removed {i : Instr} {todo : List Instr}
    (hi : i ∈ todo) (h : i ∉ withoutLasting todo) :
    installsConcentration i = true := by
  cases he : installsConcentration i with
  | false => exact False.elim (h (every_nonlasting_instruction_is_kept hi he))
  | true => rfl

theorem saves_immediate_damage_and_marks_keep_order
    (packets : List Packet) (mark : Mark) :
    withoutLasting [Bane.saveStep, { op := .damage packets }, Bane.curseStep,
      { op := .mark mark .source }] =
      [Bane.saveStep, { op := .damage packets }, { op := .mark mark .source }] := by
  rfl

theorem existing_cleanup_roster_is_preserved (before : State)
    (source : CreatureId) (pending : List Frame) :
    (lossWithPending before source pending).roster = (before.lapse source).roster := by
  rfl

theorem a_fresh_same_source_installation_would_also_be_removed
    (ctx : Ctx) (kind : EffectKind) (on : Subject)
    (h : kind.concentration = true) :
    invalidate ctx.source (.proc ctx [{ op := .applyEffect kind on }]) =
      .proc ctx [] := by
  simp [invalidate, withoutLasting, installsConcentration, h]

theorem pending_cast_is_not_identified_as_ended (source caster : CreatureId)
    (spec : ActionSpec) (targets : List CreatureId) (facts : Facts) :
    invalidate source (.cast caster spec targets facts) =
      .cast caster spec targets facts := by
  rfl

open LifetimeDistinction

/-- The consumed loss instruction is no longer in `pending`. The intact
response lapses source 2, while the other responses lapse source 0. -/
def repairedBoundary (breaksCast established : Bool) : State :=
  lossWithPending (paid breaksCast established) (if breaksCast then 0 else 2)
    continuation

def resumed (breaksCast established : Bool) : State :=
  let s := repairedBoundary breaksCast established
  unwind (TargetLifetimeExamples.rules breaksCast) s.stack s

theorem actual_events_have_different_pre_loss_evidence :
    (paid true true).concentrates 0 = true ∧
      (paid true false).concentrates 0 = false ∧
      (paid true true).leavers 0 = [] ∧
      (paid true false).leavers 0 = [] := by
  exact ⟨by decide, by decide, by decide, by decide⟩

theorem broken_cast_has_no_remaining_lasting_instruction :
    (repairedBoundary true true).stack = [.proc curseCtx []] := by
  change continuationAtLoss (paid true true) 0 continuation = _
  rw [continuationAtLoss, actual_events_have_different_pre_loss_evidence.1]
  rfl

theorem no_prior_establishment_and_intact_controls_are_unchanged :
    repairedBoundary true false = neverBoundary ∧
      repairedBoundary false true = intactBoundary := by
  constructor
  · unfold repairedBoundary lossWithPending continuationAtLoss
    simp only [↓reduceIte]
    rw [actual_events_have_different_pre_loss_evidence.2.1]
    rfl
  · unfold repairedBoundary lossWithPending continuationAtLoss
    simp only [Bool.false_eq_true, ↓reduceIte]
    rw [show (paid false true).concentrates 2 = false by decide]
    rfl

theorem actual_event_cleanup_is_preserved (b e : Bool) :
    (repairedBoundary b e).roster = (postEvent b e).roster := by
  cases b <;> cases e <;> rfl

theorem resumed_loss_ends_bane_but_controls_apply_it :
    (TargetLifetimeExamples.first (resumed true true)).effects = [] ∧
      (TargetLifetimeExamples.middle (resumed true true)).effects = [] ∧
      (TargetLifetimeExamples.middle (resumed true false)).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0,
           level := some 1 }] ∧
      (TargetLifetimeExamples.middle (resumed false true)).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0,
           level := some 1 }] ∧
      (resumed true true).stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem current_loss_continuation_reinstalls_bane :
    (TargetLifetimeExamples.middle
      (unwind (TargetLifetimeExamples.rules true) lostBoundary.stack
        lostBoundary)).effects =
      [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0,
         level := some 1 }] := by
  decide

theorem resumed_cases_keep_exact_paid_costs (b e : Bool) :
    (TargetLifetimeExamples.source (resumed b e)).budget.actions = 0 ∧
      (TargetLifetimeExamples.source (resumed b e)).uses .spellSlot1 = 1 ∧
      (TargetLifetimeExamples.source (resumed b e)).marks = [.slot] ∧
      (TargetLifetimeExamples.middle (resumed b e)).budget.reactions = 0 ∧
      (TargetLifetimeExamples.middle (resumed b e)).uses .spellSlot2 = 1 ∧
      (TargetLifetimeExamples.middle (resumed b e)).marks =
        [TargetLifetimeExamples.syntheticResponseMark, .slot] := by
  cases b <;> cases e <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

#print axioms actual_events_have_different_pre_loss_evidence
#print axioms broken_cast_has_no_remaining_lasting_instruction
#print axioms no_prior_establishment_and_intact_controls_are_unchanged
#print axioms actual_event_cleanup_is_preserved
#print axioms resumed_loss_ends_bane_but_controls_apply_it
#print axioms current_loss_continuation_reinstalls_bane
#print axioms resumed_cases_keep_exact_paid_costs

end Dnd.LifetimeAlternatives
