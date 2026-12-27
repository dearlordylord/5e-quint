import Dnd.Features.Basic

/-! # Specter: an attack that lowers the Hit Point maximum -/

namespace Dnd.Specter

/-- SRD "Specter", "Life Drain": 2d6 Necrotic. "If the target is a creature, its Hit Point maximum
decreases by an amount equal to the damage taken." -/
def lifeDrain : Weapon where
  diceCount := 0
  diceSides := 1
  ability := .dex
  damageType := .necrotic
  toHit := some 4
  flat := some 0
  riders := [{ dice := .dice (.flat 2) 6, type := .fixed .necrotic, drains := true }]


def module : Module where
  rules := { actions := Basic.named 370 0 }
  verbs := [("life-drain", .action ⟨370⟩)]
  grants := [("specter", fun c => { c.learn Basic.statBlock with weapon := lifeDrain, speeds := [(.fly, 10)], hover := true })]

end Dnd.Specter
