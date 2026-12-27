import Dnd.Features.Grapple
import Dnd.Features.Opportunity
import Dnd.Features.ActionSurge
import Dnd.Features.Erratic

open Dnd

def f107Rules : RuleSet :=
  { actions := [Grapple.strike 360 Grapple.grappled, Grapple.escape 364 .grappled,
      Opportunity.dash 72 .walk, Opportunity.dash 73 .fly, Opportunity.move, ActionSurge.action]
    effects := [Grapple.grappled, Erratic.still] }

def f107Actor (team : Team) : Creature :=
  { team, type := .humanoid, level := 5, abilities := ⟨10,10,10,10,10,10⟩,
    maxHp := 30, hp := 30, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing }, speed := 6 }

def f107Fighter : Creature := (f107Actor .party).learn ActionSurge.feature (some (ActionSurge.resource, 1))
def f107State (c : Creature := f107Fighter) : State :=
  { roster := [f107Actor .foes, c], order := [0,1], turn := 0 }

def f107Run (s : State) (inputs : List Input) : IO State :=
  inputs.foldlM (fun s i => match step f107Rules s i with
    | .ok t => pure t
    | .error e => throw (IO.userError s!"SETUP input {repr i} refused: {repr e}")) s

def f107Creature (s : State) : Creature := (s.creature? 1).getD f107Fighter
def f107Held (s : State) : Bool := (f107Creature s).effects.any fun e => (e.kind.barsOn (f107Creature s)).contains .movement
def f107Assert (b : Bool) (message : String) : IO Unit :=
  unless b do throw (IO.userError message)

def f107Grapple (c : Creature := f107Fighter) : IO State := do
  let s ← f107Run (f107State c)
    [.command (.use ⟨360⟩ [1] {}), .d20 ⟨1, by decide⟩, .command (.endTurn {})]
  f107Assert (f107Held s) "SETUP real Grapple did not impose a movement bar"
  f107Assert (s.stack.isEmpty) "SETUP Grapple/end-turn continuation unresolved"
  pure s

def f107Dash (s : State) (fly : Bool := false) : IO State :=
  f107Run s [.command (.use (if fly then ⟨73⟩ else ⟨72⟩) [] {})]

def f107Escape (s : State) : IO State := do
  let t ← f107Run s [.command (.use ⟨364⟩ [] {}), .d20 ⟨20, by decide⟩]
  f107Assert (!f107Held t && t.stack.isEmpty) "SETUP actual escape did not finish and clear Grappled"
  pure t

def f107Effect (k : EffectKind) : EffectInstance := { kind := k, source := 0, turnsLeft := 1 }
def f107Grant : EffectKind := { id := ⟨940⟩, expiry := .never, speed := { grants := [(.fly, some 6)] } }

#eval do
  for (label, c, expected) in
      [("ordinary", f107Fighter, 6),
       ("halved", { f107Fighter with effects := [f107Effect { id := ⟨941⟩, expiry := .never, speed := { halved := true } }] }, 3),
       ("doubled", { f107Fighter with effects := [f107Effect { id := ⟨942⟩, expiry := .never, speed := { doubled := true } }] }, 12)] do
    let before ← f107Run (f107State c) [.command (.endTurn {})]
    let after ← f107Dash before
    f107Assert ((f107Creature after).budget.dashed == expected) s!"CONTROL {label} Dash snapshot changed"
    f107Assert ((f107Creature after).budget.actions == 0) s!"CONTROL {label} Dash action not spent"
    IO.println s!"PASS {label} Dash grants {expected} steps"
  let held ← f107Grapple
  match step f107Rules held (.command (.use Opportunity.move.id [] {})) with
  | .ok _ => throw (IO.userError "CONTROL grappled movement unexpectedly accepted")
  | .error _ => IO.println "PASS grappled actual movement refuses without returning a mutated state"
  let escaped ← f107Escape held
  f107Assert ((f107Creature escaped).stepsLeft .walk == 6) "CONTROL no-Dash escape changed base movement"
  IO.println "PASS no-Dash real escape restores six steps"
  for (label, c) in [("innate Fly", { f107Fighter with speeds := [(.fly, 6)] }),
      ("granted Fly", { f107Fighter with effects := [f107Effect f107Grant] })] do
    let before ← f107Run (f107State c) [.command (.endTurn {})]
    let after ← f107Dash before true
    f107Assert ((f107Creature after).budget.dashed == 6) s!"CONTROL {label} Dash changed"
    IO.println s!"PASS normal {label} Dash grants six steps"
  let barred := { f107Fighter with effects := [f107Effect { Erratic.still with expiry := .never }] }
  let blocked ← f107Run (f107State barred) [.command (.endTurn {})]
  match step f107Rules blocked (.command (.use ⟨72⟩ [] {})) with
  | .ok _ => throw (IO.userError "CONTROL action-barred Dash unexpectedly accepted")
  | .error _ => IO.println "PASS action/movement prohibition refuses Dash"
  f107Assert ((Amount.halfSpeed .walk).eval f107Rules f107Fighter == 3) "CONTROL halfSpeed changed"
  IO.println "PASS halfSpeed retains independent numerical meaning"

#eval do
  for (label, c, fly) in
      [("Walk", f107Fighter, false),
       ("innate Fly", { f107Fighter with speeds := [(.fly, 6)] }, true),
       ("granted Fly", { f107Fighter with effects := [f107Effect f107Grant] }, true)] do
    let held ← f107Grapple c
    let dashed ← f107Dash held fly
    f107Assert (f107Held dashed && (f107Creature dashed).budget.actions == 0)
      "SETUP Dash did not complete and spend its action while Grappled"
    let surged ← f107Run dashed [.command (.use ActionSurge.action.id [] {})]
    let escaped ← f107Escape surged
    let actor := f107Creature escaped
    IO.println s!"REAL_GRAPPLE_DASH_ESCAPE {label}: dashed={actor.budget.dashed}; walk={actor.stepsLeft .walk}; actions={actor.budget.actions}"
    f107Assert (actor.budget.dashed == 0 && actor.stepsLeft .walk == 6)
      s!"BEHAVIOR_RED {label}: Dash while Grappled retained {actor.budget.dashed} steps; after actual escape available={actor.stepsLeft .walk}, expected=6"
    IO.println s!"PASS {label} Grappled Dash adds zero before real escape"

#eval do
  -- Checkpoints insert the later Grapple effect after a real Dash; escape still runs through step.
  let before ← f107Run (f107State) [.command (.endTurn {})]
  let dashed ← f107Dash before
  let laterHeld := dashed.giveEffect 1 Grapple.grappled 0
  f107Assert (f107Held laterHeld) "SETUP later Grapple effect did not impose its bar"
  let surged ← f107Run laterHeld [.command (.use ActionSurge.action.id [] {})]
  let freed ← f107Escape surged
  f107Assert ((f107Creature freed).budget.dashed == 6 && (f107Creature freed).stepsLeft .walk == 12)
    "CONTROL later Grapple erased a previously legal Dash snapshot"
  IO.println "PASS legal Dash before fixture Grapple survives actual escape: six credit, twelve available"
  let immune := { f107Fighter with conditionImmunities := [.grappled], effects := [f107Effect Grapple.grappled] }
  let inactive := { f107Fighter with effects := [f107Effect { Grapple.grappled with during := some ⟨949⟩ }] }
  for (label, c) in [("immune", immune), ("inactive", inactive)] do
    let ready ← f107Run (f107State c) [.command (.endTurn {})]
    f107Assert (!f107Held ready) s!"SETUP {label} Grappled still bars movement"
    let after ← f107Dash ready
    f107Assert ((f107Creature after).budget.dashed == 6) s!"CONTROL {label} Grappled incorrectly zeroed Dash"
    IO.println s!"PASS {label} Grappled does not zero current Dash snapshot"
