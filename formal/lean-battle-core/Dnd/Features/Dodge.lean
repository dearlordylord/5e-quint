import Dnd.Module

/-! # Dodge -/

namespace Dnd.Dodge

/-- SRD "Dodge [Action]": until the start of your next turn, attack rolls against
you have Disadvantage and you make Dexterity saves with Advantage. The benefits
are unavailable if you are Incapacitated or your Speed is 0. Whether you see the attacker is not modelled. -/
def effect : EffectKind where
  id := ⟨10⟩
  contribution :=
    { defenseModes := { dis := 1 }, saveModes := { PerAbility.all {} with dex := { adv := 1 } } }
  contributionRequires := [.withoutCondition .incapacitated, .positiveSpeed .walk]
  expiry := .startOfSource 1
  endsOn := [.downed, .incapacitated]

def action : ActionSpec where
  id := ⟨10⟩
  magic := .mundane
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .applyEffect effect .source }]

def module : Module where
  rules := { actions := [action], effects := [effect] }
  verbs := [("dodge", .action action.id)]

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {c d : Creature} {e : EffectInstance}

/-- Its membership is independent of whether its benefits are available. -/
theorem counts (he : e ∈ d.effects) (hk : e.kind = effect) : e ∈ d.counting :=
  Creature.counts_always he (by rw [hk]; rfl) (by rw [hk]; rfl)

theorem benefits_eq (c : Creature) : effect.benefits c = benefits c := by
  simp [EffectKind.benefits, ContributionRequirement.holds, effect, benefits]

/-- An unavailable Dodge adds neither attack-roll Disadvantage nor Dexterity-save Advantage. -/
theorem unavailable (c : Creature) (h : benefits c = false) : effect.ownContribution c = {} := by
  simp [EffectKind.ownContribution, benefits_eq, h]

theorem unavailable_at_zero (c : Creature) (h : c.effectiveSpeed .walk = 0) : benefits c = false := by
  simp [benefits, h]

theorem unavailable_incapacitated (c : Creature) (h : c.has .incapacitated = true) : benefits c = false := by
  simp [benefits, h]

/-- Spending movement changes the budget, not the Speed that determines Dodge's benefits. -/
theorem benefits_budget (c : Creature) (b : TurnBudget) : benefits { c with budget := b } = benefits c := rfl

/-- Keeping the Dodge effect in the list adds nothing while its benefits are unavailable. -/
theorem unavailable_share (c : Creature) (e : EffectInstance) (hk : e.kind = effect)
    (h : benefits c = false) : e.share c = {} := by
  simp only [EffectInstance.share, hk, unavailable c h]
  split <;> rfl

/-- An available Dodge contributes both benefits through the same gate. -/
theorem available (c : Creature) (h : benefits c = true) : effect.ownContribution c = effect.contribution := by
  simp [EffectKind.ownContribution, benefits_eq, h]

/-- Attacks against a dodger with available benefits never have Advantage, and have Disadvantage unless
something grants Advantage. -/
theorem attackers_hampered (he : e ∈ d.effects) (hk : e.kind = effect) (hb : benefits d = true) :
    rs.attackMode c d ≠ .advantage ∧
      ((rs.contribution c).attackModes.adv + (rs.contribution d).defenseModes.adv = 0 →
        rs.attackMode c d = .disadvantage) :=
  attackMode_hampered (counts he hk) (by rw [hk, available d hb]; decide)

end Dnd.Dodge
