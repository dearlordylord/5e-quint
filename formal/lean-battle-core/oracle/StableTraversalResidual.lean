import Dnd.Invariant

namespace Dnd.StableTraversalResidual

def deathSaveEligible (c : Creature) : Bool := c.life == .dying && !c.stable

theorem actual_deathSave_eligibility (rs : RuleSet) (s : State) (a : CreatureId)
    (c : Creature) (hc : s.creature? a = some c) :
    (need rs s { source := a, target := a } { op := .deathSave }).isSome =
      deathSaveEligible c := by
  cases hl : c.life <;> cases hs : c.stable <;>
    simp [need, hc, RuleSet.holds, deathSaveEligible, Op.outlives, hl, hs]

theorem sameBody_preserves_life {s t : State} (h : s.SameBody t)
    {a : CreatureId} {c : Creature} (hc : s.creature? a = some c) :
    ∃ d, t.creature? a = some d ∧ d.life = c.life := by
  obtain ⟨d, hd, hb⟩ := h.creature hc
  exact ⟨d, hd, hb.life⟩

def living (team : Team) : Creature :=
  { team, type := .humanoid, level := 1,
    abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 },
    maxHp := 10, hp := 10, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 4, ability := .str, damageType := .bludgeoning } }

def stableActor : Creature :=
  { living .party with hp := 0, life := .dying, deathSaves := { passed := 3 } }

def bond : EffectKind := { id := ⟨9⟩, expiry := .never }
def boundStable : Creature :=
  { stableActor with bond := some ⟨9⟩, effects := [{ kind := bond, source := 2, clock := 2, turnsLeft := 0 }] }
def summonedQuiet : State :=
  { roster := [boundStable, stableActor, living .party, living .foes], order := [0,1,2,3], turn := 0 }
def dismissAtEnd : RuleSet :=
  { reactions := [{ id := ⟨9⟩, magic := .effect, trigger := .turnEnds, role := .allyOfTarget, aim := .target, forced := true, body := [{ op := .dismiss }] }] }


def afterQuietEnd : State :=
  let e := endTurn dismissAtEnd summonedQuiet summonedQuiet.heard
  nextTurn dismissAtEnd (unwind dismissAtEnd e.stack e)

theorem living_wf (team : Team) : (living team).WF := by
  constructor <;> simp [living]
theorem stableActor_wf : stableActor.WF := by
  constructor <;> simp [stableActor, living]
theorem boundStable_wf : boundStable.WF := by
  constructor <;> simp [boundStable, stableActor, living]
theorem summonedQuiet_wf : summonedQuiet.WF := by
  constructor
  · intro c hc
    simp [summonedQuiet] at hc
    rcases hc with rfl | rfl | rfl | rfl
    · exact boundStable_wf
    · exact stableActor_wf
    · exact living_wf _
    · exact living_wf _
  · decide
  · decide
  · decide
theorem dismissAtEnd_wf : dismissAtEnd.WF := by decide
theorem summonedQuiet_undecided : summonedQuiet.outcome? = none := by decide
theorem quiet_end_is_automatic :
    (endTurn dismissAtEnd summonedQuiet).stack ≠ [] ∧
      (unwind dismissAtEnd (endTurn dismissAtEnd summonedQuiet).stack
        (endTurn dismissAtEnd summonedQuiet)).stack = [] := by decide
theorem quiet_end_changes_life :
    summonedQuiet.passTurn.lifeOf 0 = .dying ∧ afterQuietEnd.lifeOf 0 = .dead := by decide
theorem quiet_end_living_frontier :
    afterQuietEnd.aliveAt afterQuietEnd.turn = true ∧
      afterQuietEnd.AtHole dismissAtEnd ∧ afterQuietEnd.outcome? = none := by
  refine ⟨by decide, ?_, by decide⟩
  change false = false ∧ true = true
  exact ⟨rfl, rfl⟩
theorem selected_actor_is_stable : boundStable.stable = true ∧ deathSaveEligible boundStable = false := by decide
theorem quiet_end_same_clock :
    afterQuietEnd.turn = summonedQuiet.passTurn.turn ∧
      afterQuietEnd.round = summonedQuiet.passTurn.round ∧ afterQuietEnd.turn = 2 := by decide
theorem quiet_end_incompatible_sameBody : ¬ summonedQuiet.passTurn.SameBody afterQuietEnd := by
  intro h
  obtain ⟨d, hd, hl⟩ := sameBody_preserves_life h (a := 0) (c := boundStable) (by decide)
  have hc : afterQuietEnd.creature? 0 = some boundStable.vanish := by decide
  rw [hc] at hd
  cases hd
  contradiction
theorem nextTurn_contract_obligation :
    dismissAtEnd.WF ∧ summonedQuiet.WF ∧ summonedQuiet.outcome? = none ∧
    afterQuietEnd.turn = summonedQuiet.passTurn.turn ∧
    afterQuietEnd.round = summonedQuiet.passTurn.round ∧
    ¬ summonedQuiet.passTurn.SameBody afterQuietEnd :=
  ⟨dismissAtEnd_wf, summonedQuiet_wf, summonedQuiet_undecided,
    quiet_end_same_clock.1, quiet_end_same_clock.2.1, quiet_end_incompatible_sameBody⟩

#print axioms actual_deathSave_eligibility
#print axioms nextTurn_contract_obligation
#eval (summonedQuiet.passTurn.turn, afterQuietEnd.turn,
  summonedQuiet.passTurn.lifeOf 0, afterQuietEnd.lifeOf 0)

end Dnd.StableTraversalResidual
