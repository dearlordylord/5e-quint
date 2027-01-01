import oracle.TargetLifetimeExamples
import oracle.ResponseOwnership

namespace Dnd.ResponseOwnershipExamples

open TargetLifetimeExamples (plain caster failedSave successfulSave attack advance question)

def responseFeature : Feature := ⟨988⟩
def recipientFeature : Feature := ⟨989⟩
def responseResource : Resource := ⟨988⟩
def responseMark : Mark := { id := 988 }

def freshEffect : EffectKind where
  id := ⟨988⟩
  contribution := { attackDice := Span.minus 1 6 }
  expiry := .startOfSource 10
  concentration := true
  perSource := true

def endOnce (breaksOld : Bool) : Instr :=
  { op := .endConcentration (if breaksOld then .source else .target),
    guard := .target [.knows recipientFeature] }

def pauseStep : Instr := { op := .saveRoll .wis (.flat 10) }
def freshStep : Instr := { op := .applyEffect freshEffect .target }

def body (breaksOld : Bool) : List Instr :=
  [pauseStep, endOnce breaksOld] ++ if breaksOld then [freshStep] else []

def response (breaksOld : Bool) : ReactionSpec where
  id := ⟨988⟩
  magic := .mundane
  trigger := .saveFailed
  role := .source
  requires := [.hasFeature responseFeature]
  targetRequires := [.hasFeature recipientFeature]
  aim := .each (.targetAnd .exempt)
  cost := { budget := { reactions := 1 }, resource := some (responseResource, 1), marks := [responseMark] }
  body := body breaksOld

def rules (b : Bool) : RuleSet := Basic.module.rules ++ Bane.module.rules ++
  { reactions := [response b], effects := [freshEffect] }

def sourceCreature := Creature.learn responseFeature (some (responseResource, 2)) caster
def recipient := Creature.learn recipientFeature none plain
def initial : State :=
  { roster := [sourceCreature, plain, recipient, plain], order := [0, 1, 2, 3], turn := 0 }
def source (s : State) : Creature := (s.creature? 0).getD sourceCreature
def first (s : State) : Creature := (s.creature? 1).getD plain
def middle (s : State) : Creature := (s.creature? 2).getD recipient
def last (s : State) : Creature := (s.creature? 3).getD plain

def cast : Input := .command (.use Bane.action.id [1, 2, 3] {})
def accept : Input := .react ⟨988⟩ { said := [(3, .exempt)] }
def volleyInput : Input := .dice []
def launched (b : Bool) := advance (rules b) initial cast
def firstCursed (b : Bool) := advance (rules b) (launched b) failedSave
def offered (b : Bool) := advance (rules b) (firstCursed b) failedSave
def awaitingVolley (b : Bool) := advance (rules b) (offered b) accept
def ordinaryFirstPause (b : Bool) := advance (rules b) (awaitingVolley b) volleyInput
def ordinarySecondPause (b : Bool) := advance (rules b) (ordinaryFirstPause b) successfulSave
def ordinaryLastSave (b : Bool) := advance (rules b) (ordinarySecondPause b) successfulSave
def ordinaryCompleted (b : Bool) := advance (rules b) (ordinaryLastSave b) failedSave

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

theorem ordinary_inputs_accepted (b : Bool) :
    step (rules b) initial cast = .ok (launched b) ∧
      step (rules b) (launched b) failedSave = .ok (firstCursed b) ∧
      step (rules b) (firstCursed b) failedSave = .ok (offered b) ∧
      step (rules b) (offered b) accept = .ok (awaitingVolley b) ∧
      step (rules b) (awaitingVolley b) volleyInput = .ok (ordinaryFirstPause b) ∧
      step (rules b) (ordinaryFirstPause b) successfulSave = .ok (ordinarySecondPause b) ∧
      step (rules b) (ordinarySecondPause b) successfulSave = .ok (ordinaryLastSave b) ∧
      step (rules b) (ordinaryLastSave b) failedSave = .ok (ordinaryCompleted b) := by
  cases b <;> exact ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem reached_offer (b : Bool) :
    run (rules b) initial [cast, failedSave, failedSave] = .ok (offered b) := by
  exact run_cons_ok.mpr ⟨launched b, (ordinary_inputs_accepted b).1,
    run_cons_ok.mpr ⟨firstCursed b, (ordinary_inputs_accepted b).2.1,
      run_cons_ok.mpr ⟨offered b, (ordinary_inputs_accepted b).2.2.1,
        run_nil (rules b) (offered b)⟩⟩⟩

theorem real_pause_questions (b : Bool) :
    question (rules b) (awaitingVolley b) = some (.dice []) ∧
      question (rules b) (ordinaryFirstPause b) = some (.d20 .normal {}) ∧
      question (rules b) (ordinarySecondPause b) = some (.d20 .normal {}) ∧
      question (rules b) (ordinaryLastSave b) = some (.d20 .normal {}) := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem real_pause_answer_reaches_loss :
    (ordinaryFirstPause true).concentrates 0 = true ∧
      (ordinarySecondPause true).concentrates 0 = true ∧
      (first (ordinarySecondPause true)).effects = [] ∧
      (middle (ordinarySecondPause true)).effects =
        [{ kind := freshEffect, source := 0, turnsLeft := 10, clock := 0 }] ∧
      (last (ordinarySecondPause true)).effects = [] ∧
      (source (ordinaryFirstPause true)).life = .alive ∧
      (source (ordinaryFirstPause true)).has .incapacitated = false := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem ordinary_resumption_recreates_old_lasting_work :
    (middle (ordinaryLastSave true)).effects =
      [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 },
        { kind := freshEffect, source := 0, turnsLeft := 10, clock := 0 }] ∧
      (last (ordinaryCompleted true)).effects =
      [{ kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 },
        { kind := freshEffect, source := 0, turnsLeft := 10, clock := 0 }] := by
  exact ⟨by decide, by decide⟩

def cursorOf : ResponseOwnership.Result → ResponseOwnership.Cursor
  | .paused c | .unsupported c => c
  | .complete s => ⟨s, [], []⟩

def opened (b : Bool) : ResponseOwnership.Cursor :=
  (ResponseOwnership.begin (rules b) (offered b) accept).toOption.getD ⟨initial, [], []⟩
def waitingVolley (b : Bool) := cursorOf (ResponseOwnership.normalize (rules b) (opened b))
def firstPause (b : Bool) := cursorOf
  ((ResponseOwnership.answer (rules b) (waitingVolley b) volleyInput).toOption.getD (.complete initial))
def secondPause (b : Bool) := cursorOf
  ((ResponseOwnership.answer (rules b) (firstPause b) successfulSave).toOption.getD (.complete initial))
def afterResponse (b : Bool) :=
  ((ResponseOwnership.answer (rules b) (secondPause b) successfulSave).toOption.getD (.complete initial)).erase

theorem owned_interface_accepts_each_answer (b : Bool) :
    ResponseOwnership.begin (rules b) (offered b) accept = .ok (opened b) ∧
      ResponseOwnership.normalize (rules b) (opened b) = .paused (waitingVolley b) ∧
      ResponseOwnership.answer (rules b) (waitingVolley b) volleyInput = .ok (.paused (firstPause b)) ∧
      ResponseOwnership.answer (rules b) (firstPause b) successfulSave = .ok (.paused (secondPause b)) ∧
      ResponseOwnership.answer (rules b) (secondPause b) successfulSave = .ok (.complete (afterResponse b)) := by
  cases b <;> exact ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem before_loss_boundary_erases_to_ordinary (b : Bool) :
    (waitingVolley b).erase = awaitingVolley b ∧
      (firstPause b).erase = ordinaryFirstPause b := by
  cases b <;> exact ⟨rfl, rfl⟩

theorem actual_real_questions_remain (b : Bool) :
    question (rules b) (firstPause b).erase = some (.d20 .normal {}) ∧
      question (rules b) (secondPause b).erase = some (.d20 .normal {}) ∧
      question (rules b) (afterResponse b) = some (.d20 .normal {}) := by
  cases b <;> exact ⟨by decide, by decide, by decide⟩

theorem intact_control_erases_to_ordinary :
    (secondPause false).erase = ordinarySecondPause false ∧
      afterResponse false = ordinaryLastSave false := by
  exact ⟨rfl, rfl⟩

def fresh : EffectInstance := { kind := freshEffect, source := 0, turnsLeft := 10, clock := 0 }
def curse : EffectInstance :=
  { kind := Bane.effect, source := 0, turnsLeft := 10, clock := 0, level := some 1 }

theorem both_fresh_siblings_survive_and_old_installer_does_not :
    (first (afterResponse true)).effects = [] ∧
      (middle (afterResponse true)).effects = [fresh] ∧
      (last (afterResponse true)).effects = [fresh] ∧
      (first (afterResponse false)).effects = [curse] ∧
      (middle (afterResponse false)).effects = [curse] ∧
      (last (afterResponse false)).effects = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

def completed (b : Bool) := advance (rules b) (afterResponse b) failedSave

theorem remaining_original_save_is_accepted (b : Bool) :
    step (rules b) (afterResponse b) failedSave = .ok (completed b) := by cases b <;> rfl

theorem remaining_save_does_not_restart_old_casting :
    (last (completed true)).effects = [fresh] ∧
      (last (completed false)).effects = [curse] ∧
      (completed true).stack = [] ∧ (completed false).stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide⟩

theorem exact_payments_marks_and_health (b : Bool) :
    (source (completed b)).budget.actions = 0 ∧
      (source (completed b)).budget.reactions = 0 ∧
      (source (completed b)).uses .spellSlot1 = 1 ∧
      (source (completed b)).uses responseResource = 1 ∧
      (source (completed b)).marks = [responseMark, .slot] ∧
      (source (completed b)).hp = 40 ∧ (first (completed b)).hp = 40 ∧
      (middle (completed b)).hp = 40 ∧ (last (completed b)).hp = 40 := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide, by decide⟩

def endTurnInput : Input := TargetLifetimeExamples.endTurn

def firstTurn (b : Bool) := advance (rules b) (completed b) endTurnInput
def middleTurn (b : Bool) := advance (rules b) (firstTurn b) endTurnInput
def lastTurn (b : Bool) := advance (rules b) (middleTurn b) endTurnInput
def attackOffered (b : Bool) := advance (rules b) (lastTurn b) attack

theorem subsequent_player_visible_attack (b : Bool) :
    step (rules b) (completed b) endTurnInput = .ok (firstTurn b) ∧
      step (rules b) (firstTurn b) endTurnInput = .ok (middleTurn b) ∧
      step (rules b) (middleTurn b) endTurnInput = .ok (lastTurn b) ∧
      (lastTurn b).actorId? = some 3 ∧
      step (rules b) (lastTurn b) attack = .ok (attackOffered b) ∧
      question (rules b) (attackOffered b) =
        some (.d20 .normal (if b then Span.minus 1 6 else Span.minus 1 4)) := by
  cases b <;> exact ⟨rfl, rfl, rfl, by decide, rfl, by decide⟩

theorem reached_later_attack (b : Bool) :
    run (rules b) (afterResponse b) [failedSave, endTurnInput, endTurnInput, endTurnInput, attack] =
      .ok (attackOffered b) := by
  exact run_cons_ok.mpr ⟨completed b, remaining_original_save_is_accepted b,
    run_cons_ok.mpr ⟨firstTurn b, (subsequent_player_visible_attack b).1,
      run_cons_ok.mpr ⟨middleTurn b, (subsequent_player_visible_attack b).2.1,
        run_cons_ok.mpr ⟨lastTurn b, (subsequent_player_visible_attack b).2.2.1,
          run_cons_ok.mpr ⟨attackOffered b, (subsequent_player_visible_attack b).2.2.2.2.1,
            run_nil (rules b) (attackOffered b)⟩⟩⟩⟩⟩

#print axioms reached_offer
#print axioms real_pause_questions
#print axioms real_pause_answer_reaches_loss
#print axioms ordinary_resumption_recreates_old_lasting_work

#print axioms owned_interface_accepts_each_answer
#print axioms before_loss_boundary_erases_to_ordinary
#print axioms intact_control_erases_to_ordinary
#print axioms both_fresh_siblings_survive_and_old_installer_does_not
#print axioms remaining_save_does_not_restart_old_casting
#print axioms exact_payments_marks_and_health
#print axioms subsequent_player_visible_attack
#print axioms reached_later_attack

end Dnd.ResponseOwnershipExamples
