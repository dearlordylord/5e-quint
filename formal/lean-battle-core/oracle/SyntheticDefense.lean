import Dnd.Features.Basic

/-!
Synthetic authoring examples, not SRD spell identities. The authored contract is
a first-level defensive spell cast as a Reaction to an attack hitting its caster.
It grants +3 AC against that pending attack and until the caster's next turn.
Only existing rule data and public `step`/`run` execution are used here.

The final example declares a +1 casting to be a weaker version of the same
synthetic spell. Both castings remain present, but their AC bonuses do not add.
This is an authored same-spell relationship, not a rule for unrelated features.
-/

namespace Dnd.SyntheticDefense

def feature : Feature := ⟨901⟩

def effect : EffectKind where
  id := ⟨901⟩
  contribution := { acBonus := 3 }
  potency := 3
  perSource := true
  expiry := .startOfSource 1

def reaction : ReactionSpec where
  id := ⟨901⟩
  magic := .spell 1
  trigger := .attackHit
  role := .target
  requires := [.hasFeature feature]
  aim := .self
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1) }
  body := [{ op := .applyEffect effect .target }]

def rules : RuleSet := Basic.module.rules ++
  { reactions := [reaction], effects := [effect] }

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
def total12 : Input := .d20 ⟨9, by decide, by decide⟩
def total13 : Input := .d20 ⟨10, by decide, by decide⟩
def accept : Input := .react reaction.id
def damage : Input := .dice [3]
def endTurnInput : Input := .command (.endTurn {})

/-- Every use below has a corresponding successful public-step theorem. -/
def advance (rs : RuleSet) (s : State) (input : Input) : State :=
  (step rs s input).toOption.getD s

def question (rs : RuleSet) (s : State) : Option Need :=
  s.stack.head?.bind (·.need rs s)

def observation (rs : RuleSet) (s : State) :=
  (s.creature? 1).map fun c =>
    (c.hp, c.budget.reactions, c.uses .spellSlot1, rs.ac c, c.effects.map (·.kind.id))

def attackCtx (face : D20) : Ctx :=
  { source := 0, target := 1,
    attack := some {
      face, ability := .str, bonus := 3, weapon := some weapon, melee := true } }

def damageBody : List Instr :=
  [{ op := .damage [.weapon], guard := .hit }, { op := .aftermath, guard := .hit }]

def attackPending := advance rules initial attack
def offered12 := advance rules attackPending total12
def offered13 := advance rules attackPending total13
def protected12 := advance rules offered12 accept
def protected13 := advance rules offered13 accept
def declined12 := advance rules offered12 .decline
def completed13 := advance rules protected13 damage
def completedDecline := advance rules declined12 damage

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
theorem roll12_accepted : step rules attackPending total12 = .ok offered12 := by rfl
theorem roll13_accepted : step rules attackPending total13 = .ok offered13 := by rfl
theorem reaction12_accepted : step rules offered12 accept = .ok protected12 := by rfl
theorem reaction13_accepted : step rules offered13 accept = .ok protected13 := by rfl
theorem decline_accepted : step rules offered12 .decline = .ok declined12 := by rfl

theorem actual_reached12 : run rules initial [attack, total12, accept] = .ok protected12 := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨offered12, roll12_accepted,
      run_cons_ok.mpr ⟨protected12, reaction12_accepted, run_nil rules protected12⟩⟩⟩

theorem actual_reached13 : run rules initial [attack, total13, accept] = .ok protected13 := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨offered13, roll13_accepted,
      run_cons_ok.mpr ⟨protected13, reaction13_accepted, run_nil rules protected13⟩⟩⟩

theorem actual_reached_decline :
    run rules initial [attack, total12, .decline] = .ok declined12 := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨offered12, roll12_accepted,
      run_cons_ok.mpr ⟨declined12, decline_accepted, run_nil rules declined12⟩⟩⟩

theorem both_offer_unknown_reaction :
    question rules offered12 = some (.choice reaction.id) ∧
      question rules offered13 = some (.choice reaction.id) ∧
      rules.reactions = [reaction] ∧ reaction.id = ⟨901⟩ := by decide

theorem retained_attack_and_next_damage :
    offered12.stack = [.offer 1 reaction (attackCtx ⟨9, by decide, by decide⟩),
      .proc (attackCtx ⟨9, by decide, by decide⟩) damageBody] ∧
      offered13.stack = [.offer 1 reaction (attackCtx ⟨10, by decide, by decide⟩),
        .proc (attackCtx ⟨10, by decide, by decide⟩) damageBody] ∧
      protected13.stack = [.proc (attackCtx ⟨10, by decide, by decide⟩) damageBody] ∧
      declined12.stack = [.proc (attackCtx ⟨9, by decide, by decide⟩) damageBody] := by decide

theorem total12_becomes_miss :
    rules.outcomeOf offered12 (attackCtx ⟨9, by decide, by decide⟩) = some .hit ∧
      rules.outcomeOf protected12 (attackCtx ⟨9, by decide, by decide⟩) = some .miss ∧
      question rules protected12 = none ∧ protected12.stack = [] ∧
      observation rules protected12 = some (40, 0, 1, 13, [effect.id]) := by decide

theorem missed_damage_refused : step rules protected12 damage = .error .unexpectedInput := by rfl

theorem total13_still_asks_damage :
    rules.outcomeOf protected13 (attackCtx ⟨10, by decide, by decide⟩) = some .hit ∧
      question rules protected13 = some (.dice [{ count := 1, sides := 6 }]) ∧
      observation rules protected13 = some (40, 0, 1, 13, [effect.id]) := by decide

theorem decline_preserves_payment_and_asks_damage :
    rules.outcomeOf declined12 (attackCtx ⟨9, by decide, by decide⟩) = some .hit ∧
      question rules declined12 = some (.dice [{ count := 1, sides := 6 }]) ∧
      observation rules declined12 = some (40, 1, 2, 10, []) := by decide

theorem actual_damage13 : step rules protected13 damage = .ok completed13 := by rfl
theorem actual_damage_decline : step rules declined12 damage = .ok completedDecline := by rfl

theorem completed_damage :
    observation rules completed13 = some (35, 0, 1, 13, [effect.id]) ∧
      observation rules completedDecline = some (35, 1, 2, 10, []) ∧
      completed13.stack = [] ∧ completedDecline.stack = [] := by
  exact ⟨by decide, by decide, by decide, by decide⟩

/-! A public stronger casting followed by the weaker version of the same spell. -/

def weakerEffect : EffectKind :=
  { effect with
    id := ⟨902⟩
    sameAs := some effect.id
    contribution := { acBonus := 1 }
    potency := 1 }

def weakerReaction : ReactionSpec :=
  { reaction with id := ⟨902⟩, body := [{ op := .applyEffect weakerEffect .target }] }

def prime : ActionSpec where
  id := ⟨901⟩
  magic := .spell 1
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot1, 1) }
  targeting := .self
  body := [{ op := .applyEffect effect .target }]

def duplicateRules : RuleSet := Basic.module.rules ++
  { actions := [prime], reactions := [weakerReaction], effects := [effect, weakerEffect] }

def duplicateInitial : State :=
  { initial with
    roster := [attacker, { defender with resources := [(.spellSlot1, 3)] }]
    order := [1, 0] }
def primeInput : Input := .command (.use prime.id [] {})
def weakAccept : Input := .react weakerReaction.id
def primed := advance duplicateRules duplicateInitial primeInput
def attackerTurn := advance duplicateRules primed endTurnInput
def duplicateAttack := advance duplicateRules attackerTurn attack
def weakerOffered := advance duplicateRules duplicateAttack total13
def weakerPaid := advance duplicateRules weakerOffered weakAccept
def duplicateCompleted := advance duplicateRules weakerPaid damage

theorem duplicate_rules_wf : duplicateRules.WF := by decide

theorem duplicate_initial_wf : duplicateInitial.WF := by
  constructor
  · intro c hc
    simp [duplicateInitial, initial] at hc
    rcases hc with rfl | rfl
    · exact attacker_wf
    · decide
  · decide
  · decide
  · decide

theorem duplicate_initial_ready : duplicateInitial.Ready duplicateRules := by
  apply State.Ready.pending
  · exact ⟨duplicate_initial_wf, by decide, by simp [duplicateInitial, initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem prime_accepted : step duplicateRules duplicateInitial primeInput = .ok primed := by rfl
theorem prime_end_accepted : step duplicateRules primed endTurnInput = .ok attackerTurn := by rfl
theorem duplicate_attack_accepted : step duplicateRules attackerTurn attack = .ok duplicateAttack := by rfl
theorem duplicate_roll_accepted : step duplicateRules duplicateAttack total13 = .ok weakerOffered := by rfl
theorem weaker_reaction_accepted : step duplicateRules weakerOffered weakAccept = .ok weakerPaid := by rfl
theorem duplicate_damage_accepted : step duplicateRules weakerPaid damage = .ok duplicateCompleted := by rfl

theorem actual_reached_weaker :
    run duplicateRules duplicateInitial
      [primeInput, endTurnInput, attack, total13, weakAccept, damage] = .ok duplicateCompleted := by
  exact run_cons_ok.mpr ⟨primed, prime_accepted,
    run_cons_ok.mpr ⟨attackerTurn, prime_end_accepted,
      run_cons_ok.mpr ⟨duplicateAttack, duplicate_attack_accepted,
        run_cons_ok.mpr ⟨weakerOffered, duplicate_roll_accepted,
          run_cons_ok.mpr ⟨weakerPaid, weaker_reaction_accepted,
            run_cons_ok.mpr ⟨duplicateCompleted, duplicate_damage_accepted,
              run_nil duplicateRules duplicateCompleted⟩⟩⟩⟩⟩⟩

theorem weaker_was_offered_and_paid :
    question duplicateRules weakerOffered = some (.choice weakerReaction.id) ∧
      observation duplicateRules weakerOffered = some (40, 1, 2, 13, [effect.id]) ∧
      observation duplicateRules weakerPaid = some (40, 0, 1, 13, [weakerEffect.id, effect.id]) ∧
      weakerPaid.stack = [.proc (attackCtx ⟨10, by decide, by decide⟩) damageBody] := by
  exact ⟨by decide, by decide, by decide, by decide⟩

theorem weaker_is_suppressed :
    effect.name = weakerEffect.name ∧ weakerEffect.potency < effect.potency ∧
      ((weakerPaid.creature? 1).getD defender).counting.map (·.kind.id) = [effect.id] ∧
      duplicateRules.ac ((weakerPaid.creature? 1).getD defender) =
        duplicateRules.ac ((weakerOffered.creature? 1).getD defender) ∧
      duplicateRules.ac ((weakerPaid.creature? 1).getD defender) ≠
        duplicateRules.ac ((weakerOffered.creature? 1).getD defender) +
          weakerEffect.contribution.acBonus := by decide

theorem weaker_is_not_fresh :
    ¬ ((weakerOffered.creature? 1).getD defender).Fresh weakerEffect := by
  intro h
  have hex : ∃ e ∈ ((weakerOffered.creature? 1).getD defender).effects,
      e.kind.name = weakerEffect.name := by decide
  obtain ⟨e, hm, hn⟩ := hex
  exact h.name e hm hn

theorem nonstacking_changes_the_pending_attack :
    attackOutcome ⟨10, by decide, by decide⟩ 3 (13 + 1) = .miss ∧
      duplicateRules.outcomeOf weakerPaid (attackCtx ⟨10, by decide, by decide⟩) = some .hit ∧
      question duplicateRules weakerPaid = some (.dice [{ count := 1, sides := 6 }]) ∧
      observation duplicateRules duplicateCompleted = some (35, 0, 1, 13, [weakerEffect.id, effect.id]) ∧
      duplicateCompleted.stack = [] := by decide

#print axioms actual_reached12
#print axioms actual_reached13
#print axioms actual_reached_decline
#print axioms total12_becomes_miss
#print axioms total13_still_asks_damage
#print axioms completed_damage
#print axioms actual_reached_weaker
#print axioms weaker_is_suppressed
#print axioms nonstacking_changes_the_pending_attack

end Dnd.SyntheticDefense
