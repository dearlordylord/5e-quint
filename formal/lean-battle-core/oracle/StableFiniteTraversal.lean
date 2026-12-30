import Dnd.Run
import StablePhaseRelation

namespace Dnd.StableFiniteTraversal

open StablePhaseRelation (living stableActor)

def itinerary (s : State) : List Nat :=
  (List.range s.order.length).drop (s.turn + 1) ++ (List.range s.order.length).take (s.turn + 1)

theorem itinerary_perm (s : State) : (itinerary s).Perm (List.range s.order.length) := by
  unfold itinerary
  exact List.perm_append_comm.trans (List.Perm.refl _ |>.trans (by rw [List.take_append_drop]))

theorem itinerary_complete (s : State) (p : Nat) : p ∈ itinerary s ↔ p < s.order.length := by
  rw [(itinerary_perm s).mem_iff, List.mem_range]

theorem itinerary_nodup (s : State) : (itinerary s).Nodup :=
  (itinerary_perm s).nodup_iff.mpr List.nodup_range

def select (s : State) (p : Nat) : State :=
  { s with turn := p, round := if p ≤ s.turn then s.round + 1 else s.round, ending := false }

def begin (s : State) : State :=
  let ids := s.actorId?.toList
  (((s.mapEffects (tickAll (ids.map (·, .starts)))).refresh ids).wipe ids)

def phaseFrames (rs : RuleSet) (s : State) : List Frame :=
  let saves := s.saveDue.filter (fun f => (f.need rs s).isSome)
  saves ++ (s.rechargeDue ++ if saves = [] then turnFrames rs s .turnStarts s.heard else [])

def enter (rs : RuleSet) (s : State) : State :=
  let s := begin s
  unwind rs (phaseFrames rs s) s

def endEffects (rs : RuleSet) (s : State) : State :=
  let e := endTurn rs s s.heard
  unwind rs e.stack e

def endBoundary (s : State) : State :=
  s.mapEffects (tickAll (s.actorId?.toList.map (·, .ends)))

inductive Stop | terminal | living | startPending | endPending | changedOrder | invalid | exhausted
  deriving DecidableEq, Repr
inductive Visit where
  | quiet (state : State)
  | stopped (why : Stop) (state : State)

def terminal (s : State) (w : Team) : State := { s with stack := [], winner := some w }

def visit (rs : RuleSet) (s : State) (p : Nat) : Visit :=
  match s.outcome? with
  | some w => .stopped .terminal (terminal s w)
  | none =>
    if p < s.order.length then
      let b := select s p
      if b.lifeOf (b.actorId?.getD 0) = .dead then .quiet (endBoundary (begin b)) else
      let m := enter rs b
      if m.order != s.order then .stopped .changedOrder m else
      match m.outcome? with
      | some w => .stopped .terminal (terminal m w)
      | none =>
        if m.stack != [] then .stopped .startPending m else
        if m.aliveAt m.turn then .stopped .living m else
        let e := endEffects rs m
        if e.order != s.order then .stopped .changedOrder e else
        match e.outcome? with
        | some w => .stopped .terminal (terminal e w)
        | none =>
          if e.stack != [] then .stopped .endPending e else .quiet (endBoundary e)
    else .stopped .invalid s

structure Result where
  state : State
  why : Stop
  attempted : List Nat

def scan (rs : RuleSet) : List Nat → State → Result
  | [], s =>
    match s.outcome? with
    | some w => ⟨terminal s w, .terminal, []⟩
    | none => ⟨s, .exhausted, []⟩
  | p :: ps, s =>
    match visit rs s p with
    | .stopped why t => ⟨t, why, [p]⟩
    | .quiet t =>
      let r := scan rs ps t
      { r with attempted := p :: r.attempted }

theorem begin_same (s : State) : s.SameBody (begin s) :=
  ((State.mapEffects_same _ _).trans (State.refresh_same _ _)).trans (State.wipe_same _ _)

theorem endBoundary_same (s : State) : s.SameBody (endBoundary s) := State.mapEffects_same _ _

theorem phaseFrames_mem {rs : RuleSet} {s : State} {f : Frame} (h : f ∈ phaseFrames rs s) :
    f ∈ startFrames rs s ∨ f ∈ turnFrames rs s .turnStarts s.heard := by
  unfold phaseFrames at h
  rcases List.mem_append.mp h with h | h
  · exact .inl (List.mem_append.mpr (.inl (List.mem_filter.mp h).1))
  · rcases List.mem_append.mp h with h | h
    · exact .inl (List.mem_append.mpr (.inr (List.mem_append.mpr (.inl h))))
    · split at h
      · exact .inr h
      · cases h

theorem enter_same {rs : RuleSet} (hrs : rs.WF) (s : State) : s.SameBody (enter rs s) := by
  apply (begin_same s).trans
  apply unwind_same
  intro f hf
  rcases phaseFrames_mem hf with h | h
  · exact startFrames_steady hrs _ _ h
  · exact turnStarts_steady hrs _ _ _ h

theorem enter_spec {rs : RuleSet} (hrs : rs.WF) {s : State} (hs : s.WF) :
    Unwinds rs ((begin s).seats rs + stackArrivals (phaseFrames rs (begin s)))
      (begin s) (phaseFrames rs (begin s)) (enter rs s) := by
  apply unwind_spec hrs
  · intro f hf
    rcases phaseFrames_mem hf with h | h
    · exact startFrames_ok hrs.2.1 ((begin_same s).wf hs) _ h
    · exact turnFrames_ok hrs.2.1 ((begin_same s).wf hs) _ _ _ h
  · exact Nat.le_refl _

theorem endEffects_spec {rs : RuleSet} (hrs : rs.WF) {s : State} (hs : s.WF) :
    let e := endTurn rs s s.heard
    Unwinds rs (e.seats rs + stackArrivals e.stack) e e.stack (endEffects rs s) := by
  apply unwind_spec hrs
  · intro f hf
    rcases List.mem_append.mp hf with h | h
    · exact turnFrames_ok hrs.2.1 hs _ _ _ h
    · exact windows_ok _ h
  · exact Nat.le_refl _

theorem endEffects_shifts {rs : RuleSet} (hrs : rs.WF) {s : State} (hwf : s.WF) :
    s.Shifts (endEffects rs s) := by
  let e := endTurn rs s s.heard
  have he : s.SameBody e := (State.SameBody.refl s).control _ _ true
  apply he.shifts.trans
  exact (unwind_spec hrs _ e.stack e (by
    intro f hf
    rcases List.mem_append.mp hf with h | h
    · exact turnFrames_ok hrs.2.1 hwf _ _ _ h
    · exact windows_ok _ h) (Nat.le_refl _)).shifts

theorem shifts_down {s t : State} (h : s.Shifts t) (hs : s.WF) (ho : t.order = s.order)
    (p : Nat) (hd : s.aliveAt p = false) : t.aliveAt p = false := by
  rw [← Bool.not_eq_true] at hd ⊢
  intro hl
  obtain ⟨a, d, ha, htd, hdl⟩ := State.aliveAt_iff.mp hl
  rw [ho] at ha
  have hlt := hs.mem_order.mp (List.mem_of_getElem? ha)
  obtain ⟨c, hc⟩ : ∃ c, s.creature? a = some c := ⟨s.roster[a], List.getElem?_eq_getElem hlt⟩
  obtain ⟨d', hd', hf⟩ := h.creature hc
  cases htd.symm.trans hd'
  have hcdown : c.life ≠ .alive := fun hup => hd (State.aliveAt_iff.mpr ⟨a,c,ha,hc,hup⟩)
  exact hf.down hcdown hdl

theorem quiet_transfer {rs : RuleSet} (hrs : rs.WF) {s : State} (hs : s.WF)
    {p : Nat} {t : State} (h : visit rs s p = .quiet t) :
    t.WF ∧ t.order = s.order ∧
      (∀ q, s.aliveAt q = false → t.aliveAt q = false) ∧ t.aliveAt p = false ∧
      (select s p).Shifts t ∧ t.winner = s.winner := by
  unfold visit at h
  dsimp only at h
  split at h
  · cases h
  · split at h
    · rename_i hp
      have hbwf : (select s p).WF := { hs with turn_lt := hp }
      split at h
      · rename_i hdead
        cases h
        have ht := (begin_same (select s p)).trans (endBoundary_same _)
        obtain ⟨a,c,ha,hc⟩ := hbwf.actor
        have hcl : c.life = .dead := by simpa [State.lifeOf, ha, hc] using hdead
        have hdown : (select s p).aliveAt p = false := by
          change (select s p).order[p]? = some a at ha
          simp [State.aliveAt, ha, hc, hcl]
        exact ⟨ht.wf hbwf, ht.order, fun q hd => by rw [ht.aliveAt]; exact hd,
          by rw [ht.aliveAt]; exact hdown, ht.shifts, rfl⟩
      · have hm := enter_same hrs (select s p)
        have hmwf := hm.wf hbwf
        split at h
        · cases h
        · split at h
          · cases h
          · split at h
            · cases h
            · split at h
              · cases h
              · rename_i hmdown
                have he := endEffects_shifts hrs hmwf
                split at h
                · cases h
                · rename_i heorder
                  split at h
                  · cases h
                  · split at h
                    · cases h
                    · cases h
                      have ht := hm.shifts.trans (he.trans (endBoundary_same _).shifts)
                      have ho : (endBoundary (endEffects rs (enter rs (select s p)))).order = s.order := by
                        simpa [endBoundary, State.mapEffects] using heorder
                      have hd : (select s p).aliveAt p = false := by
                        have htturn : (enter rs (select s p)).turn = p := hm.turn
                        rw [htturn] at hmdown
                        simpa [hm.aliveAt] using hmdown
                      refine ⟨ht.wf hbwf, ho, ?_, ?_, ht, ?_⟩
                      · intro q hq
                        exact shifts_down ht hbwf ho q hq
                      · have hh := ht.actor_down hbwf hd
                        rw [ht.turn] at hh
                        exact hh
                      · exact (endEffects_spec hrs hmwf).winner.trans (enter_spec hrs hbwf).winner
    · cases h

theorem pending_ready_of_unwinds {rs : RuleSet} {k : Nat} {s t : State} {fs : List Frame}
    (h : Unwinds rs k s fs t) (hs : s.WF) (hu : s.outcome? = none) (hw : s.winner = none)
    (hne : t.stack ≠ []) : t.Ready rs := by
  apply State.Ready.pending ⟨h.shifts.wf hs, h.shifts.undecided hu, h.frames⟩ (h.winner.trans hw)
  cases ht : t.stack with
  | nil => exact (hne ht).elim
  | cons f rest => simpa only [State.AtHole, ht] using h.hole f rest ht

theorem enter_pending_ready {rs : RuleSet} (hrs : rs.WF) {s : State} (hs : s.WF)
    (hu : s.outcome? = none) (hw : s.winner = none) (hne : (enter rs s).stack ≠ []) :
    (enter rs s).Ready rs :=
  pending_ready_of_unwinds (enter_spec hrs hs) ((begin_same s).wf hs)
    ((begin_same s).outcome?.trans hu) hw hne

theorem end_pending_ready {rs : RuleSet} (hrs : rs.WF) {s : State} (hs : s.WF)
    (hu : s.outcome? = none) (hw : s.winner = none) (hne : (endEffects rs s).stack ≠ []) :
    (endEffects rs s).Ready rs :=
  pending_ready_of_unwinds (endEffects_spec hrs hs) { hs with } hu hw hne

theorem enter_living_ready {rs : RuleSet} (hrs : rs.WF) {s : State} (hs : s.WF)
    (hu : s.outcome? = none) (hw : s.winner = none) (he : s.ending = false)
    (hempty : (enter rs s).stack = []) (hl : (enter rs s).aliveAt (enter rs s).turn = true) :
    (enter rs s).Ready rs := by
  have h := enter_spec hrs hs
  apply State.Ready.pending ⟨h.shifts.wf ((begin_same s).wf hs),
    h.shifts.undecided ((begin_same s).outcome?.trans hu), h.frames⟩ (h.winner.trans hw)
  simp only [State.AtHole, hempty]
  exact ⟨h.ending.trans he, hl⟩

theorem visit_ready_or_changed {rs : RuleSet} (hrs : rs.WF) {s : State} (hs : s.WF)
    (hu : s.outcome? = none) (hw : s.winner = none) {p : Nat} (hp : p < s.order.length)
    {why : Stop} {t : State} (h : visit rs s p = .stopped why t) :
    why = .changedOrder ∨ t.Ready rs := by
  have hbwf : (select s p).WF := { hs with turn_lt := hp }
  have hm := enter_same hrs (select s p)
  have hmout : (enter rs (select s p)).outcome? = none := hm.outcome?.trans hu
  have hmwf := hm.wf hbwf
  have hmwin : (enter rs (select s p)).winner = none := (enter_spec hrs hbwf).winner.trans hw
  unfold visit at h
  dsimp only at h
  simp only [hu, hp, ↓reduceIte] at h
  split at h
  · cases h
  · split at h
    · cases h; exact .inl rfl
    · simp only [hmout] at h
      split at h
      · rename_i hne
        cases h
        exact .inr (enter_pending_ready hrs hbwf hu hw (by simpa using hne))
      · rename_i hempty
        split at h
        · rename_i hl
          cases h
          exact .inr (enter_living_ready hrs hbwf hu hw rfl (by simpa using hempty) hl)
        · have heout := (endEffects_shifts hrs hmwf).undecided hmout
          split at h
          · cases h; exact .inl rfl
          · simp only [heout] at h
            split at h
            · rename_i hne
              cases h
              exact .inr (end_pending_ready hrs hmwf hmout hmwin (by simpa using hne))
            · cases h

structure QuietLaw (rs : RuleSet) : Prop where
  wf : ∀ {s p t}, s.WF → visit rs s p = .quiet t → t.WF
  order : ∀ {s p t}, s.WF → visit rs s p = .quiet t → t.order = s.order
  down : ∀ {s p t}, s.WF → visit rs s p = .quiet t → ∀ q, s.aliveAt q = false → t.aliveAt q = false
  consumed : ∀ {s p t}, s.WF → visit rs s p = .quiet t → t.aliveAt p = false

theorem quiet_law {rs : RuleSet} (hrs : rs.WF) : QuietLaw rs :=
  ⟨fun hs h => (quiet_transfer hrs hs h).1,
   fun hs h => (quiet_transfer hrs hs h).2.1,
   fun hs h => (quiet_transfer hrs hs h).2.2.1,
   fun hs h => (quiet_transfer hrs hs h).2.2.2.1⟩

theorem visit_not_exhausted (rs : RuleSet) (s : State) (p : Nat) (t : State) :
    visit rs s p ≠ .stopped .exhausted t := by
  intro h
  unfold visit at h
  dsimp only at h
  repeat' first | split at h | cases h

theorem exhausted_spec {rs : RuleSet} (law : QuietLaw rs) (ps : List Nat)
    (s : State) (hs : s.WF) (h : (scan rs ps s).why = .exhausted) :
    (scan rs ps s).state.WF ∧ (scan rs ps s).state.order = s.order ∧
    (∀ q, s.aliveAt q = false → (scan rs ps s).state.aliveAt q = false) ∧
    (∀ q ∈ ps, (scan rs ps s).state.aliveAt q = false) ∧
    (scan rs ps s).state.outcome? = none := by
  induction ps generalizing s with
  | nil =>
    unfold scan at h ⊢
    split at h
    · cases h
    · rename_i ho
      simp only [ho]
      exact ⟨hs, by trivial, fun _ h => h, by simp, by trivial⟩
  | cons p ps ih =>
    cases hv : visit rs s p with
    | stopped why t =>
      have hw : why = .exhausted := by simpa [scan, hv] using h
      subst why
      exact (visit_not_exhausted rs s p t hv).elim
    | quiet t =>
      have ht : (scan rs ps t).why = .exhausted := by simpa [scan, hv] using h
      obtain ⟨hwf, ho, hd, hall, hu⟩ := ih t (law.wf hs hv) ht
      simp only [scan, hv]
      refine ⟨hwf, ho.trans (law.order hs hv), ?_, ?_, hu⟩
      · intro q hq
        exact hd q (law.down hs hv q hq)
      · intro q hq
        rcases List.mem_cons.mp hq with rfl | hq
        · exact hd _ (law.consumed hs hv)
        · exact hall q hq

theorem finite_frontier {rs : RuleSet} (hrs : rs.WF) (s : State) (hs : s.WF) :
    (scan rs (itinerary s) s).why ≠ .exhausted := by
  intro h
  obtain ⟨hwf, ho, _, hall, hu⟩ := exhausted_spec (quiet_law hrs) (itinerary s) s hs h
  obtain ⟨a,c,hc,_,hl⟩ := State.teamAlive_iff.mp (State.outcome?_eq_none.mp hu).1
  obtain ⟨p,hp⟩ := hwf.exists_aliveAt hc hl
  have hlt := State.aliveAt_lt hp
  rw [ho] at hlt
  have hd := hall p ((itinerary_complete s p).mpr hlt)
  rw [hp] at hd
  contradiction

theorem visit_not_invalid (rs : RuleSet) (s : State) (p : Nat) (hp : p < s.order.length) (t : State) :
    visit rs s p ≠ .stopped .invalid t := by
  intro h
  unfold visit at h
  dsimp only at h
  split at h
  · cases h
  · simp only [hp, ↓reduceIte] at h
    repeat' first | split at h | cases h

theorem scan_not_invalid {rs : RuleSet} (law : QuietLaw rs) (ps : List Nat) (s : State) (hs : s.WF)
    (hp : ∀ p ∈ ps, p < s.order.length) : (scan rs ps s).why ≠ .invalid := by
  induction ps generalizing s with
  | nil => unfold scan; split <;> simp
  | cons p ps ih =>
    intro h
    cases hv : visit rs s p with
    | stopped why t =>
      have hw : why = .invalid := by simpa [scan, hv] using h
      subst why
      exact visit_not_invalid rs s p (hp p (by simp)) t hv
    | quiet t =>
      have ht := ih t (law.wf hs hv) (by
        intro q hq
        rw [law.order hs hv]
        exact hp q (by simp [hq]))
      apply ht
      simpa [scan, hv] using h

theorem finite_frontier_kind {rs : RuleSet} (hrs : rs.WF) (s : State) (hs : s.WF) :
    let why := (scan rs (itinerary s) s).why
    why = .changedOrder ∨ why = .terminal ∨ why = .living ∨ why = .startPending ∨ why = .endPending := by
  have hi := scan_not_invalid (quiet_law hrs) (itinerary s) s hs
    (fun p hp => (itinerary_complete s p).mp hp)
  have he := finite_frontier hrs s hs
  cases h : (scan rs (itinerary s) s).why <;> simp_all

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


theorem scan_ready_or_changed {rs : RuleSet} (hrs : rs.WF) (ps : List Nat)
    (s : State) (hs : s.WF) (hu : s.outcome? = none) (hw : s.winner = none)
    (valid : ∀ p ∈ ps, p < s.order.length) :
    (scan rs ps s).why = .changedOrder ∨ (scan rs ps s).why = .exhausted ∨ (scan rs ps s).state.Ready rs := by
  induction ps generalizing s with
  | nil => simp [scan, hu]
  | cons p ps ih =>
    cases hv : visit rs s p with
    | stopped why t =>
      have h := visit_ready_or_changed hrs hs hu hw (valid p (by simp)) hv
      simpa [scan, hv] using h.imp_right (fun hr => Or.inr hr)
    | quiet t =>
      obtain ⟨hwf, ho, _, _, hshift, hwin⟩ := quiet_transfer hrs hs hv
      have htu : t.outcome? = none := hshift.undecided hu
      have htw : t.winner = none := hwin.trans hw
      have h := ih t hwf htu htw (by intro q hq; rw [ho]; exact valid q (by simp [hq]))
      simpa [scan, hv] using h


def advance (rs : RuleSet) (s : State) : Result :=
  if s.stack = [] ∧ s.ending = true ∧ s.winner = none then scan rs (itinerary s) (endBoundary s)
  else ⟨s,.invalid,[]⟩

theorem itinerary_endBoundary (s : State) : itinerary (endBoundary s) = itinerary s := rfl

theorem advance_finite {rs : RuleSet} (hrs : rs.WF) (s : State) (hs : s.WF)
    (he : s.ending = true) (hstack : s.stack = []) (hw : s.winner = none) :
    let why := (advance rs s).why
    why = .changedOrder ∨ why = .terminal ∨ why = .living ∨ why = .startPending ∨ why = .endPending := by
  simpa [advance, he, hstack, hw, itinerary_endBoundary] using finite_frontier_kind hrs (endBoundary s) ((endBoundary_same s).wf hs)

def remainingQueue (ps : List Nat) (r : Result) : List Nat := ps.drop r.attempted.length

def startMark : Mark := { id := 501, scope := .recharge 6 }
def endMark : Mark := { id := 502, scope := .recharge 6 }
def endFeature : Feature := ⟨503⟩
def foeFeature : Feature := ⟨504⟩
def grantFeature : Feature := ⟨505⟩
def timer : EffectKind := { id := ⟨506⟩, expiry := .startOfBearer 2 }
def timedStable (id : CreatureId) (fs : List Feature := []) : Creature :=
  { stableActor with features := fs, effects := [{ kind := timer, source := id, clock := id, turnsLeft := 2 }] }
def loneFoe : Creature := { living .foes with hp := 1, diesAtZero := true, features := [foeFeature] }
def setup : State :=
  { roster := [timedStable 0, timedStable 1 [endFeature], living .party, loneFoe], order := [0,1,2,3], turn := 3, ending := true }
def marks : List ReactionSpec := [
  { id := ⟨501⟩, magic := .effect, trigger := .turnStarts, role := .target, aim := .self, forced := true,
    body := [{ op := .mark startMark .target }] },
  { id := ⟨502⟩, magic := .effect, trigger := .turnEnds, role := .target, aim := .self, forced := true,
    body := [{ op := .mark endMark .target }] }]
def quietRules : RuleSet := { reactions := marks }
def damage : Instr := { op := .damage [{ dice := .dice (.flat 1) 4, type := .fixed .bludgeoning }] }
def terminalRules : RuleSet := { reactions := marks ++ [
  { id := ⟨503⟩, magic := .effect, trigger := .turnEnds, role := .enemyOfSource, aim := .self,
    requires := [.hasFeature foeFeature], sourceRequires := [.hasFeature endFeature],
    forced := true, body := [damage] }] }
def quietRun : Result := advance quietRules setup
def endRun : Result := advance terminalRules setup

theorem timedStable_wf (id : CreatureId) (fs : List Feature) : (timedStable id fs).WF :=
  by constructor <;> simp [timedStable, stableActor, living]
theorem loneFoe_wf : loneFoe.WF := by constructor <;> simp [loneFoe, living]
theorem setup_wf : setup.WF := by
  constructor
  · intro c hc
    simp [setup] at hc
    rcases hc with rfl | rfl | rfl | rfl
    · exact timedStable_wf _ _
    · exact timedStable_wf _ _
    · exact StablePhaseRelation.living_wf _
    · exact loneFoe_wf
  · decide
  · decide
  · decide

theorem quietRules_wf : quietRules.WF := by decide
theorem terminalRules_wf : terminalRules.WF := by decide

theorem consecutive_quiet_to_live :
    quietRun.why = .living ∧ quietRun.attempted = [0,1,2] ∧ quietRun.state.turn = 2 ∧ quietRun.state.round = 2 ∧
    (quietRun.state.creature? 0).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([endMark,startMark],[1]) ∧
    (quietRun.state.creature? 1).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([endMark,startMark],[1]) := by decide

def endCtx : Ctx := { source := 3, target := 3, facts := { magic := .effect, answers := some .turnEnds } }
def afterEndMark : Frame := .proc { source := 1, target := 1, facts := { magic := .effect, answers := some .turnEnds } }
  [{ op := .mark endMark .target }]

theorem end_pending_exact :
    endRun.why = .endPending ∧ endRun.attempted = [0,1] ∧ endRun.state.turn = 1 ∧
      endRun.state.stack = [.proc endCtx [damage], afterEndMark] ∧
      (endRun.state.creature? 1).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([startMark],[1]) := by decide

def endAnswer : State := answer terminalRules endRun.state (.proc endCtx [damage]) [afterEndMark] (.dice [1])
def won : State := settle terminalRules endAnswer

theorem end_need : (Frame.proc endCtx [damage]).need terminalRules endRun.state =
    some (.dice [{ count := 1, sides := 4 }]) := by decide

theorem public_end_answer : step terminalRules endRun.state (.dice [1]) = .ok won :=
  StablePhaseRelation.accepted_proc_step _ _ _ _ _ _ _ end_pending_exact.2.2.2.1 rfl end_need (by decide)
theorem public_end_refusal : step terminalRules endRun.state (.dice [5]) = .error .diceOutOfBounds := by rfl

theorem actual_end_terminal_no_next_dispatch :
    won.winner = some .party ∧ won.stack = [] ∧ won.turn = 1 ∧ won.lifeOf 3 = .dead ∧
    (won.creature? 2).map (·.marks) = some [] ∧
    (won.creature? 1).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([startMark],[1]) := by decide

def wrongAfterTerminal : State := enter terminalRules (select (unwind terminalRules endAnswer.stack endAnswer) 2)
theorem adverse_terminal_dispatch : (wrongAfterTerminal.creature? 2).map (·.marks) = some [startMark] := by decide

def grantInstr : Instr := { op := .gainTempHp (.dice (.flat 1) 4) }
def grantRules : RuleSet := { reactions := [{ id := ⟨505⟩, magic := .effect, trigger := .turnStarts, role := .target, aim := .self, forced := true, sourceRequires := [.hasFeature grantFeature], body := [{ op := .mark startMark .target }, grantInstr, { op := .mark endMark .target }] }] }
def grantSetup : State := { setup with roster := (setup.roster.modify 0 (fun c => { c with features := [grantFeature] })) }
def grantRun : Result := advance grantRules grantSetup

def grantCtx : Ctx := { source := 0, target := 0, facts := { magic := .effect, answers := some .turnStarts } }
def grantTodo : List Instr := [grantInstr, { op := .mark endMark .target }]
def internalAnswer : State := answer grantRules grantRun.state (.proc grantCtx grantTodo) [] (.dice [3])
def internalResumed : State := unwind grantRules internalAnswer.stack internalAnswer

theorem grantRules_wf : grantRules.WF := by decide
theorem grant_pending_exact :
    grantRun.why = .startPending ∧ grantRun.attempted = [0] ∧ grantRun.state.stack = [.proc grantCtx grantTodo] ∧
      (grantRun.state.creature? 0).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([startMark],[1]) := by decide

theorem internal_resume_no_repeat :
    internalResumed.stack = [] ∧ internalResumed.turn = 0 ∧
      (internalResumed.creature? 0).map (fun c => (c.hp,c.tempHp,c.marks,c.effects.map (·.turnsLeft))) =
        some (0,3,[endMark,startMark],[1]) := by decide

def continued : Result := scan grantRules (remainingQueue (itinerary grantSetup) grantRun) (endBoundary (endEffects grantRules internalResumed))
theorem resumed_remaining_queue :
    continued.why = .living ∧ continued.attempted = [1,2] ∧ continued.state.turn = 2 ∧
      (continued.state.creature? 0).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([endMark,startMark],[1]) := by decide

theorem grant_need : (Frame.proc grantCtx grantTodo).need grantRules grantRun.state =
    some (.dice [{ count := 1, sides := 4 }]) := by decide

theorem grant_refusal : step grantRules grantRun.state (.dice [5]) = .error .diceOutOfBounds := by rfl

theorem grant_retry : step grantRules grantRun.state (.dice [3]) = .ok (settle grantRules internalAnswer) :=
  StablePhaseRelation.accepted_proc_step _ _ _ _ _ _ _ grant_pending_exact.2.2.1 rfl grant_need (by decide)

theorem computed_resume_queue : remainingQueue (itinerary grantSetup) grantRun = [1,2,3] := by decide

def wrongResume : State := enter grantRules grantRun.state
theorem adverse_retick_replay :
    (wrongResume.creature? 0).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([startMark],[]) := by decide

def firstState (rs : RuleSet) : State := endBoundary (endEffects rs (enter rs (select setup 0)))

theorem firstState_wf (rs : RuleSet) (hrs : rs.WF) (h : visit rs setup 0 = .quiet (firstState rs)) :
    (firstState rs).WF := (quiet_transfer hrs setup_wf h).1

theorem terminal_pending_ready : endRun.state.Ready terminalRules := by
  have hfirst : visit terminalRules setup 0 = .quiet (firstState terminalRules) := by rfl
  have hwf := firstState_wf terminalRules terminalRules_wf hfirst
  have hs : (select (firstState terminalRules) 1).WF := { hwf with turn_lt := by decide }
  have hm := (enter_same terminalRules_wf _).wf hs
  have spec := endEffects_spec terminalRules_wf hm
  have heq : endRun.state = endEffects terminalRules (enter terminalRules (select (firstState terminalRules) 1)) := by decide
  apply State.Ready.pending
  · constructor
    · rw [heq]
      exact spec.shifts.wf { hm with }
    · decide
    · rw [heq]
      exact spec.frames
  · rfl
  · change (endRun.state.stack.head?.bind (Frame.need terminalRules endRun.state)).isSome = true
    rw [end_pending_exact.2.2.2.1]
    change ((Frame.proc endCtx [damage]).need terminalRules endRun.state).isSome = true
    rw [end_need]
    rfl

theorem terminal_result_ready : won.Ready terminalRules :=
  step_ready terminalRules_wf terminal_pending_ready public_end_answer

def wrongCallbackResume : State := StablePhaseRelation.dispatch grantRules grantRun.state

theorem adverse_callback_replay :
    (wrongCallbackResume.creature? 0).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) =
      some ([startMark,startMark],[1]) := by decide

def grantPre : State := { grantSetup with ending := false }
def historicalLiteralAdvance : State :=
  nextTurn grantRules (unwindTurn grantRules (endTurn grantRules grantPre))
def publicAdvance : State := settle grantRules (endTurn grantRules grantPre)

theorem grant_pre_wf : grantPre.WF := by
  constructor
  · intro c hc
    simp [grantPre, grantSetup, setup] at hc
    rcases hc with rfl | rfl | rfl | rfl
    · exact timedStable_wf 0 [grantFeature]
    · exact timedStable_wf _ _
    · exact StablePhaseRelation.living_wf _
    · exact loneFoe_wf
  · decide
  · decide
  · decide

theorem grant_pre_ready : grantPre.Ready grantRules := by
  apply State.Ready.pending
  · exact ⟨grant_pre_wf, by decide, by simp [grantPre, grantSetup, setup]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem grant_public_premises :
    grantPre.winner = none ∧ grantPre.outcome? = none ∧ grantPre.stack = [] ∧
    (endTurn grantRules grantPre).stack = [] := by decide

theorem historical_literal_domain :
    (endTurn grantRules grantPre).outcome? = none ∧
    (unwindTurn grantRules (endTurn grantRules grantPre)).stack = [] ∧
    (unwindTurn grantRules (endTurn grantRules grantPre)).ending = true := by decide

theorem historical_literal_bridge_false : historicalLiteralAdvance ≠ grantRun.state := by
  intro h
  have hc : historicalLiteralAdvance.turn = 2 ∧ grantRun.state.turn = 0 := by decide
  have hh := congrArg State.turn h
  rw [hc.1, hc.2] at hh
  contradiction

theorem public_advance_bridge : publicAdvance = grantRun.state := by decide

theorem public_end_command :
    step grantRules grantPre (.command .endTurn) = .ok grantRun.state := by
  calc
    step grantRules grantPre (.command .endTurn) = .ok publicAdvance := rfl
    _ = .ok grantRun.state := congrArg Except.ok public_advance_bridge

namespace ThreeActor

def feature : Feature := ⟨701⟩
def stable : Creature :=
  { stableActor with features := [feature] }
def grant : Instr := grantInstr
def rules : RuleSet :=
  { reactions := [{ id := ⟨702⟩, magic := .effect, trigger := .turnStarts, role := .target, aim := .self, forced := true, sourceRequires := [.hasFeature feature], body := [grant] }] }
def pre : State :=
  { roster := [stable,living .party,living .foes], order := [0,1,2], turn := 2 }
def actual : State := settle rules (endTurn rules pre)
def legacy : State := nextTurn rules { pre with ending := true, heard := {} }
def grantCtx : Ctx := { source := 0, target := 0, facts := { magic := .effect, answers := some .turnStarts } }

theorem rules_wf : rules.WF := by decide

theorem pre_wf : pre.WF := by
  constructor
  · intro c hc
    simp [pre] at hc
    rcases hc with rfl | rfl | rfl
    · constructor <;> simp [stable, stableActor, StablePhaseRelation.living]
    · constructor <;> simp [StablePhaseRelation.living]
    · constructor <;> simp [StablePhaseRelation.living]
  · decide
  · decide
  · decide

theorem public_pre_ready : pre.Ready rules := by
  apply State.Ready.pending
  · exact ⟨pre_wf, by decide, by simp [pre]⟩
  · rfl
  · change false = false ∧ true = true
    exact ⟨rfl,rfl⟩

theorem literal_preconditions :
    pre.winner = none ∧ pre.outcome? = none ∧ pre.stack = [] ∧ (endTurn rules pre).stack = [] := by decide

theorem actual_step : step rules pre (.command .endTurn) = .ok actual := rfl

theorem reached_stable_question :
    actual.turn = 0 ∧ actual.stack = [.proc grantCtx [grant]] ∧ actual.actsAt actual.turn = false ∧
      (Frame.proc grantCtx [grant]).need rules actual = some (.dice [{ count := 1,sides := 4 }]) := by decide

theorem legacy_selects_living : legacy.turn = 1 ∧ legacy.stack = [] ∧ legacy.aliveAt legacy.turn = true := by decide

theorem historical_literal_public_claim_false :
    step rules pre (.command .endTurn) ≠ .ok (nextTurn rules { pre with ending := true, heard := {} }) := by
  intro h
  have he : actual = legacy := Except.ok.inj (actual_step.symm.trans h)
  have ht := congrArg State.turn he
  have ha : actual.turn = 0 := reached_stable_question.1
  have hl : legacy.turn = 1 := legacy_selects_living.1
  rw [ha,hl] at ht
  contradiction

theorem checked_counterexample :
    rules.WF ∧ pre.WF ∧ pre.Ready rules ∧
    pre.winner = none ∧ pre.outcome? = none ∧ pre.stack = [] ∧ (endTurn rules pre).stack = [] ∧
    step rules pre (.command .endTurn) ≠ .ok (nextTurn rules { pre with ending := true, heard := {} }) :=
  ⟨rules_wf,pre_wf,public_pre_ready,literal_preconditions.1,literal_preconditions.2.1,
    literal_preconditions.2.2.1,literal_preconditions.2.2.2,historical_literal_public_claim_false⟩

theorem historical_literal_domain :
    (endTurn rules pre).outcome? = none ∧
    (unwindTurn rules (endTurn rules pre)).stack = [] ∧
    (unwindTurn rules (endTurn rules pre)).ending = true ∧
    nextTurn rules (unwindTurn rules (endTurn rules pre)) = legacy := by decide

#print axioms checked_counterexample
#print axioms actual_step
#print axioms reached_stable_question
#print axioms historical_literal_domain

end ThreeActor

theorem advance_ready_or_changed {rs : RuleSet} (hrs : rs.WF) (s : State) (hs : s.WF)
    (hu : s.outcome? = none) (he : s.ending = true) (hstack : s.stack = []) (hw : s.winner = none) :
    (advance rs s).why = .changedOrder ∨ (advance rs s).state.Ready rs := by
  have h := scan_ready_or_changed hrs (itinerary s) (endBoundary s) ((endBoundary_same s).wf hs)
    ((endBoundary_same s).outcome?.trans hu) hw
    (fun p hp => (itinerary_complete s p).mp hp)
  rcases h with h | h | h
  · exact .inl (by simpa [advance, he, hstack, hw] using h)
  · exact (finite_frontier hrs (endBoundary s) ((endBoundary_same s).wf hs) h).elim
  · exact .inr (by simpa [advance, he, hstack, hw] using h)

def deadSetup : State := { setup with roster := (setup.roster.modify 0 (fun c => { c with life := .dead })) }
def deadRun : Result := advance quietRules deadSetup

theorem dead_excluded_from_callbacks :
    deadRun.why = .living ∧ deadRun.attempted = [0,1,2] ∧
      (deadRun.state.creature? 0).map (fun c => (c.marks,c.effects.map (·.turnsLeft))) = some ([],[1]) := by decide

def unstableSetup : State := { setup with roster := (setup.roster.modify 0
  (fun c => { c with deathSaves := { passed := 2, failed := 1 } })) }
def saveRun : Result := advance quietRules unstableSetup

def saveCtx : Ctx := { source := 0, target := 0 }
def saveFrame : Frame := .proc saveCtx [{ op := .deathSave }]
def natural20 : Input := .d20 ⟨20,by decide⟩
def revived : State := settle quietRules (answer quietRules saveRun.state saveFrame [] natural20)

theorem actual_save_stop : saveRun.why = .startPending ∧ saveRun.attempted = [0] ∧
    saveRun.state.stack = [saveFrame] ∧
    (saveFrame.need quietRules saveRun.state).isSome = true ∧
    (saveRun.state.creature? 0).map (·.marks) = some [] := by decide

theorem natural20_public_answer : step quietRules saveRun.state natural20 = .ok revived :=
  StablePhaseRelation.accepted_proc_step _ _ _ _ _ _ _ actual_save_stop.2.2.1 rfl
    (by rfl) (by decide)

theorem natural20_starts_once : revived.turn = 0 ∧ revived.stack = [] ∧
    (revived.creature? 0).map (fun c => (c.life,c.hp,c.marks,c.effects.map (·.turnsLeft))) =
      some (.alive,1,[startMark],[1]) := by decide

def oldEndTimer : EffectKind := { id := ⟨507⟩, expiry := .endOfBearer 2 }
def oldEndSetup : State := { setup with roster := (setup.roster.modify 3 (fun c =>
  { c with effects := [{ kind := oldEndTimer, source := 3, clock := 3, turnsLeft := 2 }] })) }

theorem completed_current_end_once :
    (advance quietRules oldEndSetup).why = .living ∧
    ((advance quietRules oldEndSetup).state.creature? 3).map (fun c => c.effects.map (·.turnsLeft)) = some [1] ∧
    ((scan quietRules (itinerary oldEndSetup) oldEndSetup).state.creature? 3).map
      (fun c => c.effects.map (·.turnsLeft)) = some [2] := by decide

#print axioms advance_ready_or_changed
#print axioms finite_frontier_kind
#print axioms finite_count
#print axioms grant_pre_ready
#print axioms grant_public_premises
#print axioms historical_literal_domain
#print axioms historical_literal_bridge_false
#print axioms public_advance_bridge
#print axioms public_end_command

#print axioms finite_frontier
#print axioms consecutive_quiet_to_live
#print axioms actual_end_terminal_no_next_dispatch
#print axioms internal_resume_no_repeat
#eval (quietRun.why, quietRun.attempted, endRun.why, endRun.attempted, won.winner)


end Dnd.StableFiniteTraversal
