import Dnd.Module

/-!
# Weapon attack, Second Wind and Sacred Flame as data
-/

namespace Dnd.Basic

/-- SRD "Making an Attack": roll to hit, and on a hit roll the weapon's damage. -/
def weaponHit : List Instr :=
  [{ op := .attackRoll .weapon }, { op := .damage [.weapon], guard := .hit }, { op := .aftermath, guard := .hit }]

/-- The same with something else added to the dice than usual. -/
def hitWith (bonus : Bonus) : List Instr :=
  [{ op := .attackRoll .weapon },
   { op := .damage [{ dice := .weapon, bonus := bonus, type := .weapon }], guard := .hit },
   { op := .aftermath, guard := .hit }]

/-- SRD "Attack [Action]". The target is another creature: the SRD does not say so for
attacks as it does for spells ("Targeting Yourself"), this model does. The attacks that Extra Attack adds are put aside for
`attackAgain`. -/
def attack : ActionSpec where
  id := ⟨1⟩
  magic := .mundane
  cost := { budget := { actions := 1 } }
  targeting := .creatures 1 (others := true)
  body := { op := .gain .attack .extraAttacks } :: weaponHit

/-- SRD "Unarmed Strike": every creature has it. 1 + Strength modifier Bludgeoning, with Proficiency. For a
stat block none of whose attacks is in the model. -/
def unarmed (c : AbilityScores) : Weapon where
  diceCount := 0
  diceSides := 1
  ability := .str
  damageType := .bludgeoning
  flat := some (1 + abilityMod c.str)
  tags := [.unarmed]

/-- One more attack of an Attack action already taken. -/
def attackAgain : ActionSpec where
  id := ⟨2⟩
  magic := .mundane
  cost := { budget := { attacksLeft := 1 } }
  targeting := .creatures 1 (others := true)
  body := weaponHit

/-- On the sheet of a creature that attacks as its stat block says, by name, and may have a
Multiattack. -/
def statBlock : Feature := ⟨5⟩

/-- One attack of a stat block with a name or a price of its own. As the action of its own, with the id
`id`, and as one attack that is owed, by Multiattack for example, with the next id. `n` is the number of
the attack in the stat block. `limits` and `uses` are what either way of making it costs besides, such as a
mark that has to recharge. Then the attack is `Weapon.limited`. -/
def named (id n : Nat) (limits : List Mark := []) (uses : Option (Resource × Nat) := none) : List ActionSpec :=
  let body := weaponHit
  [{ id := ⟨id⟩, magic := .mundane, requires := [.hasFeature statBlock]
     cost := { budget := { actions := 1 }, resource := uses, marks := limits }
     targeting := .creatures 1 (others := true), attack := some n, body },
   { id := ⟨id + 1⟩, magic := .mundane, requires := [.hasFeature statBlock]
     cost := { budget := { attacksLeft := 1 }, resource := uses, marks := limits }
     targeting := .creatures 1 (others := true), attack := some n, body }]

/-- What a hit with attack `n` of a stat block does besides its damage, however the attack came about: by the
Attack action, Multiattack, an Opportunity Attack or a legendary action. It runs after the damage, with the attacker as the
source. `sizes` is "if the target is Large or smaller". -/
def onHit (id : Nat) (feature : Feature) (n : Nat) (body : List Instr) (sizes : Option Size := none) : ReactionSpec where
  id := ⟨id⟩
  magic := .mundane
  trigger := .struck
  role := .source
  requires := [.hasFeature feature]
  targetRequires := (sizes.map Requirement.sizeUpTo).toList
  occasions := [[.attack n]]
  aim := .target
  forced := true
  body := body

/-- One attack of a stat block as a legendary action. -/
def legendary (id n : Nat) (limits : List Mark := []) : ActionSpec where
  id := ⟨id⟩
  magic := .mundane
  requires := [.hasFeature statBlock, .othersTurn]
  cost := { budget := { legendary := 1 }, marks := limits }
  targeting := .creatures 1 (others := true)
  attack := some n
  body := weaponHit

/-- SRD "Multiattack": an action that owes the attacks that the creature's `Passive.multiattack`
names. Each one is then made as an owed attack. -/
def multiattack : ActionSpec where
  id := ⟨5⟩
  magic := .mundane
  requires := [.hasFeature statBlock]
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .gain .attack .multiattack }]

/-- SRD "Prone": standing up costs half your Speed. -/
def standUp : ActionSpec where
  id := ⟨6⟩
  magic := .mundane
  requires := [.has .prone]
  cost := { halfSpeed := true }
  targeting := .self
  body := [{ op := .endEffect (.condition .prone) .source }]

/-- SRD "Fighter", "Second Wind": a Bonus Action and one use, 1d10 + level. -/
def secondWind : ActionSpec where
  id := ⟨3⟩
  magic := .mundane
  requires := [.hasFeature .secondWind]
  cost := { budget := { bonusActions := 1 }, resource := some (.secondWind, 1) }
  targeting := .self
  body := [{ op := .heal (.dice (.flat 1) 10) .level }]

/-- SRD "Sacred Flame": Dexterity save or 1d8 Radiant, more dice at higher levels.
The caster is a Cleric, so the ability is Wisdom. -/
def sacredFlame : ActionSpec where
  id := ⟨4⟩
  magic := .cantrip
  requires := [.hasFeature .sacredFlame]
  cost := { budget := { actions := 1 } }
  targeting := .creatures 1
  body :=
    [{ op := .saveRoll .dex (.spell .wis) (cover := false) },
     { op := .damage [{ dice := .dice .cantrip 8, type := .fixed .radiant }], guard := .notSaved }]

def module : Module where
  rules := { actions := [attack, attackAgain, secondWind, sacredFlame, multiattack, standUp] }
  verbs := [("attack", .action attack.id), ("attack-again", .action attackAgain.id),
    ("multiattack", .action multiattack.id), ("stand-up", .action standUp.id),
    ("second-wind", .action secondWind.id), ("sacred-flame", .action sacredFlame.id)]

/-! ## The rules in SRD terms -/

section
variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d : Creature} {n : Nat}

/-- SRD "Spell Save DC" for a Cleric: 8 + Wisdom modifier + Proficiency Bonus. -/
theorem sacred_flame_dc (h : c.casting = none) (hb : c.dcBonus = 0)
    (he : ∀ e ∈ c.effects, e.kind.spellDc = 0) :
    ((DcSource.spell .wis).eval c n : Int) = 8 + c.mod .wis + profBonus c.level := by
  have he : ∀ e ∈ c.counting, e.kind.spellDc = 0 := fun e h => he e (Creature.mem_counting h)
  have he : (c.counting.map (·.kind.spellDc)).sum = 0 := by
    revert he; induction c.counting with
    | nil => simp
    | cons e l ih => intro he; simp_all
  have h : c.spellDC .wis = spellSaveDC c .wis := by simp [Creature.spellDC, Creature.castWith, h, hb, he]
  exact (congrArg Int.ofNat h).trans (spellSaveDC_eq c .wis)

/-- Sacred Flame rolls 1d8, 2d8, 3d8 or 4d8. -/
theorem sacred_flame_dice :
    (DiceSource.dice .cantrip 8).eval c = (1 + (if 5 ≤ c.level then 1 else 0)
      + (if 11 ≤ c.level then 1 else 0) + (if 17 ≤ c.level then 1 else 0), 8) := by
  simp [DiceSource.eval, DiceCount.eval, cantripDice_eq]

/-- Second Wind spends a Bonus Action and one use. -/
theorem second_wind_spent (h : c.lacks secondWind.cost = none) :
    (c.pay secondWind.cost).budget.bonusActions + 1 = c.budget.bonusActions ∧
      (c.pay secondWind.cost).uses .secondWind + 1 = c.uses .secondWind :=
  ⟨(pay_exact h).2.1, (pay_exact h).2.2.2.2.2 _ _ rfl⟩

end

end Dnd.Basic
