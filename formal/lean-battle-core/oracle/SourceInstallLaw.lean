import Dnd.Laws

/-!
The optional source effect belongs to successful casting, before the target
frames are constructed. The laws below concern that bounded installation;
an arbitrary later body or response can still contain `applyEffect`.
-/

namespace Dnd.SourceInstallLaw

/-- Existing authored actions gain no source-shape obligation when the field
is absent. -/
theorem default_source_shape {spec : ActionSpec} (he : spec.sourceEffect = none) :
    spec.sourceWF := by
  simp only [ActionSpec.sourceWF, he]

/-- The bounded supported shape is exactly the authored well-formedness
contract. Other source lifetimes and condition cleanup are not approximated. -/
theorem source_shape_contract {spec : ActionSpec} {kind : EffectKind}
    (he : spec.sourceEffect = some kind) :
    spec.sourceWF ↔
      spec.magic.casts = true ∧ kind.conditions = [] ∧ kind.bars = [] ∧
      kind.lingers = false ∧ kind.during = none ∧ kind.pins = [] ∧
      kind.tethered = false ∧ kind.clinging = false ∧
      (kind.concentration = true → spec.concentration = true) := by
  simp only [ActionSpec.sourceWF, he]

/-- One successful `perform` pays its later price once, installs synchronously,
and constructs every announcement and shared frame from that resulting state.
There is no installation frame that a later recipient could replay. -/
theorem paid_cast_installs_before_frames {rs : RuleSet} {s : State}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    (hp : (s.creature? a).any (·.lacks spec.later == none) = true) :
    perform rs s a spec targets facts =
      let paid := s.updateCreature a (Creature.pay spec.later)
      let installed := paid.installSourceEffect a spec facts
      { installed with stack := actionFrames rs installed a spec targets facts } := by
  simp only [perform, hp, ↓reduceIte]

/-- Omitting the field preserves the complete previous successful equation,
including the state from which announcements are chosen. -/
theorem default_perform_transparent {rs : RuleSet} {s : State}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    (he : spec.sourceEffect = none) :
    perform rs s a spec targets facts =
      if (s.creature? a).any (·.lacks spec.later == none) then
        let paid := s.updateCreature a (Creature.pay spec.later)
        { paid with stack := actionFrames rs paid a spec targets facts }
      else { s with stack := [] } := by
  simp only [perform, State.installSourceEffect, he]

/-- Installation is synchronous state work. It preserves the entire waiting
stack and introduces no target, question, response, or extra payment frame. -/
theorem installation_keeps_stack (s : State) (a : CreatureId)
    (spec : ActionSpec) (facts : Facts) :
    (s.installSourceEffect a spec facts).stack = s.stack := by
  cases he : spec.sourceEffect with
  | none => simp only [State.installSourceEffect, he]
  | some kind =>
    simp only [State.installSourceEffect, he]
    split <;> rfl

/-- Arbitrary authored source identities use the same installation operation.
For a living caster that is not Incapacitated, it is one existing `gainEffect`
with the actual facts, expiry clock and turn ownership. -/
theorem installation_uses_authored_kind {s : State} {a : CreatureId}
    {spec : ActionSpec} {facts : Facts} {kind : EffectKind} {c : Creature}
    (he : spec.sourceEffect = some kind) (hc : s.creature? a = some c)
    (hl : c.life = .alive) (hi : c.has .incapacitated = false) :
    (s.installSourceEffect a spec facts).creature? a =
      some (c.gainEffect kind a (kind.expiry.clock a a) (s.owns kind a a) facts.level) := by
  simp only [State.installSourceEffect, he, hc, Option.any_some, hl, beq_self_eq_true,
    hi, Bool.not_false, Bool.true_and, Bool.not_true, Bool.and_false]
  exact State.updateCreature_read hc _

/-- Stamping uses the casting's level, rather than a spell identity or a
hardcoded level. The effect retains its authored expiry and caster identity. -/
theorem installation_stamps_cast_facts {s : State} {a : CreatureId}
    {spec : ActionSpec} {raw : Facts} {kind : EffectKind} {c : Creature}
    (he : spec.sourceEffect = some kind) (hc : s.creature? a = some c)
    (hl : c.life = .alive) (hi : c.has .incapacitated = false) :
    (((s.installSourceEffect a spec (spec.told raw)).creature? a).map
      (·.effects.head?)) =
        some (some
          { kind := kind, source := a,
            turnsLeft := kind.expiry.turns (s.owns kind a a),
            clock := kind.expiry.clock a a, level := spec.magic.level }) := by
  rw [installation_uses_authored_kind he hc hl hi]
  rfl

/-- Installation itself spends no counters, resource uses or marks. The
separate successful `perform` equation owns the one later payment. -/
theorem installation_has_no_additional_payment {s : State} {a : CreatureId}
    {spec : ActionSpec} {facts : Facts} {kind : EffectKind} {c : Creature}
    (he : spec.sourceEffect = some kind) (hc : s.creature? a = some c)
    (hl : c.life = .alive) (hi : c.has .incapacitated = false) :
    ((s.installSourceEffect a spec facts).creature? a).map (·.budget) = some c.budget ∧
      ((s.installSourceEffect a spec facts).creature? a).map (·.resources) = some c.resources ∧
      ((s.installSourceEffect a spec facts).creature? a).map (·.marks) = some c.marks := by
  simp only [installation_uses_authored_kind he hc hl hi, Option.map_some]
  exact ⟨rfl, rfl, rfl⟩

/-- A caster that is currently down, dead, absent or Incapacitated cannot
install the Concentration source. This is current eligibility, not a history
of temporary loss and recovery during responses. -/
theorem ineligible_concentration_caster_skips_installation {s : State} {a : CreatureId}
    {spec : ActionSpec} {facts : Facts} {kind : EffectKind}
    (he : spec.sourceEffect = some kind) (hk : kind.concentration = true)
    (hl : (s.creature? a).any
      (fun c => c.life == .alive && !c.has .incapacitated) = false) :
    s.installSourceEffect a spec facts = s := by
  simp only [State.installSourceEffect, he, hk, hl, Bool.not_false, Bool.true_and,
    ↓reduceIte]

/-- When the Concentration guard refuses installation, the paid cast still
constructs the original initial target work. The guard is not cast cancellation. -/
theorem ineligible_caster_keeps_initial_work {rs : RuleSet} {s : State}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    {kind : EffectKind}
    (hp : (s.creature? a).any (·.lacks spec.later == none) = true)
    (he : spec.sourceEffect = some kind) (hk : kind.concentration = true)
    (hl : ((s.updateCreature a (Creature.pay spec.later)).creature? a).any
      (fun c => c.life == .alive && !c.has .incapacitated) = false) :
    perform rs s a spec targets facts =
      let paid := s.updateCreature a (Creature.pay spec.later)
      { paid with stack := actionFrames rs paid a spec targets facts } := by
  rw [paid_cast_installs_before_frames hp]
  simp only [ineligible_concentration_caster_skips_installation he hk hl]

/-- A cast whose later resource payment fails does not run installation or
construct target work. Its roster, including all existing effects, is intact. -/
theorem failed_payment_does_not_install {rs : RuleSet} {s : State}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    (hp : (s.creature? a).any (·.lacks spec.later == none) = false) :
    perform rs s a spec targets facts = { s with stack := [] } := by
  simp only [perform, hp, Bool.false_eq_true, ↓reduceIte]

/-- The actual cancellation instruction removes the interrupted cast before
`perform` can install its source effect. This includes the successful cancel
branch of Counterspell; any effects of earlier response instructions are
already in `s` and are not undone. -/
theorem cancellation_does_not_install {rs : RuleSet} {s : State}
    {ctx : Ctx} {g : Guard} {todo : List Instr}
    {a : CreatureId} {spec : ActionSpec} {targets : List CreatureId} {facts : Facts}
    (hg : rs.holds s ctx g = true) :
    unwind rs
      [.proc ctx ({ op := .cancel, guard := g } :: todo), .cast a spec targets facts] s =
        { s with stack := [] } := by
  rw [unwind_cancel hg]
  rfl

#print axioms paid_cast_installs_before_frames
#print axioms default_source_shape
#print axioms source_shape_contract
#print axioms default_perform_transparent
#print axioms installation_keeps_stack
#print axioms installation_uses_authored_kind
#print axioms installation_stamps_cast_facts
#print axioms installation_has_no_additional_payment
#print axioms ineligible_concentration_caster_skips_installation
#print axioms ineligible_caster_keeps_initial_work
#print axioms failed_payment_does_not_install
#print axioms cancellation_does_not_install

end Dnd.SourceInstallLaw
