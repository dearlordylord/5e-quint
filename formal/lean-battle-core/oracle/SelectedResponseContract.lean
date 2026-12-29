import Dnd.Step

/-! Small generic contract checks, independent of any generated feature ID. -/

open Dnd
namespace SelectedResponseContract

def selection : ResponseSelection := {
  fact := .inside ⟨7⟩, actor := 0,
  targeting := .creatures 1 (others := true), allowed := [2, 3], most := some 1 }

def offered : Need := .choice ⟨42⟩ (some [0]) false (some selection)
def chosen (ids : List CreatureId) : Facts := { said := ids.map (·, .inside ⟨7⟩) }

example : offered.reject .decline = none := by decide
example : offered.reject (.react ⟨42⟩ (chosen [2])) = none := by decide
example : offered.reject (.react ⟨42⟩ (chosen [])) = some .wrongTargets := by decide
example : offered.reject (.react ⟨42⟩ (chosen [0])) = some .wrongTargets := by decide
example : offered.reject (.react ⟨42⟩ (chosen [1])) = some .wrongTargets := by decide
example : offered.reject (.react ⟨42⟩ (chosen [99])) = some .wrongTargets := by decide
example : offered.reject (.react ⟨42⟩ (chosen [2, 3])) = some .wrongTargets := by decide
example : offered.reject (.react ⟨43⟩ (chosen [2])) = some .unexpectedInput := by decide
example : offered.reject (.react ⟨42⟩ { chosen [2] with attack := 1 }) = some .featureUnavailable := by decide
example : offered.reject (.react ⟨42⟩ { said := [(2, .inside ⟨7⟩), (2, .outOfRange)] }) = some .wrongTargets := by decide
example : offered.reject (.react ⟨42⟩ (chosen [2, 2])) = none := by decide

end SelectedResponseContract
