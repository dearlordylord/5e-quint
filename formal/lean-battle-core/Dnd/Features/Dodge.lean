import Dnd.Module

/-! # Dodge -/

namespace Dnd.Dodge

/-- SRD "Dodge [Action]": until the start of your next turn, attack rolls against
you have Disadvantage and you make Dexterity saves with Advantage. The benefits
end if you are Incapacitated. Whether you see the attacker is not modelled. -/
def effect : EffectKind where
  id := ⟨10⟩
  contribution :=
    { defenseModes := { dis := 1 }, saveModes := { PerAbility.all {} with dex := { adv := 1 } } }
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

/-- It is no spell and nobody else can give it, so it counts whenever it lies there. -/
theorem counts (he : e ∈ d.effects) (hk : e.kind = effect) : e ∈ d.counting :=
  Creature.counts_always he (by rw [hk]; rfl) (by rw [hk]; rfl)

/-- Attacks against a dodger never have Advantage, and have Disadvantage unless
something grants Advantage. -/
theorem attackers_hampered (he : e ∈ d.effects) (hk : e.kind = effect) :
    rs.attackMode c d ≠ .advantage ∧
      ((rs.contribution c).attackModes.adv + (rs.contribution d).defenseModes.adv = 0 →
        rs.attackMode c d = .disadvantage) :=
  attackMode_hampered (counts he hk) (by rw [hk]; decide)

end Dnd.Dodge
