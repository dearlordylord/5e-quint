import Dnd.Features.Basic

/-! # SRD "Burning [Hazard]"

"A burning creature or object takes 1d4 Fire damage at the start of each of its turns. As an action, you can extinguish fire
on yourself by giving yourself the Prone condition and rolling on the ground. The fire also goes out if it is doused,
submerged, or suffocated." The last sentence is for the caller, who has no word for it: nothing in a battle of the model
douses anybody. -/

namespace Dnd.Burning

def effect : EffectKind where
  id := ⟨188⟩
  expiry := .never
  lingers := true

def burns : ReactionSpec where
  id := ⟨188⟩
  magic := .mundane
  trigger := .turnStarts
  role := .target
  requires := [.hasEffect effect.id]
  aim := .self
  forced := true
  body := [{ op := .damage [{ dice := .dice (.flat 1) 4, type := .fixed .fire }] }]

def extinguish : ActionSpec where
  id := ⟨188⟩
  magic := .mundane
  requires := [.hasEffect effect.id]
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .applyEffect prone .source }, { op := .endEffect (.kind effect.id) .source }]

def module : Module where
  rules := { actions := [extinguish], reactions := [burns], effects := [effect] }
  verbs := [("extinguish", .action extinguish.id)]

end Dnd.Burning
