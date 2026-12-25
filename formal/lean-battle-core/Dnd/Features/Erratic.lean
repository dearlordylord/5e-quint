import Dnd.Features.Basic

/-! # Creatures that do not do what they want

What a die says a creature does in its turn, as in SRD "Confusion" and the Gibbering of a mouther. In which direction it moves and
whom it attacks is for the table: the caller plays it. These effects keep it from doing anything else, until its turn ends. -/

namespace Dnd.Erratic

/-- "Doesn't move or take actions." -/
def still : EffectKind where
  id := ⟨195⟩
  expiry := .endOfTurn
  bars := [.action, .bonusAction, .movement]

/-- "Doesn't take an action and uses all its movement to move", in a random direction. -/
def wanders : EffectKind where
  id := ⟨196⟩
  expiry := .endOfTurn
  bars := [.action, .bonusAction]

/-- "Doesn't move, and makes one melee attack against a random creature within its reach. If none are, it does nothing." -/
def lashes : EffectKind where
  id := ⟨197⟩
  expiry := .endOfTurn
  bars := [.action, .bonusAction, .movement]

def lashOut : ActionSpec where
  id := ⟨195⟩
  magic := .mundane
  requires := [.hasEffect lashes.id]
  cost := { budget := { extras := 1 }, marks := [{ id := 195 }] }
  targeting := .creatures 1 (others := true)
  melee := true
  body := Basic.weaponHit

/-- A die, and what comes of its numbers. -/
def behaves (sides : Nat) (first : Guard) (table : List (Nat × Nat × EffectKind)) : List Instr :=
  { op := .roll sides, guard := first } :: table.map fun (lo, hi, k) => { op := .applyEffect k .target, guard := .rolled lo hi }

def module : Module where
  rules := { actions := [lashOut], effects := [still, wanders, lashes] }
  verbs := [("lash-out", .action lashOut.id)]

end Dnd.Erratic
