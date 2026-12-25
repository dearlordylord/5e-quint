import Dnd
import Lean.Data.Json

/-!
# The Lean side of the primitive check

`oracle-primitives <table.json>`: the table is a list of `{name, rows}`, a row is an object with the
inputs of `primitives.json`. Prints one JSON list of results per primitive. To add a primitive,
add an entry to `functions` that computes what the `quint` expression of the same name computes.
-/

open Dnd
open Lean (Json)

namespace LeanPrimitives

def nat (row : Json) (key : String) : Except String Nat := row.getObjValAs? Nat key
def flag (row : Json) (key : String) : Except String Bool := row.getObjValAs? Bool key

/-- A creature on which only the fields of the row matter. -/
def dummy : Creature :=
  { team := .party, type := .humanoid, level := 1, abilities := ⟨10, 10, 10, 10, 10, 10⟩, maxHp := 1, hp := 1
    armorClass := 10
    weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .fire } }

def functions : List (String × (Json → Except String (List Json))) :=
  [("hit-point-damage", fun row => do
      let hp ← nat row "hp"
      let c := { dummy with
        hp, maxHp := hp + (← nat row "missing"), tempHp := ← nat row "temp"
        diesAtZero := ← flag row "monster" }
      let damage ← nat row "damage"
      let d := applyDamage c damage
      return [.num d.hp, .num d.tempHp, .bool (d.life = .dead), .num (overflowDamage c damage)]),
   ("damage-adjustment", fun row => do
      let c := { dummy with
        resistances := if ← flag row "resistant" then [.fire] else [.cold]
        vulnerabilities := if ← flag row "vulnerable" then [.fire] else [.cold]
        immunities := if ← flag row "immune" then [.fire] else [.cold] }
      return [.num (adjustDamage c (← nat row "amount") .fire)]),
   ("roll-mode", fun row => do
      let modes : Modes := { adv := ← nat row "adv", dis := ← nat row "dis" }
      return [.str (match modes.resolve with
        | .normal => "normal" | .advantage => "advantage" | .disadvantage => "disadvantage")]),
   ("attack-outcome", fun row => do
      let face ← nat row "face"
      if h : 1 ≤ face ∧ face ≤ 20 then
        return [.str (match attackOutcome ⟨face, h⟩ (← row.getObjValAs? Int "bonus") (← nat row "ac") with
          | .miss => "miss" | .hit => "hit" | .critical => "critical")]
      else throw "face"),
   ("concentration-dc", fun row => do
      return [.num (DcSource.eval dummy (← nat row "damage") .concentration)])]

end LeanPrimitives

open LeanPrimitives in
def main (args : List String) : IO UInt32 := do
  let [file] := args | IO.eprintln "usage: oracle-primitives <table.json>"; return 2
  let tables ← IO.ofExcept ((Json.parse (← IO.FS.readFile file)).bind (·.getArr?))
  for table in tables do
    let name ← IO.ofExcept (table.getObjValAs? String "name")
    match functions.lookup name with
    | none => IO.println "null"
    | some f =>
      let rows ← IO.ofExcept ((table.getObjVal? "rows").bind (·.getArr?))
      let results ← rows.mapM fun row => IO.ofExcept (f row)
      IO.println (Json.arr (results.map fun r => .arr r.toArray)).compress
  return 0
