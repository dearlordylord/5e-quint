import Dnd.Dying

namespace Dnd.DyingTurnObstruction

def living (team : Team) : Creature :=
  { team, type := .humanoid, level := 1,
    abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 },
    maxHp := 10, hp := 10, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 4, ability := .str, damageType := .bludgeoning } }
def feature : Feature := ⟨801⟩
def roller : Creature :=
  { living .party with hp := 0,life := .dying,deathSaves := {passed := 2} }
def stable : Creature :=
  { living .party with hp := 0,life := .dying,deathSaves := {passed := 3},features := [feature] }
def grant : Instr := {op := .gainTempHp (.dice (.flat 1) 4)}
def rules : RuleSet :=
  { reactions := [{id := ⟨802⟩,magic := .effect,trigger := .turnEnds,role := .target,aim := .self,forced := true,sourceRequires := [.hasFeature feature],body := [grant]}] }
def saveFrame : Frame := .proc {source := 0,target := 0} [{op := .deathSave}]
def pre : State :=
  {roster := [roller,stable,living .foes,living .party],order := [0,1,2,3],turn := 0,stack := [saveFrame]}
def ten : D20 := ⟨10,by decide⟩
def input : Input := .d20 ten none 0
def total : D20 := d20Total (rules.contribution roller).deathModes.resolve ten none
def updated : State := pre.updateCreature 0 (·.deathSave total 0)
def ended : State := endTurn rules {updated with stack := []} pre.heard
def actual : State := settle rules (answer rules pre saveFrame [] input)
def legacy : State := nextTurn rules ended
def grantCtx : Ctx := {source := 1,target := 1,facts := {magic := .effect,answers := some .turnEnds}}

theorem rules_wf : rules.WF := by decide

theorem roller_wf : roller.WF := by constructor <;> simp [roller,living]

theorem pre_wf : pre.WF := by
  constructor
  · intro c hc
    simp [pre] at hc
    rcases hc with rfl | rfl | rfl | rfl
    · exact roller_wf
    · constructor <;> simp [stable,living]
    · constructor <;> simp [living]
    · constructor <;> simp [living]
  · decide
  · decide
  · decide

theorem pre_ready : pre.Ready rules := by
  apply State.Ready.pending
  · refine ⟨pre_wf,by decide,?_⟩
    intro f hf
    have heq : f = saveFrame := by simpa [pre] using hf
    subst f
    simp [Frame.OK,saveFrame,pre,Op.diceWF]
  · rfl
  · change (saveFrame.need rules pre).isSome = true
    decide

theorem quiet_starts : ∀ r ∈ rules.reactions, r.trigger ≠ .turnStarts := by
  intro r hr
  simp [rules] at hr
  subst r
  decide

theorem quiet_current_end :
    (endTurn rules
      {pre.updateCreature 0 (·.deathSave
        (d20Total (rules.contribution roller).deathModes.resolve ten none) 0) with stack := []}
      pre.heard).stack = [] := by decide

theorem public_step : step rules pre (.d20 ten none 0) = .ok actual := rfl

def AllPremises : Prop :=
  pre.Ready rules ∧ pre.winner = none ∧ pre.actorId? = some 0 ∧ pre.creature? 0 = some roller ∧
  roller.WF ∧ roller.life = .dying ∧ roller.stable = false ∧ pre.ending = false ∧
  pre.stack = [.proc {source := 0,target := 0} [{op := .deathSave}]] ∧
  (∀ r ∈ rules.reactions, r.trigger ≠ .turnStarts) ∧
  (endTurn rules
    {pre.updateCreature 0 (·.deathSave
      (d20Total (rules.contribution roller).deathModes.resolve ten none) 0) with stack := []}
    pre.heard).stack = [] ∧ step rules pre (.d20 ten none 0) = .ok actual

theorem all_premises : AllPremises :=
  ⟨pre_ready,rfl,rfl,rfl,roller_wf,rfl,by decide,rfl,rfl,quiet_starts,quiet_current_end,public_step⟩

theorem reached_neighbor_end_question :
    actual.turn = 1 ∧ actual.actorId? = some 1 ∧ actual.ending = true ∧
    actual.stack = [.proc grantCtx [grant]] ∧
    (Frame.proc grantCtx [grant]).need rules actual = some (.dice [{count := 1,sides := 4}]) ∧
    (actual.creature? 0).any (fun c => c.stable && decide (c.deathSaves.passed = 3)) = true := by decide

theorem legacy_selects_living : legacy.turn = 2 ∧ legacy.stack = [] ∧ legacy.aliveAt legacy.turn = true := by decide

theorem actual_ne_legacy : actual ≠ nextTurn rules (endTurn rules
    {pre.updateCreature 0 (·.deathSave
      (d20Total (rules.contribution roller).deathModes.resolve ten none) 0) with stack := []}
    pre.heard) := by
  intro h
  have ht := congrArg State.turn h
  have ha : actual.turn = 1 := reached_neighbor_end_question.1
  have hl : legacy.turn = 2 := legacy_selects_living.1
  change actual.turn = legacy.turn at ht
  rw [ha,hl] at ht
  contradiction

theorem checked_counterexample : rules.WF ∧ pre.WF ∧ AllPremises ∧ total.val ≠ 20 ∧
    actual ≠ nextTurn rules (endTurn rules
      {pre.updateCreature 0 (·.deathSave
        (d20Total (rules.contribution roller).deathModes.resolve ten none) 0) with stack := []}
      pre.heard) :=
  ⟨rules_wf,pre_wf,all_premises,by decide,actual_ne_legacy⟩

#print axioms pre_ready
#print axioms all_premises
#print axioms checked_counterexample
#eval (actual.turn,actual.stack.length,actual.ending,legacy.turn,legacy.stack.length)

theorem original_case_finite_advance : actual = (StablePublic.advance rules ended).state := by
  have h := dying_turn (rs := rules) (s := pre) (s' := actual) (c := roller) (t := 0)
    (first := ten) (second := none) (extra := 0)
    pre_ready rfl rfl rfl roller_wf rfl (by decide) rfl rfl quiet_starts quiet_current_end public_step
  exact h.2 (by decide)

def adjacentPre : State := {pre with order := [0,2,1,3]}
def twenty : D20 := ⟨20,by decide⟩
def actualAt (face : D20) : State :=
  settle rules (answer rules adjacentPre saveFrame [] (.d20 face none 0))
def endedAt (face : D20) : State :=
  endTurn rules {adjacentPre.updateCreature 0
    (·.deathSave (d20Total (rules.contribution roller).deathModes.resolve face none) 0)
    with stack := []} adjacentPre.heard

theorem adjacent_wf : adjacentPre.WF :=
  ⟨pre_wf.roster_wf,by decide,by decide,pre_wf.roster_ne⟩

theorem adjacent_ready : adjacentPre.Ready rules := by
  apply State.Ready.pending
  · refine ⟨adjacent_wf,by decide,?_⟩
    intro f hf
    have heq : f = saveFrame := by simpa [adjacentPre,pre] using hf
    subst f
    simp [Frame.OK,saveFrame,adjacentPre,pre,Op.diceWF]
  · rfl
  · change (saveFrame.need rules adjacentPre).isSome = true
    decide

theorem legal_adjacent_domain :
    rules.WF ∧ adjacentPre.WF ∧ adjacentPre.Ready rules ∧
    (endedAt ten).AdjacentTurn 1 ∧ (endedAt ten).actsAt 1 = true ∧
    (endedAt twenty).AdjacentTurn 1 ∧ (endedAt twenty).actsAt 1 = true ∧
    (adjacentPre.creature? 1).any (fun c => c.stable) = true :=
  ⟨rules_wf,adjacent_wf,adjacent_ready,by decide,by decide,by decide,by decide,by decide⟩

theorem non20_adjacent_control :
    actualAt ten = nextTurn rules (endedAt ten) ∧
    (actualAt ten).actorId? = some 2 ∧ (actualAt ten).stack = [] := by
  have h := dying_turn_nextTurn (rs := rules) (s := adjacentPre) (s' := actualAt ten)
    (c := roller) (t := 0) (first := ten) (second := none) (extra := 0) (p := 1)
    rules_wf adjacent_ready rfl rfl rfl roller_wf rfl (by decide) rfl rfl quiet_starts
    (by decide) (by rfl) (by decide) (by decide)
  exact ⟨h.2 (by decide),by decide,by decide⟩

theorem nat20_adjacent_control :
    (actualAt twenty).stack = [] ∧ (actualAt twenty).actorId? = some 0 ∧
      ∃ d, (actualAt twenty).creature? 0 = some d ∧ d.life = .alive ∧ d.hp = 1 := by
  have h := dying_turn_nextTurn (rs := rules) (s := adjacentPre) (s' := actualAt twenty)
    (c := roller) (t := 0) (first := twenty) (second := none) (extra := 0) (p := 1)
    rules_wf adjacent_ready rfl rfl rfl roller_wf rfl (by decide) rfl rfl quiet_starts
    (by decide) (by rfl) (by decide) (by decide)
  exact h.1 (by decide)

#print axioms dying_turn
#print axioms dying_turn_nextTurn
#print axioms checked_counterexample
#print axioms original_case_finite_advance
#print axioms legal_adjacent_domain
#print axioms non20_adjacent_control
#print axioms nat20_adjacent_control
#eval (actual.actorId?,actual.stack.length,(actualAt ten).actorId?,(actualAt ten).stack.length,
  (actualAt twenty).actorId?,(actualAt twenty).stack.length)

end Dnd.DyingTurnObstruction
