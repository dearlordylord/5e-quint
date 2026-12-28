import Dnd.Shape
import Dnd.Module

/-! # Taking the shape of a beast -/

namespace Dnd.Shapeshift

def feature : Feature := ⟨180⟩
def uses : Resource := ⟨180⟩

/-- SRD "Wolf", without its Pack Tactics and the Prone condition of its bite. -/
def wolf : Sheet where
  hp := 11
  maxHp := 11
  abilities := { str := 14, dex := 15, con := 12, int := 3, wis := 12, cha := 6 }
  armorClass := 12
  weapon := { diceCount := 1, diceSides := 6, ability := .dex, damageType := .piercing }

/-- A shape with Hit Points of its own, which gives way to the creature's own stat block at 0.
SRD 5.2.1 "Wild Shape" gives Temporary Hit Points instead; this is the rule of the monsters and
of earlier editions that needs a second stat block. Features and level stay, as there. -/
def shift : ActionSpec where
  id := ⟨180⟩
  magic := .mundane
  requires := [.hasFeature feature]
  cost := { budget := { bonusActions := 1 }, resource := some (uses, 1) }
  targeting := .self
  body := [{ op := .transform wolf }]

def back : ActionSpec where
  id := ⟨181⟩
  magic := .mundane
  requires := [.hasFeature feature]
  cost := { budget := { bonusActions := 1 } }
  targeting := .self
  body := [{ op := .revert }]

def module : Module where
  rules := { actions := [shift, back] }
  verbs := [("shift", .action shift.id), ("shift-back", .action back.id)]
  grants := [("shift", Creature.learn feature (some (uses, 2)))]

/-- A shape without Hit Points is refused. -/
example : ¬ { shift with body := [{ op := .transform { wolf with hp := 0 } }] }.WF := by decide

end Dnd.Shapeshift
