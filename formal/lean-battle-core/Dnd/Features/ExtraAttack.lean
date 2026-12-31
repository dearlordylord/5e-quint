import Dnd.Module
import Dnd.Features.Basic
import Dnd.Features.Dodge
import Dnd.Features.Shield

/-! # Extra Attack (Fighter level 5) -/

namespace Dnd.ExtraAttack

/-- On the sheet of a level 5 Fighter. -/
def feature : Feature := ⟨50⟩

/-- SRD "Fighter", "Extra Attack": you can attack twice instead of once whenever
you take the Attack action on your turn. The level is not checked. -/
def passive : Passive := { feature := feature, extraAttacks := 1 }

def module : Module where
  rules := { passives := [passive] }
  grants := [("extra-attack", Creature.learn feature none)]

/-! ## How many attacks a creature has -/

variable {rs : RuleSet} {s s' : State} {c d : Creature}

private theorem foldr_max_le {l : List Nat} {n : Nat} (h : ∀ x ∈ l, x ≤ n) :
    l.foldr max 0 ≤ n := by
  induction l with
  | nil => exact Nat.zero_le _
  | cons x l ih =>
    simp only [List.foldr_cons, List.mem_cons, forall_eq_or_imp] at *
    have := ih h.2; omega

private theorem le_foldr_max {l : List Nat} {x : Nat} (h : x ∈ l) : x ≤ l.foldr max 0 := by
  induction l with
  | nil => cases h
  | cons y l ih =>
    simp only [List.foldr_cons]
    rcases List.mem_cons.mp h with rfl | h
    · omega
    · have := ih h; omega

/-- With the feature there is exactly one extra attack, unless another passive of
this creature gives more. Two copies of Extra Attack do not add up. -/
theorem with_feature (hp : passive ∈ rs.passives) (hf : feature ∈ c.features)
    (hmax : ∀ p ∈ rs.passives, p.feature ∈ c.features → p.extraAttacks ≤ 1) :
    rs.extraAttacks c = 1 := by
  apply Nat.le_antisymm
  · apply foldr_max_le
    intro x hx
    obtain ⟨p, hp', rfl⟩ := List.mem_map.mp hx
    rw [List.mem_filter] at hp'
    exact hmax p hp'.1 (by simpa using hp'.2)
  · exact le_foldr_max (List.mem_map.mpr ⟨passive, List.mem_filter.mpr ⟨hp, decide_eq_true (show passive.feature ∈ c.features from hf)⟩, rfl⟩)

/-- A creature with no feature that grants attacks has none extra. -/
theorem without_feature
    (h : ∀ p ∈ rs.passives, p.feature ∈ c.features → p.extraAttacks = 0) :
    rs.extraAttacks c = 0 := by
  apply Nat.le_zero.mp
  apply foldr_max_le
  intro x hx
  obtain ⟨p, hp', rfl⟩ := List.mem_map.mp hx
  rw [List.mem_filter] at hp'
  exact Nat.le_of_eq (h p hp'.1 (by simpa using hp'.2))

/-- The module itself gives a sheet that learns the feature exactly one extra
attack. -/
theorem learned (c : Creature) :
    module.rules.extraAttacks (Creature.learn feature none c) = 1 :=
  with_feature (by simp [module]) (by simp [Creature.learn]) fun p hp _ => by
    simp [module] at hp; subst hp; decide

/-! ## One Attack action, step by step -/

/-- The first attack and the further ones run the same body, so whatever is true
of one attack is true of each. -/
theorem same_body : Basic.attack.body =
    { op := .gain .attack .extraAttacks } :: Basic.attackAgain.body := rfl

/-- The Attack action spends the action, puts the extra attacks aside and waits
for the first attack roll. -/
theorem attack_owes {a t : CreatureId} {d : Creature}
    (h : Commands rs s a c) (hspec : rs.action? Basic.attack.id = some Basic.attack)
    (hact : 0 < c.budget.actions) (hne : a ≠ t)
    (hd : s.creature? t = some d) (ht : d.life ≠ .dead) {fs : Facts}
    (hfree : ∀ e ∈ c.effects, ∀ x ∈ e.kind.barsOn c, (Basic.attack.price fs).takes x = false) (hfs : fs.reaches t = true)
    (hlim : c.misuses (Basic.attack.price fs) = false) (hsuit : s.suits a Basic.attack fs t = true) :
    ∃ s' c', step rs s (.command (.use Basic.attack.id [t] fs)) = .ok s' ∧
      s'.stack = [.proc { source := a, target := t, facts := Basic.attack.told fs } Basic.attackAgain.body] ∧
      s'.creature? a = some c' ∧
      c'.budget.attacksLeft = c.budget.attacksLeft + rs.extraAttacks c ∧
      c'.budget.actions = c.budget.actions - 1 := by
  let ctx : Ctx := { source := a, target := t, facts := Basic.attack.told fs }
  let auto : List Instr := [{ op := .gain .attack .extraAttacks }]
  have hv : carryOut rs ctx auto (s.charge a Basic.attack fs) = s.updateCreature a fun c =>
      ((c.pay (Basic.attack.price fs)).gain .attack (rs.extraAttacks c)).owe none := by
    rw [State.charge_plain s a rfl]
    exact (exec_gain (rs := rs) (ctx := ctx) ..).trans (State.updateCreature_twice ..)
  have hc' := (congrArg (·.creature? a) hv).trans (State.updateCreature_read h.sheet _)
  have hd' := (congrArg (·.creature? t) hv).trans ((State.updateCreature_ne _ _ _ hne.symm).trans hd)
  have hpay : c.lacks (Basic.attack.price fs) = none := canPay_iff.mpr
    { free := hfree, actions := hact, suited := hlim }
  exact ⟨_, _, act_asks h hspec rfl hpay (t := t)
    (by simp [Basic.attack, Targeting.resolve, hne])
    (by simp [State.badTarget, hd, admits_living ht, Basic.attack, Targeting.places, hfs])
    (by simpa using hsuit) ⟨rfl, rfl, rfl⟩
    (auto := auto) rfl (by decide) (Option.isSome_iff_exists.mpr
      ⟨_, need_attack (ctx := ctx) (via := .weapon) hc' hd' h.alive ht⟩),
    rfl, hc', rfl, rfl⟩

/-! ## Owed attacks do not carry over -/

/-- Whoever starts a turn owes no attacks, so it cannot use one left from before.
The number stays on the old sheet until that creature's own next turn, where it
is reset before the creature can use it. -/
theorem not_carried_over (hwf : s.WF) (ho : s.outcome? = none) :
    ∃ a c, s.passTurn.actorId? = some a ∧ s.passTurn.creature? a = some c ∧ c.acts = true ∧
      c.budget.attacksLeft = 0 ∧ c.budget.actions = 1 := by
  obtain ⟨a, c, ha, hc, hal, hb⟩ := passTurn_fresh hwf ho
  exact ⟨a, c, ha, hc, hal, by rw [hb]; rfl, by rw [hb]; rfl⟩

/-! ## The number of attacks in a turn

No rule of another feature is named below. The condition is only that nothing
hands out attacks or actions while the inputs run. -/

def quietOp (op : Op) : Bool := !op.grants .attack && !op.grants .action

/-- Operations that hand out neither attacks nor actions, whoever runs them. -/
def Quiet (_ : CreatureId) (op : Op) : Prop := quietOp op = true

/-- An input that is not a command to use a gaining action. The Attack action is
allowed: its gain is what is being counted. -/
def QuietInput (rs : RuleSet) : Input → Prop
  | .command (.use id _ _) => id = Basic.attack.id ∨
      ∀ spec, rs.action? id = some spec → ∀ i ∈ spec.body, quietOp i.op = true
  | .legend id _ _ => ∀ spec, rs.action? id = some spec → ∀ i ∈ spec.body, quietOp i.op = true
  | _ => True

private theorem quiet_instructions {spec : ActionSpec}
    (h : ∀ i ∈ spec.body, quietOp i.op = true) : ∀ i ∈ spec.instructions, quietOp i.op = true := by
  intro i hi
  rcases List.mem_append.mp hi with hi | hi
  · obtain ⟨k, _, rfl⟩ := List.mem_map.mp hi
    rfl
  · exact h i hi

/-- Attacks the creature can still make: what it owes, and a full Attack action for
every action it has. -/
def left (rs : RuleSet) (c : Creature) : Nat :=
  c.budget.actions * (1 + rs.extraAttacks c) + c.budget.attacksLeft

/-- 1 for a command that makes an attack of an Attack action. -/
def isAttack : Input → Nat
  | .command (.use id _ _) =>
    if id = Basic.attack.id ∨ id = Basic.attackAgain.id then 1 else 0
  | _ => 0

theorem quiet_keeps (n m : Nat) :
    Keeps Quiet fun c => c.budget.actions ≤ n ∧ c.budget.attacksLeft ≤ m :=
  ((counter_keeps .action n).mono (fun _ _ h => by simp_all [Quiet, quietOp, NoGain]) fun _ op h => by cases op <;> first | rfl | cases h).and
    ((counter_keeps .attack m).mono (fun _ _ h => by simp_all [Quiet, quietOp, NoGain]) fun _ op h => by cases op <;> first | rfl | cases h)

/-- Paying never adds an attack, and an owed attack costs one. -/
theorem paid_left (hspec₂ : rs.action? Basic.attackAgain.id = some Basic.attackAgain)
    {i : Input} (hs : step rs s i = .ok s') (hw : s.winner = none)
    (hi : ∀ ts fs, i ≠ .command (.use Basic.attack.id ts fs)) {a : CreatureId} (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) :
    ∃ d, (s.paid rs i).creature? a = some d ∧ d.features = c.features ∧
      left rs d + isAttack i ≤ left rs c := by
  have pay : ∀ x (p : Cost), ∃ d, (s.updateCreature x (Creature.pay p)).creature? a = some d ∧
      d.features = c.features ∧ left rs d ≤ left rs c := by
    intro x p
    obtain ⟨d, hd, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := State.updateCreature_cases hc x (Creature.pay p)
    · refine ⟨_, hd, rfl, Nat.add_le_add (Nat.mul_le_mul_right _ ?_) ?_⟩ <;> exact Nat.sub_le ..
    · exact ⟨_, hd, rfl, Nat.le_refl _⟩
  have same : isAttack i = 0 → s.paid rs i = s → ∃ d, (s.paid rs i).creature? a = some d ∧
      d.features = c.features ∧ left rs d + isAttack i ≤ left rs c := fun h₀ h =>
    ⟨c, by rw [h]; exact hc, rfl, by omega⟩
  cases (step_ok_iff hw).mp hs with
  | endTurn | decline | volley | pass => exact same rfl rfl
  | legend hole _ _ hspec => simpa [State.paid, hole, hspec, isAttack] using pay _ _
  | react hole _ => simpa [State.paid, hole, isAttack] using pay _ _
  | roll hole hn ok =>
    cases i with
    | react => exact same rfl (by simp [State.paid, hole])
    | command | legend => revert ok; cases ‹Need› <;> simp [Need.reject]
    | _ => exact same rfl rfl
  | @use a' actor id targets chosen spec ts fs hole ha' hc' hspec _ pays =>
    cases ha.symm.trans ha'; cases hc.symm.trans hc'
    have hne : id ≠ Basic.attack.id := fun h => hi targets fs (h ▸ rfl)
    simp only [State.paid, hspec, ha]
    by_cases hid : id = Basic.attackAgain.id
    · subst hid
      cases hspec₂.symm.trans hspec
      refine ⟨_, State.updateCreature_read hc _, rfl, ?_⟩
      have h₁ : (c.pay (Basic.attackAgain.price fs)).budget.actions = c.budget.actions := (pay_exact pays).1
      have h₄ : (c.pay (Basic.attackAgain.price fs)).budget.attacksLeft + 1 = c.budget.attacksLeft :=
        (pay_exact pays).2.2.2.1
      have h₂ : isAttack (.command (.use Basic.attackAgain.id targets fs)) = 1 := rfl
      have h₃ : rs.extraAttacks (c.pay (Basic.attackAgain.price fs)) = rs.extraAttacks c := rfl
      rw [show Basic.attackAgain.upfront fs = Basic.attackAgain.price fs from rfl]
      unfold left; rw [h₁, h₂, h₃]; omega
    · simpa [isAttack, hne, hid] using pay a (spec.upfront fs)

/-- One accepted input within a turn: an attack uses one up, nothing adds one. -/
theorem step_left {i : Input} (hrs : rs.WF) (hr : s.Ready rs) (hs : step rs s i = .ok s')
    (hsame : s.SameTurn s') (hreact : Reacts rs Quiet)
    (hspec₁ : rs.action? Basic.attack.id = some Basic.attack)
    (hspec₂ : rs.action? Basic.attackAgain.id = some Basic.attackAgain)
    (hq : Pending rs Quiet s) (hi : QuietInput rs i)
    {a : CreatureId} (ha : s.actorId? = some a) (hc : s.creature? a = some c) :
    ∃ d, s'.creature? a = some d ∧ left rs d + isAttack i ≤ left rs c ∧
      s'.actorId? = some a ∧ Pending rs Quiet s' := by
  obtain ⟨_, hw, _, hacc⟩ := hr.accepted hs
  have hev := step_evolves hrs hr hs
  have hactor : s'.actorId? = some a := (step_actor hrs hr hs hsame).trans ha
  obtain ⟨d, hd, hdc⟩ := hev.creature hc
  have hext : ∀ {x : Creature}, x.features = c.features → rs.extraAttacks x = rs.extraAttacks c :=
    fun h => by simp [RuleSet.extraAttacks, h]
  by_cases hatt : ∃ ts fs, i = .command (.use Basic.attack.id ts fs)
  · obtain ⟨targets, fs, rfl⟩ := hatt
    cases hacc with
    | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]
    | @use a' actor _ _ chosen spec ts _ hole ha' hc' hspec _ pays aim ok suits valid =>
      cases ha.symm.trans ha'; cases hc.symm.trans hc'; cases hspec₁.symm.trans hspec
      obtain rfl : ts = chosen := valid.trans (s.aimed_mundane rfl)
      clear valid
      have hact : 0 < c.budget.actions := (canPay_iff.mp pays).actions
      obtain ⟨t, rfl, hne, rfl⟩ : ∃ t, targets = [t] ∧ a ≠ t ∧ ts = [t] := by
        simp only [Basic.attack, Targeting.resolve] at aim
        split at aim
        · rename_i h
          cases aim
          match targets, h with
          | [t], h => exact ⟨t, rfl, by simp_all, rfl⟩
          | [], h => exact absurd rfl h.1
          | _ :: _ :: _, h => simp at h
        · cases aim
      obtain ⟨x, hx, hxl, hfs⟩ := State.badTarget_none ok t (by simp)
      obtain ⟨q, c', hstep, hstack, hq₁, hal, hac⟩ :=
        attack_owes ⟨hr, hw, hole, ha, hc⟩ hspec₁ hact hne hx (by intro hx; simp [Basic.attack, Targeting.admits, hx] at hxl)
          (canPay_iff.mp pays).free hfs (canPay_iff.mp pays).suited (by simpa using suits)
      cases hstep.symm.trans hs
      cases hd.symm.trans hq₁
      refine ⟨_, hq₁, ?_, hactor, fun f hf => ?_⟩
      · have : isAttack (.command (.use Basic.attack.id [t] fs)) = 1 := rfl
        unfold left; rw [this, hext hdc.features, hac, hal]
        obtain ⟨n, hn⟩ : ∃ n, c.budget.actions = n + 1 := ⟨c.budget.actions - 1, by omega⟩
        rw [hn, Nat.add_sub_cancel, Nat.succ_mul]; omega
      · rw [hstack] at hf; cases List.mem_singleton.mp hf
        exact (by decide : ∀ i ∈ Basic.attackAgain.body, quietOp i.op = true)
  · obtain ⟨p, hp, hpf, hpl⟩ := paid_left hspec₂ hs hw (fun ts fs h => hatt ⟨ts, fs, h⟩) ha hc
    have hst : Starts rs s Quiet i := by
      intro id ts fs spec _ hin hspec _
      unfold Input.action? at hin; split at hin <;> cases hin
      · exact quiet_instructions (hi.resolve_left (fun h => hatt ⟨ts, fs, by rw [h]⟩) spec hspec)
      · exact quiet_instructions (hi spec hspec)
    obtain ⟨h₁, h₂⟩ := step_keeps (quiet_keeps p.budget.actions p.budget.attacksLeft) hreact hr hs
      hsame hst hq (.inl (State.lt_of_creature hc)) (fun x hx => by cases hp.symm.trans hx; exact ⟨Nat.le_refl _, Nat.le_refl _⟩)
    obtain ⟨hx, hy⟩ := h₁ d hd
    refine ⟨d, hd, Nat.le_trans (Nat.add_le_add_right ?_ _) hpl, hactor, h₂⟩
    unfold left; rw [hext hdc.features, hext hpf]
    exact Nat.add_le_add (Nat.mul_le_mul_right _ hx) hy

/-- In one turn, a creature makes at most `k × (1 + extra) + owed` attacks, where
`k` is the actions it has, however reactions and dice fall. -/
theorem attacks_in_turn (hrs : rs.WF) {is : List Input} (hr : s.Ready rs)
    (hrun : run rs s is = .ok s') (hsame : s.SameTurn s')
    (hreact : Reacts rs Quiet)
    (hspec₁ : rs.action? Basic.attack.id = some Basic.attack)
    (hspec₂ : rs.action? Basic.attackAgain.id = some Basic.attackAgain)
    (hq : Pending rs Quiet s) (hi : ∀ i ∈ is, QuietInput rs i)
    {a : CreatureId} (ha : s.actorId? = some a) (hc : s.creature? a = some c) :
    (is.map isAttack).sum ≤ c.budget.actions * (1 + rs.extraAttacks c) + c.budget.attacksLeft := by
  show _ ≤ left rs c
  induction is generalizing s c with
  | nil => exact Nat.zero_le _
  | cons i is ih =>
    obtain ⟨m, hm, hrun'⟩ := run_cons_ok.mp hrun
    have hready := step_ready hrs hr hm
    have htail : m.TurnBefore s' ∨ m.SameTurn s' :=
      (run_fuel hrs hready hrun').imp id And.left
    have hfirst : s.SameTurn m := by
      rcases step_fuel hrs hr hm with ⟨h, _⟩ | ⟨h, _⟩
      · exact h
      · have := h.trans htail
        have := hsame.1; have := hsame.2
        unfold State.TurnBefore at *; omega
    have hrest : m.SameTurn s' :=
      ⟨hsame.1.trans hfirst.1.symm, hsame.2.trans hfirst.2.symm⟩
    obtain ⟨d, hd, hle, ha', hq'⟩ := step_left hrs hr hm hfirst hreact hspec₁ hspec₂ hq
      (hi i (by simp)) ha hc
    have := ih hready hrun' hrest hq' (fun j hj => hi j (by simp [hj])) ha' hd
    simp only [List.map_cons, List.sum_cons]; omega

/-- A fresh turn with Extra Attack: at most two attacks for each of `k` actions. -/
theorem two_per_action (hrs : rs.WF) {is : List Input} (hr : s.Ready rs)
    (hrun : run rs s is = .ok s') (hsame : s.SameTurn s')
    (hreact : Reacts rs Quiet)
    (hspec₁ : rs.action? Basic.attack.id = some Basic.attack)
    (hspec₂ : rs.action? Basic.attackAgain.id = some Basic.attackAgain)
    (hq : Pending rs Quiet s) (hi : ∀ i ∈ is, QuietInput rs i)
    {a : CreatureId} (ha : s.actorId? = some a) (hc : s.creature? a = some c)
    (h1 : rs.extraAttacks c = 1) (h0 : c.budget.attacksLeft = 0) {k : Nat}
    (hk : c.budget.actions = k) : (is.map isAttack).sum ≤ 2 * k := by
  have := attacks_in_turn hrs hr hrun hsame hreact hspec₁ hspec₂ hq hi ha hc
  rw [h1, h0, hk] at this; omega

/-! ## Each attack meets the defender's modifiers and reactions afresh -/

/-- Whatever does not end when its bearer is attacked is still there for the next
attack: Shield, Dodge and any such effect. -/
theorem defence_stays {ctx : Ctx} {via : AttackVia} {g : Guard} {a : Creature}
    {first : D20} {second : Option D20} {extra : Int} {e : EffectInstance}
    (ha : s.creature? ctx.source = some a) (hd : s.creature? ctx.target = some d)
    (hne : ctx.target ≠ ctx.source) (he : e ∈ d.effects) (hk : .attacked ∉ e.kind.endsOn)
    (hk' : .attackedBySource ∉ e.kind.endsOn) (hk'' : ∀ x, .attackedBy x ∉ e.kind.endsOn) :
    ∃ d', (resolve rs s ctx { op := .attackRoll via, guard := g }
      (.d20 first second extra)).1.creature? ctx.target = some d' ∧ e ∈ d'.effects := by
  refine ⟨(d.endOn .attacked).endOn (.attackedBy ctx.source), ?_, ?_⟩
  · simp only [resolve, ha, hd]
    refine State.updateCreature_read ?_ fun d => (d.endOn .attacked).endOn (.attackedBy ctx.source)
    rwa [State.updateCreature_ne _ _ _ hne]
  · simp [Creature.endOn, he, hk, hk', hk'']

/-- Dodge hampers every one of the attacks, not only the first. -/
theorem dodge_hampers_each {a : Creature} {e : EffectInstance} (he : e ∈ d.effects)
    (hk : e.kind = Dodge.effect) (hb : Dodge.benefits d = true) : rs.attackMode a d ≠ .advantage :=
  (Dodge.attackers_hampered he hk hb).1

end Dnd.ExtraAttack
