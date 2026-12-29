import Dnd.Frame

/-!
# Runs of inputs: replay, and why a turn must end
-/

namespace Dnd

/-! ## 5. Replay -/

@[simp] theorem run_nil (rs : RuleSet) (s : State) : run rs s [] = .ok s := rfl
@[simp] theorem run_cons (rs : RuleSet) (s : State) (i : Input) (is : List Input) :
    run rs s (i :: is) = step rs s i >>= fun s' => run rs s' is := rfl

theorem run_append (rs : RuleSet) (s : State) (a b : List Input) :
    run rs s (a ++ b) = run rs s a >>= fun s' => run rs s' b := by
  induction a generalizing s with
  | nil => rfl
  | cons i is ih => simp [ih, bind_assoc]

theorem run_cons_ok {rs : RuleSet} {s s' : State} {i : Input} {is : List Input} :
    run rs s (i :: is) = .ok s' ↔ ∃ m, step rs s i = .ok m ∧ run rs m is = .ok s' := by
  rw [run_cons]
  cases h : step rs s i <;> simp [bind, Except.bind]

/-- Induction principle for accepted runs from a ready state. -/
theorem run_induction {rs : RuleSet} (hrs : rs.WF) {R : State → State → List Input → Prop}
    (nil : ∀ s : State, R s s [])
    (cons : ∀ {s m s' i is}, s.Ready rs → step rs s i = .ok m → R m s' is → R s s' (i :: is))
    {s s' : State} {is : List Input} (h : s.Ready rs) (hr : run rs s is = .ok s') : R s s' is := by
  induction is generalizing s with
  | nil => cases hr; exact nil _
  | cons i is ih =>
    obtain ⟨m, hm, hr⟩ := run_cons_ok.mp hr
    exact cons h hm (ih (step_ready hrs h hm) hr)

theorem run_ready {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input} (h : s.Ready rs) (hr : run rs s is = .ok s') :
    s'.Ready rs := by
  induction is generalizing s with
  | nil => cases hr; exact h
  | cons i is ih =>
    obtain ⟨m, hm, hr⟩ := run_cons_ok.mp hr
    exact ih (step_ready hrs h hm) hr

/-- The global frame over a whole battle. -/
theorem run_evolves {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input} (h : s.Ready rs) (hr : run rs s is = .ok s') :
    s.Evolves s' :=
  run_induction hrs (R := fun s s' _ => s.Evolves s') State.Evolves.refl
    (fun h hm k => (step_evolves hrs h hm).trans k) h hr

/-! ## 6. A turn ends -/

def State.SameTurn (s s' : State) : Prop := s'.round = s.round ∧ s'.turn = s.turn

/-- `s'` is in a later turn than `s`. -/
def State.TurnBefore (s s' : State) : Prop :=
  s.round < s'.round ∨ (s.round = s'.round ∧ s.turn < s'.turn)

theorem State.TurnBefore.trans {s t u : State} (h : s.TurnBefore t)
    (k : t.TurnBefore u ∨ t.SameTurn u) : s.TurnBefore u := by
  unfold TurnBefore SameTurn at *; omega

/-- Passing the turn in an undecided battle really moves the clock. -/
theorem State.passTurn_turnBefore {s : State} (hwf : s.WF) (ho : s.outcome? = none) :
    s.TurnBefore s.passTurn := by
  obtain ⟨m, hm, _, _, he⟩ := s.passTurn_eq
  obtain ⟨id, c, hc, _, hl⟩ := teamAlive_iff.mp (outcome?_eq_none.mp (hm.outcome?.trans ho)).1
  have := advanceTurn_moves ((hm.wf hwf).exists_actsAt hc (Creature.acts_of_alive hl))
  rw [hm.turn, hm.round] at this
  rw [he]; unfold TurnBefore; omega

/-- Each accepted input either burns fuel inside the turn, or passes the turn. It
passes the turn only as `endTurn`, or after one, or because the creature whose turn it
was is down. This covers reactions, extra actions and extra attacks of any rule set. -/
theorem step_fuel {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} (h : s.Ready rs)
    (hs : step rs s i = .ok s') :
    (s.SameTurn s' ∧ s'.fuel rs < s.fuel rs ∧
      (s'.ending = true → (s.ending = true ∨ i.endsTurn = true) ∨ s'.aliveAt s.turn = false)) ∨
    (s.TurnBefore s' ∧
      ((s.ending = true ∨ i.endsTurn = true) ∨ s'.aliveAt s.turn = false)) := by
  obtain ⟨live, hw, hole, ha⟩ := h.accepted hs
  obtain ⟨id, x, m, rfl, hx, _, hf, ⟨hlt, _⟩, hend, _⟩ := accepts_settle hrs live hw hole ha
  · obtain ⟨ht, hr⟩ := hx.clock
    have hwf := (hx.keeps live.wf live.undecided).1
    obtain ⟨_, _, he⟩ | ⟨t, ho, hm, hc, _, ⟨hle, _⟩, ⟨_, he⟩ | ⟨_, hdown, he⟩⟩ := settle_cases hrs hwf hf <;>
      rw [he]
    · refine .inl ⟨⟨hr, ht⟩, ?_, fun he => .inl (hend he)⟩
      refine Nat.lt_of_le_of_lt ?_ hlt
      simp only [State.fuel, State.clockFuel, stackWeight_nil]
      have h₁ : State.room rs { m with stack := [], winner := some ‹Team› } ≤ m.room rs :=
        Nat.le_add_right _ _
      have h₂ := m.energy_mono rs h₁; have h₃ := m.clockFuel_mono rs h₁
      unfold State.clockFuel at h₃
      change m.energy rs _ + 0 + _ ≤ _; omega
    · refine .inl ⟨⟨hm.round.trans hr, hm.turn.trans ht⟩, by omega, ?_⟩
      intro he
      rcases hc.2 he with he | hd
      · exact .inl (hend he)
      · exact .inr (by simpa [hm.turn, ht] using hd)
    · have hn := nextTurn_same hrs t
      have hb := State.passTurn_turnBefore (hm.wf hwf) (hm.undecided ho)
      have hreason : (s.ending = true ∨ i.endsTurn = true) ∨ t.aliveAt t.turn = false := by
        rcases hdown with he | hd
        · exact (hc.2 he).imp hend (fun x => x)
        · exact .inr hd
      refine .inr ⟨?_, hreason.imp (fun x => x) fun hd => ?_⟩
      · unfold State.TurnBefore at *
        rw [hm.round, hm.turn, hr, ht] at hb; rw [hn.round, hn.turn]; exact hb
      · exact (hn.aliveAt _).trans ((State.passTurn_aliveAt ..).trans (by simpa [hm.turn, ht] using hd))

/-- Whoever joins, the turn stays with the same creature. -/
theorem step_actor {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} (h : s.Ready rs)
    (hs : step rs s i = .ok s') (hsame : s.SameTurn s') : s'.actorId? = s.actorId? := by
  obtain ⟨live, hw, hole, ha⟩ := h.accepted hs
  obtain ⟨_, _, m, rfl, hx, _, hf, _⟩ := accepts_settle hrs live hw hole ha
  have hact : m.actorId? = s.actorId? := by
    unfold State.actorId?; rw [hx.clock.1, State.Drops.order hx]; rfl
  have hwf := (hx.keeps live.wf live.undecided).1
  obtain ⟨_, _, he⟩ | ⟨t, ho, hm, _, _, _, ⟨_, he⟩ | ⟨_, _, he⟩⟩ := settle_cases hrs hwf hf <;>
    rw [he] at hsame ⊢
  · exact hact
  · exact (hm.actor hwf.turn_lt).trans hact
  · have hn := nextTurn_same hrs t
    have hb := State.passTurn_turnBefore (hm.wf hwf) (hm.undecided ho)
    have := hx.clock
    unfold State.TurnBefore State.SameTurn at *
    rw [hn.round, hn.turn] at hsame; rw [hm.round, hm.turn] at hb; omega

/-- A run either reaches a later turn or is no longer than the fuel it burns. -/
theorem run_fuel {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input} (h : s.Ready rs)
    (hr : run rs s is = .ok s') :
    s.TurnBefore s' ∨ (s.SameTurn s' ∧ is.length + s'.fuel rs ≤ s.fuel rs) := by
  refine run_induction hrs (R := fun s s' is =>
    s.TurnBefore s' ∨ (s.SameTurn s' ∧ is.length + s'.fuel rs ≤ s.fuel rs)) ?_ ?_ h hr
  · intro s; exact .inr ⟨⟨rfl, rfl⟩, by simp⟩
  · intro s m s' i is h hm k
    rcases step_fuel hrs h hm with ⟨hst, hf, _⟩ | ⟨hb, _⟩
    · unfold State.TurnBefore State.SameTurn at *; simp only [List.length_cons]; omega
    · exact .inl (hb.trans (k.imp id And.left))

theorem run_actor {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input} (h : s.Ready rs)
    (hr : run rs s is = .ok s') (hsame : s.SameTurn s') : s'.actorId? = s.actorId? := by
  induction is generalizing s with
  | nil => cases hr; rfl
  | cons i is ih =>
    obtain ⟨m, hm, hr⟩ := run_cons_ok.mp hr
    have hready := step_ready hrs h hm
    have h₁ := run_fuel hrs hready hr
    have h₂ := step_fuel hrs h hm
    have hs : s.SameTurn m ∧ m.SameTurn s' := by
      unfold State.TurnBefore State.SameTurn at *; omega
    exact (ih hready hr hs.2).trans (step_actor hrs h hm hs.1)

/-- At most `s.fuel rs` inputs are accepted before the turn passes. -/
theorem turn_bounded {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input}
    (h : s.Ready rs) (hr : run rs s is = .ok s') (hsame : s.SameTurn s') :
    is.length ≤ s.fuel rs := by
  have := run_fuel hrs h hr
  unfold State.TurnBefore State.SameTurn at *; omega

/-- The stack never gets deeper than the fuel at any earlier point of the turn. -/
theorem stack_bounded {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input}
    (h : s.Ready rs) (hr : run rs s is = .ok s') (hsame : s.SameTurn s') :
    s'.stack.length + is.length ≤ s.fuel rs := by
  have h₁ := run_fuel hrs h hr
  have h₂ := length_le_stackWeight rs (s'.room rs) s'.stack
  have h₃ : s'.fuel rs = s'.energy rs _ + stackWeight rs (s'.room rs) s'.stack + _ := rfl
  unfold State.TurnBefore State.SameTurn at *; omega

/-- The same bound read off the inputs alone: without `endTurn` the turn stays,
unless the creature whose turn it is goes down. -/
theorem no_endTurn_bounded {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input}
    (h : s.Ready rs) (hopen : s.ending = false) (hr : run rs s is = .ok s') (hend : ∀ i ∈ is, i.endsTurn = false)
    (hlong : s.fuel rs < is.length) :
    ∃ pre m, pre <+: is ∧ run rs s pre = .ok m ∧ m.aliveAt s.turn = false := by
  induction is generalizing s with
  | nil => simp at hlong
  | cons i is ih =>
    obtain ⟨m, hm, hr⟩ := run_cons_ok.mp hr
    rcases step_fuel hrs h hm with ⟨hst, hf, he⟩ | ⟨_, he | hd⟩
    · by_cases hmend : m.ending = true
      · rcases he hmend with he | hd
        · rcases he with he | he
          · rw [hopen] at he; cases he
          · simp [hend i (by simp)] at he
        · exact ⟨[i], m, by simp, run_cons_ok.mpr ⟨m, hm, rfl⟩, hd⟩
      · have hmopen : m.ending = false := by cases hx : m.ending <;> simp_all
        obtain ⟨pre, t, hp, ht, hd⟩ := ih (step_ready hrs h hm) hmopen hr
          (fun j hj => hend j (by simp [hj])) (by simp only [List.length_cons] at hlong; omega)
        exact ⟨i :: pre, t, by simpa using hp, run_cons_ok.mpr ⟨m, hm, ht⟩, hst.2 ▸ hd⟩
    · rcases he with he | he
      · rw [hopen] at he; cases he
      · simp [hend i (by simp)] at he
    · exact ⟨[i], m, by simp, run_cons_ok.mpr ⟨m, hm, rfl⟩, hd⟩

/-! ## 7. Who is there -/

/-- The battle never makes room: what can still be summoned is paid for with resources, and
nothing gives those back. -/
theorem step_room {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} (h : s.Ready rs)
    (hs : step rs s i = .ok s') : s'.room rs ≤ s.room rs := by
  obtain ⟨live, hw, hole, ha⟩ := h.accepted hs
  obtain ⟨_, _, m, rfl, hx, _, hf, ⟨_, hr⟩, _⟩ := accepts_settle hrs live hw hole ha
  have hwf := (hx.keeps live.wf live.undecided).1
  obtain ⟨_, _, he⟩ | ⟨t, _, hm, _, _, ⟨_, ht⟩, ⟨_, he⟩ | ⟨_, _, he⟩⟩ := settle_cases hrs hwf hf <;> rw [he]
  · exact Nat.le_trans (Nat.le_add_right _ _) hr
  · omega
  · -- A turn that passes refreshes budgets, not resources.
    have hu := (unwind_spec hrs _ (startFrames rs t.passTurn) t.passTurn (startFrames_ok hrs.2.1
        (State.passTurn_wf (hm.wf (hx.keeps live.wf live.undecided).1))) (Nat.le_refl _)).room
    have h0 : stackArrivals (startFrames rs t.passTurn) = 0 := stackArrivals_zero fun f hf => by
      rcases mem_startFrames hf with hf | ⟨_, op, _, _, rfl, hop⟩
      · unfold turnFrames at hf
        cases ha : t.passTurn.actorId? <;> simp only [ha, Option.elim] at hf
        · cases hf
        · exact spawn_arrives hrs.2.1 hf
      · cases op <;> first | (cases hop; done) | rfl
    rw [t.passTurn_seats, h0] at hu
    exact Nat.le_trans (Nat.le_trans hu (Nat.le_add_right _ _)) (Nat.le_trans ht hr)

/-- However long the battle lasts and whatever is cast, it has at most this many creatures,
counting those that have left. -/
theorem roster_bounded {rs : RuleSet} (hrs : rs.WF) {s s' : State} {is : List Input}
    (h : s.Ready rs) (hr : run rs s is = .ok s') : s'.roster.length ≤ s.room rs :=
  Nat.le_trans (s'.length_le_room rs) (run_induction hrs (R := fun s s' _ => s'.room rs ≤ s.room rs)
    (fun _ => Nat.le_refl _) (fun h hm k => Nat.le_trans k (step_room hrs h hm)) h hr)

end Dnd
