import Dnd.Core

/-!
# D20 Tests: roll modes, attack rolls, saving throws

SRD 5.2.1, "Playing the Game" ("D20 Tests"). Nothing here changes a creature or
the state, so there are no frame lemmas.
-/

namespace Dnd

/-! ## Advantage and Disadvantage -/

/-- The face that counts. `normal` uses the first face and ignores the second.
SRD "Playing the Game" ("Advantage/Disadvantage", "Roll Two D20s"). -/
def resolveRoll (mode : RollMode) (first second : D20) : D20 :=
  match mode with
  | .normal => first
  | .advantage => if first.val < second.val then second else first
  | .disadvantage => if second.val < first.val then second else first

/-- Combines the modes granted by every circumstance on one roll. It takes all of
them at once because a pairwise combine is not associative: once Advantage and
Disadvantage cancel, a later Advantage must not revive.
SRD "Playing the Game" ("Advantage/Disadvantage", "They Don't Stack"). -/
def combineRollModes (modes : List RollMode) : RollMode :=
  match modes.contains .advantage, modes.contains .disadvantage with
  | true, false => .advantage
  | false, true => .disadvantage
  | _, _ => .normal

@[simp] theorem resolveRoll_normal (a b : D20) : resolveRoll .normal a b = a := rfl

theorem le_resolveRoll_advantage (a b : D20) :
    a.val ≤ (resolveRoll .advantage a b).val ∧ b.val ≤ (resolveRoll .advantage a b).val := by
  simp only [resolveRoll]; split <;> omega

theorem resolveRoll_advantage_le_max (a b : D20) :
    (resolveRoll .advantage a b).val ≤ max a.val b.val := by
  simp only [resolveRoll]; split <;> omega

theorem resolveRoll_disadvantage_le (a b : D20) :
    (resolveRoll .disadvantage a b).val ≤ a.val ∧ (resolveRoll .disadvantage a b).val ≤ b.val := by
  simp only [resolveRoll]; split <;> omega

theorem min_le_resolveRoll_disadvantage (a b : D20) :
    min a.val b.val ≤ (resolveRoll .disadvantage a b).val := by
  simp only [resolveRoll]; split <;> omega

theorem resolveRoll_advantage_comm (a b : D20) :
    resolveRoll .advantage a b = resolveRoll .advantage b a := by
  apply Subtype.ext; simp only [resolveRoll]; split <;> split <;> omega

theorem resolveRoll_disadvantage_comm (a b : D20) :
    resolveRoll .disadvantage a b = resolveRoll .disadvantage b a := by
  apply Subtype.ext; simp only [resolveRoll]; split <;> split <;> omega

theorem combineRollModes_eq_advantage_iff (modes : List RollMode) :
    combineRollModes modes = .advantage ↔ .advantage ∈ modes ∧ .disadvantage ∉ modes := by
  by_cases ha : .advantage ∈ modes <;> by_cases hd : .disadvantage ∈ modes <;>
    simp [combineRollModes, ha, hd]

theorem combineRollModes_eq_disadvantage_iff (modes : List RollMode) :
    combineRollModes modes = .disadvantage ↔ .disadvantage ∈ modes ∧ .advantage ∉ modes := by
  by_cases ha : .advantage ∈ modes <;> by_cases hd : .disadvantage ∈ modes <;>
    simp [combineRollModes, ha, hd]

theorem combineRollModes_of_both {modes : List RollMode}
    (ha : .advantage ∈ modes) (hd : .disadvantage ∈ modes) :
    combineRollModes modes = .normal := by
  simp [combineRollModes, ha, hd]

/-! ## Attack rolls -/

inductive AttackOutcome
  | miss | hit | critical
  deriving DecidableEq, Repr

/-- SRD "Playing the Game" ("Attack Rolls", "Rolling 20 or 1"): a natural 1
misses, a natural 20 is a Critical Hit, otherwise the total must equal or exceed
the Armor Class. -/
def attackOutcome (face : D20) (bonus : Int) (ac : Int) : AttackOutcome :=
  if face.val = 1 then .miss
  else if face.val = 20 then .critical
  else if ac ≤ (face.val : Int) + bonus then .hit
  else .miss

theorem attackOutcome_natural_one {face : D20} (h : face.val = 1) (bonus : Int) (ac : Int) :
    attackOutcome face bonus ac = .miss := by
  simp [attackOutcome, h]

theorem attackOutcome_natural_twenty {face : D20} (h : face.val = 20) (bonus : Int) (ac : Int) :
    attackOutcome face bonus ac = .critical := by
  simp [attackOutcome, h]

theorem attackOutcome_eq_critical_iff (face : D20) (bonus : Int) (ac : Int) :
    attackOutcome face bonus ac = .critical ↔ face.val = 20 := by
  unfold attackOutcome; grind

theorem attackOutcome_eq_hit_iff (face : D20) (bonus : Int) (ac : Int) :
    attackOutcome face bonus ac = .hit ↔
      face.val ≠ 1 ∧ face.val ≠ 20 ∧ ac ≤ (face.val : Int) + bonus := by
  unfold attackOutcome; grind

/-- A hit stays a hit when the bonus grows and the AC drops. -/
theorem attackOutcome_hit_mono {face : D20} {bonus bonus' : Int} {ac ac' : Int}
    (hb : bonus ≤ bonus') (hac : ac' ≤ ac) (h : attackOutcome face bonus ac = .hit) :
    attackOutcome face bonus' ac' = .hit := by
  rw [attackOutcome_eq_hit_iff] at h ⊢; omega

/-- A higher face never turns a hit or a Critical Hit into a miss. -/
theorem attackOutcome_ne_miss_of_face_le {face face' : D20} {bonus : Int} {ac : Int}
    (hf : face.val ≤ face'.val) (h : attackOutcome face bonus ac ≠ .miss) :
    attackOutcome face' bonus ac ≠ .miss := by
  have := face'.property
  unfold attackOutcome at h ⊢; grind

/-- The score that counts now: that of the sheet, or what an effect raises it to. -/
def Creature.score (c : Creature) (a : Ability) : Nat :=
  (c.effects.map (·.kind.scores.get a)).foldr max (c.abilities.get a)

/-- The ability modifier that counts now. -/
def Creature.mod (c : Creature) (a : Ability) : Int := abilityMod (c.score a)

/-- What an effect adds to numbers that are printed with the modifier of the sheet in them. -/
def Creature.lift (c : Creature) (a : Ability) : Int := c.mod a - abilityMod (c.abilities.get a)

/-- SRD "Playing the Game" ("Attack Rolls"): the weapon's ability modifier plus
the Proficiency Bonus, or the printed bonus of a stat block. The wielder is assumed proficient with
the weapon. -/
def attackBonus (c : Creature) : Int :=
  (c.weapon.toHit.map (· + c.lift c.weapon.ability)).getD (c.mod c.weapon.ability + (profBonus c.level : Int))

theorem attackBonus_sub_abilityMod (c : Creature) (h : c.weapon.toHit = none) :
    attackBonus c - c.mod c.weapon.ability = (profBonus c.level : Int) := by
  simp only [attackBonus, h, Option.map_none, Option.getD_none]; omega

/-! ## Saving throws -/

/-- SRD "Playing the Game" ("Saving Throws", "Proficiency Bonus"). -/
def saveBonus (c : Creature) (a : Ability) : Int := ((c.printedSaves.lookup a).map (· + c.lift a)).getD <|
  c.mod a +
    if a ∈ c.saveProficiencies then (profBonus c.level : Int) else 0

/-- SRD "Ability Checks": the ability modifier, or what the sheet prints for the skill. A skill can be
tested with another ability than its own, and then the difference of the modifiers goes in. -/
def checkBonus (c : Creature) (a : Ability) (skill : Option Skill) : Int :=
  match skill.bind fun k => (c.skills.lookup k).map (·, k) with
  | some (n, k) => n + c.mod a - abilityMod (c.abilities.get k.ability)
  | none => c.mod a

theorem saveBonus_of_proficient {c : Creature} {a : Ability} (h : a ∈ c.saveProficiencies)
    (hp : c.printedSaves.lookup a = none) :
    saveBonus c a = c.mod a + (profBonus c.level : Int) := by
  simp [saveBonus, h, hp]

theorem saveBonus_of_not_proficient {c : Creature} {a : Ability} (h : a ∉ c.saveProficiencies)
    (hp : c.printedSaves.lookup a = none) :
    saveBonus c a = c.mod a := by
  simp [saveBonus, h, hp]

/-- SRD "Playing the Game" ("D20 Tests"): the total must equal or exceed the DC.
"Rolling 20 or 1" covers attack rolls only, so no face succeeds or fails a save
by itself. -/
def saveSucceeds (face : D20) (bonus : Int) (dc : Nat) : Bool :=
  decide ((dc : Int) ≤ (face.val : Int) + bonus)

theorem saveSucceeds_iff (face : D20) (bonus : Int) (dc : Nat) :
    saveSucceeds face bonus dc = true ↔ (dc : Int) ≤ (face.val : Int) + bonus := by
  simp [saveSucceeds]

theorem saveSucceeds_mono {face : D20} {bonus bonus' : Int} {dc : Nat}
    (hb : bonus ≤ bonus') (h : saveSucceeds face bonus dc = true) :
    saveSucceeds face bonus' dc = true := by
  rw [saveSucceeds_iff] at h ⊢; omega

/-- SRD "Spells" / "Character Creation": 8 + spellcasting ability modifier +
Proficiency Bonus. `toNat` clamps a negative value to 0. -/
def spellSaveDC (c : Creature) (a : Ability) : Nat :=
  (8 + c.mod a + (profBonus c.level : Int)).toNat

/-! ## Ability modifier and Proficiency Bonus -/

/-- SRD "Round Down": the modifier is the floor of (score − 10) / 2. -/
theorem abilityMod_floor (s : Nat) :
    2 * abilityMod s ≤ (s : Int) - 10 ∧ (s : Int) - 10 < 2 * abilityMod s + 2 := by
  unfold abilityMod; omega

theorem abilityMod_mono {s t : Nat} (h : s ≤ t) : abilityMod s ≤ abilityMod t := by
  unfold abilityMod; omega

@[simp] theorem abilityMod_ten : abilityMod 10 = 0 := by decide

theorem neg_five_le_abilityMod (s : Nat) : -5 ≤ abilityMod s := by
  unfold abilityMod; omega

theorem abilityMod_le_five {s : Nat} (h : s ≤ 20) : abilityMod s ≤ 5 := by
  unfold abilityMod; omega

theorem profBonus_mono {m n : Nat} (h : m ≤ n) : profBonus m ≤ profBonus n := by
  unfold profBonus; omega

theorem profBonus_low {level : Nat} (h₁ : 1 ≤ level) (h₄ : level ≤ 4) : profBonus level = 2 := by
  unfold profBonus; omega

theorem profBonus_add_four {level : Nat} (h : 1 ≤ level) :
    profBonus (level + 4) = profBonus level + 1 := by
  unfold profBonus; omega

/-- The clamp in `spellSaveDC` never fires: the DC is the exact SRD sum. -/
theorem spellSaveDC_eq (c : Creature) (a : Ability) :
    (spellSaveDC c a : Int) = 8 + c.mod a + (profBonus c.level : Int) := by
  have := neg_five_le_abilityMod (c.score a)
  unfold spellSaveDC Creature.mod; omega

/-! ## Sanity checks -/

example : attackOutcome ⟨10, by decide⟩ 5 15 = .hit := by decide
example : attackOutcome ⟨9, by decide⟩ 5 15 = .miss := by decide
example : saveSucceeds ⟨1, by decide⟩ 12 13 = true := by decide
example : saveSucceeds ⟨20, by decide⟩ 0 21 = false := by decide
example : combineRollModes [.advantage, .disadvantage, .advantage] = .normal := by decide

end Dnd
