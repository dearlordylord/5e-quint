import Dnd.Step
open Dnd

def f111Move : ActionSpec :=
 { id := ⟨910⟩, magic := .mundane, cost := { budget := { movement := 1 } }, targeting := .self, body := [] }
def f111Dash : ActionSpec :=
 { id := ⟨911⟩, magic := .mundane, cost := { budget := { actions := 1 } }, targeting := .self,
   body := [{ op := .gain .movement (.speed .walk) }] }
def f111Rules : RuleSet := { actions := [f111Move, f111Dash] }
def f111Actor : Creature :=
 { team := .party, type := .humanoid, level := 5, abilities := ⟨10,10,10,10,10,10⟩,
   maxHp := 30, hp := 30, armorClass := 10, weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing }, speed := 6 }
def f111State (c : Creature) : State := { roster := [c, { f111Actor with team := .foes }], order := [0,1], turn := 0 }
def f111Fly (s : State) := step f111Rules s (.command (.use ⟨910⟩ [] { speed := .fly }))
def f111AfterDash (c : Creature) := step f111Rules (f111State c) (.command (.use ⟨911⟩ [] {}))
#eval do
 let before := f111Fly (f111State f111Actor)
 match before with
 | .error _ => pure ()
 | .ok _ => throw (IO.userError "SETUP: absent preDash fly did not refuse")
 let s ← match f111AfterDash f111Actor with | .ok s => pure s | .error e => throw (IO.userError s!"SETUP Dash refused: {repr e}")
 IO.println s!"REAL_DASH_REACHED movement={(s.creature? 0).map (fun (c : Creature) => c.budget.movement)}; dashed={(s.creature? 0).map (fun (c : Creature) => c.budget.dashed)}"
 match f111Fly s with
 | .error _ => IO.println "PASS absent postDash fly refuses"
 | .ok after => throw (IO.userError s!"BEHAVIOR_RED absent Fly accepted after Dash: movement {(s.creature? 0).map (fun (c : Creature) => c.budget.movement)} -> {(after.creature? 0).map (fun (c : Creature) => c.budget.movement)}")

def f111Grant : EffectKind := { id := ⟨912⟩, expiry := .endOfTurn, speed := { grants := [(.fly, some 6)] } }
def f111Zero : EffectKind := { id := ⟨913⟩, expiry := .endOfTurn, speed := { plus := -6 } }
def f111Effect (kind : EffectKind) : EffectInstance := { kind, source := 0, turnsLeft := 1 }
def f111Walk (s : State) := step f111Rules s (.command (.use ⟨910⟩ [] { speed := .walk }))
def f111Available (s : State) (k : SpeedKind) : Nat := ((s.creature? 0).map (fun c => c.stepsLeft k)).getD 0
#eval do
 for (label, actor) in [("innate Fly", { f111Actor with speeds := [(.fly, 6)] }),
                         ("granted Fly", { f111Actor with effects := [f111Effect f111Grant] })] do
  let s ← match f111AfterDash actor with | .ok s => pure s | .error e => throw (IO.userError s!"SETUP {label}: {repr e}")
  if f111Available s .fly != 12 then throw (IO.userError s!"{label} lost Dash allowance")
  let after ← match f111Fly s with | .ok s => pure s | .error e => throw (IO.userError s!"{label} refused: {repr e}")
  if f111Available after .fly != 11 then throw (IO.userError s!"{label} did not spend exactly one step")
  IO.println s!"PASS {label}: Dash allowance12 -> move11"
 let s ← match f111AfterDash f111Actor with | .ok s => pure s | .error e => throw (IO.userError s!"SETUP walk: {repr e}")
 let walked ← match f111Walk s with | .ok s => pure s | .error e => throw (IO.userError s!"Walk refused: {repr e}")
 if f111Available s .walk != 12 || f111Available walked .walk != 11 then throw (IO.userError "Walk Dash allowance/spend changed")
 IO.println "PASS ordinary walking: Dash allowance12 -> move11"
 let stopped := s.updateCreature 0 fun c => { c with effects := [f111Effect f111Zero] }
 if f111Available stopped .walk != 0 then throw (IO.userError "Modified current zero retains Dash allowance")
 match f111Walk stopped with
 | .ok _ => throw (IO.userError "Modified-zero movement incorrectly accepted")
 | .error _ => IO.println "PASS modified current zero refuses despite earlier Dash; pure rejection returns no mutated state"
