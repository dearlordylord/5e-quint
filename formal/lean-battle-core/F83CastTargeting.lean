import Dnd.Step

open Dnd

def f83Actor (team : Team) : Creature :=
  { team, type := .humanoid, level := 3,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 30, hp := 30, armorClass := 15,
    features := [⟨900⟩],
    weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing } }

def f83Action : ActionSpec :=
  { id := ⟨901⟩, magic := .cantrip, cost := { budget := { actions := 1 } },
    targeting := .creatures 1 (others := true), castTargeting := some .self,
    body := [{ op := .attackRoll (.weaponWith .int) },
             { op := .damage [.weapon], guard := .hit }] }

def f83Rules : RuleSet :=
  { actions := [f83Action], passives := [{ feature := ⟨900⟩, contribution := { potent := 1 } }] }

def f83Initial : State :=
  { roster := [f83Actor .party, f83Actor .foes], order := [0, 1], turn := 0 }

def f83AfterMiss : Except Rejection State := do
  let cast ← step f83Rules f83Initial (.command (.use ⟨901⟩ [1] {}))
  step f83Rules cast (.d20 ⟨1, by decide⟩)

#eval match f83AfterMiss with
  | .error e => "SETUP REFUSAL: " ++ reprStr e
  | .ok s => "CAST_AND_WEAPON_MISS_REACHED; continuation=" ++ reprStr s.stack

#eval do
  match f83AfterMiss with
  | .error e => throw (IO.userError ("setup refusal: " ++ reprStr e))
  | .ok s =>
    if s.stack != [] then
      throw (IO.userError "F83: missed Self weapon cast wrongly retains half-damage continuation")
    if (s.creature? 1).map Creature.hp != some 30 then
      throw (IO.userError "F83: missed Self weapon cast damaged victim")

def controlMiss (a : ActionSpec) (potent : Nat := 1) (facts : Facts := {}) : Except Rejection State :=
  let rs := { f83Rules with actions := [a], passives :=
    [{ feature := ⟨900⟩, contribution := { potent } }] }
  run rs f83Initial [.command (.use a.id [1] facts), .d20 ⟨1, by decide⟩]

def checkControl (name : String) (condition : Bool) : IO Unit :=
  if condition then IO.println ("PASS " ++ name) else throw (IO.userError name)

#eval do
  let creature := { f83Action with castTargeting := none }
  match controlMiss creature with
  | .error e => throw (IO.userError ("creature miss setup: " ++ reprStr e))
  | .ok s => checkControl "creature-directed miss retains damage continuation" (!s.stack.isEmpty)
  match run { f83Rules with actions := [creature] } f83Initial [
      .command (.use creature.id [1] {}), .d20 ⟨1, by decide⟩, .dice [6]] with
  | .error e => throw (IO.userError ("creature half damage setup: " ++ reprStr e))
  | .ok s => checkControl "creature-directed miss deals exactly half of six" ((s.creature? 1).map Creature.hp == some 27)
  for (name, action, potent, facts) in [
      ("Self spoof cannot enable Potent", f83Action, 1,
        ({ castTargeting := some (.creatures 1) } : Facts)),
      ("ordinary weapon miss", { f83Action with magic := .mundane }, 1, {}),
      ("leveled spell miss", { creature with magic := .spell 1 }, 1, {}),
      ("no Potent contribution", creature, 0, {})] do
    match controlMiss action potent facts with
    | .error e => throw (IO.userError (name ++ " setup: " ++ reprStr e))
    | .ok s => checkControl name s.stack.isEmpty
  match run f83Rules f83Initial [
      .command (.use f83Action.id [1] {}), .d20 ⟨20, by decide⟩, .dice [2]] with
  | .error e => throw (IO.userError ("Self hit setup: " ++ reprStr e))
  | .ok s => checkControl "Self critical hit deals exactly two damage" ((s.creature? 1).map Creature.hp == some 28)
  let ctx : Ctx := { source := 0, target := 1, saved := some true, facts := creature.told {} }
  checkControl "successful-save eligibility retained"
    (f83Rules.grazes f83Initial ctx (f83Actor .party)
      { op := .damage [.weapon], guard := .notSaved })
  checkControl "creature cast overrides spoofed Self fact"
    ((creature.told { castTargeting := some .self }).castTargeting == some (Targeting.creatures 1 (others := true)))
