import Dnd.Roster
import Dnd.Module

/-! # Summoning a creature, and sending it away -/

namespace Dnd.Summon

def feature : Feature := ⟨170⟩
/-- Uses of the spell. The model has no slots of level 4. -/
def uses : Resource := ⟨170⟩

/-- The insect of SRD "Giant Insect" at its lowest level, simplified: one melee attack for 1d6
plus Dexterity, no web and no ranged attack. It disappears when it drops to 0 Hit Points. -/
def insect : Creature where
  team := .party
  type := .beast
  level := 7
  abilities := { str := 17, dex := 13, con := 15, int := 4, wis := 14, cha := 3 }
  maxHp := 30
  hp := 30
  armorClass := 15
  weapon := { diceCount := 1, diceSides := 6, ability := .dex, damageType := .poison }
  diesAtZero := true

/-- What keeps it here: the summoner's Concentration. -/
def bond : EffectKind where
  id := ⟨170⟩
  expiry := .never
  concentration := true

/-- SRD "Giant Insect": it acts right after the summoner's turn. The duration of 10 minutes
is longer than any battle. -/
def summon : ActionSpec where
  id := ⟨170⟩
  magic := .spell 4
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, resource := some (uses, 1) }
  targeting := .self
  concentration := true
  body := [{ op := .summon insect bond }]

/-- The SRD ends Concentration for free. Every action here has a price, so this is a Bonus
Action. -/
def dismiss : ActionSpec where
  id := ⟨171⟩
  magic := .mundane
  cost := { budget := { bonusActions := 1 } }
  targeting := .creatures 1 (others := true)
  body := [{ op := .dismiss }]

def module : Module where
  rules := { actions := [summon, dismiss], effects := [bond] }
  verbs := [("summon", .action summon.id), ("dismiss", .action dismiss.id)]
  grants := [("summon", Creature.learn feature (some (uses, 1)))]

/-- A summoned creature cannot bring resources, and summoning costs one. -/
example : ¬ { summon with body := [{ op := .summon { insect with resources := [(uses, 1)] } bond }] }.WF := by
  decide
example : ¬ { summon with cost := { budget := { actions := 1 } } }.WF := by decide

end Dnd.Summon
