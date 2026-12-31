import Dnd.Dying

/-!
# Another shape

`Op.transform` swaps the stat block of a creature, Hit Points included, and keeps its own
aside. The theorems say what the swap may not lose, for every well-formed rule set.
-/

namespace Dnd

def Op.shifts : Op → Bool
  | .transform _ => true
  | _ => false

variable {rs : RuleSet} {s s' : State} {c : Creature}

/-- Whatever shapes a creature takes and loses in a battle, its own stat block is the one it
came with, up to Hit Points. In its own shape that is what it has. -/
theorem own_stats_kept (hrs : rs.WF) (h : s.Ready rs) {is : List Input}
    (hr : run rs s is = .ok s') {j : CreatureId} (hc : s.creature? j = some c) :
    ∃ d, s'.creature? j = some d ∧ d.own.stats = c.own.stats ∧
      (c.natural = none → d.natural = none → d.sheet.stats = c.sheet.stats) := by
  obtain ⟨d, hd, hev⟩ := (run_evolves hrs h hr).creature hc
  refine ⟨d, hd, hev.own, fun h₁ h₂ => ?_⟩
  have := hev.own
  simpa [Creature.own, h₁, h₂] using this

/-- No rule changes shapes. `by decide` for a concrete rule set. -/
def RuleSet.NeverShifts (rs : RuleSet) : Prop :=
  (∀ a ∈ rs.actions, ∀ i ∈ a.instructions, i.op.shifts = false) ∧
  (∀ r ∈ rs.reactions, ∀ i ∈ r.body, i.op.shifts = false)

instance (rs : RuleSet) : Decidable rs.NeverShifts := inferInstanceAs (Decidable (_ ∧ _))

private theorem unshifted_keeps :
    Keeps (fun _ op => op.shifts = false) (fun c => c.natural = none) where
  pay _ _ h := h
  hp x c h := by
    cases x with
    | none => exact h
    | damage n crit drain =>
      have hdr : ∀ x : Creature, (x.drain drain).natural = x.natural := fun x => by
        unfold Creature.drain; repeat' split
        all_goals rfl
      rcases c.hurt_cases n crit with ⟨o, hn, _⟩ | ⟨_, he⟩
      · rw [h] at hn; cases hn
      · obtain ⟨_, _, hh, _⟩ := c.harm_eq n crit
        change ((c.hurt n crit).drain drain).natural = none; rw [hdr, he, hh]; simpa using h
    | heal n => simpa [HpChange.apply] using h
    | tempHp n => simpa [HpChange.apply] using h
    | stabilize => change c.stabilize.natural = none; unfold Creature.stabilize; split <;> exact h
    | deathSave face extra =>
      change (c.deathSave face extra).natural = none
      rcases c.deathSave_eq face extra with ⟨hh, _⟩ | ⟨_, _, hh, _⟩ <;> rw [hh]
      · simpa using h
      · exact h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ _ := rfl
  transform _ _ _ ha _ := by cases ha
  revert c h := by unfold Creature.revert; rw [h]; exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ _ _ _ _ _ _ _ h := h
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

/-- Without such a rule the whole stat block, not only the creature's own, stays as it is for the
whole battle: maximum Hit Points before anything was drained, Armor Class, abilities, weapon and the
rest. -/
theorem unshifted_stats (hrs : rs.WF) (hno : rs.NeverShifts) (h : s.Ready rs) (hidle : s.stack = [])
    {is : List Input} (hr : run rs s is = .ok s') {j : CreatureId} (hc : s.creature? j = some c)
    (hn : c.natural = none) :
    ∃ d, s'.creature? j = some d ∧ d.natural = none ∧ d.sheet.stats = c.sheet.stats := by
  obtain ⟨d, hd, _, hst⟩ := own_stats_kept hrs h hr hc
  have := (run_lasts hrs unshifted_keeps (fun r hr i hi _ => hno.2 r hr i hi)
    (fun hb hi => by rw [← hb]; exact hi) (fun a ha i hi _ => hno.1 a ha i hi) h hr
    (.of_idle hidle) (.inl (State.lt_of_creature hc)) (fun x hx => by cases hc.symm.trans hx; exact hn)) d hd
  exact ⟨d, hd, this, hst hn this⟩

/-- Changing shape and back is as if nothing had happened, through however many shapes. -/
theorem revert_transform (hl : c.life = .alive) (hn : c.natural = none) (a b : Sheet) :
    (c.transform a).revert = c ∧ ((c.transform a).transform b).revert = c := by
  cases c; simp only at hl hn; subst hl hn
  exact ⟨rfl, rfl⟩

/-- Damage takes exactly its adjusted amount from all pools together: Temporary Hit Points, the
shape, the creature's own. Nothing is lost or counted twice when a shape breaks. -/
theorem hurt_pool (hw : c.WF) (hl : c.life = .alive) {n : Nat} {crit : Bool}
    (hup : (c.hurt n crit).life = .alive) :
    (c.hurt n crit).pool + n = c.pool := by
  have hlt := (Creature.hurt_alive_iff hw hl n crit).mp hup
  rcases c.hurt_cases n crit with ⟨o, hn, _, hle, he⟩ | ⟨hs, he⟩ <;> rw [he] at hup ⊢
  · simp only [Creature.pool, hn, Creature.lose, Creature.wear, overflowDamage, Option.map_some,
      Option.getD_some, Option.map_none, Option.getD_none] at *
    omega
  · rw [Creature.harm_of_alive hl] at hup ⊢
    have := applyDamage_pool hup
    simp only [Creature.pool, applyDamage_natural]; omega

/-- When the shape has no Hit Points left, the creature has its own stat block again, and only
what the shape did not take goes to its own Hit Points. -/
theorem shape_breaks {o : Sheet} (hn : c.natural = some o) (hl : c.life = .alive) {n : Nat}
    {crit : Bool} (hle : c.tempHp + c.hp ≤ n) :
    let d := c.hurt n crit
    d.natural = none ∧ d.sheet.stats = o.stats ∧
      d.hp = o.hp - (n - c.tempHp - c.hp) := by
  rcases c.hurt_cases n crit with ⟨o', hn', _, _, he⟩ | ⟨hs, _⟩
  · cases hn.symm.trans hn'
    rw [he]; exact ⟨rfl, rfl, rfl⟩
  · rcases hs with hs | hs | hs
    · rw [hn] at hs; cases hs
    · exact absurd hl hs
    · omega

/-- Until then its own Hit Points are safe. -/
theorem shape_shields {o : Sheet} (hn : c.natural = some o) {n : Nat} {crit : Bool}
    (hlt : n < c.tempHp + c.hp) : (c.hurt n crit).natural = some o := by
  rcases c.hurt_cases n crit with ⟨_, _, _, hle, _⟩ | ⟨_, he⟩
  · omega
  · obtain ⟨_, _, h, _⟩ := c.harm_eq n crit
    rw [he, h]; simpa using hn

end Dnd
