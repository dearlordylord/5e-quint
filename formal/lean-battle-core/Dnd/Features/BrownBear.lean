import Dnd.Features.Basic

/-! # Brown Bear, a stat block with a Multiattack

Two attacks of the stat block, one of which does more on a hit, and the action that makes both. -/

namespace Dnd.BrownBear

def feature : Feature := ⟨190⟩

def bite : Weapon where
  diceCount := 1
  diceSides := 8
  ability := .str
  damageType := .piercing
  toHit := some 5
  flat := some 3

def claw : Weapon := { bite with diceSides := 4, damageType := .slashing }

/-- SRD "Brown Bear": "If the target is a Large or smaller creature, it has the Prone condition." -/
def knockDown : ReactionSpec :=
  Basic.onHit 190 feature 1 [{ op := .applyEffect prone .target }] (sizes := some .large)

/-- SRD "Brown Bear": "The bear makes one Bite attack and one Claw attack." Attack 0 is the bite. -/
def passive : Passive := { feature, multiattack := [[0], [1]] }

/-- The part of the stat block that attacks need. -/
def grant (c : Creature) : Creature :=
  { (c.learn feature).learn Basic.statBlock with weapon := bite, moreAttacks := [claw] }

def module : Module where
  rules := { actions := Basic.named 190 0 ++ Basic.named 192 1, reactions := [knockDown], passives := [passive] }
  verbs := [("bite", .action ⟨190⟩), ("bite-again", .action ⟨191⟩), ("claw", .action ⟨192⟩),
    ("claw-again", .action ⟨193⟩)]
  grants := [("brown-bear", grant)]

end Dnd.BrownBear
