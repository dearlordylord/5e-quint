import Dnd.Laws

/-!
The optional source effect runs before target frames are constructed. The
per-target body remains shared by every recipient, so putting installation
there still repeats it. An absence guard cannot remember an earlier effect
which a response has since ended.
-/

namespace Dnd.CastSetupLaw

/-- Successful payment and synchronous source installation leave only the
shared-roll frame when there are no announcements. -/
theorem paid_shared_cast_has_only_volley {rs : RuleSet} {s : State}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    (hp : (s.creature? a).any (·.lacks spec.later == none) = true)
    (hs : spec.shared ≠ []) (ha : spec.announces = none) (ht : targets ≠ []) :
    perform rs s a spec targets facts =
      { (s.updateCreature a (Creature.pay spec.later)).installSourceEffect a spec facts with
        stack := [.volley a spec.shared targets facts spec.body] } := by
  simp only [perform, hp, ite_true]
  rw [shared_frames hs ha ht]

/-- With the authored field absent, the original paid-state frontier is exact. -/
theorem paid_default_shared_cast_has_only_volley {rs : RuleSet} {s : State}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    (hp : (s.creature? a).any (·.lacks spec.later == none) = true)
    (hs : spec.shared ≠ []) (ha : spec.announces = none) (ht : targets ≠ [])
    (he : spec.sourceEffect = none) :
    perform rs s a spec targets facts =
      { s.updateCreature a (Creature.pay spec.later) with
        stack := [.volley a spec.shared targets facts spec.body] } := by
  rw [paid_shared_cast_has_only_volley hp hs ha ht]
  simp only [State.installSourceEffect, he]

/-- Announcements place work before the shared roll once per distinct recipient.
Each spawn can expose responses before the later spawns. -/
theorem announcements_precede_shared_roll {rs : RuleSet} {s : State}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    {tag : Nat} (hs : spec.shared ≠ []) (ha : spec.announces = some tag)
    (ht : targets ≠ []) :
    actionFrames rs s a spec targets facts =
      targets.eraseDups.flatMap (fun target =>
        spawn rs s { source := a, target, facts } (.announced tag)) ++
          [.volley a spec.shared targets facts spec.body] := by
  cases h : spec.shared with
  | nil => exact absurd h hs
  | cons packet packets => simp [actionFrames, h, ha, spawn?, ht]

/-- Answering that shared roll copies the same complete body, including any
putative setup prefix, into both recipients' frames with the same damage pool.
This is the actual `answer` step before automatic operations unwind. -/
theorem shared_answer_copies_setup {rs : RuleSet} {s : State}
    (a first second : CreatureId) (packets : List Packet) (facts : Facts)
    (setup owed : List Instr) (rest : List Frame) (dice : List Nat) :
    let pool := ((s.creature? a).map fun c =>
      amounts c (rs.modDamage { source := a, target := a, facts } c packets)
        packets dice).getD []
    answer rs s (.volley a packets [first, second] facts (setup ++ owed)) rest (.dice dice) =
      { s with stack :=
        [.proc { source := a, target := first, pool, facts } (setup ++ owed),
         .proc { source := a, target := second, pool, facts } (setup ++ owed)] ++ rest } := by
  rfl

/-- The same source-effect installation instruction reaches both bodies.
Nothing at this expansion step designates it as once per cast. -/
theorem shared_answer_repeats_source_effect {rs : RuleSet} {s : State}
    (a first second : CreatureId) (packets : List Packet) (facts : Facts)
    (effect : EffectKind) (owed : List Instr) (rest : List Frame) (dice : List Nat) :
    let pool := ((s.creature? a).map fun c =>
      amounts c (rs.modDamage { source := a, target := a, facts } c packets)
        packets dice).getD []
    answer rs s (.volley a packets [first, second] facts
        ({ op := .applyEffect effect .source } :: owed)) rest (.dice dice) =
      { s with stack :=
        [.proc { source := a, target := first, pool, facts }
           ({ op := .applyEffect effect .source } :: owed),
         .proc { source := a, target := second, pool, facts }
           ({ op := .applyEffect effect .source } :: owed)] ++ rest } := by
  rfl

/-- Testing whether the source lacks the effect permits installation whenever
it is absent. It supplies no memory of a prior installation and later ending.
The premise applies equally to the never-installed and already-ended state. -/
theorem absent_source_effect_guard {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} {effect : EffectId}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (ha : ∀ e ∈ c.effects, e.kind.id ≠ effect) :
    rs.holds s ctx (.if_ [.notSource (.bears effect)]) = true := by
  have hn : c.effects.any (·.kind.id == effect) = false := by
    simpa only [List.any_eq_false, beq_iff_eq] using ha
  simp [RuleSet.holds, hc, hd, Circumstance.holds, Creature.like, hn]

#print axioms paid_shared_cast_has_only_volley
#print axioms paid_default_shared_cast_has_only_volley
#print axioms announcements_precede_shared_roll
#print axioms shared_answer_copies_setup
#print axioms shared_answer_repeats_source_effect
#print axioms absent_source_effect_guard

end Dnd.CastSetupLaw
