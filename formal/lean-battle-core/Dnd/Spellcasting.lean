import Dnd.Module

/-!
# The spell list of a stat block

SRD "Spellcasting" of a monster: "The mage casts one of the following spells, … (spell save DC 14)",
at will or a number of times per day. A list names spell records that exist already. Each entry
becomes an action of its own with another price: uses per day instead of a spell slot. The numbers of
the caster are on its sheet (`Creature.casting`), so the spell record stays as it is.
-/

namespace Dnd

/-- How often. "1/Day Each" gives every spell of the line its own uses, "2/Day" of an ability that
casts one of several spells is one pool. -/
inductive SpellUses
  | atWill
  | each (perDay : Nat)
  | together (perDay : Nat)
  deriving DecidableEq, Repr

/-- One line of the list. A spell that is cast at another level is another record. -/
structure SpellGroup where
  uses : SpellUses
  spells : List ActionSpec
  deriving Repr

structure SpellList where
  /-- Whoever has this feature may cast from the list. -/
  owner : Feature
  /-- The entries get the ids of actions `first`, `first + 1`, … in order, and the ids of their
  resources from the same numbers. -/
  first : Nat
  groups : List SpellGroup
  /-- What casting takes, if it is not what the spell says. For a list under "Bonus Actions" it is
  `{ bonusActions := 1 }`. -/
  takes : Option TurnBudget := none
  deriving Repr

def Requirement.isFeature : Requirement → Bool
  | .hasFeature _ => true
  | _ => false

/-- The spell as an ability of a stat block. All that it does stays. `silent`: without a word. It needs no spell slot, so it
does not count for "one spell with a slot per turn" either. -/
def ActionSpec.innate (spell : ActionSpec) (id : Nat) (owner : Feature) (uses : Option Resource)
    (takes : Option TurnBudget := none) (silent : Bool := false) : ActionSpec :=
  { spell with
    id := ⟨id⟩
    verbal := spell.verbal && !silent
    requires := .hasFeature owner :: spell.requires.filter (!·.isFeature)
    cost := { spell.cost with budget := takes.getD spell.cost.budget, resource := uses.map (·, 1) } }

/-- The same for a spell that is cast as a Reaction. -/
def ReactionSpec.innate (spell : ReactionSpec) (id : Nat) (owner : Feature) (uses : Option Resource) :
    ReactionSpec :=
  { spell with
    id := ⟨id⟩
    requires := .hasFeature owner :: spell.requires.filter (!·.isFeature)
    cost := { spell.cost with resource := uses.map (·, 1) } }

/-- Every spell with its id, and the uses that its price takes one of. -/
def numberSpells (first : Nat) : List SpellGroup → List (ActionSpec × Nat × Option (Resource × Nat))
  | [] => []
  | g :: gs => (g.spells.zipIdx first).map (fun (spell, id) => (spell, id, match g.uses with
      | .atWill => none
      | .each n => some (⟨id⟩, n)
      | .together n => some (⟨first⟩, n))) ++ numberSpells (first + g.spells.length) gs

def SpellList.actions (l : SpellList) : List ActionSpec :=
  (numberSpells l.first l.groups).map fun (spell, id, uses) =>
    spell.innate id l.owner (uses.map (·.1)) l.takes

/-- Uses per day at the start of a day. -/
def SpellList.uses (l : SpellList) : List (Resource × Nat) :=
  ((numberSpells l.first l.groups).filterMap (·.2.2)).eraseDups

/-- Puts the list on a sheet. -/
def Creature.learnSpells (l : SpellList) (casting : Casting) (c : Creature) : Creature :=
  { c with features := l.owner :: c.features, casting := some casting
           resources := l.uses ++ c.resources }

/-! ## What the list promises -/

variable {rs : RuleSet} {s : State} {c : Creature}

/-- The spell itself is the spell: the same targets, dice, saves, conditions and Concentration. -/
theorem innate_same (spell : ActionSpec) (id : Nat) (owner : Feature) (uses : Option Resource)
    (takes : Option TurnBudget) : (spell.innate id owner uses takes).body = spell.body ∧
      (spell.innate id owner uses takes).shared = spell.shared ∧
      (spell.innate id owner uses takes).magic = spell.magic ∧
      (spell.innate id owner uses takes).concentration = spell.concentration ∧
      (spell.innate id owner uses takes).targeting = spell.targeting ∧
      (spell.innate id owner uses takes).targetRequires = spell.targetRequires :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

/-- SRD "One Spell with a Spell Slot per Turn" is about slots. -/
theorem innate_no_slot (spell : ActionSpec) (id : Nat) (owner : Feature) {uses : Option Resource}
    (takes : Option TurnBudget) (h : ∀ r, uses = some r → r.isSlot = false) :
    (spell.innate id owner uses takes).cost.slotMarks = [] := by
  cases uses with
  | none => rfl
  | some r => simp [Cost.slotMarks, ActionSpec.innate, h r rfl]

/-- Without a use left the spell cannot be cast. -/
theorem innate_refused {a : CreatureId} {spec : ActionSpec} {id : ActionId} {ts : List CreatureId}
    {fs : Facts} (hw : s.winner = none) (ha : s.actorId? = some a) (hc : s.creature? a = some c)
    (hspec : rs.action? id = some spec) {r : Resource} {n : Nat} (hr : spec.cost.resource = some (r, n))
    (hu : c.uses r < n) (s' : State) : step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ ha' hc' hspec' _ pays =>
    cases ha.symm.trans ha'; cases hc.symm.trans hc'; cases hspec.symm.trans hspec'
    have := (canPay_iff.mp pays).resource r n hr
    omega
  | roll hole => rename_i hn ok; revert ok; cases ‹Need› <;> simp [Need.reject]

/-- A spell that takes effect spends its uses, and one that cannot be paid any more does nothing. So
in a battle a spell takes effect at most as often as its caster has uses. -/
theorem perform_pays {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts}
    (hc : s.creature? a = some c) {r : Resource} {n : Nat} (hr : spec.cost.resource = some (r, n)) :
    (perform rs s a spec ts fs).stack = [] ∨
      ∃ d, (perform rs s a spec ts fs).creature? a = some d ∧ d.uses r + n = c.uses r := by
  unfold perform; split
  · rename_i h
    rw [hc] at h
    have h : c.lacks spec.later = none := by simpa using h
    have hd := State.updateCreature_read hc (Creature.pay spec.later)
    have hu := (pay_exact h).2.2.2.2.2 r n hr
    unfold State.installSourceEffect
    split
    · exact .inr ⟨_, hd, hu⟩
    · dsimp only
      split
      · exact .inr ⟨_, hd, hu⟩
      · exact .inr ⟨_, State.updateCreature_read hd _, hu⟩
  · exact .inl rfl

/-- Printed numbers count whatever ability the spell names, and without them the ability counts. What the caster
wears or holds comes on top. -/
theorem casting_numbers (c : Creature) (a : Ability) :
    c.spellDC a = (match c.casting with
      | some { saveDc := some dc, ability, .. } => (dc + c.lift ability).toNat
      | some k => spellSaveDC c k.ability
      | none => spellSaveDC c a) + c.dcBonus + (c.counting.map (·.kind.spellDc)).sum ∧
    c.spellAttack a = (match c.casting with
      | some { attackBonus := some n, ability, .. } => n + c.lift ability
      | some k => c.mod k.ability + profBonus c.level
      | none => c.mod a + profBonus c.level) + c.spellAttackBonus := by
  unfold Creature.spellDC Creature.spellAttack Creature.castWith
  cases c.casting with
  | none => exact ⟨rfl, rfl⟩
  | some k => obtain ⟨a', dc, n⟩ := k; cases dc <;> cases n <;> exact ⟨rfl, rfl⟩

end Dnd
