import Dnd.Core

/-!
# Character creation and level 2 for Fighter and Cleric (SRD 5.2.1)

`create` and `levelUp` are thin guards over the total functions `build` and
`applyLevelUp`. `create_ok_iff` and `levelUp_ok_iff` tie each guard to an
explicit predicate, so every other theorem is about the total function.

Not modelled (all are real level 1–2 rules):
* Random Generation of scores, species, skills, languages, Origin feats, gold.
* Fighter: Fighting Style, Weapon Mastery, Action Surge, Tactical Mind.
* Cleric: Divine Order, Channel Divinity, spell slots, prepared spells and all
  cantrips except Sacred Flame. With no Divine Order, a Cleric who took
  Protector (Martial weapons, Heavy armor) is rejected here though the SRD
  allows it.
* Longsword is one-handed only (no Versatile 1d10). Chain Mail's Speed and
  Stealth penalties have no field in `Creature`.
* Subclasses and multiclassing.
-/

namespace Dnd.Creation

open Dnd

/-! ## Classes ("Classes", Core Fighter/Cleric Traits and Features tables) -/

inductive Class
  | fighter | cleric
  deriving DecidableEq, Repr

/-- Hit Point Die: D10 per Fighter level, D8 per Cleric level. -/
def Class.hitDie : Class → Nat
  | .fighter => 10
  | .cleric => 8

/-- Saving Throw Proficiencies. -/
def Class.saves : Class → List Ability
  | .fighter => [.str, .con]
  | .cleric => [.wis, .cha]

def Class.features : Class → List Feature
  | .fighter => [.secondWind]
  | .cleric => [.sacredFlame]

/-- Second Wind column of the Fighter Features table. -/
def Class.secondWindMax : Class → Nat → Nat
  | .fighter, level => if level < 4 then 2 else if level < 10 then 3 else 4
  | .cleric, _ => 0

/-! ## Equipment ("Equipment", Weapons and Armor tables) -/

inductive WeaponChoice
  | longsword | mace | shortbow
  deriving DecidableEq, Repr

/-- Damage column; ability per "Attacks" in "Character Creation". -/
def WeaponChoice.weapon : WeaponChoice → Weapon
  | .longsword => { diceCount := 1, diceSides := 8, ability := .str, damageType := .slashing }
  | .mace => { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning }
  | .shortbow => { diceCount := 1, diceSides := 6, ability := .dex, damageType := .piercing }

def WeaponChoice.martial : WeaponChoice → Bool
  | .longsword => true
  | .mace | .shortbow => false

def WeaponChoice.twoHanded : WeaponChoice → Bool
  | .shortbow => true
  | .longsword | .mace => false

inductive ArmorChoice
  | leather | chainShirt | chainMail
  deriving DecidableEq, Repr

def ArmorChoice.heavy : ArmorChoice → Bool
  | .chainMail => true
  | .leather | .chainShirt => false

/-- Armor Class column, before any Shield. -/
def ArmorChoice.baseAc (dexMod : Int) : ArmorChoice → Int
  | .leather => 11 + dexMod
  | .chainShirt => 13 + min dexMod 2
  | .chainMail => 16

/-- Weapon Proficiencies: Fighter has Simple and Martial, Cleric has Simple. -/
def Class.usesWeapon : Class → WeaponChoice → Bool
  | .fighter, _ => true
  | .cleric, w => !w.martial

/-- Armor Training: Fighter has all armor, Cleric has Light and Medium.
Both have Shields. -/
def Class.usesArmor : Class → ArmorChoice → Bool
  | .fighter, _ => true
  | .cleric, a => !a.heavy

/-! ## Ability score generation ("Character Creation", Generate Your Scores) -/

def scores (s : AbilityScores) : List Nat :=
  [s.str, s.dex, s.con, s.int, s.wis, s.cha]

def standardArray : List Nat := [15, 14, 13, 12, 10, 8]

abbrev StandardArray (s : AbilityScores) : Prop := (scores s).Perm standardArray

/-- Ability Score Point Costs table. Scores off the table cannot be bought. -/
def pointCost : Nat → Option Nat
  | 8 => some 0
  | 9 => some 1
  | 10 => some 2
  | 11 => some 3
  | 12 => some 4
  | 13 => some 5
  | 14 => some 7
  | 15 => some 9
  | _ => none

def totalCost : List Nat → Option Nat
  | [] => some 0
  | x :: xs =>
    match pointCost x, totalCost xs with
    | some a, some b => some (a + b)
    | _, _ => none

/-- Point Cost: 27 points to spend. Leaving points unspent is allowed. -/
def PointBuy (s : AbilityScores) : Prop :=
  match totalCost (scores s) with
  | some n => n ≤ 27
  | none => False

instance (s : AbilityScores) : Decidable (PointBuy s) := by
  unfold PointBuy; split <;> infer_instance

abbrev ScoresAdmitted (s : AbilityScores) : Prop := StandardArray s ∨ PointBuy s

/-! ## Background ("Character Origins", Ability Scores) -/

inductive Increase
  | twoAndOne (two one : Ability)
  | oneEach
  deriving DecidableEq, Repr

/-- The three abilities a background lists and how the player spends them. -/
structure Background where
  first : Ability
  second : Ability
  third : Ability
  increase : Increase
  deriving DecidableEq, Repr

def Background.listed (b : Background) : List Ability := [b.first, b.second, b.third]

def Background.IncreaseListed (b : Background) : Prop :=
  match b.increase with
  | .twoAndOne two one => two ∈ b.listed ∧ one ∈ b.listed
  | .oneEach => True

def Background.IncreaseDistinct (b : Background) : Prop :=
  match b.increase with
  | .twoAndOne two one => two ≠ one
  | .oneEach => True

instance (b : Background) : Decidable b.IncreaseListed := by
  unfold Background.IncreaseListed; split <;> infer_instance

instance (b : Background) : Decidable b.IncreaseDistinct := by
  unfold Background.IncreaseDistinct; split <;> infer_instance

def Background.bonus (b : Background) (a : Ability) : Nat :=
  match b.increase with
  | .twoAndOne two one => if a = two then 2 else if a = one then 1 else 0
  | .oneEach => if a ∈ b.listed then 1 else 0

/-- "None of these increases can raise a score above 20." -/
def finalScores (base : AbilityScores) (b : Background) : AbilityScores where
  str := min 20 (base.str + b.bonus .str)
  dex := min 20 (base.dex + b.bonus .dex)
  con := min 20 (base.con + b.bonus .con)
  int := min 20 (base.int + b.bonus .int)
  wis := min 20 (base.wis + b.bonus .wis)
  cha := min 20 (base.cha + b.bonus .cha)

/-! ## Creation -/

structure Choices where
  cls : Class
  base : AbilityScores
  background : Background
  weapon : WeaponChoice
  armor : ArmorChoice
  shield : Bool
  deriving DecidableEq, Repr

inductive CreationError
  /-- Base scores are neither the standard array nor a legal point buy. -/
  | scoresNotAdmitted
  /-- The background does not list three different abilities. -/
  | backgroundAbilitiesRepeat
  /-- A +2 or +1 goes to an ability the background does not list. -/
  | increaseNotListed
  /-- The +2 and the +1 go to the same ability. -/
  | increaseSameAbility
  | weaponNotProficient
  | armorNotTrained
  /-- A Two-Handed weapon cannot attack while a Shield is held. -/
  | shieldWithTwoHandedWeapon
  /-- `levelUp` handles level 1 → 2 only. -/
  | notLevelOne
  /-- The creature was not built as this class; multiclassing is out of scope. -/
  | classMismatch
  /-- A creature at 0 Hit Points cannot gain a level. -/
  | notAlive
  | hitDieOutOfBounds
  deriving DecidableEq, Repr

/-- What the rules ask of a level 1 sheet, independent of the order `create`
checks it in. -/
abbrev Admissible (ch : Choices) : Prop :=
  ScoresAdmitted ch.base
  ∧ ch.background.listed.Nodup
  ∧ ch.background.IncreaseListed
  ∧ ch.background.IncreaseDistinct
  ∧ ch.cls.usesWeapon ch.weapon = true
  ∧ ch.cls.usesArmor ch.armor = true
  ∧ ¬ (ch.shield = true ∧ ch.weapon.twoHanded = true)

/-- Hit points one Hit Die adds: face + Constitution modifier, minimum 1. -/
def hitPointGain (face con : Nat) : Nat := (max 1 ((face : Int) + abilityMod con)).toNat

def armorClass (dex : Nat) (a : ArmorChoice) (shield : Bool) : Nat :=
  (a.baseAc (abilityMod dex) + if shield then 2 else 0).toNat

/-- The sheet the choices describe. Meaningful when `Admissible`. -/
def build (ch : Choices) : Creature :=
  let s := finalScores ch.base ch.background
  let hp := hitPointGain ch.cls.hitDie s.con
  { team := .party
    type := .humanoid
    level := 1
    abilities := s
    maxHp := hp
    hp := hp
    armorClass := armorClass s.dex ch.armor ch.shield
    weapon := ch.weapon.weapon
    saveProficiencies := ch.cls.saves
    features := ch.cls.features
    resources := [(.secondWind, ch.cls.secondWindMax 1)] }

def create (ch : Choices) : Except CreationError Creature :=
  if ¬ ScoresAdmitted ch.base then .error .scoresNotAdmitted
  else if ¬ ch.background.listed.Nodup then .error .backgroundAbilitiesRepeat
  else if ¬ ch.background.IncreaseListed then .error .increaseNotListed
  else if ¬ ch.background.IncreaseDistinct then .error .increaseSameAbility
  else if ¬ ch.cls.usesWeapon ch.weapon = true then .error .weaponNotProficient
  else if ¬ ch.cls.usesArmor ch.armor = true then .error .armorNotTrained
  else if ch.shield = true ∧ ch.weapon.twoHanded = true then .error .shieldWithTwoHandedWeapon
  else .ok (build ch)

/-! ## Level 2 ("Character Creation", Gaining a Level) -/

/-- `Creature` stores no class, so the save proficiencies stand in for it. -/
abbrev LevelUpAdmissible (c : Creature) (cls : Class) (hpRoll : Nat) : Prop :=
  c.level = 1 ∧ c.saveProficiencies = cls.saves ∧ c.life = .alive
  ∧ 1 ≤ hpRoll ∧ hpRoll ≤ cls.hitDie

/-- Raises the Hit Point maximum by the roll. The SRD names only the maximum;
raising current Hit Points by the same amount is this model's convention. Uses
already spent of Second Wind stay spent; only the table's growth is added. -/
def applyLevelUp (c : Creature) (cls : Class) (hpRoll : Nat) : Creature :=
  let gain := hitPointGain hpRoll c.abilities.con
  { c with
    level := 2
    maxHp := c.maxHp + gain
    hp := c.hp + gain
    resources := grantUses .secondWind (cls.secondWindMax 2 - cls.secondWindMax 1) c.resources }

/-- `hpRoll` is the rolled Hit Die face. The fixed value (6 for d10, 5 for d8)
is itself a face, so it is passed the same way. -/
def levelUp (c : Creature) (cls : Class) (hpRoll : Nat) : Except CreationError Creature :=
  if c.level ≠ 1 then .error .notLevelOne
  else if c.saveProficiencies ≠ cls.saves then .error .classMismatch
  else if c.life ≠ .alive then .error .notAlive
  else if ¬ (1 ≤ hpRoll ∧ hpRoll ≤ cls.hitDie) then .error .hitDieOutOfBounds
  else .ok (applyLevelUp c cls hpRoll)

/-! ## Acceptance and rejection are exact -/

theorem create_ok_iff (ch : Choices) (c : Creature) :
    create ch = .ok c ↔ Admissible ch ∧ c = build ch := by
  unfold create Admissible
  grind

theorem create_accepts_iff (ch : Choices) :
    (∃ c, create ch = .ok c) ↔ Admissible ch := by
  simp [create_ok_iff]

/-- The rule each creation error says was broken. -/
def Broken (ch : Choices) : CreationError → Prop
  | .scoresNotAdmitted => ¬ ScoresAdmitted ch.base
  | .backgroundAbilitiesRepeat => ¬ ch.background.listed.Nodup
  | .increaseNotListed => ¬ ch.background.IncreaseListed
  | .increaseSameAbility => ¬ ch.background.IncreaseDistinct
  | .weaponNotProficient => ch.cls.usesWeapon ch.weapon = false
  | .armorNotTrained => ch.cls.usesArmor ch.armor = false
  | .shieldWithTwoHandedWeapon => ch.shield = true ∧ ch.weapon.twoHanded = true
  | .notLevelOne | .classMismatch | .notAlive | .hitDieOutOfBounds => False

/-- The reported reason is true of the choices. -/
theorem create_error_sound (ch : Choices) (e : CreationError)
    (h : create ch = .error e) : Broken ch e := by
  unfold create at h
  grind [Broken]

theorem levelUp_ok_iff (c c' : Creature) (cls : Class) (r : Nat) :
    levelUp c cls r = .ok c' ↔ LevelUpAdmissible c cls r ∧ c' = applyLevelUp c cls r := by
  unfold levelUp LevelUpAdmissible
  grind

/-! ## Ability score generation -/

theorem totalCost_perm {l₁ l₂ : List Nat} (h : l₁.Perm l₂) : totalCost l₁ = totalCost l₂ := by
  induction h with
  | nil => rfl
  | cons x _ ih => simp [totalCost, ih]
  | swap x y l => grind [totalCost]
  | trans _ _ ih₁ ih₂ => exact ih₁.trans ih₂

theorem pointCost_range {x n : Nat} (h : pointCost x = some n) : 8 ≤ x ∧ x ≤ 15 := by
  unfold pointCost at h
  grind

theorem totalCost_range {l : List Nat} {n : Nat} (h : totalCost l = some n) :
    ∀ x ∈ l, 8 ≤ x ∧ x ≤ 15 := by
  induction l generalizing n with
  | nil => simp
  | cons y ys ih => grind [totalCost, pointCost_range]

theorem pointBuy_iff (s : AbilityScores) :
    PointBuy s ↔ ∃ n, totalCost (scores s) = some n ∧ n ≤ 27 := by
  unfold PointBuy
  grind

theorem standardArray_perm {s t : AbilityScores} (h : (scores s).Perm (scores t)) :
    StandardArray s ↔ StandardArray t :=
  ⟨h.symm.trans, h.trans⟩

theorem pointBuy_perm {s t : AbilityScores} (h : (scores s).Perm (scores t)) :
    PointBuy s ↔ PointBuy t := by
  simp [pointBuy_iff, totalCost_perm h]

/-- The standard array is a point buy that spends exactly 27 points, so the
first way in adds no score sets to the second. -/
theorem standardArray_cost {s : AbilityScores} (h : StandardArray s) :
    totalCost (scores s) = some 27 :=
  (totalCost_perm h).trans (by decide)

theorem scoresAdmitted_iff_pointBuy (s : AbilityScores) : ScoresAdmitted s ↔ PointBuy s := by
  have := @standardArray_cost s
  grind [pointBuy_iff]

theorem scoresAdmitted_range {s : AbilityScores} (h : ScoresAdmitted s) (a : Ability) :
    8 ≤ s.get a ∧ s.get a ≤ 15 := by
  obtain ⟨n, hn, _⟩ := (pointBuy_iff s).1 ((scoresAdmitted_iff_pointBuy s).1 h)
  apply totalCost_range hn
  cases a <;> simp [scores, AbilityScores.get]

/-! ## Background -/

theorem bonus_le_two (b : Background) (a : Ability) : b.bonus a ≤ 2 := by
  unfold Background.bonus
  grind

theorem bonus_unlisted {b : Background} (h : b.IncreaseListed) {a : Ability}
    (ha : a ∉ b.listed) : b.bonus a = 0 := by
  unfold Background.IncreaseListed at h
  unfold Background.bonus
  grind

/-- Either distribution hands out exactly three points. -/
theorem bonus_total {b : Background} (hn : b.listed.Nodup) (hd : b.IncreaseDistinct) :
    b.bonus .str + b.bonus .dex + b.bonus .con + b.bonus .int + b.bonus .wis + b.bonus .cha
      = 3 := by
  obtain ⟨x, y, z, i⟩ := b
  cases i with
  | twoAndOne two one =>
    cases two <;> cases one <;> simp_all [Background.bonus, Background.IncreaseDistinct]
  | oneEach =>
    cases x <;> cases y <;> cases z <;> simp_all [Background.bonus, Background.listed]

theorem finalScores_get (s : AbilityScores) (b : Background) (a : Ability) :
    (finalScores s b).get a = min 20 (s.get a + b.bonus a) := by
  cases a <;> rfl

/-- At level 1 the cap of 20 never bites: the increase always lands in full. -/
theorem finalScores_uncapped {s : AbilityScores} (h : ScoresAdmitted s) (b : Background)
    (a : Ability) : (finalScores s b).get a = s.get a + b.bonus a := by
  have := scoresAdmitted_range h a
  have := bonus_le_two b a
  rw [finalScores_get]
  omega

theorem finalScores_range {s : AbilityScores} (h : ScoresAdmitted s) (b : Background)
    (a : Ability) : 8 ≤ (finalScores s b).get a ∧ (finalScores s b).get a ≤ 17 := by
  have := scoresAdmitted_range h a
  have := bonus_le_two b a
  rw [finalScores_uncapped h]
  omega

/-! ## Hit points -/

theorem hitPointGain_pos (face con : Nat) : 1 ≤ hitPointGain face con := by
  unfold hitPointGain
  omega

/-! ## Every created creature -/

theorem build_WF (ch : Choices) : (build ch).WF := by
  have := hitPointGain_pos ch.cls.hitDie (finalScores ch.base ch.background).con
  constructor
  · simp [build]
  · exact this
  · simp [build]
  · simpa [build, Nat.pos_iff_ne_zero] using Nat.pos_iff_ne_zero.1 this
  · cases h : ch.weapon <;> simp [build, h, WeaponChoice.weapon]
  · simp [build]

/-- Every sheet creation accepts is a well-formed combatant. -/
theorem create_WF {ch : Choices} {c : Creature} (h : create ch = .ok c) : c.WF := by
  obtain ⟨_, rfl⟩ := (create_ok_iff ch c).1 h
  exact build_WF ch

/-- The fields creation fixes for everyone or copies from the class. -/
theorem create_fresh {ch : Choices} {c : Creature} (h : create ch = .ok c) :
    c.team = .party ∧ c.level = 1 ∧ c.hp = c.maxHp ∧ c.tempHp = 0 ∧ c.life = .alive
    ∧ c.budget = .fresh ∧ c.effects = []
    ∧ c.resistances = [] ∧ c.vulnerabilities = [] ∧ c.diesAtZero = false
    ∧ c.weapon = ch.weapon.weapon ∧ c.saveProficiencies = ch.cls.saves
    ∧ c.features = ch.cls.features := by
  obtain ⟨_, rfl⟩ := (create_ok_iff ch c).1 h
  simp [build]

theorem create_scores_range {ch : Choices} {c : Creature} (h : create ch = .ok c)
    (a : Ability) : 8 ≤ c.abilities.get a ∧ c.abilities.get a ≤ 17 := by
  obtain ⟨ha, rfl⟩ := (create_ok_iff ch c).1 h
  exact finalScores_range ha.1 ch.background a

/-- Level 1 Hit Points by Class. The minimum of 1 is never needed here. -/
theorem create_maxHp {ch : Choices} {c : Creature} (h : create ch = .ok c) :
    (c.maxHp : Int) = ch.cls.hitDie + abilityMod c.abilities.con
    ∧ ch.cls.hitDie - 1 ≤ c.maxHp ∧ c.maxHp ≤ ch.cls.hitDie + 3 := by
  have hr := create_scores_range h .con
  obtain ⟨_, rfl⟩ := (create_ok_iff ch c).1 h
  simp only [build, AbilityScores.get, hitPointGain, abilityMod] at hr ⊢
  cases ch.cls <;> simp only [Class.hitDie] <;> omega

/-- Leather with Dexterity 8 gives the 10, Chain Mail with a Shield the 18. -/
theorem create_armorClass {ch : Choices} {c : Creature} (h : create ch = .ok c) :
    10 ≤ c.armorClass ∧ c.armorClass ≤ 18 := by
  have hr := create_scores_range h .dex
  obtain ⟨_, rfl⟩ := (create_ok_iff ch c).1 h
  simp only [build, AbilityScores.get, armorClass, abilityMod] at hr ⊢
  cases ch.armor <;> simp only [ArmorChoice.baseAc] <;> split <;> omega

/-- Second Wind is on the sheet exactly when it has uses: 2 for a Fighter. -/
theorem create_secondWind {ch : Choices} {c : Creature} (h : create ch = .ok c) :
    c.uses .secondWind = (if ch.cls = .fighter then 2 else 0)
    ∧ (Feature.secondWind ∈ c.features ↔ 0 < c.uses .secondWind) := by
  obtain ⟨_, rfl⟩ := (create_ok_iff ch c).1 h
  cases hc : ch.cls <;> 
    simp [build, hc, Class.secondWindMax, Class.features, Creature.uses, usesOf, Feature.secondWind,
      Feature.sacredFlame]

theorem grantUses_zero (r : Resource) (l : List (Resource × Nat)) : grantUses r 0 l = l := by
  induction l with
  | nil => rfl
  | cons p l ih => simp [grantUses, ih]

/-! ## Level-up: frame -/

section Frame
variable (c : Creature) (cls : Class) (r : Nat)

@[simp] theorem applyLevelUp_level : (applyLevelUp c cls r).level = 2 := rfl
@[simp] theorem applyLevelUp_team : (applyLevelUp c cls r).team = c.team := rfl
@[simp] theorem applyLevelUp_abilities : (applyLevelUp c cls r).abilities = c.abilities := rfl
@[simp] theorem applyLevelUp_tempHp : (applyLevelUp c cls r).tempHp = c.tempHp := rfl
@[simp] theorem applyLevelUp_life : (applyLevelUp c cls r).life = c.life := rfl
@[simp] theorem applyLevelUp_armorClass : (applyLevelUp c cls r).armorClass = c.armorClass := rfl
@[simp] theorem applyLevelUp_weapon : (applyLevelUp c cls r).weapon = c.weapon := rfl
@[simp] theorem applyLevelUp_saveProficiencies :
    (applyLevelUp c cls r).saveProficiencies = c.saveProficiencies := rfl
@[simp] theorem applyLevelUp_resistances :
    (applyLevelUp c cls r).resistances = c.resistances := rfl
@[simp] theorem applyLevelUp_vulnerabilities :
    (applyLevelUp c cls r).vulnerabilities = c.vulnerabilities := rfl
@[simp] theorem applyLevelUp_features : (applyLevelUp c cls r).features = c.features := rfl
@[simp] theorem applyLevelUp_diesAtZero : (applyLevelUp c cls r).diesAtZero = c.diesAtZero := rfl
@[simp] theorem applyLevelUp_budget : (applyLevelUp c cls r).budget = c.budget := rfl
@[simp] theorem applyLevelUp_effects : (applyLevelUp c cls r).effects = c.effects := rfl

/-- The Second Wind column reads 2 at both levels, so remaining uses stay put. -/
@[simp] theorem applyLevelUp_resources :
    (applyLevelUp c cls r).resources = c.resources := by
  cases cls <;> simp [applyLevelUp, Class.secondWindMax, grantUses_zero]

end Frame

/-! ## Level-up: what changes -/

theorem levelUp_WF {c c' : Creature} {cls : Class} {r : Nat}
    (h : levelUp c cls r = .ok c') (hc : c.WF) : c'.WF := by
  obtain ⟨⟨_, _, halive, _⟩, rfl⟩ := (levelUp_ok_iff c c' cls r).1 h
  have := hitPointGain_pos r c.abilities.con
  have := hc.hp_le
  constructor
  · simp
  · simp only [applyLevelUp]; omega
  · simp only [applyLevelUp]; omega
  · simp only [applyLevelUp, halive, true_iff]; omega
  · exact hc.weapon_dice
  · exact hc.natural_wf

theorem levelUp_level {c c' : Creature} {cls : Class} {r : Nat}
    (h : levelUp c cls r = .ok c') : c.level = 1 ∧ c'.level = 2 := by
  obtain ⟨ha, rfl⟩ := (levelUp_ok_iff c c' cls r).1 h
  exact ⟨ha.1, rfl⟩

theorem levelUp_profBonus {c c' : Creature} {cls : Class} {r : Nat}
    (h : levelUp c cls r = .ok c') : profBonus c'.level = profBonus c.level := by
  obtain ⟨h₁, h₂⟩ := levelUp_level h
  rw [h₁, h₂]; decide

/-- The maximum grows by max(1, roll + Con), and current Hit Points keep pace. -/
theorem levelUp_hp {c c' : Creature} {cls : Class} {r : Nat}
    (h : levelUp c cls r = .ok c') :
    c.maxHp < c'.maxHp
    ∧ (c'.maxHp : Int) = c.maxHp + max 1 (r + abilityMod c.abilities.con)
    ∧ c'.maxHp - c'.hp = c.maxHp - c.hp := by
  obtain ⟨_, rfl⟩ := (levelUp_ok_iff c c' cls r).1 h
  simp only [applyLevelUp, hitPointGain]
  omega

/-- Level-up touches level, Hit Points and nothing else. -/
theorem levelUp_frame {c c' : Creature} {cls : Class} {r : Nat}
    (h : levelUp c cls r = .ok c') :
    c' = { c with level := 2, maxHp := c'.maxHp, hp := c'.hp } := by
  obtain ⟨_, rfl⟩ := (levelUp_ok_iff c c' cls r).1 h
  cases cls <;> simp [applyLevelUp, Class.secondWindMax, grantUses_zero]

/-- No dead end: every accepted sheet reaches level 2 on every Hit Die face,
and the result is again a well-formed combatant. -/
theorem create_then_levelUp {ch : Choices} {c : Creature} (h : create ch = .ok c)
    {r : Nat} (hr : 1 ≤ r ∧ r ≤ ch.cls.hitDie) :
    ∃ c', levelUp c ch.cls r = .ok c' ∧ c'.WF := by
  obtain ⟨_, hlevel, _, _, hlife, _, _, _, _, _, _, hsaves, _⟩ := create_fresh h
  have hok := (levelUp_ok_iff c _ ch.cls r).2 ⟨⟨hlevel, hsaves, hlife, hr⟩, rfl⟩
  exact ⟨_, hok, levelUp_WF hok (create_WF h)⟩

/-! ## Concrete characters -/

example (ch : Choices) : Decidable (Admissible ch) := inferInstance

/-- Soldier background, standard array, Chain Mail and Shield. -/
def sampleFighter : Choices where
  cls := .fighter
  base := { str := 15, dex := 13, con := 14, int := 8, wis := 12, cha := 10 }
  background := { first := .str, second := .dex, third := .con, increase := .twoAndOne .str .con }
  weapon := .longsword
  armor := .chainMail
  shield := true

/-- Sage background, point buy (27 points), the Cleric's starting equipment. -/
def sampleCleric : Choices where
  cls := .cleric
  base := { str := 13, dex := 12, con := 13, int := 8, wis := 15, cha := 12 }
  background := { first := .con, second := .int, third := .wis, increase := .oneEach }
  weapon := .mace
  armor := .chainShirt
  shield := true

example : create sampleFighter = .ok
    { team := .party, type := .humanoid, level := 1
      abilities := { str := 17, dex := 13, con := 15, int := 8, wis := 12, cha := 10 }
      maxHp := 12, hp := 12, armorClass := 18
      weapon := { diceCount := 1, diceSides := 8, ability := .str, damageType := .slashing }
      saveProficiencies := [.str, .con], features := [.secondWind], resources := [(.secondWind, 2)] } := by
  rfl

example : create sampleCleric = .ok
    { team := .party, type := .humanoid, level := 1
      abilities := { str := 13, dex := 12, con := 14, int := 9, wis := 16, cha := 12 }
      maxHp := 10, hp := 10, armorClass := 16
      weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .bludgeoning }
      saveProficiencies := [.wis, .cha], features := [.sacredFlame]
      resources := [(.secondWind, 0)] } := by
  rfl

/-- 15, 15, 15, 8, 8, 9 costs 28. -/
example : create { sampleFighter with
    base := { str := 15, dex := 15, con := 15, int := 8, wis := 8, cha := 9 } }
    = .error .scoresNotAdmitted := by rfl
example : create { sampleFighter with
    background := { sampleFighter.background with third := .str } }
    = .error .backgroundAbilitiesRepeat := by rfl
example : create { sampleFighter with
    background := { sampleFighter.background with increase := .twoAndOne .str .wis } }
    = .error .increaseNotListed := by rfl
example : create { sampleFighter with
    background := { sampleFighter.background with increase := .twoAndOne .str .str } }
    = .error .increaseSameAbility := by rfl
example : create { sampleCleric with weapon := .longsword }
    = .error .weaponNotProficient := by rfl
example : create { sampleCleric with armor := .chainMail }
    = .error .armorNotTrained := by rfl
example : create { sampleCleric with weapon := .shortbow }
    = .error .shieldWithTwoHandedWeapon := by rfl

example : (levelUp (build sampleFighter) .fighter 6).toOption.map (·.maxHp) = some 20 := by rfl
example : levelUp (build sampleFighter) .fighter 11 = .error .hitDieOutOfBounds := by rfl
example : levelUp (build sampleFighter) .cleric 5 = .error .classMismatch := by rfl
example : levelUp { build sampleFighter with hp := 0, life := .dying } .fighter 6
    = .error .notAlive := by rfl
example : levelUp (applyLevelUp (build sampleFighter) .fighter 6) .fighter 6
    = .error .notLevelOne := by rfl

end Dnd.Creation
