import Dnd

/-!
# Scripted battles

Reads one input per line from stdin and prints one line per input, after a first
line for the starting state. Leading `grant <creature> <word>` lines put a feature
on a sheet first. All rules live in `Dnd.Features`; the words come from
`Dnd.modules`.
-/

open Dnd

/-- SRD "Goblin Warrior", with its Scimitar. -/
def goblin : Creature where
  team := .foes
  type := .fey
  size := .small
  level := 1
  abilities := { str := 8, dex := 15, con := 10, int := 10, wis := 8, cha := 8 }
  maxHp := 10
  hp := 10
  armorClass := 15
  weapon := { diceCount := 1, diceSides := 6, ability := .dex, damageType := .slashing
              riders := [{ dice := .dice (.flat 1) 4, type := .weapon, needs := .advantage }] }
  diesAtZero := true

/-- SRD "Skeleton", with its Shortsword. -/
def skeleton : Creature where
  team := .foes
  type := .undead
  immunities := [.poison]
  conditionImmunities := [.exhaustion, .poisoned]
  level := 1
  abilities := { str := 10, dex := 16, con := 15, int := 6, wis := 8, cha := 5 }
  maxHp := 13
  hp := 13
  armorClass := 14
  weapon := { diceCount := 1, diceSides := 6, ability := .dex, damageType := .piercing }
  vulnerabilities := [.bludgeoning]
  diesAtZero := true

/-- 0 Fighter, 1 Cleric, 2 Goblin Warrior, 3 Skeleton. They act in the order
0, 3, 2, 1. -/
def sheets : Option (List Creature) := do
  let fighter ← (Creation.create Creation.sampleFighter).toOption
  let cleric ← (Creation.create Creation.sampleCleric).toOption
  pure [fighter, cleric, goblin, skeleton]

def initial (roster : List Creature) : Option State :=
  (Battle.start roster [18, 8, 12, 13]).toOption

example : (sheets.bind initial).isSome = true := by decide

def verb? (word : String) : Option Verb := modules.findSome? (·.verbs.lookup word)

def areas : List (String × Fact) := modules.flatMap (·.words)

def words (line : String) : List String := (line.splitOn " ").filter (· ≠ "")

def d20? (n : String) : Option D20 :=
  n.toNat?.bind fun n => if h : 1 ≤ n ∧ n ≤ 20 then some ⟨n, h⟩ else none

/-- `d20 12`, `d20 12 7` for two dice, and a last `+3` or `-2` for extra dice. -/
def parseD20 (args : List String) : Option Input := do
  let (extra, faces) := args.partition fun a => a.startsWith "+" || a.startsWith "-"
  let extra ← match extra with
    | [] => some 0
    | [e] => ((e.dropPrefix "+").toString).toInt?
    | _ => none
  match faces with
  | [a] => pure (.d20 (← d20? a) none extra)
  | [a, b] => pure (.d20 (← d20? a) (some (← d20? b)) extra)
  | _ => none

def parse (line : String) : Option Input :=
  match words line with
  | "end" :: args => do pure (.command (.endTurn (← readAims (·.toNat?) verb? args areas).2))
  | ["decline"] => some .decline
  | "d20" :: args => parseD20 args
  | "dice" :: ns => do pure (.dice (← ns.mapM (·.toNat?)))
  | word :: args => do (← verb? word).input (·.toNat?) verb? args areas
  | [] => none

def showTeam : Team → String
  | .party => "party"
  | .foes => "foes"

def showMode : RollMode → String
  | .normal => ""
  | .advantage => ":advantage"
  | .disadvantage => ":disadvantage"

def showSpan (e : Span) : String := if e = {} then "" else s!":extra[{e.lo},{e.hi}]"

/-- One group for each packet that rolls something, as in `1d8+1d6`. -/
def showGroups (gs : List DiceGroup) : String :=
  let rolled := gs.filter (!·.fixed)
  "+".intercalate ((if rolled = [] then gs else rolled).map fun g => s!"{g.count}d{g.sides}{showSpan g.extra}")

def reactionWord (id : ReactionId) : String :=
  ((modules.flatMap (·.verbs)).findSome? fun
    | (word, .reaction id') => if id = id' then some word else none
    | _ => none).getD s!"{id.id}"

/-- Whose test it is, and whether it is a save or a check. -/
def showTest (s : State) (ctx : Ctx) (op : Op) (mode : RollMode) (extra : Span) : String :=
  match s.trial ctx op with
  | some t =>
    let kind := match t.way ctx.facts with | some (.save _) => "save-roll" | _ => "check-roll"
    s!"{kind}:{t.who}{showMode mode}{showSpan extra}"
  | none => "?"

/-- The Hole in words: the operation, whom it is about and the dice it wants. -/
def showHole (s : State) : String :=
  match s.winner, s.stack with
  | some w, _ => s!"finished:{showTeam w}"
  | none, [] => "command"
  | none, f :: _ =>
    match f, f.need allRules s with
    | .offer r _ _, some (.choice id ..) => s!"reaction:{reactionWord id}:{r}"
    | .window r, some .window => s!"legendary-action:{r}"
    | .proc ctx ({ op := .attackRoll _, .. } :: _), some (.d20 mode extra) =>
      s!"attack-roll:{ctx.source}>{ctx.target}{showMode mode}{showSpan extra}"
    | .proc ctx ({ op := .saveRoll .., .. } :: _), some (.d20 mode extra) =>
      s!"save-roll:{ctx.target}{showMode mode}{showSpan extra}"

    | .proc ctx ({ op := .saveDamage .., .. } :: _), some (.d20 mode extra) =>
      s!"save-roll:{ctx.target}{showMode mode}{showSpan extra}"
    | .proc ctx ({ op := .deathSave, .. } :: _), some (.d20 _ extra) =>
      s!"death-save:{ctx.target}{showSpan extra}"
    | .proc ctx ({ op := .reroll _, .. } :: _), some (.d20 ..) => s!"reroll:{ctx.source}"
    | .proc ctx ({ op := .recast, .. } :: _), some (.d20 mode _) => s!"recast:{ctx.source}{showMode mode}"
    | .proc ctx ({ op := .roll _, .. } :: _), some (.dice gs) => s!"die-roll:{ctx.target}:{showGroups gs}"
    | .proc ctx ({ op := .adjust .., .. } :: _), some (.dice gs) => s!"adjust-roll:{ctx.source}:{showGroups gs}"
    | .proc ctx ({ op, .. } :: _), some (.d20 mode extra) => showTest s ctx op mode extra
    | .proc ctx ({ op := .recharge m, .. } :: _), some (.dice _) =>
      s!"recharge-roll:{ctx.target}:{m.recharges.getD 0}+"
    | .volley _ _ ts _ _, some (.dice gs) =>
      s!"damage-roll:{"+".intercalate (ts.map toString)}:{showGroups gs}"
    | .proc ctx ({ op := .damage .., .. } :: _), some (.dice gs) =>
      s!"damage-roll:{ctx.target}:{showGroups gs}"
    | .proc ctx ({ op := .heal .., .. } :: _), some (.dice gs) =>
      s!"heal-roll:{ctx.target}:{showGroups gs}"
    | _, _ => "?"

/-- `dying:1:2` is one Death Saving Throw made and two failed. -/
def showLife (c : Creature) : String :=
  match c.life with
  | .alive => "alive"
  | .dying => if c.stable then "stable" else if c.deathSaves = {} then "dying"
    else s!"dying:{c.deathSaves.passed}:{c.deathSaves.failed}"
  | .dead => "dead"

def showRejection : Rejection → String
  | .unexpectedInput => "unexpected-input"
  | .battleFinished => "battle-finished"
  | .unknownCreature => "unknown-creature"
  | .targetNotAlive => "target-not-alive"
  | .wrongTargets => "wrong-targets"
  | .unknownAction => "unknown-action"
  | .noActionLeft => "no-action-left"
  | .noBonusActionLeft => "no-bonus-action-left"
  | .noReactionLeft => "no-reaction-left"
  | .noAttackLeft => "no-attack-left"
  | .noMovementLeft => "no-movement-left"
  | .noLegendaryLeft => "no-legendary-action-left"
  | .notLegendary => "not-legendary"
  | .noResourceLeft => "no-resource-left"
  | .alreadyUsed => "already-used"
  | .barred => "barred"
  | .featureUnavailable => "feature-unavailable"
  | .diceOutOfBounds => "dice-out-of-bounds"
  | .wrongD20Count => "wrong-d20-count"

def showState (s : State) : String :=
  let actor := (s.actorId?.map toString).getD "-"
  let creatures := s.roster.map fun c => s!"{c.hp}/{c.tempHp}/{showLife c}{match c.natural with | some o => s!"(own:{o.hp})" | none => ""}"
  s!"ok awaiting={showHole s} round={s.round} actor={actor} \
    creatures={",".intercalate creatures}"

/-- What rolls nothing happens without a word: damage that waited for answers (`Op.land`), an attack that does 1
damage. -/
def landAll : Nat → State → State
  | 0, s => s
  | n + 1, s => match s.stack.head?.bind (·.need allRules s) with
    | some (.dice gs) => if gs.all (·.fixed) then
        match step allRules s (.dice (gs.map (·.least))) with
        | .ok s' => landAll n s'
        | .error _ => s
      else s
    | _ => s

/-- What the caster sees of those whom the spell cannot affect, if it takes effect. The players get no other hint. -/
def showGlimpses (s : State) (i : Input) : String :=
  let seen (a : Option CreatureId) (id : ActionId) (ts : List CreatureId) (fs : Facts) : List String :=
    match a, allRules.action? id with
    | some a, some spec => ts.filterMap fun t => (s.glimpse a spec fs t).map fun
      | .saved => s!"{t}:seems-to-save"
      | .nothing => s!"{t}:unaffected"
    | _, _ => []
  let l := match i, s.stack with
    | .command (.use id ts fs), _ => seen s.actorId? id ts fs
    | .legend id ts fs, .window r :: _ => seen (some r) id ts fs
    | _, _ => []
  if l = [] then "" else " looks=" ++ ",".intercalate l

def play (s : State) : List String → List String
  | [] => []
  | line :: rest =>
    match parse line with
    | none => "invalid" :: play s rest
    | some i =>
      -- Nobody says the sum of a group that rolls nothing.
      let i := match i, s.stack.head?.bind (·.need allRules s) with
        | .dice ns, some (.dice gs) => .dice (DiceGroup.fill gs ns)
        | i, _ => i
      match step allRules s (i.meant (modules.flatMap (·.verbs)) s) with
      | .error e => s!"rejected {showRejection e}" :: play s rest
      | .ok s' => let s' := landAll 99 s'; (showState s' ++ showGlimpses s i) :: play s' rest

/-- Applies the leading `grant` lines. -/
def setUp (roster : List Creature) : List String → Except String (List Creature × List String)
  | [] => .ok (roster, [])
  | line :: rest =>
    match words line with
    | "grant" :: args =>
      match args with
      | [n, word] =>
        match n.toNat?, modules.findSome? (·.grants.lookup word) with
        | some id, some f =>
          if id < roster.length then setUp (roster.modify id f) rest else .error line
        | _, _ => .error line
      | _ => .error line
    | _ => .ok (roster, line :: rest)

def main : IO UInt32 := do
  let text ← IO.FS.readFile "/dev/stdin"
  let lines := (text.splitOn "\n").filter (· ≠ "")
  match sheets.map (setUp · lines) with
  | none => IO.eprintln "the built-in roster was refused"; return 1
  | some (.error line) => IO.eprintln s!"cannot set up: {line}"; return 1
  | some (.ok (roster, lines)) =>
    match initial roster with
    | none => IO.eprintln "the roster was refused"; return 1
    | some s =>
      for line in showState s :: play s lines do
        IO.println line
      return 0
