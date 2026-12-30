import Dnd.Roster

/-!
# Turns of dying creatures

Global theorems for every well-formed rule set. What one roll does is
`Creature.deathSave_outcome`, that it comes first in the turn is `nextTurn_save`.
-/

namespace Dnd

variable {rs : RuleSet} {s s' : State} {c d : Creature}

/-- A creature that is dying and not Stable is never passed over: its turn comes in Initiative
order like any other. -/
theorem dying_not_skipped (hwf : s.WF) {p : Nat} (hn : s.nextTurn? = some p) {j : CreatureId}
    (hj : j ∈ s.skipped p) (hc : s.creature? j = some c) :
    c.life = .dead ∨ c.stable = true := by
  have hidle : ∀ q, s.order[q]? = some j → s.actsAt q = false →
      c.life = .dead ∨ c.stable = true := by
    intro q hq h
    have : c.acts = false := by
      rw [← Bool.not_eq_true] at h ⊢
      exact fun ha => h (State.actsAt_iff.mpr ⟨j, c, hq, hc, ha⟩)
    unfold Creature.acts at this
    cases hl : c.life <;> simp_all
  obtain ⟨q, hq, ho⟩ := List.mem_filterMap.mp hj
  have hlt := hwf.turn_lt
  obtain ⟨_, ⟨h₁, h₂⟩ | ⟨h₁, h₂, h₃⟩⟩ := State.nextTurn?_eq_some hn
  · rw [ite_eq_left h₁] at hq
    simp only [List.mem_range'_1] at hq
    exact hidle q ho (h₂ q (by omega) (by omega))
  · rw [ite_eq_right (by omega)] at hq
    simp only [List.mem_append, List.mem_range'_1, List.mem_range] at hq
    rcases hq with hq | hq
    · exact hidle q ho (h₂ q (by omega))
    · exact hidle q ho (h₃ q hq)

/-- The answer to a Death Saving Throw changes nobody else. What is due at the start of the turn
comes after it, for a creature that got up with a 20 as for any other. -/
theorem save_resolved {t : CreatureId} (hc : s.creature? t = some c) {first : D20}
    {second : Option D20} {extra : Int} (held : Bool) :
    resolve rs s { source := t, target := t } { op := .deathSave } (.d20 first second extra) held =
      (s.updateCreature t (·.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra), { source := t, target := t }, some .turnStarts) := by
  simp [resolve, hc]

/-- Extra dice for saves, as from Bless, count. Advantage on it asks for a second d20. -/
theorem save_asked {t : CreatureId} (hc : s.creature? t = some c) :
    need rs s { source := t, target := t } { op := .deathSave } =
      if c.life = .dying ∧ c.stable = false then some (.d20 (rs.contribution c).deathModes.resolve (rs.contribution c).saveDice)
      else none := by
  unfold need; simp only [hc, RuleSet.holds, Bool.true_eq_false]
  cases c.life <;> simp

/-- With no start work and no end frames (including legendary windows), the turn of a dying
creature is one roll. On a 20 it is on its feet and has the command. Otherwise its shared end
phase completes and the turn passes. A real end question instead obeys `implicit_end_waits`. -/
theorem dying_turn (hr : s.Ready rs) (hw : s.winner = none) {t : CreatureId}
    (ha : s.actorId? = some t) (hc : s.creature? t = some c) (hwc : c.WF)
    (hl : c.life = .dying) (hs : c.stable = false) (he : s.ending = false)
    (hstack : s.stack = [.proc { source := t, target := t } [{ op := .deathSave }]])
    (hquiet : ∀ r ∈ rs.reactions, r.trigger ≠ .turnStarts)
    {first : D20} {second : Option D20} {extra : Int}
    (hquietEnd : (endTurn rs
      { s.updateCreature t (·.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra) with stack := [] }
      s.heard).stack = [])
    (hstep : step rs s (.d20 first second extra) = .ok s') :
    ((d20Total (rs.contribution c).deathModes.resolve first second).val = 20 → s'.stack = [] ∧ s'.actorId? = some t ∧
      ∃ d, s'.creature? t = some d ∧ d.life = .alive ∧ d.hp = 1) ∧
    ((d20Total (rs.contribution c).deathModes.resolve first second).val ≠ 20 → s' = (StablePublic.advance rs (endTurn rs
      { s.updateCreature t (·.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra) with
        stack := [] } s.heard)).state) := by
  let u := s.updateCreature t (·.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra)
  have hcu : u.creature? t = some (c.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra) := State.updateCreature_read hc _
  have hout := Creature.deathSave_outcome hwc hl hs (d20Total (rs.contribution c).deathModes.resolve first second) extra
  -- Nobody who counts for the outcome can be lost: the roller was not up.
  have hu : u.outcome? = none := by
    have ho := Ready.undecided hr hw
    obtain ⟨hp, hf⟩ := State.outcome?_eq_none.mp ho
    have keep : ∀ x, s.teamAlive x = true → u.teamAlive x = true := by
      intro x hx
      obtain ⟨j, y, hy, hty, hly⟩ := State.teamAlive_iff.mp hx
      have hj : j ≠ t := by rintro rfl; cases hy.symm.trans hc; rw [hl] at hly; cases hly
      exact State.teamAlive_iff.mpr ⟨j, y, by rwa [State.updateCreature_ne _ _ _ hj], hty, hly⟩
    exact State.outcome?_eq_none.mpr ⟨keep _ hp, keep _ hf⟩
  have hs' : s' = settle rs { u with stack := [.proc { source := t, target := t } []] } := by
    cases (step_ok_iff hw).mp hstep with
    | roll hole _ _ =>
      rw [hstack] at hole; cases hole
      have hq : ∀ u ctx, spawn rs u ctx .turnStarts = [] := fun u ctx => by
        refine List.flatMap_eq_nil_iff.mpr fun r _ => ?_
        rw [List.filter_eq_nil_iff.mpr fun x hx => by simp [hquiet x hx]]; rfl
      simp only [answer, save_resolved hc, spawn?, Option.elim, hq, sway_nil]; rfl
  have hal : u.aliveAt u.turn = true ↔ (c.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra).life = .alive := by
    rw [State.aliveAt_iff]
    constructor
    · rintro ⟨i, y, hi, hy, h⟩
      cases (show u.order[u.turn]? = some t from ha).symm.trans hi
      cases hcu.symm.trans hy; exact h
    · exact fun h => ⟨t, _, ha, hcu, h⟩
  let v : State := { u with stack := [] }
  let e := endTurn rs v s.heard
  have hendEmpty : e.stack = [] := hquietEnd
  have hendUnwind : unwind rs e.stack e = e := by
    rw [hendEmpty]
    change { e with stack := [] } = e
    have erase (q : State) (hq : q.stack = []) : { q with stack := [] } = q := by
      cases q
      cases hq
      rfl
    exact erase e hendEmpty
  have he' : u.ending = false := he
  have heEnd : e.ending = true := rfl
  have hturn : unwindTurn rs { u with stack := [.proc { source := t, target := t } []] } =
      if u.aliveAt u.turn = false then e else v := by
    unfold unwindTurn
    change (if ([] : List Frame) = [] ∧ u.ending = false ∧ u.aliveAt u.turn = false then
      unwind rs e.stack e else v) = _
    simp [he', hendUnwind]
  have hset : settle rs { u with stack := [.proc { source := t, target := t } []] } =
      if u.aliveAt u.turn = false then (StablePublic.advance rs e).state else v := by
    unfold settle
    rw [show ({ u with stack := [.proc { source := t, target := t } []] } : State).outcome? = none from hu]
    dsimp only
    rw [hturn]
    by_cases hd : u.aliveAt u.turn = false
    · simp [hd, hendEmpty, heEnd]
    · have hup : u.aliveAt u.turn = true := by cases hx : u.aliveAt u.turn <;> simp_all
      have hvStack : v.stack = [] := rfl
      have hvEnding : v.ending = false := he'
      have hvAlive : v.aliveAt v.turn = true := hup
      simp [hd, hvStack, hvEnding, hvAlive]
  rw [hs', hset]
  constructor
  · intro h20
    have hup := hout.1.mpr h20
    rw [ite_eq_right (by simp [hal.mpr hup])]
    refine ⟨rfl, ha, _, hcu, hup, ?_⟩
    have h0 : c.hp = 0 := by
      have := hwc.alive_iff; rw [hl] at this; simp at this; omega
    have := hwc.maxHp_pos
    simp only [Creature.deathSave, hl, hs, h20]; simp [heal, hl, h0]; omega
  · intro h20
    have hdown : u.aliveAt u.turn = false := by
      rw [← Bool.not_eq_true]; exact fun h => h20 (hout.1.mp (hal.mp h))
    rw [ite_eq_left hdown]

theorem dying_turn_nextTurn (hrs : rs.WF) (hr : s.Ready rs) (hw : s.winner = none) {t : CreatureId}
    (ha : s.actorId? = some t) (hc : s.creature? t = some c) (hwc : c.WF)
    (hl : c.life = .dying) (hs : c.stable = false) (he : s.ending = false)
    (hstack : s.stack = [.proc { source := t, target := t } [{ op := .deathSave }]])
    (hquiet : ∀ r ∈ rs.reactions, r.trigger ≠ .turnStarts)
    {first : D20} {second : Option D20} {extra : Int}
    (hquietEnd : (endTurn rs
      { s.updateCreature t (·.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra) with stack := [] }
      s.heard).stack = [])
    (hstep : step rs s (.d20 first second extra) = .ok s') {p : Nat}
    (hAdjacent : (endTurn rs
      {s.updateCreature t (·.deathSave
        (d20Total (rs.contribution c).deathModes.resolve first second) extra) with stack := []}
      s.heard).AdjacentTurn p)
    (hActs : (endTurn rs
      {s.updateCreature t (·.deathSave
        (d20Total (rs.contribution c).deathModes.resolve first second) extra) with stack := []}
      s.heard).actsAt p = true) :
    ((d20Total (rs.contribution c).deathModes.resolve first second).val = 20 → s'.stack = [] ∧ s'.actorId? = some t ∧
      ∃ d, s'.creature? t = some d ∧ d.life = .alive ∧ d.hp = 1) ∧
    ((d20Total (rs.contribution c).deathModes.resolve first second).val ≠ 20 → s' = nextTurn rs (endTurn rs
      { s.updateCreature t (·.deathSave (d20Total (rs.contribution c).deathModes.resolve first second) extra) with
        stack := [] } s.heard)) := by
  obtain ⟨h20,hdown⟩ := dying_turn hr hw ha hc hwc hl hs he hstack hquiet hquietEnd hstep
  refine ⟨h20,fun hnot20 => ?_⟩
  let u := s.updateCreature t (·.deathSave
    (d20Total (rs.contribution c).deathModes.resolve first second) extra)
  let e := endTurn rs {u with stack := []} s.heard
  have huwf : u.WF := hr.wf.updateCreature t fun _ h => Creature.deathSave_wf h _ _
  have hewf : e.WF := ⟨huwf.roster_wf,huwf.order_perm,huwf.turn_lt,huwf.roster_ne⟩
  have huo : u.outcome? = none := by
    obtain ⟨hp,hf⟩ := State.outcome?_eq_none.mp (Ready.undecided hr hw)
    have keep : ∀ x, s.teamAlive x = true → u.teamAlive x = true := by
      intro x hx
      obtain ⟨j,y,hy,hty,hly⟩ := State.teamAlive_iff.mp hx
      have hj : j ≠ t := by rintro rfl; cases hy.symm.trans hc; rw [hl] at hly; cases hly
      exact State.teamAlive_iff.mpr ⟨j,y,by rwa [State.updateCreature_ne _ _ _ hj],hty,hly⟩
    exact State.outcome?_eq_none.mpr ⟨keep _ hp,keep _ hf⟩
  have heo : e.outcome? = none := huo
  have hew : e.winner = none := hw
  have hbridge := StablePublic.advance_adjacent hrs hewf heo hquietEnd rfl hew hAdjacent hActs
  exact (hdown hnot20).trans hbridge

/-- SRD "Damage at 0 Hit Points": any damage to a dying creature is a failed save, two from
a Critical Hit, and ends being Stable. The third failure kills. -/
theorem hurt_dying (hl : c.life = .dying) {n : Nat} {crit : Bool}
    (hn : 0 < n) (hsmall : n < c.maxHp) (hhp : c.hp = 0) :
    let k := (if c.stable then 0 else c.deathSaves.failed) + if crit then 2 else 1
    (c.hurt n crit).stable = false ∧ (c.hurt n crit).deathSaves.failed = k ∧
      ((c.hurt n crit).life = .dead ↔ 3 ≤ k) := by
  have h₁ : applyDamage c n = { c with tempHp := c.tempHp - n } := by
    unfold applyDamage overflowDamage; simp only [hl, hhp]
    simp; omega
  have hh : c.hurt n crit = c.harm n crit := by
    rcases c.hurt_cases n crit with ⟨_, _, h, _⟩ | ⟨_, h⟩
    · rw [hl] at h; cases h
    · exact h
  rw [hh]; unfold Creature.harm
  simp only [hl, hn, h₁, Creature.strain, Creature.stable]
  cases crit <;> simp <;> grind

end Dnd
