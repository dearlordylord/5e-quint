import Dnd.Module
import Dnd.Features.Basic
import Dnd.Features.Dodge

/-! # Healing Word (spell) -/

namespace Dnd.HealingWord

/-- On the sheet of a caster who has Healing Word prepared. -/
def feature : Feature := ⟨120⟩

/-- SRD "Healing Word": 2d4 plus the spellcasting ability modifier. The caster is
a Cleric, so the ability is Wisdom. -/
def healing : Op := .heal (.dice (.flat 2) 4) (.spell .wis)

/-- SRD "Healing Word": a Bonus Action and a level 1 slot, one creature. A
creature at 0 Hit Points may be chosen, a dead one may not. Range and sight are
not modelled. -/
def action : ActionSpec where
  id := ⟨120⟩
  magic := .spell 1
  requires := [.hasFeature feature]
  cost := { budget := { bonusActions := 1 }, resource := some (.spellSlot1, 1) }
  targeting := .creatures 1 (dying := true)
  body := [{ op := healing }]

def module : Module where
  rules := { actions := [action] }
  verbs := [("healing-word", .action action.id)]
  grants := [("healing-word", Creature.learn feature (some (.spellSlot1, 2)))]

/-! ## The healing -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d : Creature} {a t : CreatureId} {n : Nat}

/-- The Hit Points that a dice total gives this caster. -/
def amount (c : Creature) (n : Nat) : Nat := ((n : Int) + c.mod .wis).toNat

/-- A dying creature healed for a positive amount is alive. -/
theorem heal_revives (hw : d.WF) (hdy : d.life = .dying) (hpos : 0 < amount c n) :
    (heal d (amount c n)).life = .alive :=
  heal_alive hw (by simp [hdy]) hpos

/-- With a Wisdom modifier of at least −1 every admitted roll is positive. -/
theorem amount_pos (hm : -1 ≤ c.mod .wis) (hn : DiceTotal 2 4 {} n) :
    0 < amount c n := by
  have : 2 ≤ n := hn.1
  unfold amount; omega

/-- A dead creature gets no dice and no change, even if it dies after the casting
was accepted. -/
theorem dead_unchanged (hd : s.creature? ctx.target = some d) (ht : d.life = .dead) (k : Nat) :
    need rs s ctx { op := healing } = none ∧ heal d k = d := by
  exact ⟨need_dead hd ht rfl, heal_of_dead ht k⟩

end Dnd.HealingWord
