import Dnd.Features.HitChoices

/-!
# Adult White Dragon: Recharge, legendary actions and Legendary Resistance on one sheet
-/

namespace Dnd.AdultWhiteDragon

def feature : Feature := ⟨350⟩

def rend : Weapon where
  diceCount := 2
  diceSides := 6
  ability := .str
  damageType := .slashing
  toHit := some 11
  flat := some 6
  riders := [{ dice := .dice (.flat 1) 8, type := .fixed .cold }]

/-- SRD "Cold Breath (Recharge 5–6)": DC 19, 12d8 Cold, half on a success. -/
def coldBreath : ActionSpec where
  id := ⟨352⟩
  magic := .mundane
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, marks := [{ id := 352, scope := .recharge 5 }] }
  targeting := .creatures 20 (others := true)
  shared := [{ dice := .dice (.flat 12) 8, type := .fixed .cold }]
  body := [{ op := .saveDamage .con (.flat 19) }]

/-- "The target's Speed is 0 until the end of the target's next turn." -/
def frozen : EffectKind where
  id := ⟨353⟩
  bars := [.movement]
  expiry := .endOfBearer 1

/-- SRD "Freezing Burst": a legendary action, DC 14, 2d6 Cold and no Speed. "The dragon can't take this
action again until the start of its next turn." -/
def freezingBurst : ActionSpec where
  id := ⟨353⟩
  magic := .mundane
  requires := [.hasFeature feature, .othersTurn]
  cost := { budget := { legendary := 1 }, marks := [{ id := 353, scope := .round }] }
  targeting := .creatures 20
  shared := [{ dice := .dice (.flat 2) 6, type := .fixed .cold }]
  body :=
    [{ op := .saveDamage .con (.flat 14) (half := false) }, { op := .applyEffect frozen .target, guard := .notSaved }]

/-- "The dragon makes three Rend attacks." -/
def passive : Passive := { feature, multiattack := [[0], [0], [0]] }

def grant (c : Creature) : Creature :=
  ({ (c.learn feature).learn Basic.statBlock with
      weapon := rend, immunities := [.cold], speed := 8, speeds := [(.burrow, 6), (.fly, 16), (.swim, 8)]
      skills := [(.perception, 11), (.stealth, 5)] }.learn
    ⟨347⟩ (some (⟨347⟩, 3))).legend 3

def module : Module where
  rules :=
    -- SRD "Pounce": it moves, which the caller sees to, "and it makes one Rend attack".
    { actions := Basic.named 350 0 ++ [coldBreath, freezingBurst, Basic.legendary 354 0]
      effects := [frozen]
      passives := [passive] }
  verbs := [("rend", .action ⟨350⟩), ("rend-again", .action ⟨351⟩), ("cold-breath", .action coldBreath.id),
    ("freezing-burst", .legend freezingBurst.id), ("pounce", .legend ⟨354⟩)]
  grants := [("adult-white-dragon", grant)]

/-- A legendary action that could be taken in one's own turn is refused. -/
example : ¬ ActionSpec.WF { freezingBurst with «requires» := [.hasFeature feature] } := by decide

end Dnd.AdultWhiteDragon
