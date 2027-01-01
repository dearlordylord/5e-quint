import Dnd.Features.HitChoices
import Dnd.Start

namespace Dnd.PaidHitOwnership

/-- The first rolled procedure below an answer owns its alteration. The
remaining caller frames survive even when they have identical participants. -/
theorem alteration_belongs_to_nearest (ctx child : Ctx) (todo : List Instr)
    (tail : List Frame) (changes : List Alteration)
    (howner : ctx.rolled child = true) :
    alterRoll ctx changes (.proc child todo :: tail) =
      .proc (changes.foldl Ctx.alter child) todo :: tail := by
  simp [alterRoll, howner]

/-- The caller is preserved because the child is the first matching procedure
below the answer, even when both procedures name the same participants. -/
theorem paid_answer_keeps_parent (rs : RuleSet) (s : State) (ctx child : Ctx)
    (r : CreatureId) (spec : ReactionSpec) (facts : Facts) (todo : List Instr)
    (parent : Frame) (tail : List Frame) (howner : ctx.rolled child = true) :
    answer rs s (.offer r spec ctx) (.proc child todo :: parent :: tail)
        (.react spec.id facts) =
      { s.updateCreature r (Creature.pay spec.price) with
        stack := response s ctx r spec facts ::
          .proc (spec.alters.foldl Ctx.alter child) todo :: parent :: tail } := by
  simp [answer, alteration_belongs_to_nearest ctx child todo (parent :: tail)
    spec.alters howner]

/-- An optional response cannot spend a Reaction that another accepted response
has already used. The gate reads the current creature, not its earlier budget. -/
theorem spent_reaction_is_ineligible (rs : RuleSet) (s : State) (ctx : Ctx)
    (r : CreatureId) (spec : ReactionSpec) (c : Creature)
    (hc : s.creature? r = some c) (hf : spec.forced = false)
    (hspent : c.budget.reactions = 0) (hcost : 0 < spec.price.budget.reactions) :
    eligible rs s ctx r spec = false := by
  have hlacks : c.lacks spec.price ≠ none := by
    intro h
    have hpay := (pay_exact h).2.2.1
    omega
  unfold eligible
  rw [hc]
  split <;> simp_all

def riderFeature : Feature := ⟨928⟩
def repeatFeature : Feature := ⟨929⟩
def riderUses : Resource := ⟨928⟩
def extraPacket : Packet :=
  { dice := .dice (.flat 1) 4, type := .fixed .cold }

/-- Visibly synthetic. One use adds a packet to this hit. This price does not
include a Reaction or a once-per-turn mark. -/
def payRider : ReactionSpec where
  id := ⟨928⟩
  magic := .mundane
  trigger := .attackHit
  role := .source
  requires := [.hasFeature riderFeature]
  aim := .target
  cost := { resource := some (riderUses, 1) }
  alters := [.addPackets [extraPacket]]
  body := []

/-- Visibly synthetic. A hit permits one same-target weapon attack for one
actual Reaction. The exhausted Reaction budget prevents recursive repeats. -/
def followup : ReactionSpec where
  id := ⟨929⟩
  magic := .mundane
  trigger := .attackHit
  role := .source
  requires := [.hasFeature repeatFeature]
  aim := .target
  cost := { budget := { reactions := 1 } }
  body := Basic.weaponHit

def dodge : ReactionSpec := HitChoices.uncannyDodge
def rules : RuleSet := Basic.module.rules ++
  { reactions := [payRider, followup, dodge] }

def weapon : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing,
    toHit := some 3, flat := some 2 }

def attacker : Creature := Creature.learn repeatFeature none
  (Creature.learn riderFeature (some (riderUses, 2))
    { team := .party, type := .humanoid, level := 1,
      abilities := ⟨10, 10, 10, 10, 10, 10⟩,
      maxHp := 40, hp := 40, armorClass := 10, weapon })

def defender : Creature := Creature.learn ⟨346⟩ none
  { attacker with team := .foes, features := [], resources := [] }

def initial : State := { roster := [attacker, defender], order := [0, 1], turn := 0 }
def attack : Input := .command (.use Basic.attack.id [1] {})
def roll : Input := .d20 ⟨13, by decide, by decide⟩
def acceptRider : Input := .react payRider.id
def acceptFollowup : Input := .react followup.id
def acceptDodge : Input := .react dodge.id
def childDamage : Input := .dice [4, 2]
def parentDamage : Input := .dice [4, 2]

/-- Every use below has a successful public-step equality. -/
def advance (s : State) (input : Input) : State :=
  (step rules s input).toOption.getD s

def question (s : State) : Option Need := s.stack.head?.bind (·.need rules s)
def source (s : State) : Creature := (s.creature? 0).getD attacker
def target (s : State) : Creature := (s.creature? 1).getD defender

def attackPending := advance initial attack
def outerDodge := advance attackPending roll
def outerRider := advance outerDodge .decline
def outerRepeat := advance outerRider acceptRider
def childPending := advance outerRepeat acceptFollowup
def childDodge := advance childPending roll
def childRider := advance childDodge acceptDodge
def bothPaid := advance childRider acceptRider
def parentPending := advance bothPaid childDamage
def completed := advance parentPending parentDamage
def history : List Input :=
  [attack, roll, .decline, acceptRider, acceptFollowup, roll, acceptDodge, acceptRider]

def damageBody : List Instr :=
  [{ op := .damage [.weapon], guard := .hit }, { op := .aftermath, guard := .hit }]

def parentCtx : Ctx :=
  { source := 0, target := 1,
    attack := some {
      face := ⟨13, by decide, by decide⟩, ability := .str,
      bonus := 3, weapon := some weapon, melee := true, added := [extraPacket] } }

def childCtx : Ctx :=
  { parentCtx with
    attack := parentCtx.attack.map (fun record => { record with halved := true }),
    facts := { answers := some .attackHit, stake := stakes Basic.weaponHit } }

theorem rules_wf : rules.WF := by decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl <;> decide
  · decide
  · decide
  · decide

theorem initial_admitted : Battle.start [attacker, defender] [20, 10] = .ok initial := by
  apply Battle.start_ok_iff.mpr
  refine ⟨?_, rfl, by decide, ?_⟩
  · intro c hc
    simp only [List.mem_cons, List.not_mem_nil, or_false] at hc
    rcases hc with rfl | rfl <;> decide
  · rfl

theorem initial_ready : initial.Ready rules := Battle.start_ready rules initial_admitted

theorem attack_accepted : step rules initial attack = .ok attackPending := by rfl
theorem outer_roll_accepted : step rules attackPending roll = .ok outerDodge := by rfl
theorem outer_dodge_declined : step rules outerDodge .decline = .ok outerRider := by rfl
theorem outer_rider_accepted : step rules outerRider acceptRider = .ok outerRepeat := by rfl
theorem followup_accepted : step rules outerRepeat acceptFollowup = .ok childPending := by rfl
theorem child_roll_accepted : step rules childPending roll = .ok childDodge := by rfl
theorem child_dodge_accepted : step rules childDodge acceptDodge = .ok childRider := by rfl
theorem child_rider_accepted : step rules childRider acceptRider = .ok bothPaid := by rfl
theorem child_damage_accepted : step rules bothPaid childDamage = .ok parentPending := by rfl
theorem parent_damage_accepted : step rules parentPending parentDamage = .ok completed := by rfl

theorem both_paid_reached : run rules initial history = .ok bothPaid := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨outerDodge, outer_roll_accepted,
      run_cons_ok.mpr ⟨outerRider, outer_dodge_declined,
        run_cons_ok.mpr ⟨outerRepeat, outer_rider_accepted,
          run_cons_ok.mpr ⟨childPending, followup_accepted,
            run_cons_ok.mpr ⟨childDodge, child_roll_accepted,
              run_cons_ok.mpr ⟨childRider, child_dodge_accepted,
                run_cons_ok.mpr ⟨bothPaid, child_rider_accepted,
                  run_nil rules bothPaid⟩⟩⟩⟩⟩⟩⟩⟩

theorem both_paid_ready : bothPaid.Ready rules := by
  exact step_ready rules_wf
    (step_ready rules_wf
      (step_ready rules_wf
        (step_ready rules_wf
          (step_ready rules_wf
            (step_ready rules_wf
              (step_ready rules_wf
                (step_ready rules_wf initial_ready attack_accepted)
                outer_roll_accepted) outer_dodge_declined) outer_rider_accepted)
                followup_accepted) child_roll_accepted) child_dodge_accepted)
                child_rider_accepted

theorem both_pending_owned : bothPaid.stack =
    [.proc childCtx damageBody, .proc parentCtx damageBody] := by decide

theorem parent_returned_intact : parentPending.stack = [.proc parentCtx damageBody] := by decide

theorem identical_description :
    childCtx.source = parentCtx.source ∧ childCtx.target = parentCtx.target ∧
      childCtx.attack.map (·.weapon) = parentCtx.attack.map (·.weapon) ∧
      childCtx.attack.map (·.face) = parentCtx.attack.map (·.face) ∧
      childCtx.attack.map (·.added) = parentCtx.attack.map (·.added) ∧
      childCtx.attack.map (·.halved) = some true ∧
      parentCtx.attack.map (·.halved) = some false := by decide

theorem child_damage_question :
    question bothPaid = some (.dice [{ count := 1, sides := 6 }, { count := 1, sides := 4 }]) := by
  rfl

theorem parent_damage_question :
    question parentPending = some (.dice [{ count := 1, sides := 6 }, { count := 1, sides := 4 }]) := by
  rfl

theorem identical_damage_questions :
    question bothPaid = some (.dice [{ count := 1, sides := 6 }, { count := 1, sides := 4 }]) ∧
      question parentPending = question bothPaid :=
  ⟨child_damage_question, parent_damage_question.trans child_damage_question.symm⟩

theorem exact_paid_prefix :
    ((source outerRepeat).budget.actions, (source outerRepeat).budget.reactions,
      (source outerRepeat).uses riderUses, (target outerRepeat).budget.reactions) = (0, 1, 1, 1) ∧
    ((source childPending).budget.actions, (source childPending).budget.reactions,
      (source childPending).uses riderUses, (target childPending).budget.reactions) = (0, 0, 1, 1) ∧
    ((source bothPaid).budget.actions, (source bothPaid).budget.reactions,
      (source bothPaid).uses riderUses, (target bothPaid).budget.reactions) = (0, 0, 0, 0) ∧
    bothPaid.roster.map (·.hp) = [40, 40] ∧
    parentPending.roster.map (·.hp) = [40, 36] ∧
    completed.roster.map (·.hp) = [40, 28] ∧ completed.stack = [] := by decide

theorem retained_prices :
    ((source parentPending).budget.actions, (source parentPending).budget.reactions,
      (source parentPending).uses riderUses, (target parentPending).budget.reactions) = (0, 0, 0, 0) ∧
    ((source completed).budget.actions, (source completed).budget.reactions,
      (source completed).uses riderUses, (target completed).budget.reactions) = (0, 0, 0, 0) := by decide

def unpaidChildCtx : Ctx :=
  { childCtx with attack := childCtx.attack.map (fun record => { record with added := [] }) }

theorem reached_child_payment_owner : childRider.stack =
    [.offer 0 payRider unpaidChildCtx, .proc unpaidChildCtx damageBody,
      .proc parentCtx damageBody] := by decide

theorem actual_child_payment_binding :
    answer rules childRider (.offer 0 payRider unpaidChildCtx)
        [.proc unpaidChildCtx damageBody, .proc parentCtx damageBody] acceptRider =
      { childRider.updateCreature 0 (Creature.pay payRider.price) with
        stack := response childRider unpaidChildCtx 0 payRider {} ::
          .proc childCtx damageBody :: .proc parentCtx damageBody :: [] } := by
  exact paid_answer_keeps_parent rules childRider unpaidChildCtx unpaidChildCtx 0
    payRider {} damageBody (.proc parentCtx damageBody) [] (by decide)

theorem repeat_was_available : eligible rules outerRepeat parentCtx 0 followup = true := by decide

theorem child_repeat_is_spent : eligible rules childRider unpaidChildCtx 0 followup = false := by
  exact spent_reaction_is_ineligible rules childRider unpaidChildCtx 0 followup
    (source childRider) (by decide) rfl (by decide) (by decide)

theorem child_rider_remains_payable :
    (source childRider).budget.reactions = 0 ∧
      (source childRider).uses riderUses = 1 ∧
      eligible rules childRider unpaidChildCtx 0 payRider = true := by decide

theorem resumed_target_reaction_is_spent :
    eligible rules parentPending parentCtx 1 dodge = false := by
  exact spent_reaction_is_ineligible rules parentPending parentCtx 1 dodge
    (target parentPending) (by decide) rfl (by decide) (by decide)

#print axioms alteration_belongs_to_nearest
#print axioms paid_answer_keeps_parent
#print axioms spent_reaction_is_ineligible
#print axioms initial_admitted
#print axioms both_paid_reached
#print axioms both_paid_ready
#print axioms both_pending_owned
#print axioms parent_returned_intact
#print axioms identical_description
#print axioms child_damage_question
#print axioms parent_damage_question
#print axioms identical_damage_questions
#print axioms exact_paid_prefix
#print axioms retained_prices
#print axioms reached_child_payment_owner
#print axioms actual_child_payment_binding
#print axioms repeat_was_available
#print axioms child_repeat_is_spent
#print axioms child_rider_remains_payable
#print axioms resumed_target_reaction_is_spent

end Dnd.PaidHitOwnership
