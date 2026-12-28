import Dnd.Library
import Dnd.Semantics
import Dnd.Start

/-!
# What a feature file exports

`Module.rules` is the rule data, with the proofs that it is well-formed. `verbs` and `grants` only serve the `battle`
executable: scenario words, and ways to put the feature on a sheet.
-/

namespace Dnd

/-- A scenario word: `dodge` or `attack 3`. -/
inductive Verb
  | action (id : ActionId)
  /-- An action without targets. The creatures named after it are those that `fact` is about. -/
  | telling (id : ActionId) (fact : Fact)
  | reaction (id : ReactionId)
  /-- A legendary action, when the creature is asked. -/
  | legend (id : ActionId)

/-- The same rules, with effects that belong to other modules. -/
def RuleSet.with (rs : RuleSet) (borrowed : List EffectKind) : RuleSet :=
  { rs with effects := rs.effects ++ borrowed }

structure Module where
  rules : RuleSet
  /-- Effects of other modules that rules here apply. The registry checks that they are there. -/
  borrows : List EffectKind := []
  /-- Proves itself. If it fails, split the goal: `example : action.WF := by decide`. -/
  wf : (rules.with borrows).WF := by decide +kernel
  /-- At most one blow behind a hit for each attack roll. -/
  single : rules.SingleBlows := by decide +kernel
  verbs : List (String × Verb) := []
  /-- Words for facts about zones, as in `goblin:in-moonbeam`. -/
  words : List (String × Fact) := []
  /-- `grant <creature> <word>` applies one of these before the battle. -/
  grants : List (String × (Creature → Creature)) := []

/-- Words for facts, as in `attack 3:far` or `attack 3:long-range:half-cover`. -/
def factWords : List (String × Fact) :=
  [("far", .far), ("out-of-range", .outOfRange), ("long-range", .longRange),
   ("half-cover", .halfCover), ("three-quarters-cover", .threeQuartersCover),
   ("total-cover", .totalCover), ("unseen", .unseen), ("blind-to-source", .blindToSource),
   ("ally-near", .allyNear), ("enemy-near", .enemyNear), ("reach-left", .reachLeft), ("approached", .approached), ("exempt", .exempt), ("fear-out-of-sight", .fearOutOfSight), ("forgoes", .forgoes), ("meant", .meant),
   -- The way in which it makes a test, counted from 0.
   ("way-1", .chooses 1), ("way-2", .chooses 2)]

/-- The creatures and facts after a scenario word. `3:far` is a target that is far away, `@3:far` only
says so. `by-fly` says which Speed a move uses. `#1` chooses attack number 1 of the stat block. `no-shield` says that the creature cannot use this reaction to what happens. `areas` are the words of the modules for zones. -/
def readAims (creature : String → Option CreatureId) (verb : String → Option Verb) (words : List String)
    (areas : List (String × Fact) := []) : Option (List CreatureId × Facts) := do
  let fact (word : String) : Option Fact :=
    -- How many Hit Points a creature gets of those that are shared out.
    ((factWords ++ areas).lookup word).or <| (if word.startsWith "share-" then (word.drop 6).toString.toNat?.map .chooses else none).or (match verb (word.drop 3).toString with
      | some (.reaction id) => if word.startsWith "no-" then some (.cannotReact id) else none
      | _ => none)
  let (byWords, words) := words.partition (·.startsWith "by-")
  let speed ← match byWords with
    | [] => some .walk
    | word :: _ => [("by-fly", SpeedKind.fly), ("by-swim", .swim), ("by-climb", .climb), ("by-burrow", .burrow)].lookup word
  let (chosen, words) := words.partition (·.startsWith "#")
  let attack ← match chosen with
    | [] => some 0
    | word :: _ => (word.drop 1).toString.toNat?
  let aims ← words.mapM fun word => do
    let head :: facts := word.splitOn ":" | none
    let id ← creature (head.dropPrefix "@").toString
    pure (id, !head.startsWith "@", ← facts.mapM fact)
  pure ((aims.filter (·.2.1)).map (·.1), { said := aims.flatMap (fun a => a.2.2.map (a.1, ·)), attack, speed })

/-- The input that a scenario word stands for. -/
def Verb.input (creature : String → Option CreatureId) (verb : String → Option Verb)
    (words : List String) (areas : List (String × Fact) := []) : Verb → Option Input
  | .action id => do
    let (targets, facts) ← readAims creature verb words areas
    pure (.command (.use id targets facts))
  | .telling id fact => do
    let (targets, facts) ← readAims creature verb words areas
    pure (.command (.use id [] { facts with said := targets.map (·, fact) ++ facts.said }))
  | .reaction id => do
    let (targets, facts) ← readAims creature verb words areas
    if targets = [] then pure (.react id facts) else none
  | .legend id => do
    let (targets, facts) ← readAims creature verb words areas
    pure (.legend id targets facts)

/-- One word can stand for several reactions: a Shield against a hit, and one against a Magic Missile. It means the one that is offered. -/
def Input.meant (verbs : List (String × Verb)) (s : State) : Input → Input
  | .react id facts =>
    match s.stack with
    | .offer _ spec _ :: _ => .react (if verbs.any fun
        | (w, .reaction id') => id' == id && verbs.any fun
          | (w', .reaction o) => w' == w && o == spec.id
          | _ => false
        | _ => false then spec.id else id) facts
    | _ => .react id facts
  | i => i

/-- `n` legendary actions, all of them ready. -/
def Creature.legend (n : Nat) (c : Creature) : Creature :=
  { c with legendaryActions := n, budget := { c.budget with legendary := n } }

/-- Adds a feature and, if it needs one, a resource to a sheet. -/
def Creature.learn (f : Feature) (uses : Option (Resource × Nat) := none) (c : Creature) :
    Creature :=
  { c with
    features := f :: c.features
    resources := match uses with | none => c.resources | some (r, n) => grantUses r n c.resources }

end Dnd
