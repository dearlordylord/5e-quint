import OracleRun

/-! Test-only inspection of actual offered IDs and resources. The ordinary native
executable remains the comparison subject. No observations are replaced. -/

open Dnd OracleRun Lean

namespace HordeRoutingProbe

def snapshot (s : State) : Json := Json.mkObj [
  ("offerId", match s.stack with
    | .offer _ spec _ :: _ => toJson spec.id.id
    | _ => .null),
  ("resources", toJson (s.roster.map fun c => Json.mkObj [
    ("hp", toJson c.hp), ("budget", toJson (reprStr c.budget)),
    ("marks", toJson (reprStr c.marks))]))]

def probe (automatic : List String) (sheets testCase : Json) : Except String Json := do
  let entries ← testCase.getObjValAs? (List Json) "roster"
  let roster ← entries.mapM fun entry => do
    let sheet ← sheets.getObjVal? (← entry.getObjValAs? String "sheet")
    -- Lean.start uses --serve without --content; per-sheet `content` remains
    -- authoritative, exactly as in the actual comparison executable.
    readCreature false (match entry.getObjVal? "with" with
      | .ok more => sheet.mergeObj more | .error _ => sheet) entry
  let totals ← entries.mapM (·.getObjValAs? Int "init")
  let mut s ← match Battle.start (roster.map (·.2)) totals with
    | .ok s => pure s | .error e => throw (reprStr e)
  let unasked ← match testCase.getObjVal? "leanDeclines" with
    | .ok ids => some <$> Lean.fromJson? ids | .error _ => pure none
  let mut rows := #[]
  for input in (← testCase.getObjValAs? (List Json) "inputs") do
    let block ← match input with
      | .str line => pure [line] | _ => Lean.fromJson? input
    let before := s
    let (after, refusal) ← advance automatic (roster.map (·.1)) unasked true block.length block s
    rows := rows.push (Json.mkObj [
      ("input", input), ("before", snapshot before), ("after", snapshot after),
      ("unchanged", toJson (reprStr before == reprStr after)),
      ("rejected", toJson refusal.isSome)])
    s := after
  pure (toJson rows)

def run : IO Unit := do
  let get (name : String) : IO String := do
    let some value ← IO.getEnv name | throw (IO.userError s!"missing {name}")
    pure value
  let read (file : String) : IO Json := do IO.ofExcept (Json.parse (← IO.FS.readFile file))
  let sheets ← read (← get "HORDE_NATIVE_SHEETS")
  let cases ← read (← get "HORDE_NATIVE_CASES")
  let vocabulary ← read "oracle/vocabulary.json"
  let automatic ← IO.ofExcept (vocabulary.getObjValAs? (List String) "automatic")
  let cases ← IO.ofExcept (Lean.fromJson? cases : Except String (List Json))
  let reports ← IO.ofExcept (cases.mapM (probe automatic sheets))
  IO.FS.writeFile (← get "HORDE_NATIVE_OUTPUT") (Json.mkObj [
    ("identities", Json.mkObj [
      ("horde", toJson Content.RangerHuntersPrey.horde.id.id),
      ("miss", toJson Content.RangerHuntersPrey.hordeAfterMiss.id.id),
      ("slayer", toJson Content.RangerHuntersPrey.slayer.id.id)]),
    ("cases", toJson reports)]).compress

end HordeRoutingProbe

#eval HordeRoutingProbe.run
