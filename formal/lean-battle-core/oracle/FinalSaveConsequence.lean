import Dnd.Features.HitChoices
import Dnd.Start

namespace Dnd.FinalSaveConsequence

def resistance : ReactionSpec := HitChoices.legendaryResistance

def failedEffect (kind : EffectKind) (on : Subject) : Instr :=
  { op := .applyEffect kind on, guard := .notSaved }

def resistancePaid (s : State) (target : CreatureId) : State :=
  s.updateCreature target (Creature.pay resistance.price)

/-- An accepted success replacement returns past a failure-only automatic
effect. Its payment and the arbitrary next owed frame remain. The premises
identify the actual offer and the first still-needed caller instruction. -/
theorem resistance_skips_failed_effect (rs : RuleSet) (s : State) (ctx : Ctx)
    (kind : EffectKind) (on : Subject) (next : Frame) (tail : List Frame)
    (hstack : s.stack = .offer ctx.target resistance ctx ::
      .proc ctx [failedEffect kind on] :: next :: tail)
    (hwinner : s.winner = none) (hsaved : ctx.saved = some false)
    (hoffer : (Frame.offer ctx.target resistance ctx).need rs s =
      some (.choice resistance.id))
    (hopen : (resistancePaid s ctx.target).outcome? = none)
    (hnext : (next.need rs (resistancePaid s ctx.target)).isSome = true) :
    step rs s (.react resistance.id) =
      .ok { resistancePaid s ctx.target with stack := next :: tail } := by
  have hrolled : ctx.rolled ctx = true := by
    simp [Ctx.rolled, Ctx.isRolled, hsaved]
  have hanswer : answer rs s (.offer ctx.target resistance ctx)
      (.proc ctx [failedEffect kind on] :: next :: tail) (.react resistance.id) =
      { resistancePaid s ctx.target with
        stack := response s ctx ctx.target resistance {} ::
          .proc { ctx with saved := some true } [failedEffect kind on] :: next :: tail } := by
    simp [answer, alterRoll, resistance, HitChoices.legendaryResistance,
      hrolled, resistancePaid, Ctx.alter]
  have hempty : ∃ responseCtx, response s ctx ctx.target resistance {} =
      .proc responseCtx [] := by
    simp [response, State.responseSelection, resistance,
      HitChoices.legendaryResistance, reaction]
  obtain ⟨responseCtx, hresponse⟩ := hempty
  have hskip (t : State) : carryOut rs { ctx with saved := some true }
      [failedEffect kind on] t = t := by
    simp [carryOut, exec, failedEffect, RuleSet.holds]
  have hsettle : settle rs
      { resistancePaid s ctx.target with
        stack := response s ctx ctx.target resistance {} ::
          .proc { ctx with saved := some true } [failedEffect kind on] :: next :: tail } =
      { resistancePaid s ctx.target with stack := next :: tail } := by
    apply settle_to (s := { resistancePaid s ctx.target with
      stack := response s ctx ctx.target resistance {} ::
        .proc { ctx with saved := some true } [failedEffect kind on] :: next :: tail })
      (by exact hopen)
    · change unwind rs (response s ctx ctx.target resistance {} ::
        .proc { ctx with saved := some true } [failedEffect kind on] :: next :: tail) _ = _
      rw [unwind_stack, hresponse, unwind_done]
      rw [show [failedEffect kind on] = [failedEffect kind on] ++ [] from rfl]
      rw [unwind_automatic (by simp [failedEffect, Op.automatic]), hskip, unwind_done,
        unwind_hole hnext]
    · exact .inl (by simp)
  simp only [step, hwinner, Option.isSome_none, Bool.false_eq_true,
    ↓reduceIte, hstack, hoffer]
  change Except.ok (settle rs (answer rs s (.offer ctx.target resistance ctx)
    (.proc ctx [failedEffect kind on] :: next :: tail) (.react resistance.id))) = _
  rw [hanswer, hsettle]

def rules : RuleSet := Basic.module.rules ++ HitChoices.module.rules

def weapon : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning,
    toHit := some 4, flat := some 2 }

def attacker : Creature := Creature.learn ⟨345⟩ none
  { team := .party, type := .humanoid, level := 1,
    abilities := ⟨14, 10, 10, 10, 10, 10⟩,
    maxHp := 40, hp := 40, armorClass := 10, weapon }

def defender : Creature := Creature.learn ⟨347⟩ (some (⟨347⟩, 3))
  (Creature.learn ⟨346⟩ none
    { attacker with team := .foes, features := [], resources := [] })

def initial : State := { roster := [attacker, defender], order := [0, 1], turn := 0 }
def attack : Input := .command (.use Basic.attack.id [1] {})
def roll : Input := .d20 ⟨13, by decide, by decide⟩
def acceptDodge : Input := .react HitChoices.uncannyDodge.id
def acceptTopple : Input := .react HitChoices.topple.id
def successSave : Input := .d20 ⟨20, by decide, by decide⟩
def failedSave : Input := .d20 ⟨1, by decide, by decide⟩
def acceptResistance : Input := .react resistance.id
def weaponDamage : Input := .dice [4]

def advance (s : State) (input : Input) : State :=
  (step rules s input).toOption.getD s

def question (s : State) : Option Need := s.stack.head?.bind (·.need rules s)
def source (s : State) : Creature := (s.creature? 0).getD attacker
def target (s : State) : Creature := (s.creature? 1).getD defender
def paid (s : State) : State := resistancePaid s 1
def consequence : Instr := failedEffect prone .target

def attackPending := advance initial attack
def dodgeOffered := advance attackPending roll
def toppleOffered := advance dodgeOffered acceptDodge
def savePending := advance toppleOffered acceptTopple
def resistanceOffered := advance savePending failedSave
def accepted := advance resistanceOffered acceptResistance
def declined := advance resistanceOffered .decline
def immediateSuccess := advance savePending successSave
def acceptedCompleted := advance accepted weaponDamage
def declinedCompleted := advance declined weaponDamage
def immediateCompleted := advance immediateSuccess weaponDamage

def historyPrefix : List Input := [attack, roll, acceptDodge, acceptTopple]
def history : List Input := historyPrefix ++ [failedSave]

def outerCtx : Ctx :=
  { source := 0, target := 1,
    attack := some {
      face := ⟨13, by decide, by decide⟩, ability := .str,
      bonus := 4, weapon := some weapon, melee := true, halved := true } }

def saveCtx : Ctx :=
  { source := 0, target := 1, saved := some false,
    tested := some {
      save := some .con, dc := 12,
      face := ⟨1, by decide, by decide⟩, bonus := 0 },
    facts := { answers := some .attackHit, stake := stakes HitChoices.topple.body } }

def outerTail : List Frame :=
  [.proc outerCtx [{ op := .damage [.weapon], guard := .hit },
    { op := .aftermath, guard := .hit }]]

def rawAnswer : State := answer rules resistanceOffered
  (.offer 1 resistance saveCtx) (.proc saveCtx [consequence] :: outerTail) acceptResistance

theorem rules_wf : rules.WF := by decide

theorem initial_admitted : Battle.start [attacker, defender] [20, 10] = .ok initial := by
  apply Battle.start_ok_iff.mpr
  refine ⟨?_, rfl, by decide, ?_⟩
  · intro c hc
    simp only [List.mem_cons, List.not_mem_nil, or_false] at hc
    rcases hc with rfl | rfl <;> decide
  · rfl

theorem initial_ready : initial.Ready rules := Battle.start_ready rules initial_admitted
theorem attack_accepted : step rules initial attack = .ok attackPending := by rfl
theorem roll_accepted : step rules attackPending roll = .ok dodgeOffered := by rfl
theorem dodge_accepted : step rules dodgeOffered acceptDodge = .ok toppleOffered := by rfl
theorem topple_accepted : step rules toppleOffered acceptTopple = .ok savePending := by rfl
theorem failed_save_accepted : step rules savePending failedSave = .ok resistanceOffered := by rfl

theorem prefix_reached : run rules initial historyPrefix = .ok savePending := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨dodgeOffered, roll_accepted,
      run_cons_ok.mpr ⟨toppleOffered, dodge_accepted,
        run_cons_ok.mpr ⟨savePending, topple_accepted, run_nil rules savePending⟩⟩⟩⟩

theorem failure_reached : run rules initial history = .ok resistanceOffered := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨dodgeOffered, roll_accepted,
      run_cons_ok.mpr ⟨toppleOffered, dodge_accepted,
        run_cons_ok.mpr ⟨savePending, topple_accepted,
          run_cons_ok.mpr ⟨resistanceOffered, failed_save_accepted,
            run_nil rules resistanceOffered⟩⟩⟩⟩⟩

theorem actual_offered_stack : resistanceOffered.stack =
    .offer 1 resistance saveCtx :: .proc saveCtx [consequence] :: outerTail := by decide

theorem initial_failure_only_offers_response :
    question resistanceOffered = some (.choice resistance.id) ∧
    (target resistanceOffered).has .prone = false ∧
    (target resistanceOffered).uses ⟨347⟩ = 3 ∧
    (target resistanceOffered).budget.reactions = 0 := by decide

theorem raw_answer_is_actual :
    step rules resistanceOffered acceptResistance = .ok (settle rules rawAnswer) := by
  simp only [step, show resistanceOffered.winner = none from rfl,
    Option.isSome_none, Bool.false_eq_true, ↓reduceIte, actual_offered_stack]
  rfl

theorem actual_lr_return : step rules resistanceOffered acceptResistance =
    .ok { paid resistanceOffered with stack := outerTail } := by
  exact resistance_skips_failed_effect rules resistanceOffered saveCtx prone .target
    (.proc outerCtx [{ op := .damage [.weapon], guard := .hit },
      { op := .aftermath, guard := .hit }]) []
    actual_offered_stack (by decide) rfl (by decide) (by decide) (by decide)

theorem accepted_is_exact_return : accepted = { paid resistanceOffered with stack := outerTail } := by
  unfold accepted advance
  rw [actual_lr_return]
  rfl

theorem resistance_accepted : step rules resistanceOffered acceptResistance = .ok accepted := by
  rw [accepted_is_exact_return]
  exact actual_lr_return

theorem decline_accepted : step rules resistanceOffered .decline = .ok declined := by rfl
theorem success_accepted : step rules savePending successSave = .ok immediateSuccess := by rfl

theorem accepted_ready : accepted.Ready rules := by
  exact step_ready rules_wf
    (step_ready rules_wf (step_ready rules_wf (step_ready rules_wf
      (step_ready rules_wf (step_ready rules_wf initial_ready attack_accepted) roll_accepted)
      dodge_accepted) topple_accepted) failed_save_accepted) resistance_accepted

theorem accepted_question : question accepted = some (.dice [{ count := 1, sides := 6 }]) := by rfl
theorem declined_question : question declined = some (.dice [{ count := 1, sides := 6 }]) := by rfl
theorem success_question : question immediateSuccess = some (.dice [{ count := 1, sides := 6 }]) := by rfl

theorem final_condition_and_costs :
    (target accepted).has .prone = false ∧ (target accepted).uses ⟨347⟩ = 2 ∧
    (target declined).has .prone = true ∧ (target declined).uses ⟨347⟩ = 3 ∧
    (target immediateSuccess).has .prone = false ∧ (target immediateSuccess).uses ⟨347⟩ = 3 := by decide

theorem original_hit_and_earlier_payment_survive :
    accepted.stack = outerTail ∧ declined.stack = outerTail ∧ immediateSuccess.stack = outerTail ∧
    (source accepted).budget.actions = 0 ∧ (source declined).budget.actions = 0 ∧
    (source immediateSuccess).budget.actions = 0 ∧
    (target accepted).budget.reactions = 0 ∧ (target declined).budget.reactions = 0 ∧
    (target immediateSuccess).budget.reactions = 0 ∧
    accepted.roster.map (·.hp) = [40, 40] ∧ declined.roster.map (·.hp) = [40, 40] ∧
    immediateSuccess.roster.map (·.hp) = [40, 40] := by decide

theorem original_damage_accepted :
    step rules accepted weaponDamage = .ok acceptedCompleted ∧
    step rules declined weaponDamage = .ok declinedCompleted ∧
    step rules immediateSuccess weaponDamage = .ok immediateCompleted := ⟨rfl, rfl, rfl⟩

theorem original_halved_hit_completes :
    acceptedCompleted.roster.map (·.hp) = [40, 37] ∧
    declinedCompleted.roster.map (·.hp) = [40, 37] ∧
    immediateCompleted.roster.map (·.hp) = [40, 37] ∧
    acceptedCompleted.stack = [] ∧ declinedCompleted.stack = [] ∧ immediateCompleted.stack = [] := by decide

theorem completion_keeps_final_conditions_and_costs :
    (target acceptedCompleted).has .prone = false ∧
    (target acceptedCompleted).uses ⟨347⟩ = 2 ∧
    (target declinedCompleted).has .prone = true ∧
    (target declinedCompleted).uses ⟨347⟩ = 3 ∧
    (target immediateCompleted).has .prone = false ∧
    (target immediateCompleted).uses ⟨347⟩ = 3 ∧
    (target acceptedCompleted).budget.reactions = 0 ∧
    (target declinedCompleted).budget.reactions = 0 ∧
    (target immediateCompleted).budget.reactions = 0 ∧
    (source acceptedCompleted).budget.actions = 0 ∧
    (source declinedCompleted).budget.actions = 0 ∧
    (source immediateCompleted).budget.actions = 0 := by decide

#print axioms resistance_skips_failed_effect
#print axioms initial_admitted
#print axioms failure_reached
#print axioms initial_failure_only_offers_response
#print axioms raw_answer_is_actual
#print axioms actual_lr_return
#print axioms accepted_ready
#print axioms final_condition_and_costs
#print axioms original_hit_and_earlier_payment_survive
#print axioms original_halved_hit_completes
#print axioms completion_keeps_final_conditions_and_costs

#eval [(target accepted).has .prone, (target declined).has .prone,
  (target immediateSuccess).has .prone]
#eval [(target accepted).uses ⟨347⟩, (target declined).uses ⟨347⟩,
  (target immediateSuccess).uses ⟨347⟩]

end Dnd.FinalSaveConsequence
