import Dnd.Features.Basic

/-! # Ape, a stat block with an attack that has to recharge -/

namespace Dnd.Ape

def feature : Feature := ⟨300⟩

def fist : Weapon where
  diceCount := 1
  diceSides := 4
  ability := .str
  damageType := .bludgeoning
  toHit := some 5
  flat := some 3

def rock : Weapon := { fist with diceCount := 2, diceSides := 6, tags := [.ranged], limited := true }

/-- SRD "Ape", "Rock (Recharge 6)". -/
def recharge : Mark := { id := 300, scope := .recharge 6 }

/-- SRD "Ape": "The ape makes two Fist attacks." Attack 0 is the fist. -/
def passive : Passive := { feature, multiattack := [[0], [0]] }

def grant (c : Creature) : Creature :=
  { (c.learn feature).learn Basic.statBlock with weapon := fist, moreAttacks := [rock] }

def module : Module where
  rules :=
    { actions := Basic.named 300 0 ++ Basic.named 302 1 (limits := [recharge]), passives := [passive] }
  verbs := [("fist", .action ⟨300⟩), ("fist-again", .action ⟨301⟩), ("rock", .action ⟨302⟩)]
  grants := [("ape", grant)]

end Dnd.Ape
