import Dnd.Features.Dodge
import Dnd.Features.Shield

/-! # Guiding Bolt (spell) -/

namespace Dnd.GuidingBolt

/-- On the sheet of a caster who has Guiding Bolt prepared. -/
def feature : Feature := ⟨80⟩

/-- SRD "Guiding Bolt": the next attack roll against the target before the end of
your next turn has Advantage. It is applied on your own turn, so "your next turn"
is the second end of turn counted. -/
def effect : EffectKind where
  id := ⟨80⟩
  contribution := { defenseModes := { adv := 1 } }
  expiry := .endOfSource 1
  endsOn := [.attacked]

/-- SRD "Guiding Bolt": an action and a level 1 slot, a ranged spell attack, 4d6
Radiant on a hit, and the mark. The caster is a Cleric, so the ability is Wisdom.
The mark comes before the damage in the body, so both are judged against the same
Armor Class, whatever a reaction to the damage does. -/
def action : ActionSpec where
  id := ⟨80⟩
  magic := .spell 1
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot1, 1) }
  targeting := .creatures 1
  body :=
    [{ op := .attackRoll (.spell .wis) },
     { op := .applyEffect effect .target, guard := .hit },
     { op := .damage [{ dice := .dice (.flat 4) 6, type := .fixed .radiant }], guard := .hit }]

def module : Module where
  rules := { actions := [action], effects := [effect] }
  verbs := [("guiding-bolt", .action action.id)]
  grants := [("guiding-bolt", Creature.learn feature (some (.spellSlot1, 2)))]

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d : Creature} {e : EffectInstance}

/-- One bolt, one target. -/
theorem one_target {a : CreatureId} {ts ts' : List CreatureId}
    (h : action.targeting.resolve a ts = .ok ts') : ts'.length = 1 := by
  simp only [action, Targeting.resolve] at h
  split at h
  · rename_i hc
    cases h
    have := List.length_pos_iff.mpr hc.1
    omega
  · cases h

/-- The action costs the Action and one level 1 slot. -/
theorem cast_spent (h : c.lacks action.cost = none) :
    (c.pay action.cost).budget.actions + 1 = c.budget.actions ∧
      (c.pay action.cost).uses .spellSlot1 + 1 = c.uses .spellSlot1 :=
  ⟨(pay_exact h).1, (pay_exact h).2.2.2.2.2 _ _ rfl⟩

/-- On a miss nothing after the attack roll happens: no mark, no damage dice. -/
theorem miss_does_nothing (hm : rs.outcomeOf s ctx = some .miss) (hs : ctx.facts.magic = action.magic) :
    runAuto rs ctx action.body.tail s = (s, ctx, []) := by
  have h : rs.holds s ctx .hit = false := by simp [RuleSet.holds, hm]
  have hz : ∀ c i, rs.grazes s ctx c i = false := fun c i => by simp [RuleSet.grazes, RuleSet.potent, hs, action]
  simp [action, runAuto, Ctx.skip, need_guarded, exec, h, hz]

/-! ## The mark -/

/-- Every attacker has Advantage against a marked creature unless something gives
Disadvantage, and never has Disadvantage. -/
theorem mark_gives_advantage (he : e ∈ d.counting) (hk : e.kind = effect) :
    rs.attackMode c d ≠ .disadvantage ∧
      ((rs.contribution c).attackModes.dis + (rs.contribution d).defenseModes.dis = 0 →
        rs.attackMode c d = .advantage) :=
  attackMode_favoured (.inr ⟨e, he, by rw [hk]; change 0 < 1; decide⟩)

/-- The next attack roll against the bearer, by anyone, hit or miss, removes the
mark. -/
theorem attack_consumes_mark {via : AttackVia} {g : Guard} {first : D20} {second : Option D20}
    {extra : Int} {x : Creature} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d)
    (hx : (resolve rs s ctx { op := .attackRoll via, guard := g }
      (.d20 first second extra)).1.creature? ctx.target = some x) :
    ∀ e ∈ x.effects, e.kind ≠ effect := by
  intro e he hk
  exact (attack_uses_up hc hd hx e he).1 rfl (by rw [hk]; decide)

/-! ## With Dodge and Shield -/

/-- Mark and available Dodge benefits on the target: every attacker rolls normally, whatever else is
in effect. -/
theorem mark_and_dodge_normal {e' : EffectInstance} (he : e ∈ d.counting) (hk : e.kind = effect)
    (he' : e' ∈ d.effects) (hk' : e'.kind = Dodge.effect) (hb : Dodge.benefits d = true) : rs.attackMode c d = .normal :=
  attackMode_cancels (.inr ⟨e, he, by rw [hk]; change 0 < 1; decide⟩) (.inr ⟨e', Dodge.counts he' hk', by rw [hk', Dodge.available d hb]; decide⟩)

end Dnd.GuidingBolt
