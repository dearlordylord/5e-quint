import Dnd
import Lean.Data.Json

/-!
# Case file -> Lean model -> raw observation log

`oracle-lean [--content] <sheets.json> <case.json>...` prints one JSON document per case. With `--serve` it takes the cases
from its input instead, one in each line, and answers each at once, for `oracle/fuzz`. `compare.mjs`
turns it and the log of the TypeScript engine into the same lines. Nothing here knows a rule:
words come from `Dnd.modules`, effects are printed by id.
-/

open Dnd
open Lean (Json)

namespace OracleRun

abbrev Result := Except String

def abilityNames : List (String × Ability) :=
  [("str", .str), ("dex", .dex), ("con", .con), ("int", .int), ("wis", .wis), ("cha", .cha)]

def damageTypes : List (String × DamageType) :=
  [("acid", .acid), ("bludgeoning", .bludgeoning), ("cold", .cold), ("fire", .fire),
   ("force", .force), ("lightning", .lightning), ("necrotic", .necrotic), ("piercing", .piercing),
   ("poison", .poison), ("psychic", .psychic), ("radiant", .radiant), ("slashing", .slashing),
   ("thunder", .thunder)]

/-- A value of an enumeration by its own name. -/
def called {α : Type} [Repr α] (all : List α) : List (String × α) :=
  all.map fun a => (((toString (repr a)).splitOn ".").getLast!, a)

def creatureTypes : List (String × CreatureType) :=
  called [.aberration, .beast, .celestial, .construct, .dragon, .elemental, .fey, .fiend, .giant,
    .humanoid, .monstrosity, .ooze, .plant, .undead]

def sizes : List (String × Size) := called [.tiny, .small, .medium, .large, .huge, .gargantuan]

def conditionNames : List (String × ConditionTag) :=
  called [.blinded, .charmed, .deafened, .exhaustion, .frightened, .grappled, .incapacitated,
    .invisible, .paralyzed, .petrified, .poisoned, .prone, .restrained, .stunned, .unconscious]

def weapon (count sides : Nat) (ability : Ability) (damageType : DamageType) : Weapon :=
  { diceCount := count, diceSides := sides, ability, damageType }

/-- SRD "Weapons", with the ability that the sheets of `sheets.json` use. -/
def weapons : List (String × Weapon) :=
  [("longsword", weapon 1 8 .str .slashing), ("mace", weapon 1 6 .str .bludgeoning),
   ("dagger", weapon 1 4 .dex .piercing), ("shortsword", weapon 1 6 .dex .piercing),
   -- Only the goblin has it here. SRD "Goblin Warrior": 1d4 more if the roll had Advantage.
   ("scimitar", { weapon 1 6 .dex .slashing with
      riders := [{ dice := .dice (.flat 1) 4, type := .weapon, needs := .advantage }] })]

def look {α : Type} (what : String) (table : List (String × α)) (word : String) : Result α :=
  match table.lookup word with
  | some a => .ok a
  | none => .error s!"unsupported: Lean has no {what} {word}"

/-- A field that may be missing. -/
def field (α : Type) [Lean.FromJson α] (j : Json) (key : String) (default : α) : Result α :=
  match j.getObjVal? key with
  | .ok v => Lean.fromJson? v
  | .error _ => .ok default

def strings (j : Json) (key : String) : Result (List String) := field (List String) j key []

/-- A case may override either profile's default team; invalid labels refuse setup. -/
def readTeam (entry : Json) (default : Team) : Result Team := do
  let fallback := match default with | .party => "party" | .foes => "foes"
  look "team" [("party", Team.party), ("foes", Team.foes)] (← field String entry "team" fallback)

/-! ## Roster -/

/-- What a feature or spell on the sheet does to the creature. -/
def learn (word : String) : Result (Creature → Creature) :=
  match word with
  | "second-wind" => .ok (Creature.learn .secondWind (some (.secondWind, 1)))
  | "sacred-flame" => .ok (Creature.learn .sacredFlame)
  | _ => match modules.findSome? (·.grants.lookup word) with
    | some f => .ok f
    | none => .error s!"unsupported: Lean has no rule for {word}"

def slotResources : List Resource := (List.range 9).map fun n => .spellSlot (n + 1)

/-! ### Rules of the translator

`tools/port` writes a rule once for each spellcasting ability: `srd-fireball.int`. A creature with a content
sheet uses those, and says the words of the case, as everybody else: `fireball`, `fireball/4`, `claw`. -/

/-- SRD "Spellcasting" of each class. -/
def castingAbility : List (String × String) :=
  [("cleric", "wis"), ("druid", "wis"), ("ranger", "wis"), ("wizard", "int"), ("sorcerer", "cha"),
   ("warlock", "cha"), ("bard", "cha"), ("paladin", "cha")]

/-- What a word of the case means for one creature. -/
structure Speaker where
  /-- `srd-brown-bear`: its named attacks and saves are words behind this. -/
  monster : Option String := none
  attacks : List (String × Nat) := []
  ability : String := "int"
  cls : String := ""

/-- `brown_bear` as the translator writes it. -/
def srd (id : String) : String := "srd-" ++ id.replace "_" "-"

/-- The names that a spell or feature of a character can have, without the slot. -/
def Speaker.names (sp : Speaker) (word : String) : List String :=
  [s!"srd-{word}.{sp.ability}", s!"srd-{word}", s!"srd-{sp.cls}-{word}"] ++
    -- A die that somebody else has given.
    ["bard", "species-halfling", "species-human", "orc", "feat"].map (s!"srd-{·}-{word}")

/-- The same with the slot or choice behind the `/`. -/
def Speaker.long (sp : Speaker) (word : String) : List String :=
  match word.splitOn "/" with
  | [w] => sp.names w
  | w :: rest => (sp.names w).map (· ++ "/" ++ "/".intercalate rest)
  | [] => []

/-- The word of the model, and the number of the attack if it is an ordinary attack of a stat block. -/
def Speaker.word (sp : Speaker) (word : String) : String × List String :=
  let known (w : String) : Bool := modules.any fun m => (m.verbs.lookup w).isSome
  match sp.monster with
  | some m =>
    -- `mage:fireball` in the cases for the hand-written lists.
    let word := (word.splitOn ":").getLastD word
    if known s!"{m}.{word}" then (s!"{m}.{word}", []) else
    let again := word.endsWith "-again"
    match sp.attacks.lookup (if again then (word.dropEnd 6).toString else word) with
    | some n => (if again then "attack-again" else "attack", [s!"#{n}"])
    | none => (word, [])
  | none => (((sp.long word).find? known).getD word, [])

/-- `srd-hellish-rebuke.cha` in the words of a case. -/
def plain (word : String) : String :=
  if !word.startsWith "srd-" then word else
  let short := (((word.drop 4).toString.splitOn ".").headD "").splitOn "/" |>.headD ""
  -- Features have their class in front: `rogue-sneak-attack`.
  (("species-halfling" :: "species-human" :: "orc" :: "feat" :: "rogue" :: "fighter" :: "monk" :: "barbarian" :: castingAbility.map (·.1)).findSome? fun cls =>
    if short.startsWith (cls ++ "-") then some (short.drop (cls.length + 1)).toString else none).getD short

structure Named where
  name : String
  speaker : Option Speaker
  /-- The resources that the log reports, by word. -/
  uses : List (String × Resource)
  slots : List Resource

/-- A stat block of the translator: all its numbers are generated. Only Hit Points are of the case. -/
def readStatBlock (name monster : String) (sheet entry : Json) : Result (Named × Creature) := do
  -- What the stat block leaves open: `"choice": "acid"` of a Half-Dragon is `srd-half-dragon/acid`.
  let variant := match sheet.getObjValAs? String "choice" with | .ok c => "/" ++ c | .error _ => ""
  let some become := modules.findSome? (·.grants.lookup (srd monster ++ variant))
    | throw s!"unsupported: the translator has no {monster}{variant}"
  let c := become { team := ← readTeam entry .foes, type := .ooze, level := 1, abilities := ⟨1, 1, 1, 1, 1, 1⟩, maxHp := 1, hp := 1
                    armorClass := 1, weapon := weapon 1 1 .str .acid }
  let hp ← field Nat entry "hp" c.maxHp
  let numbers ← field (Lean.Json) sheet "attacks" (.mkObj [])
  let attacks ← match numbers with
    | .obj m => m.toList.mapM fun (k, v) => do pure (k, ← v.getNat?)
    | _ => pure []
  let attacks := match sheet.getObjValAs? String "weapon" with
    | .ok _ => ("attack", 0) :: attacks
    | .error _ => attacks
  return ({ name, speaker := some { monster := some (srd monster), attacks }, slots := []
            uses := (c.resources.filter (·.1.id == 347)).map fun r => ("legendary-resistance", r.1) },
    { c with hp, tempHp := ← field Nat entry "tempHp" 0, life := if hp = 0 then .dying else .alive })

/-- The sheet's numbers are taken as they are. The resource of a feature is the one that learning
it adds. -/
def readCreature (content : Bool) (sheet entry : Json) : Result (Named × Creature) := do
  let name ← entry.getObjValAs? String "id"
  let strict := (sheet.getObjVal? "content").toOption.isSome
  -- A stat block without a translation keeps its hand-written rules.
  let content := strict || (content && (match sheet.getObjValAs? String "monster" with
    | .ok m => modules.any (·.grants.any (fun g => g.1 == srd m || g.1.startsWith (srd m ++ "/")))
    | .error _ => true))
  let cls ← field String sheet "class" ""
  if content then
    if let .ok monster := sheet.getObjValAs? String "monster" then
      return ← readStatBlock name monster sheet entry
  let speaker : Speaker := { cls, ability := (castingAbility.lookup cls).getD "int" }
  let learn (word : String) : Result (Creature → Creature) :=
    if !content then learn word else
    match (speaker.names word).findSome? fun w => modules.findSome? (·.grants.lookup w) with
    | some f => .ok f
    | none => if strict then .error s!"unsupported: the translator has no {word}" else learn word
  let monster := (sheet.getObjVal? "monster").toOption.isSome
  let maxHp ← sheet.getObjValAs? Nat "maxHp"
  let hp ← field Nat entry "hp" maxHp
  let base : Creature :=
    { team := ← readTeam entry (if monster then .foes else .party)
      speed := (← field Nat sheet "speed" 30) / 5
      speeds := ← [("fly", SpeedKind.fly), ("swim", .swim), ("climb", .climb), ("burrow", .burrow)].filterMapM
        fun (word, kind) => do
          let feet ← field Nat sheet word 0
          pure (if feet = 0 then none else some (kind, feet / 5))
      size := ← look "size" sizes (← field String sheet "size" "medium")
      type := ← look "creature type" creatureTypes (← field String sheet "type" "humanoid")
      level := ← sheet.getObjValAs? Nat "level"
      abilities := ← match ← sheet.getObjValAs? (List Nat) "abilities" with
        | [str, dex, con, int, wis, cha] => pure { str, dex, con, int, wis, cha }
        | _ => throw "six ability scores"
      maxHp, hp
      tempHp := ← field Nat entry "tempHp" 0
      life := if hp = 0 then .dying else .alive
      armorClass := ← sheet.getObjValAs? Nat "ac"
      -- A content sheet takes its weapon from the translator, below.
      weapon := ← match look "weapon" weapons (← sheet.getObjValAs? String "weapon") with
        | .ok w => .ok w
        | .error e => if content then .ok (OracleRun.weapon 1 1 .str .acid) else .error e
      saveProficiencies := ← (← strings sheet "saves").mapM (look "ability" abilityNames)
      resistances := ← (← strings sheet "resistances").mapM (look "damage type" damageTypes)
      vulnerabilities := ← (← strings sheet "vulnerabilities").mapM (look "damage type" damageTypes)
      immunities := ← (← strings sheet "immunities").mapM (look "damage type" damageTypes)
      conditionImmunities := ← (← strings sheet "conditionImmunities").mapM (look "condition" conditionNames)
      diesAtZero := monster }
  let known := (← strings sheet "features") ++ (← strings sheet "cantrips")
  let mut c := base
  let mut uses := []
  for word in known.eraseDups do
    let f ← learn word
    match (f c).resources.find? fun (r, n) => n > usesOf r c.resources with
    | some (r, learned) =>
      let n ← match sheet.getObjVal? "uses" with
        | .ok j => if content then pure learned else field Nat j word learned
        | .error _ => pure learned
      uses := uses ++ [(word, r)]
      c := { f c with resources := (r, n) :: (f c).resources }
    | none => c := f c
  -- Spells that Lean lacks stay unknown to it: a case that casts one is refused or unsupported.
  for word in ← strings sheet "spells" do
    if let .ok f := learn word then c := f c
  let slots ← field (List Nat) sheet "slots" []
  let own := slotResources.take slots.length
  if content then
    -- The weapon and the armor of the sheet by their own records.
    let use := match sheet.getObjValAs? String "weaponUse" with | .ok u => "/" ++ u | .error _ => ""
    let weapon ← sheet.getObjValAs? String "weapon"
    let names := [s!"{srd ("weapon_" ++ weapon)}{use}", s!"{srd ("weapon_" ++ weapon)}/dex"]
    let some wield := names.findSome? fun w => modules.findSome? (·.grants.lookup w)
      | throw s!"unsupported: the translator has no weapon {weapon}{use}"
    c := wield c
    -- The other hand holds the attack that comes next.
    if let .ok other := sheet.getObjValAs? String "offHandWeapon" then
      let name := srd ("weapon_" ++ other)
      let some wield := [name ++ "/dex", name].findSome? fun w => modules.findSome? (·.grants.lookup w)
        | throw s!"unsupported: the translator has no weapon {other}"
      c := { c with moreAttacks := c.moreAttacks ++ [(wield c).weapon] }
    if let .ok armor := sheet.getObjValAs? String "armor" then
      let some wear := modules.findSome? (·.grants.lookup (srd ("armor_" ++ armor)))
        | throw s!"unsupported: the translator has no armor {armor}"
      c := wear c
    -- `"items": ["ring-of-protection", "wand-of-fireballs"]`. A staff has one rule for all and one for the ability of its holder.
    for item in ← strings sheet "items" do
      -- `potion-of-resistance/fire`: what is in the bottle is said by the word that drinks it.
      let grants (word : String) := (speaker.names word).filterMap fun w => modules.findSome? (·.grants.lookup w)
      let found := if (grants item).isEmpty then grants ((item.splitOn "/").headD "") else grants item
      if found.isEmpty then throw s!"unsupported: the translator has no item {item}"
      let before := c.resources
      c := found.foldl (fun c f => f c) c
      if let some (r, _) := c.resources.find? fun (r, n) => n > usesOf r before then uses := uses ++ [((item.splitOn "/").headD "", r)]
  c := { c with resources := own.zip slots ++ c.resources.filter (!slotResources.contains ·.1) }
  return ({ name, speaker := if content then some speaker else none, uses, slots := own }, c)

/-! ## Inputs -/

def verb? (word : String) : Option Verb := modules.findSome? (·.verbs.lookup word)

/-- Words of the modules, and two about sight that no other caller has needed: Blindsight and Truesight against the Invisible condition. -/
def areas : List (String × Fact) :=
  [("seen-though-invisible", .seenThoughInvisible), ("sees-invisible-source", .seesInvisibleSource)] ++ modules.flatMap (·.words)

def d20? (n : String) : Option D20 :=
  n.toNat?.bind fun n => if h : 1 ≤ n ∧ n ≤ 20 then some ⟨n, h⟩ else none

/-- Admit the requested faces before replacing each group by its total. Fixed groups roll
nothing. Bonus dice retain only a span, so their individual sizes are not inferred. -/
def diceGroupTotals : List DiceGroup → List Nat → Option (List Nat)
  | [], [] => some []
  | [], _ => none
  | g :: gs, faces =>
    if g.fixed then (g.least :: ·) <$> diceGroupTotals gs faces else
    let count := g.count + g.extra.lo.toNat
    let own := faces.take count
    let base := own.take g.count
    let extra := own.drop g.count
    let valid := own.length == count && base.all (fun n => 1 ≤ n && n ≤ g.sides) &&
      extra.all (1 ≤ ·) && decide (g.extra.lo ≤ (extra.sum : Int) ∧ (extra.sum : Int) ≤ g.extra.hi)
    if valid then (own.sum :: ·) <$> diceGroupTotals gs (faces.drop count) else none

def parseInput (named : List Named) (who : Option CreatureId) (groups : List DiceGroup) (line : String) : Result Input :=
  match (line.splitOn " ").filter (· ≠ "") with
  | "end" :: args =>
    match readAims (fun name => some ((named.map (·.name)).idxOf name)) verb? args areas with
    | some (_, facts) => .ok (.command (.endTurn facts))
    | none => .error s!"bad line {line}"
  | "decline" :: _ => .ok .decline
  | "d20" :: args =>
    let args := args.filter (!·.startsWith "for=")
    let (signed, faces) := args.partition fun a => a.startsWith "+" || a.startsWith "-"
    let extra := (signed.filterMap fun a => ((a.dropPrefix "+").toString).toInt?).sum
    match faces.map d20? with
    | [some a] => .ok (.d20 a none extra)
    | [some a, some b] => .ok (.d20 a (some b) extra)
    | _ => .error s!"bad d20 line {line}"
  | "dice" :: faces =>
    let faces := faces.filter (!·.startsWith "for=")
    match faces.mapM (·.toNat?) with
    | some faces => match diceGroupTotals groups faces with
      | some totals => .ok (.dice totals)
      | none => .error s!"bad dice line {line}"
    | none => .error s!"bad dice line {line}"
  | word :: args =>
    let names := named.map (·.name)
    let (word, more) := match who.bind (named[·]?) |>.bind (·.speaker) with
      | some sp => sp.word word
      | none => (word, [])
    let args := args ++ more
    match verb? word with
    | some verb => match verb.input (fun name => some (names.idxOf name)) verb? args areas with
      | some i => .ok i
      | none => .error s!"bad line {line}"
    | none => .error s!"unsupported: Lean has no word {word}"
  | [] => .error "empty input"

/-! ## Observation -/

def text (s : String) : Json := .str s
def nat (n : Nat) : Json := .num n
def int (n : Int) : Json := .num n

def showMode : RollMode → String
  | .normal => "normal"
  | .advantage => "advantage"
  | .disadvantage => "disadvantage"

def showLife : Life → String
  | .alive => "alive"
  | .dying => "dying"
  | .dead => "dead"

def showSpan (e : Span) : Json := .arr #[int e.lo, int e.hi]

/-- One public decision, split into hit and miss timings by the generated model.
Colossus Slayer is a different selected option and is deliberately not an alias. -/
def publicReactionWord (id : ReactionId) : Option String :=
  if id == Content.RangerHuntersPrey.horde.id || id == Content.RangerHuntersPrey.hordeAfterMiss.id then
    some "hunters-prey.horde"
  else none

def reactionWord (id : ReactionId) : String :=
  (publicReactionWord id).getD (((modules.flatMap (·.verbs)).findSome? fun
    | (word, .reaction id') => if id = id' then some word else none
    | _ => none).map plain |>.getD s!"reaction-{id.id}")

/-- Route a declared public decision only to its currently offered timing.
Keep the caller's facts, and leave unrelated or absent offers to reject normally. -/
def publicReactionInput (s : State) : Input → Input
  | .react id facts =>
    match s.stack.head?.bind (·.need allRules s), publicReactionWord id with
    | some (.choice offered ..), some word =>
      .react (if publicReactionWord offered == some word then offered else id) facts
    | _, _ => .react id facts
  | input => input

def ask (names : List String) (s : State) : Json :=
  let name (id : CreatureId) : Json := text (names.getD id "?")
  let save (ctx : Ctx) (a : Ability) (mode : RollMode) (extra : Span) := Json.mkObj
    [("kind", text "save"), ("by", name ctx.target),
     ("ability", text ((abilityNames.find? (·.2 == a)).map (·.1) |>.getD "?")),
     ("mode", text (showMode mode)), ("extra", showSpan extra)]
  match s.winner, s.stack with
  | some w, _ => .mkObj [("kind", text "finished"), ("winner", text (if w = .party then "party" else "foes"))]
  | none, [] => .mkObj [("kind", text "command")]
  | none, f :: _ =>
    match f, f.need allRules s with
    | .offer r _ _, some (.choice id ..) =>
      .mkObj [("kind", text "reaction"), ("by", name r), ("options", .arr #[text (reactionWord id)])]
    | .window r, some .window => .mkObj [("kind", text "legendary-action"), ("by", name r)]
    | .proc ctx ({ op := .attackRoll _, .. } :: _), some (.d20 mode extra) =>
      .mkObj [("kind", text "attack-roll"), ("by", name ctx.source), ("against", name ctx.target),
        ("mode", text (showMode mode)), ("extra", showSpan extra)]
    -- The log says of a save for Concentration that it is one, so that an answer can name it. `compare.mjs` does not look at it.
    | .proc ctx ({ op := .saveRoll a .., .. } :: { op := .endConcentration _, .. } :: _), some (.d20 mode extra) =>
      (save ctx a mode extra).mergeObj (.mkObj [("concentration", .bool true)])
    | .proc ctx ({ op := .saveRoll a .., .. } :: _), some (.d20 mode extra) => save ctx a mode extra
    | .proc ctx ({ op := .saveDamage a .., .. } :: _), some (.d20 mode extra) => save ctx a mode extra
    | .proc ctx ({ op := .deathSave, .. } :: _), some (.d20 mode extra) =>
      .mkObj [("kind", text "death-save"), ("by", name ctx.target), ("mode", text (showMode mode)),
        ("extra", showSpan extra)]
    | .proc ctx ({ op := .reroll _, .. } :: _), some (.d20 mode extra) =>
      .mkObj [("kind", text "reroll"), ("by", name ctx.source), ("mode", text (showMode mode)), ("extra", showSpan extra)]
    | .proc ctx ({ op, .. } :: _), some (.d20 mode extra) =>
      match (s.trial ctx op).bind fun t => (t.way ctx.facts).map (t.who, ·) with
      | some (who, .save a) => save { ctx with target := who } a mode extra
      | some (who, .check a skill) => .mkObj [("kind", text "check"), ("by", name who),
          ("ability", text ((skill.map fun k => ((toString (repr k)).splitOn ".").getLast!).getD
            ((abilityNames.find? (·.2 == a)).map (·.1) |>.getD "?"))),
          ("mode", text (showMode mode)), ("extra", showSpan extra)]
      | none => .mkObj [("kind", text "?")]
    | .proc ctx ({ op := .recharge _, .. } :: _), some (.dice _) =>
      .mkObj [("kind", text "recharge"), ("by", name ctx.target), ("dice", text "1d6")]
    | .proc ctx ({ op := .roll sides, .. } :: _), some (.dice _) =>
      .mkObj [("kind", text "die"), ("by", name ctx.target), ("dice", text s!"1d{sides}")]
    | _, some (.dice groups) =>
      let rolled := groups.filter (!·.fixed)
      let g := rolled.headD { count := 0, sides := 1 }
      let gs := rolled.drop 1
      -- The dice of the first packet, and the possible sums of all the others.
      let extra := gs.foldl (fun e g => e + g.extra + { lo := g.count, width := g.count * (g.sides - 1) }) g.extra
      .mkObj [("kind", text "dice"), ("dice", text s!"{g.count}d{g.sides}"), ("extra", showSpan extra)]
    | _, _ => .mkObj [("kind", text "?")]

def showRejection (e : Rejection) : String := ((toString (repr e)).splitOn ".").getLast!

def observe (named : List Named) (s : State) : Json :=
  let names := named.map (·.name)
  let actor := s.actorId?.getD 0
  let creatures := (named.zip s.roster).zipIdx.map fun ((n, c), id) =>
    (n.name, Json.mkObj
      [("hp", nat c.hp), ("maxHp", nat c.maxHp), ("tempHp", nat c.tempHp),
       ("ac", int (allRules.ac c)), ("life", text (showLife c.life)),
       ("reaction", .bool (c.budget.reactions > 0)),
       ("effects", .arr (c.effects.map (fun e => nat e.kind.id.id) ++
         (conditionNames.filter (c.has ·.2)).map (text ·.1)).toArray),
       ("concentrating", .bool (s.concentrates id)),
       ("slots", .arr (n.slots.map fun r => nat (c.uses r)).toArray),
       ("uses", .mkObj (n.uses.map fun (w, r) => (w, nat (c.uses r))))])
  let budget := ((s.creature? actor).map (·.budget)).getD {}
  let held := (s.creature? actor).any fun c => c.effects.any fun e => (e.kind.barsOn c).contains .movement
  -- N12. A condition that holds a creature fast is compared: its Speed is 0 in both.
  let barred := fun (r : Counter) (of : EffectInstance → Bool) => ((s.creature? actor).map fun c => (c.effects.filter of).any fun e => (e.kind.barsOn c).contains r).getD false
  .mkObj
    [("barred", .arr (([("action", barred .action fun _ => true), ("bonusAction", barred .bonusAction fun _ => true),
        ("movement", barred .movement fun e => e.kind.conditions.isEmpty)].filter (·.2)).map (text ·.1)).toArray),
     ("round", nat s.round), ("actor", text (names.getD actor "?")),
     ("action", nat budget.actions), ("attacks", nat budget.attacksLeft),
     ("bonusAction", nat budget.bonusActions), ("movement", nat (if held then 0 else 5 * (((s.creature? actor).map (·.stepsLeft .walk)).getD 0))),
     ("ask", ask names s), ("creatures", .mkObj creatures)]

/-! ## Running a case -/

/-- `?decline shield` in a block is for the engine that asks about it: `?` lets the other one pass it by. -/
def plainLine (line : String) : String := if line.startsWith "?" then (line.drop 1).toString else line

/-- Is this line an answer of the kind that the Hole wants? `decline shield` declines that one offer, and `d20 7 for=ogre.dex` is a saving
throw of the ogre. -/
def answers (names : List String) (s : State) (line : String) : Bool :=
  let line := plainLine line
  match s.stack.head?.bind (·.need allRules s) with
  | some (.d20 ..) => line.startsWith "d20" && match (line.splitOn " for=")[1]? with
    | none => true
    | some whose =>
      let asked := ask names s
      let said (key : String) := match asked.getObjValAs? String key with | .ok v => v | .error _ => ""
      let what := if (asked.getObjVal? "concentration").toOption.isSome then "concentration" else said "ability"
      said "kind" = "save" && whose = said "by" ++ "." ++ what
  | some (.dice ..) => line.startsWith "dice" && (match (line.splitOn " for=")[1]?, s.stack.head? with
    | some whose, some (.proc ctx _) => names[ctx.target]? == some whose
    | _, _ => true)
  | some (.choice id ..) => line = "decline" || line = "decline " ++ reactionWord id || line ++ "-undead" = "decline " ++ reactionWord id
    || !(line.startsWith "d20" || line.startsWith "dice" || line.startsWith "decline ")
  | some .window => line = "decline" || !(line.startsWith "d20" || line.startsWith "dice" || line.startsWith "decline ")
  | none => false

/-- A line that names what it answers: a decline of one offer, a save of one creature, or the word of the use that is offered. It goes before the others. -/
def named (names : List String) (s : State) (line : String) : Bool :=
  let line := plainLine line
  answers names s line && (line.startsWith "decline " || (line.splitOn " for=").length > 1 ||
    match s.stack.head?.bind (·.need allRules s) with
    -- As many faces as are asked for, and none too high: the die of a feature is not taken for the damage.
    | some (.dice gs) =>
      let faces := ((line.splitOn " ").drop 1).filterMap (·.toNat?)
      let gs := gs.filter (!·.fixed)
      faces.length == (gs.map fun g => g.count + g.extra.lo.toNat).sum && faces.all (· ≤ (gs.map (·.sides)).foldl max 0)
    | some (.choice id ..) => ((line.splitOn " ").headD "").splitOn "/" |>.headD "" |> plain |> (· == reactionWord id)
    | _ => false)

/-- Damage that waited for answers lands without a word (`Op.land`): its roll is empty. -/
def landAll : Nat → State → State
  | 0, s => s
  | n + 1, s => match s.stack.head?.bind (·.need allRules s) with
    | some (.dice gs) => if gs.all (·.fixed) then
        match step allRules s (.dice (gs.map (·.least))) with
        | .ok s' => landAll n s'
        | .error _ => s
      else s
    | _ => s

/-- Declines what the other engine never asks: these answers, and legendary actions. `none`: a case that says nothing about it
(`leanDeclines`). They are text there, see `tools/port/prose`. -/
def silence (ids : Option (List Nat)) : Nat → State → State
  | 0, s => s
  | n + 1, s =>
    let decline := match step allRules s .decline with
      | .ok s' => silence ids n (landAll 99 s')
      | .error _ => s
    match ids, s.stack.head?.bind (·.need allRules s) with
    | some ids, some (.choice id ..) => if ids.contains id.id then decline else s
    | some _, some .window => decline
    | _, _ => s

/-- One line of dice for several dice that are rolled one after the other (Mirror Image): the other engine rolls them all at once. When a
die has decided it, the others do not matter. -/
def eachDie : List String → State → State
  | [], s => s
  | face :: faces, s => match s.stack.head?, face.toNat? with
    | some (.proc _ ({ op := .roll _, .. } :: _)), some n => match step allRules s (.dice [n]) with
      | .ok s' => eachDie faces s'
      | .error _ => s
    | _, _ => s

/-- Listed helpers are silent only when they answer no current choice and are not
an explicit action at a command frontier. Resolve the speaker's generated verb,
not its shortened observation label: `share` and `warding-bond.suffer` name real
choices even though the log calls them `cloaker` and `warding-bond`. -/
def automaticWithoutOffer (automatic : List String) (named : List Named) (s : State) (line : String) : Bool :=
  let raw := (line.splitOn " ").headD ""
  let word := (raw.splitOn "/").headD ""
  let who := match s.stack with
    | .offer r _ _ :: _ => some r
    | _ => s.actorId?
  let speaker := who.bind (named[·]?) |>.bind (·.speaker)
  let resolved := match speaker with
    | some sp => (sp.word raw).1
    | none => raw
  -- Keep malformed slot/option arguments for the parser to refuse, too.
  let families := match speaker with
    | some sp => (sp.word word).1 :: sp.names word
    | none => [word]
  let offered := match s.stack.head?.bind (·.need allRules s) with
    | some (.choice id ..) => modules.any fun m => m.verbs.any fun
      | (w, .reaction id') => id' == id &&
          (w == resolved || families.contains ((w.splitOn "/").headD ""))
      | _ => false
    | _ => false
  let action := s.stack.isEmpty && modules.any fun m => m.verbs.any fun
    | (w, .action _) => w == resolved || families.contains ((w.splitOn "/").headD "")
    | _ => false
  automatic.contains word && !offered && !action

/-- The inputs of one line of the case. In a block the answers go to whatever is asked, in the
model's own order. A refusal ends the block. -/
def advance (automatic : List String) (named : List Named) (unasked : Option (List Nat)) (opening : Bool) : Nat → List String → State → Result (State × Option Rejection)
  | 0, _, s | _, [], s => .ok (s, none)
  | fuel + 1, line :: rest, s => do
    let names := named.map (·.name)
    -- Only what fits nowhere else comes here with a `?`.
    if line.startsWith "?" && !answers names s line then return ← advance automatic named unasked false fuel rest s
    let line := plainLine line
    if automaticWithoutOffer automatic named s line then
      return ← advance automatic named unasked false fuel rest s
    if (line.startsWith "decline " || (line.splitOn " for=").length > 1) && !answers names s line then return (s, some .unexpectedInput)
    let groups := match s.stack.head?.bind (·.need allRules s) with
      | some (.dice gs) => gs
      | _ => []
    let who := match s.stack with
      | .offer r _ _ :: _ => some r
      | _ => s.actorId?
    let (line, others) := match s.stack.head?, line.splitOn " " with
      | some (.proc _ ({ op := .roll _, .. } :: _)), "dice" :: face :: faces => (s!"dice {face}", faces)
      | _, _ => (line, [])
    let input := parseInput named who groups line
    -- The answer to another question, in the words of somebody else.
    if let .error _ := input then
      if ((line.splitOn " ").filter (· ≠ "")).headD "" == "dice" then
        if let some (.dice _) := s.stack.head?.bind (·.need allRules s) then
          return (s, some .diceOutOfBounds)
        return (s, some .unexpectedInput)
      if !opening || !s.stack.isEmpty then return (s, some .unexpectedInput)
    match step allRules s (publicReactionInput s ((← input).meant (modules.flatMap (·.verbs)) s)) with
    | .error e => return (s, some e)
    | .ok s' =>
      let s' := eachDie others s'
      let s' := silence unasked 99 (landAll 99 s')
      let next := ((rest.find? (OracleRun.named names s')).orElse fun _ => rest.find? (answers names s')).getD (rest.headD "")
      advance automatic named unasked false fuel (if rest = [] then [] else next :: rest.erase next) s'

def play (automatic : List String) (named : List Named) (unasked : Option (List Nat)) (inputs : List (List String)) (s : State) : Array Json × Option String := Id.run do
  let mut log := #[Json.mkObj [("input", .null), ("result", text "start"), ("state", observe named s)]]
  let mut s := s
  for block in inputs do
    let input := text (" & ".intercalate block)
    match advance automatic named unasked true block.length block s with
    | .error e => return (log, some e)
    | .ok (s', refusal) =>
      s := s'
      let verdict := match refusal with
        | none => [("result", text "accepted")]
        | some e => [("result", text "rejected"), ("raw", text (showRejection e))]
      log := log.push (.mkObj ([("input", input), ("state", observe named s)] ++ verdict))
  return (log, none)

def runCase (automatic : List String) (content : Bool) (sheets case : Json) : Result (Array Json × Option String) := do
  let roster ← (← case.getObjValAs? (List Json) "roster").mapM fun entry => do
    let sheet ← sheets.getObjVal? (← entry.getObjValAs? String "sheet")
    -- `with` changes fields of the sheet for this case.
    readCreature content (match entry.getObjVal? "with" with | .ok more => sheet.mergeObj more | .error _ => sheet) entry
  let inputs ← (← case.getObjValAs? (List Json) "inputs").mapM fun j =>
    match j with | .str line => .ok [line] | _ => Lean.fromJson? j
  let unasked ← match case.getObjVal? "leanDeclines" with
    | .ok ids => some <$> Lean.fromJson? ids
    | .error _ => .ok none
  let totals ← (← case.getObjValAs? (List Json) "roster").mapM (·.getObjValAs? Int "init")
  match Battle.start (roster.map (·.2)) totals with
  | .error e => throw s!"Lean refuses the roster: {repr e}"
  | .ok s => return play automatic (roster.map (·.1)) unasked inputs s

end OracleRun

open OracleRun in
def report (automatic : List String) (content : Bool) (sheets : Json) (name : String) (read : IO Json) : IO Unit := do
  let started ← IO.monoMsNow
  let case ← read
  let (log, error) := match runCase automatic (content && !(case.getObjVal? "handWritten").toOption.isSome) sheets case with
    | .ok r => r
    | .error e => (#[], some e)
  let ms := (← IO.monoMsNow) - started
  IO.println (Json.mkObj ([("case", text name), ("ms", nat ms), ("log", .arr log)]
    ++ (error.map (("error", text ·))).toList)).compress

open OracleRun in
def main (args : List String) : IO UInt32 := do
  -- `--content`: the rules of the translator, for every creature.
  let content := args.contains "--content"
  let serving := args.contains "--serve"
  let args := args.filter fun a => a ≠ "--content" && a ≠ "--serve"
  let sheetsFile :: files := args | IO.eprintln "usage: oracle-lean <sheets.json> <case.json>..."; return 2
  let read (file : String) : IO Json := do IO.ofExcept (Json.parse (← IO.FS.readFile file))
  let vocabulary ← read "oracle/vocabulary.json"
  let automatic ← IO.ofExcept (vocabulary.getObjValAs? (List String) "automatic")
  let sheets ← read sheetsFile
  if serving then
    let input ← IO.getStdin
    let mut line ← input.getLine
    while line ≠ "" do
      let case := line
      report automatic content sheets "" (IO.ofExcept (Json.parse case))
      (← IO.getStdout).flush
      line ← input.getLine
  for file in files do
    report automatic content sheets ((System.FilePath.fileStem file).getD file) (read file)
  return 0
