import Dnd.Features.Basic
import Dnd.Features.Bane

namespace Dnd.TargetLifetimeExamples

def syntheticResponseFeature : Feature := ⟨981⟩
def syntheticResponseMark : Mark := { id := 981 }

def syntheticResponse (breaksCast : Bool) : ReactionSpec where
  id := ⟨981⟩
  magic := .mundane
  trigger := .saveFailed
  role := .target
  requires := [.hasFeature syntheticResponseFeature]
  aim := .source
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot2, 1), marks := [syntheticResponseMark] }
  body := [{ op := .endConcentration (if breaksCast then .target else .source) }]

def rules (breaksCast : Bool) : RuleSet := Basic.module.rules ++ Bane.module.rules ++
  { reactions := [syntheticResponse breaksCast] }

def plain : Creature :=
  { team := .foes, type := .humanoid, level := 1,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 40, hp := 40, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning } }

def caster : Creature := Creature.learn Bane.feature (some (.spellSlot1, 2))
  { plain with team := .party }
def reactor : Creature := Creature.learn syntheticResponseFeature (some (.spellSlot2, 2)) plain

def initial : State := { roster := [caster, plain, reactor, plain], order := [0, 1, 2, 3], turn := 0 }
def cast : Input := .command (.use Bane.action.id [1, 2, 3] {})
def failedSave : Input := .d20 ⟨1, by decide, by decide⟩
def successfulSave : Input := .d20 ⟨20, by decide, by decide⟩
def acceptResponse : Input := .react ⟨981⟩
def endTurn : Input := .command (.endTurn {})
def attack : Input := .command (.use Basic.attack.id [0] {})

def advance (rs : RuleSet) (s : State) (i : Input) : State := (step rs s i).toOption.getD s
def question (rs : RuleSet) (s : State) : Option Need := s.stack.head?.bind (·.need rs s)
def source (s : State) : Creature := (s.creature? 0).getD caster
def first (s : State) : Creature := (s.creature? 1).getD plain
def middle (s : State) : Creature := (s.creature? 2).getD reactor
def last (s : State) : Creature := (s.creature? 3).getD plain

def launched (b : Bool) := advance (rules b) initial cast
def firstCursed (b : Bool) := advance (rules b) (launched b) failedSave
def offered (b : Bool) := advance (rules b) (firstCursed b) failedSave
def responded (b : Bool) := advance (rules b) (offered b) acceptResponse
def completed (b : Bool) := advance (rules b) (responded b) failedSave
def firstTurn (b : Bool) := advance (rules b) (completed b) endTurn
def firstAttackOffered (b : Bool) := advance (rules b) (firstTurn b) attack
def middleTurn (b : Bool) := advance (rules b) (firstTurn b) endTurn
def lastTurn (b : Bool) := advance (rules b) (middleTurn b) endTurn
def attackOffered (b : Bool) := advance (rules b) (lastTurn b) attack

theorem rules_wf (b : Bool) : (rules b).WF := by cases b <;> decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl | rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem initial_ready (b : Bool) : initial.Ready (rules b) := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem cast_accepted (b : Bool) : step (rules b) initial cast = .ok (launched b) := by
  cases b <;> rfl

theorem first_save_accepted (b : Bool) :
    step (rules b) (launched b) failedSave = .ok (firstCursed b) := by cases b <;> rfl

theorem middle_save_accepted (b : Bool) :
    step (rules b) (firstCursed b) failedSave = .ok (offered b) := by cases b <;> rfl

theorem response_accepted (b : Bool) :
    step (rules b) (offered b) acceptResponse = .ok (responded b) := by cases b <;> rfl

theorem last_save_accepted (b : Bool) :
    step (rules b) (responded b) failedSave = .ok (completed b) := by cases b <;> rfl

theorem first_turn_accepted (b : Bool) :
    step (rules b) (completed b) endTurn = .ok (firstTurn b) := by cases b <;> rfl

theorem middle_turn_accepted (b : Bool) :
    step (rules b) (firstTurn b) endTurn = .ok (middleTurn b) := by cases b <;> rfl

theorem last_turn_accepted (b : Bool) :
    step (rules b) (middleTurn b) endTurn = .ok (lastTurn b) := by cases b <;> rfl

theorem attack_accepted (b : Bool) :
    step (rules b) (lastTurn b) attack = .ok (attackOffered b) := by cases b <;> rfl

theorem cast_begins_with_no_target_effect (b : Bool) :
    (launched b).concentrates 0 = false ∧
      question (rules b) (launched b) = some (.d20 .normal {}) ∧
      (source (launched b)).budget.actions = 0 ∧
      (source (launched b)).uses .spellSlot1 = 1 ∧
      (source (launched b)).marks = [.slot] := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem first_failure_establishes_genuine_concentration (b : Bool) :
    (firstCursed b).concentrates 0 = true ∧
      (first (firstCursed b)).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (middle (firstCursed b)).effects = [] ∧ (last (firstCursed b)).effects = [] ∧
      question (rules b) (firstCursed b) = some (.d20 .normal {}) := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem interruption_is_offered_after_first_curse (b : Bool) :
    (offered b).concentrates 0 = true ∧
      (first (offered b)).effects = (first (firstCursed b)).effects ∧
      (middle (offered b)).effects = [] ∧ (last (offered b)).effects = [] ∧
      (source (offered b)).life = .alive ∧
      (source (offered b)).has .incapacitated = false := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem break_cleans_earlier_curse_but_recreates_middle :
    (first (responded true)).effects = [] ∧
      (middle (responded true)).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (responded true).concentrates 0 = true ∧
      (source (responded true)).life = .alive ∧
      (source (responded true)).has .incapacitated = false := by
  exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem intact_control_retains_earlier_curse :
    (first (responded false)).effects =
      [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (middle (responded false)).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] := by
  exact ⟨by decide, by decide⟩

theorem response_preserves_later_save_and_exact_payments (b : Bool) :
    question (rules b) (responded b) = some (.d20 .normal {}) ∧
      (last (responded b)).effects = [] ∧
      (source (responded b)).budget.actions = 0 ∧
      (source (responded b)).uses .spellSlot1 = 1 ∧
      (source (responded b)).marks = [.slot] ∧
      (middle (responded b)).budget.reactions = 0 ∧
      (middle (responded b)).uses .spellSlot2 = 1 ∧
      (middle (responded b)).marks = [syntheticResponseMark, .slot] ∧
      (source (responded b)).hp = 40 ∧ (first (responded b)).hp = 40 ∧
      (middle (responded b)).hp = 40 ∧ (last (responded b)).hp = 40 := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem later_failure_applies_same_penalty_after_break (b : Bool) :
    (last (completed b)).effects =
      [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (completed b).stack = [] ∧
      (source (completed b)).budget.actions = 0 ∧
      (source (completed b)).uses .spellSlot1 = 1 ∧
      (source (completed b)).marks = [.slot] ∧
      (middle (completed b)).budget.reactions = 0 ∧
      (middle (completed b)).uses .spellSlot2 = 1 := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem actual_later_attack_has_minus_d4_even_after_break (b : Bool) :
    (lastTurn b).actorId? = some 3 ∧
      question (rules b) (attackOffered b) = some (.d20 .normal (Span.minus 1 4)) ∧
      (source (attackOffered b)).hp = 40 ∧ (last (attackOffered b)).hp = 40 ∧
      (source (attackOffered b)).uses .spellSlot1 = 1 ∧
      (middle (attackOffered b)).uses .spellSlot2 = 1 := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem first_attack_accepted (b : Bool) :
    step (rules b) (firstTurn b) attack = .ok (firstAttackOffered b) := by cases b <;> rfl

theorem earlier_cleanup_changes_actual_next_attack (b : Bool) :
    (firstTurn b).actorId? = some 1 ∧
      question (rules b) (firstAttackOffered b) =
        some (.d20 .normal (if b then {} else Span.minus 1 4)) := by
  cases b <;> exact ⟨by decide, by decide⟩

def throughCast : List Input := [cast, failedSave, failedSave, acceptResponse, failedSave]
def throughFirstAttack : List Input := throughCast ++ [endTurn, attack]
def throughAttack : List Input := throughCast ++ [endTurn, endTurn, endTurn, attack]

theorem cast_reached (b : Bool) : run (rules b) initial throughCast = .ok (completed b) := by
  exact run_cons_ok.mpr ⟨launched b, cast_accepted b,
    run_cons_ok.mpr ⟨firstCursed b, first_save_accepted b,
      run_cons_ok.mpr ⟨offered b, middle_save_accepted b,
        run_cons_ok.mpr ⟨responded b, response_accepted b,
          run_cons_ok.mpr ⟨completed b, last_save_accepted b, run_nil (rules b) (completed b)⟩⟩⟩⟩⟩

theorem attack_reached (b : Bool) : run (rules b) initial throughAttack = .ok (attackOffered b) := by
  exact run_cons_ok.mpr ⟨launched b, cast_accepted b,
    run_cons_ok.mpr ⟨firstCursed b, first_save_accepted b,
      run_cons_ok.mpr ⟨offered b, middle_save_accepted b,
        run_cons_ok.mpr ⟨responded b, response_accepted b,
          run_cons_ok.mpr ⟨completed b, last_save_accepted b,
            run_cons_ok.mpr ⟨firstTurn b, first_turn_accepted b,
              run_cons_ok.mpr ⟨middleTurn b, middle_turn_accepted b,
                run_cons_ok.mpr ⟨lastTurn b, last_turn_accepted b,
                  run_cons_ok.mpr ⟨attackOffered b, attack_accepted b,
                    run_nil (rules b) (attackOffered b)⟩⟩⟩⟩⟩⟩⟩⟩⟩

theorem first_attack_reached (b : Bool) :
    run (rules b) initial throughFirstAttack = .ok (firstAttackOffered b) := by
  exact run_cons_ok.mpr ⟨launched b, cast_accepted b,
    run_cons_ok.mpr ⟨firstCursed b, first_save_accepted b,
      run_cons_ok.mpr ⟨offered b, middle_save_accepted b,
        run_cons_ok.mpr ⟨responded b, response_accepted b,
          run_cons_ok.mpr ⟨completed b, last_save_accepted b,
            run_cons_ok.mpr ⟨firstTurn b, first_turn_accepted b,
              run_cons_ok.mpr ⟨firstAttackOffered b, first_attack_accepted b,
                run_nil (rules b) (firstAttackOffered b)⟩⟩⟩⟩⟩⟩⟩

def absenceCast : Input := .command (.use Bane.action.id [1, 3] {})
def absenceLaunched := advance (rules true) initial absenceCast
def absenceFirstSaved := advance (rules true) absenceLaunched successfulSave
def absenceCompleted := advance (rules true) absenceFirstSaved failedSave

theorem absence_control_reached :
    step (rules true) initial absenceCast = .ok absenceLaunched ∧
      step (rules true) absenceLaunched successfulSave = .ok absenceFirstSaved ∧
      step (rules true) absenceFirstSaved failedSave = .ok absenceCompleted ∧
      run (rules true) initial [absenceCast, successfulSave, failedSave] = .ok absenceCompleted := by
  exact ⟨rfl, rfl, rfl, rfl⟩

theorem successful_first_save_is_not_broken_lifetime :
    absenceFirstSaved.concentrates 0 = false ∧
      (first absenceFirstSaved).effects = [] ∧ (last absenceFirstSaved).effects = [] ∧
      question (rules true) absenceFirstSaved = some (.d20 .normal {}) ∧
      (last absenceCompleted).effects =
        [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }] ∧
      (first absenceCompleted).effects = [] ∧ absenceCompleted.concentrates 0 = true ∧
      (source absenceCompleted).budget.actions = 0 ∧
      (source absenceCompleted).uses .spellSlot1 = 1 ∧
      (source absenceCompleted).marks = [.slot] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide⟩

end Dnd.TargetLifetimeExamples
