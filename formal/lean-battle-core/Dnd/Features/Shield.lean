import Dnd.Module

/-! # Shield (spell) -/

namespace Dnd.Shield

/-- On the sheet of a caster who has Shield prepared. -/
def feature : Feature := ⟨20⟩

/-- SRD "Shield": +5 AC until the start of your next turn. -/
def effect : EffectKind where
  id := ⟨20⟩
  contribution := { acBonus := 5 }
  expiry := .startOfSource 1

/-- SRD "Shield": a Reaction to being hit by an attack roll, for a level 1 spell
slot. It counts against the triggering attack. The Magic Missile clause is not
modelled. -/
def reaction : ReactionSpec where
  id := ⟨20⟩
  magic := .spell 1
  trigger := .attackHit
  role := .target
  requires := [.hasFeature feature]
  aim := .self
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1) }
  body := [{ op := .endEffect (.endedBy .casts) .source }, { op := .applyEffect effect .target }]

def module : Module where
  rules := { reactions := [reaction], effects := [effect] }
  verbs := [("shield", .reaction reaction.id)]
  grants := [("shield", Creature.learn feature (some (.spellSlot1, 2)))]

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c : Creature} {roll : AttackRecord}

end Dnd.Shield
