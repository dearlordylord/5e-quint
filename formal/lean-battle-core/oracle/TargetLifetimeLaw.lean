import Dnd.Laws
import Dnd.Features.Bane
import Dnd.Features.Concentration

namespace Dnd.TargetLifetimeLaw

/-- An enabled target instruction delegates to current installation. It has no
premise recording whether the original casting's Concentration survived. -/
theorem effect_executes_current_installation {rs : RuleSet} {s : State}
    {ctx : Ctx} {kind : EffectKind} {guard : Guard}
    (hg : rs.holds s ctx guard = true) :
    exec rs s ctx { op := .applyEffect kind .target, guard } =
      s.giveEffect ctx.target kind ctx.source
        (if kind.lingers then none else ctx.facts.level) := by
  simp only [exec, hg, Bool.true_eq_false, ↓reduceIte]

/-- A kind with no conditions or bars installs without wards or incidental
Incapacitated cleanup. Its target need not be the caster. -/
theorem plain_target_installation {s : State} {target source : CreatureId}
    {kind : EffectKind} {level : Option Nat}
    (hc : kind.conditions = []) (hb : kind.bars = []) :
    s.giveEffect target kind source level =
      s.updateCreature target (·.gainEffect kind source
        (kind.expiry.clock source target) (s.owns kind source target) level) := by
  have hi (c : Creature) : kind.incapacitates c = false := by
    simp [EffectKind.incapacitates, Counter.incapacitated, EffectKind.barsOn,
      EffectKind.tagsOn, hc, hb]
  have hn : ((s.updateCreature target (·.gainEffect kind source
      (kind.expiry.clock source target) (s.owns kind source target) level)).creature?
        target).any kind.incapacitates = false := by
    cases (s.updateCreature target (·.gainEffect kind source
      (kind.expiry.clock source target) (s.owns kind source target) level)).creature?
        target with
    | none => rfl
    | some d => exact hi d
  have hw : s.warded target kind source = false := by simp [State.warded, hc]
  unfold State.giveEffect
  rw [hw]
  simp only [Bool.false_eq_true, ↓reduceIte]
  rw [hn]
  rfl

/-- An enabled plain Concentration effect can restore the model's
`concentrates` predicate immediately after cleanup. This describes current
instructions, rather than asserting that this is a lawful new casting. -/
theorem loss_does_not_remember_cast_lifetime {rs : RuleSet} {s : State}
    {ctx : Ctx} {kind : EffectKind} {guard : Guard} {d : Creature}
    (hd : s.creature? ctx.target = some d)
    (hs : s.leaves ctx.source ctx.target d = false)
    (hc : kind.conditions = []) (hb : kind.bars = [])
    (hk : kind.concentration = true)
    (hg : rs.holds (s.dropConcentration ctx.source) ctx guard = true) :
    let ended := s.dropConcentration ctx.source
    let installed := exec rs ended ctx { op := .applyEffect kind .target, guard }
    ended.concentrates ctx.source = false ∧
      installed.concentrates ctx.source = true ∧
      installed.stack = s.stack := by
  dsimp only
  let ended := s.dropConcentration ctx.source
  let target := { d with effects := s.release ctx.source d.effects }
  have hd' : ended.creature? ctx.target = some target := by
    simp [ended, target, State.dropConcentration_creature?, hd, hs]
  have he := effect_executes_current_installation (kind := kind) hg
  rw [plain_target_installation hc hb] at he
  have hr := State.updateCreature_read hd'
    (·.gainEffect kind ctx.source (kind.expiry.clock ctx.source ctx.target)
      (ended.owns kind ctx.source ctx.target) (if kind.lingers then none else ctx.facts.level))
  refine ⟨Concentration.not_concentrates_drop, ?_, ?_⟩
  · rw [he, Concentration.concentrates_iff]
    let fresh : EffectInstance :=
      { kind, source := ctx.source,
        turnsLeft := kind.expiry.turns (ended.owns kind ctx.source ctx.target),
        clock := kind.expiry.clock ctx.source ctx.target,
        level := if kind.lingers then none else ctx.facts.level }
    refine ⟨ctx.target, _, hr, fresh, ?_, hk, rfl⟩
    exact gainEffect_mem kind ctx.source (kind.expiry.clock ctx.source ctx.target)
      target (ended.owns kind ctx.source ctx.target)
      (if kind.lingers then none else ctx.facts.level)
  · rw [he]; rfl

/-- Cleanup removes every existing Bane from this caster and keeps the exact
pending frames. It provides no guarantee about later instructions. -/
theorem loss_clears_bane_keeps_pending {s : State} {source target : CreatureId}
    {d : Creature}
    (hd : (s.dropConcentration source).creature? target = some d) :
    (∀ e ∈ d.effects, e.kind = Bane.effect → e.source ≠ source) ∧
      (s.dropConcentration source).stack = s.stack :=
  ⟨Bane.ends_on_all_targets hd, rfl⟩

/-- A failed Bane save enables its current installation, even in a state that
has already lost Concentration. The instruction itself spends nothing. -/
theorem bane_failure_executes_current_installation {rs : RuleSet} {s : State}
    {ctx : Ctx} (hs : ctx.saved = some false) :
    exec rs s ctx Bane.curseStep =
      s.updateCreature ctx.target (·.gainEffect Bane.effect ctx.source
        ctx.source false ctx.facts.level) := by
  rw [show exec rs s ctx Bane.curseStep =
      s.giveEffect ctx.target Bane.effect ctx.source ctx.facts.level by
    simp [Bane.curseStep, exec, RuleSet.holds, hs, Bane.effect]]
  rw [plain_target_installation (by rfl) (by rfl)]
  rfl

/-- A successful first save installs nothing, so an absent effect at that
point cannot distinguish a live casting from an ended one. -/
theorem bane_success_skips_curse {rs : RuleSet} {s : State} {ctx : Ctx}
    (hs : ctx.saved = some true) : exec rs s ctx Bane.curseStep = s := by
  simp [Bane.curseStep, exec, RuleSet.holds, hs]

/-- The automatic target step does not repay the cast, whether source and
target coincide or not. The pending frame stack is preserved too. -/
theorem bane_failure_has_no_additional_payment {rs : RuleSet} {s : State}
    {ctx : Ctx} {c : Creature} (hs : ctx.saved = some false)
    (hc : s.creature? ctx.source = some c) :
    let installed := exec rs s ctx Bane.curseStep
    ((installed.creature? ctx.source).map (·.budget) = some c.budget) ∧
      ((installed.creature? ctx.source).map (·.resources) = some c.resources) ∧
      ((installed.creature? ctx.source).map (·.marks) = some c.marks) ∧
      installed.stack = s.stack := by
  rw [bane_failure_executes_current_installation hs]
  dsimp only
  by_cases hst : ctx.source = ctx.target
  · rw [← hst, State.updateCreature_read hc]
    exact ⟨rfl, rfl, rfl, rfl⟩
  · rw [State.updateCreature_ne _ _ _ hst, hc]
    exact ⟨rfl, rfl, rfl, rfl⟩

#print axioms effect_executes_current_installation
#print axioms plain_target_installation
#print axioms loss_does_not_remember_cast_lifetime
#print axioms loss_clears_bane_keeps_pending
#print axioms bane_failure_executes_current_installation
#print axioms bane_success_skips_curse
#print axioms bane_failure_has_no_additional_payment

end Dnd.TargetLifetimeLaw
