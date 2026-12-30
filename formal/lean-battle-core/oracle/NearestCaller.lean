import Dnd.Features.HitChoices
import Dnd.Features.HellishRebuke

/-!
# Synthetic legendary Goblin → Hellish Rebuke → Legendary Resistance

This checks the existing native interpreter, with existing registered rule data.
Legendary Resistance changes the failed save; it does not finish Rebuke. The
nearest waiting procedure must still roll its burn before the outer attack resumes.
Native inputs have no occurrence tokens. The identity checked here is the actual
stack's source, target, remaining instructions and unchanged outer tail.
-/

namespace Dnd.NearestCaller

def resistance := HitChoices.legendaryResistance
def burnFrame (ctx : Ctx) : Frame :=
  .proc { ctx with saved := some true } [HellishRebuke.burn]

def paid (s : State) (owner : CreatureId) : State :=
  s.updateCreature owner (Creature.pay resistance.price)

def resumed (s : State) (ctx : Ctx) (tail : List Frame) : State :=
  { paid s ctx.target with stack := burnFrame ctx :: tail }

/-- Successful Legendary Resistance restores this nearest rolled caller. The
premises describe the offered choice and the burn still needed after payment;
they do not assume the result of the public step. -/
theorem resistance_returns_to_burn (rs : RuleSet) (s : State) (ctx : Ctx)
    (tail : List Frame)
    (hstack : s.stack = .offer ctx.target resistance ctx ::
      .proc ctx [HellishRebuke.burn] :: tail)
    (hwinner : s.winner = none)
    (hsaved : ctx.saved = some false)
    (hoffer : (Frame.offer ctx.target resistance ctx).need rs s =
      some (.choice resistance.id))
    (hopen : (paid s ctx.target).outcome? = none)
    (hburn : ((burnFrame ctx).need rs (paid s ctx.target)).isSome = true) :
    step rs s (.react resistance.id) = .ok (resumed s ctx tail) := by
  have hrolled : ctx.rolled ctx = true := by
    simp [Ctx.rolled, Ctx.isRolled, hsaved]
  have hanswer : answer rs s (.offer ctx.target resistance ctx)
      (.proc ctx [HellishRebuke.burn] :: tail) (.react resistance.id) =
      { paid s ctx.target with
        stack := response s ctx ctx.target resistance {} :: burnFrame ctx :: tail } := by
    simp [answer, alterRoll, resistance, HitChoices.legendaryResistance,
      hrolled, burnFrame, paid, Ctx.alter]
  have hempty : ∃ responseCtx, response s ctx ctx.target resistance {} =
      .proc responseCtx [] := by
    simp [response, State.responseSelection, resistance,
      HitChoices.legendaryResistance, reaction]
  obtain ⟨responseCtx, hresponse⟩ := hempty
  have hsettle : settle rs
      { paid s ctx.target with
        stack := response s ctx ctx.target resistance {} :: burnFrame ctx :: tail } =
      resumed s ctx tail := by
    apply settle_to (s := { paid s ctx.target with
      stack := response s ctx ctx.target resistance {} :: burnFrame ctx :: tail })
      (by exact hopen)
    · have hburn' : ((burnFrame ctx).need rs { paid s ctx.target with
          stack := response s ctx ctx.target resistance {} :: burnFrame ctx :: tail }).isSome = true :=
        hburn
      change unwind rs (response s ctx ctx.target resistance {} :: burnFrame ctx :: tail) _ = _
      rw [hresponse] at hburn' ⊢
      rw [unwind_done, unwind_hole hburn']
      rfl
    · exact .inl (by simp [resumed])
  simp only [step, hwinner, Option.isSome_none, Bool.false_eq_true,
    ↓reduceIte, hstack, hoffer]
  change Except.ok (settle rs (answer rs s (.offer ctx.target resistance ctx)
    (.proc ctx [HellishRebuke.burn] :: tail) (.react resistance.id))) = _
  rw [hanswer, hsettle]

/-! The reached history starts with a battle command. The explicit synthetic
fixture uses `legendaryGoblinStatBlock`'s relevant Goblin Warrior data plus the Balor's
three Legendary Resistances. It is not a canonical Goblin. The native model uses
existing weapon/attack, Reaction and save-choice semantics; it has no Goblin
module and this fixture does not claim to import the full production record. -/

def rules : RuleSet :=
  Basic.module.rules ++ HellishRebuke.module.rules ++ HitChoices.module.rules

def scimitar : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .dex, damageType := .slashing,
    toHit := some 4, flat := some 2,
    riders := [{ dice := .dice (.flat 1) 4, type := .weapon, needs := .advantage }] }

def legendaryGoblin : Creature := Creature.learn ⟨347⟩ (some (⟨347⟩, 3))
  { team := .foes, type := .fey, size := .small, level := 1,
    abilities := { str := 8, dex := 15, con := 10, int := 10, wis := 8, cha := 8 },
    maxHp := 10, hp := 7, armorClass := 15,
    printedSaves := [(.dex, 2)], diesAtZero := true, weapon := scimitar }

def warlock : Creature := Creature.learn HellishRebuke.feature (some (.spellSlot1, 2))
  { team := .party, type := .humanoid, level := 2,
    abilities := { str := 10, dex := 14, con := 16, int := 10, wis := 10, cha := 16 },
    maxHp := 19, hp := 19, armorClass := 12,
    weapon := Basic.unarmed { str := 10, dex := 14, con := 16, int := 10, wis := 10, cha := 16 } }

def initial : State := { roster := [legendaryGoblin, warlock], order := [0, 1], turn := 0 }
def attack : Input := .command (.use Basic.attack.id [1] {})
def hit : Input := .d20 ⟨15, by decide, by decide⟩
def weaponDamage : Input := .dice [1]
def rebuke : Input := .react HellishRebuke.reaction.id
def failedSave : Input := .d20 ⟨2, by decide, by decide⟩
def acceptResistance : Input := .react resistance.id
def rollBurn : Input := .dice [2]
def outerReply : Input := .command (.endTurn {})

/-- Naming only: the checks below also prove that every public step succeeds,
so a rejected input cannot silently use this fallback. -/
def advance (s : State) (input : Input) : State :=
  (step rules s input).toOption.getD s

def attackPending := advance initial attack
def damagePending := advance attackPending hit
def rebukeOffered := advance damagePending weaponDamage
def savePending := advance rebukeOffered rebuke
def resistanceOffered := advance savePending failedSave
def burnPending := advance resistanceOffered acceptResistance
def completed := advance burnPending rollBurn
def declinedBurnPending := advance resistanceOffered .decline
def declinedCompleted := advance declinedBurnPending rollBurn

def outerCtx : Ctx :=
  { source := 0, target := 1,
    attack := some {
      face := ⟨15, by decide, by decide⟩, ability := .dex,
      bonus := 4, weapon := some scimitar, melee := true, struck := true },
    damage := 3, types := [.slashing] }

def rebukeCtx : Ctx :=
  { source := 1, target := 0, saved := some false,
    tested := some { save := some .dex, dc := 13, face := ⟨2, by decide, by decide⟩, bonus := 2 },
    damage := 3,
    facts := { magic := .spell 1, slot := some 1, level := some 1, answers := some .damaged } }

def outerTail : List Frame := [.proc outerCtx [{ op := .aftermath, guard := .hit }]]
def history : List Input := [attack, hit, weaponDamage, rebuke, failedSave]

theorem rules_wf : rules.WF := by decide
theorem legendaryGoblin_wf : legendaryGoblin.WF := by decide
theorem warlock_wf : warlock.WF := by decide

theorem initial_wf : initial.WF := by
  constructor
  · intro c hc
    simp [initial] at hc
    rcases hc with rfl | rfl
    · exact legendaryGoblin_wf
    · exact warlock_wf
  · decide
  · decide
  · decide

theorem initial_ready : initial.Ready rules := by
  apply State.Ready.pending
  · exact ⟨initial_wf, by decide, by simp [initial]⟩
  · rfl
  · exact ⟨rfl, by decide⟩

theorem attack_accepted : step rules initial attack = .ok attackPending := by rfl
theorem hit_accepted : step rules attackPending hit = .ok damagePending := by rfl
theorem damage_accepted : step rules damagePending weaponDamage = .ok rebukeOffered := by rfl
theorem rebuke_accepted : step rules rebukeOffered rebuke = .ok savePending := by rfl
theorem failed_save_accepted : step rules savePending failedSave = .ok resistanceOffered := by rfl

theorem actual_reached_history : run rules initial history = .ok resistanceOffered := by
  exact run_cons_ok.mpr ⟨attackPending, attack_accepted,
    run_cons_ok.mpr ⟨damagePending, hit_accepted,
      run_cons_ok.mpr ⟨rebukeOffered, damage_accepted,
        run_cons_ok.mpr ⟨savePending, rebuke_accepted,
          run_cons_ok.mpr ⟨resistanceOffered, failed_save_accepted,
            run_nil rules resistanceOffered⟩⟩⟩⟩⟩

theorem actual_offered_stack : resistanceOffered.stack =
    .offer 0 resistance rebukeCtx :: .proc rebukeCtx [HellishRebuke.burn] :: outerTail := by decide

theorem actual_lr_return : step rules resistanceOffered acceptResistance =
    .ok (resumed resistanceOffered rebukeCtx outerTail) := by
  exact resistance_returns_to_burn rules resistanceOffered rebukeCtx outerTail
    actual_offered_stack (by decide) rfl (by decide) (by decide) (by decide)

theorem actual_burn_state : burnPending = resumed resistanceOffered rebukeCtx outerTail := by
  unfold burnPending advance
  rw [actual_lr_return]
  rfl

theorem actual_pending_stack : burnPending.stack = burnFrame rebukeCtx :: outerTail := by
  rw [actual_burn_state]
  rfl

theorem actual_pending_need : (burnFrame rebukeCtx).need rules burnPending =
    some (.dice [{ count := 2, sides := 10 }]) := by decide

theorem actual_caller_identity : burnPending.stack.head? =
    some (.proc { rebukeCtx with source := 1, target := 0, saved := some true }
      [HellishRebuke.burn]) ∧ burnPending.stack.tail = outerTail := by
  rw [actual_pending_stack]
  exact ⟨rfl, rfl⟩

theorem burn_pending_ready : burnPending.Ready rules := by
  have h₁ := step_ready rules_wf initial_ready attack_accepted
  have h₂ := step_ready rules_wf h₁ hit_accepted
  have h₃ := step_ready rules_wf h₂ damage_accepted
  have h₄ := step_ready rules_wf h₃ rebuke_accepted
  have h₅ := step_ready rules_wf h₄ failed_save_accepted
  have h₆ : step rules resistanceOffered acceptResistance = .ok burnPending := by
    rw [actual_burn_state]
    exact actual_lr_return
  exact step_ready rules_wf h₅ h₆

theorem burn_accepted : step rules burnPending rollBurn = .ok completed := by rfl

theorem refused_outer_reply : step rules burnPending outerReply = .error .unexpectedInput := by rfl

theorem correct_retry_after_refusal :
    step rules burnPending outerReply = .error .unexpectedInput ∧
      step rules burnPending rollBurn = .ok completed ∧
      burnPending.stack = burnFrame rebukeCtx :: outerTail :=
  ⟨refused_outer_reply, burn_accepted, actual_pending_stack⟩

/-- Private wrong-return contrast: skip exactly the reached nearest burn frame.
This changes no rule data or production interpreter. -/
def skippedBurn : State := settle rules { burnPending with stack := burnPending.stack.tail }

theorem skipped_frame_was_reached : burnPending.stack.head? = some (burnFrame rebukeCtx) := by
  rw [actual_pending_stack]
  rfl

theorem same_hp_wrong_return :
    burnPending.roster.map (·.hp) = [7, 16] ∧
      skippedBurn.roster.map (·.hp) = [7, 16] ∧
      burnPending.stack.tail = outerTail ∧ skippedBurn.stack = [] ∧
      (burnFrame rebukeCtx).need rules burnPending = some (.dice [{ count := 2, sides := 10 }]) := by
  exact ⟨by decide, by decide, actual_caller_identity.2, by decide, actual_pending_need⟩

theorem skipped_return_exposes_outer_command : (step rules skippedBurn outerReply).isOk = true := by decide

theorem completed_result : completed.roster.map (·.hp) = [6, 16] ∧
    completed.stack = [] ∧
    (burnPending.creature? 0).map (·.uses ⟨347⟩) = some 2 ∧
    (burnPending.creature? 1).map (fun c => (c.budget.reactions, c.uses .spellSlot1)) = some (0, 1) := by decide

theorem decline_accepted : step rules resistanceOffered .decline = .ok declinedBurnPending := by rfl

theorem declined_burn_accepted : step rules declinedBurnPending rollBurn = .ok declinedCompleted := by rfl

/-- Declining changes the save result and LR debit; it still returns to the same
nearest burn and retains the same outer attack. -/
theorem declined_control :
    declinedBurnPending.stack = .proc rebukeCtx [HellishRebuke.burn] :: outerTail ∧
      (Frame.proc rebukeCtx [HellishRebuke.burn]).need rules declinedBurnPending =
        some (.dice [{ count := 2, sides := 10 }]) ∧
      declinedCompleted.roster.map (·.hp) = [5, 16] ∧
      declinedCompleted.stack = [] ∧
      (declinedCompleted.creature? 0).map (·.uses ⟨347⟩) = some 3 ∧
      (declinedCompleted.creature? 1).map
        (fun c => (c.budget.reactions, c.uses .spellSlot1)) = some (0, 1) := by decide

#print axioms resistance_returns_to_burn
#print axioms actual_reached_history
#print axioms actual_lr_return
#print axioms burn_pending_ready
#print axioms correct_retry_after_refusal
#print axioms same_hp_wrong_return
#print axioms completed_result
#print axioms declined_control

#eval (burnPending.roster.map (·.hp), skippedBurn.roster.map (·.hp),
  completed.roster.map (·.hp), declinedCompleted.roster.map (·.hp))
#eval ((burnPending.stack.head?.map fun f => match f with
  | .proc ctx todo => (ctx.source, ctx.target, ctx.saved, todo == [HellishRebuke.burn])
  | _ => (0, 0, none, false)), burnPending.stack.tail == outerTail, skippedBurn.stack.isEmpty)

end Dnd.NearestCaller
