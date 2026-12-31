import Dnd.Features.Basic

/-!
Visibly synthetic authoring data. Two alternative Reactions apply the same two
AC changes, +3 and -3, in opposite orders. Both cost one Reaction and one slot.
The second history declines the first offer before accepting the second.
Neither body asks a question between its two supported effect applications.
The observation is after both applications, never between them.

The counterexample changes only the second effect's same-spell name. Its
declared potency stays 3. This synthetic ranking differs from A81, which ranks
AC bonuses by signed amount. The data is accepted by this Lean model, not a
production A81 tie or an SRD spell identity.
-/

namespace Dnd.EffectOrderExamples

def feature : Feature := ⟨911⟩

def raised : EffectKind where
  id := ⟨911⟩
  contribution := { acBonus := 3 }
  potency := 3
  perSource := true
  expiry := .startOfSource 1

def lowered (sharedName : Bool) : EffectKind :=
  { raised with
    id := ⟨912⟩
    sameAs := if sharedName then some raised.id else none
    contribution := { acBonus := -3 } }

def forward (sharedName : Bool) : ReactionSpec where
  id := ⟨911⟩
  magic := .spell 1
  trigger := .attackHit
  role := .target
  requires := [.hasFeature feature]
  aim := .self
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1) }
  body := [{ op := .applyEffect raised .target },
    { op := .applyEffect (lowered sharedName) .target }]

def reverse (sharedName : Bool) : ReactionSpec :=
  { forward sharedName with
    id := ⟨912⟩
    body := [{ op := .applyEffect (lowered sharedName) .target },
      { op := .applyEffect raised .target }] }

def rules (sharedName : Bool) : RuleSet := Basic.module.rules ++
  { reactions := [forward sharedName, reverse sharedName],
    effects := [raised, lowered sharedName] }

def weapon : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing,
    toHit := some 3, flat := some 2 }

def attacker : Creature :=
  { team := .party, type := .humanoid, level := 1,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 40, hp := 40, armorClass := 10, weapon }

def defender : Creature := Creature.learn feature (some (.spellSlot1, 2))
  { attacker with team := .foes }

def initial : State := { roster := [attacker, defender], order := [0, 1], turn := 0 }
def attack : Input := .command (.use Basic.attack.id [1] {})
def roll : Input := .d20 ⟨9, by decide, by decide⟩
def acceptForward : Input := .react ⟨911⟩
def acceptReverse : Input := .react ⟨912⟩
def damage : Input := .dice [3]

/-- Each use below is justified by a successful public-step equality. -/
def advance (rs : RuleSet) (s : State) (input : Input) : State :=
  (step rs s input).toOption.getD s

def question (rs : RuleSet) (s : State) : Option Need :=
  s.stack.head?.bind (·.need rs s)

def target (s : State) : Creature := (s.creature? 1).getD defender

def observation (rs : RuleSet) (s : State) :=
  (rs.ac (target s), (target s).hp, (target s).budget.reactions,
    (target s).uses .spellSlot1, question rs s)

def attackCtx : Ctx :=
  { source := 0, target := 1,
    attack := some {
      face := ⟨9, by decide, by decide⟩,
      ability := .str, bonus := 3, weapon := some weapon, melee := true } }

def damageBody : List Instr :=
  [{ op := .damage [.weapon], guard := .hit }, { op := .aftermath, guard := .hit }]

def pending (b : Bool) := advance (rules b) initial attack
def offered (b : Bool) := advance (rules b) (pending b) roll
def forwardApplied (b : Bool) := advance (rules b) (offered b) acceptForward
def declined (b : Bool) := advance (rules b) (offered b) .decline
def reverseApplied (b : Bool) := advance (rules b) (declined b) acceptReverse
def forwardCompleted (b : Bool) := advance (rules b) (forwardApplied b) damage
def reverseCompleted := advance (rules false) (reverseApplied false) damage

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

theorem forward_accepted (b : Bool) :
    step (rules b) (offered b) acceptForward = .ok (forwardApplied b) := by
  cases b <;> rfl

theorem decline_accepted (b : Bool) :
    step (rules b) (offered b) .decline = .ok (declined b) := by
  cases b <;> rfl

theorem reverse_accepted (b : Bool) :
    step (rules b) (declined b) acceptReverse = .ok (reverseApplied b) := by
  cases b <;> rfl

theorem forward_reached (b : Bool) :
    run (rules b) initial [attack, roll, acceptForward] = .ok (forwardApplied b) := by
  exact run_cons_ok.mpr ⟨pending b, attack_accepted b,
    run_cons_ok.mpr ⟨offered b, roll_accepted b,
      run_cons_ok.mpr ⟨forwardApplied b, forward_accepted b,
        run_nil (rules b) (forwardApplied b)⟩⟩⟩

theorem reverse_reached (b : Bool) :
    run (rules b) initial [attack, roll, .decline, acceptReverse] = .ok (reverseApplied b) := by
  exact run_cons_ok.mpr ⟨pending b, attack_accepted b,
    run_cons_ok.mpr ⟨offered b, roll_accepted b,
      run_cons_ok.mpr ⟨declined b, decline_accepted b,
        run_cons_ok.mpr ⟨reverseApplied b, reverse_accepted b,
          run_nil (rules b) (reverseApplied b)⟩⟩⟩⟩

theorem legal_offers_and_retained_attack (b : Bool) :
    (offered b).stack = [.offer 1 (forward b) attackCtx,
      .offer 1 (reverse b) attackCtx, .proc attackCtx damageBody] ∧
      question (rules b) (offered b) = some (.choice (forward b).id) ∧
      (declined b).stack = [.offer 1 (reverse b) attackCtx, .proc attackCtx damageBody] ∧
      question (rules b) (declined b) = some (.choice (reverse b).id) := by
  cases b <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem actual_application_orders (b : Bool) :
    (target (forwardApplied b)).effects.map (·.kind.id) = [(lowered b).id, raised.id] ∧
      (target (reverseApplied b)).effects.map (·.kind.id) = [raised.id, (lowered b).id] := by
  cases b <;> exact ⟨by decide, by decide⟩

/-! Different names preserve both numerical contributions after either order. -/

theorem distinct_names : raised.name ≠ (lowered false).name := by decide

theorem independent_effects_both_count :
    (target (forwardApplied false)).counting.map (·.kind.id) = [⟨912⟩, ⟨911⟩] ∧
      (target (reverseApplied false)).counting.map (·.kind.id) = [⟨911⟩, ⟨912⟩] := by
  exact ⟨by decide, by decide⟩

theorem independent_pending_decision_agrees :
    observation (rules false) (forwardApplied false) =
      (10, 40, 0, 1, some (.dice [{ count := 1, sides := 6 }])) ∧
      observation (rules false) (reverseApplied false) =
        (10, 40, 0, 1, some (.dice [{ count := 1, sides := 6 }])) ∧
      (forwardApplied false).stack = [.proc attackCtx damageBody] ∧
      (reverseApplied false).stack = [.proc attackCtx damageBody] := by
  exact ⟨by decide, by decide, by decide, by decide⟩

theorem independent_damage_accepted :
    step (rules false) (forwardApplied false) damage = .ok (forwardCompleted false) ∧
      step (rules false) (reverseApplied false) damage = .ok (reverseCompleted) := by
  exact ⟨by rfl, by rfl⟩

theorem independent_damage_agrees :
    observation (rules false) (forwardCompleted false) = (10, 35, 0, 1, none) ∧
      observation (rules false) (reverseCompleted) = (10, 35, 0, 1, none) ∧
      (forwardCompleted false).stack = [] ∧ (reverseCompleted).stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide⟩

/-! Dropping distinct names changes recency selection and the pending decision. -/

theorem only_name_changes :
    lowered true = { lowered false with sameAs := some raised.id } ∧
      raised.name = (lowered true).name ∧ raised.potency = (lowered true).potency ∧
      (lowered true).potency = 3 := by decide

theorem newest_casting_counts :
    (target (forwardApplied true)).counting.map (·.kind.id) = [⟨912⟩] ∧
      (target (reverseApplied true)).counting.map (·.kind.id) = [⟨911⟩] := by
  exact ⟨by decide, by decide⟩

theorem shared_name_changes_pending_decision :
    observation (rules true) (forwardApplied true) =
      (7, 40, 0, 1, some (.dice [{ count := 1, sides := 6 }])) ∧
      observation (rules true) (reverseApplied true) = (13, 40, 0, 1, none) ∧
      (rules true).outcomeOf (forwardApplied true) attackCtx = some .hit ∧
      (rules true).outcomeOf (reverseApplied true) attackCtx = some .miss ∧
      (forwardApplied true).stack = [.proc attackCtx damageBody] ∧
      (reverseApplied true).stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem shared_name_damage_accepted :
    step (rules true) (forwardApplied true) damage = .ok (forwardCompleted true) := by rfl

theorem shared_name_missed_damage_refused :
    step (rules true) (reverseApplied true) damage = .error .unexpectedInput := by rfl

theorem shared_name_final_hp_differs :
    observation (rules true) (forwardCompleted true) = (7, 35, 0, 1, none) ∧
      (target (reverseApplied true)).hp = 40 ∧
      (forwardCompleted true).stack = [] := by
  exact ⟨by decide, by decide, by decide⟩

#print axioms forward_reached
#print axioms reverse_reached
#print axioms actual_application_orders
#print axioms independent_pending_decision_agrees
#print axioms independent_damage_agrees
#print axioms only_name_changes
#print axioms newest_casting_counts
#print axioms shared_name_changes_pending_decision
#print axioms shared_name_final_hp_differs

end Dnd.EffectOrderExamples
