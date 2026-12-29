import Dnd.Features.Basic
import Dnd.Features.Dodge

/-! # Reckless Attack (Barbarian) -/

namespace Dnd.Reckless

/-- On the sheet of a level 2 Barbarian. -/
def feature : Feature := ⟨40⟩

/-- SRD "Reckless Attack": Advantage on your attack rolls, and attack rolls
against you have Advantage, until the start of your next turn. A `Contribution`
cannot name an ability, so the first half covers every attack roll of the bearer,
not only those using Strength. -/
def effect : EffectKind where
  id := ⟨40⟩
  contribution := { attackModes := { adv := 1 }, defenseModes := { adv := 1 } }
  expiry := .startOfSource 1

/-- An Attack action taken recklessly: the effect starts before the first roll. -/
def action : ActionSpec :=
  { Basic.attack with
    id := ⟨40⟩
    requires := [.hasFeature feature]
    body := { op := .applyEffect effect .source } :: Basic.attack.body }

/-- The sheet gets the feature only if its weapon uses Strength. -/
def grant (c : Creature) : Creature :=
  if c.weapon.ability = .str then c.learn feature else c

def module : Module where
  rules := { actions := [action], effects := [effect] }
  verbs := [("reckless-attack", .action action.id)]
  grants := [("reckless-attack", grant)]

variable {rs : RuleSet} {s : State} {c d : Creature} {e : EffectInstance}

/-! ## What it does, whatever else is in effect -/

/-- It is no spell and nobody else can give it, so it counts whenever it lies there. -/
theorem counts (he : e ∈ c.effects) (hk : e.kind = effect) : e ∈ c.counting :=
  Creature.counts_always he (by rw [hk]; rfl) (by rw [hk]; rfl)

/-- A reckless attacker never has Disadvantage from the sum alone: with no source
of Disadvantage on either side, the roll has Advantage. -/
theorem attacks_favoured (he : e ∈ c.effects) (hk : e.kind = effect) :
    rs.attackMode c d ≠ .disadvantage ∧
      ((rs.contribution c).attackModes.dis + (rs.contribution d).defenseModes.dis = 0 →
        rs.attackMode c d = .advantage) :=
  attackMode_favoured (.inl ⟨e, counts he hk, by rw [hk]; change 0 < 1; decide⟩)

/-- The same for attacks against a reckless creature. -/
theorem attackers_favoured (he : e ∈ d.effects) (hk : e.kind = effect) :
    rs.attackMode c d ≠ .disadvantage ∧
      ((rs.contribution c).attackModes.dis + (rs.contribution d).defenseModes.dis = 0 →
        rs.attackMode c d = .advantage) :=
  attackMode_favoured (.inr ⟨e, counts he hk, by rw [hk]; change 0 < 1; decide⟩)

/-- Reckless against available Dodge benefits is a normal roll, whatever other sources there are. -/
theorem reckless_vs_dodger {m : Modes} {e' : EffectInstance} (he : e ∈ c.effects) (hk : e.kind = effect)
    (he' : e' ∈ d.effects) (hk' : e'.kind = Dodge.effect) (hb : Dodge.benefits d = true) : rs.attackMode c d m = .normal :=
  attackMode_cancels (.inl ⟨e, counts he hk, by rw [hk]; change 0 < 1; decide⟩) (.inr ⟨e', Dodge.counts he' hk', by rw [hk', Dodge.available d hb]; decide⟩)

/-- Anyone attacking a creature that is both reckless and benefiting from Dodge rolls normally. -/
theorem vs_reckless_dodger {e' : EffectInstance} (he : e ∈ d.effects) (hk : e.kind = effect)
    (he' : e' ∈ d.effects) (hk' : e'.kind = Dodge.effect) (hb : Dodge.benefits d = true) : rs.attackMode c d m = .normal :=
  attackMode_cancels (.inr ⟨e, counts he hk, by rw [hk]; change 0 < 1; decide⟩) (.inr ⟨e', Dodge.counts he' hk', by rw [hk', Dodge.available d hb]; decide⟩)

/-- Making or suffering attacks, damage and 0 Hit Points do not end it. -/
theorem survives_events (he : e ∈ c.effects) (hk : e.kind = effect) (m : Moment) :
    e ∈ (c.endOn m).effects := by
  cases m <;> simp [Creature.endOn, he, hk, effect]

/-- A sheet whose weapon does not use Strength gains nothing. -/
theorem grant_needs_strength (h : c.weapon.ability ≠ .str) : grant c = c := ite_eq_right h

/-- It is the Attack action: it spends one action, as `Basic.attack` does. -/
theorem costs_the_action (h : c.lacks action.cost = none) :
    (c.pay action.cost).budget.actions + 1 = c.budget.actions ∧
      (c.pay action.cost).budget.bonusActions = c.budget.bonusActions := by
  have := pay_exact h
  exact ⟨this.1, this.2.1⟩

end Dnd.Reckless
