import Dnd.Features.Basic
import Dnd.Features.Moonbeam
import oracle.BegunWorkLaw

/-!
Native Moonbeam, with a visibly synthetic paid response to a failed save.
The response either ends the caster's Concentration or, as a matched control,
ends its own. It is not an SRD feature or spell identity. The initial cast
has already paid, rolled its shared damage, and received one failed save.

One and two initial targets distinguish damage already owed from the lasting
zone. Source installation belongs to the successful casting, before shared
work; later initial targets must not recreate an ended source. Historical
Wave20–21 bug-pinning sources and logs remain separately frozen. These are
reached Lean model regressions, not production or completed-battle claims.
-/

namespace Dnd.BegunWorkExamples

def responseFeature : Feature := ⟨931⟩
def responseMark : Mark := { id := 931 }

def response (endsCaster : Bool) : ReactionSpec where
  id := ⟨931⟩
  magic := .mundane
  trigger := .saveFailed
  role := .target
  requires := [.hasFeature responseFeature]
  aim := .source
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1), marks := [responseMark] }
  body := [{ op := .endConcentration (if endsCaster then .target else .source) }]

def rules (e : Bool) : RuleSet := Basic.module.rules ++ Moonbeam.module.rules ++
  { reactions := [response e] }

def weapon : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning }

def plain : Creature :=
  { team := .foes, type := .humanoid, level := 1,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 40, hp := 40, armorClass := 10, weapon }

def caster : Creature := Creature.learn ⟨380⟩ (some (.spellSlot2, 2))
  { plain with team := .party }

def reactor : Creature := Creature.learn responseFeature (some (.spellSlot1, 2)) plain
def initial : State := { roster := [caster, reactor, plain], order := [0, 1, 2], turn := 0 }

def cast (two : Bool) : Input :=
  .command (.use Moonbeam.cast.id (if two then [1, 2] else [1]) {})
def sharedDamage : Input := .dice [12]
def failedSave : Input := .d20 ⟨1, by decide, by decide⟩
def acceptResponse : Input := .react ⟨931⟩
def deliverDamage : Input := .dice []
def endTurnInput : Input := .command (.endTurn {})
def endInsideBeam : Input :=
  .command (.endTurn { said := [(1, .inside Moonbeam.beam.id)] })

/-- Every use below is accompanied by a checked successful public step. -/
def advance (rs : RuleSet) (s : State) (input : Input) : State :=
  (step rs s input).toOption.getD s

def question (rs : RuleSet) (s : State) : Option Need :=
  s.stack.head?.bind (·.need rs s)

def source (s : State) : Creature := (s.creature? 0).getD caster
def first (s : State) : Creature := (s.creature? 1).getD reactor
def second (s : State) : Creature := (s.creature? 2).getD plain
def beamPresent (s : State) : Bool := (source s).effects.any (·.kind.id == Moonbeam.beam.id)

def launched (e two : Bool) := advance (rules e) initial (cast two)
def rolled (e two : Bool) := advance (rules e) (launched e two) sharedDamage
def offered (e two : Bool) := advance (rules e) (rolled e two) failedSave
def responded (e two : Bool) := advance (rules e) (offered e two) acceptResponse
def delivered (e two : Bool) := advance (rules e) (responded e two) deliverDamage
def completed (e two : Bool) :=
  if two then advance (rules e) (delivered e true) failedSave else delivered e false
def firstTurn (e two : Bool) := advance (rules e) (completed e two) endTurnInput
def laterTrigger (e two : Bool) := advance (rules e) (firstTurn e two) endInsideBeam

/-- The actual failed-save context and remaining target bodies, taken from
the reached stack. The equalities below check these selectors. -/
def landingCtx (two : Bool) : Ctx :=
  match (offered true two).stack.head? with
  | some (.offer _ _ ctx) => ctx
  | _ => { source := 0, target := 1 }

def remainingTargets (two : Bool) : List Frame := (offered true two).stack.drop 2
def paidBeforeEnd (two : Bool) : State :=
  (offered true two).updateCreature 1 (Creature.pay (response true).price)
def lostSource (two : Bool) : State := (paidBeforeEnd two).dropConcentration 0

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

theorem cast_accepted (e two : Bool) :
    step (rules e) initial (cast two) = .ok (launched e two) := by
  cases e <;> cases two <;> rfl

theorem source_installed_before_shared_roll (e two : Bool) :
    beamPresent (launched e two) = true ∧
      ((source (launched e two)).effects.filter (·.kind.id == Moonbeam.beam.id)).length = 1 ∧
      question (rules e) (launched e two) = some (.dice [{ count := 2, sides := 10 }]) ∧
      (first (launched e two)).hp = 40 ∧ (second (launched e two)).hp = 40 := by
  cases e <;> cases two <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem shared_damage_accepted (e two : Bool) :
    step (rules e) (launched e two) sharedDamage = .ok (rolled e two) := by
  cases e <;> cases two <;> rfl

theorem failed_save_accepted (e two : Bool) :
    step (rules e) (rolled e two) failedSave = .ok (offered e two) := by
  cases e <;> cases two <;> rfl

theorem response_accepted (e two : Bool) :
    step (rules e) (offered e two) acceptResponse = .ok (responded e two) := by
  cases e <;> cases two <;> rfl

theorem response_reached (e two : Bool) :
    run (rules e) initial [cast two, sharedDamage, failedSave, acceptResponse] =
      .ok (responded e two) := by
  exact run_cons_ok.mpr ⟨launched e two, cast_accepted e two,
    run_cons_ok.mpr ⟨rolled e two, shared_damage_accepted e two,
      run_cons_ok.mpr ⟨offered e two, failed_save_accepted e two,
        run_cons_ok.mpr ⟨responded e two, response_accepted e two,
          run_nil (rules e) (responded e two)⟩⟩⟩⟩

theorem paid_response_preserves_owed_damage (e two : Bool) :
    (first (responded e two)).hp = 40 ∧
      question (rules e) (responded e two) = some (.dice []) ∧
      (source (responded e two)).budget.actions = 0 ∧
      (source (responded e two)).uses .spellSlot2 = 1 ∧
      (first (responded e two)).budget.reactions = 0 ∧
      (first (responded e two)).uses .spellSlot1 = 1 := by
  cases e <;> cases two <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem response_ends_zone_before_damage (two : Bool) :
    beamPresent (responded true two) = false ∧
      question (rules true) (responded true two) = some (.dice []) := by
  cases two <;> exact ⟨by decide, by decide⟩

theorem exact_retained_landing (two : Bool) :
    (landingCtx two).source = 0 ∧ (landingCtx two).target = 1 ∧
      (landingCtx two).saved = some false ∧
      (landingCtx two).pool = [(.radiant, 12)] ∧
      responded true two = { lostSource two with
        stack := .proc (landingCtx two) [{ op := .land true }] :: remainingTargets two } := by
  cases two <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem law_derives_actual_landing (two : Bool) :
    eligible (rules true) (lostSource two) (landingCtx two) 0 Moonbeam.zone.atEnd = false ∧
      need (rules true) (responded true two) (landingCtx two) { op := .land true } =
        some (.dice []) := by
  have h := BegunWorkLaw.ended_area_still_owes_landing
    (rs := rules true) (s := paidBeforeEnd two) (ctx := landingCtx two)
    (c := source (paidBeforeEnd two)) (d := first (paidBeforeEnd two))
    (z := Moonbeam.zone) (id := Moonbeam.zone.first) (trigger := .turnEnds)
    (fact := .inside Moonbeam.beam.id) true (remainingTargets two)
    (by cases two <;> decide) (by cases two <;> decide)
    (by cases two <;> decide) (by cases two <;> decide) rfl
    (by
      intro e he hid
      have hall : (source (paidBeforeEnd two)).effects.all (fun e =>
          e.kind.id != Moonbeam.zone.effect.id ||
            (e.kind == Moonbeam.zone.effect && e.source == (landingCtx two).source)) = true := by
        cases two <;> decide
      have hpart := List.all_eq_true.mp hall e he
      simpa [hid] using hpart)
  have hs : (landingCtx two).source = 0 := (exact_retained_landing two).1
  rw [hs] at h
  refine ⟨h.1, ?_⟩
  rw [(exact_retained_landing two).2.2.2.2]
  exact h.2.1

theorem damage_accepted (e two : Bool) :
    step (rules e) (responded e two) deliverDamage = .ok (delivered e two) := by
  cases e <;> cases two <;> rfl

theorem immediate_damage_survives (e two : Bool) :
    (first (delivered e two)).hp = 28 ∧
      (source (delivered e two)).budget.actions = 0 ∧
      (source (delivered e two)).uses .spellSlot2 = 1 ∧
      (first (delivered e two)).budget.reactions = 0 ∧
      (first (delivered e two)).uses .spellSlot1 = 1 := by
  cases e <;> cases two <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem one_target_ends_zone :
    beamPresent (delivered true false) = false ∧
      question (rules true) (delivered true false) = none ∧
      (delivered true false).stack = [] := by
  exact ⟨by decide, by decide, by decide⟩

theorem second_target_does_not_recreate_zone :
    beamPresent (delivered true true) = false ∧
      question (rules true) (delivered true true) = some (.d20 .normal {}) ∧
      (second (delivered true true)).hp = 40 := by
  exact ⟨by decide, by decide, by decide⟩

theorem matched_control_keeps_zone (two : Bool) :
    beamPresent (responded false two) = true := by cases two <;> decide

theorem second_initial_save_keeps_shared_pool (e : Bool) :
    ((delivered e true).stack.head?.bind fun
      | .proc ctx _ => some (ctx.source, ctx.target, ctx.pool)
      | _ => none) = some (0, 2, [(.radiant, 12)]) := by
  cases e <;> decide

theorem second_save_accepted (e : Bool) :
    step (rules e) (delivered e true) failedSave = .ok (completed e true) := by
  cases e <;> rfl

theorem two_targets_complete (e : Bool) :
    (first (completed e true)).hp = 28 ∧ (second (completed e true)).hp = 28 ∧
      beamPresent (completed e true) = !e ∧ (completed e true).stack = [] := by
  cases e <;> exact ⟨by decide, by decide, by decide, by decide⟩

def throughLanding (two : Bool) : List Input :=
  [cast two, sharedDamage, failedSave, acceptResponse, deliverDamage]

def throughCast (two : Bool) : List Input :=
  throughLanding two ++ if two then [failedSave] else []

theorem landing_reached (e two : Bool) :
    run (rules e) initial (throughLanding two) = .ok (delivered e two) := by
  exact run_cons_ok.mpr ⟨launched e two, cast_accepted e two,
    run_cons_ok.mpr ⟨rolled e two, shared_damage_accepted e two,
      run_cons_ok.mpr ⟨offered e two, failed_save_accepted e two,
        run_cons_ok.mpr ⟨responded e two, response_accepted e two,
          run_cons_ok.mpr ⟨delivered e two, damage_accepted e two,
            run_nil (rules e) (delivered e two)⟩⟩⟩⟩⟩

theorem cast_completed_reached (e two : Bool) :
    run (rules e) initial (throughCast two) = .ok (completed e two) := by
  cases two with
  | false => simpa [throughCast, completed] using landing_reached e false
  | true =>
    have ht : run (rules e) (delivered e true) [failedSave] = .ok (completed e true) :=
      run_cons_ok.mpr ⟨completed e true, second_save_accepted e,
        run_nil (rules e) (completed e true)⟩
    calc
      run (rules e) initial (throughCast true) =
          run (rules e) (delivered e true) [failedSave] := by
        rw [throughCast, run_append, landing_reached]
        simp only [bind, Except.bind, ite_true]
      _ = .ok (completed e true) := ht

theorem original_costs_stay_paid (e two : Bool) :
    (source (completed e two)).life = .alive ∧ (source (completed e two)).hp = 40 ∧
      (source (completed e two)).budget.actions = 0 ∧
      (source (completed e two)).uses .spellSlot2 = 1 ∧
      (source (completed e two)).marks = [.slot] ∧
      (first (completed e two)).budget.reactions = 0 ∧
      (first (completed e two)).uses .spellSlot1 = 1 ∧
      (first (completed e two)).marks = [responseMark, .slot, Moonbeam.zone.mark] := by
  cases e <;> cases two <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide,
      by decide, by decide, by decide⟩

theorem caster_ends_turn_accepted (e two : Bool) :
    step (rules e) (completed e two) endTurnInput = .ok (firstTurn e two) ∧
      (firstTurn e two).actorId? = some 1 := by
  cases e <;> cases two <;> exact ⟨by rfl, by decide⟩

theorem first_ends_turn_accepted (e two : Bool) :
    step (rules e) (firstTurn e two) endInsideBeam = .ok (laterTrigger e two) := by
  cases e <;> cases two <;> rfl

theorem ended_zone_cannot_start_another_save (two : Bool) :
    beamPresent (laterTrigger true two) = false ∧
      question (rules true) (laterTrigger true two) = none ∧
      (laterTrigger true two).actorId? = some 2 ∧
      (first (laterTrigger true two)).hp = 28 := by
  cases two <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem intact_zone_starts_another_save (two : Bool) :
    beamPresent (laterTrigger false two) = true ∧
      question (rules false) (laterTrigger false two) = some (.d20 .normal {}) ∧
      (laterTrigger false two).actorId? = some 1 ∧
      (first (laterTrigger false two)).hp = 28 := by
  cases two <;> exact ⟨by decide, by decide, by decide, by decide⟩

theorem source_stays_absent_after_loss (two : Bool) :
    beamPresent (responded true two) = false ∧
      beamPresent (delivered true two) = false ∧
      beamPresent (completed true two) = false ∧
      beamPresent (firstTurn true two) = false ∧
      beamPresent (laterTrigger true two) = false := by
  cases two <;> exact ⟨by decide, by decide, by decide, by decide, by decide⟩

theorem later_trigger_reached (e two : Bool) :
    run (rules e) initial (throughCast two ++ [endTurnInput, endInsideBeam]) =
      .ok (laterTrigger e two) := by
  have ht : run (rules e) (completed e two) [endTurnInput, endInsideBeam] =
      .ok (laterTrigger e two) :=
    run_cons_ok.mpr ⟨firstTurn e two, (caster_ends_turn_accepted e two).1,
      run_cons_ok.mpr ⟨laterTrigger e two, first_ends_turn_accepted e two,
        run_nil (rules e) (laterTrigger e two)⟩⟩
  calc
    run (rules e) initial (throughCast two ++ [endTurnInput, endInsideBeam]) =
        run (rules e) (completed e two) [endTurnInput, endInsideBeam] := by
      rw [run_append, cast_completed_reached]
      rfl
    _ = .ok (laterTrigger e two) := ht

def castEmpty : Input := .command (.use Moonbeam.castEmpty.id [] {})
def emptyCast (e : Bool) := advance (rules e) initial castEmpty
def passedSave : Input := .d20 ⟨20, by decide, by decide⟩
def laterSaved (two : Bool) :=
  advance (rules false) (laterTrigger false two) passedSave
def laterDamaged (two : Bool) :=
  advance (rules false) (laterSaved two) sharedDamage

theorem empty_cast_accepted (e : Bool) :
    step (rules e) initial castEmpty = .ok (emptyCast e) := by
  cases e <;> rfl

theorem empty_cast_reached (e : Bool) :
    run (rules e) initial [castEmpty] = .ok (emptyCast e) := by
  exact run_cons_ok.mpr ⟨emptyCast e, empty_cast_accepted e,
    run_nil (rules e) (emptyCast e)⟩

theorem empty_cast_only_sets_up (e : Bool) :
    beamPresent (emptyCast e) = true ∧ (emptyCast e).stack = [] ∧
      question (rules e) (emptyCast e) = none ∧
      (source (emptyCast e)).budget.actions = 0 ∧
      (source (emptyCast e)).uses .spellSlot2 = 1 ∧
      (source (emptyCast e)).marks = [.slot] ∧
      (first (emptyCast e)).hp = 40 ∧ (second (emptyCast e)).hp = 40 ∧
      (first (emptyCast e)).marks = [] ∧ (second (emptyCast e)).marks = [] := by
  cases e <;>
    exact ⟨by decide, by decide, by decide, by decide, by decide,
      by decide, by decide, by decide, by decide, by decide⟩

theorem intact_later_successful_save_accepted (two : Bool) :
    step (rules false) (laterTrigger false two) passedSave = .ok (laterSaved two) ∧
      question (rules false) (laterSaved two) = some (.dice [{ count := 2, sides := 10 }]) := by
  cases two <;> exact ⟨by rfl, by decide⟩

theorem intact_later_damage_accepted (two : Bool) :
    step (rules false) (laterSaved two) sharedDamage = .ok (laterDamaged two) ∧
      (first (laterDamaged two)).hp = 22 ∧
      beamPresent (laterDamaged two) = true ∧
      (laterDamaged two).stack = [] ∧ (laterDamaged two).actorId? = some 2 := by
  cases two <;> exact ⟨by rfl, by decide, by decide, by decide, by decide⟩

theorem intact_later_damage_reached (two : Bool) :
    run (rules false) initial
      (throughCast two ++ [endTurnInput, endInsideBeam, passedSave, sharedDamage]) =
      .ok (laterDamaged two) := by
  have ht : run (rules false) (laterTrigger false two) [passedSave, sharedDamage] =
      .ok (laterDamaged two) :=
    run_cons_ok.mpr ⟨laterSaved two, (intact_later_successful_save_accepted two).1,
      run_cons_ok.mpr ⟨laterDamaged two, (intact_later_damage_accepted two).1,
        run_nil (rules false) (laterDamaged two)⟩⟩
  calc
    run (rules false) initial
        (throughCast two ++ [endTurnInput, endInsideBeam, passedSave, sharedDamage]) =
        run (rules false) (laterTrigger false two) [passedSave, sharedDamage] := by
      rw [show throughCast two ++ [endTurnInput, endInsideBeam, passedSave, sharedDamage] =
        (throughCast two ++ [endTurnInput, endInsideBeam]) ++ [passedSave, sharedDamage] by
          simp only [List.append_assoc, List.cons_append, List.nil_append]]
      rw [run_append, later_trigger_reached]
      rfl
    _ = .ok (laterDamaged two) := ht

theorem ended_zone_rejects_fresh_save (two : Bool) :
    step (rules true) (laterTrigger true two) passedSave = .error .unexpectedInput := by
  cases two <;> rfl

theorem both_initial_recipient_marks (e : Bool) :
    (first (completed e true)).marks = [responseMark, .slot, Moonbeam.zone.mark] ∧
      (second (completed e true)).marks = [Moonbeam.zone.mark] := by
  cases e <;> exact ⟨by decide, by decide⟩

#print axioms source_installed_before_shared_roll
#print axioms second_initial_save_keeps_shared_pool
#print axioms response_reached
#print axioms paid_response_preserves_owed_damage
#print axioms response_ends_zone_before_damage
#print axioms exact_retained_landing
#print axioms law_derives_actual_landing
#print axioms immediate_damage_survives
#print axioms one_target_ends_zone
#print axioms second_target_does_not_recreate_zone
#print axioms matched_control_keeps_zone
#print axioms two_targets_complete
#print axioms landing_reached
#print axioms cast_completed_reached
#print axioms original_costs_stay_paid
#print axioms ended_zone_cannot_start_another_save
#print axioms intact_zone_starts_another_save
#print axioms source_stays_absent_after_loss
#print axioms later_trigger_reached
#print axioms empty_cast_accepted
#print axioms empty_cast_reached
#print axioms empty_cast_only_sets_up
#print axioms intact_later_successful_save_accepted
#print axioms intact_later_damage_accepted
#print axioms intact_later_damage_reached
#print axioms ended_zone_rejects_fresh_save
#print axioms both_initial_recipient_marks

end Dnd.BegunWorkExamples
