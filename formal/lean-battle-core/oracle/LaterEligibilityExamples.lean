import Dnd.Features.HitChoices
import oracle.LaterEligibilityLaw

/-!
Visibly synthetic defensive response. After being hit, the defender may spend
a Reaction, a first-level slot and a once-per-turn mark to apply an effect to
the attacker. The matched records differ only in whether it grants Stunned.
This response is not an SRD feature or spell identity. The later source
response is the existing first-level Divine Smite record against a humanoid.
Both choices qualify when spawned. The current interpreter lets the defender
resolve before the source. Only the unpaid conditional Smite loses its offer;
the paid defense and the pending attack damage remain.
-/

namespace Dnd.LaterEligibilityExamples

def defenseFeature : Feature := ⟨921⟩
def defenseMark : Mark := { id := 921 }

def interruption (stuns : Bool) : EffectKind where
  id := ⟨921⟩
  conditions := if stuns then [.stunned] else []
  expiry := .startOfSource 1

def defense (stuns : Bool) : ReactionSpec where
  id := ⟨921⟩
  magic := .mundane
  trigger := .attackHit
  role := .target
  requires := [.hasFeature defenseFeature]
  aim := .source
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1), marks := [defenseMark] }
  body := [{ op := .applyEffect (interruption stuns) .target }]

def follow : ReactionSpec := HitChoices.smite 341 1 0 (.notOfType [.fiend, .undead])

def rules (stuns : Bool) : RuleSet := Basic.module.rules ++
  { reactions := [defense stuns, follow], effects := [interruption stuns] }

def weapon : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing,
    toHit := some 3, flat := some 2 }

def attacker : Creature := Creature.learn ⟨341⟩ (some (.spellSlot1, 2))
  { team := .party, type := .humanoid, level := 1,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 40, hp := 40, armorClass := 10, weapon }

def defender : Creature := Creature.learn defenseFeature (some (.spellSlot1, 2))
  { attacker with team := .foes, features := [], resources := [] }

def initial : State := { roster := [attacker, defender], order := [0, 1], turn := 0 }
def attack : Input := .command (.use Basic.attack.id [1] {})
def roll : Input := .d20 ⟨9, by decide, by decide⟩
def acceptDefense : Input := .react ⟨921⟩
def acceptFollow : Input := .react ⟨341⟩
def damage (b : Bool) : Input := if b then .dice [3] else .dice [3, 9]
def endTurnInput : Input := .command (.endTurn {})
def nextAttack : Input := .command (.use Basic.attack.id [0] {})

/-- Each use below has a successful public-step equality. -/
def advance (rs : RuleSet) (s : State) (input : Input) : State :=
  (step rs s input).toOption.getD s

def question (rs : RuleSet) (s : State) : Option Need :=
  s.stack.head?.bind (·.need rs s)

def source (s : State) : Creature := (s.creature? 0).getD attacker
def target (s : State) : Creature := (s.creature? 1).getD defender

def attackCtx : Ctx :=
  { source := 0, target := 1,
    attack := some {
      face := ⟨9, by decide, by decide⟩,
      ability := .str, bonus := 3, weapon := some weapon, melee := true } }

def damageBody : List Instr :=
  [{ op := .damage [.weapon], guard := .hit }, { op := .aftermath, guard := .hit }]

def pending (b : Bool) := advance (rules b) initial attack
def offered (b : Bool) := advance (rules b) (pending b) roll
def interrupted (b : Bool) := advance (rules b) (offered b) acceptDefense
def followed := advance (rules false) (interrupted false) acceptFollow
def completed (b : Bool) :=
  advance (rules b) (if b then interrupted true else followed) (damage b)
def ended (b : Bool) := advance (rules b) (completed b) endTurnInput
def nextPending (b : Bool) := advance (rules b) (ended b) nextAttack

theorem rules_wf (b : Bool) : (rules b).WF := by cases b <;> decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem initial_ready (b : Bool) : initial.Ready (rules b) := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem attack_accepted (b : Bool) : step (rules b) initial attack = .ok (pending b) := by
  cases b <;> rfl

theorem roll_accepted (b : Bool) : step (rules b) (pending b) roll = .ok (offered b) := by
  cases b <;> rfl

theorem defense_accepted (b : Bool) :
    step (rules b) (offered b) acceptDefense = .ok (interrupted b) := by
  cases b <;> rfl

theorem interrupted_reached (b : Bool) :
    run (rules b) initial [attack, roll, acceptDefense] = .ok (interrupted b) := by
  exact run_cons_ok.mpr ⟨pending b, attack_accepted b,
    run_cons_ok.mpr ⟨offered b, roll_accepted b,
      run_cons_ok.mpr ⟨interrupted b, defense_accepted b,
        run_nil (rules b) (interrupted b)⟩⟩⟩

theorem only_condition_changes :
    interruption true = { interruption false with conditions := [.stunned] } := by rfl

theorem both_original_choices_eligible (b : Bool) :
    eligible (rules b) (offered b) attackCtx 1 (defense b) = true ∧
      eligible (rules b) (offered b) attackCtx 0 follow = true ∧
      (offered b).stack = [.offer 1 (defense b) attackCtx,
        .offer 0 follow attackCtx, .proc attackCtx damageBody] ∧
      question (rules b) (offered b) = some (.choice ⟨921⟩) := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem first_consequential_difference :
    question (rules true) (interrupted true) = some (.dice [{ count := 1, sides := 6 }]) ∧
      question (rules false) (interrupted false) = some (.choice follow.id) ∧
      (target (interrupted true)).hp = 40 ∧
      (target (interrupted false)).hp = 40 ∧
      (source (interrupted true)).has .stunned = true ∧
      (source (interrupted false)).has .stunned = false := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem paid_defense_retained (b : Bool) :
    target (interrupted b) = Creature.pay (defense b).price defender ∧
      (target (interrupted b)).budget.reactions = 0 ∧
      (target (interrupted b)).uses .spellSlot1 = 1 ∧
      (target (interrupted b)).marks = [defenseMark, .slot] := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem skipped_follow_preserves_cost_and_damage :
    (source (interrupted true)).budget.bonusActions = 1 ∧
      (source (interrupted true)).uses .spellSlot1 = 2 ∧
      (source (interrupted true)).marks = [] ∧
      (interrupted true).stack = [.proc attackCtx damageBody] ∧
      eligible (rules true) (interrupted true) attackCtx 0 follow = false ∧
      (source (interrupted true)).lacks follow.price = some .barred := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩


theorem law_derives_actual_skip :
    eligible (rules true) (interrupted true) attackCtx 0 follow = false ∧
      Frame.need (rules true) (interrupted true) (.offer 0 follow attackCtx) = none ∧
      unwind (rules true) [.offer 0 follow attackCtx, .proc attackCtx damageBody]
        (interrupted true) =
      unwind (rules true) [.proc attackCtx damageBody] (interrupted true) := by
  exact (LaterEligibilityLaw.stunned_offer_skipped
    (rs := rules true) (s := interrupted true) (ctx := attackCtx) (r := 0)
    (spec := follow) (c := source (offered true)) (k := interruption true)
    (x := 1) (t := 1) (own := false) (level := none) (counter := .bonusAction)
    [.proc attackCtx damageBody] (by decide) (by decide) rfl rfl (by decide)
    (by decide) (by decide) (by decide) rfl).2

theorem law_preserves_actual_paid_state :
    unwind (rules true) [.offer 0 follow attackCtx, .proc attackCtx damageBody]
      (interrupted true) = { interrupted true with stack := [.proc attackCtx damageBody] } := by
  exact LaterEligibilityLaw.skipped_to_next_question
    (rs := rules true) (s := interrupted true) (ctx := attackCtx) (r := 0)
    (spec := follow) (c := source (offered true)) (k := interruption true)
    (x := 1) (t := 1) (own := false) (level := none) (counter := .bonusAction)
    [] (by decide) (by decide) rfl rfl (by decide) (by decide) (by decide)
    (by decide) rfl (by decide)

theorem skipped_follow_answer_refused :
    step (rules true) (interrupted true) acceptFollow = .error .unexpectedInput := by rfl

theorem control_follow_accepted :
    step (rules false) (interrupted false) acceptFollow = .ok followed := by rfl

theorem control_follow_paid_and_applied :
    (source followed).budget.bonusActions = 0 ∧
      (source followed).uses .spellSlot1 = 1 ∧
      (source followed).marks = [.slot] ∧
      (target followed).budget.reactions = 0 ∧
      (target followed).uses .spellSlot1 = 1 ∧
      (target followed).marks = [defenseMark, .slot] ∧
      question (rules false) followed = some (.dice [{ count := 1, sides := 6 },
        { count := 2, sides := 8 }]) := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem damage_accepted (b : Bool) :
    step (rules b) (if b then interrupted true else followed) (damage b) = .ok (completed b) := by
  cases b <;> rfl

theorem damage_retains_paid_prefix (b : Bool) :
    (target (completed b)).hp = (if b then 35 else 26) ∧
      (target (completed b)).budget.reactions = 0 ∧
      (target (completed b)).uses .spellSlot1 = 1 ∧
      (target (completed b)).marks = [defenseMark, .slot] ∧
      (completed b).stack = [] := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩


theorem original_attack_action_stays_paid (b : Bool) :
    (source (interrupted b)).budget.actions = 0 ∧
      (source (completed b)).budget.actions = 0 := by
  cases b <;> exact ⟨by decide, by decide⟩

theorem end_turn_accepted (b : Bool) :
    step (rules b) (completed b) endTurnInput = .ok (ended b) := by
  cases b <;> rfl

theorem next_action_accepted (b : Bool) :
    (ended b).actorId? = some 1 ∧
      step (rules b) (ended b) nextAttack = .ok (nextPending b) ∧
      question (rules b) (nextPending b) = some (.d20 .normal {}) := by
  cases b <;> exact ⟨by decide, by rfl, by decide⟩

/-- Private planted admission fault. The public history first reaches the paid
effect-bearing state. This experiment then bypasses `step` and feeds its saved
offer to `answer`, reusing eligibility from before the effect.
-/
def staleAdmission (b : Bool) : State :=
  settle (rules b) (answer (rules b) (interrupted b)
    (.offer 0 follow attackCtx) [.proc attackCtx damageBody] acceptFollow)

theorem fault_reached_after_paid_prefix :
    run (rules true) initial [attack, roll, acceptDefense] = .ok (interrupted true) ∧
      eligible (rules true) (offered true) attackCtx 0 follow = true ∧
      eligible (rules true) (interrupted true) attackCtx 0 follow = false ∧
      (staleAdmission true).roster ≠ (interrupted true).roster := by
  exact ⟨interrupted_reached true, by decide, by decide, by decide⟩

theorem stale_admission_wrongly_pays_and_applies :
    (source (staleAdmission true)).budget.bonusActions = 0 ∧
      (source (staleAdmission true)).uses .spellSlot1 = 1 ∧
      (source (staleAdmission true)).marks = [.slot] ∧
      (source (staleAdmission true)).has .stunned = true ∧
      target (staleAdmission true) = target followed ∧
      question (rules true) (staleAdmission true) = some (.dice [{ count := 1, sides := 6 },
        { count := 2, sides := 8 }]) := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem unchanged_control_fault_agrees : staleAdmission false = followed := by decide

#print axioms law_derives_actual_skip
#print axioms law_preserves_actual_paid_state
#print axioms interrupted_reached
#print axioms both_original_choices_eligible
#print axioms first_consequential_difference
#print axioms paid_defense_retained
#print axioms skipped_follow_preserves_cost_and_damage
#print axioms control_follow_paid_and_applied
#print axioms damage_retains_paid_prefix
#print axioms original_attack_action_stays_paid
#print axioms next_action_accepted
#print axioms fault_reached_after_paid_prefix
#print axioms stale_admission_wrongly_pays_and_applies
#print axioms unchanged_control_fault_agrees

end Dnd.LaterEligibilityExamples
