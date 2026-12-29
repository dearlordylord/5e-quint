import Dnd.Invariant

namespace Dnd.StableTurnContract

def deathCtx (s : State) (a : CreatureId) : Ctx :=
  { source := a, target := a, facts := s.heard }

theorem stable_life {c : Creature} (hs : c.stable = true) : c.life = .dying := by
  simp [Creature.stable] at hs
  exact hs.1

theorem stable_save_queued {s : State} {a : CreatureId} {c : Creature}
    (ha : s.actorId? = some a) (hc : s.creature? a = some c) (hs : c.stable = true) :
    s.saveDue = [.proc (deathCtx s a) [{ op := .deathSave }]] := by
  simp [State.saveDue, ha, State.lifeOf, hc, stable_life hs, deathCtx]

theorem stable_save_not_needed {rs : RuleSet} {s : State} {a : CreatureId} {c : Creature}
    (hc : s.creature? a = some c) (hs : c.stable = true) :
    need rs s (deathCtx s a) { op := .deathSave } = none := by
  simp [need, deathCtx, hc, RuleSet.holds, hs]

theorem stable_save_skipped {rs : RuleSet} {s : State} {a : CreatureId} {c : Creature}
    (hc : s.creature? a = some c) (hs : c.stable = true) :
    runAuto rs (deathCtx s a) [{ op := .deathSave }] s = (s, deathCtx s a, []) := by
  simp [runAuto, need, deathCtx, hc, RuleSet.holds, hs, exec, Ctx.skip]

theorem stable_start_frames_omit_turnStarts {rs : RuleSet} {s : State}
    {a : CreatureId} {c : Creature} (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) (hs : c.stable = true) :
    startFrames rs s = [.proc (deathCtx s a) [{ op := .deathSave }]] ++ s.rechargeDue := by
  simp [startFrames, stable_save_queued ha hc hs]

theorem quiet_stable_start_drains {rs : RuleSet} {s : State}
    {a : CreatureId} {c : Creature} (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) (hs : c.stable = true) (hr : s.rechargeDue = []) :
    unwind rs (startFrames rs s) s = { s with stack := [] } := by
  rw [stable_start_frames_omit_turnStarts ha hc hs, hr]
  simp [unwind, unwindWith, stable_save_skipped hc hs]

theorem quiet_stable_not_command_ready {rs : RuleSet} {s : State}
    {a : CreatureId} {c : Creature} (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) (hs : c.stable = true) :
    ¬ ({ s with stack := [] } : State).AtHole rs := by
  have hal : s.aliveAt s.turn = false := by
    change ((s.order[s.turn]?).bind s.creature?).any (·.life == .alive) = false
    change s.order[s.turn]? = some a at ha
    simp [ha, hc, stable_life hs]
  simp [State.AtHole, show ({ s with stack := [] } : State).aliveAt s.turn = s.aliveAt s.turn from rfl, hal]

def living (team : Team) : Creature :=
  { team, type := .humanoid, level := 1,
    abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 },
    maxHp := 10, hp := 10, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 4, ability := .str, damageType := .bludgeoning } }

def stableActor : Creature :=
  { living .party with hp := 0, life := .dying, deathSaves := { passed := 3 } }

def quietSlot : State :=
  { roster := [stableActor, living .party, living .foes], order := [0, 1, 2], turn := 0 }

theorem living_wf (team : Team) : (living team).WF := by
  constructor <;> simp [living]

theorem stableActor_wf : stableActor.WF := by
  constructor <;> simp [stableActor, living]

theorem quietSlot_wf : quietSlot.WF := by
  constructor
  · intro c hc
    simp [quietSlot] at hc
    rcases hc with rfl | rfl | rfl
    · exact stableActor_wf
    · exact living_wf _
    · exact living_wf _
  · decide
  · decide
  · decide

theorem quietSlot_undecided : quietSlot.outcome? = none := by decide

theorem quietSlot_start (rs : RuleSet) :
    unwind rs (startFrames rs quietSlot) quietSlot = quietSlot := by
  exact quiet_stable_start_drains (rs := rs) (s := quietSlot) (a := 0) (c := stableActor)
    rfl rfl (by decide) rfl

theorem quietSlot_start_not_ready (rs : RuleSet) :
    ¬ (unwind rs (startFrames rs quietSlot) quietSlot).AtHole rs := by
  rw [quietSlot_start]
  exact quiet_stable_not_command_ready (rs := rs) (s := quietSlot) (a := 0) (c := stableActor)
    rfl rfl (by decide)

theorem quietSlot_excluded_from_turns : quietSlot.actsAt 0 = false := by decide

theorem quietSlot_skipped : ({ quietSlot with turn := 2 } : State).nextTurn? = some 1 := by decide

def startGrant : ReactionSpec :=
  { id := ⟨1⟩, magic := .effect, trigger := .turnStarts, role := .target, aim := .self,
    forced := true, body := [{ op := .gainTempHp (.dice (.flat 0) 1) [] 3 }] }

def starts : RuleSet := { reactions := [startGrant] }

theorem starts_wf : starts.WF := by decide

theorem quietSlot_has_start_grant : turnFrames starts quietSlot .turnStarts quietSlot.heard ≠ [] := by
  decide

theorem direct_start_grant_ready :
    (unwind starts (turnFrames starts quietSlot .turnStarts quietSlot.heard) quietSlot).AtHole starts := by
  change true = true
  rfl

theorem quietSlot_misses_start_grant :
    (unwind starts (startFrames starts quietSlot) quietSlot).creature? 0 = some stableActor := by
  rw [quietSlot_start]
  rfl

theorem quietSlot_counterexample :
    starts.WF ∧ ∃ s : State, s.WF ∧ s.outcome? = none ∧
      ¬ (unwind starts (startFrames starts s) s).AtHole starts :=
  ⟨starts_wf, quietSlot, quietSlot_wf, quietSlot_undecided, quietSlot_start_not_ready starts⟩

#print axioms quietSlot_counterexample
#print axioms direct_start_grant_ready
#print axioms quietSlot_misses_start_grant

#eval (quietSlot.actsAt 0, quietSlot.saveDue.length,
  (need {} quietSlot (deathCtx quietSlot 0) { op := .deathSave }).isSome,
  (unwind {} (startFrames {} quietSlot) quietSlot).stack.length,
  ({ quietSlot with turn := 2 } : State).nextTurn?)

end Dnd.StableTurnContract
