import Dnd.Features.Counterspell

/-!
Synthetic authored data checks source installation without a Moonbeam identity.
The recipients receive only marks. An announcement response requires the newly
installed source, so its mark observes when installation becomes visible.
-/

namespace Dnd.SourceInstallExamples

def sourceKind : EffectKind where
  id := ⟨970⟩
  expiry := .endOfBearer 3
  concentration := true
  stacks := true

def targetMark : Mark := { id := 970 }
def observedMark : Mark := { id := 972 }

def spell (setup : Bool) : ActionSpec where
  id := ⟨970⟩
  magic := .spell 4
  requires := [.hasFeature ⟨970⟩]
  cost := { budget := { actions := 1 }, resource := some (Resource.spellSlot 4, 1) }
  targeting := .creatures 2
  concentration := true
  sourceEffect := if setup then some sourceKind else none
  announces := some 970
  body := [{ op := .mark targetMark .target }]

def observes : ReactionSpec where
  id := ⟨972⟩
  magic := .mundane
  trigger := .announced 970
  role := .source
  requires := [.hasEffect sourceKind.id]
  forced := true
  aim := .self
  cost := {}
  body := [{ op := .mark observedMark .source }]

def plain : Creature :=
  { team := .foes, type := .humanoid, level := 1,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 40, hp := 40, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning } }

def caster : Creature := Creature.learn ⟨970⟩ (some (Resource.spellSlot 4, 2))
  { plain with team := .party }

def initial : State := { roster := [caster, plain, plain], order := [0, 1, 2], turn := 0 }
def rules (setup : Bool) : RuleSet :=
  { actions := [spell setup], reactions := [observes], effects := [sourceKind] }

/-- Caller facts cannot override the authored casting identity or level. -/
def cast : Input := .command (.use ⟨970⟩ [1, 2] { level := some 99, magic := .mundane })

/-- Exact public-step equalities qualify every use of this selector. -/
def advance (rs : RuleSet) (s : State) (i : Input) : State := (step rs s i).toOption.getD s
def completed (setup : Bool) : State := advance (rules setup) initial cast
def source (s : State) : Creature := (s.creature? 0).getD caster
def first (s : State) : Creature := (s.creature? 1).getD plain
def second (s : State) : Creature := (s.creature? 2).getD plain

theorem rules_wf (setup : Bool) : (rules setup).WF := by cases setup <;> decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem initial_ready (setup : Bool) : initial.Ready (rules setup) := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem cast_reached (setup : Bool) :
    step (rules setup) initial cast = .ok (completed setup) ∧
      run (rules setup) initial [cast] = .ok (completed setup) := by
  cases setup <;> exact ⟨rfl, rfl⟩

theorem source_installs_once_with_actual_cast_facts :
    (source (completed true)).effects =
      [{ kind := sourceKind, source := 0, turnsLeft := 4, clock := 0, level := some 4 }] ∧
      (first (completed true)).effects = [] ∧ (second (completed true)).effects = [] ∧
      (completed true).stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide⟩

theorem default_source_field_stays_absent : (source (completed false)).effects = [] := by decide

theorem announcement_observes_installed_state (setup : Bool) :
    (source (completed setup)).marks.contains observedMark = setup := by cases setup <;> decide

def unfunded : State := initial.updateCreature 0 (fun c => { c with resources := [] })

theorem unfunded_cast_refused : step (rules true) unfunded cast = .error .noResourceLeft := by rfl

theorem target_work_and_payment (setup : Bool) :
    (source (completed setup)).budget.actions = 0 ∧
      (source (completed setup)).uses (Resource.spellSlot 4) = 1 ∧
      (source (completed setup)).marks.contains .slot = true ∧
      (first (completed setup)).marks = [targetMark] ∧
      (second (completed setup)).marks = [targetMark] ∧
      (first (completed setup)).hp = 40 ∧ (second (completed setup)).hp = 40 := by
  cases setup <;> exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem unsupported_source_shapes_refused :
    ¬ { spell true with magic := .mundane }.WF ∧
      ¬ { spell true with sourceEffect := some { sourceKind with conditions := [.prone] } }.WF ∧
      ¬ { spell true with sourceEffect := some { sourceKind with bars := [.reaction] } }.WF ∧
      ¬ { spell true with sourceEffect := some { sourceKind with lingers := true } }.WF ∧
      ¬ { spell true with sourceEffect := some { sourceKind with during := some ⟨974⟩ } }.WF ∧
      ¬ { spell true with sourceEffect := some { sourceKind with pins := [⟨974⟩] } }.WF ∧
      ¬ { spell true with sourceEffect := some { sourceKind with tethered := true } }.WF ∧
      ¬ { spell true with sourceEffect := some { sourceKind with clinging := true } }.WF ∧
      ¬ { spell true with concentration := false }.WF ∧
      ¬ { rules true with effects := [] }.WF := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide⟩

def reactor : Creature := Creature.learn Counterspell.feature (some (.spellSlot3, 2)) plain
def counterInitial : State := { initial with roster := [caster, reactor, plain] }
def counterRules : RuleSet := rules true ++ Counterspell.module.rules
def launched := advance counterRules counterInitial cast
def countered := advance counterRules launched (.react Counterspell.reaction.id)
def failedSave : Input := .d20 ⟨1, by decide, by decide⟩
def cancelled := advance counterRules countered failedSave

theorem counterspell_rules_wf : counterRules.WF := by decide

theorem counterspell_initial_wf : counterInitial.WF := by
  constructor
  · intro c hc
    simp [counterInitial, initial] at hc
    rcases hc with rfl | rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem counterspell_initial_ready : counterInitial.Ready counterRules := by
  apply State.Ready.pending
  · exact ⟨counterspell_initial_wf, by decide, by simp [counterInitial, initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem counterspell_reached :
    step counterRules counterInitial cast = .ok launched ∧
      step counterRules launched (.react Counterspell.reaction.id) = .ok countered ∧
      step counterRules countered failedSave = .ok cancelled ∧
      run counterRules counterInitial [cast, .react Counterspell.reaction.id, failedSave] =
        .ok cancelled := by
  exact ⟨rfl, rfl, rfl, rfl⟩

theorem counterspell_precedes_installation :
    (source launched).effects = [] ∧ (source countered).effects = [] ∧
      (source cancelled).effects = [] ∧ cancelled.stack = [] ∧
      (source cancelled).budget.actions = 0 ∧
      (source cancelled).uses (Resource.spellSlot 4) = 2 ∧ (source cancelled).marks = [] ∧
      (first cancelled).budget.reactions = 0 ∧ (first cancelled).uses .spellSlot3 = 1 ∧
      (first cancelled).marks = [.slot] ∧ (second cancelled).marks = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide, by decide⟩

def incapacity : EffectKind where
  id := ⟨971⟩
  expiry := .endOfSource 1
  conditions := [.incapacitated]

def interrupt : ReactionSpec where
  id := ⟨971⟩
  magic := .mundane
  trigger := .casts
  role := .other
  requires := [.hasFeature ⟨971⟩]
  aim := .source
  cost := { budget := { reactions := 1 } }
  body := [{ op := .applyEffect incapacity .target }]

def interruptInitial : State :=
  { initial with roster := [caster, Creature.learn ⟨971⟩ none plain, plain] }
def interruptRules : RuleSet := rules true ++ { reactions := [interrupt], effects := [incapacity] }
def interruptOffered := advance interruptRules interruptInitial cast
def interrupted := advance interruptRules interruptOffered (.react interrupt.id)

theorem interruption_rules_wf : interruptRules.WF := by decide

theorem interruption_initial_wf : interruptInitial.WF := by
  constructor
  · intro c hc
    simp [interruptInitial, initial] at hc
    rcases hc with rfl | rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem interruption_initial_ready : interruptInitial.Ready interruptRules := by
  apply State.Ready.pending
  · exact ⟨interruption_initial_wf, by decide, by simp [interruptInitial, initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem interruption_reached :
    step interruptRules interruptInitial cast = .ok interruptOffered ∧
      step interruptRules interruptOffered (.react interrupt.id) = .ok interrupted ∧
      run interruptRules interruptInitial [cast, .react interrupt.id] = .ok interrupted := by
  exact ⟨rfl, rfl, rfl⟩

theorem incapacitated_caster_does_not_recreate_concentration :
    (source interrupted).has .incapacitated = true ∧
      (source interrupted).effects.any (·.kind.id == sourceKind.id) = false ∧
      (source interrupted).budget.actions = 0 ∧ (source interrupted).uses (Resource.spellSlot 4) = 1 ∧
      (first interrupted).marks = [targetMark] ∧ (second interrupted).marks = [targetMark] ∧
      (first interrupted).budget.reactions = 0 ∧ interrupted.stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

end Dnd.SourceInstallExamples
