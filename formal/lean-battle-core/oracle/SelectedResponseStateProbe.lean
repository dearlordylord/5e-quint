import OracleRun

/-! Direct model inputs after real attacks. This bypasses only the text parser,
so unknown roster IDs can exercise the selected-target model boundary itself. -/
open Dnd OracleRun Lean

namespace SelectedResponseStateProbe

def snapshot (s : State) : Json := Json.mkObj [
  ("roster", toJson (s.roster.map fun c => Json.mkObj [
    ("hp", toJson c.hp), ("life", toJson (reprStr c.life)),
    ("budget", toJson (reprStr c.budget)), ("marks", toJson (reprStr c.marks))])),
  ("stack", toJson (reprStr s.stack))]

def probe (automatic : List String) (sheets testCase : Json) : Except String Json := do
  let entries ← testCase.getObjValAs? (List Json) "roster"
  let roster ← entries.mapM fun entry => do
    let sheet ← sheets.getObjVal? (← entry.getObjValAs? String "sheet")
    readCreature false (match entry.getObjVal? "with" with
      | .ok more => sheet.mergeObj more | .error _ => sheet) entry
  let totals ← entries.mapM (·.getObjValAs? Int "init")
  let s ← match Battle.start (roster.map (·.2)) totals with
    | .ok s => pure s | .error e => throw (reprStr e)
  let history ← testCase.getObjValAs? (List String) "inputs"
  let (s, refusal) ← advance automatic (roster.map (·.1)) none true history.length history s
  if refusal.isSome then throw s!"prefix refused: {reprStr refusal}"
  let .offer _ spec _ :: _ := s.stack | throw "prefix did not reach an offer"
  let .each (.told fact) := spec.aim | throw "not a selected response"
  let valid ← testCase.getObjValAs? Nat "validTarget"
  let choices ← testCase.getObjValAs? (List (List Nat)) "rawTargets"
  let rows := choices.map fun targets =>
    let input := Input.react spec.id { said := targets.map (·, fact) }
    Json.mkObj [("targets", toJson targets),
      ("outcome", match step allRules s input with
        | .error e => Json.mkObj [("rejected", toJson true), ("reason", toJson (reprStr e))]
        | .ok t => Json.mkObj [("rejected", toJson false), ("state", snapshot t)])]
  let recovery := match step allRules s (.react spec.id { said := [(valid, fact)] }) with
    | .error e => Json.mkObj [("rejected", toJson true), ("reason", toJson (reprStr e))]
    | .ok t => Json.mkObj [("rejected", toJson false), ("state", snapshot t)]
  pure (Json.mkObj [("offerId", toJson spec.id.id), ("before", snapshot s),
    ("trials", toJson rows), ("recovery", recovery)])

def run : IO Unit := do
  let get name : IO String := do
    let some value ← IO.getEnv name | throw (IO.userError s!"missing {name}")
    pure value
  let read file : IO Json := do IO.ofExcept (Json.parse (← IO.FS.readFile file))
  let sheets ← read (← get "SELECTED_RESPONSE_SHEETS")
  let cases ← read (← get "SELECTED_RESPONSE_CASES")
  let cases ← IO.ofExcept (fromJson? cases : Except String (List Json))
  let vocabulary ← read "oracle/vocabulary.json"
  let automatic ← IO.ofExcept (vocabulary.getObjValAs? (List String) "automatic")
  let reports ← IO.ofExcept (cases.mapM (probe automatic sheets))
  IO.FS.writeFile (← get "SELECTED_RESPONSE_OUTPUT") (toJson reports).compress

end SelectedResponseStateProbe

#eval SelectedResponseStateProbe.run
