import Dnd.Start
import Dnd.Content.BardBardicInspiration

open Dnd

def combatant (team : Team) : Creature where
  team := team
  type := .humanoid
  level := 5
  abilities := { str := 10, dex := 14, con := 14, int := 10, wis := 10, cha := 16 }
  maxHp := 30
  hp := 30
  armorClass := 12
  weapon := { diceCount := 1, diceSides := 6, ability := .dex, damageType := .piercing }

def main (args : List String) : IO UInt32 := do
  let action := Content.BardBardicInspiration.action
  let bard := (combatant .party).learn ⟨130300⟩ (some (⟨130300⟩, 3))
  let friend := { combatant .party with hp := 0, life := .dying }
  let .ok initial := Battle.start [bard, friend, combatant .foes] [25, 20, 5]
    | throw (IO.userError "setup failed before Bardic Inspiration")
  let planted := args.contains "--plant"
  let actual := if planted then { action with targetRequires := [.lacksEffect Content.BardBardicInspiration.effect.id] } else action
  let rules : RuleSet := { actions := [actual], effects := [Content.BardBardicInspiration.effect] }
  let result := step rules initial (.command (.use action.id [1] {}))
  IO.println s!"reached Bardic Inspiration on Unconscious ally; planted={planted}; result={repr result}"
  match result with
  | .error .wrongTargets => pure ()
  | _ =>
    IO.eprintln "F80: Bardic Inspiration must reject the Unconscious target"
    return 1
  let conscious := initial.updateCreature 1 (fun c => { c with hp := c.maxHp, life := .alive })
  let .ok granted := step rules conscious (.command (.use action.id [1] {}))
    | throw (IO.userError "conscious ally must receive Bardic Inspiration")
  let some ally := granted.creature? 1
    | throw (IO.userError "accepted grant lost its target")
  unless ally.effects.any (·.kind.id == Content.BardBardicInspiration.effect.id) do
    throw (IO.userError "accepted grant did not give the Bardic Inspiration die")
  IO.println "Bardic awareness: Unconscious rejected; conscious granted the die"
  return 0
