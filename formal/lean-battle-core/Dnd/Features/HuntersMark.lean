import Dnd.Module

/-! # Hunter's Mark

A packet of another type in somebody's attacks, only against the bearer. -/

namespace Dnd.HuntersMark

def feature : Feature := ⟨140⟩

/-- SRD "Hunter's Mark": the caster's attacks against the target deal 1d6 Force damage more,
with Concentration. Moving the mark is not modelled. -/
def effect : EffectKind where
  id := ⟨140⟩
  markRiders := [{ dice := .dice (.flat 1) 6, type := .fixed .force }]
  expiry := .never
  concentration := true

def action : ActionSpec where
  id := ⟨140⟩
  magic := .spell 1
  requires := [.hasFeature feature]
  cost := { budget := { bonusActions := 1 }, resource := some (.spellSlot1, 1) }
  targeting := .creatures 1
  concentration := true
  body := [{ op := .applyEffect effect .target }]

def module : Module where
  rules := { actions := [action], effects := [effect] }
  verbs := [("hunters-mark", .action action.id)]
  grants := [("hunters-mark", Creature.learn feature (some (.spellSlot1, 2)))]

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d : Creature} {r : AttackRecord}

end Dnd.HuntersMark
