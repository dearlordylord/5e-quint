import Dnd.Run
import Dnd.Creation

/-!
# Starting a battle, and the link to character creation
-/

namespace Dnd

inductive StartError
  | malformedCreature
  /-- There must be one Initiative total per creature, in roster order. -/
  | initiativeCount
  /-- Both teams need a living creature. -/
  | teamNotAlive
  deriving DecidableEq, Repr

namespace Battle

/-- The moment before round 1: the clock stands at the end of a round 0, so that
`advanceTurn` starts round 1 with the first creature that has turns in Initiative order
and gives it a full budget. -/
def seat (roster : List Creature) (totals : List Int) : State :=
  { State.init roster ((List.range roster.length).zip totals) with
    turn := roster.length - 1
    round := 0 }

/-- The first turn. If it is that of a dying creature, its Death Saving Throw is due. -/
def begin (s : State) : State := { advanceTurn s with stack := (advanceTurn s).saveDue }

/-- SRD "Combat Step by Step": roll Initiative, then take turns. -/
def start (roster : List Creature) (totals : List Int) : Except StartError State :=
  if ¬ ∀ c ∈ roster, c.WF then .error .malformedCreature
  else if totals.length ≠ roster.length then .error .initiativeCount
  else if (seat roster totals).outcome? ≠ none then .error .teamNotAlive
  else .ok (begin (seat roster totals))

theorem start_ok_iff {roster : List Creature} {totals : List Int} {s : State} :
    start roster totals = .ok s ↔
      (∀ c ∈ roster, c.WF) ∧ totals.length = roster.length ∧
      (seat roster totals).outcome? = none ∧ s = begin (seat roster totals) := by
  unfold start
  split
  · exact ⟨nofun, fun h => absurd h.1 ‹_›⟩
  · repeat' split
    all_goals simp_all [eq_comm]

theorem seat_undecided {roster : List Creature} {totals : List Int} :
    (seat roster totals).outcome? = none ↔
      ∀ t, ∃ c ∈ roster, c.team = t ∧ c.life = .alive := by
  rw [State.outcome?_eq_none]
  simp only [State.teamAlive, seat, State.init, List.any_eq_true, Bool.and_eq_true, beq_iff_eq]
  exact ⟨fun ⟨hp, hf⟩ t => by cases t <;> assumption, fun h => ⟨h _, h _⟩⟩

theorem seat_wf {roster : List Creature} {totals : List Int} (hne : roster ≠ [])
    (hwf : ∀ c ∈ roster, c.WF) (hlen : totals.length = roster.length) :
    (seat roster totals).WF := by
  have h := State.init_wf (totals := (List.range roster.length).zip totals) hne hwf (by
    rw [List.map_fst_zip (by simp [hlen])])
  refine { roster_wf := hwf, order_perm := h.order_perm, roster_ne := hne, turn_lt := ?_ }
  have := h.order_length
  have := List.length_pos_iff.mpr hne
  simp only [seat, State.init] at *; omega

theorem ne_nil_of_undecided {roster : List Creature}
    (h : ∀ t, ∃ c ∈ roster, c.team = t ∧ c.life = .alive) : roster ≠ [] := by
  obtain ⟨c, hc, _⟩ := h .party
  exact List.ne_nil_of_mem hc

/-- The first command is due, whatever rules will be used, or a Death Saving Throw. -/
theorem start_hole {roster : List Creature} {totals : List Int} {s : State}
    (h : start roster totals = .ok s) : s.stack = s.saveDue ∧ s.winner = none := by
  obtain ⟨_, _, _, rfl⟩ := start_ok_iff.mp h
  exact ⟨rfl, by simp [begin, seat, State.init]⟩

theorem start_ready (rs : RuleSet) {roster : List Creature} {totals : List Int} {s : State}
    (h : start roster totals = .ok s) : s.Ready rs := by
  obtain ⟨_, hwin⟩ := start_hole h
  obtain ⟨hwf, hlen, ho, rfl⟩ := start_ok_iff.mp h
  have hs := seat_wf (ne_nil_of_undecided (seat_undecided.mp ho)) hwf hlen
  obtain ⟨id, c, hc, _, hl⟩ := State.teamAlive_iff.mp (State.outcome?_eq_none.mp ho).1
  obtain ⟨a, d, ha, hd, hdl, _⟩ := advanceTurn_actor hs ⟨id, c, hc, hl⟩
  have hwf' := hs.advanceTurn
  have hlt : a < (begin (seat roster totals)).roster.length := State.lt_of_creature hd
  have hwf'' : (begin (seat roster totals)).WF :=
    ⟨hwf'.roster_wf, hwf'.order_perm, hwf'.turn_lt, hwf'.roster_ne⟩
  have ho' : (begin (seat roster totals)).outcome? = none := (advanceTurn_outcome? _).trans ho
  have hend := advanceTurn_ending (hs.exists_actsAt hc (Creature.acts_of_alive hl))
  have hlife : (advanceTurn (seat roster totals)).lifeOf a = d.life := by simp [State.lifeOf, hd]
  by_cases hdy : d.life = .dying
  · have hst : (begin (seat roster totals)).stack =
        [.proc { source := a, target := a, facts := (advanceTurn (seat roster totals)).heard } [{ op := .deathSave }]] := by
      simp [begin, State.saveDue, ha, hlife, hdy]
    refine .pending ⟨hwf'', ho', by
      rw [hst]; intro f hf; cases List.mem_singleton.mp hf; exact ⟨hlt, hlt, by simp [Op.diceWF]⟩⟩ hwin ?_
    have hd' : (begin (seat roster totals)).creature? a = some d := hd
    simp only [State.AtHole, hst, Frame.need]
    simp [need, hd', RuleSet.holds, hdy, show d.stable = false by simpa [Creature.acts, hdy] using hdl]
  · have hst : (begin (seat roster totals)).stack = [] := by
      simp [begin, State.saveDue, ha, hlife, hdy]
    have hal : d.life = .alive := by simpa [Creature.acts, hdy] using hdl
    refine .pending ⟨hwf'', ho', by rw [hst]; simp⟩ hwin ?_
    unfold State.AtHole; rw [hst]
    exact ⟨hend, State.aliveAt_iff.mpr ⟨a, d, ha, hd, hal⟩⟩

/-- `start` accepts exactly the rosters it should. -/
theorem start_accepts (rs : RuleSet) {roster : List Creature} {totals : List Int}
    (hwf : ∀ c ∈ roster, c.WF) (hlen : totals.length = roster.length)
    (halive : ∀ t, ∃ c ∈ roster, c.team = t ∧ c.life = .alive) :
    ∃ s, start roster totals = .ok s ∧ s.Ready rs ∧ s.stack = s.saveDue ∧ s.winner = none := by
  have h := start_ok_iff.mpr ⟨hwf, hlen, seat_undecided.mpr halive, rfl⟩
  exact ⟨_, h, start_ready rs h, start_hole h⟩

/-- Round 1 starts with the first creature of the Initiative order that has turns. -/
theorem start_first {roster : List Creature} {totals : List Int} {s : State}
    (h : start roster totals = .ok s) :
    s.round = 1 ∧ s.order = mkInitiative ((List.range roster.length).zip totals) ∧
      ∀ q, q < s.turn → s.actsAt q = false := by
  have hs := start_ready {} h
  obtain ⟨hwf, hlen, ho, rfl⟩ := start_ok_iff.mp h
  have hw := seat_wf (ne_nil_of_undecided (seat_undecided.mp ho)) hwf hlen
  obtain ⟨id, c, hc, _, hl⟩ := State.teamAlive_iff.mp (State.outcome?_eq_none.mp ho).1
  have hlt := hw.advanceTurn.turn_lt
  rw [advanceTurn_order, hw.order_length] at hlt
  have hturn : (seat roster totals).turn = roster.length - 1 := rfl
  have hround : (seat roster totals).round = 0 := rfl
  have hroster : (seat roster totals).roster = roster := rfl
  rcases advanceTurn_moves (hw.exists_actsAt hc (Creature.acts_of_alive hl)) with ⟨h, _⟩ | ⟨_, h, _, hq⟩
  · rw [hroster] at hlt; omega
  · refine ⟨show (advanceTurn _).round = 1 by omega, by simp [begin, seat, State.init], fun q hlt => ?_⟩
    rw [← hq q hlt]; exact advanceTurn_actsAt _ q

end Battle

/-! ## 8. Creation meets battle -/

/-- A sheet from creation, at level 1 or raised to level 2. -/
inductive Creation.Made : Creature → Prop
  | created {ch c} (h : create ch = .ok c) : Made c
  | leveled {ch c c' cls r} (h : create ch = .ok c) (hl : levelUp c cls r = .ok c') : Made c'

theorem Creation.Made.combatant {c : Creature} (h : Made c) :
    c.WF ∧ c.team = .party ∧ c.life = .alive := by
  cases h with
  | created h =>
    obtain ⟨ht, _, _, _, hl, _⟩ := create_fresh h
    exact ⟨create_WF h, ht, hl⟩
  | leveled h hl =>
    obtain ⟨ht, _, _, _, ha, _⟩ := create_fresh h
    refine ⟨levelUp_WF hl (create_WF h), ?_⟩
    rw [levelUp_frame hl]; exact ⟨ht, ha⟩

/-- A created character can join any roster of well-formed creatures that has a
living foe. Its own team condition comes for free. -/
theorem made_starts (rs : RuleSet) {roster : List Creature} {totals : List Int} {c : Creature}
    (hc : Creation.Made c) (hmem : c ∈ roster)
    (hrest : ∀ d ∈ roster, Creation.Made d ∨ d.WF)
    (hfoe : ∃ d ∈ roster, d.team = .foes ∧ d.life = .alive)
    (hlen : totals.length = roster.length) :
    ∃ s, Battle.start roster totals = .ok s ∧ s.Ready rs ∧ s.stack = s.saveDue ∧ s.winner = none := by
  refine Battle.start_accepts rs (fun d hd => (hrest d hd).elim (·.combatant.1) id) hlen ?_
  rintro (_ | _)
  · exact ⟨c, hmem, hc.combatant.2⟩
  · exact hfoe

end Dnd
