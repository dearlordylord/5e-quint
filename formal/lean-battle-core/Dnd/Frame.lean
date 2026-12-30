import Dnd.Invariant

/-!
# What `step` leaves alone, and who gains or loses Hit Points
-/

namespace Dnd

/-! ## 4. Global frame -/

/-- `d` is `c` later in the same battle. Its Hit Points, `life`, `budget`, `resources`, `effects`
and shape may differ. Its own stat block stays (`own`), and one that was summoned and has left stays away (`gone`).
A creature that has died may be alive in `d`. -/
structure Creature.Evolves (c d : Creature) : Prop where
  team : d.team = c.team
  level : d.level = c.level
  features : d.features = c.features
  diesAtZero : d.diesAtZero = c.diesAtZero
  bond : d.bond = c.bond
  own : d.own.stats = c.own.stats
  -- The old definition, for every creature:
  --   dead : c.life = .dead → d.life = .dead
  -- It was too strong for the game. SRD "Revivify": "You touch a creature that has died within the last
  -- minute. That creature revives with 1 Hit Point", see also ASSUMPTIONS.md A126 of production. It is still
  -- true of all damage, healing and Death Saving Throws (`Kin.dead`), of all automatic operations and the
  -- passing of turns (`Fades.dead`), and of a whole run if no rule revives (`gone_for_good`).
  gone : c.bond.isSome = true → c.life = .dead → d.life = .dead

namespace Creature

theorem Evolves.refl (c : Creature) : c.Evolves c := by constructor <;> simp

theorem Evolves.trans {c d e : Creature} (h : c.Evolves d) (k : d.Evolves e) : c.Evolves e := by
  cases h; cases k; constructor <;> simp_all

/-- What happens by itself revives nobody. -/
theorem Fades.dead {c d : Creature} (h : c.Fades d) (hl : c.life = .dead) : d.life = .dead :=
  h.fate.elim (·.1.trans hl) (·.2.1)

/-- The frame has room for SRD "Revivify": whoever was not summoned may be up again with 1 Hit Point. -/
theorem evolves_revived {c : Creature} (hb : c.bond = none) :
    c.Evolves { c with life := .alive, hp := 1, deathSaves := {} } := by
  constructor <;> simp [own, sheet, Sheet.stats, hb]
  cases c.natural <;> simp

theorem Fades.evolves {c d : Creature} (h : c.Fades d) : c.Evolves d where
  team := h.team
  level := h.level
  features := h.features
  diesAtZero := h.diesAtZero
  bond := h.bond
  own := h.own
  gone _ := h.dead

theorem SameBody.evolves {c d : Creature} (h : c.SameBody d) : c.Evolves d := h.fades.evolves

theorem Kin.evolves {c d : Creature} (h : c.Kin d) : c.Evolves d :=
  ⟨h.team, h.level, h.features, h.diesAtZero, h.bond, h.own, fun _ => h.dead⟩

end Creature

/-- Nobody loses its number or its place among the others in the order, creatures may join, and
every creature evolves in place. -/
structure State.Evolves (s s' : State) : Prop where
  length : s.roster.length ≤ s'.roster.length
  order : s.order.Sublist s'.order
  creature : ∀ {j c}, s.creature? j = some c → ∃ d, s'.creature? j = some d ∧ c.Evolves d

namespace State

theorem Evolves.refl (s : State) : s.Evolves s := ⟨Nat.le_refl _, .refl _, fun h => ⟨_, h, .refl _⟩⟩

theorem Evolves.trans {s t u : State} (h : s.Evolves t) (k : t.Evolves u) : s.Evolves u where
  length := Nat.le_trans h.length k.length
  order := h.order.trans k.order
  creature hc := by
    obtain ⟨d, hd, hcd⟩ := h.creature hc
    obtain ⟨e, he, hde⟩ := k.creature hd
    exact ⟨e, he, hcd.trans hde⟩

theorem Shifts.evolves {s t : State} (h : s.Shifts t) : s.Evolves t where
  length := h.length
  order := h.order
  creature hc := by obtain ⟨d, hd, hb⟩ := h.creature hc; exact ⟨d, hd, hb.evolves⟩

theorem SameBody.evolves {s t : State} (h : s.SameBody t) : s.Evolves t := h.shifts.evolves

theorem Drops.evolves {s t : State} {id : CreatureId} (h : s.Drops id t) : s.Evolves t where
  length := Nat.le_of_eq h.length.symm
  order := h.order ▸ .refl _
  creature hc := by obtain ⟨d, hd, hb⟩ := h.fades hc; exact ⟨d, hd, hb.evolves⟩

theorem updateCreature_evolves (s : State) (id : CreatureId) {f : Creature → Creature}
    (hf : ∀ c : Creature, c.Evolves (f c)) : s.Evolves (s.updateCreature id f) where
  length := by simp
  order := .refl _
  creature hc := by
    obtain ⟨d, hd, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := updateCreature_cases hc id f
    · exact ⟨_, hd, hf _⟩
    · exact ⟨_, hd, .refl _⟩

theorem passTurn_evolves (s : State) : s.Evolves s.passTurn where
  length := Nat.le_of_eq s.passTurn_length.symm
  order := s.passTurn_order ▸ .refl _
  creature hc := by obtain ⟨d, hd, hb⟩ := passTurn_creature hc; exact ⟨d, hd, hb.evolves⟩

theorem Changed.evolves {s t : State} {id : CreatureId} {x : HpChange} (h : s.Changed id x t) :
    s.Evolves t :=
  (s.updateCreature_evolves id fun c => by
    cases x
    · exact .refl c
    all_goals exact (HpChange.kin _ c).evolves).trans (Drops.evolves h)

end State

/-- After `settle`, bodies are what they were, unless a summoned creature has left. -/
theorem settle_creature {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length)
    {j : CreatureId} {c : Creature} (hc : s.creature? j = some c) :
    ∃ d, (settle rs s).creature? j = some d ∧ c.Fades d := by
  obtain ⟨_, _, he⟩ | ⟨m, ho, hm, _, _, _, ⟨_, he⟩ | ⟨_, _, he⟩⟩ := settle_cases hrs hwf hf <;> rw [he]
  · exact ⟨c, hc, (Creature.SameBody.refl c).fades⟩
  · exact hm.creature hc
  · obtain ⟨d, hd, hb⟩ := hm.creature hc
    obtain ⟨e, he, hb'⟩ := State.passTurn_creature hd
    obtain ⟨g, hg, hb''⟩ :=
      (nextTurn_spec hrs (hm.wf hwf) (hm.undecided ho)).1.creature he
    exact ⟨g, hg, hb.trans (hb'.trans hb'').fades⟩

theorem settle_evolves {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF)
    (hf : ∀ f ∈ s.stack, f.OK rs s.roster.length) :
    s.Evolves (settle rs s) where
  length := by
    obtain ⟨_, _, he⟩ | ⟨m, ho, hm, _, _, _, ⟨_, he⟩ | ⟨_, _, he⟩⟩ := settle_cases hrs hwf hf <;> rw [he]
    · exact Nat.le_refl _
    · exact hm.length
    · rw [(nextTurn_same hrs m).length, State.passTurn_length]; exact hm.length
  order := by
    obtain ⟨_, _, he⟩ | ⟨m, ho, hm, _, _, _, ⟨_, he⟩ | ⟨_, _, he⟩⟩ := settle_cases hrs hwf hf <;> rw [he]
    · exact .refl _
    · exact hm.order
    · rw [(nextTurn_same hrs m).order, State.passTurn_order]; exact hm.order
  creature hc := by obtain ⟨d, hd, hb⟩ := settle_creature hrs hwf hf hc; exact ⟨d, hd, hb.evolves⟩

theorem State.Ready.accepted {rs : RuleSet} {s s' : State} {i : Input} (h : s.Ready rs)
    (hs : step rs s i = .ok s') : s.Live rs ∧ s.winner = none ∧ s.AtHole rs ∧ Accepts rs s i s' := by
  cases h with
  | finished over => rw [step_finished over] at hs; cases hs
  | pending live open_ hole => exact ⟨live, open_, hole, (step_ok_iff open_).mp hs⟩

/-- Team, level, abilities, maximum HP, base AC, weapon and
the other static fields never change, and whoever was summoned and has left stays away. The roster only grows, and those
already there keep their numbers and their order. -/
theorem step_evolves {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} (h : s.Ready rs)
    (hs : step rs s i = .ok s') : s.Evolves s' := by
  obtain ⟨live, hw, hole, ha⟩ := h.accepted hs
  obtain ⟨_, _, _, rfl, hx, _, hf, _⟩ := accepts_settle hrs live hw hole ha
  exact hx.evolves.trans (settle_evolves hrs (hx.keeps live.wf live.undecided).1 hf)

/-! ## Hit Points change only through damage and healing operations -/

/-- The Hole waits for the dice of `op`, aimed at creature `j`. -/
def State.RollsFor (s : State) (j : CreatureId) (op : Op → Prop) : Prop :=
  ∃ ctx i todo rest, s.stack = .proc ctx (i :: todo) :: rest ∧ j = ctx.target ∧ op i.op

/-- A Death Saving Throw heals on a 20, and some creatures absorb damage. -/
def Op.isHeal : Op → Prop
  | .heal .. | .deathSave | .drink => True
  | .deed x => x.mends = true
  | _ => False
def Op.isDamage : Op → Prop
  | .damage .. | .saveDamage .. | .land _ | .sink | .fall => True
  | .deed x => x.hurts = true
  | _ => False

/-- Everything one accepted input can do to one creature's own Hit Points. They are `hp` unless
it is in another shape. Those of a summoned creature that leaves are 0. -/
theorem step_hp {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input} (h : s.Ready rs)
    (hs : step rs s i = .ok s') {j : CreatureId} {c d : Creature}
    (hc : s.creature? j = some c) (hd : s'.creature? j = some d) :
    d.own.hp = c.own.hp ∨ (c.bond.isSome = true ∧ d.life = .dead ∧ d.own.hp = 0) ∨
      (s.RollsFor j Op.isHeal ∧ c.own.hp ≤ d.own.hp) ∨
      (s.RollsFor j Op.isDamage ∧ d.own.hp ≤ c.own.hp) := by
  obtain ⟨live, hw, hole, ha⟩ := h.accepted hs
  obtain ⟨id, x, m, rfl, hx, _, hf, _, _, hfit⟩ := accepts_settle hrs live hw hole ha
  · obtain ⟨e, he, hcase⟩ := State.updateCreature_cases hc id fun c => x.apply c
    obtain ⟨e', he', hb⟩ := State.Drops.fades hx he
    obtain ⟨e'', he'', hb'⟩ := settle_creature hrs (hx.keeps live.wf live.undecided).1 hf he'
    cases he''.symm.trans hd
    have hbond : e.bond = c.bond := by
      rcases hcase with ⟨_, rfl⟩ | ⟨_, rfl⟩
      · exact x.bond c
      · rfl
    rcases (hb.trans hb').fate with ⟨_, hb⟩ | ⟨hs, hb⟩
    case inr => exact .inr (.inl ⟨hbond ▸ hs, hb⟩)
    rw [hb]
    have hwc := live.wf.creature hc
    rcases hcase with ⟨rfl, rfl⟩ | ⟨_, rfl⟩
    · rcases hfit with rfl | ⟨ctx, op, todo, rest, hst, hid, hop⟩
      · exact .inl rfl
      · cases x with
        | none => exact .inl rfl
        | damage n crit drain =>
          refine .inr (.inr (.inr ⟨⟨ctx, op, todo, rest, hst, hid, ?_⟩,
            Nat.le_trans (Creature.own_hp_drain_le ..) (c.own_hp_hurt_le ..)⟩))
          revert hop; cases op.op <;> (try (rename Deed => x; cases x)) <;> simp [HpChange.fits, Op.isDamage, Deed.hurts]
        | deathSave face extra =>
          refine .inr (.inr (.inl ⟨⟨ctx, op, todo, rest, hst, hid, ?_⟩, ?_⟩))
          · revert hop; cases op.op <;> (try (rename Deed => x; cases x)) <;> simp [HpChange.fits, Op.isHeal, Deed.mends]
          · rcases c.deathSave_eq face extra with ⟨h, _⟩ | ⟨_, _, h, _⟩ <;>
              change c.own.hp ≤ (c.deathSave face extra).own.hp <;> rw [h]
            · exact Creature.own_hp_heal hwc 1
            · exact Nat.le_refl _
        | tempHp n =>
          -- Temporary Hit Points are no Hit Points.
          refine .inl ?_
          change (gainTempHp c n).own.hp = c.own.hp
          unfold gainTempHp; split
          · rfl
          · cases hn : c.natural <;> simp [Creature.own, Creature.sheet, hn]
        | stabilize =>
          refine .inl ?_
          change c.stabilize.own.hp = c.own.hp
          unfold Creature.stabilize; split
          · cases hn : c.natural <;> simp [Creature.own, Creature.sheet, hn]
          · rfl
        | heal n =>
          refine .inr (.inr (.inl ⟨⟨ctx, op, todo, rest, hst, hid, ?_⟩, Creature.own_hp_heal hwc n⟩))
          revert hop; cases op.op <;> (try (rename Deed => x; cases x)) <;> simp [HpChange.fits, Op.isHeal, Deed.mends]
    · exact .inl rfl

theorem hp_gain_only_heal {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input}
    (h : s.Ready rs) (hs : step rs s i = .ok s') {j : CreatureId} {c d : Creature}
    (hc : s.creature? j = some c) (hd : s'.creature? j = some d) (hlt : c.own.hp < d.own.hp) :
    s.RollsFor j Op.isHeal := by
  rcases step_hp hrs h hs hc hd with h' | ⟨_, _, h'⟩ | ⟨h', _⟩ | ⟨_, h'⟩
  · omega
  · omega
  · exact h'
  · omega

theorem hp_loss_only_damage {rs : RuleSet} (hrs : rs.WF) {s s' : State} {i : Input}
    (h : s.Ready rs) (hs : step rs s i = .ok s') {j : CreatureId} {c d : Creature}
    (hc : s.creature? j = some c) (hd : s'.creature? j = some d) (hlt : d.own.hp < c.own.hp) :
    s.RollsFor j Op.isDamage ∨ (c.bond.isSome = true ∧ d.life = .dead) := by
  rcases step_hp hrs h hs hc hd with h' | ⟨h₁, h₂, _⟩ | ⟨_, h'⟩ | ⟨h', _⟩
  · omega
  · exact .inr ⟨h₁, h₂⟩
  · omega
  · exact .inl h'

end Dnd
