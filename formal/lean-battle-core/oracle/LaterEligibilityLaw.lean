import Dnd.Laws

namespace Dnd.LaterEligibilityLaw

/-- Adding an effect that grants no immunity to an admitted condition cannot
make that condition immune. Removed effects can only remove immunities. -/
theorem gain_admits {c : Creature} {k : EffectKind} {x t : CreatureId}
    {own : Bool} {level : Option Nat} {tag : ConditionTag}
    (ha : c.admits tag = true) (hk : k.conditionImmunities.contains tag = false) :
    (c.gainEffect k x t own level).admits tag = true := by
  change (!c.conditionImmunities.contains tag &&
    !c.effects.any (·.kind.conditionImmunities.contains tag)) = true at ha
  simp only [Bool.and_eq_true, Bool.not_eq_true'] at ha
  obtain ⟨hbase, hold⟩ := ha
  have hfiltered : (c.effects.filter fun e => e.kind.id != k.id || k.stacks ||
      (k.perSource && e.source != x)).any (·.kind.conditionImmunities.contains tag) = false := by
    apply List.any_eq_false.mpr
    intro e he
    exact List.any_eq_false.mp hold e (List.mem_filter.mp he).1
  change (!c.conditionImmunities.contains tag && !(k.conditionImmunities.contains tag ||
    (c.effects.filter fun e => e.kind.id != k.id || k.stacks ||
      (k.perSource && e.source != x)).any (·.kind.conditionImmunities.contains tag))) = true
  rw [hbase, hk, hfiltered]
  rfl

/-- A newly effective Stunned condition includes Incapacitated and bars the
counters named by that shared rule, regardless of available budget or slots. -/
theorem stunned_gain_bars {c : Creature} {k : EffectKind} {x t : CreatureId}
    {own : Bool} {level : Option Nat} {counter : Counter}
    (hcondition : .stunned ∈ k.conditions) (hduring : k.during = none)
    (hwith : k.barsWith = none) (ha : c.admits .stunned = true)
    (himmune : k.conditionImmunities.contains .stunned = false)
    (hcounter : counter ∈ Counter.incapacitated) :
    counter ∈ k.barsOn (c.gainEffect k x t own level) := by
  have hadmit := gain_admits (x := x) (t := t) (own := own) (level := level) ha himmune
  have hlive : k.live (c.gainEffect k x t own level) = true := by
    simp [EffectKind.live, EffectKind.hangs, hduring, hwith]
  have hincap : .incapacitated ∈ k.tagsOn (c.gainEffect k x t own level) := by
    apply List.mem_flatMap.mpr
    exact ⟨.stunned, List.mem_filter.mpr ⟨hcondition, by simp [hlive, hadmit]⟩,
      by simp [ConditionTag.all, ConditionTag.included]⟩
  exact incapacitates_iff.mp (incapacitated_bars (e :=
    { kind := k, source := x, turnsLeft := k.expiry.turns own, clock := t, level }) hincap)
      counter hcounter

/-- Current effective bars decide a queued optional response before it pays.
Being queued earlier does not bypass the current cost gate. -/
theorem barred_response {rs : RuleSet} {s : State} {ctx : Ctx} {r : CreatureId}
    {spec : ReactionSpec} {c : Creature} {e : EffectInstance} {counter : Counter}
    (hc : s.creature? r = some c) (he : e ∈ c.effects)
    (hbar : counter ∈ e.kind.barsOn c) (htakes : spec.price.takes counter = true)
    (hf : spec.forced = false) :
    c.lacks spec.price = some .barred ∧ eligible rs s ctx r spec = false := by
  have hpay := barred_iff.mpr ⟨e, he, counter, hbar, htakes⟩
  refine ⟨hpay, ?_⟩
  unfold eligible
  split
  · simp_all
  · rfl

/-- Newly applied Stunned facts extinguish a queued response that needs an Action,
Bonus Action, Reaction or owed attack. The already-paid state is passed intact
into the retained tail; no stale question is offered or paid. -/
theorem stunned_offer_skipped {rs : RuleSet} {s : State} {ctx : Ctx} {r : CreatureId}
    {spec : ReactionSpec} {c : Creature} {k : EffectKind} {x t : CreatureId}
    {own : Bool} {level : Option Nat} {counter : Counter} (rest : List Frame)
    (hc : s.creature? r = some (c.gainEffect k x t own level))
    (hcondition : .stunned ∈ k.conditions) (hduring : k.during = none)
    (hwith : k.barsWith = none) (ha : c.admits .stunned = true)
    (himmune : k.conditionImmunities.contains .stunned = false)
    (hcounter : counter ∈ Counter.incapacitated)
    (htakes : spec.price.takes counter = true) (hf : spec.forced = false) :
    (c.gainEffect k x t own level).lacks spec.price = some .barred ∧
    eligible rs s ctx r spec = false ∧
    Frame.need rs s (.offer r spec ctx) = none ∧
    unwind rs (.offer r spec ctx :: rest) s = unwind rs rest s := by
  have hbar := stunned_gain_bars (x := x) (t := t) (own := own) (level := level)
    hcondition hduring hwith ha himmune hcounter
  have ⟨hpay, he⟩ := barred_response (rs := rs) (ctx := ctx) hc
    (gainEffect_mem k x t c own level) hbar htakes hf
  exact ⟨hpay, he, by simp [Frame.need, he], by simp [unwind, unwindWith, he]⟩

/-- If the retained next frame is actionable, skipping the unavailable response
changes only the stack. Every prior payment and every unpaid later resource in
this state remains exactly as it was. -/
theorem skipped_to_next_question {rs : RuleSet} {s : State} {ctx : Ctx} {r : CreatureId}
    {spec : ReactionSpec} {c : Creature} {k : EffectKind} {x t : CreatureId}
    {own : Bool} {level : Option Nat} {counter : Counter} {next : Frame} (rest : List Frame)
    (hc : s.creature? r = some (c.gainEffect k x t own level))
    (hcondition : .stunned ∈ k.conditions) (hduring : k.during = none)
    (hwith : k.barsWith = none) (ha : c.admits .stunned = true)
    (himmune : k.conditionImmunities.contains .stunned = false)
    (hcounter : counter ∈ Counter.incapacitated)
    (htakes : spec.price.takes counter = true) (hf : spec.forced = false)
    (hn : (next.need rs s).isSome = true) :
    unwind rs (.offer r spec ctx :: next :: rest) s = { s with stack := next :: rest } := by
  rw [(stunned_offer_skipped (next :: rest) hc hcondition hduring hwith ha himmune
    hcounter htakes hf).2.2.2, unwind_hole hn]

#print axioms gain_admits
#print axioms stunned_gain_bars
#print axioms barred_response
#print axioms stunned_offer_skipped
#print axioms skipped_to_next_question

end Dnd.LaterEligibilityLaw
