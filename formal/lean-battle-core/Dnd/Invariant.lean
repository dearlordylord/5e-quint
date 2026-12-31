import Dnd.Fuel

/-!
# Global invariants of the interpreter

`State.Ready` is the invariant. The theorems hold for every well-formed rule set.
No proof here looks inside a rule.
-/

namespace Dnd

/-! ## The invariant -/

def Team.other : Team → Team
  | .party => .foes
  | .foes => .party

/-- Team `w` has a living creature and the other team has none. -/
def State.Won (s : State) (w : Team) : Prop :=
  s.teamAlive w = true ∧ s.teamAlive w.other = false

/-- What the interpreter relies on when a frame comes up again. -/
def Frame.OK (rs : RuleSet) (n : Nat) : Frame → Prop
  | .proc ctx todo => ctx.source < n ∧ ctx.target < n ∧ ∀ i ∈ todo, i.op.diceWF = true
  | .offer r spec ctx => r < n ∧ ctx.source < n ∧ ctx.target < n ∧ spec ∈ rs.reactions ∧
      spec.forced = false
  | .volley a _ ts _ body => a < n ∧ (∀ t ∈ ts, t < n) ∧
      ∀ i ∈ body, i.op.diceWF = true
  | .cast a spec ts _ => a < n ∧ (∀ t ∈ ts, t < n) ∧ spec ∈ rs.actions ∧ ts.length ≤ spec.targeting.max
  | .window r => r < n

theorem Frame.OK.mono {rs : RuleSet} {m n : Nat} (h : m ≤ n) {f : Frame} (hf : f.OK rs m) :
    f.OK rs n := by
  cases f with
  | proc => exact ⟨Nat.lt_of_lt_of_le hf.1 h, Nat.lt_of_lt_of_le hf.2.1 h, hf.2.2⟩
  | offer => exact ⟨Nat.lt_of_lt_of_le hf.1 h, Nat.lt_of_lt_of_le hf.2.1 h,
      Nat.lt_of_lt_of_le hf.2.2.1 h, hf.2.2.2⟩
  | volley | cast => exact ⟨Nat.lt_of_lt_of_le hf.1 h, fun t ht => Nat.lt_of_lt_of_le (hf.2.1 t ht) h, hf.2.2⟩
  | window => exact Nat.lt_of_lt_of_le hf h

/-- Somebody can answer: the living actor chooses a command, or the top frame
needs an input. -/
def State.AtHole (rs : RuleSet) (s : State) : Prop :=
  match s.stack with
  | [] => s.ending = false ∧ s.aliveAt s.turn = true
  | f :: _ => (f.need rs s).isSome = true

/-- An undecided battle. -/
structure State.Live (rs : RuleSet) (s : State) : Prop where
  wf : s.WF
  undecided : s.outcome? = none
  frames : ∀ f ∈ s.stack, f.OK rs s.roster.length

inductive State.Ready (rs : RuleSet) (s : State) : Prop
  | pending (live : s.Live rs) (open_ : s.winner = none) (hole : s.AtHole rs)
  | finished {w} (over : s.winner = some w) (empty : s.stack = []) (wf : s.WF) (won : s.Won w)

namespace State

theorem outcome?_of_won {s : State} {w : Team} (h : s.Won w) : s.outcome? = some w := by
  cases w
  · exact outcome?_eq_party.mpr h
  · exact outcome?_eq_foes.mpr h.2

theorem Ready.wf {rs : RuleSet} {s : State} (h : s.Ready rs) : s.WF := by
  cases h with
  | pending live => exact live.wf
  | finished _ _ wf => exact wf

/-- `winner` names a team exactly when the battle is decided for it. -/
theorem Ready.finished_iff {rs : RuleSet} {s : State} (h : s.Ready rs) (w : Team) :
    s.winner = some w ↔ s.outcome? = some w := by
  cases h with
  | pending live open_ => simp [live.undecided, open_]
  | finished over _ _ won => rw [over, outcome?_of_won won]

/-- One team always survives a change to a single creature, the one that is not its own. -/
theorem survivor {s : State} (hu : s.outcome? = none) (id : CreatureId) {f : Creature → Creature}
    (hteam : ∀ c, (f c).team = c.team) : ∃ t, (s.updateCreature id f).teamAlive t = true ∧
      ∀ c, s.creature? id = some c → c.team ≠ t := by
  have ⟨hp, hf⟩ := outcome?_eq_none.mp hu
  by_cases hc : ∃ c, s.creature? id = some c ∧ c.team = .party
  · obtain ⟨c, hc, ht⟩ := hc
    refine ⟨.foes, (teamAlive_updateCreature fun d hd => ?_).trans hf, fun d hd => by
      cases hd.symm.trans hc; simp [ht]⟩
    simp [hteam, Option.some.inj (hd.symm.trans hc), ht]
  · refine ⟨.party, (teamAlive_updateCreature fun d hd => ?_).trans hp, fun d hd ht => hc ⟨d, hd, ht⟩⟩
    have : d.team ≠ .party := fun ht => hc ⟨d, hd, ht⟩
    simp [hteam, this]

theorem won_of_outcome? {s : State} {w : Team} (ho : s.outcome? = some w)
    (h : ∃ t, s.teamAlive t = true) : s.Won w := by
  obtain ⟨t, ht⟩ := h
  cases w
  · exact outcome?_eq_party.mp ho
  · have hp := outcome?_eq_foes.mp ho
    cases t
    · simp [hp] at ht
    · exact ⟨ht, hp⟩

/-- Whoever's turn comes can use it: to act, or for a Death Saving Throw. -/
theorem advance_acts {s : State} (hwf : s.WF) (ho : s.outcome? = none) :
    s.passTurn.actsAt s.passTurn.turn = true := by
  obtain ⟨m, h, _, _, he⟩ := s.passTurn_eq
  obtain ⟨id, c, hc, _, hl⟩ := teamAlive_iff.mp (outcome?_eq_none.mp (h.outcome?.trans ho)).1
  obtain ⟨a, d, ha, hd, hdl, _⟩ := advanceTurn_actor (h.wf hwf) ⟨id, c, hc, hl⟩
  rw [he]; exact actsAt_iff.mpr ⟨a, d, ha, hd, hdl⟩

theorem passTurn_wf {s : State} (h : s.WF) : s.passTurn.WF := by
  obtain ⟨m, hm, _, _, he⟩ := s.passTurn_eq; rw [he]; exact (hm.wf h).advanceTurn

@[simp] theorem passTurn_outcome? (s : State) : s.passTurn.outcome? = s.outcome? := by
  obtain ⟨m, hm, _, _, he⟩ := s.passTurn_eq; rw [he, advanceTurn_outcome?, hm.outcome?]

theorem passTurn_ending {s : State} (hwf : s.WF) (ho : s.outcome? = none) :
    s.passTurn.ending = false := by
  obtain ⟨m, h, _, _, he⟩ := s.passTurn_eq
  obtain ⟨id, c, hc, _, hl⟩ := teamAlive_iff.mp (outcome?_eq_none.mp (h.outcome?.trans ho)).1
  rw [he]; exact advanceTurn_ending ((h.wf hwf).exists_actsAt hc (Creature.acts_of_alive hl))

end State

/-! ## Reaching the next Hole -/

@[simp] theorem Ctx.skip_source (ctx : Ctx) (i : Instr) : (ctx.skip i).source = ctx.source := by
  unfold skip; split <;> rfl
@[simp] theorem Ctx.skip_target (ctx : Ctx) (i : Instr) : (ctx.skip i).target = ctx.target := by
  unfold skip; split <;> rfl

theorem runAuto_spec (rs : RuleSet) (ctx : Ctx) (n : Nat) (todo : List Instr) (s : State)
    (hd : ∀ i ∈ todo, i.op.diceWF = true) :
    let r := runAuto rs ctx todo s
    s.Shifts r.1 ∧ (r.1.winner = s.winner ∧ r.1.ending = s.ending) ∧ (∀ i ∈ r.2.2, i ∈ todo) ∧
      (∀ i is, r.2.2 = i :: is → i.op ≠ .cancel → (need rs r.1 r.2.1 i).isSome = true) ∧
      (r.1.energy rs n + todoWeight rs n r.2.2 ≤ s.energy rs n + todoWeight rs n todo ∧
        r.1.seats rs + arrivals r.2.2 ≤ s.seats rs + arrivals todo) ∧
      r.2.1.source = ctx.source ∧ r.2.1.target = ctx.target := by
  induction todo generalizing s ctx with
  | nil => simp [runAuto, State.Shifts.refl]
  | cons i is ih =>
    unfold runAuto
    split
    · exact ⟨.refl s, ⟨rfl, rfl⟩, fun _ h => h, by rintro _ _ ⟨⟩ hc; simp_all,
        ⟨Nat.le_refl _, Nat.le_refl _⟩, rfl, rfl⟩
    · have hi := hd i (by simp)
      obtain ⟨h₁, h₂, h₃, h₄, ⟨h₅, h₅'⟩, h₆⟩ := ih (ctx.skip i) (exec rs s ctx i) fun j hj => hd j (by simp [hj])
      have he := exec_energy (rs := rs) (n := n) s ctx hi
      have hs := exec_seats (rs := rs) s ctx hi
      refine ⟨(exec_shifts rs s ctx hi).trans h₁, ⟨h₂.1.trans (exec_winner ..), h₂.2.trans (exec_ending ..)⟩,
        fun j hj => List.mem_cons_of_mem _ (h₃ j hj), h₄, ?_, by simpa using h₆⟩
      rw [todoWeight_cons, arrivals_cons]; omega

theorem State.causer_lt (s : State) {r : CreatureId} (h : r < s.roster.length)
    (k : Option EffectId) : s.causer r k < s.roster.length := by
  unfold causer; repeat' split
  all_goals assumption

/-- Whoever is held is here and somebody else. -/
theorem State.bearer_some {s : State} {r t : CreatureId} {k : EffectId} (h : s.bearer r k = some t) :
    t < s.roster.length ∧ t ≠ r ∧ ∃ d, s.creature? t = some d ∧ d.life ≠ .dead ∧ ∃ e ∈ d.effects, e.kind.id = k ∧ e.source = r := by
  have h₁ := List.find?_some h
  have h₂ := List.mem_of_find?_eq_some h
  simp only [State.gripped, List.mem_filter, List.mem_range, Option.any_eq_true, Bool.and_eq_true, List.any_eq_true, beq_iff_eq, bne_iff_ne] at h₁ h₂
  obtain ⟨hl, d, hd, hv, e, he, hk, hs⟩ := h₂
  exact ⟨hl, h₁, d, hd, hv, e, he, hk, hs⟩

theorem State.bearer_lt (s : State) {r : CreatureId} (h : r < s.roster.length) (k : EffectId) :
    (s.bearer r k).getD r < s.roster.length := by
  cases hb : s.bearer r k with
  | none => exact h
  | some t => exact (State.bearer_some hb).1

theorem spawn_ok {rs : RuleSet} {s : State} {ctx : Ctx} {t : Trigger} {n : Nat}
    (hn : s.roster.length = n) (hrs : ∀ r ∈ rs.reactions, r.WF)
    (hs : ctx.source < n) (ht : ctx.target < n) : ∀ f ∈ spawn rs s ctx t, f.OK rs n := by
  intro f hf
  subst hn
  obtain ⟨r, hr, x, hx, _, _, ⟨_, h⟩ | ⟨hfo, rfl⟩⟩ := mem_spawn_iff.mp hf <;> have hr := State.mem_responders.mp hr
  · have one : (consequence s ctx r x).OK rs s.roster.length := by
      unfold consequence; split
      · exact ⟨s.causer_lt hr _, (State.everybody_sub ..).2, fun i hi => ((hrs x hx).1.1 i hi).1⟩
      · refine ⟨s.causer_lt hr _, ?_, fun i hi => ((hrs x hx).1.1 i hi).1⟩
        cases x.aim <;> first | assumption | exact s.bearer_lt hr _
    rcases mem_consequences h with rfl | ⟨_, _, _, y, z, _, _, _, hlt, hy, rfl, hz, hz', _, _, hb⟩
    · exact one
    · rw [hy] at one
      refine ⟨hz ▸ hlt, hz' ▸ one.2.1, fun i hi => one.2.2 i ?_⟩
      rcases hb with rfl | rfl
      · exact hi
      · exact (List.mem_filter.mp hi).1
  · exact ⟨hr, hs, ht, hx, hfo⟩

theorem spawn?_ok {rs : RuleSet} {s : State} {ctx : Ctx} {t : Option Trigger} {n : Nat}
    (hn : s.roster.length = n) (hrs : ∀ r ∈ rs.reactions, r.WF)
    (hs : ctx.source < n) (ht : ctx.target < n) : ∀ f ∈ spawn? rs s ctx t, f.OK rs n := by
  cases t
  · simp [spawn?]
  · intro f hf
    simp only [spawn?, Option.elim, List.mem_append] at hf
    rcases hf with hf | hf
    · split at hf
      · exact spawn_ok hn hrs hs ht f hf
      · cases hf
    · exact spawn_ok hn hrs hs ht f hf

/-- What an action does for its targets, by itself. -/
theorem actionFrames_spec {rs : RuleSet} (hrs : rs.WF) {m : State} {n k : Nat}
    (hl : m.roster.length = n) (hk : n ≤ k) {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId}
    {fs : Facts} (hspec : spec ∈ rs.actions) (ha : a < n) (hts : ∀ t ∈ ts, t < n) :
    (∀ f ∈ actionFrames rs m a spec ts fs, f.OK rs n) ∧
    stackWeight rs k (actionFrames rs m a spec ts fs) ≤
      1 + ts.length * (rs.fire k + (1 + todoWeight rs k spec.body)) ∧
    stackArrivals (actionFrames rs m a spec ts fs) = ts.length * arrivals spec.body := by
  have hbody := (hrs.1 spec hspec).2.2.1.1
  have hok : ∀ t ∈ ts, ∀ f ∈ spawn? rs m { source := a, target := t, facts := fs }
      (spec.announces.map .announced), f.OK rs n :=
    fun t ht => spawn?_ok hl hrs.2.1 ha (hts t ht)
  have hwt : ∀ t, stackWeight rs k (spawn? rs m { source := a, target := t, facts := fs }
      (spec.announces.map .announced)) ≤ rs.fire k := fun t => by
    have := spawn?_weight (rs := rs) (n := k) hrs.2.1 m { source := a, target := t, facts := fs }
      (spec.announces.map .announced) (hl ▸ hk)
    cases ha : spec.announces with
    | none => simp [spawn?]
    | some x => rw [ha] at this; exact this
  have har : ∀ t, stackArrivals (spawn? rs m { source := a, target := t, facts := fs }
      (spec.announces.map .announced)) = 0 := fun t => spawn?_arrivals hrs.2.1 ..
  have hno : ∀ us : List CreatureId, stackArrivals (us.flatMap fun t => spawn? rs m
      { source := a, target := t, facts := fs } (spec.announces.map .announced)) = 0 := fun us => by
    induction us with
    | nil => rfl
    | cons u us ih => rw [List.flatMap_cons, stackArrivals_append, har, ih]
  have hann : stackWeight rs k (ts.eraseDups.flatMap fun t => spawn? rs m
      { source := a, target := t, facts := fs } (spec.announces.map .announced)) ≤ ts.length * rs.fire k :=
    Nat.le_trans (stackWeight_flatMap rs k fun t _ => hwt t) (Nat.mul_le_mul_right _ (length_eraseDups ts))
  have hoks : ∀ f ∈ ts.eraseDups.flatMap fun t => spawn? rs m
      { source := a, target := t, facts := fs } (spec.announces.map .announced), f.OK rs n := fun f hf => by
    obtain ⟨t, ht, hf⟩ := List.mem_flatMap.mp hf; exact hok t (List.mem_eraseDups.mp ht) f hf
  unfold actionFrames; dsimp only
  cases hsh : spec.shared with
  | nil =>
    refine ⟨fun f hf => ?_, ?_, ?_⟩
    · rcases List.mem_append.mp hf with hf | hf
      · exact hoks f hf
      · obtain ⟨t, ht, rfl⟩ := List.mem_map.mp hf
        exact ⟨ha, hts t ht, fun i hi => (hbody i hi).1⟩
    · have : ∀ us : List CreatureId, stackWeight rs k (us.map fun t => Frame.proc { source := a, target := t, facts := fs } spec.body) =
          us.length * (1 + todoWeight rs k spec.body) := fun us => by
        induction us with
        | nil => simp
        | cons u us ih => simp only [List.map_cons, stackWeight_cons, ih, Frame.weight, List.length_cons, Nat.add_mul]; omega
      dsimp only
      rw [stackWeight_append, this, Nat.mul_add ts.length (rs.fire k)]; omega
    · have : ∀ us : List CreatureId, stackArrivals (us.map fun t => Frame.proc { source := a, target := t, facts := fs } spec.body) =
          us.length * arrivals spec.body := fun us => by
        induction us with
        | nil => simp
        | cons u us ih => simp only [List.map_cons, stackArrivals_cons, ih, Frame.arrivals, List.length_cons, Nat.add_mul]; omega
      dsimp only
      rw [stackArrivals_append, this, hno]; omega
  | cons p ps =>
    by_cases hnil : ts = []
    · subst hnil; simp
    dsimp only; rw [ite_eq_right hnil]
    refine ⟨fun f hf => ?_, ?_, ?_⟩
    · rcases List.mem_append.mp hf with hf | hf
      · exact hoks f hf
      · obtain rfl := List.mem_singleton.mp hf
        exact ⟨ha, hts, fun i hi => (hbody i hi).1⟩
    · simp only [stackWeight_append, stackWeight_cons, stackWeight_nil, Frame.weight, Nat.mul_add]
      omega
    · simp only [stackArrivals_append, hno, stackArrivals_cons, stackArrivals_nil, Frame.arrivals]
      omega

/-- What finding the next Hole does to `s`, starting from the frames `fs`. `k` is the room. -/
structure Unwinds (rs : RuleSet) (k : Nat) (s : State) (fs : List Frame) (t : State) : Prop where
  shifts : s.Shifts t
  winner : t.winner = s.winner
  ending : t.ending = s.ending
  frames : ∀ f ∈ t.stack, f.OK rs t.roster.length
  hole : ∀ f gs, t.stack = f :: gs → (f.need rs t).isSome = true
  energy : t.energy rs k + stackWeight rs k t.stack ≤ s.energy rs k + stackWeight rs k fs
  room : t.room rs ≤ s.seats rs + stackArrivals fs

/-- A spell takes effect: its frames are good, and what is paid for it now covers them. -/
theorem perform_spec {rs : RuleSet} (hrs : rs.WF) {k : Nat} {s : State} {a : CreatureId}
    {spec : ActionSpec} {ts : List CreatureId} {fs : Facts}
    (hok : (Frame.cast a spec ts fs).OK rs s.roster.length) (hk : s.roster.length ≤ k) :
    let t := perform rs s a spec ts fs
    s.SameBody t ∧ (t.winner = s.winner ∧ t.ending = s.ending) ∧
      (∀ f ∈ t.stack, f.OK rs t.roster.length) ∧
      t.energy rs k + stackWeight rs k t.stack ≤
        s.energy rs k + (Frame.cast a spec ts fs).weight rs k ∧
      t.room rs ≤ s.seats rs := by
  obtain ⟨ha, hts, hspec, hlen⟩ := hok
  unfold perform
  split
  · rename_i hpay
    obtain ⟨c, hc, hpay⟩ := (Option.any_eq_true _ _).mp hpay
    have hpay : c.lacks spec.later = none := by simpa using hpay
    have hsame := (s.updateCreature_same a (f := Creature.pay spec.later) fun _ => rfl).trans
      ((s.updateCreature a (Creature.pay spec.later)).installSourceEffect_same a spec fs)
    have hl := hsame.length
    have hwf := hrs.1 spec hspec
    obtain ⟨h₁, h₂, h₃⟩ := actionFrames_spec hrs (m := (s.updateCreature a (Creature.pay spec.later)).installSourceEffect a spec fs)
      (k := k) (fs := fs) hl hk hspec ha hts
    have hp := State.energy_update (rs := rs) (n := k) hc (Creature.pay spec.later)
    have hq := Creature.weight_pay (rs := rs) (n := k) hpay
    have hseat := State.seats_pay (rs := rs) (body := []) (k := 1) hc hpay (by simp) (by simp)
    refine ⟨hsame.control _ _, ⟨by simp, by simp⟩, by simpa using h₁, ?_, ?_⟩
    · change ((s.updateCreature a (Creature.pay spec.later)).installSourceEffect a spec fs).energy rs k + _ ≤ _
      simp only [State.energy, State.total_installSourceEffect purse_weight]
      change (s.updateCreature a (Creature.pay spec.later)).energy rs k + _ ≤ s.energy rs k + _
      by_cases hr : 0 < (spec.cost.resource.map (·.2)).getD 0
      · have hrank : spec.later.rank = 4 ∧ spec.cost.rank = 4 := by
          simp [Cost.rank, ActionSpec.later, hr]
        have hlt := body_lt_price (rs := rs) (n := k) (p := spec.later) (body := spec.body)
          (k := spec.targeting.max) (by omega)
          (fun i hi => by rw [hrank.1, ← hrank.2]; exact (hwf.2.2.1.1 i hi).2)
          (Nat.add_le_add_left (Nat.le_trans (le_listMax (List.mem_map_of_mem
            (f := fun a : ActionSpec => a.targeting.max * (1 + a.body.length)) hspec))
              (Nat.le_max_left ..)) 1)
          (Nat.le_trans (le_listMax (List.mem_map_of_mem
            (f := fun a : ActionSpec => a.targeting.max * bodyGains rs a.body) hspec))
              (Nat.le_max_left ..))
        have := Nat.mul_le_mul_right (rs.fire k + (1 + todoWeight rs k spec.body)) hlen
        simp only [Frame.weight, hr, ite_true]; omega
      · simp only [Frame.weight, hr, ite_false]; omega
    · change ((s.updateCreature a (Creature.pay spec.later)).installSourceEffect a spec fs).seats rs + _ ≤ _
      rw [h₃]
      simp only [State.seats, State.installSourceEffect_length, State.total_installSourceEffect purse_uses]
      change (s.updateCreature a (Creature.pay spec.later)).seats rs + _ ≤ s.seats rs
      by_cases h4 : 4 ≤ spec.cost.rank
      · have hr : 0 < (spec.cost.resource.map (·.2)).getD 0 := Cost.uses_pos h4
        have := State.seats_pay (rs := rs) (k := spec.targeting.max) hc hpay
          (fun i hi => by
            rw [show spec.later.rank = 4 by simp [Cost.rank, ActionSpec.later, hr],
              ← show spec.cost.rank = 4 by simp [Cost.rank, hr]]
            exact (hwf.2.2.1.1 i hi).2)
          (Nat.le_trans (le_listMax (List.mem_map_of_mem
            (f := fun a : ActionSpec => a.targeting.max * arrivals a.body) hspec)) (Nat.le_max_left ..))
        have := Nat.mul_le_mul_right (arrivals spec.body) hlen
        omega
      · rw [no_arrivals (fun i hi => (hwf.2.2.1.1 i hi).2) (by omega), Nat.mul_zero]
        simp only [arrivals_nil, Nat.mul_zero, Nat.add_zero] at hseat ⊢; exact hseat
  · exact ⟨(State.SameBody.refl s).control _ _, ⟨rfl, rfl⟩, by simp,
      Nat.add_le_add_left (Nat.zero_le _) _, Nat.le_refl _⟩

theorem belowCast_sublist (rs : RuleSet) (s : State) (fs : List Frame) : (belowCast rs s fs).Sublist fs :=
  (List.dropWhile_sublist _).trans ((List.drop_sublist ..).trans (List.dropWhile_sublist _))

/-- Whatever comes up below a cancelled spell can be answered. -/
theorem belowCast_hole {rs : RuleSet} {s : State} {fs gs : List Frame} {f : Frame}
    (h : belowCast rs s fs = f :: gs) : (f.need rs s).isSome = true := by
  have key : ∀ l : List Frame, l.dropWhile (fun f => (Frame.need rs s f).isNone) = f :: gs →
      (f.need rs s).isSome = true := by
    intro l
    induction l with
    | nil => intro h; cases h
    | cons g l ih =>
      rw [List.dropWhile_cons]; split
      · exact ih
      · rename_i hg; intro h; cases h
        cases hn : f.need rs s <;> simp_all
  exact key _ h

theorem stackWeight_sublist (rs : RuleSet) (n : Nat) {fs gs : List Frame} (h : fs.Sublist gs) :
    stackWeight rs n fs ≤ stackWeight rs n gs := by
  induction h with
  | slnil => exact Nat.le_refl _
  | cons _ _ ih => rw [stackWeight_cons]; omega
  | cons_cons _ _ ih => rw [stackWeight_cons, stackWeight_cons]; omega

theorem stackArrivals_sublist {fs gs : List Frame} (h : fs.Sublist gs) :
    stackArrivals fs ≤ stackArrivals gs := by
  induction h with
  | slnil => exact Nat.le_refl _
  | cons _ _ ih => rw [stackArrivals_cons]; omega
  | cons_cons _ _ ih => rw [stackArrivals_cons, stackArrivals_cons]; omega

/-- Only the frame itself matters for what it needs, not the stack it is on. -/
theorem Frame.need_stack (rs : RuleSet) (s : State) (f : Frame) (fs : List Frame) :
    f.need rs { s with stack := fs } = f.need rs s := by
  cases f with
  | proc ctx todo => cases todo <;> rfl
  | _ => rfl

theorem unwindWith_spec {rs : RuleSet} (hrs : rs.WF) (k : Nat) {inner : State → State}
    (hin : ∀ s : State, (∀ f ∈ s.stack, f.OK rs s.roster.length) → s.room rs ≤ k →
      Unwinds rs k s s.stack (inner s)) (fs : List Frame) (s : State)
    (hok : ∀ f ∈ fs, f.OK rs s.roster.length) (hk : s.seats rs + stackArrivals fs ≤ k) :
    Unwinds rs k s fs (unwindWith rs inner fs s) := by
  induction fs generalizing s with
  | nil => exact ⟨(State.Shifts.refl s).control _ _, rfl, rfl, by simp [unwindWith], by simp [unwindWith],
      Nat.le_refl _, Nat.le_refl _⟩
  | cons f fs ih =>
    have hok' : ∀ g ∈ fs, g.OK rs s.roster.length := fun g hg => hok g (by simp [hg])
    rw [stackArrivals_cons] at hk
    -- The rest, after `s` has become `t` and the first frame is done.
    have next : ∀ {t : State}, s.Shifts t → t.winner = s.winner → t.ending = s.ending →
        t.energy rs k ≤ s.energy rs k + f.weight rs k → t.seats rs ≤ s.seats rs + f.arrivals →
        Unwinds rs k s (f :: fs) (unwindWith rs inner fs t) := by
      intro t h₁ h₂ h₃ h₄ h₅
      have h := ih t (fun g hg => (hok' g hg).mono h₁.length) (by omega)
      have := h.energy; have := h.room
      exact ⟨h₁.trans h.shifts, h.winner.trans h₂, h.ending.trans h₃, h.frames, h.hole,
        by rw [stackWeight_cons]; omega, by rw [stackArrivals_cons]; omega⟩
    have skip := next (.refl s) rfl rfl (Nat.le_add_right ..) (Nat.le_add_right ..)
    cases f with
    | offer r spec ctx =>
      unfold unwindWith
      split
      · rename_i he
        refine ⟨(State.Shifts.refl s).control _ _, rfl, rfl, hok, ?_, Nat.le_refl _, Nat.le_refl _⟩
        rintro _ _ ⟨⟩
        have : eligible rs { s with stack := .offer r spec ctx :: fs } ctx r spec = true := he
        simp [Frame.need, this]
      · exact skip
    | proc ctx todo =>
      obtain ⟨hs, ht, hd⟩ := hok (.proc ctx todo) (by simp)
      have hr := runAuto_spec rs ctx k todo s hd
      unfold unwindWith
      split
      · rename_i t _ heq
        rw [heq] at hr
        obtain ⟨h₁, h₂, _, _, ⟨h₅, h₆⟩, _⟩ := hr
        simp only [todoWeight_nil, arrivals_nil] at h₅ h₆
        exact next h₁ h₂.1 h₂.2 (by simp only [Frame.weight]; omega) (by simp only [Frame.arrivals]; omega)
      · rename_i t ctx' i is heq
        rw [heq] at hr
        obtain ⟨h₁, h₂, h₃, h₄, h₅, h₆, h₇⟩ := hr
        split
        · have hsub := belowCast_sublist rs t fs
          have hw := stackWeight_sublist rs k hsub
          have har := stackArrivals_sublist hsub
          refine ⟨h₁.control _ _, h₂.1, h₂.2, fun g hg => (hok' g (hsub.subset hg)).mono h₁.length,
            fun f gs hg => ?_, ?_, ?_⟩
          · rw [Frame.need_stack]; exact belowCast_hole hg
          all_goals simp only [stackWeight_cons, Frame.weight, stackArrivals_cons,
              Frame.arrivals, State.room] at *
          · change t.energy rs k + _ ≤ _; omega
          · change t.seats rs + _ ≤ _; omega
        rename_i hcancel
        refine ⟨h₁.control _ _, h₂.1, h₂.2, ?_, ?_, ?_, ?_⟩
        · intro g hg
          rcases List.mem_cons.mp hg with rfl | hg
          · exact ⟨h₆ ▸ Nat.lt_of_lt_of_le hs h₁.length, h₇ ▸ Nat.lt_of_lt_of_le ht h₁.length,
              fun j hj => hd j (h₃ j hj)⟩
          · exact (hok' g hg).mono h₁.length
        · rintro _ _ ⟨⟩; exact h₄ i is rfl hcancel
        · simp only [stackWeight_cons, Frame.weight] at *
          change t.energy rs k + _ ≤ _; omega
        · simp only [stackArrivals_cons, Frame.arrivals, State.room] at *
          change t.seats rs + _ ≤ _; omega
    | volley a ps ts facts body =>
      unfold unwindWith
      split
      · refine ⟨(State.Shifts.refl s).control _ _, rfl, rfl, hok, ?_, Nat.le_refl _, Nat.le_refl _⟩
        rintro _ _ ⟨⟩
        simp only [Frame.need, Option.isSome_map]; exact ‹(s.creature? a).isSome = true›
      · exact skip
    | window r =>
      unfold unwindWith
      split
      · rename_i hm
        refine ⟨(State.Shifts.refl s).control _ _, rfl, rfl, hok, ?_, Nat.le_refl _, Nat.le_refl _⟩
        rintro _ _ ⟨⟩
        have : State.mayLegend rs { s with stack := .window r :: fs } r = true := hm
        simp [Frame.need, this]
      · exact skip
    | cast a spec ts facts =>
      obtain ⟨p₁, p₂, p₃, p₄, p₅⟩ := perform_spec hrs (hok (.cast a spec ts facts) (by simp))
        (k := k) (by have := s.length_le_room rs; unfold State.seats at hk; omega)
      have h := hin _ p₃ (by omega)
      have h₁ := p₁.shifts.trans h.shifts
      have h₂ := h.energy; have h₃ := h.room
      unfold unwindWith; dsimp only
      split
      · refine next h₁ (h.winner.trans p₂.1) (h.ending.trans p₂.2) (by omega) ?_
        unfold State.room at h₃ p₅; simp only [Frame.arrivals]; omega
      · rename_i hne
        refine ⟨h₁.control _ _, h.winner.trans p₂.1, h.ending.trans p₂.2, ?_, ?_, ?_, ?_⟩
        · intro g hg
          rcases List.mem_append.mp hg with hg | hg
          · exact h.frames g hg
          · exact (hok' g hg).mono h₁.length
        · intro g gs hg
          cases hu : (inner (perform rs s a spec ts facts)).stack with
          | nil => exact absurd hu hne
          | cons g' gs' =>
            have := h.hole g' gs' hu
            rw [hu] at hg; cases hg; exact this
        · rw [stackWeight_append, stackWeight_cons]
          change (inner _).energy rs k + _ ≤ _; omega
        · unfold State.room at h₃ p₅ ⊢
          rw [stackArrivals_append, stackArrivals_cons]
          change (inner _).seats rs + _ ≤ _; omega

theorem unwindBody_spec {rs : RuleSet} (hrs : rs.WF) (k : Nat) (s : State)
    (hok : ∀ f ∈ s.stack, f.OK rs s.roster.length) (hk : s.seats rs + stackArrivals s.stack ≤ k) :
    Unwinds rs k s s.stack (unwindBody rs s) :=
  unwindWith_spec hrs k (fun s _ _ => ⟨(State.Shifts.refl s).control [] s.winner, rfl, rfl, by simp, by simp,
    Nat.add_le_add_left (Nat.zero_le _) _, Nat.add_le_add_left (Nat.zero_le _) _⟩) _ s hok hk

theorem unwind_spec {rs : RuleSet} (hrs : rs.WF) (k : Nat) (fs : List Frame) (s : State)
    (hok : ∀ f ∈ fs, f.OK rs s.roster.length) (hk : s.seats rs + stackArrivals fs ≤ k) :
    Unwinds rs k s fs (unwind rs fs s) :=
  unwindWith_spec hrs k (fun s h h' => unwindBody_spec hrs k s h h') fs s hok hk

/-- Nothing in the frame lets anybody join or leave. -/
def Frame.Steady : Frame → Prop
  | .proc _ todo => ∀ i ∈ todo, i.op.steady = true
  | .cast .. => False
  | _ => True

/-- Finding the next Hole then changes no body. -/
theorem unwind_same {rs : RuleSet} (fs : List Frame) (hs : ∀ f ∈ fs, f.Steady) (s : State) :
    s.SameBody (unwind rs fs s) := by
  have auto : ∀ (todo : List Instr) (ctx : Ctx) (s : State), (∀ i ∈ todo, i.op.steady = true) →
      s.SameBody (runAuto rs ctx todo s).1 := by
    intro todo
    induction todo with
    | nil => exact fun _ s _ => .refl s
    | cons i is ih =>
      intro ctx s h; unfold runAuto; split
      · exact .refl s
      · exact (exec_same rs s ctx (h i (by simp))).trans (ih _ _ fun j hj => h j (by simp [hj]))
  induction fs generalizing s with
  | nil => exact (State.SameBody.refl s).control _ _
  | cons f fs ih =>
    have ih := ih fun g hg => hs g (by simp [hg])
    cases f with
    | offer | volley | window =>
      unfold unwind unwindWith; split
      · exact (State.SameBody.refl s).control _ _
      · exact ih s
    | cast a spec ts fs => exact (hs (.cast a spec ts fs) (by simp)).elim
    | proc ctx todo =>
      have hr := auto todo ctx s (hs (.proc ctx todo) (by simp))
      unfold unwind unwindWith; split <;> rename_i heq <;> rw [heq] at hr
      · exact hr.trans (ih _)
      · split <;> exact hr.control _ _

theorem State.lt_of_creature {s : State} {id : CreatureId} {c : Creature}
    (h : s.creature? id = some c) : id < s.roster.length :=
  (List.getElem?_eq_some_iff.mp h).1

theorem turnFrames_ok {rs : RuleSet} (hrs : ∀ r ∈ rs.reactions, r.WF) {s : State} (hwf : s.WF)
    (t : Trigger) (fs : Facts) : ∀ f ∈ turnFrames rs s t fs, f.OK rs s.roster.length := by
  obtain ⟨a, _, ha, hc⟩ := hwf.actor
  have hlt := (List.getElem?_eq_some_iff.mp hc).1
  simp only [turnFrames, ha, Option.elim]
  exact spawn_ok rfl hrs hlt hlt

/-! ### Who is asked for a legendary action -/

theorem mem_windows {s : State} {f : Frame} : f ∈ s.windows ↔ ∃ r c, f = .window r ∧
    s.creature? r = some c ∧ s.actorId? ≠ some r ∧ 0 < c.budget.legendary := by
  simp only [State.windows, List.mem_map, List.mem_filter, List.mem_range, Bool.and_eq_true,
    bne_iff_ne, Option.any_eq_true, decide_eq_true_eq]
  constructor
  · rintro ⟨r, ⟨_, ha, c, hc, hb⟩, rfl⟩; exact ⟨r, c, rfl, hc, ha, hb⟩
  · rintro ⟨r, c, rfl, hc, ha, hb⟩; exact ⟨r, ⟨State.lt_of_creature hc, ha, c, hc, hb⟩, rfl⟩

theorem windows_ok {rs : RuleSet} {s : State} : ∀ f ∈ s.windows, f.OK rs s.roster.length := by
  intro f hf; obtain ⟨r, c, rfl, hc, _⟩ := mem_windows.mp hf; exact State.lt_of_creature hc

/-- At most one for each creature. -/
theorem windows_weight (rs : RuleSet) (n : Nat) (s : State) : stackWeight rs n s.windows ≤ s.roster.length := by
  have : ∀ l : List CreatureId, stackWeight rs n (l.map .window) = l.length := by
    intro l; induction l with
    | nil => rfl
    | cons _ _ ih => simp [ih, Frame.weight]; omega
  unfold State.windows; rw [this]
  exact Nat.le_trans (List.length_filter_le ..) (by simp)

theorem windows_arrivals (s : State) : stackArrivals s.windows = 0 :=
  stackArrivals_zero fun f hf => by obtain ⟨r, _, rfl, _⟩ := mem_windows.mp hf; rfl

/-- Ending the turn uses the existing one-shot clock reserve, not new fuel. -/
theorem endTurn_burns {rs : RuleSet} (hrs : rs.WF) {s : State}
    (hs : s.stack = []) (he : s.ending = false) (fs : Facts) :
    (endTurn rs s fs).fuel rs < s.fuel rs ∧ (endTurn rs s fs).room rs ≤ s.room rs := by
  have := turnFrames_weight hrs.2.1 s .turnEnds fs (s.length_le_room rs)
  have := windows_weight rs (s.room rs) s
  have := s.length_le_room rs
  have hroom : (endTurn rs s fs).room rs ≤ s.room rs := by
    simp only [State.room, endTurn, stackArrivals_append, turnFrames_arrivals hrs.2.1 s .turnEnds fs,
      windows_arrivals, hs]; exact Nat.le_refl _
  refine State.burns hroom ?_
  simp only [State.fuel, State.clockFuel, endTurn, hs, he, stackWeight_nil, stackWeight_append, ite_true,
    Bool.false_eq_true, ite_false]
  change s.energy rs _ + _ + 0 < _; omega

/-- Unwinding consumes only the stack's existing fuel. -/
theorem unwind_fuel {rs : RuleSet} (hrs : rs.WF) {s : State}
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length) :
    (unwind rs s.stack s).fuel rs ≤ s.fuel rs ∧ (unwind rs s.stack s).room rs ≤ s.room rs := by
  obtain ⟨_, _, he, _, _, henergy, hroom⟩ :=
    unwind_spec hrs (s.room rs) s.stack s hf (Nat.le_refl _)
  refine ⟨Nat.le_trans (State.fuel_le (n := s.room rs) hroom) ?_, hroom⟩
  simp only [State.fuel, State.clockFuel, he]; omega

/-- The current turn is unwound, including its automatic end once the down actor has no work left. -/
theorem unwindTurn_spec {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length) :
    let m := unwindTurn rs s
    s.Shifts m ∧ (m.winner = s.winner ∧
      (m.ending = true → s.ending = true ∨ m.aliveAt m.turn = false)) ∧
      (∀ f ∈ m.stack, f.OK rs m.roster.length) ∧
      (m.fuel rs ≤ s.fuel rs ∧ m.room rs ≤ s.room rs) ∧
      (∀ f fs, m.stack = f :: fs → (f.need rs m).isSome = true) := by
  let p := unwind rs s.stack s
  have hu := unwind_spec hrs (s.room rs) s.stack s hf (Nat.le_refl _)
  have hfu := unwind_fuel hrs hf
  unfold unwindTurn
  dsimp only
  split
  · rename_i he
    let e := endTurn rs p p.heard
    have hpwf : p.WF := hu.shifts.wf hwf
    have hef : ∀ f ∈ e.stack, f.OK rs e.roster.length := fun f hf =>
      (List.mem_append.mp hf).elim (turnFrames_ok hrs.2.1 hpwf _ _ f) (windows_ok f)
    have hb := endTurn_burns hrs he.1 he.2.1 p.heard
    have hv := unwind_spec hrs (e.room rs) e.stack e hef (Nat.le_refl _)
    have hfv := unwind_fuel hrs hef
    have hpe : p.Shifts e := (State.Shifts.refl p).control _ _ true
    refine ⟨hu.shifts.trans (hpe.trans hv.shifts), ⟨hv.winner.trans hu.winner, ?_⟩,
      hv.frames, ⟨Nat.le_trans hfv.1 (Nat.le_trans (Nat.le_of_lt hb.1) hfu.1),
        Nat.le_trans hfv.2 (Nat.le_trans hb.2 hfu.2)⟩, hv.hole⟩
    intro _
    exact .inr (hv.shifts.actor_down (hpe.wf hpwf) he.2.2)
  · exact ⟨hu.shifts, ⟨hu.winner, fun he => .inl (hu.ending ▸ he)⟩,
      hu.frames, hfu, hu.hole⟩

/-- What is due at the start of a turn: reactions, and the dice that the interpreter asks for. -/
theorem mem_startFrames {rs : RuleSet} {s : State} {f : Frame} (hf : f ∈ startFrames rs s) :
    f ∈ turnFrames rs s .turnStarts s.heard ∨ ∃ a op fs, s.actorId? = some a ∧
      f = .proc { source := a, target := a, facts := fs } [{ op }] ∧ op.due = true := by
  unfold startFrames at hf
  rcases List.mem_append.mp hf with hf | hf
  · unfold State.saveDue at hf
    cases ha : s.actorId? <;> simp only [ha, Option.elim] at hf
    · cases hf
    · split at hf
      · cases List.mem_singleton.mp hf; exact .inr ⟨_, _, _, rfl, rfl, rfl⟩
      · cases hf
  · rcases List.mem_append.mp hf with hf | hf
    · unfold State.rechargeDue at hf
      cases ha : s.actorId? <;> simp only [ha, Option.elim] at hf
      · cases hf
      · obtain ⟨m, _, hm⟩ := List.mem_filterMap.mp hf
        split at hm <;> cases hm
        exact .inr ⟨_, _, _, rfl, rfl, rfl⟩
    · split at hf
      · exact .inl hf
      · cases hf

/-- Only the forced reactions to the start of a turn run before anybody is asked. -/
theorem turnStarts_steady {rs : RuleSet} (hrs : rs.WF) (s : State) (fs : Facts) :
    ∀ f ∈ turnFrames rs s .turnStarts fs, f.Steady := by
  intro f hf
  unfold turnFrames at hf
  cases ha : s.actorId? <;> simp only [ha, Option.elim] at hf
  · cases hf
  · obtain ⟨r, _, x, hx, ht, _, ⟨hfo, h⟩ | ⟨_, rfl⟩⟩ := mem_spawn_iff.mp hf
    · have := hrs.2.2.2.2.2.2.2.2 x hx ht hfo
      rcases mem_consequences h with rfl | ⟨he, _, _, _, _, _, _, _, _, _, rfl, _, _, _, _, rfl | rfl⟩
      · unfold consequence; split
        · trivial
        · rename_i h
          exact this (by cases ha : x.aim <;> first | rfl | exact (h _ ha).elim)
      · exact this he
      · exact fun i hi => this he i (List.mem_filter.mp hi).1
    · trivial

theorem startFrames_steady {rs : RuleSet} (hrs : rs.WF) (s : State) :
    ∀ f ∈ startFrames rs s, f.Steady := by
  intro f hf
  rcases mem_startFrames hf with hf | ⟨a, op, _, _, rfl, hop⟩
  · exact turnStarts_steady hrs s _ f hf
  · cases op <;> simp_all [Frame.Steady, Op.steady, Op.due]

theorem nextTurn_same {rs : RuleSet} (hrs : rs.WF) (s : State) : s.passTurn.SameBody (nextTurn rs s) :=
  unwind_same _ (startFrames_steady hrs _) _

theorem startFrames_ok {rs : RuleSet} (hrs : ∀ r ∈ rs.reactions, r.WF) {s : State} (hwf : s.WF) :
    ∀ f ∈ startFrames rs s, f.OK rs s.roster.length := by
  intro f hf
  rcases mem_startFrames hf with hf | ⟨a, op, _, ha, rfl, hop⟩
  · exact turnFrames_ok hrs hwf _ _ f hf
  · obtain ⟨_, _, ha', hc⟩ := hwf.actor
    cases ha.symm.trans ha'
    have hlt := (List.getElem?_eq_some_iff.mp hc).1
    exact ⟨hlt, hlt, by cases op <;> simp_all [Op.diceWF, Op.due]⟩

/-- A dying creature starts its turn with its Death Saving Throw, before anything else. Whatever is
due at the start of a turn comes after it, see `save_resolved`. -/
theorem nextTurn_save {rs : RuleSet} {s : State} {a : CreatureId} {c : Creature}
    (ha : s.passTurn.actorId? = some a) (hc : s.passTurn.creature? a = some c) (hl : c.life = .dying)
    (hs : c.stable = false) : nextTurn rs s = { s.passTurn with
      stack := .proc { source := a, target := a, facts := s.passTurn.heard } [{ op := .deathSave }] :: s.passTurn.rechargeDue } := by
  have hn : need rs s.passTurn { source := a, target := a, facts := s.passTurn.heard } { op := .deathSave } =
      some (.d20 (rs.contribution c).deathModes.resolve (rs.contribution c).saveDice) := by simp [need, hc, RuleSet.holds, hl, hs]
  have hl' : s.passTurn.lifeOf a = .dying := by simp [State.lifeOf, hc, hl]
  simp [nextTurn, startFrames, State.saveDue, ha, hl', unwind, unwindWith, runAuto, hn]

/-- Where the next turn begins: at a Hole, after changes to budgets, resources and
effects only. -/
theorem nextTurn_spec {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) :
    let t := nextTurn rs s
    s.passTurn.SameBody t ∧ t.winner = s.winner ∧ (∀ f ∈ t.stack, f.OK rs t.roster.length) ∧
      t.AtHole rs := by
  have h₁ := nextTurn_same hrs s
  obtain ⟨_, h₂, h₂', h₃, h₄, _⟩ := unwind_spec hrs _ (startFrames rs s.passTurn) s.passTurn
    (startFrames_ok hrs.2.1 (State.passTurn_wf hwf)) (Nat.le_refl _)
  refine ⟨h₁, h₂.trans s.passTurn_winner, h₃, ?_⟩
  unfold State.AtHole
  split
  · refine ⟨h₂'.trans (State.passTurn_ending hwf ho), ?_⟩
    obtain ⟨a, c, ha, hc, hact⟩ := State.actsAt_iff.mp (State.advance_acts hwf ho)
    cases hl : c.life with
    | alive => rw [h₁.aliveAt, h₁.turn]; exact State.aliveAt_iff.mpr ⟨a, c, ha, hc, hl⟩
    | dead => simp [Creature.acts, hl] at hact
    | dying =>
      have he := nextTurn_save (rs := rs) ha hc hl (by simpa [Creature.acts, hl] using hact)
      have hnil : (nextTurn rs s).stack = [] := ‹_›
      rw [he] at hnil; cases hnil
  · exact h₄ _ _ ‹_›

namespace StablePublic

theorem mem_phaseFrames {rs : RuleSet} {s : State} {f : Frame}
    (hf : f ∈ phaseFrames rs s) :
    f ∈ turnFrames rs s .turnStarts s.heard ∨ ∃ a op fs, s.actorId? = some a ∧
      f = .proc { source := a, target := a, facts := fs } [{ op }] ∧ op.due = true := by
  unfold phaseFrames at hf
  rcases List.mem_append.mp hf with hf | hf
  · have hf := (List.mem_filter.mp hf).1
    unfold State.saveDue at hf
    cases ha : s.actorId? <;> simp only [ha, Option.elim] at hf
    · cases hf
    · split at hf
      · cases List.mem_singleton.mp hf; exact .inr ⟨_, _, _, rfl, rfl, rfl⟩
      · cases hf
  · rcases List.mem_append.mp hf with hf | hf
    · unfold State.rechargeDue at hf
      cases ha : s.actorId? <;> simp only [ha, Option.elim] at hf
      · cases hf
      · obtain ⟨m, _, hm⟩ := List.mem_filterMap.mp hf
        split at hm <;> cases hm
        exact .inr ⟨_, _, _, rfl, rfl, rfl⟩
    · split at hf
      · exact .inl hf
      · cases hf

theorem phaseFrames_ok {rs : RuleSet} (hrs : ∀ r ∈ rs.reactions, r.WF)
    {s : State} (hwf : s.WF) : ∀ f ∈ phaseFrames rs s, f.OK rs s.roster.length := by
  intro f hf
  rcases mem_phaseFrames hf with hf | ⟨a, op, _, ha, rfl, hop⟩
  · exact turnFrames_ok hrs hwf _ _ f hf
  · obtain ⟨_, _, ha', hc⟩ := hwf.actor
    cases ha.symm.trans ha'
    have hlt := (List.getElem?_eq_some_iff.mp hc).1
    exact ⟨hlt, hlt, by cases op <;> simp_all [Op.diceWF, Op.due]⟩

theorem phaseFrames_steady {rs : RuleSet} (hrs : rs.WF) (s : State) :
    ∀ f ∈ phaseFrames rs s, f.Steady := by
  intro f hf
  rcases mem_phaseFrames hf with hf | ⟨a, op, _, _, rfl, hop⟩
  · exact turnStarts_steady hrs s _ f hf
  · cases op <;> simp_all [Frame.Steady, Op.steady, Op.due]

theorem phaseFrames_arrivals {rs : RuleSet} (hrs : rs.WF) (s : State) :
    stackArrivals (phaseFrames rs s) = 0 := by
  apply stackArrivals_zero
  intro f hf
  rcases mem_phaseFrames hf with hf | ⟨_, op, _, _, rfl, hop⟩
  · unfold turnFrames at hf
    cases ha : s.actorId? <;> simp only [ha, Option.elim] at hf
    · cases hf
    · exact spawn_arrives hrs.2.1 hf
  · cases op <;> simp_all [Frame.arrivals, arrivals, Op.arrivals, Op.due]

theorem enter_unwinds {rs : RuleSet} (hrs : rs.WF) (s : State)
    (hwf : (begin s).WF) :
    Unwinds rs ((begin s).room rs) (begin s) (phaseFrames rs (begin s)) (enter rs s) :=
  unwind_spec hrs _ _ _ (phaseFrames_ok hrs.2.1 hwf) (by
    rw [phaseFrames_arrivals hrs, Nat.add_zero]
    exact Nat.le_add_right _ _)

theorem enter_same {rs : RuleSet} (hrs : rs.WF) (s : State) :
    (begin s).SameBody (enter rs s) :=
  unwind_same _ (phaseFrames_steady hrs _) _

theorem endEffects_spec {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF) :
    let e := endEffects rs s
    s.Shifts e ∧ e.winner = s.winner ∧ e.ending = true ∧
      (∀ f ∈ e.stack, f.OK rs e.roster.length) ∧
      (∀ f fs, e.stack = f :: fs → (f.need rs e).isSome = true) ∧ e.room rs ≤ s.room rs := by
  let p := endTurn rs s s.heard
  have hp : s.Shifts p := (State.Shifts.refl s).control _ _ true
  have hf : ∀ f ∈ p.stack, f.OK rs p.roster.length := fun f hf =>
    (List.mem_append.mp hf).elim (turnFrames_ok hrs.2.1 hwf _ _ f) (windows_ok f)
  have hu := unwind_spec hrs (p.room rs) p.stack p hf (Nat.le_refl _)
  refine ⟨hp.trans hu.shifts, hu.winner, hu.ending, hu.frames, hu.hole, ?_⟩
  have hroom : p.room rs = s.seats rs := by
    simp only [State.room, p, endTurn, stackArrivals_append,
      turnFrames_arrivals hrs.2.1 s .turnEnds s.heard, windows_arrivals, Nat.add_zero]
    rfl
  have hb : p.seats rs + stackArrivals p.stack ≤ s.room rs := by
    change p.room rs ≤ s.room rs
    rw [hroom]
    exact Nat.le_add_right _ _
  exact Nat.le_trans hu.room hb

end StablePublic

namespace StablePublic

structure Phase (s t : State) : Prop where
  order : t.order = s.order
  length : t.roster.length = s.roster.length
  wf : s.WF → t.WF
  teams : ∀ x, s.teamAlive x = true → t.teamAlive x = true
  creature : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧ c.Fades d

namespace Phase

protected theorem refl (s : State) : Phase s s :=
  ⟨rfl, rfl, id, fun _ h => h, fun h => ⟨_, h, (Creature.SameBody.refl _).fades⟩⟩

theorem trans {s t u : State} (h : Phase s t) (k : Phase t u) : Phase s u where
  order := k.order.trans h.order
  length := k.length.trans h.length
  wf hs := k.wf (h.wf hs)
  teams x hx := k.teams x (h.teams x hx)
  creature hc := by
    obtain ⟨d, hd, hcd⟩ := h.creature hc
    obtain ⟨e, he, hde⟩ := k.creature hd
    exact ⟨e, he, hcd.trans hde⟩

theorem ofSameBody {s t : State} (h : s.SameBody t) : Phase s t where
  order := h.order
  length := h.length
  wf := h.wf
  teams x hx := (h.teamAlive x).symm ▸ hx
  creature hc := by
    obtain ⟨d, hd, hcd⟩ := h.creature hc
    exact ⟨d, hd, hcd.fades⟩

theorem ofShifts {s t : State} (h : s.Shifts t) (ho : t.order = s.order)
    (hl : t.roster.length = s.roster.length) : Phase s t :=
  ⟨ho, hl, h.wf, h.teams, h.creature⟩

theorem undecided {s t : State} (h : Phase s t) (ho : s.outcome? = none) : t.outcome? = none :=
  let ⟨hp, hf⟩ := State.outcome?_eq_none.mp ho
  State.outcome?_eq_none.mpr ⟨h.teams _ hp, h.teams _ hf⟩

theorem down {s t : State} (h : Phase s t) (p : Nat) (hd : s.aliveAt p = false) :
    t.aliveAt p = false := by
  rw [← Bool.not_eq_true] at hd ⊢
  intro hup
  obtain ⟨a, d, ha, hc, hl⟩ := State.aliveAt_iff.mp hup
  obtain ⟨c, hsc, hcd⟩ := State.creature_back h.length h.creature hc
  exact hcd.down (fun hlc => hd (State.aliveAt_iff.mpr ⟨a, c, h.order ▸ ha, hsc, hlc⟩)) hl

end Phase

theorem select_phase (s : State) {p : Nat} (hp : p < s.order.length) : Phase s (select s p) where
  order := rfl
  length := rfl
  wf hs := select_wf hs hp
  teams _ h := h
  creature hc := ⟨_, hc, (Creature.SameBody.refl _).fades⟩

theorem enter_phase {rs : RuleSet} (hrs : rs.WF) (s : State) : Phase s (enter rs s) :=
  .ofSameBody ((begin_same s).trans (enter_same hrs s))

theorem endEffects_phase {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF) :
    Phase s (endEffects rs s) :=
  .ofShifts (endEffects_spec hrs hwf).1 (endEffects_order_length hrs s).1
    (endEffects_order_length hrs s).2

theorem endBoundary_phase (s : State) : Phase s (endBoundary s) := .ofSameBody (endBoundary_same s)

theorem terminal_phase (s : State) (w : Team) : Phase s (terminal s w) :=
  .ofSameBody ((State.SameBody.refl s).control [] (some w))

theorem visit_phase {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    {p : Nat} (hp : p < s.order.length) :
    match visit rs s p with
    | .quiet t | .stopped _ t => Phase s t := by
  cases ho : s.outcome? with
  | some w => simpa only [visit, ho] using terminal_phase s w
  | none =>
    simp only [visit, ho, hp, ↓reduceIte]
    have hb := select_phase s hp
    by_cases hd : (select s p).lifeOf ((select s p).actorId?.getD 0) = .dead
    · simp only [hd, ↓reduceIte]
      exact hb.trans ((Phase.ofSameBody (begin_same _)).trans (endBoundary_phase _))
    · simp only [hd, ↓reduceIte]
      have hm := hb.trans (enter_phase hrs _)
      simp only [hm.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, hm.undecided ho]
      by_cases hs : (enter rs (select s p)).stack = []
      · simp only [hs, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
        by_cases hl : (enter rs (select s p)).aliveAt (enter rs (select s p)).turn = true
        · simp only [hl, ↓reduceIte]; exact hm
        · simp only [hl]
          have he := hm.trans (endEffects_phase hrs (hm.wf hwf))
          simp only [he.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, he.undecided ho]
          by_cases hes : (endEffects rs (enter rs (select s p))).stack = []
          · simp only [hes, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
            exact he.trans (endBoundary_phase _)
          · have hh : ((endEffects rs (enter rs (select s p))).stack != []) = true := by simp [hes]
            simp only [hh, ↓reduceIte]; exact he
      · have hh : ((enter rs (select s p)).stack != []) = true := by simp [hs]
        simp only [hh, ↓reduceIte]; exact hm

theorem scan_phase {rs : RuleSet} (hrs : rs.WF) (ps : List Nat) {s : State} (hwf : s.WF)
    (hp : ∀ p ∈ ps, p < s.order.length) : Phase s (scan rs ps s).state := by
  induction ps generalizing s with
  | nil =>
    cases ho : s.outcome? with
    | none => simpa only [scan, ho] using Phase.refl s
    | some w => simpa only [scan, ho] using terminal_phase s w
  | cons p ps ih =>
    have hv := visit_phase hrs hwf (hp p (by simp))
    cases he : visit rs s p with
    | stopped why t => simpa only [scan, he] using hv
    | quiet t =>
      simp only [he] at hv
      have ht := ih (hv.wf hwf) (fun q hq => by rw [hv.order]; exact hp q (by simp [hq]))
      simpa only [scan, he] using hv.trans ht

theorem advance_phase {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF) :
    Phase s (advance rs s).state := by
  unfold advance
  split
  · have he := endBoundary_phase s
    exact he.trans (scan_phase hrs _ (he.wf hwf) (fun p hp => by
      rw [he.order]; exact (itinerary_complete s p).mp hp))
  · exact .refl s

end StablePublic

theorem settle_frame {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length) :
    s.order.Sublist (settle rs s).order ∧ s.roster.length ≤ (settle rs s).roster.length ∧
      (∀ {j c}, s.creature? j = some c → ∃ d, (settle rs s).creature? j = some d ∧ c.Fades d) := by
  cases ho : s.outcome? with
  | some w =>
    simp only [settle, ho]
    exact ⟨.refl _, Nat.le_refl _, fun hc => ⟨_, hc, (Creature.SameBody.refl _).fades⟩⟩
  | none =>
    simp only [settle, ho]
    have hu := unwindTurn_spec hrs hwf hf
    split
    · have hp := StablePublic.advance_phase hrs (hu.1.wf hwf)
      refine ⟨hp.order ▸ hu.1.order, hp.length ▸ hu.1.length, ?_⟩
      intro j c hc
      obtain ⟨d, hd, hcd⟩ := hu.1.creature hc
      obtain ⟨e, he, hde⟩ := hp.creature hd
      exact ⟨e, he, hcd.trans hde⟩
    · exact ⟨hu.1.order, hu.1.length, hu.1.creature⟩


namespace StablePublic

theorem begin_room (rs : RuleSet) (s : State) : (begin s).room rs = s.room rs := by
  unfold State.room
  rw [begin_seats]
  rfl

theorem endBoundary_room (rs : RuleSet) (s : State) : (endBoundary s).room rs = s.room rs := by
  unfold State.room
  rw [endBoundary_seats]
  rfl

theorem terminal_room (rs : RuleSet) (s : State) (w : Team) : (terminal s w).room rs ≤ s.room rs := by
  exact Nat.le_add_right _ _

theorem enter_room {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF) :
    (enter rs s).room rs ≤ s.seats rs := by
  have hu := enter_unwinds hrs s ((begin_same s).wf hwf)
  simpa only [phaseFrames_arrivals hrs, Nat.add_zero, begin_seats] using hu.room

theorem visit_room {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    {p : Nat} (hp : p < s.order.length) :
    match visit rs s p with
    | .quiet t | .stopped _ t => t.room rs ≤ s.room rs := by
  cases ho : s.outcome? with
  | some w => simpa only [visit, ho] using terminal_room rs s w
  | none =>
    simp only [visit, ho, hp, ↓reduceIte]
    have hb := select_phase s hp
    by_cases hd : (select s p).lifeOf ((select s p).actorId?.getD 0) = .dead
    · simp only [hd, ↓reduceIte]
      rw [endBoundary_room, begin_room]
      exact Nat.le_refl _
    · simp only [hd, ↓reduceIte]
      have hm := hb.trans (enter_phase hrs _)
      have hmroom : (enter rs (select s p)).room rs ≤ s.room rs :=
        Nat.le_trans (enter_room hrs (hb.wf hwf)) (Nat.le_add_right _ _)
      simp only [hm.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, hm.undecided ho]
      by_cases hs : (enter rs (select s p)).stack = []
      · simp only [hs, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
        by_cases hl : (enter rs (select s p)).aliveAt (enter rs (select s p)).turn = true
        · simp only [hl, ↓reduceIte]; exact hmroom
        · simp only [hl]
          have he := hm.trans (endEffects_phase hrs (hm.wf hwf))
          have heroom := Nat.le_trans (endEffects_spec hrs (hm.wf hwf)).2.2.2.2.2 hmroom
          simp only [he.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, he.undecided ho]
          by_cases hes : (endEffects rs (enter rs (select s p))).stack = []
          · simp only [hes, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
            rw [endBoundary_room]; exact heroom
          · have hh : ((endEffects rs (enter rs (select s p))).stack != []) = true := by simp [hes]
            simp only [hh, ↓reduceIte]; exact heroom
      · have hh : ((enter rs (select s p)).stack != []) = true := by simp [hs]
        simp only [hh, ↓reduceIte]; exact hmroom

theorem scan_room {rs : RuleSet} (hrs : rs.WF) (ps : List Nat) {s : State} (hwf : s.WF)
    (hp : ∀ p ∈ ps, p < s.order.length) : (scan rs ps s).state.room rs ≤ s.room rs := by
  induction ps generalizing s with
  | nil =>
    cases ho : s.outcome? with
    | none => simp only [scan, ho]; exact Nat.le_refl _
    | some w => simpa only [scan, ho] using terminal_room rs s w
  | cons p ps ih =>
    have hv := visit_phase hrs hwf (hp p (by simp))
    have hr := visit_room hrs hwf (hp p (by simp))
    cases he : visit rs s p with
    | stopped why t => simpa only [scan, he] using hr
    | quiet t =>
      simp only [he] at hv hr
      have ht := ih (hv.wf hwf) (fun q hq => by rw [hv.order]; exact hp q (by simp [hq]))
      simpa only [scan, he] using Nat.le_trans ht hr

theorem advance_room {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF) :
    (advance rs s).state.room rs ≤ s.room rs := by
  unfold advance
  split
  · have he := endBoundary_phase s
    have h := scan_room hrs _ (he.wf hwf) (fun p hp => by
      rw [he.order]; exact (itinerary_complete s p).mp hp)
    rwa [endBoundary_room] at h
  · exact Nat.le_refl _

end StablePublic

theorem settle_room {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length) : (settle rs s).room rs ≤ s.room rs := by
  cases ho : s.outcome? with
  | some w => simpa only [settle, ho, StablePublic.terminal] using StablePublic.terminal_room rs s w
  | none =>
    simp only [settle, ho]
    have hu := unwindTurn_spec hrs hwf hf
    split
    · exact Nat.le_trans (StablePublic.advance_room hrs (hu.1.wf hwf)) hu.2.2.2.1.2
    · exact hu.2.2.2.1.2

namespace StablePublic

theorem atHole_of_nonempty {rs : RuleSet} {s : State} (hs : s.stack ≠ [])
    (hh : ∀ f fs, s.stack = f :: fs → (f.need rs s).isSome = true) : s.AtHole rs := by
  cases he : s.stack with
  | nil => exact (hs he).elim
  | cons f fs => simpa only [State.AtHole, he] using hh f fs he

theorem visit_frontier {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) (hstack : s.stack = []) {p : Nat} (hp : p < s.order.length) :
    match visit rs s p with
    | .quiet t => t.stack = [] ∧ t.aliveAt t.turn = false ∧ t.turn = p ∧ t.winner = s.winner
    | .stopped _ t => (∀ f ∈ t.stack, f.OK rs t.roster.length) ∧ t.AtHole rs ∧ t.winner = s.winner := by
  simp only [visit, ho, hp, ↓reduceIte]
  have hb := select_phase s hp
  by_cases hd : (select s p).lifeOf ((select s p).actorId?.getD 0) = .dead
  · simp only [hd, ↓reduceIte]
    have hh := (begin_same (select s p)).trans (endBoundary_same _)
    have hdead : (select s p).aliveAt (select s p).turn = false := by
      obtain ⟨a, c, ha, hc⟩ := (hb.wf hwf).actor
      have hl : c.life = .dead := by simpa only [ha, Option.getD_some, State.lifeOf, hc, Option.map_some] using hd
      change ((select s p).actorId?.bind (select s p).creature?).any (·.life == .alive) = false
      simp only [ha, Option.bind_some, hc, Option.any_some, hl]
      rfl
    refine ⟨hstack, ?_, rfl, rfl⟩
    rw [hh.turn, hh.aliveAt]
    exact hdead
  · simp only [hd, ↓reduceIte]
    have hm := hb.trans (enter_phase hrs _)
    have hu := enter_unwinds hrs (select s p) ((begin_same _).wf (hb.wf hwf))
    have heq := (begin_same (select s p)).trans (enter_same hrs _)
    have hw : (enter rs (select s p)).winner = s.winner := hu.winner
    have hen : (enter rs (select s p)).ending = false := hu.ending
    simp only [hm.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, hm.undecided ho]
    by_cases hs : (enter rs (select s p)).stack = []
    · simp only [hs, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
      by_cases hl : (enter rs (select s p)).aliveAt (enter rs (select s p)).turn = true
      · simp only [hl, ↓reduceIte]
        exact ⟨hu.frames, by simpa only [State.AtHole, hs] using And.intro hen hl, hw⟩
      · simp only [hl]
        have he := hm.trans (endEffects_phase hrs (hm.wf hwf))
        have hv := endEffects_spec hrs (hm.wf hwf)
        have hedown : (endEffects rs (enter rs (select s p))).aliveAt
            (endEffects rs (enter rs (select s p))).turn = false :=
          hv.1.actor_down (hm.wf hwf) (Bool.eq_false_iff.mpr hl)
        simp only [he.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, he.undecided ho]
        by_cases hes : (endEffects rs (enter rs (select s p))).stack = []
        · simp only [hes, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
          have hsame := endBoundary_same (endEffects rs (enter rs (select s p)))
          refine ⟨hes, ?_, ?_, hv.2.1.trans hw⟩
          · rw [hsame.turn, hsame.aliveAt]; exact hedown
          · exact hsame.turn.trans (hv.1.turn.trans heq.turn)
        · have hh : ((endEffects rs (enter rs (select s p))).stack != []) = true := by simp [hes]
          simp only [hh, ↓reduceIte]
          exact ⟨hv.2.2.2.1, atHole_of_nonempty hes hv.2.2.2.2.1, hv.2.1.trans hw⟩
    · have hh : ((enter rs (select s p)).stack != []) = true := by simp [hs]
      simp only [hh, ↓reduceIte]
      exact ⟨hu.frames, atHole_of_nonempty hs hu.hole, hw⟩

end StablePublic

namespace StablePublic

theorem exists_aliveAt {s : State} (hwf : s.WF) (ho : s.outcome? = none) :
    ∃ p, p < s.order.length ∧ s.aliveAt p = true := by
  obtain ⟨id, c, hc, _, hl⟩ := State.teamAlive_iff.mp (State.outcome?_eq_none.mp ho).1
  have hlt : id < s.roster.length := (List.getElem?_eq_some_iff.mp hc).1
  obtain ⟨p, hp⟩ := List.mem_iff_getElem?.mp (hwf.mem_order.mpr hlt)
  exact ⟨p, (List.getElem?_eq_some_iff.mp hp).1, State.aliveAt_iff.mpr ⟨id, c, hp, hc, hl⟩⟩

theorem scan_frontier {rs : RuleSet} (hrs : rs.WF) (ps : List Nat) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) (hs : s.stack = [])
    (hp : ∀ p ∈ ps, p < s.order.length)
    (hc : ∀ p, p < s.order.length → p ∈ ps ∨ s.aliveAt p = false) :
    let t := (scan rs ps s).state
    (∀ f ∈ t.stack, f.OK rs t.roster.length) ∧ t.AtHole rs ∧ t.winner = s.winner := by
  induction ps generalizing s with
  | nil =>
    obtain ⟨p, hlt, hl⟩ := exists_aliveAt hwf ho
    rcases hc p hlt with hm | hd
    · cases hm
    · rw [hd] at hl; contradiction
  | cons p ps ih =>
    have hv := visit_phase hrs hwf (hp p (by simp))
    have hf := visit_frontier hrs hwf ho hs (hp p (by simp))
    cases he : visit rs s p with
    | stopped why t => simpa only [scan, he] using hf
    | quiet t =>
      simp only [he] at hv hf
      have hnext : ∀ q, q < t.order.length → q ∈ ps ∨ t.aliveAt q = false := by
        intro q hq
        rw [hv.order] at hq
        rcases hc q hq with hm | hd
        · rcases List.mem_cons.mp hm with rfl | hmem
          · exact .inr (hf.2.2.1 ▸ hf.2.1)
          · exact .inl hmem
        · exact .inr (hv.down q hd)
      have hi := ih (hv.wf hwf) (hv.undecided ho) hf.1
        (fun q hq => by rw [hv.order]; exact hp q (by simp [hq])) hnext
      simpa only [scan, he] using And.intro hi.1 (And.intro hi.2.1 (hi.2.2.trans hf.2.2.2))

theorem advance_frontier {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) (hs : s.stack = []) (he : s.ending = true) (hw : s.winner = none) :
    let t := (advance rs s).state
    (∀ f ∈ t.stack, f.OK rs t.roster.length) ∧ t.AtHole rs ∧ t.winner = s.winner := by
  simp only [advance, hs, he, hw, and_self, ↓reduceIte]
  have hb := endBoundary_phase s
  have hi := scan_frontier hrs (itinerary s) (hb.wf hwf) (hb.undecided ho) hs
    (fun p hp => by rw [hb.order]; exact (itinerary_complete s p).mp hp)
    (fun p hp => .inl ((itinerary_complete s p).mpr (hb.order ▸ hp)))
  exact ⟨hi.1, hi.2.1, hi.2.2.trans hw⟩

end StablePublic

theorem unwindTurn_ending_of_down {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length)
    (hs : (unwindTurn rs s).stack = [])
    (hd : (unwindTurn rs s).aliveAt (unwindTurn rs s).turn = false) :
    (unwindTurn rs s).ending = true := by
  have hu := unwind_spec hrs (s.room rs) s.stack s hf (Nat.le_refl _)
  unfold unwindTurn
  dsimp only
  split
  · exact (StablePublic.endEffects_spec hrs (hu.shifts.wf hwf)).2.2.1
  · rename_i hn
    have hm : unwindTurn rs s = unwind rs s.stack s := by simp only [unwindTurn, hn, ↓reduceIte]
    rw [hm] at hs hd
    by_cases he : (unwind rs s.stack s).ending = true
    · exact he
    · exact (hn ⟨hs, Bool.eq_false_iff.mpr he, hd⟩).elim

namespace StablePublic

theorem visit_clock {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) {p : Nat} (hp : p < s.order.length) :
    match visit rs s p with
    | .quiet t | .stopped _ t => s.round < t.round ∨ (s.round = t.round ∧ s.turn < t.turn) := by
  simp only [visit, ho, hp, ↓reduceIte]
  have hc := select_later s p
  have hb := select_phase s hp
  by_cases hd : (select s p).lifeOf ((select s p).actorId?.getD 0) = .dead
  · simp only [hd, ↓reduceIte]
    have heq := (begin_same (select s p)).trans (endBoundary_same _)
    simpa only [heq.round, heq.turn] using hc
  · simp only [hd, ↓reduceIte]
    have hm := hb.trans (enter_phase hrs _)
    have heq := (begin_same (select s p)).trans (enter_same hrs _)
    have hmc : s.round < (enter rs (select s p)).round ∨
        (s.round = (enter rs (select s p)).round ∧ s.turn < (enter rs (select s p)).turn) := by
      simpa only [heq.round, heq.turn] using hc
    simp only [hm.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, hm.undecided ho]
    by_cases hs : (enter rs (select s p)).stack = []
    · simp only [hs, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
      by_cases hl : (enter rs (select s p)).aliveAt (enter rs (select s p)).turn = true
      · simp only [hl, ↓reduceIte]; exact hmc
      · simp only [hl]
        have he := hm.trans (endEffects_phase hrs (hm.wf hwf))
        have hv := (endEffects_spec hrs (hm.wf hwf)).1
        have hec : s.round < (endEffects rs (enter rs (select s p))).round ∨
            (s.round = (endEffects rs (enter rs (select s p))).round ∧
              s.turn < (endEffects rs (enter rs (select s p))).turn) := by
          simpa only [hv.round, hv.turn] using hmc
        simp only [he.order, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte, he.undecided ho]
        by_cases hes : (endEffects rs (enter rs (select s p))).stack = []
        · simp only [hes, bne_self_eq_false, Bool.false_eq_true, ↓reduceIte]
          have hsame := endBoundary_same (endEffects rs (enter rs (select s p)))
          simpa only [hsame.round, hsame.turn] using hec
        · have hh : ((endEffects rs (enter rs (select s p))).stack != []) = true := by simp [hes]
          simp only [hh, ↓reduceIte]; exact hec
    · have hh : ((enter rs (select s p)).stack != []) = true := by simp [hs]
      simp only [hh, ↓reduceIte]; exact hmc

theorem scan_clock {rs : RuleSet} (hrs : rs.WF) (ps : List Nat) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) (hp : ∀ p ∈ ps, p < s.order.length) :
    let t := (scan rs ps s).state
    s.round ≤ t.round ∧ (s.round = t.round → s.turn ≤ t.turn) := by
  induction ps generalizing s with
  | nil => simp only [scan, ho]; exact ⟨Nat.le_refl _, fun _ => Nat.le_refl _⟩
  | cons p ps ih =>
    have hv := visit_phase hrs hwf (hp p (by simp))
    have hc := visit_clock hrs hwf ho (hp p (by simp))
    cases he : visit rs s p with
    | stopped why t => simp only [he] at hc; simpa only [scan, he] using (show s.round ≤ t.round ∧
        (s.round = t.round → s.turn ≤ t.turn) from by omega)
    | quiet t =>
      simp only [he] at hv hc
      have hi := ih (hv.wf hwf) (hv.undecided ho)
        (fun q hq => by rw [hv.order]; exact hp q (by simp [hq]))
      simp only [scan, he]
      dsimp only at hi ⊢
      omega

theorem scan_clock_strict {rs : RuleSet} (hrs : rs.WF) (ps : List Nat) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) (hp : ∀ p ∈ ps, p < s.order.length) (hn : ps ≠ []) :
    let t := (scan rs ps s).state
    s.round < t.round ∨ (s.round = t.round ∧ s.turn < t.turn) := by
  cases ps with
  | nil => exact (hn rfl).elim
  | cons p ps =>
    have hv := visit_phase hrs hwf (hp p (by simp))
    have hc := visit_clock hrs hwf ho (hp p (by simp))
    cases he : visit rs s p with
    | stopped why t => simpa only [scan, he] using hc
    | quiet t =>
      simp only [he] at hv hc
      have hi := scan_clock hrs ps (hv.wf hwf) (hv.undecided ho)
        (fun q hq => by rw [hv.order]; exact hp q (by simp [hq]))
      simp only [scan, he]
      dsimp only at hi ⊢
      omega

theorem advance_clock {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (ho : s.outcome? = none) (hs : s.stack = []) (he : s.ending = true) (hw : s.winner = none) :
    let t := (advance rs s).state
    s.round < t.round ∨ (s.round = t.round ∧ s.turn < t.turn) := by
  simp only [advance, hs, he, hw, and_self, ↓reduceIte]
  have hb := endBoundary_phase s
  have hi := scan_clock_strict hrs (itinerary s) (hb.wf hwf) (hb.undecided ho)
    (fun p hp => by rw [hb.order]; exact (itinerary_complete s p).mp hp) (itinerary_ne_nil hwf)
  exact hi

end StablePublic

theorem settle_cases {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hw : s.winner = none) (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length) :
    (∃ w, s.outcome? = some w ∧ settle rs s = { s with stack := [], winner := some w }) ∨
    ∃ m : State, s.outcome? = none ∧ s.Shifts m ∧
      (m.winner = s.winner ∧ (m.ending = true → s.ending = true ∨ m.aliveAt m.turn = false)) ∧
      (∀ f ∈ m.stack, f.OK rs m.roster.length) ∧ (m.fuel rs ≤ s.fuel rs ∧ m.room rs ≤ s.room rs) ∧
      (settle rs s = m ∨
        (m.stack = [] ∧ m.ending = true ∧ StablePublic.Phase m (settle rs s) ∧
          (m.round < (settle rs s).round ∨
            (m.round = (settle rs s).round ∧ m.turn < (settle rs s).turn)))) := by
  cases ho : s.outcome? with
  | some w => exact .inl ⟨w, rfl, by simp only [settle, ho]⟩
  | none =>
    have hu := unwindTurn_spec hrs hwf hf
    let m := unwindTurn rs s
    refine .inr ⟨m, rfl, hu.1, hu.2.1, hu.2.2.1, hu.2.2.2.1, ?_⟩
    by_cases hg : m.stack = [] ∧ (m.ending = true ∨ m.aliveAt m.turn = false)
    · have he : m.ending = true := hg.2.elim id
        (fun hd => unwindTurn_ending_of_down hrs hwf hf hg.1 hd)
      have hmw : m.winner = none := hu.2.1.1.trans hw
      have heq : settle rs s = (StablePublic.advance rs m).state := by
        simp only [settle, ho]
        change (if m.stack = [] ∧ (m.ending = true ∨ m.aliveAt m.turn = false) then
          (StablePublic.advance rs m).state else m) = _
        simp [hg]
      refine .inr ⟨hg.1, he, ?_, ?_⟩
      · rw [heq]; exact StablePublic.advance_phase hrs (hu.1.wf hwf)
      · rw [heq]
        exact StablePublic.advance_clock hrs (hu.1.wf hwf) (hu.1.undecided ho) hg.1 he hmw
    · exact .inl (by
        simp only [settle, ho]
        change (if m.stack = [] ∧ (m.ending = true ∨ m.aliveAt m.turn = false) then
          (StablePublic.advance rs m).state else m) = _
        simp [hg])

theorem settle_of_unwind_hole {rs : RuleSet} {s : State} (ho : s.outcome? = none)
    (hh : (unwindTurn rs s).AtHole rs) : settle rs s = unwindTurn rs s := by
  simp only [settle, ho]
  have hn : ¬ ((unwindTurn rs s).stack = [] ∧
      ((unwindTurn rs s).ending = true ∨
        (unwindTurn rs s).aliveAt (unwindTurn rs s).turn = false)) := by
    rintro ⟨hs, he | hd⟩
    · have h := hh
      simp only [State.AtHole, hs] at h
      rw [he] at h
      cases h.1
    · have h := hh
      simp only [State.AtHole, hs] at h
      rw [hd] at h
      cases h.2
  simp only [hn, ↓reduceIte]

theorem settle_single_spec {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length) (ho : s.outcome? = none)
    (hh : (unwindTurn rs s).AtHole rs) :
    s.Shifts (settle rs s) ∧ (settle rs s).fuel rs ≤ s.fuel rs ∧
      (settle rs s).room rs ≤ s.room rs ∧ (settle rs s).AtHole rs := by
  rw [settle_of_unwind_hole ho hh]
  have hu := unwindTurn_spec hrs hwf hf
  exact ⟨hu.1, hu.2.2.2.1.1, hu.2.2.2.1.2, hh⟩

theorem settle_ready {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hw : s.winner = none) (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length)
    (h : ∃ t, s.teamAlive t = true) : (settle rs s).Ready rs := by
  cases ho : s.outcome? with
  | some w =>
    simp only [settle, ho]
    exact .finished rfl rfl
      { roster_wf := hwf.roster_wf, order_perm := hwf.order_perm, turn_lt := hwf.turn_lt,
        roster_ne := hwf.roster_ne } (State.won_of_outcome? ho h)
  | none =>
    simp only [settle, ho]
    have hu := unwindTurn_spec hrs hwf hf
    let m := unwindTurn rs s
    have hmwf : m.WF := hu.1.wf hwf
    have hmo : m.outcome? = none := hu.1.undecided ho
    have hmw : m.winner = none := hu.2.1.1.trans hw
    split
    · rename_i hgo
      have he : m.ending = true := hgo.2.elim id
        (fun hd => unwindTurn_ending_of_down hrs hwf hf hgo.1 hd)
      have hp := StablePublic.advance_phase hrs hmwf
      have ht := StablePublic.advance_frontier hrs hmwf hmo hgo.1 he hmw
      exact .pending ⟨hp.wf hmwf, hp.undecided hmo, ht.1⟩ (ht.2.2.trans hmw) ht.2.1
    · rename_i hn
      have hh : m.AtHole rs := by
        by_cases hs : m.stack = []
        · have he : m.ending = false := by
            apply Bool.eq_false_iff.mpr
            intro he
            exact hn ⟨hs, .inl he⟩
          have hl : m.aliveAt m.turn = true := by
            by_cases hl : m.aliveAt m.turn = true
            · exact hl
            · exact (hn ⟨hs, .inr (Bool.eq_false_iff.mpr hl)⟩).elim
          simpa only [State.AtHole, hs] using And.intro he hl
        · exact StablePublic.atHole_of_nonempty hs hu.2.2.2.2
      exact .pending ⟨hmwf, hmo, hu.2.2.1⟩ hmw hh

/-! ## The accepted inputs

Eight cases for any rule set. A new rule adds none. -/

/-- A rejection-free look at `step`. -/
inductive Accepts (rs : RuleSet) (s : State) : Input → State → Prop
  | endTurn {fs} (hole : s.stack = []) : Accepts rs s (.command (.endTurn fs)) (settle rs (endTurn rs s fs))
  | use {a actor id targets chosen spec ts fs} (hole : s.stack = []) (ha : s.actorId? = some a)
      (hc : s.creature? a = some actor) (hspec : rs.action? id = some spec)
      (meets : spec.requires.all (s.meets a actor) = true) (pays : actor.lacks (spec.price fs) = none)
      (aim : spec.targeting.resolve a targets = .ok chosen)
      (ok : s.badTarget spec.targeting fs ts = none) (suits : ts.all (s.suits a spec fs) = true)
      (valid : ts = s.aimed a spec fs chosen) (few : spec.allows actor fs chosen = true) :
      Accepts rs s (.command (.use id targets fs)) (settle rs (launch rs s a spec ts fs))
  | react {r spec ctx rest fs} (hole : s.stack = .offer r spec ctx :: rest)
      (he : eligible rs s ctx r spec = true) (wields : s.wields ctx r spec fs = true)
      (selected : (s.responseSelection ctx r spec).all (·.accepts fs) = true) :
      Accepts rs s (.react spec.id fs)
        (settle rs { s.updateCreature r (Creature.pay spec.price) with
          stack := response s ctx r spec fs :: alterRoll ctx spec.alters rest })
  | decline {r spec ctx rest} (hole : s.stack = .offer r spec ctx :: rest)
      (he : eligible rs s ctx r spec = true) (free : spec.compulsory = false) :
      Accepts rs s .decline (settle rs { s with stack := rest })
  /-- A creature that is asked for a legendary action takes one. -/
  | legend {r actor id targets chosen spec ts fs rest} (hole : s.stack = .window r :: rest)
      (may : s.mayLegend rs r = true) (hc : s.creature? r = some actor) (hspec : rs.action? id = some spec)
      (leg : spec.legendary = true)
      (meets : spec.requires.all (s.meets r actor) = true) (pays : actor.lacks (spec.price fs) = none)
      (aim : spec.targeting.resolve r targets = .ok chosen)
      (ok : s.badTarget spec.targeting fs ts = none) (suits : ts.all (s.suits r spec fs) = true)
      (valid : ts = s.aimed r spec fs chosen) (few : spec.allows actor fs chosen = true) :
      Accepts rs s (.legend id targets fs) (settle rs { launch rs s r spec ts fs with
        stack := (launch rs s r spec ts fs).stack ++ rest })
  | pass {r rest} (hole : s.stack = .window r :: rest) (may : s.mayLegend rs r = true) :
      Accepts rs s .decline (settle rs { s with stack := rest })
  | roll {ctx i todo rest n input} (hole : s.stack = .proc ctx (i :: todo) :: rest)
      (hn : need rs s ctx i = some n) (ok : n.reject input = none) :
      Accepts rs s input (settle rs (answer rs s (.proc ctx (i :: todo)) rest input))
  | volley {a ps ts fs body rest c k} (hole : s.stack = .volley a ps ts fs body :: rest)
      (hc : s.creature? a = some c) (ok : DiceTotals (ps.map (·.dice.group c 1)) k) :
      Accepts rs s (.dice k) (settle rs { s with
        stack := (ts.map fun t => .proc
          { source := a, target := t, pool := amounts c (rs.modDamage { source := a, target := a, facts := fs } c ps) ps k, facts := fs } body) ++ rest })

theorem step_ok_iff {rs : RuleSet} {s : State} {i : Input} {s' : State} (hw : s.winner = none) :
    step rs s i = .ok s' ↔ Accepts rs s i s' := by
  constructor
  · intro h
    unfold step useAction at h
    simp only [hw, Option.isSome_none, Bool.false_eq_true, ite_false] at h
    split at h
    · split at h
      · cases h; exact .endTurn ‹_›
      · split at h
        · cases h
        · split at h
          · cases h
          · split at h
            · cases h
            · split at h
              · cases h
              · rename_i hm
                split at h
                · cases h
                · cases h
                · split at h
                  · cases h
                  · split at h
                    · rename_i hall; cases h
                      exact .use ‹_› ‹_› ‹_› ‹_› ((Bool.not_eq_false _).mp hm) ‹_› ‹_› ‹_› hall.1 rfl hall.2
                    · cases h
      · cases h
    · rename_i f rest hstack
      split at h
      · cases h
      · rename_i n hn
        split at h
        · -- A legendary action.
          rename_i r id targets fs
          have may : s.mayLegend rs r = true := by
            simp only [Frame.need] at hn; split at hn
            · assumption
            · cases hn
          unfold useLegendary at h
          split at h
          · cases h
          · cases h
          · rename_i c spec hc hspec
            split at h
            · cases h
            · rename_i hleg
              split at h
              · cases h
              · rename_i hm
                split at h
                · cases h
                · cases h
                · split at h
                  · cases h
                  · split at h
                    · rename_i hall; cases h
                      exact .legend hstack may hc hspec ((Bool.not_eq_false _).mp hleg)
                        ((Bool.not_eq_false _).mp hm) ‹_› ‹_› ‹_› hall.1 rfl hall.2
                    · cases h
        split at h
        · cases h
        · rename_i hleg _ hr
          cases h
          cases f with
          | offer r spec ctx =>
            simp only [Frame.need] at hn
            split at hn
            · cases hn
              cases i <;> simp only [Need.reject, reduceCtorEq] at hr
              · split at hr
                · cases hr
                · rename_i heq
                  split at hr
                  · split at hr
                    · cases Classical.not_not.mp heq; exact .react hstack ‹_› ‹_› ‹_›
                    · cases hr
                  · cases hr
              · split at hr
                · cases hr
                · exact .decline hstack ‹_› ((Bool.not_eq_true _).mp ‹_›)
            · cases hn
          | proc ctx todo =>
            cases todo with
            | nil => cases hn
            | cons i todo => exact .roll hstack hn hr
          | cast => cases hn
          | window r =>
            simp only [Frame.need] at hn
            split at hn
            · cases hn
              cases i <;> simp only [Need.reject, reduceCtorEq] at hr
              exact .pass hstack ‹_›
            · cases hn
          | volley a ps ts fs body =>
            obtain ⟨c, hc, rfl⟩ := Option.map_eq_some_iff.mp hn
            cases i <;> simp only [Need.reject, reduceCtorEq] at hr
            split at hr
            · have := Accepts.volley (rs := rs) hstack hc ‹_›
              simpa [answer, hc] using this
            · cases hr
  · intro h
    cases h with
    | endTurn hole => simp [step, hw, hole]
    | use hole ha hc hspec meets pays aim ok suits valid few =>
      subst valid
      simp only [step, hw, hole, ha, hc, useAction, hspec, meets, pays, aim, ok, suits, few, and_self, Option.isSome_none,
        Bool.false_eq_true, ite_false, ite_true, Bool.true_eq_false]
    | react hole he fits selected =>
      unfold State.wields at fits
      simp only [step, hw, hole, Frame.need, he, Need.reject, answer, fits, selected, Option.isSome_none, Bool.false_eq_true,
        ite_false, ite_true, ne_eq, not_true_eq_false]
    | decline hole he free => simp [step, hw, hole, Frame.need, he, Need.reject, answer, free]
    | legend hole may hc hspec leg meets pays aim ok suits valid few =>
      subst valid
      simp [step, hw, hole, Frame.need, may, useLegendary, hc, hspec, leg, meets, pays, aim, ok, suits, few]
    | pass hole may => simp [step, hw, hole, Frame.need, may, Need.reject, answer]
    | roll hole hn ok => simp [step, hw, hole, Frame.need, hn, ok]
    | volley hole hc ok => simp [step, hw, hole, Frame.need, hc, Need.reject, ok, answer]

/-- What is left of an operation after its dice is itself in order. -/
theorem later_ok {i : Instr} {t : Option Trigger} {b : Bool} : ∀ j ∈ i.later t b, j.op.diceWF = true := by
  unfold Instr.later Instr.wait; cases b <;> split <;> split <;> simp [Op.diceWF]

/-- No rule wrote it. -/
theorem later_due {i : Instr} {t : Option Trigger} {b : Bool} : ∀ j ∈ i.later t b, j.op.due = true := by
  unfold Instr.later Instr.wait; cases b <;> split <;> split <;> simp [Op.due]

theorem step_finished {rs : RuleSet} {s : State} {w : Team} (h : s.winner = some w) (i : Input) :
    step rs s i = .error .battleFinished := by simp [step, h]

/-! ## 1. Preservation -/

theorem Targeting.resolve_ok {a : CreatureId} {targets ts : List CreatureId} {t : Targeting}
    (h : t.resolve a targets = .ok ts) :
    ts.length ≤ t.max ∧ ts ≠ [] ∧ (t = .self → ts = [a]) := by
  cases t <;> simp only [resolve] at h <;> split at h <;> cases h <;> simp_all [Targeting.max]

/-- An actor that must choose others is not among the targets. -/
theorem Targeting.resolve_others {a : CreatureId} {targets ts : List CreatureId} {n : Nat} {d : Bool}
    (h : (Targeting.creatures n d true).resolve a targets = .ok ts) : a ∉ ts := by
  simp only [resolve] at h; split at h
  · cases h; grind
  · cases h

theorem State.badTarget_none {s : State} {t : Targeting} {fs : Facts} {ts : List CreatureId}
    (h : s.badTarget t fs ts = none) :
    ∀ id ∈ ts, ∃ c, s.creature? id = some c ∧ t.admits c.life = true ∧ t.places fs id = true := by
  induction ts with
  | nil => simp
  | cons a ts ih => unfold badTarget at h; grind



theorem need_lt {rs : RuleSet} {s : State} {ctx : Ctx} {i : Instr} {n : Need}
    (h : need rs s ctx i = some n) :
    ∃ c d, s.creature? ctx.source = some c ∧ s.creature? ctx.target = some d := by
  unfold need at h; split at h
  · exact ⟨_, _, ‹_›, ‹_›⟩
  · cases h

/-- What an accepted command puts on the stack: good frames, lighter than what is paid for them,
and with seats for all whom they summon. -/
theorem launch_spec {rs : RuleSet} (hrs : rs.WF) {s : State} {a : CreatureId} {c : Creature}
    {spec : ActionSpec} {ts : List CreatureId} {fs : Facts} (hspec : spec ∈ rs.actions)
    (hc : s.creature? a = some c) (hpay : c.lacks (spec.price fs) = none)
    (hts : ∀ t ∈ ts, t < s.roster.length) (hlen : ts.length ≤ spec.targeting.max) {k : Nat}
    (hk : s.roster.length ≤ k) :
    let t := launch rs s a spec ts fs
    (∀ f ∈ t.stack, f.OK rs s.roster.length) ∧
      t.energy rs k + stackWeight rs k t.stack < s.energy rs k ∧ t.room rs ≤ s.seats rs := by
  have ha := State.lt_of_creature hc
  have hwf := hrs.1 spec hspec
  have hup : c.lacks (spec.upfront fs) = none := by
    unfold ActionSpec.upfront; split
    · exact lacks_part (p := spec.price fs) (ms := spec.cost.marks) (ms' := spec.cost.slotMarks) hpay
    · exact hpay
  have hp := State.energy_update (rs := rs) (n := k) hc (Creature.pay (spec.upfront fs))
  have hq := Creature.weight_pay (rs := rs) (n := k) hup
  have hprice := action_lt_price (rs := rs) (n := k) hspec hwf
  have hle := Nat.mul_le_mul_right (rs.fire k + (1 + todoWeight rs k spec.body)) hlen
  have hempty := State.seats_pay (rs := rs) (body := []) (k := 1) hc hup (by simp) (by simp)
  simp only [arrivals_nil, Nat.mul_zero, Nat.add_zero] at hempty
  intro t
  -- Lost Concentration costs nothing.
  obtain ⟨m, hm, hl, hst⟩ : ∃ m : State, t.stack = (if spec.magic.casts then
      spawn rs m { source := a, target := a, facts := spec.told fs } .casts ++
        [.cast a spec ts (spec.told fs)] else actionFrames rs m a spec ts (spec.told fs)) ∧
      m.roster.length = s.roster.length ∧
      ∀ {w : Creature → Nat}, Purse w → t.total w = (s.updateCreature a (Creature.pay (spec.upfront fs))).total w := by
    refine ⟨_, rfl, ?_, fun hw => ?_⟩
    · split
      · rw [(State.dropConcentration_drops _ _).length, State.updateCreature_length]
      · rw [State.updateCreature_length]
    · change (if spec.concentration = true then _ else _ : State).total _ = _
      split
      · exact State.total_dropConcentration hw ..
      · rfl
  have he : t.energy rs k = (s.updateCreature a (Creature.pay (spec.upfront fs))).energy rs k :=
    hst (purse_weight (n := k))
  have hseats : t.seats rs = (s.updateCreature a (Creature.pay (spec.upfront fs))).seats rs := by
    have : t.roster.length = s.roster.length := (launch_drops rs s a spec ts fs).length
    simp only [State.seats, hst purse_uses, this, State.updateCreature_length]
  unfold State.room; rw [he, hseats, hm]
  by_cases hcast : spec.magic.casts = true
  · simp only [hcast, ite_true, stackWeight_append, stackWeight_cons, stackWeight_nil,
      stackArrivals_append, stackArrivals_cons, stackArrivals_nil, spawn_arrivals hrs.2.1, Frame.arrivals]
    have hw := Nat.le_trans (spawn_weight hrs.2.1 m { source := a, target := a, facts := spec.told fs } .casts
      (hl ▸ hk)) (Trigger.heat_le rs k _)
    refine ⟨fun f hf => ?_, ?_, by omega⟩
    · rcases List.mem_append.mp hf with hf | hf
      · exact spawn_ok hl hrs.2.1 ha ha f hf
      · cases List.mem_singleton.mp hf; exact ⟨ha, hts, hspec, hlen⟩
    · have hr := Cost.worth_le_weight (rs := rs) (n := k) (p := spec.upfront fs) (by
        simp only [ActionSpec.upfront, hcast, ite_true]; exact hwf.2.2.2.2.1 hcast)
      have hu := rs.unit_le_worth k ((spec.upfront fs).rank - 1)
      have hs : 5 + 5 * rs.fire k ≤ rs.maxSize k * (5 + 5 * rs.fire k) :=
        Nat.le_mul_of_pos_left _ (by unfold RuleSet.maxSize; omega)
      have hunit : rs.unit k = rs.maxSize k * (5 + 5 * rs.fire k) + 1 := rfl
      simp only [Frame.weight]; split
      · omega
      · rename_i h0
        have : (spec.upfront fs).weight rs k = spec.cost.weight rs k := by
          have hz : spec.cost.spent = 0 := by
            unfold Cost.spent; revert h0
            cases spec.cost.resource <;> simp <;> intro h <;> simp [h]
          simp only [ActionSpec.upfront, hcast, ite_true, Cost.weight, hz]; rfl
        omega
  · simp only [hcast, ite_false, Bool.false_eq_true]
    obtain ⟨h₁, h₂, h₃⟩ := actionFrames_spec hrs hl hk hspec ha hts (fs := spec.told fs)
    have hw : (spec.upfront fs).weight rs k = spec.cost.weight rs k := by
      simp only [ActionSpec.upfront, hcast, Bool.false_eq_true, ite_false]; rfl
    have hseat := State.seats_pay (rs := rs) (k := spec.targeting.max) (body := spec.body) hc hup
      (fun i hi => by
        simp only [ActionSpec.upfront, hcast, Bool.false_eq_true, ite_false]
        exact (hwf.2.2.1.1 i hi).2) (Nat.le_trans (le_listMax (List.mem_map_of_mem
        (f := fun a : ActionSpec => a.targeting.max * arrivals a.body) hspec)) (Nat.le_max_left ..))
    have := Nat.mul_le_mul_right (arrivals spec.body) hlen
    exact ⟨h₁, by omega, by rw [h₃]; omega⟩

/-- `i` is an `endTurn`. -/
def Input.endsTurn : Input → Bool
  | .command (.endTurn _) => true
  | _ => false

/-! ### Altering a roll touches registers only -/

theorem Ctx.alters_keep (as : List Alteration) (x : Ctx) : (as.foldl Ctx.alter x).source = x.source ∧
    (as.foldl Ctx.alter x).target = x.target ∧
      (as.foldl Ctx.alter x).attack.isSome = x.attack.isSome := by
  induction as generalizing x with
  | nil => exact ⟨rfl, rfl, rfl⟩
  | cons a as ih =>
    obtain ⟨h₁, h₂, h₃⟩ := ih (x.alter a)
    refine ⟨h₁.trans ?_, h₂.trans ?_, h₃.trans ?_⟩ <;> cases a <;> simp only [Ctx.alter] <;>
      first | (split <;> simp) | simp

/-- What does not look at the registers of a frame is the same after a roll was altered. -/
theorem alterRoll_map {α : Type} {φ : Frame → α} (ctx : Ctx) (as : List Alteration)
    (hp : ∀ x todo, φ (.proc (as.foldl Ctx.alter x) todo) = φ (.proc x todo))
    (ho : ∀ r spec x, φ (.offer r spec (as.foldl Ctx.alter x)) = φ (.offer r spec x)) (fs : List Frame) :
    (alterRoll ctx as fs).map φ = fs.map φ := by
  induction fs with
  | nil => rfl
  | cons f fs ih =>
    unfold alterRoll
    cases f with
    | offer => simp only [List.map_cons, ho, ih]
    | proc => dsimp only; split <;> simp only [List.map_cons, hp, ih]
    | _ => rfl

/-- An ordinary Reaction leaves the roll as it is. -/
@[simp] theorem alterRoll_none (ctx : Ctx) (fs : List Frame) : alterRoll ctx [] fs = fs := by
  induction fs with
  | nil => rfl
  | cons f fs ih => cases f <;> simp [alterRoll, ih]

theorem alterRoll_all {φ : Frame → Prop} {ctx : Ctx} {as : List Alteration}
    (hp : ∀ x todo, φ (.proc (as.foldl Ctx.alter x) todo) = φ (.proc x todo))
    (ho : ∀ r spec x, φ (.offer r spec (as.foldl Ctx.alter x)) = φ (.offer r spec x)) {fs : List Frame}
    (h : ∀ f ∈ fs, φ f) : ∀ f ∈ alterRoll ctx as fs, φ f := by
  have := alterRoll_map (φ := φ) ctx as hp ho fs
  intro f hf
  have hm : φ f ∈ fs.map φ := this ▸ List.mem_map_of_mem hf
  obtain ⟨g, hg, he⟩ := List.mem_map.mp hm
  exact he ▸ h g hg

@[simp] theorem alterRoll_weight (rs : RuleSet) (n : Nat) (ctx : Ctx) (as : List Alteration)
    (fs : List Frame) : stackWeight rs n (alterRoll ctx as fs) = stackWeight rs n fs := by
  unfold stackWeight; rw [alterRoll_map ctx as (fun _ _ => rfl) fun _ _ _ => rfl]

@[simp] theorem alterRoll_arrivals (ctx : Ctx) (as : List Alteration) (fs : List Frame) :
    stackArrivals (alterRoll ctx as fs) = stackArrivals fs := by
  unfold stackArrivals; rw [alterRoll_map ctx as (fun _ _ => rfl) fun _ _ _ => rfl]

theorem alterRoll_ok {rs : RuleSet} {n : Nat} {ctx : Ctx} {as : List Alteration} {fs : List Frame}
    (h : ∀ f ∈ fs, f.OK rs n) : ∀ f ∈ alterRoll ctx as fs, f.OK rs n :=
  alterRoll_all (fun x _ => by simp only [Frame.OK, (Ctx.alters_keep as x).1, (Ctx.alters_keep as x).2.1])
    (fun _ _ x => by simp only [Frame.OK, (Ctx.alters_keep as x).1, (Ctx.alters_keep as x).2.1]) h

/-- The dice of an answer change registers below it, in the way of an alteration, and nothing else. -/
theorem sway_eq (s : State) (ctx : Ctx) (op : Op) (input : Input) (rest : List Frame) :
    ∃ x as, sway s ctx op input rest = alterRoll x as rest := by
  unfold sway; split
  · exact ⟨_, _, rfl⟩
  · exact ⟨ctx, [], (alterRoll_none ..).symm⟩

/-- Nothing below, nothing to change. -/
@[simp] theorem sway_nil (s : State) (ctx : Ctx) (op : Op) (input : Input) : sway s ctx op input [] = [] := by
  unfold sway; split <;> rfl

/-- What an accepted input hands to `settle`: a state that
differs by one change of Hit Points, budgets, resources and effects, with good
frames and less fuel. Everything global follows from this. -/
theorem accepts_settle {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input}
    (h : s.Live rs) (hw : s.winner = none) (hole : s.AtHole rs) (ha : Accepts rs s i s') :
    ∃ id x m, s' = settle rs m ∧ s.Changed id x m ∧ m.winner = none ∧
      (∀ f ∈ m.stack, f.OK rs m.roster.length) ∧ (m.fuel rs < s.fuel rs ∧ m.room rs ≤ s.room rs) ∧
      (m.ending = true → s.ending = true ∨ i.endsTurn = true) ∧
      (x = .none ∨ ∃ ctx op todo rest, s.stack = .proc ctx (op :: todo) :: rest ∧
        id = ctx.target ∧ x.fits op.op) := by
  cases ha with
  | @endTurn fs hs =>
    have he : s.ending = false := by unfold State.AtHole at hole; rw [hs] at hole; exact hole.1
    refine ⟨0, .none, _, rfl, (State.SameBody.mk (s := s) (t := endTurn rs s fs) rfl rfl rfl rfl (State.SameBody.refl s).creature).changed _, hw,
      fun f hf => (List.mem_append.mp hf).elim (turnFrames_ok hrs.2.1 h.wf _ fs f) (windows_ok f),
      ?_, fun _ => .inr rfl, .inl rfl⟩
    exact endTurn_burns hrs hs he fs
  | @use a actor id targets chosen spec ts fs hole ha hc hspec _ pays aim ok _ valid =>
    obtain ⟨hf, he, hr⟩ := launch_spec hrs (List.mem_of_find?_eq_some hspec) hc pays (fun t ht => by
      obtain ⟨_, hd, _⟩ := State.badTarget_none ok t ht; exact State.lt_of_creature hd)
      (by rw [valid]; exact Nat.le_trans (List.length_filter_le ..) (Targeting.resolve_ok aim).1) (s.length_le_room rs)
    have hl := (launch_drops rs s a spec ts fs).length
    have hroom : (launch rs s a spec ts fs).room rs ≤ s.room rs := by
      simp only [State.room, hole, stackArrivals_nil] at hr ⊢; exact hr
    refine ⟨a, .none, _, rfl, (launch_drops ..).changed, by simpa using hw, by rwa [hl],
      State.burns hroom ?_, fun h => .inl (by simpa using h), .inl rfl⟩
    simp only [State.fuel, State.clockFuel, launch_ending, hole, stackWeight_nil]; omega
  | @react r spec ctx rest fs hole he =>
    obtain ⟨hr, hs, ht, hmem, hfo⟩ := h.frames (.offer r spec ctx) (by simp [hole])
    have hwf := hrs.2.1 spec hmem
    have hsame := s.updateCreature_same r (f := Creature.pay spec.price) fun _ => rfl
    refine ⟨r, .none, _, rfl, (hsame.control _ _).changed _, hw, ?_, ?_, .inl, .inl rfl⟩
    · simp only [State.updateCreature_length, List.mem_cons]
      rintro f (rfl | hf)
      · unfold response; split
        · rename_i selection hsel
          split
          · rename_i targets htargets
            exact ⟨hr, (State.responseSelection_sub hsel htargets).2,
              fun i hi => (hwf.1.1 i hi).1⟩
          · exact ⟨hr, hr, by simp⟩
        · split
          · exact ⟨hr, (State.everybody_sub ..).2, fun i hi => (hwf.1.1 i hi).1⟩
          · exact ⟨s.causer_lt hr _, by cases spec.aim <;> first | assumption | exact s.bearer_lt hr _, fun i hi => (hwf.1.1 i hi).1⟩
      · exact alterRoll_ok (fun f hf => h.frames f (by simp [hole, hf])) f hf
    · obtain ⟨c, hc, hpay⟩ : ∃ c, s.creature? r = some c ∧ c.lacks spec.price = none := by
        unfold eligible at he; split at he
        · exact ⟨_, ‹_›, by simp_all⟩
        · cases he
      have hroom : State.room rs { s.updateCreature r (Creature.pay spec.price) with
          stack := response s ctx r spec fs :: alterRoll ctx spec.alters rest } ≤ s.room rs := by
        have := State.seats_pay (rs := rs) (k := 1) hc hpay hwf.gains (by
          rw [Nat.one_mul]
          exact Nat.le_trans (le_listMax (List.mem_map_of_mem (f := fun r : ReactionSpec =>
            arrivals r.body) hmem)) (Nat.le_max_right ..))
        have ha := response_arrivals hwf s ctx r fs
        simp only [State.room, hole, stackArrivals_cons, alterRoll_arrivals]
        change (s.updateCreature r (Creature.pay spec.price)).seats rs + _ ≤ _; omega
      refine State.burns hroom ?_
      have hp := State.energy_update (rs := rs) (n := s.room rs) hc (Creature.pay spec.price)
      have hq := Creature.weight_pay (rs := rs) (n := s.room rs) hpay
      have hw : spec.price.weight rs (s.room rs) = spec.cost.weight rs (s.room rs) := rfl
      have hr := response_lt_price (rs := rs) (n := s.room rs) hmem hwf hfo (s.length_le_room rs) ctx r fs
      simp only [State.fuel, hole, stackWeight_cons, alterRoll_weight]
      rw [show ∀ n, (Frame.offer r spec ctx).weight rs n = if spec.paid then 1 else 2 + todoWeight rs n spec.body from fun _ => rfl]
      change (s.updateCreature r (Creature.pay spec.price)).energy rs _ + _ + s.clockFuel rs _ < _
      omega
  | @decline r spec ctx rest hole _ =>
    refine ⟨r, .none, _, rfl, ((State.SameBody.refl s).control _ _).changed _, hw, ?_, ?_,
      .inl, .inl rfl⟩
    · intro f hf; exact h.frames f (by simp [hole, show f ∈ rest from hf])
    · refine State.burns (by
        simp only [State.room, hole, stackArrivals_cons, Frame.arrivals]
        change s.seats rs + _ ≤ _; omega) ?_
      have := Frame.weight_pos rs (s.room rs) (.offer r spec ctx)
      simp only [State.fuel, State.clockFuel, hole, stackWeight_cons]
      change s.energy rs _ + _ + _ < _; omega
  | @legend r actor id targets chosen spec ts fs rest hole _ hc hspec _ _ pays aim ok _ valid =>
    obtain ⟨hf, he, hr⟩ := launch_spec hrs (List.mem_of_find?_eq_some hspec) hc pays (fun t ht => by
      obtain ⟨_, hd, _⟩ := State.badTarget_none ok t ht; exact State.lt_of_creature hd)
      (by rw [valid]; exact Nat.le_trans (List.length_filter_le ..) (Targeting.resolve_ok aim).1) (s.length_le_room rs)
    have hl := (launch_drops rs s r spec ts fs).length
    have hroom : State.room rs { launch rs s r spec ts fs with
        stack := (launch rs s r spec ts fs).stack ++ rest } ≤ s.room rs := by
      simp only [State.room, hole, stackArrivals_append, stackArrivals_cons, Frame.arrivals] at hr ⊢
      change (launch rs s r spec ts fs).seats rs + _ ≤ _; omega
    refine ⟨r, .none, _, rfl, (State.Drops.control (launch_drops ..) _ _).changed, by simpa using hw,
      fun f hm => ?_, State.burns hroom ?_, fun h => .inl (by simpa using h), .inl rfl⟩
    · change f.OK rs (launch rs s r spec ts fs).roster.length
      rw [hl]
      exact (List.mem_append.mp hm).elim (hf f) fun hm => h.frames f (by simp [hole, hm])
    · simp only [State.fuel, State.clockFuel, launch_ending, hole, stackWeight_append, stackWeight_cons,
        Frame.weight]
      change (launch rs s r spec ts fs).energy rs _ + _ + _ < _; omega
  | @pass r rest hole _ =>
    refine ⟨r, .none, _, rfl, ((State.SameBody.refl s).control _ _).changed _, hw, ?_, ?_,
      .inl, .inl rfl⟩
    · intro f hf; exact h.frames f (by simp [hole, show f ∈ rest from hf])
    · refine State.burns (by
        simp only [State.room, hole, stackArrivals_cons, Frame.arrivals]
        change s.seats rs + _ ≤ _; omega) ?_
      simp only [State.fuel, State.clockFuel, hole, stackWeight_cons, Frame.weight]
      change s.energy rs _ + _ + _ < _; omega
  | @roll ctx op todo rest n _ hole hn ok =>
    obtain ⟨hs, ht, hd⟩ := h.frames (.proc ctx (op :: todo)) (by simp [hole])
    obtain ⟨x, hfit, hx⟩ := resolve_changed rs s ctx op i (answerable rs s ctx)
    have hl := hx.length
    have hctx := resolve_ctx rs s ctx op i (answerable rs s ctx)
    have hwin := resolve_winner rs s ctx op i (answerable rs s ctx)
    have hend := resolve_ending rs s ctx op i (answerable rs s ctx)
    have hen := resolve_total (rs := rs) (purse_weight (rs := rs) (n := s.room rs)) s ctx op i (answerable rs s ctx)
    have hus := resolve_total (rs := rs) purse_uses s ctx op i (answerable rs s ctx)
    have hfi := resolve_fires (rs := rs) (n := s.room rs) s ctx op i (answerable rs s ctx)
    obtain ⟨y, as, hsway⟩ := sway_eq s ctx op.op i rest
    unfold answer
    dsimp only
    rw [hsway]
    generalize resolve rs s ctx op i (answerable rs s ctx) = r at *
    obtain ⟨m, ctx', fired⟩ := r
    dsimp only at *
    refine ⟨_, x, _, rfl, hx.control _ _, hwin.trans hw, ?_, ?_, fun h => .inl (hend ▸ h),
      .inr ⟨ctx, op, todo, rest, hole, rfl, hfit⟩⟩
    · intro f hf
      simp only [List.mem_append, List.mem_cons] at hf
      change f.OK rs m.roster.length
      rcases hf with hf | rfl | hf
      · exact spawn?_ok rfl hrs.2.1 (by rw [hctx.1, hl]; exact hs) (by rw [hctx.2, hl]; exact ht) f hf
      · exact ⟨by rw [hctx.1, hl]; exact hs, by rw [hctx.2, hl]; exact ht,
          fun j hj => (List.mem_append.mp hj).elim (later_ok j) fun hj => hd j (by simp [hj])⟩
      · rw [hl]; exact alterRoll_ok (fun f hf => h.frames f (by simp [hole, hf])) f hf
    · have hsp := spawn?_weight (rs := rs) (n := s.room rs) hrs.2.1 m ctx' fired
        (hl ▸ s.length_le_room rs)
      refine State.burns (by
        have : m.seats rs = s.seats rs := by simp [State.seats, hl, hus]
        simp only [State.room, hole, stackArrivals_append, spawn?_arrivals hrs.2.1, stackArrivals_cons,
          Frame.arrivals, arrivals_cons, arrivals_append, later_arrivals, alterRoll_arrivals]
        change m.seats rs + _ ≤ _; omega) ?_
      simp only [State.fuel, State.clockFuel, hole, hend, stackWeight_append, stackWeight_cons, Frame.weight,
        todoWeight_cons, todoWeight_append, alterRoll_weight]
      change m.total _ + _ + _ < s.total _ + _ + _
      rw [hen]; omega
  | @volley a ps ts fs body rest c k hole _ _ =>
    obtain ⟨hs, ht, hd⟩ := h.frames (.volley a ps ts fs body) (by simp [hole])
    refine ⟨a, .none, _, rfl, ((State.SameBody.refl s).control _ _).changed _, hw, ?_, ?_, .inl,
      .inl rfl⟩
    · intro f hf
      rcases List.mem_append.mp hf with hf | hf
      · obtain ⟨t, hm, rfl⟩ := List.mem_map.mp hf; exact ⟨hs, ht t hm, hd⟩
      · exact h.frames f (by simp [hole, hf])
    · have : ∀ (x) (us : List CreatureId), stackWeight rs (s.room rs) (us.map fun t =>
          .proc { source := a, target := t, pool := x, facts := fs } body) =
          us.length * (1 + todoWeight rs (s.room rs) body) := fun x us => by
        induction us with
        | nil => simp
        | cons u us ih => simp [ih, Frame.weight, Nat.add_mul]; omega
      have har : ∀ (x) (us : List CreatureId), stackArrivals (us.map fun t =>
          .proc { source := a, target := t, pool := x, facts := fs } body) = us.length * arrivals body := fun x us => by
        induction us with
        | nil => simp
        | cons u us ih => simp [ih, Frame.arrivals, Nat.add_mul]; omega
      refine State.burns (by
        simp only [State.room, hole, stackArrivals_append, har, stackArrivals_cons, Frame.arrivals]
        exact Nat.le_refl _) ?_
      simp only [State.fuel, State.clockFuel, hole, stackWeight_cons, stackWeight_append,
        Frame.weight, this]
      change s.energy rs _ + _ + _ < _; omega

/-- One change of Hit Points cannot empty both teams, and keeps `WF`. -/
theorem State.Changed.keeps {s m : State} {id : CreatureId} {x : HpChange} (h : s.Changed id x m)
    (hwf : s.WF) (ho : s.outcome? = none) : m.WF ∧ ∃ t, m.teamAlive t = true := by
  refine ⟨Drops.wf h (hwf.updateCreature id fun _ hc => x.wf hc), ?_⟩
  obtain ⟨t, ht, hr⟩ := survivor ho id (f := fun c => x.apply c) x.team
  exact ⟨t, Drops.rivals h (fun c hc => by
    obtain ⟨d, hd, rfl⟩ := Option.map_eq_some_iff.mp ((updateCreature_self ..).symm.trans hc)
    rw [x.team]; exact hr d hd) ht⟩

theorem step_ready {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} (h : s.Ready rs)
    (hs : step rs s i = .ok s') : s'.Ready rs := by
  cases h with
  | finished over => rw [step_finished over] at hs; cases hs
  | pending live open_ hole =>
    obtain ⟨id, x, m, rfl, hx, hw, hf, _⟩ :=
      accepts_settle hrs live open_ hole ((step_ok_iff open_).mp hs)
    obtain ⟨hwf, ht⟩ := hx.keeps live.wf live.undecided
    exact settle_ready hrs hwf hw hf ht

/-! ## 2. Progress -/

/-- `endTurn` is never refused when a command is due. -/
theorem endTurn_accepted {rs : RuleSet} {s : State} (hw : s.winner = none) (hc : s.stack = [])
    (fs : Facts := {}) : step rs s (.command (.endTurn fs)) = .ok (settle rs (endTurn rs s fs)) :=
  (step_ok_iff hw).mpr (.endTurn hc)

/-- Every input that fits what the Hole needs is accepted. -/
theorem answer_accepted {rs : RuleSet} {s : State} (hw : s.winner = none) {f : Frame}
    {rest : List Frame} {n : Need} {i : Input} (hs : s.stack = f :: rest)
    (hn : f.need rs s = some n) (hi : n.reject i = none) : ∃ s', step rs s i = .ok s' := by
  have hl : ∀ id ts fs, i ≠ .legend id ts fs := by
    rintro _ _ _ rfl; cases n <;> simp [Need.reject] at hi
  simp only [step, hw, hs, hn, Option.isSome_none, Bool.false_eq_true, ite_false]
  split
  · exact absurd rfl (hl _ _ _)
  · simp [hi]

/-- DECLINE is accepted at every reaction offer, except where something has to happen. -/
theorem decline_accepted {rs : RuleSet} {s : State} (h : s.Ready rs) {r : CreatureId}
    {spec : ReactionSpec} {ctx : Ctx} {rest : List Frame} (hs : s.stack = .offer r spec ctx :: rest)
    (free : spec.compulsory = false) :
    step rs s .decline = .ok (settle rs { s with stack := rest }) := by
  cases h with
  | finished _ empty => rw [hs] at empty; cases empty
  | pending _ open_ hole =>
    refine (step_ok_iff open_).mpr (.decline hs ?_ free)
    simp only [State.AtHole, hs, Frame.need] at hole
    split at hole
    · assumption
    · cases hole

/-- Some total is always possible: every die shows 1. -/
theorem diceTotal_min {count sides : Nat} {extra : Span} (h : 1 ≤ sides) :
    DiceTotal count sides extra (count + extra.lo).toNat := by
  have := extra.lo_le_hi; have := Nat.le_mul_of_pos_right count h
  unfold DiceTotal; omega

theorem diceTotals_min {gs : List DiceGroup} (h : ∀ g ∈ gs, 1 ≤ g.sides) :
    DiceTotals gs (gs.map fun g => (g.count + g.extra.lo).toNat) := by
  induction gs with
  | nil => trivial
  | cons g gs ih => exact ⟨diceTotal_min (h g (by simp)), ih fun g hg => h g (by simp [hg])⟩

theorem RuleSet.groups_sides (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature)
    (ps : List Packet) : ∀ g ∈ rs.groups s ctx c d ps, 1 ≤ g.sides := by
  have key : ∀ g ∈ (rs.packets ctx c d ps).map (·.dice.group (c.wield ctx) (rs.critFactor s ctx)), 1 ≤ g.sides := by
    simp only [List.mem_map]; rintro _ ⟨_, _, rfl⟩; exact Nat.le_max_left ..
  unfold groups; split
  · simp
  · rename_i g gs h; rw [h] at key; intro g' hg
    rcases List.mem_cons.mp hg with rfl | hg
    · exact key g (by simp)
    · exact key _ (by simp [hg])

/-- Every die that is asked for has a side. -/
theorem Frame.sides_pos {rs : RuleSet} {s : State} {f : Frame} {gs : List DiceGroup}
    (hn : f.need rs s = some (.dice gs)) : ∀ g ∈ gs, 1 ≤ g.sides := by
  have pos : ∀ (c : Creature) k (d : DiceSource), 1 ≤ (d.group c k).sides :=
    fun _ _ _ => Nat.le_max_left ..
  cases f with
  | offer | window => simp only [Frame.need] at hn; split at hn <;> cases hn
  | cast => cases hn
  | volley a ps =>
    obtain ⟨c, _, he⟩ := Option.map_eq_some_iff.mp hn
    cases he; simp only [List.mem_map]; rintro _ ⟨_, _, rfl⟩; exact pos ..
  | proc ctx todo =>
    cases todo with
    | nil => cases hn
    | cons i todo =>
      simp only [Frame.need, Dnd.need] at hn
      split at hn
      · split at hn
        · cases hn
        · split at hn <;> first
            | (cases hn; exact fun g hg => by cases List.mem_singleton.mp hg; exact Nat.le_max_left ..)
            | (cases hn; exact fun g hg => rs.groups_sides _ _ _ _ _ g hg)
            | (cases hn; intro g hg; cases List.mem_singleton.mp hg; exact pos ..)
            | (cases hn; intro g hg; cases hg; done)
            | (rw [Option.bind_eq_some_iff] at hn
               obtain ⟨t, _, hn⟩ := hn
               repeat' split at hn
               all_goals cases hn)
            | (split at hn <;> cases hn; done)
            | (split at hn <;> cases hn; intro g hg; cases hg; done)
            | (split at hn <;> cases hn; intro g hg; cases List.mem_singleton.mp hg; decide)
            | cases hn
      · cases hn

private theorem compulsory_selection_none {rs : RuleSet} {s : State} {f : Frame}
    {id : ReactionId} {attacks : Option (List Nat)} {selection : Option ResponseSelection}
    (hn : f.need rs s = some (.choice id attacks true selection)) : selection = none := by
  cases f with
  | offer r spec ctx =>
    simp only [Frame.need] at hn
    split at hn
    · simp only [Option.some.injEq, Need.choice.injEq] at hn
      obtain ⟨_, _, hm, hs⟩ := hn
      rw [State.responseSelection, hm] at hs
      exact hs.symm
    · cases hn
  | proc ctx todo =>
    cases todo with
    | nil => cases hn
    | cons i todo =>
      simp only [Frame.need, Dnd.need] at hn
      repeat' split at hn
      all_goals first
        | (cases hn; done)
        | (rw [Option.bind_eq_some_iff] at hn
           obtain ⟨t, _, hn⟩ := hn
           repeat' split at hn
           all_goals cases hn)
  | volley => obtain ⟨_, _, he⟩ := Option.map_eq_some_iff.mp hn; cases he
  | cast => cases hn
  | window => simp only [Frame.need] at hn; split at hn <;> cases hn

/-- Whatever a frame needs, there is an input that fits. -/
theorem Need.exists_answer {rs : RuleSet} {s : State} {f : Frame} {n : Need}
    (hn : f.need rs s = some n) : ∃ i, n.reject i = none := by
  cases n with
  | window => exact ⟨.decline, rfl⟩
  | choice id attacks must selection =>
    by_cases free : must = false
    · exact ⟨.decline, by simp [reject, free]⟩
    · have hm : must = true := by cases must <;> simp_all
      subst must
      have hs := compulsory_selection_none hn
      subst selection
      match attacks with
      | none => exact ⟨.react id, by simp [reject]⟩
      | some (k :: l) => exact ⟨.react id { attack := k }, by simp [reject]⟩
      | some [] =>
        -- Whoever is offered an attack has one that suits.
        exfalso
        cases f with
        | offer r spec ctx =>
          simp only [Frame.need] at hn; split at hn
          · rename_i he
            unfold eligible at he; split at he
            · rename_i hc _
              simp only [hc, Option.bind_some, Option.some.injEq, choice.injEq] at hn
              simp [hn.2.1] at he
            · cases he
          · cases hn
        | proc ctx todo =>
          cases todo with
          | nil => cases hn
          | cons i todo =>
            simp only [Frame.need, Dnd.need] at hn
            repeat' split at hn
            all_goals first
              | (cases hn; done)
              | (rw [Option.bind_eq_some_iff] at hn
                 obtain ⟨t, _, hn⟩ := hn
                 repeat' split at hn
                 all_goals cases hn)
        | volley => obtain ⟨_, _, he⟩ := Option.map_eq_some_iff.mp hn; cases he
        | cast => cases hn
        | window => simp only [Frame.need] at hn; split at hn <;> cases hn
  | d20 mode extra =>
    have := extra.lo_le_hi
    by_cases hm : mode = .normal
    · exact ⟨.d20 ⟨1, by decide⟩ none extra.lo, by simp [reject, hm, this]⟩
    · exact ⟨.d20 ⟨1, by decide⟩ (some ⟨1, by decide⟩) extra.lo, by simp [reject, hm, this]⟩
  | dice gs => exact ⟨.dice _, ite_eq_left (diceTotals_min (Frame.sides_pos hn))⟩

/-- No deadlock, whatever reactions, effects and rules are in play. -/
theorem progress {rs : RuleSet} {s : State} (h : s.Ready rs) (hopen : s.winner = none) :
    ∃ i s', step rs s i = .ok s' := by
  cases h with
  | finished over => rw [hopen] at over; cases over
  | pending live _ hole =>
    cases hs : s.stack with
    | nil => exact ⟨_, _, endTurn_accepted hopen hs {}⟩
    | cons f rest =>
      simp only [State.AtHole, hs] at hole
      obtain ⟨n, hn⟩ := Option.isSome_iff_exists.mp hole
      obtain ⟨i, hi⟩ := Need.exists_answer hn
      exact ⟨i, answer_accepted hopen hs hn hi⟩

/-! ## 3. A finished battle is absorbing and correct -/

theorem finished_absorbing {rs : RuleSet} {s : State} {w : Team} (h : s.winner = some w)
    (i : Input) : step rs s i = .error .battleFinished :=
  step_finished h i

theorem finished_correct {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} {w : Team}
    (h : s.Ready rs) (hs : step rs s i = .ok s') (hw : s'.winner = some w) :
    s'.teamAlive w = true ∧ s'.teamAlive w.other = false :=
  match step_ready hrs h hs with
  | .pending _ open_ _ => by rw [hw] at open_; cases open_
  | .finished over _ _ won => by cases over.symm.trans hw; exact won

/-- The battle stops as soon as it is decided. -/
theorem finished_of_decided {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} {w : Team}
    (h : s.Ready rs) (hs : step rs s i = .ok s') (hw : s'.Won w) : s'.winner = some w :=
  ((step_ready hrs h hs).finished_iff w).mpr (State.outcome?_of_won hw)

end Dnd
