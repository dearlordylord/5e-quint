import oracle.OwnedLifetimeContinuation

namespace Dnd.ResponseOwnership

/-- One newly accepted response and its suspended caller. At construction the
caller must be one older casting's continuation, with no fresh response siblings
or summoned leavers. Source equality alone does not establish this premise. -/
structure Cursor where
  state : State
  group : List Frame
  caller : List Frame
  deriving Repr

def Cursor.erase (c : Cursor) : State :=
  { c.state with stack := c.group ++ c.caller }

/-- Derive both segments at the actual offer-answer creation point. Neither a
post-loss split nor a count of response targets is supplied. -/
def capture (s : State) (r : CreatureId) (spec : ReactionSpec) (ctx : Ctx)
    (rest : List Frame) (facts : Facts) : Cursor :=
  { state := Dnd.answer {} s (.offer r spec ctx) rest (.react spec.id facts)
    group := [response s ctx r spec facts]
    caller := alterRoll ctx spec.alters rest }

theorem capture_erases_to_actual_answer (rs : RuleSet) (s : State) (r : CreatureId)
    (spec : ReactionSpec) (ctx : Ctx) (rest : List Frame) (facts : Facts) :
    (capture s r spec ctx rest facts).erase =
      Dnd.answer rs s (.offer r spec ctx) rest (.react spec.id facts) := by
  rfl

/-- Capture is used only on the actual offered frame. The returned caller is
therefore derived from suspended execution, before any loss occurs. -/
def begin (rs : RuleSet) (s : State) (input : Input) : Except Rejection Cursor :=
  if s.winner.isSome then .error .battleFinished else
  match s.stack, input with
  | .offer r spec ctx :: rest, .react _ facts =>
    match (Frame.offer r spec ctx).need rs s with
    | none => .error .unexpectedInput
    | some n => match n.reject input with
      | some e => .error e
      | none => .ok (capture s r spec ctx rest facts)
  | _, _ => .error .unexpectedInput

theorem actual_offer_creates_boundary (rs : RuleSet) (s : State) (r : CreatureId)
    (spec : ReactionSpec) (ctx : Ctx) (rest : List Frame) (facts : Facts)
    (id : ReactionId) (n : Need) (hw : s.winner.isSome = false)
    (hs : s.stack = .offer r spec ctx :: rest)
    (hn : (Frame.offer r spec ctx).need rs s = some n)
    (hi : n.reject (.react id facts) = none) :
    begin rs s (.react id facts) = .ok (capture s r spec ctx rest facts) ∧
      step rs s (.react id facts) =
        .ok (settle rs (capture s r spec ctx rest facts).erase) := by
  simp only [begin, step, hw, Bool.false_eq_true, ↓reduceIte, hs, hn, hi]
  exact ⟨True.intro, rfl⟩

inductive Result where
  | paused (cursor : Cursor)
  | complete (state : State)
  /-- Nested offers, cancellation, casts and turn windows need a larger owner. -/
  | unsupported (cursor : Cursor)
  deriving Repr

def Result.erase : Result → State
  | .paused c | .unsupported c => c.erase
  | .complete s => s

/-- The proc/volley part of unwind, with a whole response retained. Every
automatic proc uses the checked explicit-continuation evaluator. -/
def normalizeFrames (rs : RuleSet) : List Frame → List Frame → State → Result
  | [], caller, s => .complete (unwind rs caller s)
  | .proc ctx todo :: group, caller, s =>
    match OwnedLifetimeContinuation.runResponseAuto rs ctx todo caller s with
    | (s, _, [], caller) => normalizeFrames rs group caller s
    | (s, ctx, i :: todo, caller) =>
      let c : Cursor := ⟨s, .proc ctx (i :: todo) :: group, caller⟩
      if i.op = .cancel then .unsupported c else .paused c
  | .volley a packets ts facts body :: group, caller, s =>
    if (s.creature? a).isSome then
      .paused ⟨s, .volley a packets ts facts body :: group, caller⟩
    else normalizeFrames rs group caller s
  | f :: group, caller, s => .unsupported ⟨s, f :: group, caller⟩

def normalize (rs : RuleSet) (c : Cursor) : Result :=
  normalizeFrames rs c.group c.caller c.state

/-- The automatic walk leaves the old caller unchanged and reaches no frame
whose ownership this bounded evaluator does not implement. -/
def Unaffected (rs : RuleSet) : List Frame → List Frame → State → Prop
  | [], _, _ => True
  | .proc ctx todo :: group, caller, s =>
    match OwnedLifetimeContinuation.runResponseAuto rs ctx todo caller s with
    | (s, _, [], next) => next = caller ∧ Unaffected rs group caller s
    | (_, _, i :: _, next) => next = caller ∧ i.op ≠ .cancel
  | .volley a _ _ _ _ :: group, caller, s =>
    if (s.creature? a).isSome then True else Unaffected rs group caller s
  | _ :: _, _, _ => False

/-- Erasing the boundary gives ordinary unwind through every supported
automatic step and genuine pause, when no caller revocation is performed. -/
theorem unaffected_normalization_erases_exactly (rs : RuleSet)
    (group caller : List Frame) (s : State) (h : Unaffected rs group caller s) :
    (normalizeFrames rs group caller s).erase = unwind rs (group ++ caller) s := by
  induction group generalizing caller s with
  | nil => rfl
  | cons f group ih =>
    cases f with
    | proc ctx todo =>
      generalize hr : OwnedLifetimeContinuation.runResponseAuto rs ctx todo caller s = r at h ⊢
      obtain ⟨t, ctx', todo', next⟩ := r
      have he := OwnedLifetimeContinuation.current_response_is_exact rs ctx todo caller s
      rw [hr] at he
      change (t, ctx', todo') = runAuto rs ctx todo s at he
      simp only [Unaffected, hr] at h
      cases todo' with
      | nil =>
        change next = caller ∧ Unaffected rs group caller t at h
        obtain ⟨rfl, h⟩ := h
        simp only [normalizeFrames, hr, List.cons_append, unwind, unwindWith, ← he]
        exact ih _ _ h
      | cons i todo' =>
        change next = caller ∧ i.op ≠ .cancel at h
        obtain ⟨rfl, hc⟩ := h
        simp only [normalizeFrames, hr, List.cons_append, unwind, unwindWith, ← he, hc,
          ↓reduceIte, Result.erase, Cursor.erase]
    | volley a packets ts facts body =>
      cases ha : (s.creature? a).isSome with
      | false =>
        change (if (s.creature? a).isSome then True else Unaffected rs group caller s) at h
        simp only [ha, Bool.false_eq_true, ↓reduceIte] at h
        simp only [normalizeFrames, ha, Bool.false_eq_true, ↓reduceIte, List.cons_append,
          unwind, unwindWith]
        exact ih _ _ h
      | true =>
        simp only [normalizeFrames, ha, ↓reduceIte, List.cons_append, unwind, unwindWith,
          Result.erase, Cursor.erase]
    | offer r spec ctx => exact False.elim h
    | cast a spec ts facts => exact False.elim h
    | window r => exact False.elim h

/-- Proc answers are permitted only when ordinary sway respects this boundary.
Nested offers remain protected and normalize reports unsupported. The explicit
loss experiment concerns automatic endConcentration only. -/
def answer (rs : RuleSet) (c : Cursor) (input : Input) : Except Rejection Result :=
  match c.group with
  | [] => .error .unexpectedInput
  | f :: rest =>
    let s := c.erase
    match f.need rs s with
    | none => .error .unexpectedInput
    | some n => match n.reject input with
      | some e => .error e
      | none => match f with
        | .volley _ _ _ _ _ =>
          let group := (Dnd.answer rs s f rest input).stack
          let state := Dnd.answer rs s f (rest ++ c.caller) input
          .ok (normalize rs ⟨state, group, c.caller⟩)
        | .proc ctx (i :: _) =>
          if sway s ctx i.op input (rest ++ c.caller) =
              sway s ctx i.op input rest ++ c.caller then
            let group := (Dnd.answer rs s f rest input).stack
            let state := Dnd.answer rs s f (rest ++ c.caller) input
            .ok (normalize rs ⟨state, group, c.caller⟩)
          else .ok (.unsupported c)
        | _ => .ok (.unsupported c)

/-- Actual volley expansion retains every sibling in one protected group. -/
theorem volley_answer_retains_entire_group (rs : RuleSet) (s : State)
    (a : CreatureId) (packets : List Packet) (targets : List CreatureId)
    (facts : Facts) (body : List Instr) (rest caller : List Frame) (totals : List Nat) :
    let t := Dnd.answer rs s (.volley a packets targets facts body) rest (.dice totals)
    ({ state := t, group := t.stack, caller := caller } : Cursor).erase =
      Dnd.answer rs s (.volley a packets targets facts body) (rest ++ caller) (.dice totals) := by
  simp only [Dnd.answer, Cursor.erase, List.append_assoc]

/-- This agreement premise is checked by the executable answer interface. -/
theorem proc_answer_erases_exactly (rs : RuleSet) (s : State) (ctx : Ctx)
    (i : Instr) (todo : List Instr) (rest caller : List Frame) (input : Input)
    (h : sway s ctx i.op input (rest ++ caller) =
      sway s ctx i.op input rest ++ caller) :
    let t := Dnd.answer rs s (.proc ctx (i :: todo)) rest input
    ({ state := t, group := t.stack, caller := caller } : Cursor).erase =
      Dnd.answer rs s (.proc ctx (i :: todo)) (rest ++ caller) input := by
  simp only [Dnd.answer, Cursor.erase, h, List.append_assoc, List.cons_append]

theorem paused_proc_retains_siblings (rs : RuleSet) (s : State) (ctx : Ctx)
    (i : Instr) (todo : List Instr) (siblings caller : List Frame)
    (h : (need rs s ctx i).isSome = true) (hc : i.op ≠ .cancel) :
    normalize rs ⟨s, .proc ctx (i :: todo) :: siblings, caller⟩ =
      .paused ⟨s, .proc ctx (i :: todo) :: siblings, caller⟩ := by
  simp [normalize, normalizeFrames, OwnedLifetimeContinuation.runResponseAuto, h, hc]

/-- The ownership premise is construction scope. The loss map never receives
any current-response sibling, even if it has the same source as old work. -/
theorem enabled_loss_preserves_whole_group (rs : RuleSet) (s : State)
    (ctx : Ctx) (on : Subject) (g : Guard) (siblings caller : List Frame)
    (hg : rs.holds s ctx g = true)
    (hc : s.concentrates (if on = .source then ctx.source else ctx.target) = true) :
    let i : Instr := { op := .endConcentration on, guard := g }
    let next := OwnedLifetimeContinuation.oldAtEvent rs s ctx i caller
    ({ state := exec rs s ctx i, group := siblings, caller := next } : Cursor).group = siblings ∧
      next = caller.map (LifetimeAlternatives.invalidate
        (if on = .source then ctx.source else ctx.target)) := by
  simp [OwnedLifetimeContinuation.oldAtEvent, hg, hc]

theorem nested_offer_is_an_explicit_obstruction (rs : RuleSet) (s : State)
    (r : CreatureId) (spec : ReactionSpec) (ctx : Ctx) (siblings caller : List Frame) :
    normalize rs ⟨s, .offer r spec ctx :: siblings, caller⟩ =
      .unsupported ⟨s, .offer r spec ctx :: siblings, caller⟩ := rfl

#print axioms capture_erases_to_actual_answer
#print axioms actual_offer_creates_boundary
#print axioms unaffected_normalization_erases_exactly
#print axioms volley_answer_retains_entire_group
#print axioms proc_answer_erases_exactly
#print axioms paused_proc_retains_siblings
#print axioms enabled_loss_preserves_whole_group
#print axioms nested_offer_is_an_explicit_obstruction

end Dnd.ResponseOwnership
