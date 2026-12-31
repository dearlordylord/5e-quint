import Dnd.Step
import Dnd.WellFormed

/-!
# What the interpreter can change

Whatever a rule set says, one operation is at most one change of Hit Points
followed by changes to budgets, resources and effects, and by summoned creatures that
leave (`Fades`). Automatic operations also let creatures join (`Shifts`). `HpChange`,
`SameBody` and these say this once. Later files use these facts and do not unfold the interpreter.
-/

namespace Dnd

/-- Equal except for `budget`, `resources`, `effects` and `marks`. -/
def Creature.SameBody (c d : Creature) : Prop :=
  { c with budget := d.budget, resources := d.resources, effects := d.effects, marks := d.marks } = d

namespace Creature.SameBody
variable {c d e : Creature}

theorem refl (c : Creature) : c.SameBody c := rfl
theorem trans (h : c.SameBody d) (k : d.SameBody e) : c.SameBody e := by
  unfold SameBody at *; rw [← k, ← h]
theorem team (h : c.SameBody d) : d.team = c.team := by rw [← h]
theorem life (h : c.SameBody d) : d.life = c.life := by rw [← h]
theorem hp (h : c.SameBody d) : d.hp = c.hp := by rw [← h]
theorem bond (h : c.SameBody d) : d.bond = c.bond := by rw [← h]
theorem vanish (h : c.SameBody d) : c.vanish.SameBody d.vanish := by rw [← h]; rfl
theorem wf (h : c.SameBody d) (hc : c.WF) : d.WF := by
  rw [← h]
  exact { level_pos := hc.level_pos, maxHp_pos := hc.maxHp_pos, hp_le := hc.hp_le,
          alive_iff := hc.alive_iff, weapon_dice := hc.weapon_dice, natural_wf := hc.natural_wf }

end Creature.SameBody

theorem Creature.vanish_wf {c : Creature} (h : c.WF) : c.vanish.WF :=
  { level_pos := h.level_pos, hp_le := Nat.zero_le _, natural_wf := by intro o ho; cases ho
    alive_iff := by simp [vanish]
    maxHp_pos := by
      simp only [vanish, wear, own]
      cases hn : c.natural with
      | none => exact h.maxHp_pos
      | some o => exact Nat.lt_of_lt_of_le (h.natural_wf o hn).hp_pos (h.natural_wf o hn).hp_le
    weapon_dice := by
      simp only [vanish, wear, own]
      cases hn : c.natural with
      | none => exact h.weapon_dice
      | some o => exact (h.natural_wf o hn).weapon_dice }

/-- `d` is `c` after automatic operations. It may have another shape, but its own stat block is
as it was, and it is as alive as it was, unless it was summoned and has left. -/
structure Creature.Fades (c d : Creature) : Prop where
  team : d.team = c.team
  level : d.level = c.level
  features : d.features = c.features
  diesAtZero : d.diesAtZero = c.diesAtZero
  bond : d.bond = c.bond
  own : d.own.stats = c.own.stats
  wf : c.WF → d.WF
  fate : (d.life = c.life ∧ d.own.hp = c.own.hp) ∨
    (c.bond.isSome = true ∧ d.life = .dead ∧ d.own.hp = 0)

theorem Creature.SameBody.fades {c d : Creature} (h : c.SameBody d) : c.Fades d := by
  have hw := fun hc => h.wf hc
  rw [← h]; exact ⟨rfl, rfl, rfl, rfl, rfl, rfl, fun hc => h ▸ hw hc, .inl ⟨rfl, rfl⟩⟩

theorem Creature.SameBody.gone {c d : Creature} (hb : c.bond.isSome = true)
    (h : c.vanish.SameBody d) : c.Fades d := by
  have hw := fun hc => h.wf (vanish_wf hc)
  rw [← h]
  refine ⟨rfl, rfl, rfl, rfl, rfl, ?_, fun hc => h ▸ hw hc, .inr ⟨hb, rfl, rfl⟩⟩
  rfl

namespace Creature.Fades
variable {c d e : Creature}

theorem trans (h : c.Fades d) (k : d.Fades e) : c.Fades e where
  team := k.team.trans h.team
  level := k.level.trans h.level
  features := k.features.trans h.features
  diesAtZero := k.diesAtZero.trans h.diesAtZero
  bond := k.bond.trans h.bond
  own := k.own.trans h.own
  wf hc := k.wf (h.wf hc)
  fate := by
    rcases h.fate with ⟨h₁, h₂⟩ | ⟨hb, h₁, h₂⟩ <;> rcases k.fate with ⟨k₁, k₂⟩ | ⟨kb, k₁, k₂⟩
    · exact .inl ⟨k₁.trans h₁, k₂.trans h₂⟩
    · exact .inr ⟨h.bond ▸ kb, k₁, k₂⟩
    · exact .inr ⟨hb, k₁.trans h₁, k₂.trans h₂⟩
    · exact .inr ⟨hb, k₁, k₂⟩
theorem transform (c : Creature) {s : Sheet} (hs : s.WF) : c.Fades (c.transform s) := by
  obtain ⟨h₁, h₂⟩ := c.own_transform s
  refine ⟨?_, ?_, ?_, ?_, ?_, by rw [h₁], fun hc => transform_wf hc hs, .inl ⟨h₂, by rw [h₁]⟩⟩ <;>
    unfold Creature.transform <;> split <;> rfl
theorem revert (c : Creature) : c.Fades c.revert := by
  obtain ⟨h₁, h₂⟩ := c.own_revert
  refine ⟨?_, ?_, ?_, ?_, ?_, by rw [h₁], revert_wf, .inl ⟨h₂, by rw [h₁]⟩⟩ <;>
    unfold Creature.revert <;> repeat' split
  all_goals rfl
theorem down (h : c.Fades d) (hc : c.life ≠ .alive) : d.life ≠ .alive := by
  rcases h.fate with ⟨h, _⟩ | ⟨_, h, _⟩ <;> rw [h]
  · exact hc
  · exact nofun

end Creature.Fades

theorem Creature.SameButBudget.body {c d : Creature} (h : c.SameButBudget d) : c.SameBody d := by
  rw [← h]; rfl

theorem Creature.fall_same (id : CreatureId) (c : Creature) : c.SameBody (c.fall id) := by
  unfold fall; split <;> rfl

theorem Creature.recover_same (m : Mark) (n : Nat) (c : Creature) : c.SameBody (c.recover m n) := by
  unfold recover; split <;> rfl

theorem Creature.jolt_same (n : Nat) (c : Creature) : c.SameBody (c.jolt n) := by
  unfold jolt; split <;> rfl

/-- Same clock and roster size, and every creature keeps its body. -/
structure State.SameBody (s t : State) : Prop where
  order : t.order = s.order
  turn : t.turn = s.turn
  round : t.round = s.round
  length : t.roster.length = s.roster.length
  creature : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧ c.SameBody d

namespace State

section
variable {s t : State}

/-- The other direction of a pointwise relation between rosters of one size. -/
theorem creature_back {R : Creature → Creature → Prop}
    (hl : t.roster.length = s.roster.length)
    (h : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧ R c d)
    {j : CreatureId} {d : Creature} (hd : t.creature? j = some d) :
    ∃ c, s.creature? j = some c ∧ R c d := by
  have hlt : j < s.roster.length := hl ▸ (List.getElem?_eq_some_iff.mp hd).1
  have hc : s.creature? j = some s.roster[j] := List.getElem?_eq_getElem hlt
  obtain ⟨d', hd', hr⟩ := h hc
  cases hd'.symm.trans hd
  exact ⟨_, hc, hr⟩

theorem SameBody.refl (s : State) : s.SameBody s := ⟨rfl, rfl, rfl, rfl, fun h => ⟨_, h, rfl⟩⟩

theorem SameBody.trans {u : State} (h : s.SameBody t) (k : t.SameBody u) : s.SameBody u where
  order := k.order.trans h.order
  turn := k.turn.trans h.turn
  round := k.round.trans h.round
  length := k.length.trans h.length
  creature hc := by
    obtain ⟨d, hd, hcd⟩ := h.creature hc
    obtain ⟨e, he, hde⟩ := k.creature hd
    exact ⟨e, he, hcd.trans hde⟩

theorem SameBody.back (h : s.SameBody t) {j : CreatureId} {d : Creature}
    (hd : t.creature? j = some d) : ∃ c, s.creature? j = some c ∧ c.SameBody d :=
  creature_back h.length h.creature hd

theorem SameBody.teamAlive (h : s.SameBody t) (x : Team) : t.teamAlive x = s.teamAlive x := by
  rw [Bool.eq_iff_iff, teamAlive_iff, teamAlive_iff]
  constructor
  · rintro ⟨id, d, hd, ht, hl⟩
    obtain ⟨c, hc, hb⟩ := h.back hd
    exact ⟨id, c, hc, by rw [← hb.team, ht], by rw [← hb.life, hl]⟩
  · rintro ⟨id, c, hc, ht, hl⟩
    obtain ⟨d, hd, hb⟩ := h.creature hc
    exact ⟨id, d, hd, by rw [hb.team, ht], by rw [hb.life, hl]⟩

theorem SameBody.outcome? (h : s.SameBody t) : t.outcome? = s.outcome? := by
  simp [State.outcome?, h.teamAlive]

theorem SameBody.aliveAt (h : s.SameBody t) (p : Nat) : t.aliveAt p = s.aliveAt p := by
  rw [Bool.eq_iff_iff, aliveAt_iff, aliveAt_iff, h.order]
  constructor
  · rintro ⟨id, d, ho, hd, hl⟩
    obtain ⟨c, hc, hb⟩ := h.back hd
    exact ⟨id, c, ho, hc, by rw [← hb.life, hl]⟩
  · rintro ⟨id, c, ho, hc, hl⟩
    obtain ⟨d, hd, hb⟩ := h.creature hc
    exact ⟨id, d, ho, hd, by rw [hb.life, hl]⟩

theorem SameBody.actsAt (h : s.SameBody t) (p : Nat) : t.actsAt p = s.actsAt p := by
  have key : ∀ {c d : Creature}, c.SameBody d → d.acts = c.acts := fun h => by rw [← h]; rfl
  rw [Bool.eq_iff_iff, actsAt_iff, actsAt_iff, h.order]
  constructor
  · rintro ⟨id, d, ho, hd, hl⟩
    obtain ⟨c, hc, hb⟩ := h.back hd
    exact ⟨id, c, ho, hc, by rw [← key hb, hl]⟩
  · rintro ⟨id, c, ho, hc, hl⟩
    obtain ⟨d, hd, hb⟩ := h.creature hc
    exact ⟨id, d, ho, hd, by rw [key hb, hl]⟩

theorem SameBody.wf (h : s.SameBody t) (hs : s.WF) : t.WF where
  roster_wf d hd := by
    obtain ⟨j, hj⟩ := List.mem_iff_getElem?.mp hd
    obtain ⟨c, hc, hb⟩ := h.back hj
    exact hb.wf (hs.creature hc)
  order_perm := by rw [h.order, h.length]; exact hs.order_perm
  turn_lt := by rw [h.turn, h.order]; exact hs.turn_lt
  roster_ne := by
    have := hs.roster_ne
    rw [← List.length_pos_iff] at this ⊢; rwa [h.length]

theorem SameBody.actorId? (h : s.SameBody t) : t.actorId? = s.actorId? := by
  simp [State.actorId?, h.order, h.turn]

/-- `stack`, `winner` and `ending` are not part of the relation. -/
theorem SameBody.control (h : s.SameBody t) (stack : List Frame) (winner : Option Team)
    (ending : Bool := t.ending) : s.SameBody { t with stack, winner, ending } := ⟨h.order, h.turn, h.round, h.length, h.creature⟩

theorem updateCreature_same (s : State) (id : CreatureId) {f : Creature → Creature}
    (hf : ∀ c : Creature, c.SameBody (f c)) : s.SameBody (s.updateCreature id f) where
  order := rfl
  turn := rfl
  round := rfl
  length := by simp
  creature hc := by
    obtain ⟨d, hd, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := updateCreature_cases hc id f
    · exact ⟨_, hd, hf _⟩
    · exact ⟨_, hd, .refl _⟩

@[simp] theorem mapEffects_length (s : State) (f : List EffectInstance → List EffectInstance) :
    (s.mapEffects f).roster.length = s.roster.length := by simp [mapEffects]

theorem mapEffects_creature? (s : State) (f : List EffectInstance → List EffectInstance)
    (j : CreatureId) :
    (s.mapEffects f).creature? j = (s.creature? j).map fun c => { c with effects := f c.effects } := by
  simp [mapEffects, State.creature?]

theorem mapEffects_same (s : State) (f : List EffectInstance → List EffectInstance) :
    s.SameBody (s.mapEffects f) where
  order := rfl
  turn := rfl
  round := rfl
  length := by simp [mapEffects]
  creature {_ c} hc := ⟨{ c with effects := f c.effects }, by rw [mapEffects_creature?, hc]; rfl, rfl⟩

theorem wipe_creature? (s : State) (ids : List CreatureId) (j : CreatureId) :
    (s.wipe ids).creature? j = (s.creature? j).map fun c =>
      { c with marks := c.marks.filter fun m => m.scope.outlasts (j ∈ ids), budget := c.renewed } := by
  simp [wipe, State.creature?]

theorem wipe_same (s : State) (ids : List CreatureId) : s.SameBody (s.wipe ids) where
  order := rfl
  turn := rfl
  round := rfl
  length := by simp [wipe]
  creature {j c} hc := ⟨{ c with marks := c.marks.filter fun m => m.scope.outlasts (j ∈ ids), budget := c.renewed },
    by rw [wipe_creature?, hc]; rfl, rfl⟩

theorem refresh_creature? (s : State) (ids : List CreatureId) (j : CreatureId) :
    (s.refresh ids).creature? j =
      (s.creature? j).map fun c => if j ∈ ids then c.refreshBudget else c := by
  simp [refresh, State.creature?]

theorem refresh_same (s : State) (ids : List CreatureId) : s.SameBody (s.refresh ids) where
  order := rfl
  turn := rfl
  round := rfl
  length := by simp [refresh]
  creature {j c} hc := ⟨_, by rw [refresh_creature?, hc]; rfl, by split <;> rfl⟩

end

/-! ### Creatures that leave and join -/

/-- Same clock and roster size. Bodies are the same, except for creatures of the team of `id`
that were summoned and have left. -/
structure Drops (s : State) (id : CreatureId) (t : State) : Prop where
  order : t.order = s.order
  turn : t.turn = s.turn
  round : t.round = s.round
  length : t.roster.length = s.roster.length
  creature : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧
    (c.SameBody d ∨ (j ≠ id ∧ c.bond.isSome = true ∧ c.vanish.SameBody d ∧
      ∃ e, s.creature? id = some e ∧ e.team = c.team))

/-- What automatic operations do between two Holes: the current turn stays, creatures may join
after it, summoned ones may leave, and no team loses its last living creature. -/
structure Shifts (s t : State) : Prop where
  order : s.order.Sublist t.order
  turn : t.turn = s.turn
  round : t.round = s.round
  length : s.roster.length ≤ t.roster.length
  actor : s.turn < s.order.length → t.actorId? = s.actorId?
  wf : s.WF → t.WF
  teams : ∀ x, s.teamAlive x = true → t.teamAlive x = true
  creature : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧ c.Fades d

theorem wf_of_creatures {s t : State} (ho : t.order = s.order) (ht : t.turn = s.turn)
    (hl : t.roster.length = s.roster.length)
    (h : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧ (c.WF → d.WF))
    (hs : s.WF) : t.WF where
  roster_wf d hd := by
    obtain ⟨j, hj⟩ := List.mem_iff_getElem?.mp hd
    obtain ⟨c, hc, hb⟩ := creature_back hl h hj
    exact hb (hs.creature hc)
  order_perm := by rw [ho, hl]; exact hs.order_perm
  turn_lt := by rw [ht, ho]; exact hs.turn_lt
  roster_ne := by
    have := hs.roster_ne
    rw [← List.length_pos_iff] at this ⊢; rwa [hl]

section
variable {s t u : State} {id : CreatureId}

theorem SameBody.drops (h : s.SameBody t) (id : CreatureId) : s.Drops id t :=
  ⟨h.order, h.turn, h.round, h.length, fun hc => by
    obtain ⟨d, hd, hb⟩ := h.creature hc; exact ⟨d, hd, .inl hb⟩⟩

theorem Drops.self (h : s.Drops id t) {c : Creature} (hc : s.creature? id = some c) :
    ∃ d, t.creature? id = some d ∧ c.SameBody d := by
  obtain ⟨d, hd, hb | hb⟩ := h.creature hc
  · exact ⟨d, hd, hb⟩
  · exact absurd rfl hb.1

theorem Drops.fades (h : s.Drops id t) {j : CreatureId} {c : Creature}
    (hc : s.creature? j = some c) : ∃ d, t.creature? j = some d ∧ c.Fades d := by
  obtain ⟨d, hd, hb⟩ := h.creature hc
  exact ⟨d, hd, hb.elim (·.fades) fun h => Creature.SameBody.gone h.2.1 h.2.2.1⟩

theorem Drops.trans (h : s.Drops id t) (k : t.Drops id u) : s.Drops id u where
  order := k.order.trans h.order
  turn := k.turn.trans h.turn
  round := k.round.trans h.round
  length := k.length.trans h.length
  creature hc := by
    obtain ⟨d, hd, h₁⟩ := h.creature hc
    obtain ⟨e, he, h₂⟩ := k.creature hd
    refine ⟨e, he, ?_⟩
    rcases h₁ with h₁ | ⟨hj, hb, h₁, hx⟩ <;> rcases h₂ with h₂ | ⟨hj', kb, h₂, y, hy, hyt⟩
    · exact .inl (h₁.trans h₂)
    · obtain ⟨x, hx, hxb⟩ := creature_back h.length h.fades hy
      exact .inr ⟨hj', h₁.bond ▸ kb, h₁.vanish.trans h₂, x, hx, by rw [← hxb.team, hyt, h₁.team]⟩
    · exact .inr ⟨hj, hb, h₁.trans h₂, hx⟩
    · exact .inr ⟨hj, hb, h₁.vanish.trans h₂, hx⟩

theorem Drops.wf (h : s.Drops id t) : s.WF → t.WF :=
  wf_of_creatures h.order h.turn h.length fun hc => by
    obtain ⟨d, hd, hb⟩ := h.fades hc; exact ⟨d, hd, hb.wf⟩

theorem Drops.control (h : s.Drops id t) (stack : List Frame) (winner : Option Team)
    (ending : Bool := t.ending) : s.Drops id { t with stack, winner, ending } :=
  ⟨h.order, h.turn, h.round, h.length, h.creature⟩

/-- A team without `id` loses nobody. -/
theorem Drops.rivals (h : s.Drops id t) {x : Team}
    (hx : ∀ c, s.creature? id = some c → c.team ≠ x) (ha : s.teamAlive x = true) :
    t.teamAlive x = true := by
  obtain ⟨j, c, hc, ht, hl⟩ := teamAlive_iff.mp ha
  obtain ⟨d, hd, hb | ⟨_, _, _, e, he, het⟩⟩ := h.creature hc
  · exact teamAlive_iff.mpr ⟨j, d, hd, hb.team.trans ht, hb.life.trans hl⟩
  · exact absurd (het.trans ht) (hx e he)

/-- While `id` is up itself, its own team loses nobody that counts either. -/
theorem Drops.shifts (h : s.Drops id t) (hl : s.lifeOf id = .alive) : s.Shifts t where
  order := h.order ▸ .refl _
  turn := h.turn
  round := h.round
  length := Nat.le_of_eq h.length.symm
  actor _ := by simp [State.actorId?, h.order, h.turn]
  wf := h.wf
  teams x hx := by
    obtain ⟨c, hc, hcl⟩ : ∃ c, s.creature? id = some c ∧ c.life = .alive := by
      unfold lifeOf at hl; cases hc : s.creature? id <;> simp_all
    by_cases ht : c.team = x
    · obtain ⟨d, hd, hb⟩ := h.self hc
      exact teamAlive_iff.mpr ⟨id, d, hd, hb.team.trans ht, hb.life.trans hcl⟩
    · exact h.rivals (fun c' hc' => by cases hc.symm.trans hc'; exact ht) hx
  creature := h.fades

theorem SameBody.shifts (h : s.SameBody t) : s.Shifts t where
  order := h.order ▸ .refl _
  turn := h.turn
  round := h.round
  length := Nat.le_of_eq h.length.symm
  actor _ := h.actorId?
  wf := h.wf
  teams x hx := (h.teamAlive x).trans hx
  creature hc := by obtain ⟨d, hd, hb⟩ := h.creature hc; exact ⟨d, hd, hb.fades⟩

theorem Shifts.refl (s : State) : s.Shifts s := (SameBody.refl s).shifts

theorem Shifts.trans (h : s.Shifts t) (k : t.Shifts u) : s.Shifts u where
  order := h.order.trans k.order
  turn := k.turn.trans h.turn
  round := k.round.trans h.round
  length := Nat.le_trans h.length k.length
  actor hs := (k.actor (h.turn ▸ Nat.lt_of_lt_of_le hs h.order.length_le)).trans (h.actor hs)
  wf hs := k.wf (h.wf hs)
  teams x hx := k.teams x (h.teams x hx)
  creature hc := by
    obtain ⟨d, hd, h₁⟩ := h.creature hc
    obtain ⟨e, he, h₂⟩ := k.creature hd
    exact ⟨e, he, h₁.trans h₂⟩

theorem Shifts.control (h : s.Shifts t) (stack : List Frame) (winner : Option Team)
    (ending : Bool := t.ending) : s.Shifts { t with stack, winner, ending } :=
  ⟨h.order, h.turn, h.round, h.length, h.actor, fun hs =>
    let k := h.wf hs; ⟨k.roster_wf, k.order_perm, k.turn_lt, k.roster_ne⟩, h.teams, h.creature⟩

theorem Shifts.undecided (h : s.Shifts t) (ho : s.outcome? = none) : t.outcome? = none :=
  let ⟨hp, hf⟩ := outcome?_eq_none.mp ho
  outcome?_eq_none.mpr ⟨h.teams _ hp, h.teams _ hf⟩

/-- Automatic operations do not revive the current actor. -/
theorem Shifts.actor_down (h : s.Shifts t) (hwf : s.WF)
    (hd : s.aliveAt s.turn = false) : t.aliveAt t.turn = false := by
  rw [← Bool.not_eq_true] at hd ⊢
  intro hup
  obtain ⟨a, c, ha, hc⟩ := hwf.actor
  obtain ⟨b, d, hb, hbd, hl⟩ := aliveAt_iff.mp hup
  have hab : b = a := Option.some.inj
    ((show t.actorId? = some b from hb).symm.trans ((h.actor hwf.turn_lt).trans ha))
  subst b
  obtain ⟨e, he, hce⟩ := h.creature hc
  cases he.symm.trans hbd
  exact hce.down (fun hcAlive => hd (aliveAt_iff.mpr ⟨a, c, ha, hc, hcAlive⟩)) hl


theorem dropConcentration_creature? (s : State) (id j : CreatureId) :
    (s.dropConcentration id).creature? j = (s.creature? j).map fun c =>
      if s.leaves id j c then ({ c with effects := s.release id c.effects } : Creature).vanish
      else { c with effects := s.release id c.effects } := by
  simp [dropConcentration, State.creature?]

theorem mem_foldl_unfocus (ids : List CreatureId) (es : List EffectInstance) (e : EffectInstance) :
    e ∈ ids.foldl (fun es x => unfocus x es) es ↔
      e ∈ es ∧ (e.kind.concentration = true → e.source ∉ ids) := by
  induction ids generalizing es with
  | nil => simp
  | cons i ids ih =>
    rw [List.foldl_cons, ih]
    simp only [unfocus, List.mem_filter, List.mem_cons]; grind

/-- Exactly the effects go that `id` concentrates on, or somebody who leaves with it. -/
theorem mem_release {s : State} {id : CreatureId} {es : List EffectInstance} {e : EffectInstance} :
    e ∈ s.release id es ↔
      e ∈ es ∧ (e.kind.concentration = true → e.source ≠ id ∧ e.source ∉ s.leavers id) := by
  unfold release; rw [mem_foldl_unfocus]; simp

/-- `id` itself stays. -/
theorem dropConcentration_self (s : State) (id : CreatureId) : (s.dropConcentration id).creature? id =
    (s.creature? id).map fun c => { c with effects := s.release id c.effects } := by
  rw [dropConcentration_creature?]; simp [leaves]

/-- `id` keeps some of its effects and all the rest. -/
theorem lapse_self (s : State) (id : CreatureId) : ∃ f : List EffectInstance → List EffectInstance,
    (∀ es, ∀ e ∈ f es, e ∈ es) ∧ (s.lapse id).creature? id =
      (s.creature? id).map fun c => { c with effects := f c.effects } := by
  unfold lapse; split
  · exact ⟨_, fun _ _ h => (mem_release.mp h).1, s.dropConcentration_self id⟩
  · exact ⟨_, fun _ _ h => (List.mem_filter.mp h).1, s.mapEffects_creature? _ _⟩

theorem dropConcentration_drops (s : State) (id : CreatureId) :
    s.Drops id (s.dropConcentration id) where
  order := rfl
  turn := rfl
  round := rfl
  length := by simp [dropConcentration]
  creature {j c} hc := by
    refine ⟨_, by rw [dropConcentration_creature?, hc]; rfl, ?_⟩
    dsimp only; split
    · rename_i h
      simp only [leaves, Creature.boundTo, Bool.and_eq_true, bne_iff_ne, Option.any_eq_true,
        beq_iff_eq] at h
      obtain ⟨⟨hj, k, hk, _⟩, e, he, ht⟩ := h
      exact .inr ⟨hj, by simp [hk], rfl, e, he, ht⟩
    · exact .inl rfl

/-- A change of one creature that keeps it as alive as it was. -/
theorem updateCreature_shifts (s : State) (id : CreatureId) {f : Creature → Creature}
    (hf : ∀ c : Creature, c.Fades (f c)) (hl : ∀ c, (f c).life = c.life) :
    s.Shifts (s.updateCreature id f) where
  order := .refl _
  turn := rfl
  round := rfl
  length := by simp
  actor _ := rfl
  wf h := h.updateCreature id fun c hc => (hf c).wf hc
  teams x hx := (teamAlive_updateCreature fun c _ => by rw [(hf c).team, hl]).trans hx
  creature hc := by
    obtain ⟨d, hd, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := updateCreature_cases hc id f
    · exact ⟨_, hd, hf _⟩
    · exact ⟨_, hd, (Creature.SameBody.refl _).fades⟩

theorem lapse_shifts (s : State) (id : CreatureId) : s.Shifts (s.lapse id) := by
  unfold lapse; split
  · exact (s.dropConcentration_drops id).shifts ‹_›
  · exact (s.mapEffects_same _).shifts

theorem dismiss_shifts (s : State) (id j : CreatureId) : s.Shifts (s.dismiss id j) := by
  unfold dismiss; split
  · rename_i c d hc hd
    split
    · rename_i h
      obtain ⟨hl, ht, hj, hb⟩ := h
      refine Shifts.trans (t := s.updateCreature j Creature.vanish) ?_ (mapEffects_same _ _).shifts
      refine Drops.shifts (id := id) ⟨rfl, rfl, rfl, by simp, fun {i x} hx => ?_⟩
        (by simp [lifeOf, hc, hl])
      obtain ⟨y, hy, ⟨rfl, rfl⟩ | ⟨_, rfl⟩⟩ := updateCreature_cases hx j Creature.vanish
      · cases hd.symm.trans hx
        refine ⟨_, hy, .inr ⟨hj, ?_, rfl, c, hc, ht⟩⟩
        unfold Creature.boundTo at hb; cases hk : d.bond <;> simp_all
      · exact ⟨_, hy, .inl rfl⟩
    · exact .refl s
  · exact .refl s

theorem join_creature? (s : State) (c : Creature) {j : CreatureId} (h : j < s.roster.length) :
    (s.join c).creature? j = s.creature? j := by
  simp [join, State.creature?, List.getElem?_append_left h]

/-- The newcomer has the next free number. -/
theorem join_new (s : State) (c : Creature) : (s.join c).creature? s.roster.length = some c := by
  simp [join, State.creature?]

theorem join_order (s : State) (c : Creature) : s.order.Sublist (s.join c).order := by
  unfold join; dsimp only
  conv => lhs; rw [← List.take_append_drop (s.turn + 1) s.order]
  exact (List.Sublist.refl _).append (List.sublist_cons_self ..)

theorem join_shifts (s : State) {c : Creature} (hc : c.WF) : s.Shifts (s.join c) where
  order := s.join_order c
  turn := rfl
  round := rfl
  length := by simp [join]
  actor h := by
    simp only [actorId?, join]
    rw [List.getElem?_append_left (by rw [List.length_take]; omega), List.getElem?_take_of_lt (by omega)]
  wf h :=
    { roster_wf := fun d hd => by
        rcases List.mem_append.mp hd with hd | hd
        · exact h.roster_wf d hd
        · exact List.mem_singleton.mp hd ▸ hc
      order_perm := by
        have := h.order_perm
        simp only [join, List.length_append, List.length_singleton, List.range_succ]
        refine List.perm_middle.trans ?_
        rw [List.take_append_drop]
        exact (this.cons _).trans (List.perm_append_singleton ..).symm
      turn_lt := by have := h.turn_lt; simp only [join, List.length_append, List.length_cons,
        List.length_take, List.length_drop]; omega
      roster_ne := by simp [join] }
  teams x hx := by simp only [teamAlive, join, List.any_append, Bool.or_eq_true] at *; exact .inl hx
  creature {j c} hc := ⟨c, by rw [join_creature? _ _ (List.getElem?_eq_some_iff.mp hc).1, hc],
    (Creature.SameBody.refl c).fades⟩

end

/-- `passTurn` is `advanceTurn` after changes to effects and budgets. -/
theorem passTurn_eq (s : State) :
    ∃ m : State, s.SameBody m ∧ m.stack = s.stack ∧ m.winner = s.winner ∧
      s.passTurn = Dnd.advanceTurn m := by
  unfold passTurn
  split
  · exact ⟨s, .refl s, rfl, rfl, (advanceTurn_of_none ‹_›).symm⟩
  · exact ⟨_, ((s.mapEffects_same _).trans (State.refresh_same _ _)).trans (State.wipe_same _ _), rfl, rfl, rfl⟩

@[simp] theorem passTurn_stack (s : State) : s.passTurn.stack = s.stack := by
  obtain ⟨m, _, h, _, he⟩ := s.passTurn_eq; rw [he, advanceTurn_stack, h]
@[simp] theorem passTurn_winner (s : State) : s.passTurn.winner = s.winner := by
  obtain ⟨m, _, _, h, he⟩ := s.passTurn_eq; rw [he, advanceTurn_winner, h]
@[simp] theorem passTurn_length (s : State) : s.passTurn.roster.length = s.roster.length := by
  obtain ⟨m, h, _, _, he⟩ := s.passTurn_eq; rw [he, advanceTurn_length, h.length]
@[simp] theorem passTurn_order (s : State) : s.passTurn.order = s.order := by
  obtain ⟨m, h, _, _, he⟩ := s.passTurn_eq; rw [he, advanceTurn_order, h.order]

theorem passTurn_creature {s : State} {j : CreatureId} {c : Creature}
    (hc : s.creature? j = some c) : ∃ d, s.passTurn.creature? j = some d ∧ c.SameBody d := by
  obtain ⟨m, h, _, _, he⟩ := s.passTurn_eq
  obtain ⟨d, hd, hcd⟩ := h.creature hc
  obtain ⟨e, he', hde⟩ := advanceTurn_same hd
  exact ⟨e, he ▸ he', hcd.trans hde.body⟩

theorem passTurn_aliveAt (s : State) (p : Nat) : s.passTurn.aliveAt p = s.aliveAt p := by
  obtain ⟨m, h, _, _, he⟩ := s.passTurn_eq; rw [he, advanceTurn_aliveAt, h.aliveAt]

end State

/-- A consequence is about creatures that are there. -/
theorem State.everybody_sub (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (who : Others) :
    (s.everybody ctx r spec who).length ≤ s.roster.length ∧ ∀ t ∈ s.everybody ctx r spec who, t < s.roster.length := by
  unfold everybody; dsimp only
  generalize hl : (List.range s.roster.length).filter _ = l
  have h₁ : l.length ≤ s.roster.length := by
    rw [← hl]; exact Nat.le_trans (List.length_filter_le ..) (Nat.le_of_eq List.length_range)
  have h₂ : ∀ t ∈ l, t < s.roster.length := fun t ht => by
    rw [← hl] at ht; exact List.mem_range.mp (List.mem_filter.mp ht).1
  split
  · exact ⟨by rw [List.length_take]; omega, fun t ht => h₂ t (List.mem_of_mem_take ht)⟩
  · exact ⟨h₁, h₂⟩

/-! ## One change of Hit Points -/

/-- All that an operation can do to a body. -/
inductive HpChange
  | none
  | damage (n : Nat) (crit : Bool) (drain : Nat)
  | heal (n : Nat)
  | deathSave (face : D20) (extra : Int)
  | tempHp (n : Nat)
  | stabilize

def HpChange.apply (c : Creature) : HpChange → Creature
  | .none => c
  | .damage n crit drain => c.wound n crit drain
  | .heal n => Dnd.heal c n
  | .deathSave face extra => c.deathSave face extra
  | .tempHp n => gainTempHp c n
  | .stabilize => c.stabilize

namespace HpChange

theorem wf (x : HpChange) {c : Creature} (h : c.WF) : (x.apply c).WF := by
  cases x
  · exact h
  · exact Creature.drain_wf (Creature.hurt_wf h ..) _
  · exact heal_wf h _
  · exact Creature.deathSave_wf h ..
  · exact gainTempHp_wf h _
  · unfold apply Creature.stabilize; dsimp only; split
    · exact { level_pos := h.level_pos, maxHp_pos := h.maxHp_pos, hp_le := h.hp_le, alive_iff := h.alive_iff
              weapon_dice := h.weapon_dice, natural_wf := h.natural_wf }
    · exact h

theorem kin (x : HpChange) (c : Creature) : c.Kin (x.apply c) := by
  cases x
  · constructor <;> simp [apply]
  · exact (c.kin_hurt ..).trans (Creature.kin_drain ..)
  · exact c.kin_heal _
  · exact c.kin_deathSave ..
  · constructor <;> simp [apply, Creature.own, Creature.sheet, Sheet.stats]
  · unfold apply Creature.stabilize; dsimp only; split <;> constructor <;> simp [Creature.own, Creature.sheet]

theorem team (x : HpChange) (c : Creature) : (x.apply c).team = c.team := (x.kin c).team
theorem bond (x : HpChange) (c : Creature) : (x.apply c).bond = c.bond := (x.kin c).bond
theorem legendaryActions (x : HpChange) (c : Creature) :
    (x.apply c).legendaryActions = c.legendaryActions := (x.kin c).legendaryActions
theorem budget (x : HpChange) (c : Creature) : (x.apply c).budget = c.budget := (x.kin c).budget
theorem resources (x : HpChange) (c : Creature) : (x.apply c).resources = c.resources :=
  (x.kin c).resources
theorem effects (x : HpChange) (c : Creature) : (x.apply c).effects = c.effects := (x.kin c).effects
theorem marks (x : HpChange) (c : Creature) : (x.apply c).marks = c.marks := (x.kin c).marks

end HpChange

/-- Only a damage operation damages, only a heal operation heals. -/
def HpChange.fits : HpChange → Op → Prop
  | .none, _ => True
  | .damage .., .damage .. | .damage .., .saveDamage .. | .damage .., .land _ | .damage .., .fall | .damage .., .sink => True
  | .tempHp _, .gainTempHp .. => True
  | .heal _, .heal .. | .heal _, .drink => True
  | .deathSave .., .deathSave => True
  | .stabilize, .deed .stabilize => True
  | .damage .., .deed x => x.hurts = true
  | .heal _, .deed x => x.mends = true
  | _, _ => False

/-- `t` is `s` after `x` hit creature `id`, up to budgets, resources and effects, and up to
creatures that `id` had summoned. -/
def State.Changed (s : State) (id : CreatureId) (x : HpChange) (t : State) : Prop :=
  (s.updateCreature id fun c => x.apply c).Drops id t

theorem State.Drops.changed {s t : State} {id : CreatureId} (h : s.Drops id t) :
    s.Changed id .none t := by
  have : s.updateCreature id (fun c => HpChange.none.apply c) = s := by
    unfold updateCreature HpChange.apply
    rw [show s.roster.modify id (fun c => c) = s.roster from List.modify_id ..]
  unfold State.Changed; rwa [this]

theorem State.SameBody.changed {s t : State} (h : s.SameBody t) (id : CreatureId) :
    s.Changed id .none t := (h.drops id).changed

theorem State.dealDamage_changed (s : State) (t : CreatureId) (n : Nat)
    (crit : Bool := false) (drain : Nat := 0) :
    s.Changed t (.damage n crit drain) (s.dealDamage t n crit drain) := by
  have h := (s.updateCreature t (·.wound n crit drain)).updateCreature_same t
    (f := Creature.jolt n) fun c => c.jolt_same n
  unfold dealDamage; dsimp only
  split
  · exact h.drops t
  · exact ((((h.trans (updateCreature_same _ _ (f := Creature.endOn .downed) fun _ => rfl)).trans
      (updateCreature_same _ _ fun c => c.fall_same t)).drops t).trans (dropConcentration_drops _ _)).trans ((mapEffects_same _ _).drops t)

/-- A test changes nothing but registers, and the durations that forcing a save renews. -/
theorem attempt_state (rs : RuleSet) (s : State) (ctx : Ctx) (d : Creature) (op : Op) (first : D20)
    (second : Option D20) (extra : Int) :
    ((rs.attempt s ctx d op first second extra).1 = s ∨ (rs.attempt s ctx d op first second extra).1 =
      s.updateCreature ctx.source (·.engage s.actorId? d)) ∧
    (rs.attempt s ctx d op first second extra).2.1.source = ctx.source ∧
    (rs.attempt s ctx d op first second extra).2.1.target = ctx.target ∧
    (rs.attempt s ctx d op first second extra).2.1.attack = ctx.attack ∧
    ((rs.attempt s ctx d op first second extra).2.2 = none ∨
      (rs.attempt s ctx d op first second extra).2.2 = some .saveFailed ∨
      (rs.attempt s ctx d op first second extra).2.2 = some .checkFailed) := by
  unfold RuleSet.attempt; split
  · refine ⟨?_, rfl, rfl, rfl, ?_⟩ <;> dsimp only <;> split <;> (try split) <;> simp
  · exact ⟨.inl rfl, rfl, rfl, rfl, .inl rfl⟩

theorem takes_changed (s : State) (ctx : Ctx) (p : Blow) :
    s.Changed ctx.target (.damage p.taken p.crit p.drain) (s.takes ctx p).1 :=
  s.dealDamage_changed ctx.target p.taken p.crit p.drain

/-- Damage lands, or nothing has happened yet. -/
theorem deal_cases {rs : RuleSet} {s : State} {x : Ctx} {p : Blow} {r : State × Ctx × Option Trigger}
    (h : rs.deal s x p = r) :
    (r.1 = s ∨ ∃ n crit drain, r.1 = s.dealDamage x.target n crit drain) ∧
      (r.2.1.source = x.source ∧ r.2.1.target = x.target ∧ r.2.1.attack = x.attack) ∧
      (r.2.2 = none ∨ r.2.2 = some .damaged ∨ r.2.2 = some .dropped ∨ r.2.2 = some .wouldTake ∨ r.2.2 = some .wouldDrop) := by
  subst h; unfold RuleSet.deal State.takes; split
  · refine ⟨.inl rfl, ⟨rfl, rfl, rfl⟩, ?_⟩
    dsimp only; unfold RuleSet.awaits; repeat' split
    all_goals simp
  · refine ⟨.inr ⟨_, _, _, rfl⟩, ⟨rfl, rfl, rfl⟩, ?_⟩
    dsimp only; repeat' split
    all_goals simp

/-- Who can take something off has been asked, so nobody is asked a second time. -/
theorem deal_asked (rs : RuleSet) (s : State) (x : Ctx) (p : Blow) : (rs.deal s x { p with asked := true }).2.2 ≠ some .wouldTake := by
  unfold RuleSet.deal State.takes RuleSet.awaits RuleSet.softens; simp only [Bool.not_true, Bool.false_and, Bool.false_eq_true, ite_false]
  repeat' split
  all_goals simp

theorem deal_changed {s m : State} {id : CreatureId} (h : m = s ∨ ∃ n crit drain, m = s.dealDamage id n crit drain) :
    ∃ x : HpChange, (x = .none ∨ ∃ n crit drain, x = .damage n crit drain) ∧ s.Changed id x m := by
  rcases h with rfl | ⟨n, crit, drain, rfl⟩
  · exact ⟨.none, .inl rfl, (State.SameBody.refl _).changed _⟩
  · exact ⟨_, .inr ⟨_, _, _, rfl⟩, s.dealDamage_changed id n crit drain⟩

/-- What a deed can do. -/
theorem does_cases (rs : RuleSet) (s : State) (ctx : Ctx) (d : Creature) (x : Deed) :
    ((rs.does s ctx d x).1 = s ∨ (x.hurts = true ∧ ∃ n k, (rs.does s ctx d x).1 = s.dealDamage ctx.target n false k) ∨
      ((rs.does s ctx d x).1 = s.updateCreature ctx.target (Creature.shed (x.sheds ctx d))) ∨
      (x = .stabilize ∧ (rs.does s ctx d x).1 = s.updateCreature ctx.target Creature.stabilize) ∨
      (x.mends = true ∧ ∃ n, (rs.does s ctx d x).1 = s.updateCreature ctx.target (heal · n))) ∧
    ((rs.does s ctx d x).2.1.source = ctx.source ∧ (rs.does s ctx d x).2.1.target = ctx.target ∧
      (rs.does s ctx d x).2.1.attack = ctx.attack) ∧
    ((rs.does s ctx d x).2.2 = none ∨ (x.hurts = true ∧ ((rs.does s ctx d x).2.2 = some .dropped ∨ (rs.does s ctx d x).2.2 = some .damaged)) ∨
      ∃ t, x = .announce t ∧ (rs.does s ctx d x).2.2 = some (.announced t)) := by
  cases x <;> refine ⟨?_, ⟨rfl, rfl, rfl⟩, ?_⟩ <;> first
    | exact .inl rfl
    | exact .inr (.inl ⟨rfl, _, _, rfl⟩)
    | exact .inr (.inr (.inl rfl))
    | exact .inr (.inr (.inr (.inl ⟨rfl, rfl⟩)))
    | exact .inr (.inr (.inr (.inr ⟨rfl, _, rfl⟩)))
    | exact .inr (.inl ⟨rfl, .inl rfl⟩)
    | exact .inr (.inr ⟨_, rfl, rfl⟩)
    | skip
  all_goals dsimp only [RuleSet.does]
  all_goals repeat' split
  all_goals first
    | exact .inl rfl
    | exact .inr (.inl ⟨rfl, .inl rfl⟩)
    | exact .inr (.inl ⟨rfl, .inr rfl⟩)

theorem resolve_changed (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) (input : Input)
    (held : Bool := false) :
    ∃ x : HpChange, x.fits i.op ∧ s.Changed ctx.target x (resolve rs s ctx i input held).1 := by
  unfold resolve
  split
  · exact ⟨.none, trivial, ((s.updateCreature_same _ fun _ => by rfl).trans
      (State.updateCreature_same _ _ fun _ => by rfl)).changed _⟩
  · exact ⟨.none, trivial, (s.updateCreature_same _ fun _ => by rfl).changed _⟩
  iterate 3
    · refine ⟨.none, trivial, ?_⟩
      rcases (attempt_state rs s ctx _ _ _ _ _).1 with h | h <;> rw [h]
      · exact (State.SameBody.refl s).changed _
      · exact (s.updateCreature_same _ fun _ => by rfl).changed _
  · dsimp only; split
    · exact ⟨.none, trivial, (s.updateCreature_same _ fun _ => by rfl).changed _⟩
    · generalize hr : rs.deal s _ _ = r
      obtain ⟨x, hx, h⟩ := deal_changed (deal_cases hr).1
      exact ⟨x, by rcases hx with rfl | ⟨_, _, _, rfl⟩ <;> simp [HpChange.fits, *], State.Drops.trans h
        ((State.updateCreature_same _ _ (f := (·.engage _ _)) fun _ => by rfl).drops _)⟩
  iterate 2
    · dsimp only
      generalize hr : rs.deal s _ _ = r
      obtain ⟨x, hx, h⟩ := deal_changed (deal_cases hr).1
      exact ⟨x, by rcases hx with rfl | ⟨_, _, _, rfl⟩ <;> simp [HpChange.fits, *], h⟩
  · rename_i c d dice bonus least total _ _ _
    exact ⟨.heal (rs.healing ctx c d dice bonus total least), by simp [HpChange.fits, *], (State.SameBody.refl _).drops _⟩
  · rename_i first _ extra _ _ _
    exact ⟨.deathSave _ extra, by simp [HpChange.fits, *], (State.SameBody.refl _).drops _⟩
  · exact ⟨.none, trivial, (s.updateCreature_same _ (Creature.recover_same _ _)).changed _⟩
  · exact ⟨.none, trivial, (State.SameBody.refl s).changed _⟩
  · split
    · generalize hr : rs.deal s _ _ = r
      obtain ⟨x, hx, h⟩ := deal_changed (deal_cases hr).1
      exact ⟨x, by rcases hx with rfl | ⟨_, _, _, rfl⟩ <;> simp [HpChange.fits, *], h⟩
    · exact ⟨.none, trivial, (State.SameBody.refl s).changed _⟩
  · split
    · exact ⟨.damage _ _ _, by simp [HpChange.fits, *], takes_changed s ctx _⟩
    · exact ⟨.none, trivial, (State.SameBody.refl s).changed _⟩
  · exact ⟨.tempHp _, by simp [HpChange.fits, *], (State.SameBody.refl _).drops _⟩
  · exact ⟨.none, trivial, (State.SameBody.refl s).changed _⟩
  · exact ⟨.heal ctx.soaked, by simp [HpChange.fits, *], (State.SameBody.refl _).drops _⟩
  · rename_i d x _ _ _
    rcases (does_cases rs s ctx d x).1 with h | ⟨hh, n, k, h⟩ | h | ⟨rfl, h⟩ | ⟨hm, n, h⟩ <;> rw [h]
    · exact ⟨.none, trivial, (State.SameBody.refl s).changed _⟩
    · exact ⟨.damage n false k, by simp [HpChange.fits, *], s.dealDamage_changed _ _ _ _⟩
    · exact ⟨.none, trivial, (s.updateCreature_same _ fun _ => by rfl).changed _⟩
    · exact ⟨.stabilize, by simp [HpChange.fits, *], (State.SameBody.refl _).drops _⟩
    · exact ⟨.heal n, by simp [HpChange.fits, *], (State.SameBody.refl _).drops _⟩
  · exact ⟨.none, trivial, (State.SameBody.refl s).changed _⟩
  · exact ⟨.none, trivial, (State.SameBody.refl s).changed _⟩

/-- An exchange is about the uses alone. -/
theorem Creature.exchange_uses (r : Resource) (n : Nat) (r' : Resource) (m : Nat) (most : Option Bonus) (c : Creature) :
    ∃ l, c.exchange r n r' m most = { c with resources := l } := by
  unfold exchange; split
  · exact ⟨_, rfl⟩
  · exact ⟨c.resources, rfl⟩

theorem Creature.exchange_same (r : Resource) (n : Nat) (r' : Resource) (m : Nat) (most : Option Bonus) (c : Creature) :
    c.SameBody (c.exchange r n r' m most) := by
  obtain ⟨l, h⟩ := c.exchange_uses r n r' m most
  rw [h]; rfl

theorem State.installSourceEffect_same (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) :
    s.SameBody (s.installSourceEffect a spec fs) := by
  unfold installSourceEffect
  split
  · exact .refl s
  · split
    · exact .refl s
    · exact s.updateCreature_same a (fun _ => rfl)

@[simp] theorem State.installSourceEffect_winner (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) :
    (s.installSourceEffect a spec fs).winner = s.winner := by
  unfold installSourceEffect; split
  · rfl
  · split <;> rfl

@[simp] theorem State.installSourceEffect_ending (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) :
    (s.installSourceEffect a spec fs).ending = s.ending := by
  unfold installSourceEffect; split
  · rfl
  · split <;> rfl

@[simp] theorem State.installSourceEffect_length (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) :
    (s.installSourceEffect a spec fs).roster.length = s.roster.length :=
  (s.installSourceEffect_same a spec fs).length

theorem State.giveEffect_shifts (s : State) (t : CreatureId) (k : EffectKind) (x : CreatureId) (l : Option Nat) :
    s.Shifts (s.giveEffect t k x l) := by
  have h := s.updateCreature_same t (f := (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l)) fun _ => rfl
  unfold giveEffect; split
  · exact (SameBody.refl s).shifts
  dsimp only
  split
  · exact ((h.trans (updateCreature_same _ _ (f := Creature.endOn .incapacitated) fun _ => rfl)).shifts.trans (lapse_shifts _ _)).trans (mapEffects_same _ _).shifts
  · exact h.shifts

@[simp] theorem State.untether_winner (s : State) (id : CreatureId) : (s.untether id).winner = s.winner := rfl
@[simp] theorem State.untether_ending (s : State) (id : CreatureId) : (s.untether id).ending = s.ending := rfl
@[simp] theorem State.untether_length (s : State) (id : CreatureId) : (s.untether id).roster.length = s.roster.length :=
  s.mapEffects_length _

theorem Creature.WF.arrive {c : Creature} (h : c.WF) (x : Team) (id : CreatureId) (k : EffectKind) :
    (c.arrive x id k).WF :=
  { level_pos := h.level_pos, maxHp_pos := h.maxHp_pos, hp_le := h.hp_le
    alive_iff := h.alive_iff, weapon_dice := h.weapon_dice, natural_wf := h.natural_wf }

theorem State.summon_shifts (s : State) (id : CreatureId) {c : Creature} (k : EffectKind)
    (hc : c.WF) : s.Shifts (s.summon id c k) := by
  unfold summon; split
  · split
    · exact s.join_shifts (hc.arrive ..)
    · exact .refl s
  · exact .refl s

@[simp] theorem State.lapse_winner (s : State) (id : CreatureId) : (s.lapse id).winner = s.winner := by
  unfold lapse; split <;> rfl
@[simp] theorem State.lapse_ending (s : State) (id : CreatureId) : (s.lapse id).ending = s.ending := by
  unfold lapse; split <;> rfl
@[simp] theorem State.summon_winner (s : State) (id : CreatureId) (c : Creature) (k : EffectKind) :
    (s.summon id c k).winner = s.winner := by unfold summon; repeat' split
                                              all_goals rfl
@[simp] theorem State.summon_ending (s : State) (id : CreatureId) (c : Creature) (k : EffectKind) :
    (s.summon id c k).ending = s.ending := by unfold summon; repeat' split
                                              all_goals rfl
@[simp] theorem State.dismiss_winner (s : State) (id t : CreatureId) :
    (s.dismiss id t).winner = s.winner := by unfold dismiss; repeat' split
                                             all_goals rfl
@[simp] theorem State.dismiss_ending (s : State) (id t : CreatureId) :
    (s.dismiss id t).ending = s.ending := by unfold dismiss; repeat' split
                                             all_goals rfl

@[simp] theorem State.giveEffect_winner (s : State) (t : CreatureId) (k : EffectKind)
    (x : CreatureId) (l : Option Nat) : (s.giveEffect t k x l).winner = s.winner := by
  unfold giveEffect; split
  · rfl
  dsimp only; split <;> simp

theorem State.reshape_cases (s : State) (id : CreatureId) (x : Sheet) :
    s.reshape id x = s ∨ s.reshape id x = s.updateCreature id (Creature.transform x) := by
  unfold reshape; split <;> simp

@[simp] theorem State.reshape_length (s : State) (id : CreatureId) (x : Sheet) :
    (s.reshape id x).roster.length = s.roster.length := by
  rcases s.reshape_cases id x with h | h <;> rw [h]; simp

@[simp] theorem State.reshape_winner (s : State) (id : CreatureId) (x : Sheet) : (s.reshape id x).winner = s.winner := by
  rcases s.reshape_cases id x with h | h <;> rw [h]; simp

@[simp] theorem State.reshape_ending (s : State) (id : CreatureId) (x : Sheet) : (s.reshape id x).ending = s.ending := by
  rcases s.reshape_cases id x with h | h <;> rw [h]; simp

theorem exec_shifts (rs : RuleSet) (s : State) (ctx : Ctx) {i : Instr} (hi : i.op.diceWF = true) :
    s.Shifts (exec rs s ctx i) := by
  unfold exec
  split
  · exact .refl s
  · dsimp only
    split <;> first
      | exact s.giveEffect_shifts ..
      | exact (s.updateCreature_same _ fun _ => by rfl).shifts
      | exact (s.updateCreature_same _ (Creature.exchange_same _ _ _ _ _)).shifts
      | exact s.lapse_shifts _
      | exact s.dismiss_shifts ..
      | exact .refl s
      | exact s.updateCreature_shifts _ Creature.Fades.revert fun c => c.own_revert.2
      | (rename_i hop
         have hs : Sheet.WF _ := of_decide_eq_true (hop ▸ hi)
         rcases s.reshape_cases ctx.source ‹_› with h | h <;> rw [h]
         · exact .refl s
         · exact s.updateCreature_shifts _ (fun c => .transform c hs) fun c => (c.own_transform _).2)
      | (rename_i hop
         simp only [hop, Op.diceWF, Creature.summonable, Bool.and_eq_true, decide_eq_true_eq] at hi
         exact s.summon_shifts _ _ hi.1.1.1)

@[simp] theorem State.lapse_length (s : State) (id : CreatureId) :
    (s.lapse id).roster.length = s.roster.length := by
  unfold State.lapse; split <;> simp [State.dropConcentration, State.mapEffects]

@[simp] theorem State.giveEffect_length (s : State) (t : CreatureId) (k : EffectKind) (x : CreatureId) (l : Option Nat) :
    (s.giveEffect t k x l).roster.length = s.roster.length := by
  unfold giveEffect; split
  · rfl
  dsimp only
  cases (((s.updateCreature t (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l)).creature? t).any k.incapacitates) <;> simp

theorem exec_length (rs : RuleSet) (s : State) (ctx : Ctx) {i : Instr}
    (hi : ∀ c k, i.op ≠ .summon c k) : (exec rs s ctx i).roster.length = s.roster.length := by
  unfold exec; split
  · rfl
  · dsimp only; split <;> first
      | rfl
      | exact absurd ‹_› (hi _ _)
      | (unfold State.dismiss; repeat' split
         all_goals simp)
      | simp

/-- What needs no assumption about the rules: the clock stays, creatures only
join, and nobody gets up. -/
structure State.Grows (s t : State) : Prop where
  order : s.order.Sublist t.order
  turn : t.turn = s.turn
  round : t.round = s.round
  length : s.roster.length ≤ t.roster.length
  creature : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧
    (c.life ≠ .alive → d.life ≠ .alive)

theorem State.Shifts.grows {s t : State} (h : s.Shifts t) : s.Grows t :=
  ⟨h.order, h.turn, h.round, h.length, fun hc =>
    let ⟨d, hd, hb⟩ := h.creature hc; ⟨d, hd, hb.down⟩⟩

theorem State.Grows.refl (s : State) : s.Grows s := (Shifts.refl s).grows

theorem State.Grows.trans {s t u : State} (h : s.Grows t) (k : t.Grows u) : s.Grows u where
  order := h.order.trans k.order
  turn := k.turn.trans h.turn
  round := k.round.trans h.round
  length := Nat.le_trans h.length k.length
  creature hc := by
    obtain ⟨d, hd, h₁⟩ := h.creature hc
    obtain ⟨e, he, h₂⟩ := k.creature hd
    exact ⟨e, he, fun hl => h₂ (h₁ hl)⟩

theorem State.join_grows (s : State) (c : Creature) : s.Grows (s.join c) where
  order := s.join_order c
  turn := rfl
  round := rfl
  length := by simp [join]
  creature {j c} hc := ⟨c, by rw [join_creature? _ _ (List.getElem?_eq_some_iff.mp hc).1, hc], id⟩

theorem State.updateCreature_grows (s : State) (id : CreatureId) {f : Creature → Creature}
    (hl : ∀ c, (f c).life = c.life) : s.Grows (s.updateCreature id f) where
  order := .refl _
  turn := rfl
  round := rfl
  length := by simp
  creature hc := by
    obtain ⟨d, hd, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := updateCreature_cases hc id f
    · exact ⟨_, hd, by rw [hl]; exact fun h => h⟩
    · exact ⟨_, hd, fun h => h⟩

theorem exec_grows (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) : s.Grows (exec rs s ctx i) := by
  unfold exec
  split
  · exact .refl s
  · dsimp only
    split <;> first
      | exact (s.giveEffect_shifts ..).grows
      | exact (s.updateCreature_same _ fun _ => by rfl).shifts.grows
      | exact (s.updateCreature_same _ (Creature.exchange_same _ _ _ _ _)).shifts.grows
      | exact (s.lapse_shifts _).grows
      | exact (s.dismiss_shifts ..).grows
      | exact .refl s
      | (rcases s.reshape_cases ctx.source ‹_› with h | h <;> rw [h]
         · exact .refl s
         · exact (s.updateCreature_grows _ fun c => (c.own_transform _).2))
      | exact (s.updateCreature_grows _ fun c => c.own_revert.2)
      | (unfold State.summon; repeat' split
         all_goals first | exact s.join_grows _ | exact .refl s)

theorem EffectKind.mayIncapacitate_of {k : EffectKind} {c : Creature}
    (h : k.incapacitates c = true) : k.mayIncapacitate = true := by
  simp only [incapacitates, mayIncapacitate, List.all_eq_true, List.contains_iff_mem, barsOn, tagsOn,
    List.mem_append, List.mem_flatMap, List.mem_filter] at *
  intro x hx
  rcases h x hx with h | ⟨t, ⟨u, ⟨hu, _⟩, ht⟩, hb⟩
  · split at h
    · exact .inl h
    · simp at h
  · exact .inr ⟨t, ⟨u, hu, ht⟩, hb⟩

/-- The operations that let nobody join or leave change no body. -/
theorem exec_same (rs : RuleSet) (s : State) (ctx : Ctx) {i : Instr} (hi : i.op.steady = true) :
    s.SameBody (exec rs s ctx i) := by
  unfold exec
  split
  · exact .refl s
  · dsimp only
    split <;> rename_i hop <;> rw [hop] at hi <;> first
      | (simp [Op.steady] at hi; done)
      | exact s.updateCreature_same _ fun _ => by rfl
      | exact s.updateCreature_same _ (Creature.exchange_same _ _ _ _ _)
      | exact .refl s
      | (have hk := (Bool.not_eq_true' _).mp hi
         have : ∀ o : Option Creature, o.any (EffectKind.incapacitates ‹_›) = false := fun o => by
           rw [← Bool.not_eq_true, Option.any_eq_true]
           rintro ⟨c, _, hc⟩; rw [EffectKind.mayIncapacitate_of hc] at hk; cases hk
         simp only [State.giveEffect, this, Bool.false_eq_true, ite_false]
         repeat' split
         all_goals first | exact .refl s | exact s.updateCreature_same _ fun _ => by rfl)

@[simp] theorem exec_winner (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) :
    (exec rs s ctx i).winner = s.winner := by
  unfold exec; split
  · rfl
  · dsimp only; split <;> first | rfl | exact s.giveEffect_winner .. | simp

@[simp] theorem State.giveEffect_ending (s : State) (t : CreatureId) (k : EffectKind)
    (x : CreatureId) (l : Option Nat) : (s.giveEffect t k x l).ending = s.ending := by
  unfold giveEffect; split
  · rfl
  dsimp only; split <;> simp

@[simp] theorem exec_ending (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) :
    (exec rs s ctx i).ending = s.ending := by
  unfold exec; split
  · rfl
  · dsimp only; split <;> first | rfl | exact s.giveEffect_ending .. | simp

@[simp] theorem State.dealDamage_ending (s : State) (t : CreatureId) (n : Nat)
    (crit : Bool) (drain : Nat) : (s.dealDamage t n crit drain).ending = s.ending := by
  unfold dealDamage; dsimp only; split <;> rfl

@[simp] theorem resolve_ending (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr)
    (input : Input) (held : Bool) : (resolve rs s ctx i input held).1.ending = s.ending := by
  unfold resolve; split <;> first
    | rfl
    | (rcases (attempt_state rs s ctx _ _ _ _ _).1 with h | h <;> rw [h] <;> rfl)
    | (rcases (does_cases rs s ctx _ _).1 with h | ⟨_, _, _, h⟩ | h | ⟨_, h⟩ | ⟨_, _, h⟩ <;> rw [h] <;>
        first | rfl | exact s.dealDamage_ending ..)
    | (dsimp only; generalize hr : rs.deal s _ _ = r
       rcases (deal_cases hr).1 with h | ⟨_, _, _, h⟩ <;> rw [h]; exact s.dealDamage_ending ..)
    | (try dsimp only
       split <;> first
        | rfl | exact s.dealDamage_ending ..
        | (generalize hr : rs.deal s _ _ = r
           rcases (deal_cases hr).1 with h | ⟨_, _, _, h⟩ <;> simp [h]))

@[simp] theorem State.dealDamage_winner (s : State) (t : CreatureId) (n : Nat)
    (crit : Bool) (drain : Nat) : (s.dealDamage t n crit drain).winner = s.winner := by
  unfold dealDamage; dsimp only; split <;> rfl

@[simp] theorem resolve_winner (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr)
    (input : Input) (held : Bool) : (resolve rs s ctx i input held).1.winner = s.winner := by
  unfold resolve; split <;> first
    | rfl
    | (rcases (attempt_state rs s ctx _ _ _ _ _).1 with h | h <;> rw [h] <;> rfl)
    | (rcases (does_cases rs s ctx _ _).1 with h | ⟨_, _, _, h⟩ | h | ⟨_, h⟩ | ⟨_, _, h⟩ <;> rw [h] <;>
        first | rfl | exact s.dealDamage_winner ..)
    | (dsimp only; generalize hr : rs.deal s _ _ = r
       rcases (deal_cases hr).1 with h | ⟨_, _, _, h⟩ <;> rw [h]; exact s.dealDamage_winner ..)
    | (try dsimp only
       split <;> first
        | rfl | exact s.dealDamage_winner ..
        | (generalize hr : rs.deal s _ _ = r
           rcases (deal_cases hr).1 with h | ⟨_, _, _, h⟩ <;> simp [h]))

/-- A procedure never changes hands. -/
theorem resolve_ctx (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) (input : Input)
    (held : Bool := false) : (resolve rs s ctx i input held).2.1.source = ctx.source ∧
      (resolve rs s ctx i input held).2.1.target = ctx.target := by
  unfold resolve; split <;> first
    | exact ⟨rfl, rfl⟩
    | exact ⟨(attempt_state ..).2.1, (attempt_state ..).2.2.1⟩
    | exact ⟨(does_cases ..).2.1.1, (does_cases ..).2.1.2.1⟩
    | (dsimp only; generalize hr : rs.deal s _ _ = r; exact ⟨(deal_cases hr).2.1.1, (deal_cases hr).2.1.2.1⟩)
    | (try dsimp only
       split <;> first
        | exact ⟨rfl, rfl⟩
        | (generalize hr : rs.deal s _ _ = r; exact ⟨(deal_cases hr).2.1.1, (deal_cases hr).2.1.2.1⟩))

/-- What a forced answer puts on the stack: its consequence, or the same procedure for somebody who has put the effect there, with all of
the body or what does not add up. -/
theorem mem_consequences {s : State} {ctx : Ctx} {r : CreatureId} {spec : ReactionSpec} {f : Frame}
    (h : f ∈ consequences s ctx r spec) : f = consequence s ctx r spec ∨ spec.aim.isEach = false ∧
      ∃ x k y z body, spec.onBehalf = some k ∧ x ∈ s.causers r k ∧ x < s.roster.length ∧ consequence s ctx r spec = .proc y spec.body ∧ f = .proc z body ∧
        z.source = x ∧ z.target = y.target ∧ z.attack = none ∧ z.about = some (x, none) ∧
        (body = spec.body ∨ body = spec.body.filter (!·.op.adds)) := by
  have hlt : ∀ {k x}, x ∈ s.causers r k → x < s.roster.length := fun h => List.mem_range.mp (List.mem_filter.mp h).1
  unfold consequences at h
  split at h
  · exact .inl (List.mem_singleton.mp h)
  · exact .inl (List.mem_singleton.mp h)
  · rename_i a b k hk hn
    split at h
    · exact .inl (List.mem_singleton.mp h)
    · obtain ⟨x, hx, rfl⟩ := List.mem_map.mp h
      have hc : ∃ y, consequence s ctx r spec = .proc y spec.body ∧ reaction s ctx r spec ctx.facts.places = .proc y spec.body ∧ y.attack = none := by
        unfold consequence; split
        · exact (hn _ ‹_›).elim
        · exact ⟨_, rfl, rfl, rfl⟩
      obtain ⟨y, hy, hr, hat⟩ := hc
      have hp : ∃ z body, plea s ctx r spec k x = .proc z body ∧ z.source = x ∧ z.target = y.target ∧ z.attack = none ∧
          z.about = some (x, none) ∧ (body = spec.body ∨ body = spec.body.filter (!·.op.adds)) := by
        unfold plea; rw [hr]; dsimp only
        refine ⟨_, _, rfl, rfl, rfl, hat, rfl, ?_⟩
        split
        · exact .inr rfl
        · exact .inl rfl
      obtain ⟨z, body, hp⟩ := hp
      exact .inr ⟨by cases he : spec.aim <;> first | rfl | exact (hn _ he).elim, x, k, y, z, body, hk, hx, hlt hx, hy, hp⟩

/-- Each frame of an answer comes from one rule of one creature. -/
theorem mem_spawn_iff {rs : RuleSet} {s : State} {ctx : Ctx} {t : Trigger} {f : Frame} : f ∈ spawn rs s ctx t ↔
    ∃ r ∈ s.responders ctx.source, ∃ x ∈ rs.reactions, x.trigger = t ∧ eligible rs s ctx r x = true ∧
      (x.forced = true ∧ f ∈ consequences s ctx r x ∨ x.forced = false ∧ f = .offer r x ctx) := by
  simp only [spawn, List.mem_flatMap, List.mem_filter, decide_eq_true_eq]
  constructor
  · rintro ⟨r, hr, x, ⟨hx, ht, he⟩, hf⟩
    refine ⟨r, hr, x, hx, ht, he, ?_⟩
    split at hf
    · exact .inl ⟨‹_›, hf⟩
    · exact .inr ⟨by simp_all, List.mem_singleton.mp hf⟩
  · rintro ⟨r, hr, x, hx, ht, he, h⟩
    refine ⟨r, hr, x, ⟨hx, ht, he⟩, ?_⟩
    rcases h with ⟨hf, h⟩ | ⟨hf, h⟩
    · rw [hf]; exact h
    · rw [hf]; exact List.mem_singleton.mpr h

@[simp] theorem launch_winner (rs : RuleSet) (s : State) (a : CreatureId) (spec : ActionSpec)
    (ts : List CreatureId) (fs : Facts) : (launch rs s a spec ts fs).winner = s.winner := by
  unfold launch; dsimp only; split <;> rfl

@[simp] theorem launch_ending (rs : RuleSet) (s : State) (a : CreatureId) (spec : ActionSpec)
    (ts : List CreatureId) (fs : Facts) : (launch rs s a spec ts fs).ending = s.ending := by
  unfold launch; dsimp only; split <;> rfl

theorem State.Changed.length {s t : State} {id : CreatureId} {x : HpChange}
    (h : s.Changed id x t) : t.roster.length = s.roster.length := by
  rw [Drops.length h, updateCreature_length]

theorem State.Changed.clock {s t : State} {id : CreatureId} {x : HpChange}
    (h : s.Changed id x t) : t.turn = s.turn ∧ t.round = s.round :=
  have h : (s.updateCreature id fun c => x.apply c).Drops id t := h
  ⟨h.turn, h.round⟩

theorem launch_drops (rs : RuleSet) (s : State) (a : CreatureId) (spec : ActionSpec)
    (ts : List CreatureId) (fs : Facts) : s.Drops a (launch rs s a spec ts fs) := by
  have h := s.updateCreature_same a (f := Creature.pay (spec.upfront fs)) fun _ => rfl
  unfold launch; dsimp only
  split
  · exact ((h.drops a).trans (State.dropConcentration_drops _ _)).control _ _
  · exact (h.control _ _).drops a


def Frame.NoJoin : Frame → Prop
  | .proc _ todo => ∀ i ∈ todo, ∀ c k, i.op ≠ .summon c k
  | .cast .. => False
  | _ => True

theorem State.lapse_order (s : State) (id : CreatureId) : (s.lapse id).order = s.order := by
  unfold lapse
  split <;> rfl

theorem State.giveEffect_order (s : State) (t : CreatureId) (k : EffectKind) (x : CreatureId)
    (l : Option Nat) : (s.giveEffect t k x l).order = s.order := by
  unfold giveEffect
  split
  · rfl
  · dsimp only
    split
    · exact State.lapse_order _ _
    · rfl

theorem State.dismiss_order (s : State) (id t : CreatureId) : (s.dismiss id t).order = s.order := by
  unfold dismiss
  repeat' split
  all_goals rfl

theorem exec_order_of_noJoin (rs : RuleSet) (s : State) (ctx : Ctx) {i : Instr}
    (hi : ∀ c k, i.op ≠ .summon c k) : (exec rs s ctx i).order = s.order := by
  unfold exec
  split
  · rfl
  · dsimp only
    split <;> first
      | rfl
      | exact absurd ‹_› (hi _ _)
      | exact State.giveEffect_order ..
      | exact State.lapse_order ..
      | exact State.dismiss_order ..
      | (rcases s.reshape_cases ctx.source ‹_› with h | h <;> rw [h] <;> rfl)

theorem runAuto_order_length_of_noJoin (rs : RuleSet) (todo : List Instr) (ctx : Ctx) (s : State)
    (h : ∀ i ∈ todo, ∀ c k, i.op ≠ .summon c k) :
    (runAuto rs ctx todo s).1.order = s.order ∧
      (runAuto rs ctx todo s).1.roster.length = s.roster.length := by
  induction todo generalizing ctx s with
  | nil => exact ⟨rfl, rfl⟩
  | cons i is ih =>
    unfold runAuto
    split
    · exact ⟨rfl, rfl⟩
    · have ht := ih (ctx.skip i) (exec rs s ctx i) (fun j hj => h j (by simp [hj]))
      exact ⟨ht.1.trans (exec_order_of_noJoin rs s ctx (h i (by simp))),
        ht.2.trans (exec_length rs s ctx (h i (by simp)))⟩

theorem unwind_order_length_of_noJoin (rs : RuleSet) (fs : List Frame) (s : State)
    (h : ∀ f ∈ fs, f.NoJoin) :
    (unwind rs fs s).order = s.order ∧ (unwind rs fs s).roster.length = s.roster.length := by
  induction fs generalizing s with
  | nil => exact ⟨rfl, rfl⟩
  | cons f fs ih =>
    have ih := ih (h := fun g hg => h g (by simp [hg]))
    cases f with
    | offer | volley | window =>
      unfold unwind unwindWith
      split
      · exact ⟨rfl, rfl⟩
      · exact ih s
    | cast a spec ts facts => exact (h (.cast a spec ts facts) (by simp)).elim
    | proc ctx todo =>
      have hr := runAuto_order_length_of_noJoin rs todo ctx s (h (.proc ctx todo) (by simp))
      unfold unwind unwindWith
      split <;> rename_i heq <;> rw [heq] at hr
      · exact ⟨(ih _).1.trans hr.1, (ih _).2.trans hr.2⟩
      · split <;> exact hr

namespace StablePublic

theorem begin_same (s : State) : s.SameBody (begin s) :=
  ((State.mapEffects_same _ _).trans (State.refresh_same _ _)).trans (State.wipe_same _ _)

theorem endBoundary_same (s : State) : s.SameBody (endBoundary s) := State.mapEffects_same _ _

theorem select_wf {s : State} (hs : s.WF) {p : Nat} (hp : p < s.order.length) :
    (select s p).WF := ⟨hs.roster_wf, hs.order_perm, hp, hs.roster_ne⟩

theorem select_later (s : State) (p : Nat) :
    s.round < (select s p).round ∨
      (s.round = (select s p).round ∧ s.turn < (select s p).turn) := by
  unfold select
  split <;> simp_all <;> omega

theorem select_same_body (s : State) (p : Nat) :
    ({ s with turn := p, round := (select s p).round } : State).SameBody (select s p) :=
  (State.SameBody.refl _).control _ _ false

theorem itinerary_perm (s : State) : (itinerary s).Perm (List.range s.order.length) := by
  unfold itinerary
  exact List.perm_append_comm.trans (List.Perm.refl _ |>.trans (by rw [List.take_append_drop]))

theorem itinerary_complete (s : State) (p : Nat) : p ∈ itinerary s ↔ p < s.order.length := by
  rw [(itinerary_perm s).mem_iff, List.mem_range]

theorem itinerary_nodup (s : State) : (itinerary s).Nodup :=
  (itinerary_perm s).nodup_iff.mpr List.nodup_range

theorem itinerary_length (s : State) : (itinerary s).length = s.order.length := by
  simpa using (itinerary_perm s).length_eq

theorem itinerary_ne_nil {s : State} (hs : s.WF) : itinerary s ≠ [] := by
  intro h
  have := itinerary_length s
  rw [h] at this
  have := hs.turn_lt
  simp only [List.length_nil] at *
  omega

theorem scan_prefix (rs : RuleSet) (ps : List Nat) (s : State) :
    (scan rs ps s).attempted.IsPrefix ps := by
  induction ps generalizing s with
  | nil => unfold scan; split <;> exact ⟨[],rfl⟩
  | cons p ps ih =>
    cases hv : visit rs s p with
    | stopped why t => exact ⟨ps, by simp [scan,hv]⟩
    | quiet t =>
      obtain ⟨tail, ht⟩ := ih t
      exact ⟨tail, by simpa [scan,hv] using congrArg (List.cons p) ht⟩

theorem finite_count (rs : RuleSet) (s : State) :
    (scan rs (itinerary s) s).attempted.Nodup ∧
      (scan rs (itinerary s) s).attempted.length ≤ s.order.length := by
  obtain ⟨tail, ht⟩ := scan_prefix rs (itinerary s) s
  have hn := itinerary_nodup s
  rw [← ht, List.nodup_append] at hn
  have hl := congrArg List.length ht
  have hi := (itinerary_perm s).length_eq
  simp only [List.length_append, List.length_range] at hl hi
  exact ⟨hn.1, by omega⟩

end StablePublic


theorem State.aliveAt_false_of_fades {s t : State} (hs : s.WF) (ho : t.order = s.order)
    (hf : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧ c.Fades d)
    (p : Nat) (hd : s.aliveAt p = false) : t.aliveAt p = false := by
  rw [← Bool.not_eq_true] at hd ⊢
  intro hl
  obtain ⟨a, d, ha, htd, hdl⟩ := State.aliveAt_iff.mp hl
  rw [ho] at ha
  have hlt := hs.mem_order.mp (List.mem_of_getElem? ha)
  obtain ⟨c, hc⟩ : ∃ c, s.creature? a = some c := ⟨s.roster[a], List.getElem?_eq_getElem hlt⟩
  obtain ⟨d', hd', hcd⟩ := hf hc
  cases htd.symm.trans hd'
  exact hcd.down (fun hup => hd (State.aliveAt_iff.mpr ⟨a,c,ha,hc,hup⟩)) hdl

end Dnd
