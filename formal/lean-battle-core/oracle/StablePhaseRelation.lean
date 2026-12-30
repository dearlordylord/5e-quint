import Dnd.Invariant

namespace Dnd.StablePhaseRelation

theorem runAuto_append_of_done (rs : RuleSet) (pre suffix : List Instr)
    (s t : State) (ctx ctx' : Ctx) (h : runAuto rs ctx pre s = (t, ctx', [])) :
    runAuto rs ctx (pre ++ suffix) s = runAuto rs ctx' suffix t := by
  induction pre generalizing s ctx with
  | nil =>
    simp only [runAuto, Prod.mk.injEq] at h
    rcases h with ⟨rfl, rfl, _⟩
    rfl
  | cons i is ih =>
    simp only [runAuto] at h
    split at h
    · cases h
    · simpa only [List.cons_append, runAuto, ite_eq_right (by assumption)] using ih _ _ h

theorem unwind_prefix_of_done (rs : RuleSet) (pre suffix : List Instr)
    (s t : State) (ctx ctx' : Ctx) (rest : List Frame)
    (h : runAuto rs ctx pre s = (t, ctx', [])) :
    unwind rs (.proc ctx (pre ++ suffix) :: rest) s =
      unwind rs (.proc ctx' suffix :: rest) t := by
  simp only [unwind, unwindWith, runAuto_append_of_done rs pre suffix s t ctx ctx' h]

theorem accepted_proc_step (rs : RuleSet) (s : State) (ctx : Ctx)
    (todo : List Instr) (rest : List Frame) (n : Need) (input : Input)
    (hs : s.stack = .proc ctx todo :: rest) (hw : s.winner = none)
    (hn : (Frame.proc ctx todo).need rs s = some n) (hi : n.reject input = none) :
    step rs s input = .ok (settle rs (answer rs s (.proc ctx todo) rest input)) := by
  simp [step, hs, hw, hn, hi]

inductive Phase | selected | dispatched deriving DecidableEq, Repr

def dispatch (rs : RuleSet) (s : State) : State :=
  unwind rs (turnFrames rs s .turnStarts s.heard) s

inductive PhaseEdge (rs : RuleSet) : Phase → State → Option Input → Phase → State → Prop
  | start (s : State) (a : CreatureId) (c : Creature)
      (ha : s.actorId? = some a) (hc : s.creature? a = some c)
      (hn : need rs s { source := a, target := a, facts := s.heard } { op := .deathSave } = none)
      (hr : s.rechargeDue = []) (hl : c.life ≠ .dead)
      (hs : s.stack = []) (he : s.ending = false)
      (hw : s.winner = none) (hu : s.outcome? = none) :
      PhaseEdge rs .selected s none .dispatched (dispatch rs s)
  | answer (s : State) (ctx : Ctx) (todo : List Instr) (rest : List Frame)
      (n : Need) (input : Input)
      (hs : s.stack = .proc ctx todo :: rest) (hw : s.winner = none)
      (hn : (Frame.proc ctx todo).need rs s = some n) (hi : n.reject input = none) :
      PhaseEdge rs .dispatched s (some input) .dispatched
        (settle rs (answer rs s (.proc ctx todo) rest input))

inductive PhasePath (rs : RuleSet) : Phase → State → List (Option Input) → Phase → State → Prop
  | nil (p : Phase) (s : State) : PhasePath rs p s [] p s
  | cons {p s e q t es r u} (h : PhaseEdge rs p s e q t)
      (tail : PhasePath rs q t es r u) : PhasePath rs p s (e :: es) r u

theorem PhasePath.append {rs : RuleSet} {p s xs q t ys r u}
    (h : PhasePath rs p s xs q t) (k : PhasePath rs q t ys r u) :
    PhasePath rs p s (xs ++ ys) r u := by
  induction h with
  | nil => exact k
  | cons edge _ ih => exact .cons edge (ih k)

theorem dispatched_edge_is_public_step {rs : RuleSet} {s e q t}
    (h : PhaseEdge rs .dispatched s e q t) :
    q = .dispatched ∧ ∃ input, e = some input ∧ step rs s input = .ok t := by
  cases h with
  | answer s ctx todo rest n input hs hw hn hi =>
    exact ⟨rfl, input, rfl, accepted_proc_step rs s ctx todo rest n input hs hw hn hi⟩

theorem dispatched_path_is_run {rs : RuleSet} {p s es q t}
    (h : PhasePath rs p s es q t) (hp : p = .dispatched) :
    q = .dispatched ∧ run rs s (es.filterMap id) = .ok t ∧ es.all Option.isSome = true := by
  induction h with
  | nil => exact ⟨hp, rfl, rfl⟩
  | @cons p s e q t es r u edge tail ih =>
    subst p
    obtain ⟨rfl, input, rfl, he⟩ := dispatched_edge_is_public_step edge
    obtain ⟨hq, hr, ht⟩ := ih rfl
    refine ⟨hq, ?_, by simp [ht]⟩
    change (step rs s input >>= fun v => run rs v (es.filterMap id)) = .ok u
    rw [he]
    exact hr

def living (team : Team) : Creature :=
  { team, type := .humanoid, level := 1,
    abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 },
    maxHp := 10, hp := 10, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 4, ability := .str, damageType := .bludgeoning } }
def stableActor : Creature :=
  { living .party with hp := 0, life := .dying, deathSaves := { passed := 3 } }
def selected : State :=
  { roster := [stableActor, living .party, living .foes], order := [0,1,2], turn := 0 }
def beforeMark : Mark := { id := 81, scope := .recharge 6 }
def afterMark : Mark := { id := 82, scope := .recharge 6 }
def first : Instr := { op := .mark beforeMark .target }
def grant : Instr := { op := .gainTempHp (.dice (.flat 1) 4) [] 0 }
def last : Instr := { op := .mark afterMark .target }
def rules : RuleSet :=
  { reactions := [{ id := ⟨81⟩, magic := .effect, trigger := .turnStarts, role := .target, aim := .self, forced := true, body := [first, grant, last] }] }
def pending : State := dispatch rules selected
def pendingCtx : Ctx := { source := 0, target := 0, facts := { magic := .effect, answers := some .turnStarts } }
def answered : State := settle rules (answer rules pending (.proc pendingCtx [grant,last]) [] (.dice [3]))

theorem rules_wf : rules.WF := by decide
theorem living_wf (team : Team) : (living team).WF := by
  constructor <;> simp [living]
theorem stableActor_wf : stableActor.WF := by
  constructor <;> simp [stableActor, living]
theorem selected_wf : selected.WF := by
  constructor
  · intro c hc
    simp [selected] at hc
    rcases hc with rfl | rfl | rfl
    · exact stableActor_wf
    · exact living_wf _
    · exact living_wf _
  · decide
  · decide
  · decide

theorem pending_stack : pending.stack = [.proc pendingCtx [grant,last]] := by decide
theorem pending_actual_need : (Frame.proc pendingCtx [grant,last]).need rules pending =
    some (.dice [{ count := 1, sides := 4 }]) := by decide
theorem accepted_input : (Need.dice [{ count := 1, sides := 4 }]).reject (.dice [3]) = none := by decide
theorem pending_marks : (pending.creature? 0).map (·.marks) = some [beforeMark] := by decide
theorem answered_marks : (answered.creature? 0).map (·.marks) = some [afterMark,beforeMark] := by decide
theorem answered_grant : (answered.creature? 0).map (·.tempHp) = some 3 := by decide

theorem accepted_public_step : step rules pending (.dice [3]) = .ok answered :=
  accepted_proc_step rules pending pendingCtx [grant,last] [] _ _ pending_stack rfl
    pending_actual_need accepted_input

theorem selected_start_edge : PhaseEdge rules .selected selected none .dispatched pending := by
  exact .start selected 0 stableActor rfl rfl (by decide) rfl (by decide) rfl rfl rfl (by decide)

theorem accepted_answer_edge : PhaseEdge rules .dispatched pending (some (.dice [3])) .dispatched answered := by
  exact .answer pending pendingCtx [grant,last] [] _ _ pending_stack rfl pending_actual_need accepted_input

theorem selected_to_accepted :
    PhasePath rules .selected selected [none, some (.dice [3])] .dispatched answered :=
  PhasePath.append (.cons selected_start_edge (.nil _ _))
    (.cons accepted_answer_edge (.nil _ _))

theorem pending_ready : pending.Ready rules := by
  apply State.Ready.pending
  · constructor
    · exact (unwind_same _ (turnStarts_steady rules_wf selected selected.heard) selected).wf selected_wf
    · decide
    · intro f hf
      rw [pending_stack] at hf
      cases List.mem_singleton.mp hf
      change 0 < 3 ∧ 0 < 3 ∧ ∀ i ∈ [grant,last], i.op.diceWF = true
      decide
  · rfl
  · change (pending.stack.head?.bind (Frame.need rules pending)).isSome = true
    rw [pending_stack]
    change ((Frame.proc pendingCtx [grant,last]).need rules pending).isSome = true
    rw [pending_actual_need]
    rfl

theorem answered_ready : answered.Ready rules := step_ready rules_wf pending_ready accepted_public_step

def prefixed : State := exec rules selected pendingCtx first

theorem prefix_done : runAuto rules pendingCtx [first] selected = (prefixed, pendingCtx, []) := by rfl

theorem pending_is_suffix :
    pending = unwind rules [.proc pendingCtx [grant,last]] prefixed := by
  change unwind rules [.proc pendingCtx ([first] ++ [grant,last])] selected = _
  exact unwind_prefix_of_done rules [first] [grant,last] selected prefixed pendingCtx pendingCtx [] prefix_done

def redispatched : State := dispatch rules pending

theorem redispatch_repeats_discharged_work :
    (redispatched.creature? 0).map (·.marks) = some [beforeMark,beforeMark] ∧
      redispatched.stack = [.proc pendingCtx [grant,last]] := by decide

theorem refused_input : step rules pending (.dice [5]) = .error .diceOutOfBounds := by rfl

theorem retry_after_refusal :
    step rules pending (.dice [5]) = .error .diceOutOfBounds ∧
      step rules pending (.dice [3]) = .ok answered ∧
      (pending.creature? 0).map (·.marks) = some [beforeMark] :=
  ⟨refused_input, accepted_public_step, pending_marks⟩

theorem actual_next_actor :
    answered.turn = 1 ∧ answered.stack = [.proc { pendingCtx with source := 1, target := 1 } [grant,last]] ∧
      (answered.creature? 0).map (fun c => (c.life,c.hp,c.tempHp,c.marks)) =
        some (.dying,0,3,[afterMark,beforeMark]) := by decide

theorem checked_resume_without_replay :
    rules.WF ∧ pending.Ready rules ∧
      PhasePath rules .selected selected [none, some (.dice [3])] .dispatched answered ∧
      step rules pending (.dice [3]) = .ok answered ∧
      (answered.creature? 0).map (·.marks) = some [afterMark,beforeMark] ∧
      answered.Ready rules :=
  ⟨rules_wf, pending_ready, selected_to_accepted, accepted_public_step, answered_marks, answered_ready⟩

#print axioms runAuto_append_of_done
#print axioms unwind_prefix_of_done
#print axioms dispatched_path_is_run
#print axioms checked_resume_without_replay
#eval ((pending.creature? 0).map (·.marks), (answered.creature? 0).map (·.marks), answered.turn)

end Dnd.StablePhaseRelation
