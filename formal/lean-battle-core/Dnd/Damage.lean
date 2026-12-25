import Dnd.Conditions

/-!
# Damage, healing and Temporary Hit Points

Pure total functions on one `Creature`. Rules follow SRD 5.2.1, "Playing the
Game", section "Damage and Healing". Damage totals are inputs.

Scope: `applyDamage` is about Hit Points. `Creature.hurt` adds the failed Death Saving
Throw that damage at 0 Hit Points brings. Both take an amount that is already adjusted, see
`blowDamage`.
-/

namespace Dnd

/-! ## Definitions -/

/-- SRD "Immunity": from the sheet or from an effect. -/
def Creature.immuneTo (c : Creature) (t : DamageType) : Bool :=
  c.immunities.contains t || c.effects.any (·.kind.immunities.contains t)

/-- SRD "Petrified": Resistance to all damage. -/
def Creature.resistsTo (c : Creature) (t : DamageType) : Bool :=
  c.resistances.contains t || c.effects.any (·.kind.resistances.contains t) || c.has .petrified

/-- SRD 5.2.1 "Resistance and Vulnerability", "Order of Application":
Resistance halves (round down), then Vulnerability doubles. "No Stacking":
only membership in the lists counts, not multiplicity. -/
def adjustDamage (c : Creature) (amount : Nat) (t : DamageType) : Nat :=
  if c.immuneTo t then 0 else
  let resisted := if c.resistsTo t then amount / 2 else amount
  if t ∈ c.vulnerabilities then 2 * resisted else resisted

def DamageType.all : List DamageType :=
  [.acid, .bludgeoning, .cold, .fire, .force, .lightning, .necrotic, .piercing, .poison, .psychic,
   .radiant, .slashing, .thunder]

theorem DamageType.mem_all (t : DamageType) : t ∈ DamageType.all := by cases t <;> decide

/-- All damage of type `t` in a blow. -/
def amountOf (t : DamageType) (xs : List (DamageType × Nat)) : Nat :=
  ((xs.filter (·.1 == t)).map (·.2)).sum

/-- What a blow does to `c`. Packets of one type count as one amount. Each type is halved by a
successful save, and then adjusted by itself. -/
def blowDamage (c : Creature) (xs : List (DamageType × Nat)) (half : Bool := false) : Nat :=
  (DamageType.all.map fun t =>
    adjustDamage c (if half then amountOf t xs / 2 else amountOf t xs) t).sum

/-- Damage left after Temporary Hit Points and then Hit Points are
used up. SRD 5.2.1 "Instant Death", Massive Damage calls this the damage that
remains. -/
def overflowDamage (c : Creature) (amount : Nat) : Nat :=
  amount - c.tempHp - c.hp

/-- SRD 5.2.1 "Lose Temporary Hit Points First", "Dropping to 0 Hit Points",
"Instant Death" (Monster Death, Massive Damage) and "Damage at 0 Hit Points".

* A dead creature never changes.
* A creature brought to 0 HP dies if `diesAtZero`, or if the remaining damage
  is at least its Hit Point maximum. Otherwise it is dying.
* A creature that is already dying dies only by the Massive Damage threshold,
  whatever `diesAtZero` says. `Creature.hurt` adds the Death Saving Throw failure. -/
def applyDamage (c : Creature) (amount : Nat) : Creature :=
  if c.life = .dead then c else
    let hp := c.hp - (amount - c.tempHp)
    { c with
      hp := hp
      tempHp := c.tempHp - amount
      life :=
        if 0 < hp then c.life
        else if c.maxHp ≤ overflowDamage c amount then .dead
        else if c.life = .alive ∧ c.diesAtZero then .dead
        else .dying }

/-- SRD 5.2.1 "Healing": Hit Points rise up to the maximum. "Falling
Unconscious": regaining any Hit Points ends the dying state. Rules Glossary
"Dead": a dead creature can't regain Hit Points. -/
def heal (c : Creature) (amount : Nat) : Creature :=
  if c.life = .dead then c else
    let hp := min c.maxHp (c.hp + amount)
    { c with
      hp := hp
      life := if 0 < hp then .alive else c.life
      deathSaves := if c.life = .dying ∧ 0 < hp then {} else c.deathSaves }

/-- `k` failed Death Saving Throws. The third one kills. Who was Stable starts over. -/
def Creature.strain (k : Nat) (c : Creature) : Creature :=
  if c.life = .dying then
    let before := if c.stable then 0 else c.deathSaves.failed
    { c with
      deathSaves := { passed := if c.stable then 0 else c.deathSaves.passed, failed := before + k }
      life := if 3 ≤ before + k then .dead else .dying }
  else c

/-- SRD "Damage at 0 Hit Points": one failure, two from a Critical Hit. -/
def Creature.harm (c : Creature) (amount : Nat) (crit : Bool := false) : Creature :=
  let d := applyDamage c amount
  if c.life = .dying ∧ 0 < amount then d.strain (if crit then 2 else 1) else d

/-! ### Another shape

A rule that swaps the stat block and gives it back when the shape has no Hit Points left. -/

def Creature.sheet (c : Creature) : Sheet :=
  { hp := c.hp, maxHp := c.maxHp, drained := c.drained, abilities := c.abilities, armorClass := c.armorClass
    weapon := c.weapon, moreAttacks := c.moreAttacks, saveProficiencies := c.saveProficiencies
    printedSaves := c.printedSaves, skills := c.skills, resistances := c.resistances
    vulnerabilities := c.vulnerabilities, immunities := c.immunities
    conditionImmunities := c.conditionImmunities, size := c.size, speed := c.speed
    speeds := c.speeds, hover := c.hover }

/-- The stat block of its own shape. -/
def Creature.own (c : Creature) : Sheet := c.natural.getD c.sheet

/-- All of it but the Hit Points, with the maximum that it had before anything was drained. -/
def Sheet.stats (s : Sheet) : Sheet := { s with hp := 0, maxHp := s.maxHp + s.drained, drained := 0 }

def Creature.wear (s : Sheet) (c : Creature) : Creature :=
  { c with hp := s.hp, maxHp := s.maxHp, drained := s.drained, abilities := s.abilities, armorClass := s.armorClass
           weapon := s.weapon, moreAttacks := s.moreAttacks, saveProficiencies := s.saveProficiencies
           printedSaves := s.printedSaves, skills := s.skills
           resistances := s.resistances, vulnerabilities := s.vulnerabilities
           immunities := s.immunities, conditionImmunities := s.conditionImmunities
           size := s.size, speed := s.speed, speeds := s.speeds, hover := s.hover }

/-- From one shape to another it still remembers its own. -/
def Creature.transform (s : Sheet) (c : Creature) : Creature :=
  if c.life = .alive then { c.wear s with natural := some c.own } else c

def Creature.revert (c : Creature) : Creature :=
  match c.natural with
  | some o => if c.life = .alive then { c.wear o with natural := none } else c
  | none => c

/-- Loses Hit Points to damage that is already adjusted. As in `applyDamage`. -/
def Creature.lose (n : Nat) (c : Creature) : Creature :=
  { c with
    hp := c.hp - n
    life := if n < c.hp then c.life else if c.maxHp ≤ n - c.hp ∨ c.diesAtZero then .dead else .dying }

/-- Damage. If it takes the last Hit Point of another shape, the creature is itself again and
the rest of the damage goes to its own Hit Points. -/
def Creature.hurt (c : Creature) (amount : Nat) (crit : Bool := false) : Creature :=
  match c.natural with
  | some o =>
    if c.life = .alive ∧ c.tempHp + c.hp ≤ amount then
      ({ c.wear o with tempHp := 0, natural := none } : Creature).lose (overflowDamage c amount)
    else c.harm amount crit
  | none => c.harm amount crit

/-- Its Hit Point maximum decreases by `k`. "The target dies if this reduces its Hit Point maximum to
0". The number on the sheet stays above 0 then, and nothing looks at it any more. -/
def Creature.drain (k : Nat) (c : Creature) : Creature :=
  if k = 0 ∨ c.life = .dead then c
  else if c.maxHp ≤ k then
    { c with maxHp := min 1 c.maxHp, drained := c.drained + (c.maxHp - 1), hp := 0, life := .dead }
  else { c with maxHp := c.maxHp - k, drained := c.drained + k, hp := min c.hp (c.maxHp - k) }

/-- Damage, and then what it takes off the maximum. -/
def Creature.wound (c : Creature) (amount : Nat) (crit : Bool := false) (drain : Nat := 0) : Creature :=
  (c.hurt amount crit).drain drain

/-- What takes the whole maximum kills, in whatever shape the creature is. -/
theorem Creature.wound_out {c : Creature} (hw : c.WF) (hl : c.life ≠ .dead) : (c.wound 0 false c.maxHp).life = .dead := by
  have hpos := hw.maxHp_pos
  have hsame : (c.hurt 0 false).maxHp = c.maxHp ∧ (c.hurt 0 false).life = c.life := by
    have ho : overflowDamage c 0 = 0 := by simp [overflowDamage]
    have hi := hw.alive_iff
    unfold Creature.hurt Creature.harm applyDamage; rw [ho]
    cases h : c.life <;> cases hn : c.natural <;> grind
  unfold Creature.wound Creature.drain
  rw [hsame.1, hsame.2]
  split
  · rename_i h; rcases h with h | h
    · omega
    · exact absurd h hl
  · simp

/-- SRD "Death Saving Throws", "Rolling a 1 or 20": 10 or higher succeeds, a 1 is two failures,
a 20 brings back 1 Hit Point. `extra` is the total of extra dice, as from Bless. -/
def Creature.deathSave (c : Creature) (face : D20) (extra : Int) : Creature :=
  if c.life ≠ .dying ∨ c.stable then c
  else if face.val = 20 then heal c 1
  else if face.val = 1 then c.strain 2
  else if 10 ≤ (face.val : Int) + extra then
    { c with deathSaves := { c.deathSaves with passed := c.deathSaves.passed + 1 } }
  else c.strain 1

/-- SRD 5.2.1 "Temporary Hit Points", "They Don't Stack" and "They're Not Hit
Points or Healing". The SRD lets the receiver choose which amount to keep; this
model always keeps the larger. A dead creature is left unchanged, which is a
model choice: the SRD does not mention that case. -/
def gainTempHp (c : Creature) (amount : Nat) : Creature :=
  if c.life = .dead then c else
    { c with tempHp := max c.tempHp amount }

/-! ## Frame lemmas -/

@[simp] theorem applyDamage_team (c : Creature) (n : Nat) :
    (applyDamage c n).team = c.team := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_level (c : Creature) (n : Nat) :
    (applyDamage c n).level = c.level := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_abilities (c : Creature) (n : Nat) :
    (applyDamage c n).abilities = c.abilities := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_maxHp (c : Creature) (n : Nat) :
    (applyDamage c n).maxHp = c.maxHp := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_armorClass (c : Creature) (n : Nat) :
    (applyDamage c n).armorClass = c.armorClass := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_weapon (c : Creature) (n : Nat) :
    (applyDamage c n).weapon = c.weapon := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_moreAttacks (c : Creature) (n : Nat) :
    (applyDamage c n).moreAttacks = c.moreAttacks := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_saveProficiencies (c : Creature) (n : Nat) :
    (applyDamage c n).saveProficiencies = c.saveProficiencies := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_resistances (c : Creature) (n : Nat) :
    (applyDamage c n).resistances = c.resistances := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_vulnerabilities (c : Creature) (n : Nat) :
    (applyDamage c n).vulnerabilities = c.vulnerabilities := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_immunities (c : Creature) (n : Nat) :
    (applyDamage c n).immunities = c.immunities := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_conditionImmunities (c : Creature) (n : Nat) :
    (applyDamage c n).conditionImmunities = c.conditionImmunities := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_size (c : Creature) (n : Nat) :
    (applyDamage c n).size = c.size := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_speed (c : Creature) (n : Nat) :
    (applyDamage c n).speed = c.speed := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_features (c : Creature) (n : Nat) :
    (applyDamage c n).features = c.features := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_resources (c : Creature) (n : Nat) :
    (applyDamage c n).resources = c.resources := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_diesAtZero (c : Creature) (n : Nat) :
    (applyDamage c n).diesAtZero = c.diesAtZero := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_bond (c : Creature) (n : Nat) :
    (applyDamage c n).bond = c.bond := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_natural (c : Creature) (n : Nat) :
    (applyDamage c n).natural = c.natural := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_budget (c : Creature) (n : Nat) :
    (applyDamage c n).budget = c.budget := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_effects (c : Creature) (n : Nat) :
    (applyDamage c n).effects = c.effects := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_printedSaves (c : Creature) (n : Nat) :
    (applyDamage c n).printedSaves = c.printedSaves := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_skills (c : Creature) (n : Nat) :
    (applyDamage c n).skills = c.skills := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_speeds (c : Creature) (n : Nat) :
    (applyDamage c n).speeds = c.speeds := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_hover (c : Creature) (n : Nat) :
    (applyDamage c n).hover = c.hover := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_drained (c : Creature) (n : Nat) :
    (applyDamage c n).drained = c.drained := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_reactive (c : Creature) (n : Nat) :
    (applyDamage c n).reactive = c.reactive := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_legendaryActions (c : Creature) (n : Nat) :
    (applyDamage c n).legendaryActions = c.legendaryActions := by unfold applyDamage; split <;> rfl
@[simp] theorem applyDamage_marks (c : Creature) (n : Nat) :
    (applyDamage c n).marks = c.marks := by unfold applyDamage; split <;> rfl

@[simp] theorem heal_tempHp (c : Creature) (n : Nat) :
    (heal c n).tempHp = c.tempHp := by unfold heal; split <;> rfl
@[simp] theorem heal_team (c : Creature) (n : Nat) :
    (heal c n).team = c.team := by unfold heal; split <;> rfl
@[simp] theorem heal_level (c : Creature) (n : Nat) :
    (heal c n).level = c.level := by unfold heal; split <;> rfl
@[simp] theorem heal_abilities (c : Creature) (n : Nat) :
    (heal c n).abilities = c.abilities := by unfold heal; split <;> rfl
@[simp] theorem heal_maxHp (c : Creature) (n : Nat) :
    (heal c n).maxHp = c.maxHp := by unfold heal; split <;> rfl
@[simp] theorem heal_armorClass (c : Creature) (n : Nat) :
    (heal c n).armorClass = c.armorClass := by unfold heal; split <;> rfl
@[simp] theorem heal_weapon (c : Creature) (n : Nat) :
    (heal c n).weapon = c.weapon := by unfold heal; split <;> rfl
@[simp] theorem heal_moreAttacks (c : Creature) (n : Nat) :
    (heal c n).moreAttacks = c.moreAttacks := by unfold heal; split <;> rfl
@[simp] theorem heal_saveProficiencies (c : Creature) (n : Nat) :
    (heal c n).saveProficiencies = c.saveProficiencies := by unfold heal; split <;> rfl
@[simp] theorem heal_resistances (c : Creature) (n : Nat) :
    (heal c n).resistances = c.resistances := by unfold heal; split <;> rfl
@[simp] theorem heal_vulnerabilities (c : Creature) (n : Nat) :
    (heal c n).vulnerabilities = c.vulnerabilities := by unfold heal; split <;> rfl
@[simp] theorem heal_immunities (c : Creature) (n : Nat) :
    (heal c n).immunities = c.immunities := by unfold heal; split <;> rfl
@[simp] theorem heal_conditionImmunities (c : Creature) (n : Nat) :
    (heal c n).conditionImmunities = c.conditionImmunities := by unfold heal; split <;> rfl
@[simp] theorem heal_size (c : Creature) (n : Nat) :
    (heal c n).size = c.size := by unfold heal; split <;> rfl
@[simp] theorem heal_speed (c : Creature) (n : Nat) :
    (heal c n).speed = c.speed := by unfold heal; split <;> rfl
@[simp] theorem heal_features (c : Creature) (n : Nat) :
    (heal c n).features = c.features := by unfold heal; split <;> rfl
@[simp] theorem heal_resources (c : Creature) (n : Nat) :
    (heal c n).resources = c.resources := by unfold heal; split <;> rfl
@[simp] theorem heal_diesAtZero (c : Creature) (n : Nat) :
    (heal c n).diesAtZero = c.diesAtZero := by unfold heal; split <;> rfl
@[simp] theorem heal_bond (c : Creature) (n : Nat) :
    (heal c n).bond = c.bond := by unfold heal; split <;> rfl
@[simp] theorem heal_natural (c : Creature) (n : Nat) :
    (heal c n).natural = c.natural := by unfold heal; split <;> rfl
@[simp] theorem heal_budget (c : Creature) (n : Nat) :
    (heal c n).budget = c.budget := by unfold heal; split <;> rfl
@[simp] theorem heal_effects (c : Creature) (n : Nat) :
    (heal c n).effects = c.effects := by unfold heal; split <;> rfl
@[simp] theorem heal_printedSaves (c : Creature) (n : Nat) :
    (heal c n).printedSaves = c.printedSaves := by unfold heal; split <;> rfl
@[simp] theorem heal_skills (c : Creature) (n : Nat) :
    (heal c n).skills = c.skills := by unfold heal; split <;> rfl
@[simp] theorem heal_speeds (c : Creature) (n : Nat) :
    (heal c n).speeds = c.speeds := by unfold heal; split <;> rfl
@[simp] theorem heal_hover (c : Creature) (n : Nat) :
    (heal c n).hover = c.hover := by unfold heal; split <;> rfl
@[simp] theorem heal_drained (c : Creature) (n : Nat) :
    (heal c n).drained = c.drained := by unfold heal; split <;> rfl
@[simp] theorem heal_reactive (c : Creature) (n : Nat) :
    (heal c n).reactive = c.reactive := by unfold heal; split <;> rfl
@[simp] theorem heal_legendaryActions (c : Creature) (n : Nat) :
    (heal c n).legendaryActions = c.legendaryActions := by unfold heal; split <;> rfl
@[simp] theorem heal_marks (c : Creature) (n : Nat) :
    (heal c n).marks = c.marks := by unfold heal; split <;> rfl

@[simp] theorem gainTempHp_hp (c : Creature) (n : Nat) :
    (gainTempHp c n).hp = c.hp := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_life (c : Creature) (n : Nat) :
    (gainTempHp c n).life = c.life := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_team (c : Creature) (n : Nat) :
    (gainTempHp c n).team = c.team := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_level (c : Creature) (n : Nat) :
    (gainTempHp c n).level = c.level := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_abilities (c : Creature) (n : Nat) :
    (gainTempHp c n).abilities = c.abilities := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_maxHp (c : Creature) (n : Nat) :
    (gainTempHp c n).maxHp = c.maxHp := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_armorClass (c : Creature) (n : Nat) :
    (gainTempHp c n).armorClass = c.armorClass := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_weapon (c : Creature) (n : Nat) :
    (gainTempHp c n).weapon = c.weapon := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_moreAttacks (c : Creature) (n : Nat) :
    (gainTempHp c n).moreAttacks = c.moreAttacks := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_saveProficiencies (c : Creature) (n : Nat) :
    (gainTempHp c n).saveProficiencies = c.saveProficiencies := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_resistances (c : Creature) (n : Nat) :
    (gainTempHp c n).resistances = c.resistances := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_vulnerabilities (c : Creature) (n : Nat) :
    (gainTempHp c n).vulnerabilities = c.vulnerabilities := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_immunities (c : Creature) (n : Nat) :
    (gainTempHp c n).immunities = c.immunities := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_conditionImmunities (c : Creature) (n : Nat) :
    (gainTempHp c n).conditionImmunities = c.conditionImmunities := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_size (c : Creature) (n : Nat) :
    (gainTempHp c n).size = c.size := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_speed (c : Creature) (n : Nat) :
    (gainTempHp c n).speed = c.speed := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_features (c : Creature) (n : Nat) :
    (gainTempHp c n).features = c.features := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_resources (c : Creature) (n : Nat) :
    (gainTempHp c n).resources = c.resources := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_diesAtZero (c : Creature) (n : Nat) :
    (gainTempHp c n).diesAtZero = c.diesAtZero := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_bond (c : Creature) (n : Nat) :
    (gainTempHp c n).bond = c.bond := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_natural (c : Creature) (n : Nat) :
    (gainTempHp c n).natural = c.natural := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_budget (c : Creature) (n : Nat) :
    (gainTempHp c n).budget = c.budget := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_effects (c : Creature) (n : Nat) :
    (gainTempHp c n).effects = c.effects := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_printedSaves (c : Creature) (n : Nat) :
    (gainTempHp c n).printedSaves = c.printedSaves := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_skills (c : Creature) (n : Nat) :
    (gainTempHp c n).skills = c.skills := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_speeds (c : Creature) (n : Nat) :
    (gainTempHp c n).speeds = c.speeds := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_hover (c : Creature) (n : Nat) :
    (gainTempHp c n).hover = c.hover := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_drained (c : Creature) (n : Nat) :
    (gainTempHp c n).drained = c.drained := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_reactive (c : Creature) (n : Nat) :
    (gainTempHp c n).reactive = c.reactive := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_legendaryActions (c : Creature) (n : Nat) :
    (gainTempHp c n).legendaryActions = c.legendaryActions := by unfold gainTempHp; split <;> rfl
@[simp] theorem gainTempHp_marks (c : Creature) (n : Nat) :
    (gainTempHp c n).marks = c.marks := by unfold gainTempHp; split <;> rfl

/-! ## Adjusted damage -/


theorem adjustDamage_neither {c : Creature} {n : Nat} {t : DamageType}
    (hi : c.immuneTo t = false) (hr : c.resistsTo t = false) (hv : t ∉ c.vulnerabilities) :
    adjustDamage c n t = n := by simp [adjustDamage, hi, hr, hv]

theorem adjustDamage_resistant {c : Creature} {n : Nat} {t : DamageType}
    (hi : c.immuneTo t = false) (hr : c.resistsTo t = true) (hv : t ∉ c.vulnerabilities) :
    adjustDamage c n t = n / 2 := by simp [adjustDamage, hi, hr, hv]

theorem adjustDamage_resistant_le {c : Creature} {n : Nat} {t : DamageType}
    (hi : c.immuneTo t = false) (hr : c.resistsTo t = true) (hv : t ∉ c.vulnerabilities) :
    adjustDamage c n t ≤ n := by rw [adjustDamage_resistant hi hr hv]; omega

theorem adjustDamage_vulnerable {c : Creature} {n : Nat} {t : DamageType}
    (hi : c.immuneTo t = false) (hr : c.resistsTo t = false) (hv : t ∈ c.vulnerabilities) :
    adjustDamage c n t = 2 * n := by simp [adjustDamage, hi, hr, hv]

/-- Halving comes first, so an odd amount loses one point. -/
theorem adjustDamage_both {c : Creature} {n : Nat} {t : DamageType}
    (hi : c.immuneTo t = false) (hr : c.resistsTo t = true) (hv : t ∈ c.vulnerabilities) :
    adjustDamage c n t = 2 * (n / 2) := by simp [adjustDamage, hi, hr, hv]

@[simp] theorem adjustDamage_zero (c : Creature) (t : DamageType) :
    adjustDamage c 0 t = 0 := by simp [adjustDamage]

/-! ## Dead is absorbing -/

theorem applyDamage_of_dead {c : Creature} (h : c.life = .dead) (n : Nat) :
    applyDamage c n = c := by simp [applyDamage, h]

theorem heal_of_dead {c : Creature} (h : c.life = .dead) (n : Nat) :
    heal c n = c := by simp [heal, h]

theorem gainTempHp_of_dead {c : Creature} (h : c.life = .dead) (n : Nat) :
    gainTempHp c n = c := by simp [gainTempHp, h]

/-! ## Values of the changed fields -/

theorem applyDamage_hp {c : Creature} (h : c.life ≠ .dead) (n : Nat) :
    (applyDamage c n).hp = c.hp - (n - c.tempHp) := by
  simp [applyDamage, h]

theorem applyDamage_tempHp {c : Creature} (h : c.life ≠ .dead) (n : Nat) :
    (applyDamage c n).tempHp = c.tempHp - n := by
  simp [applyDamage, h]

theorem heal_hp {c : Creature} (h : c.life ≠ .dead) (n : Nat) :
    (heal c n).hp = min c.maxHp (c.hp + n) := by simp [heal, h]

theorem gainTempHp_tempHp {c : Creature} (h : c.life ≠ .dead) (n : Nat) :
    (gainTempHp c n).tempHp = max c.tempHp n := by simp [gainTempHp, h]

/-! ## Well-formedness -/

theorem applyDamage_wf {c : Creature} (h : c.WF) (n : Nat) :
    (applyDamage c n).WF := by
  have ⟨hl, hm, hh, ha, hw, hn⟩ := h
  constructor <;> grind [applyDamage]

theorem heal_wf {c : Creature} (h : c.WF) (n : Nat) : (heal c n).WF := by
  have ⟨hl, hm, hh, ha, hw, hn⟩ := h
  constructor <;> grind [heal]

theorem gainTempHp_wf {c : Creature} (h : c.WF) (n : Nat) : (gainTempHp c n).WF := by
  have ⟨hl, hm, hh, ha, hw, hn⟩ := h
  constructor <;> simp_all

/-! ## Monotonicity -/

theorem applyDamage_hp_le (c : Creature) (n : Nat) :
    (applyDamage c n).hp ≤ c.hp := by grind [applyDamage]

theorem applyDamage_tempHp_le (c : Creature) (n : Nat) :
    (applyDamage c n).tempHp ≤ c.tempHp := by grind [applyDamage]

theorem le_heal_hp {c : Creature} (h : c.WF) (n : Nat) : c.hp ≤ (heal c n).hp := by
  have := h.hp_le
  grind [heal]

theorem le_gainTempHp_tempHp (c : Creature) (n : Nat) :
    c.tempHp ≤ (gainTempHp c n).tempHp := by grind [gainTempHp]

/-! ## Accounting -/

/-- Every point of adjusted damage is lost HP, lost Temporary HP or overflow.
Being alive is more than needed: the creature only has to be not dead. -/
theorem applyDamage_accounting {c : Creature} (h : c.life ≠ .dead) (n : Nat) :
    (c.hp - (applyDamage c n).hp) + (c.tempHp - (applyDamage c n).tempHp)
      + overflowDamage c n = n := by
  grind [applyDamage, overflowDamage]

/-- Damage overflows only when both pools are empty. -/
theorem applyDamage_pools_empty_of_overflow {c : Creature} (h : c.life ≠ .dead)
    {n : Nat} (ho : 0 < overflowDamage c n) :
    (applyDamage c n).hp = 0 ∧ (applyDamage c n).tempHp = 0 := by
  grind [applyDamage, overflowDamage]

/-- Temporary HP go first: HP drop only when no Temporary HP are left. -/
theorem applyDamage_tempHp_first {c : Creature} {n : Nat}
    (h : (applyDamage c n).hp < c.hp) : (applyDamage c n).tempHp = 0 := by
  grind [applyDamage]

theorem applyDamage_eq_self {c : Creature} (h : c.WF) {n : Nat}
    (hz : n = 0) : applyDamage c n = c := by
  have ⟨_, hm, _, ha, _, _⟩ := h
  cases c with | mk team type level abilities maxHp drained hp tempHp life =>
  cases life <;> grind [applyDamage, overflowDamage]

theorem applyDamage_hp_of_absorbed {c : Creature} {n : Nat}
    (ha : n ≤ c.tempHp) : (applyDamage c n).hp = c.hp := by
  grind [applyDamage]

/-! ## Life after damage and healing -/

theorem applyDamage_alive_iff {c : Creature} (hw : c.WF) (h : c.life = .alive)
    (n : Nat) :
    (applyDamage c n).life = .alive ↔ n < c.tempHp + c.hp := by
  have := hw.alive_iff.mp h
  grind [applyDamage]

/-- Exact condition for a living creature to die from one packet. -/
theorem applyDamage_dead_iff {c : Creature} (hw : c.WF) (h : c.life = .alive)
    (n : Nat) :
    (applyDamage c n).life = .dead ↔
      c.tempHp + c.hp ≤ n ∧
        (c.diesAtZero = true ∨ c.tempHp + c.hp + c.maxHp ≤ n) := by
  have := hw.alive_iff.mp h
  grind [applyDamage, overflowDamage]

/-- Damage at 0 HP: a dying creature dies exactly at the Massive Damage
threshold. -/
theorem applyDamage_dead_iff_of_dying {c : Creature} (hw : c.WF) (h : c.life = .dying)
    (n : Nat) :
    (applyDamage c n).life = .dead ↔ c.tempHp + c.maxHp ≤ n := by
  have := hw.alive_iff
  have := hw.maxHp_pos
  grind [applyDamage, overflowDamage]

/-- Damage never revives or wakes a creature. -/
theorem alive_of_applyDamage_alive {c : Creature} {n : Nat}
    (h : (applyDamage c n).life = .alive) : c.life = .alive := by
  grind [applyDamage]

theorem heal_alive {c : Creature} (hw : c.WF) (h : c.life ≠ .dead) {n : Nat} (hn : 0 < n) :
    (heal c n).life = .alive := by
  have := hw.maxHp_pos
  grind [heal]

theorem heal_zero {c : Creature} (h : c.WF) : heal c 0 = c := by
  have ⟨_, _, hh, ha, _, _⟩ := h
  cases c with | mk team level abilities maxHp hp tempHp life =>
  cases life <;> grind [heal]

/-! ## Death Saving Throws -/

/-- Failures touch nothing but `life` and the count, and wake nobody. -/
theorem Creature.strain_eq (k : Nat) (c : Creature) : ∃ l v,
    c.strain k = { c with life := l, deathSaves := v } ∧ (l = .alive ↔ c.life = .alive) ∧
      (c.life = .dead → l = .dead) := by
  unfold strain; split
  · exact ⟨_, _, rfl, by repeat' split
                         all_goals simp_all, by simp_all⟩
  · exact ⟨c.life, c.deathSaves, rfl, .rfl, id⟩

theorem Creature.harm_eq (c : Creature) (n : Nat) (crit : Bool) : ∃ l v,
    c.harm n crit = { applyDamage c n with life := l, deathSaves := v } ∧
      (l = .alive ↔ (applyDamage c n).life = .alive) ∧ (c.life = .dead → l = .dead) := by
  unfold harm; dsimp only; split
  · obtain ⟨l, v, h, h₁, h₂⟩ := (applyDamage c n).strain_eq (if crit then 2 else 1)
    exact ⟨l, v, h, h₁, by simp_all⟩
  · exact ⟨_, (applyDamage c n).deathSaves, rfl, .rfl, fun h => (congrArg _ (applyDamage_of_dead h n)).trans h⟩

/-- Above 0 Hit Points nothing changes. -/
theorem Creature.harm_of_alive {c : Creature} (h : c.life = .alive) (n : Nat)
    (crit : Bool) : c.harm n crit = applyDamage c n := by simp [harm, h]

theorem Creature.harm_alive_iff (c : Creature) (n : Nat) (crit : Bool) :
    (c.harm n crit).life = .alive ↔ (applyDamage c n).life = .alive := by
  obtain ⟨_, _, h, hl, _⟩ := c.harm_eq n crit; rw [h]; exact hl

@[simp] theorem Creature.harm_hp (c : Creature) (n : Nat) (crit : Bool) :
    (c.harm n crit).hp = (applyDamage c n).hp := by
  obtain ⟨_, _, h, _⟩ := c.harm_eq n crit; rw [h]
@[simp] theorem Creature.harm_effects (c : Creature) (n : Nat) (crit : Bool) :
    (c.harm n crit).effects = c.effects := by
  obtain ⟨_, _, h, _⟩ := c.harm_eq n crit; rw [h]; simp
@[simp] theorem Creature.harm_team (c : Creature) (n : Nat) (crit : Bool) :
    (c.harm n crit).team = c.team := by
  obtain ⟨_, _, h, _⟩ := c.harm_eq n crit; rw [h]; simp
@[simp] theorem Creature.harm_bond (c : Creature) (n : Nat) (crit : Bool) :
    (c.harm n crit).bond = c.bond := by
  obtain ⟨_, _, h, _⟩ := c.harm_eq n crit; rw [h]; simp
@[simp] theorem Creature.harm_budget (c : Creature) (n : Nat) (crit : Bool) :
    (c.harm n crit).budget = c.budget := by
  obtain ⟨_, _, h, _⟩ := c.harm_eq n crit; rw [h]; simp
@[simp] theorem Creature.harm_resources (c : Creature) (n : Nat) (crit : Bool) :
    (c.harm n crit).resources = c.resources := by
  obtain ⟨_, _, h, _⟩ := c.harm_eq n crit; rw [h]; simp

private theorem relive_wf {c : Creature} (h : c.WF) {l : Life} (v : DeathSaves)
    (hl : l = .alive ↔ c.life = .alive) : ({ c with life := l, deathSaves := v } : Creature).WF :=
  { level_pos := h.level_pos, maxHp_pos := h.maxHp_pos, hp_le := h.hp_le
    alive_iff := hl.trans h.alive_iff, weapon_dice := h.weapon_dice, natural_wf := h.natural_wf }

theorem Creature.harm_wf {c : Creature} (h : c.WF) (n : Nat) (crit : Bool) :
    (c.harm n crit).WF := by
  obtain ⟨_, _, he, hl, _⟩ := c.harm_eq n crit; rw [he]
  exact relive_wf (applyDamage_wf h n) _ hl

/-! ## Another shape -/

theorem Creature.WF.wear {c : Creature} (h : c.WF) {s : Sheet} (hs : s.WF) {l : Life}
    (hl : l = .alive) {v : DeathSaves} {n : Nat} {o : Option Sheet} (ho : ∀ x, o = some x → x.WF) :
    ({ c.wear s with life := l, deathSaves := v, tempHp := n, natural := o } : Creature).WF :=
  { level_pos := h.level_pos, maxHp_pos := Nat.lt_of_lt_of_le hs.hp_pos hs.hp_le, hp_le := hs.hp_le
    alive_iff := by simp only [hl, true_iff]; exact hs.hp_pos
    weapon_dice := hs.weapon_dice, natural_wf := ho }

theorem Creature.own_wf {c : Creature} (h : c.WF) (hl : c.life = .alive) : c.own.WF := by
  unfold own; cases hn : c.natural with
  | none => exact ⟨h.alive_iff.mp hl, h.hp_le, h.weapon_dice⟩
  | some o => exact h.natural_wf o hn

theorem Creature.transform_wf {c : Creature} (h : c.WF) {s : Sheet} (hs : s.WF) :
    (c.transform s).WF := by
  unfold transform; split
  · rename_i hl
    exact h.wear hs hl fun x hx => by cases hx; exact own_wf h hl
  · exact h

theorem Creature.revert_wf {c : Creature} (h : c.WF) : c.revert.WF := by
  unfold revert; split
  · split
    · rename_i hn hl; exact h.wear (h.natural_wf _ hn) hl fun _ h => by cases h
    · exact h
  · exact h

theorem Creature.lose_wf {c : Creature} (h : c.WF) (n : Nat) : (c.lose n).WF := by
  have ⟨hl, hm, hh, ha, hw, hn⟩ := h
  constructor <;> grind [lose]

/-- Damage either breaks the shape or does what it does to anybody. -/
theorem Creature.hurt_cases (c : Creature) (n : Nat) (crit : Bool) :
    (∃ o, c.natural = some o ∧ c.life = .alive ∧ c.tempHp + c.hp ≤ n ∧
      c.hurt n crit = ({ c.wear o with tempHp := 0, natural := none } : Creature).lose
        (overflowDamage c n)) ∨
    ((c.natural = none ∨ c.life ≠ .alive ∨ n < c.tempHp + c.hp) ∧
      c.hurt n crit = c.harm n crit) := by
  unfold hurt; split
  · split
    · rename_i o hn h; exact .inl ⟨o, hn, h.1, h.2, rfl⟩
    · rename_i h; exact .inr ⟨.inr (by simp only [not_and, Nat.not_le] at h; exact Classical.or_iff_not_imp_left.mpr fun hl => h (Classical.not_not.mp hl)), rfl⟩
  · exact .inr ⟨.inl ‹_›, rfl⟩

theorem Creature.own_hp_hurt_le (c : Creature) (n : Nat) (crit : Bool) :
    (c.hurt n crit).own.hp ≤ c.own.hp := by
  rcases c.hurt_cases n crit with ⟨o, hn, _, _, he⟩ | ⟨_, he⟩ <;> rw [he]
  · simp [own, hn, lose, wear, sheet]
  · obtain ⟨_, _, h, _⟩ := c.harm_eq n crit; rw [h]
    simp only [own, applyDamage_natural]
    cases c.natural with
    | none => exact applyDamage_hp_le ..
    | some => exact Nat.le_refl _

theorem Creature.own_hp_heal {c : Creature} (hw : c.WF) (n : Nat) : c.own.hp ≤ (heal c n).own.hp := by
  simp only [own, heal_natural]
  cases c.natural with
  | none => exact le_heal_hp hw n
  | some => exact Nat.le_refl _

theorem Creature.own_transform (c : Creature) (s : Sheet) :
    (c.transform s).own = c.own ∧ (c.transform s).life = c.life := by
  unfold transform; split <;> exact ⟨rfl, rfl⟩

theorem Creature.own_revert (c : Creature) : c.revert.own = c.own ∧ c.revert.life = c.life := by
  unfold revert; split
  · rename_i hn; split
    · simp [own, hn, wear, sheet]
    · exact ⟨rfl, rfl⟩
  · exact ⟨rfl, rfl⟩

/-- Without another shape, `hurt` is `applyDamage` above 0 Hit Points. -/
theorem Creature.hurt_of_alive {c : Creature} (h : c.life = .alive) (n : Nat)
    (crit : Bool) (hs : c.natural = none ∨ n < c.tempHp + c.hp) :
    c.hurt n crit = applyDamage c n := by
  rw [← harm_of_alive h n crit]
  rcases c.hurt_cases n crit with ⟨o, hn, _, hle, _⟩ | ⟨_, he⟩
  · rcases hs with hs | hs
    · rw [hn] at hs; cases hs
    · omega
  · exact he

theorem Creature.hurt_wf {c : Creature} (h : c.WF) (n : Nat) (crit : Bool) :
    (c.hurt n crit).WF := by
  rcases c.hurt_cases n crit with ⟨o, hn, hl, _, he⟩ | ⟨_, he⟩ <;> rw [he]
  · exact lose_wf (h.wear (h.natural_wf o hn) hl fun _ h => by cases h) _
  · exact harm_wf h ..

/-- The Hit Points that damage has to go through before the creature is down: Temporary ones,
those of its shape, and its own. -/
def Creature.pool (c : Creature) : Nat := c.tempHp + c.hp + (c.natural.map (·.hp)).getD 0

theorem Creature.le_pool (c : Creature) : c.tempHp + c.hp ≤ c.pool := Nat.le_add_right _ _

/-- A creature stays up exactly as long as damage does not reach its last pool. -/
theorem Creature.hurt_alive_iff {c : Creature} (hw : c.WF) (h : c.life = .alive) (n : Nat)
    (crit : Bool) :
    (c.hurt n crit).life = .alive ↔ n < c.pool := by
  rcases c.hurt_cases n crit with ⟨o, hn, hl, hle, he⟩ | ⟨hs, he⟩ <;> rw [he]
  · have := (hw.natural_wf o hn).hp_pos
    simp only [pool, hn, lose, wear, overflowDamage, Option.map_some, Option.getD_some]; grind
  · rw [harm_of_alive h, applyDamage_alive_iff hw h]
    unfold pool
    rcases hs with hs | hs | hs
    · simp [hs]
    · exact absurd h hs
    · omega

/-- All that a change of Hit Points leaves alone. -/
structure Creature.Kin (c d : Creature) : Prop where
  team : d.team = c.team
  level : d.level = c.level
  features : d.features = c.features
  diesAtZero : d.diesAtZero = c.diesAtZero
  bond : d.bond = c.bond
  legendaryActions : d.legendaryActions = c.legendaryActions
  reactive : d.reactive = c.reactive
  budget : d.budget = c.budget
  resources : d.resources = c.resources
  effects : d.effects = c.effects
  marks : d.marks = c.marks
  /-- Whatever shape it is in, its own stat block stays, up to Hit Points. -/
  own : d.own.stats = c.own.stats
  /-- Damage, healing and Death Saving Throws revive nobody. SRD "Dead": "A dead creature has no Hit
  Points and can't regain them unless it is first revived by magic". `Creature.Evolves` does not ask for this. -/
  dead : c.life = .dead → d.life = .dead

theorem Creature.kin_harm (c : Creature) (n : Nat) (crit : Bool) :
    c.Kin (c.harm n crit) := by
  obtain ⟨l, v, he, _, hd⟩ := c.harm_eq n crit; rw [he]
  constructor <;> simp [own, sheet, Sheet.stats] <;> first | exact hd | (cases c.natural <;> simp)

theorem Creature.kin_hurt (c : Creature) (n : Nat) (crit : Bool) :
    c.Kin (c.hurt n crit) := by
  rcases c.hurt_cases n crit with ⟨o, hn, hl, _, he⟩ | ⟨_, he⟩ <;> rw [he]
  · constructor <;> simp [lose, wear, own, hn, sheet, Sheet.stats, hl]
  · exact c.kin_harm n crit

theorem Creature.Kin.trans {c d e : Creature} (h : c.Kin d) (k : d.Kin e) : c.Kin e where
  team := k.team.trans h.team
  level := k.level.trans h.level
  features := k.features.trans h.features
  diesAtZero := k.diesAtZero.trans h.diesAtZero
  bond := k.bond.trans h.bond
  legendaryActions := k.legendaryActions.trans h.legendaryActions
  reactive := k.reactive.trans h.reactive
  budget := k.budget.trans h.budget
  resources := k.resources.trans h.resources
  effects := k.effects.trans h.effects
  marks := k.marks.trans h.marks
  own := k.own.trans h.own
  dead hl := k.dead (h.dead hl)

@[simp] theorem Creature.drain_zero (c : Creature) : c.drain 0 = c := by simp [drain]

theorem Creature.kin_drain (c : Creature) (k : Nat) : c.Kin (c.drain k) := by
  unfold drain; split
  · constructor <;> simp
  · rename_i h
    split <;> constructor <;> (try rfl) <;> (try (intro hl; exact absurd (.inr hl) h))
    all_goals
      simp only [own, sheet, Sheet.stats]
      cases c.natural <;> simp <;> omega

theorem Creature.drain_wf {c : Creature} (h : c.WF) (k : Nat) : (c.drain k).WF := by
  unfold drain; split
  · exact h
  · split
    · exact { level_pos := h.level_pos, maxHp_pos := by have := h.maxHp_pos; dsimp only; omega
              hp_le := Nat.zero_le _
              alive_iff := by simp, weapon_dice := h.weapon_dice, natural_wf := h.natural_wf }
    · have := h.alive_iff
      exact { level_pos := h.level_pos, maxHp_pos := by dsimp only; omega, hp_le := Nat.min_le_right ..
              alive_iff := by dsimp only; rw [this]; omega
              weapon_dice := h.weapon_dice, natural_wf := h.natural_wf }

theorem Creature.own_hp_drain_le (c : Creature) (k : Nat) : (c.drain k).own.hp ≤ c.own.hp := by
  unfold drain; split
  · exact Nat.le_refl _
  · split <;> simp only [own, sheet] <;> cases c.natural <;> simp <;> omega

@[simp] theorem Creature.hurt_effects (c : Creature) (n : Nat) (crit : Bool) :
    (c.hurt n crit).effects = c.effects := (c.kin_hurt n crit).effects
@[simp] theorem Creature.hurt_team (c : Creature) (n : Nat) (crit : Bool) :
    (c.hurt n crit).team = c.team := (c.kin_hurt n crit).team

theorem Creature.kin_heal (c : Creature) (n : Nat) : c.Kin (heal c n) := by
  constructor <;> simp +contextual [own, sheet, Sheet.stats, heal_of_dead]
  cases c.natural <;> simp

/-- A Death Saving Throw heals 1 Hit Point or touches nothing but `life` and the count. -/
theorem Creature.deathSave_eq (c : Creature) (face : D20) (extra : Int) :
    (c.deathSave face extra = heal c 1 ∧ face.val = 20) ∨ ∃ l v,
      c.deathSave face extra = { c with life := l, deathSaves := v } ∧
        (l = .alive ↔ c.life = .alive) ∧ (c.life = .dead → l = .dead) := by
  unfold deathSave; split
  · exact .inr ⟨c.life, c.deathSaves, rfl, .rfl, id⟩
  · split
    · exact .inl ⟨rfl, ‹_›⟩
    · split
      · exact .inr (c.strain_eq 2)
      · split
        · exact .inr ⟨c.life, _, rfl, .rfl, id⟩
        · exact .inr (c.strain_eq 1)

theorem Creature.deathSave_wf {c : Creature} (h : c.WF) (face : D20) (extra : Int) :
    (c.deathSave face extra).WF := by
  rcases c.deathSave_eq face extra with ⟨he, _⟩ | ⟨_, _, he, hl, _⟩ <;> rw [he]
  · exact heal_wf h 1
  · exact relive_wf h _ hl

theorem Creature.kin_deathSave (c : Creature) (face : D20) (extra : Int) :
    c.Kin (c.deathSave face extra) := by
  rcases c.deathSave_eq face extra with ⟨h, _⟩ | ⟨l, v, h, _, hd⟩ <;> rw [h]
  · exact c.kin_heal 1
  · constructor <;> simp [own, sheet, Sheet.stats] <;> first | exact hd | (cases c.natural <;> simp)

/-- What one Death Saving Throw does to a creature that has to make it. -/
theorem Creature.deathSave_outcome {c : Creature} (hw : c.WF) (h : c.life = .dying)
    (hs : c.stable = false) (face : D20) (extra : Int) :
    let d := c.deathSave face extra
    (d.life = .alive ↔ face.val = 20) ∧
    (d.life = .dead ↔ face.val ≠ 20 ∧ if face.val = 1 then 1 ≤ c.deathSaves.failed
      else face.val + extra < 10 ∧ 2 ≤ c.deathSaves.failed) ∧
    (d.stable = true ↔ face.val ≠ 20 ∧ face.val ≠ 1 ∧ 10 ≤ face.val + extra ∧
      c.deathSaves.passed = 2) := by
  have := hw.maxHp_pos
  simp only [stable, h, beq_self_eq_true, Bool.true_and, decide_eq_false_iff_not] at hs
  unfold deathSave strain heal stable; grind

/-! ## Composition of damage packets -/

/-- One packet to a creature that is still alive afterwards takes exactly the
adjusted amount from the combined HP and Temporary HP. -/
theorem applyDamage_pool {c : Creature} {n : Nat}
    (h : (applyDamage c n).life = .alive) :
    (applyDamage c n).hp + (applyDamage c n).tempHp + n
      = c.hp + c.tempHp := by
  grind [applyDamage]

/-- Two blows to a creature alive after both take their sum. Only the final state has to be
alive, since damage never revives. -/
theorem applyDamage_applyDamage_pool {c : Creature} {n m : Nat}
    (h : (applyDamage (applyDamage c n) m).life = .alive) :
    (applyDamage (applyDamage c n) m).hp + (applyDamage (applyDamage c n) m).tempHp
      = c.hp + c.tempHp - (n + m) := by
  have h₁ := applyDamage_pool (alive_of_applyDamage_alive h)
  have h₂ := applyDamage_pool h
  omega

/-- Immunity means no damage of that type, whatever Resistance or Vulnerability say. -/
theorem adjustDamage_immune {c : Creature} {t : DamageType} (h : c.immuneTo t = true) (n : Nat) :
    adjustDamage c n t = 0 := by simp [adjustDamage, h]

/-! ## Blows of several packets -/

private theorem sum_split (f g : DamageType → Nat) (t : DamageType) (a : Nat)
    (h : ∀ u, f u = (if u = t then a else 0) + g u) (l : List DamageType) :
    (l.map f).sum = a * l.count t + (l.map g).sum := by
  induction l with
  | nil => simp
  | cons u l ih =>
    simp only [List.map_cons, List.sum_cons, ih, h u, List.count_cons, beq_iff_eq]
    split <;> simp [Nat.mul_add] <;> omega

/-- Each type is judged by itself: a packet of a type that no other packet has adds exactly what
it does alone. -/
theorem blowDamage_cons {c : Creature} {t : DamageType} {xs : List (DamageType × Nat)}
    (h : ∀ x ∈ xs, x.1 ≠ t) (n : Nat) (half : Bool) :
    blowDamage c ((t, n) :: xs) half =
      adjustDamage c (if half then n / 2 else n) t + blowDamage c xs half := by
  have h0 : amountOf t xs = 0 := by
    unfold amountOf
    rw [List.filter_eq_nil_iff.mpr fun x hx => by simpa using h x hx]; rfl
  unfold blowDamage
  rw [sum_split _ (fun u => adjustDamage c (if half then amountOf u xs / 2 else amountOf u xs) u) t
    (adjustDamage c (if half then n / 2 else n) t)]
  · rw [show DamageType.all.count t = 1 by cases t <;> decide, Nat.mul_one]
  · intro u
    by_cases hu : u = t
    · subst hu
      have : amountOf u ((u, n) :: xs) = n + amountOf u xs := by simp [amountOf]
      rw [this, h0]; simp
    · have : amountOf u ((t, n) :: xs) = amountOf u xs := by simp [amountOf, Ne.symm hu]
      rw [this]; simp [hu]

@[simp] theorem blowDamage_nil (c : Creature) (half : Bool) : blowDamage c [] half = 0 := by
  cases half <;> simp [blowDamage, amountOf, DamageType.all]

theorem blowDamage_single (c : Creature) (t : DamageType) (n : Nat) :
    blowDamage c [(t, n)] = adjustDamage c n t := by rw [blowDamage_cons (by simp)]; simp

/-- Packets of one type count together, so Resistance rounds once. -/
theorem blowDamage_same (c : Creature) (t : DamageType) (n m : Nat) :
    blowDamage c [(t, n), (t, m)] = adjustDamage c (n + m) t := by
  rw [← blowDamage_single]; unfold blowDamage amountOf
  congr 1; apply List.map_congr_left; intro u _
  by_cases h : t = u <;> simp [h]

/-- A creature takes nothing from a blow of types to which it is immune. -/
theorem blowDamage_immune {c : Creature} {xs : List (DamageType × Nat)}
    (h : ∀ x ∈ xs, c.immuneTo x.1 = true) (half : Bool) : blowDamage c xs half = 0 := by
  unfold blowDamage
  suffices ∀ l : List DamageType, (l.map fun t =>
      adjustDamage c (if half then amountOf t xs / 2 else amountOf t xs) t).sum = 0 from this _
  intro l
  induction l with
  | nil => rfl
  | cons t l ih =>
    rw [List.map_cons, List.sum_cons, ih]
    by_cases ht : c.immuneTo t = true
    · rw [adjustDamage_immune ht]
    · have : amountOf t xs = 0 := by
        unfold amountOf
        rw [List.filter_eq_nil_iff.mpr fun x hx hx' => ht (by rw [← eq_of_beq hx']; exact h x hx)]; rfl
      simp [this]

/-! ## Concrete checks -/

private def sample : Creature where
  team := .party
  type := .humanoid
  level := 1
  abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 }
  maxHp := 12
  hp := 6
  armorClass := 10
  weapon := { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing }

/-- SRD "Massive Damage" example: maximum 12, current 6, damage 18. -/
example : (applyDamage sample 18).life = .dead := by decide
example : (applyDamage sample 17).life = .dying := by decide
/-- SRD "Order of Application" example, after the aura: 23 becomes 22. -/
example : adjustDamage { sample with resistances := [.fire], vulnerabilities := [.fire] }
    23 .fire = 22 := by decide
/-- SRD "Lose Temporary Hit Points First" example: 5 temporary, 7 damage. -/
example : (applyDamage { sample with tempHp := 5 } 7).hp = 4 := by decide
/-- SRD "Healing" example: 14 of 20, healed by 8. -/
example : (heal { sample with maxHp := 20, hp := 14 } 8).hp = 20 := by decide
/-- Two resisted packets of 1 differ from one resisted packet of 2, so types are added up first. -/
example : let c := { sample with resistances := [.fire] }
    adjustDamage c 1 .fire + adjustDamage c 1 .fire ≠ adjustDamage c 2 .fire := by decide

end Dnd
