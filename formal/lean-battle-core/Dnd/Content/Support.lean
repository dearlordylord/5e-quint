import Dnd.Features.AttackAction
import Dnd.Features.Basic
import Dnd.Zones

/-!
# What the generated modules share

`tools/port/port.py` writes the other files of this folder. This one is written by hand.
-/

namespace Dnd.Content

/-- The spellcasting abilities. A spell is there once for each, with a feature of its own: who learned it
as a Wizard uses Intelligence. `v` numbers the variants of a rule. -/
def casters : List (Nat × Ability) := [(0, .int), (1, .wis), (2, .cha)]

/-- The levels of slot from `low` to `high`. Casting with each one is an action of its own. -/
def slots (low high : Nat) : List Nat := List.range' low (high + 1 - low)

/-- As many creatures as the caller names: an area, or "any number". -/
def everybody : Nat := 1000

/-- Places that belong to no rule: the caller says who stands in the light with `in-sunlight` and `in-bright-light`, and who is `underwater`
or `in-running-water`. -/
def sunlight : EffectId := ⟨9990⟩
def brightLight : EffectId := ⟨9991⟩
def underwater : EffectId := ⟨9992⟩
def runningWater : EffectId := ⟨9994⟩

/-- The creature of a stat block, in the team of the creature that had the place before. -/
def become (sheet c : Creature) : Creature := { sheet with team := c.team }

/-- Attack `n` of a stat block, if it has a price of its own: an action, and with the next id one owed by
Multiattack. Only creatures with the feature `f` have it. -/
def strike (f id n : Nat) (limits : List Mark := [])
    (uses : Option (Resource × Nat) := none) : List ActionSpec :=
  (Basic.named id n limits uses).map fun a => { a with requires := [.hasFeature ⟨f⟩, .hasFeature Basic.statBlock] }

/-- One more attack with the same weapon, as the answer to an attack: Cleave, Horde Breaker. `bonus` is what it adds to
its dice. -/
def followUp (bonus : Bonus := .weaponAbility) : List Instr := Basic.hitWith bonus

/-- A feature that spends from a pool of the class. The first such feature of a sheet brings the pool. -/
def sharing (f : Feature) (pool : Resource) (n : Nat) (c : Creature) : Creature :=
  c.learn f (if c.resources.any (·.1 == pool) then none else some (pool, n))

/-- What a corrosive creature does to a nonmagical weapon that hurts it: "a cumulative −1 penalty to attack rolls". Whether the
weapon is one is for the caller (`corrodes`, said of the target). There is one for each attack `n` of the attacker. -/
def corroded (first n : Nat) : EffectKind where
  id := ⟨first + n⟩
  expiry := .never
  modifiers := [{ of := [.attack n], toHit := .flat (-1) }]
  stacks := true

def corrodible : EffectId := ⟨9993⟩

def corrosion (f : Feature) (first n : Nat) (posthumous : Bool) : ReactionSpec where
  id := ⟨first + 2 * n + posthumous.toNat⟩
  magic := .mundane
  trigger := .struck
  role := .target
  requires := [.hasFeature f]
  occasions := [[.attack n, .told (.inside corrodible), .didDamage]]
  aim := .source
  forced := true
  posthumous := posthumous
  body := [{ op := .applyEffect (corroded first n) .target }]

end Dnd.Content
