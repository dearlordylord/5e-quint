import Dnd.Features.Basic

/-! # Adult Red Dragon: a breath weapon that has to recharge -/

namespace Dnd.AdultRedDragon

def feature : Feature := ⟨310⟩

def rend : Weapon where
  diceCount := 1
  diceSides := 10
  ability := .str
  damageType := .slashing
  toHit := some 14
  flat := some 8
  riders := [{ dice := .dice (.flat 2) 4, type := .fixed .fire }]

/-- SRD "Adult Red Dragon", "Fire Breath (Recharge 5–6)": DC 21, each creature in a Cone. -/
def fireBreath : ActionSpec where
  id := ⟨312⟩
  magic := .mundane
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, marks := [{ id := 312, scope := .recharge 5 }] }
  targeting := .creatures 20 (others := true)
  shared := [{ dice := .dice (.flat 17) 6, type := .fixed .fire }]
  body := [{ op := .saveDamage .dex (.flat 21) }]

/-- "The dragon makes three Rend attacks." -/
def passive : Passive := { feature, multiattack := [[0], [0], [0]] }

def grant (c : Creature) : Creature :=
  { (c.learn feature).learn Basic.statBlock with weapon := rend, immunities := [.fire] }

def module : Module where
  rules := { actions := Basic.named 310 0 ++ [fireBreath], passives := [passive] }
  verbs := [("rend", .action ⟨310⟩), ("rend-again", .action ⟨311⟩), ("fire-breath", .action fireBreath.id)]
  grants := [("adult-red-dragon", grant)]

end Dnd.AdultRedDragon
