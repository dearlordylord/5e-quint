import Dnd.Module

/-! # Burning Hands and Fireball -/

namespace Dnd.Fireball

def handsFeature : Feature := ⟨160⟩
def fireballFeature : Feature := ⟨161⟩

/-- Every creature in the area makes a Dexterity save against one shared Fire damage roll:
all of it on a failure, half on a success. The player names the creatures in the area, at
most 20, the caster included if it stands there. The caster is a Wizard. -/
def burst (id : Nat) (f : Feature) (level count : Nat) : ActionSpec where
  id := ⟨id⟩
  magic := .spell level
  requires := [.hasFeature f]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot level, 1) }
  targeting := .creatures 20 (dying := true)
  shared := [{ dice := .dice (.flat count) 6, type := .fixed .fire }]
  body := [{ op := .saveDamage .dex (.spell .int) }]

/-- SRD "Burning Hands": 3d6 for a level 1 slot. -/
def burningHands : ActionSpec := burst 160 handsFeature 1 3
/-- SRD "Fireball": 8d6 for a level 3 slot. -/
def fireball : ActionSpec := burst 161 fireballFeature 3 8

def module : Module where
  rules := { actions := [burningHands, fireball] }
  verbs := [("burning-hands", .action burningHands.id), ("fireball", .action fireball.id)]
  grants := [("burning-hands", Creature.learn handsFeature (some (.spellSlot1, 2))),
    ("fireball", Creature.learn fireballFeature (some (.spellSlot3, 1)))]

/-- `saveDamage` without a shared roll is refused, and so is a second one after it. -/
example : ¬ { burningHands with shared := [] }.WF := by decide
example : ¬ { burningHands with body := burningHands.body ++ burningHands.body }.WF := by decide

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {s : State} {a : CreatureId} {c : Creature} {ts : List CreatureId} {n : Nat}

end Dnd.Fireball
