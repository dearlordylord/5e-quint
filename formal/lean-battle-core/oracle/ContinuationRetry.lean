import Dnd.Features.Basic
import Dnd.Features.Shield

/-!
A retained native damage question and reconstruction from the immutable attack
prefix agree by the existing `run_append` law. The reached prefix includes one
paid Shield. Refusal is not an accepted input. Brutal Strike, simultaneous-effect
order and partial batches of TypeScript replies are outside the native model.
-/

namespace Dnd.ContinuationRetry

def rules : RuleSet := Basic.module.rules ++ Shield.module.rules

def weapon : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing,
    toHit := some 3, flat := some 2 }

def attacker : Creature :=
  { team := .party, type := .humanoid, level := 1,
    abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 },
    maxHp := 200, hp := 200, armorClass := 10, weapon }

def defender : Creature := Creature.learn Shield.feature (some (.spellSlot1, 2))
  { attacker with team := .foes }

def initial : State := { roster := [attacker, defender], order := [0, 1], turn := 0 }
def attack : Input := .command (.use Basic.attack.id [1] {})
def hit : Input := .d20 ⟨12, by decide, by decide⟩
def shield : Input := .react Shield.reaction.id
def wrong : Input := .d20 ⟨7, by decide, by decide⟩
def damage : Input := .dice [3]
def endTurnInput : Input := .command (.endTurn {})

/-- Every use below is accompanied by a proof that the public step succeeds. -/
def advance (s : State) (input : Input) : State :=
  (step rules s input).toOption.getD s

def attackPending := advance initial attack
def shieldOffered := advance attackPending hit
def retained := advance shieldOffered shield
def completed := advance retained damage
def nextTurn := advance completed endTurnInput

def acceptedPrefix : List Input := [attack, hit, shield]
def legalSuffix : List Input := [damage, endTurnInput]

def attackCtx : Ctx :=
  { source := 0, target := 1,
    attack := some {
      face := ⟨12, by decide, by decide⟩, ability := .str, bonus := 3,
      weapon := some weapon, melee := true } }

def damageBody : List Instr :=
  [{ op := .damage [.weapon], guard := .hit }, { op := .aftermath, guard := .hit }]

def defenderObservation (s : State) :=
  (s.creature? 1).map fun c =>
    (c.hp, c.budget.reactions, c.uses .spellSlot1, c.effects.map (·.kind.id))

theorem rules_wf : rules.WF := by decide
theorem attacker_wf : attacker.WF := by decide
theorem defender_wf : defender.WF := by decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl
    · exact attacker_wf
    · exact defender_wf
  · decide
  · decide
  · decide

theorem initial_ready : initial.Ready rules := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem attack_accepted : step rules initial attack = .ok attackPending := by rfl
theorem hit_accepted : step rules attackPending hit = .ok shieldOffered := by rfl
theorem shield_accepted : step rules shieldOffered shield = .ok retained := by rfl

theorem actual_reached_prefix : run rules initial acceptedPrefix = .ok retained := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨shieldOffered, hit_accepted,
      run_cons_ok.mpr ⟨retained, shield_accepted, run_nil rules retained⟩⟩⟩

theorem retained_ready : retained.Ready rules :=
  run_ready rules_wf initial_ready actual_reached_prefix

theorem offered_caller : shieldOffered.stack =
    [.offer 1 Shield.reaction attackCtx, .proc attackCtx damageBody] := by decide

theorem pending_caller : retained.stack = [.proc attackCtx damageBody] := by decide

theorem pending_question : (Frame.proc attackCtx damageBody).need rules retained =
    some (.dice [{ count := 1, sides := 6 }]) := by decide

theorem price_and_effect :
    defenderObservation initial = some (200, 1, 2, []) ∧
      defenderObservation retained = some (200, 0, 1, [Shield.effect.id]) ∧
      (retained.creature? 0).map (·.budget.actions) = some 0 ∧
      rules.outcomeOf retained attackCtx = some .hit := by decide

theorem refusal_excluded_from_prefix : wrong ∉ acceptedPrefix := by decide

theorem wrong_refused : step rules retained wrong = .error .unexpectedInput := by rfl
theorem damage_accepted : step rules retained damage = .ok completed := by rfl
theorem end_turn_accepted : step rules completed endTurnInput = .ok nextTurn := by rfl

/-- Reconstruction starts at the original state, not the already paid state.
The suffix can include a refusal; the accepted prefix never includes one. -/
theorem reconstruction_eq_retained (suffix : List Input) :
    run rules initial (acceptedPrefix ++ suffix) = run rules retained suffix := by
  rw [run_append, actual_reached_prefix]
  rfl

theorem refusal_and_legal_retry :
    run rules initial (acceptedPrefix ++ [wrong]) = .error .unexpectedInput ∧
      step rules retained wrong = .error .unexpectedInput ∧
      run rules initial (acceptedPrefix ++ legalSuffix) = .ok nextTurn ∧
      run rules retained legalSuffix = .ok nextTurn := by
  have hlegal : run rules retained legalSuffix = .ok nextTurn :=
    run_cons_ok.mpr ⟨completed, damage_accepted,
      run_cons_ok.mpr ⟨nextTurn, end_turn_accepted, run_nil rules nextTurn⟩⟩
  refine ⟨?_, wrong_refused, ?_, hlegal⟩
  · rw [reconstruction_eq_retained]
    exact wrong_refused
  · rw [reconstruction_eq_retained]
    exact hlegal

theorem completed_once :
    defenderObservation completed = some (195, 0, 1, [Shield.effect.id]) ∧
      completed.stack = [] ∧ completed.actorId? = some 0 := by decide

theorem actual_next_turn :
    nextTurn.actorId? = some 1 ∧ nextTurn.stack = [] ∧
      defenderObservation nextTurn = some (195, 1, 1, []) ∧
      (nextTurn.creature? 0).map (fun c => (c.hp, c.budget.actions)) = some (200, 0) := by decide

/-- A planted replay mistake calls the old accepted Shield answer against the
mutated state. This bypasses the current public frontier and its eligibility
check. It is not a legal public input history. -/
def stalePayment : State :=
  match shieldOffered.stack with
  | f :: rest => settle rules (answer rules retained f rest shield)
  | [] => retained

theorem public_shield_refused : step rules retained shield = .error .unexpectedInput := by rfl

theorem matched_settle : settle rules retained = retained := by decide

theorem stale_payment_reached :
    stalePayment = settle rules
      (answer rules retained (.offer 1 Shield.reaction attackCtx)
        [.proc attackCtx damageBody] shield) := by
  unfold stalePayment
  rw [offered_caller]

theorem repeated_payment_differs :
    defenderObservation stalePayment = some (200, 0, 0, [Shield.effect.id]) ∧
      stalePayment.stack = retained.stack ∧
      defenderObservation (settle rules retained) = some (200, 0, 1, [Shield.effect.id]) ∧
      stalePayment ≠ retained := by decide

#print axioms actual_reached_prefix
#print axioms retained_ready
#print axioms reconstruction_eq_retained
#print axioms refusal_and_legal_retry
#print axioms actual_next_turn
#print axioms stale_payment_reached
#print axioms repeated_payment_differs

end Dnd.ContinuationRetry
