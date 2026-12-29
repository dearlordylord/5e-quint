import Dnd.Features.Basic
import Dnd.Features.Dodge
import Dnd.Features.Shield

/-! # Leaving a creature's reach, Opportunity Attacks, Disengage -/

namespace Dnd.Opportunity

/-- Announced by every step. -/
def steps : Nat := 70

/-- SRD "Disengage [Action]": your movement doesn't provoke Opportunity Attacks for
the rest of the current turn. -/
def disengaged : EffectKind where
  id := ⟨71⟩
  expiry := .endOfTurn

/-- 5 feet of movement. The caller says whose reach is left (`Fact.reachLeft`). -/
def move : ActionSpec where
  id := ⟨70⟩
  magic := .mundane
  cost := { budget := { movement := 1 }, travels := true }
  targeting := .self
  announces := some steps
  body := []

/-- SRD "Opportunity Attacks": a Reaction to make one melee attack against a
creature right before it leaves your reach. -/
def attack : ReactionSpec where
  id := ⟨70⟩
  magic := .mundane
  trigger := .announced steps
  role := .told .reachLeft
  sourceRequires := [.lacksEffect disengaged.id]
  aim := .source
  cost := { budget := { reactions := 1 } }
  melee := true
  body := Basic.weaponHit

def disengage : ActionSpec where
  id := ⟨71⟩
  magic := .mundane
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .applyEffect disengaged .source }]

/-- SRD "Dash [Action]": "extra movement for the current turn" equal to the Speed. Another Speed, if the
creature chooses it, is another record. -/
def dash (id : Nat) (kind : SpeedKind) : ActionSpec where
  id := ⟨id⟩
  magic := .mundane
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .gain .movement (.speed kind) }]

def module : Module where
  rules := { actions := [move, disengage, dash 72 .walk, dash 73 .fly], reactions := [attack], effects := [disengaged] }
  verbs := [("move", .action move.id), ("leave-reach", .telling move.id .reachLeft),
    ("disengage", .action disengage.id), ("dash", .action ⟨72⟩), ("dash-fly", .action ⟨73⟩),
    ("opportunity-attack", .reaction attack.id)]

end Dnd.Opportunity
