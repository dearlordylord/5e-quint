import Dnd.Features.Basic

/-!
# What else an Attack action can be: other things in the place of an attack, two Light weapons, Unarmed Strikes
-/

namespace Dnd.AttackAction

/-- SRD "Attack [Action]", taken without an attack yet. It owes all its attacks, and each of them is made with
`Basic.attackAgain` or replaced by something else (`instead`). -/
def take : ActionSpec where
  id := ⟨390⟩
  magic := .mundane
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .gain .attack (.flat 1) }, { op := .gain .attack .extraAttacks }]

/-- The number of no attack. So a Multiattack does not owe what is paid with it. -/
def noAttack : Nat := 1000

/-- "When you take the Attack action, you can replace one of your attacks with this." -/
def instead (spec : ActionSpec) : ActionSpec :=
  { spec with cost := { spec.cost with budget := { attacksLeft := 1 } }, attack := some noAttack }

/-! ## SRD "Light"

"When you take the Attack action on your turn and attack with a Light weapon, you can make one extra attack as a Bonus
Action later on the same turn. That extra attack must be made with a different Light weapon, and you don't add your
ability modifier to the extra attack's damage unless that modifier is negative." -/

/-- On the sheet of whoever has the mastery property Nick: the extra attack is a part of the Attack action. -/
def nick : Feature := ⟨391⟩

/-- Two-Weapon Fighting: its ability modifier counts. -/
def twoWeapons : Feature := ⟨392⟩

def used : Mark := { id := 390 }

def light (id : Nat) (price : TurnBudget) (needs : List Feature) (bonus : Bonus) : ActionSpec where
  id := ⟨id⟩
  magic := .mundane
  requires := needs.map .hasFeature
  cost := { budget := price, marks := [used], offHand := true }
  targeting := .creatures 1 (others := true)
  body := Basic.hitWith bonus

/-! ## SRD "Unarmed Strike" -/

/-- For a sheet with weapons: one more attack, with the number that comes next. -/
def unarmed (c : Creature) : Creature :=
  { c with moreAttacks := c.moreAttacks ++ [Basic.unarmed c.abilities] }

/-- The weapon in hand becomes one more attack as well, so that another one can take its place as the first. -/
def another (c : Creature) : Creature := { c with moreAttacks := c.moreAttacks ++ [c.weapon] }

def module : Module where
  rules :=
    { actions := [take, light 391 { bonusActions := 1 } [] .weaponRest, light 392 { extras := 1 } [nick] .weaponRest,
        light 393 { bonusActions := 1 } [twoWeapons] .weaponAbility,
        light 394 { extras := 1 } [nick, twoWeapons] .weaponAbility] }
  verbs := [("attack-action", .action take.id), ("light-attack", .action ⟨391⟩), ("light-attack.nick", .action ⟨392⟩),
    ("light-attack.modifier", .action ⟨393⟩), ("light-attack.nick.modifier", .action ⟨394⟩)]
  grants := [("unarmed-strike", unarmed), ("another-weapon", another)]

/-! ## What it owes -/

variable {rs : RuleSet} {s : State} {c : Creature}

/-- An action that opens the Attack action, and may put an effect on whoever takes it, as Sacred Weapon does. -/
def opens (spec : ActionSpec) (k : Option EffectKind) : Prop :=
  spec.targeting = .self ∧ spec.magic.casts = false ∧ spec.announces = none ∧ spec.concentration = false ∧
    spec.cost.budget.actions = 1 ∧
    spec.cost.budget.attacksLeft = 0 ∧ spec.cost.budget.legendary = 0 ∧ spec.shared = [] ∧
    (k.all fun k => !k.mayIncapacitate && k.conditions.isEmpty) = true ∧ spec.body = take.body ++ k.toList.map fun k => { op := .applyEffect k .source }

instance (spec : ActionSpec) (k : Option EffectKind) : Decidable (opens spec k) := inferInstanceAs (Decidable (_ ∧ _))

end Dnd.AttackAction
