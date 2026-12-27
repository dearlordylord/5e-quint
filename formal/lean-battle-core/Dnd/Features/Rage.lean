import Dnd.Module

/-! # Rage -/

namespace Dnd.Rage

def feature : Feature := ⟨130⟩
def uses : Resource := ⟨130⟩

/-- SRD "Rage": Resistance to Bludgeoning, Piercing and Slashing, +2 damage with
Strength attacks (levels 1 to 8), Advantage on Strength saves. It lasts until the end
of your next turn. An attack roll against an enemy, or a save forced on one, extends
it if made on your own turn.

Advantage on Strength checks and no spells while it lasts. Whoever cannot cast starts no Concentration.
Not modelled: Heavy armor, and the limit of 10 minutes. -/
def effect : EffectKind where
  id := ⟨130⟩
  contribution :=
    { strike := { bonus := { PerAbility.all 0 with str := 2 } }
      saveModes := { PerAbility.all {} with str := { adv := 1 } }
      checkModes := { PerAbility.all {} with str := { adv := 1 } } }
  bars := [.casting]
  resistances := [.bludgeoning, .piercing, .slashing]
  expiry := .endOfSource 1
  endsOn := [.downed, .incapacitated]
  renewsOn := [.engages]

/-- Entering a Rage ends Concentration: "You can't maintain Concentration". -/
def enter : ActionSpec where
  id := ⟨130⟩
  magic := .mundane
  requires := [.hasFeature feature, .lacksEffect effect.id]
  cost := { budget := { bonusActions := 1 }, resource := some (uses, 1) }
  targeting := .self
  body := [{ op := .endConcentration .source }, { op := .applyEffect effect .source }]

/-- "Take a Bonus Action to extend your Rage." -/
def extend : ActionSpec where
  id := ⟨131⟩
  magic := .mundane
  requires := [.hasEffect effect.id]
  cost := { budget := { bonusActions := 1 } }
  targeting := .self
  body := [{ op := .applyEffect effect .source }]

def module : Module where
  rules := { actions := [enter, extend], effects := [effect] }
  verbs := [("rage", .action enter.id), ("extend-rage", .action extend.id)]
  grants := [("rage", Creature.learn feature (some (uses, 2)))]

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d : Creature} {e : EffectInstance}

/-- A raging creature takes half the weapon damage, also if it had Resistance before. -/
theorem halves (he : e ∈ d.effects) (hk : e.kind = effect) (n : Nat) {t : DamageType}
    (ht : t ∈ effect.resistances) (hi : d.immuneTo t = false) (hv : t ∉ d.vulnerabilities) :
    adjustDamage d n t = n / 2 :=
  adjustDamage_resistant hi (by
    simp only [Creature.resistsTo, Bool.or_eq_true, List.any_eq_true, List.contains_iff_mem]
    exact .inl (.inr ⟨e, he, hk ▸ ht⟩)) hv

/-- Attacking an enemy on your own turn extends the Rage. On another creature's turn,
or against an ally, it does not. -/
theorem extended_iff (he : e ∈ c.effects) (hk : e.kind = effect) (hcl : e.clock = e.source) {a : Option CreatureId}
    (hlow : e.turnsLeft < 2) :
    { e with turnsLeft := 2 } ∈ (c.engage a d).effects ∧ e ∉ (c.engage a d).effects ∨
      e ∈ (c.engage a d).effects ∧ ¬ (c.team ≠ d.team ∧ a = some e.source) := by
  have hr : Moment.engages ∈ e.kind.renewsOn := by rw [hk]; decide
  have h2 : e.kind.expiry.turns true = 2 := by rw [hk]; rfl
  by_cases h : c.team ≠ d.team ∧ a = some e.source
  · refine .inl ⟨engage_renews.mpr ⟨e, he, by simp [h, hr, h2, hcl]⟩, fun hm => ?_⟩
    obtain ⟨e₀, _, h₀⟩ := engage_renews.mp hm
    grind
  · exact .inr ⟨engage_renews.mpr ⟨e, he, by grind⟩, h⟩

end Dnd.Rage
