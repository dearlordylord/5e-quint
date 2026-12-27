import Dnd.Step
import Dnd.Features.Opportunity
import Dnd.Content.SearingSmite
import Dnd.Content.Shield

namespace Dnd.F79Witness

private def creature (team : Team) : Creature where
  team := team
  type := .humanoid
  level := 9
  abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 }
  maxHp := 30
  hp := 30
  armorClass := 10
  weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing }

private def paladin : Creature :=
  { creature .party with features := [⟨126600⟩, ⟨60400⟩], resources := [(.spellSlot 1, 4)] }
private def offTurn : State :=
  { roster := [paladin, creature .foes], order := [1, 0], turn := 0 }
private def ownTurn : State := { offTurn with turn := 1 }
private def smite := Content.SearingSmite.reaction 0 .int
private def rules : RuleSet :=
  Opportunity.module.rules ++ Content.SearingSmite.module.rules ++ Content.Shield.module.rules
private def hit : Ctx :=
  { source := 0, target := 1,
    attack := some { face := ⟨10, by decide⟩, ability := .str, bonus := 0,
                     weapon := some paladin.weapon, melee := true, sure := true } }
private def check (name : String) (ok : Bool) : IO Nat := do
  IO.println s!"{if ok then "PASS" else "FAIL"} {name}"
  pure (if ok then 0 else 1)
private def expect (name : String) : Except Rejection State → IO State
  | .ok s => pure s
  | .error e => throw (IO.userError s!"SETUP {name}: {repr e}")

#eval do
  let mut failures := 0
  failures := failures + (← check "actual generated Smite unavailable off turn with retained Bonus Action"
    (!eligible rules offTurn hit 0 smite))
  failures := failures + (← check "same generated Smite available on own turn"
    (eligible rules ownTurn hit 0 smite))
  let spent := ownTurn.updateCreature 0 fun c => { c with budget := { c.budget with bonusActions := 0 } }
  failures := failures + (← check "spent Bonus Action still excludes Smite" (!eligible rules spent hit 0 smite))
  let shieldHit : Ctx := { hit with source := 1, target := 0 }
  failures := failures + (← check "actual Shield remains available off turn"
    (eligible rules offTurn shieldHit 0 Content.Shield.reaction))
  let zeroBonus := { smite with cost := { smite.cost with budget := {} } }
  failures := failures + (← check "zero Bonus Action price remains available off turn"
    (eligible rules offTurn hit 0 zeroBonus))
  let burnState := exec rules offTurn { source := 1, target := 0 }
    { op := .applyEffect (Content.SearingSmite.effect 0 .int) .target }
  failures := failures + (← check "actual forced burn keeps its existing eligibility"
    (eligible rules burnState { source := 1, target := 0 } 0 (Content.SearingSmite.burn 0 .int)))
  let retained := { offTurn with stack := [.offer 0 smite hit] }
  failures := failures + (← check "retained invalid Smite offer asks nothing"
    ((Frame.offer 0 smite hit).need rules offTurn == none))
  failures := failures + (← check "unwind removes retained invalid Smite offer"
    ((unwindWith rules id retained.stack retained).stack.isEmpty))
  failures := failures + (← check "step refuses stale Smite answer without replacing caller state"
    (match step rules retained (.react smite.id) with | .error .unexpectedInput => true | _ => false))
  let moving ← expect "begin real move" (step rules offTurn
    (.command (.use Opportunity.move.id [] { said := [(0, .reachLeft)] })))
  failures := failures + (← check "actual off-turn Opportunity Attack is offered"
    ((moving.stack.head?.bind (Frame.need rules moving)).isSome))
  let attacking ← expect "take actual Opportunity Attack" (step rules moving (.react Opportunity.attack.id))
  let landed ← expect "hit actual Opportunity Attack" (step rules attacking (.d20 ⟨10, by decide⟩))
  let damageResult := step rules landed (.dice [1])
  failures := failures + (← check "Opportunity Attack damage proceeds without off-turn Smite question"
    (match damageResult with | .ok _ => true | .error _ => false))
  match damageResult with
  | .ok done =>
    failures := failures + (← check "movement resumes and Reaction is spent while Bonus Action and slot stay"
      (done.stack.isEmpty && done.actorId? == some 1 &&
       (done.creature? 0).any (fun (c : Creature) => c.budget.reactions == 0 && c.budget.bonusActions == 1 && c.uses (.spellSlot 1) == 4) &&
       (done.creature? 1).any (fun (c : Creature) => c.hp == 29 && c.budget.moved == 1)))
  | .error _ => failures := failures + (← check "movement resumes and resources remain" false)
  if failures > 0 then throw (IO.userError s!"F79 ASSERTION FAILURES {failures}")
  IO.println "F79 WITNESS COMPLETE"

end Dnd.F79Witness
