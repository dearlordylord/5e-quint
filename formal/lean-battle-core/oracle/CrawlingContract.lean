import Dnd.Features.Opportunity
import Dnd.Laws

/-! Direct model checks, not SDK/native battles. -/

open Dnd
namespace CrawlingContract

def standing : Creature := {
  team := .party, type := .humanoid, level := 1,
  abilities := ⟨10, 10, 10, 10, 10, 10⟩,
  maxHp := 12, hp := 12, armorClass := 10,
  weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning },
  budget := { movement := 6, actions := 1, bonusActions := 1, reactions := 1 } }

def crawling : Creature := { standing with effects := [{ kind := prone, source := 0, turnsLeft := 0 }] }

example : Crawling.cost 0 = 0 := by decide
example : Crawling.cost 1 = 2 := by decide
example : standing.stepsDue Opportunity.move.cost = 1 := by decide
example : crawling.stepsDue Opportunity.move.cost = 2 := by decide
example : crawling.stepsDue { budget := { movement := 1 } } = 1 := by decide
example : crawling.stepsDue Basic.standUp.cost = 3 := by decide
example : (crawling.pay Opportunity.move.cost).budget.movement = 4 := by decide
example : (crawling.pay Opportunity.move.cost).budget.moved = 2 := by decide
example : (crawling.gain .movement 6).budget.dashed = 6 := by decide
example : (crawling.gain .movement 6).stepsDue Opportunity.move.cost = 2 := by decide
example : ({ crawling with budget := { movement := 1, moved := 5 } }).lacks Opportunity.move.cost =
    some .noMovementLeft := by decide

end CrawlingContract
