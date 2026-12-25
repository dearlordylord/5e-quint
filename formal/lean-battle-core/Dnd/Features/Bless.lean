import Dnd.Module
import Dnd.Features.Shield

/-! # Bless (spell) -/

namespace Dnd.Bless

/-- On the sheet of a caster who has Bless prepared. -/
def feature : Feature := ⟨30⟩

/-- SRD "Bless": +1d4 on attack rolls and saving throws, while the caster
concentrates, for at most 1 minute (10 of the caster's turns). -/
def effect : EffectKind where
  id := ⟨30⟩
  contribution := { attackDice := Span.plus 1 4, saveDice := Span.plus 1 4 }
  expiry := .startOfSource 10
  concentration := true
  perSource := true

/-- SRD "Bless": an action and a level 1 spell slot, up to three creatures. A
creature at 0 Hit Points that is not dead is still a creature. -/
def action : ActionSpec where
  id := ⟨30⟩
  magic := .spell 1
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot1, 1) }
  targeting := .creatures 3 (dying := true)
  concentration := true
  body := [{ op := .applyEffect effect .target }]

def module : Module where
  rules := { actions := [action], effects := [effect] }
  verbs := [("bless", .action action.id)]
  grants := [("bless", Creature.learn feature (some (.spellSlot1, 2)))]

/-! ## Casting it -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d : Creature} {e : EffectInstance}

/-- It costs one action and one level 1 slot. -/
theorem spent (h : c.lacks action.cost = none) :
    (c.pay action.cost).budget.actions + 1 = c.budget.actions ∧
      (c.pay action.cost).uses .spellSlot1 + 1 = c.uses .spellSlot1 :=
  ⟨(pay_exact h).1, (pay_exact h).2.2.2.2.2 _ _ rfl⟩

/-- One, two or three different creatures. -/
theorem up_to_three {a : CreatureId} {ts : List CreatureId} :
    action.targeting.resolve a ts = .ok ts ↔ ts ≠ [] ∧ ts.length ≤ 3 ∧ ts.Nodup := by
  simp only [action, Targeting.resolve]; split <;> simp_all

/-- Only a caster with Bless prepared may cast it. -/
theorem needs_feature {a : CreatureId} :
    action.requires.all (s.meets a c) = true ↔ feature ∈ c.features := by
  simp [action, State.meets]

/-- A dying creature is a legal target, a dead one is not. -/
theorem targets_life :
    action.targeting.admits .alive = true ∧ action.targeting.admits .dying = true ∧
      action.targeting.admits .dead = false := by decide

/-! ## The d4, whatever else is in effect -/

/-- With no other extra dice, the admitted totals are exactly 1 to 4. -/
theorem d4_only {mode : RollMode} {first : D20} {second : Option D20} {extra : Int} :
    (Need.d20 mode (({} : Span) + Span.plus 1 4)).reject (.d20 first second extra) = none ↔
      (mode = .normal ↔ second = none) ∧ 1 ≤ extra ∧ extra ≤ 4 :=
  d20_admitted_iff

/-! ## Meeting Shield -/

/-! ## When it ends -/

/-- Nobody is still blessed by `a`. -/
def NoneBlessedBy (s : State) (a : CreatureId) : Prop :=
  ∀ j c, s.creature? j = some c → ∀ e ∈ c.effects, e.kind = effect → e.source ≠ a

/-- Nothing that happens to the bearer uses Bless up: not its attack, not being
attacked, not damage, not dropping to 0 Hit Points. -/
theorem not_used_up (m : Moment) (he : e ∈ c.effects) (hk : e.kind = effect) :
    e ∈ (c.endOn m).effects := by
  refine List.mem_filter.mpr ⟨he, ?_⟩
  rw [hk]; cases m <;> simp [effect]

/-- So does any rule that makes the caster lose Concentration, such as a failed
Concentration save. -/
theorem ends_on_lost_concentration {of : Subject} {g : Guard} (h : rs.holds s ctx g = true) :
    NoneBlessedBy (exec rs s ctx { op := .endConcentration of, guard := g })
      (match of with | .source => ctx.source | .target => ctx.target) := by
  have : exec rs s ctx { op := .endConcentration of, guard := g } =
      s.lapse (match of with | .source => ctx.source | .target => ctx.target) := by
    cases of <;> simp [exec, h]
  rw [this]
  exact fun _ _ hj e he hk => lapse_clears hj e he (by rw [hk]; rfl)

end Dnd.Bless
