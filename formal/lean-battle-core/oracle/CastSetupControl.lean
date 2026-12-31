import Dnd.Features.Basic
import Dnd.Features.Fireball
import Dnd.Features.Moonbeam

/-!
An existing unaffected multi-target spell: Fireball has no lasting setup in
its per-recipient body. A visibly synthetic paid failed-save response ends
either the caster's already-existing Moonbeam or the responder's own empty
Concentration. Both are legal responses in these laboratory rules. Neither
response is an SRD spell or feature. This checks the Lean model only.
-/

namespace Dnd.CastSetupControl

def responseFeature : Feature := ⟨932⟩
def responseMark : Mark := { id := 932 }

def response (endsCaster : Bool) : ReactionSpec where
  id := ⟨932⟩
  magic := .mundane
  trigger := .saveFailed
  role := .target
  requires := [.hasFeature responseFeature]
  aim := .source
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1), marks := [responseMark] }
  body := [{ op := .endConcentration (if endsCaster then .target else .source) }]

def rules (e : Bool) : RuleSet := Basic.module.rules ++ Fireball.module.rules ++
  Moonbeam.module.rules ++ { reactions := [response e] }

def plain : Creature :=
  { team := .foes, type := .humanoid, level := 1,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 40, hp := 40, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning } }

def caster : Creature := Creature.learn Fireball.fireballFeature (some (.spellSlot3, 2))
  { plain with team := .party, effects := [{ kind := Moonbeam.beam, source := 0, turnsLeft := 10, level := some 2 }] }

def reactor : Creature := Creature.learn responseFeature (some (.spellSlot1, 2)) plain
def initial : State := { roster := [caster, reactor, plain], order := [0, 1, 2], turn := 0 }

def cast : Input := .command (.use Fireball.fireball.id [1, 2] {})
def sharedDamage : Input := .dice [12]
def failedSave : Input := .d20 ⟨1, by decide, by decide⟩
def acceptResponse : Input := .react ⟨932⟩
def deliverDamage : Input := .dice []

/-- Successful public-step equalities below qualify every use of this selector. -/
def advance (rs : RuleSet) (s : State) (input : Input) : State :=
  (step rs s input).toOption.getD s

def source (s : State) : Creature := (s.creature? 0).getD caster
def first (s : State) : Creature := (s.creature? 1).getD reactor
def second (s : State) : Creature := (s.creature? 2).getD plain
def beamPresent (s : State) : Bool := (source s).effects.any (·.kind.id == Moonbeam.beam.id)

def launched (e : Bool) := advance (rules e) initial cast
def rolled (e : Bool) := advance (rules e) (launched e) sharedDamage
def offered (e : Bool) := advance (rules e) (rolled e) failedSave
def responded (e : Bool) := advance (rules e) (offered e) acceptResponse
def delivered (e : Bool) := advance (rules e) (responded e) deliverDamage
def completed (e : Bool) := advance (rules e) (delivered e) failedSave

theorem rules_wf (e : Bool) : (rules e).WF := by cases e <;> decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem initial_ready (e : Bool) : initial.Ready (rules e) := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem accepted_steps (e : Bool) :
    step (rules e) initial cast = .ok (launched e) ∧
      step (rules e) (launched e) sharedDamage = .ok (rolled e) ∧
      step (rules e) (rolled e) failedSave = .ok (offered e) ∧
      step (rules e) (offered e) acceptResponse = .ok (responded e) ∧
      step (rules e) (responded e) deliverDamage = .ok (delivered e) ∧
      step (rules e) (delivered e) failedSave = .ok (completed e) := by
  cases e <;> exact ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem completed_reached (e : Bool) :
    run (rules e) initial [cast, sharedDamage, failedSave, acceptResponse, deliverDamage, failedSave] =
      .ok (completed e) := by
  obtain ⟨h₁, h₂, h₃, h₄, h₅, h₆⟩ := accepted_steps e
  exact run_cons_ok.mpr ⟨launched e, h₁,
    run_cons_ok.mpr ⟨rolled e, h₂,
      run_cons_ok.mpr ⟨offered e, h₃,
        run_cons_ok.mpr ⟨responded e, h₄,
          run_cons_ok.mpr ⟨delivered e, h₅,
            run_cons_ok.mpr ⟨completed e, h₆, run_nil (rules e) (completed e)⟩⟩⟩⟩⟩⟩

theorem response_is_reached_before_damage (e : Bool) :
    beamPresent (offered e) = true ∧
      (first (offered e)).hp = 40 ∧ (second (offered e)).hp = 40 ∧
      (match (offered e).stack.head? with
        | some (.offer r spec ctx) => r == 1 && spec == response e &&
            ctx.source == 0 && ctx.target == 1 && ctx.saved == some false
        | _ => false) = true := by
  cases e <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem paid_response_changes_only_the_matched_source (e : Bool) :
    beamPresent (responded e) = !e ∧
      (first (responded e)).budget.reactions = 0 ∧
      (first (responded e)).uses .spellSlot1 = 1 ∧
      (first (responded e)).marks = [responseMark, .slot] := by
  cases e <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem second_recipient_does_not_recreate_setup (e : Bool) :
    beamPresent (delivered e) = !e ∧ beamPresent (completed e) = !e ∧
      (first (completed e)).hp = 28 ∧ (second (completed e)).hp = 28 ∧
      (completed e).stack = [] := by
  cases e <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem original_and_response_costs_remain_paid (e : Bool) :
    (source (completed e)).budget.actions = 0 ∧
      (source (completed e)).uses .spellSlot3 = 1 ∧
      (source (completed e)).marks = [.slot] ∧
      (first (completed e)).budget.reactions = 0 ∧
      (first (completed e)).uses .spellSlot1 = 1 ∧
      (first (completed e)).marks = [responseMark, .slot] := by
  cases e <;> exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

end Dnd.CastSetupControl
