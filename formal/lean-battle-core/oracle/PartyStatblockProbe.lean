import OracleRun

/-! Test-only loader/profile inspection. Ordinary native logs remain unmodified. -/
open Dnd OracleRun Lean
namespace PartyStatblockProbe

def load (sheets entry : Json) : Except String (Named × Creature) := do
  let sheet ← sheets.getObjVal? (← entry.getObjValAs? String "sheet")
  readCreature false (match entry.getObjVal? "with" with
    | .ok more => sheet.mergeObj more | .error _ => sheet) entry

def teamName : Team → String | .party => "party" | .foes => "foes"

def creatureSnapshot (c : Creature) : Json := Json.mkObj [
  ("team", toJson (teamName c.team)), ("hp", toJson c.hp),
  ("life", toJson (reprStr c.life)), ("resources", toJson (reprStr c.resources)),
  ("profileWithoutTeam", toJson (reprStr { c with team := .party }))]

def inspectEntry (sheets item : Json) : Json :=
  match do
    let entry ← item.getObjVal? "entry"
    let (_, c) ← load sheets entry
    pure (Json.mkObj [("loaded", creatureSnapshot c)]) with
  | .ok value => value
  | .error error => Json.mkObj [("error", toJson error)]

def snapshot (s : State) : Json := Json.mkObj [
  ("actor", toJson s.actorId?), ("winner", toJson (s.winner.map teamName)),
  ("roster", toJson (s.roster.map creatureSnapshot))]

def inspectBattle (automatic : List String) (sheets testCase : Json) : Except String Json := do
  let entries ← testCase.getObjValAs? (List Json) "roster"
  let roster ← entries.mapM (load sheets)
  let totals ← entries.mapM (·.getObjValAs? Int "init")
  let mut s ← match Battle.start (roster.map (·.2)) totals with
    | .ok s => pure s | .error error => throw (reprStr error)
  let unasked ← match testCase.getObjVal? "leanDeclines" with
    | .ok ids => some <$> Lean.fromJson? ids | .error _ => pure none
  let mut rows := #[snapshot s]
  for input in (← testCase.getObjValAs? (List Json) "inputs") do
    let block ← match input with
      | .str line => pure [line] | _ => Lean.fromJson? input
    let (after, refusal) ← advance automatic (roster.map (·.1)) unasked true block.length block s
    rows := rows.push (Json.mkObj [("state", snapshot after), ("rejected", toJson refusal.isSome)])
    s := after
  pure (toJson rows)

def run : IO Unit := do
  let get (name : String) : IO String := do
    let some value ← IO.getEnv name | throw (IO.userError s!"missing {name}")
    pure value
  let read (file : String) : IO Json := do IO.ofExcept (Json.parse (← IO.FS.readFile file))
  let sheets ← read (← get "PARTY_NATIVE_SHEETS")
  let entries ← IO.ofExcept ((← read (← get "PARTY_NATIVE_ENTRIES")).getArr?)
  let cases ← IO.ofExcept (Lean.fromJson? (← read (← get "PARTY_NATIVE_CASES")) : Except String (List Json))
  let vocabulary ← read "oracle/vocabulary.json"
  let automatic ← IO.ofExcept (vocabulary.getObjValAs? (List String) "automatic")
  let battles := cases.map fun c => match inspectBattle automatic sheets c with
    | .ok value => value | .error error => Json.mkObj [("error", toJson error)]
  IO.FS.writeFile (← get "PARTY_NATIVE_OUTPUT") (Json.mkObj [
    ("entries", toJson (entries.map (inspectEntry sheets))), ("cases", toJson battles)]).compress
end PartyStatblockProbe
#eval PartyStatblockProbe.run
