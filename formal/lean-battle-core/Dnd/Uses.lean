import Dnd.Library

/-!
# Limited uses: what a rest gives back

Within a battle a use is a `Resource` in the price of a rule, and "Recharge X–Y" a mark
(`use_limit`, `spent_until_recharged`). What a sheet has at most, and which rest gives it back, only
matters between battles. `Creature.rest` is that step. No input starts it.
-/

namespace Dnd

/-- When uses come back. -/
inductive Rest
  | short
  /-- A Long Rest gives back what a Short Rest does too. -/
  | long
  /-- A new day, for "X/Day". -/
  | day
  deriving DecidableEq, Repr

/-- `now` gives back what comes back at `wanted`. -/
def Rest.covers (now wanted : Rest) : Bool := now == wanted || (now == .long && wanted == .short)

/-- One line of a sheet: at most `uses` of `resource`, back after `per`. -/
structure Limit where
  resource : Resource
  uses : Nat
  per : Rest
  deriving DecidableEq, Repr

def Limit.refill (now : Rest) (l : List (Resource × Nat)) (x : Limit) : List (Resource × Nat) :=
  if now.covers x.per then (x.resource, x.uses) :: l.filter (·.1 != x.resource) else l

/-- SRD "Limited Usage": "X/Day", and "Recharge after a Short or Long Rest". Either rest also brings
back every ability that recharges with a die. A Long Rest gives back a Hit Point maximum that was
reduced. -/
def Creature.rest (now : Rest) (limits : List Limit) (c : Creature) : Creature :=
  { c with resources := limits.foldl (Limit.refill now) c.resources
           marks := c.marks.filter (·.recharges.isNone || now == .day)
           maxHp := if now = .long then c.maxHp + c.drained else c.maxHp
           drained := if now = .long then 0 else c.drained }

private theorem usesOf_filter {r r' : Resource} (l : List (Resource × Nat)) (h : r ≠ r') :
    usesOf r (l.filter (·.1 != r')) = usesOf r l := by
  induction l with
  | nil => rfl
  | cons p l ih =>
    obtain ⟨k, v⟩ := p
    by_cases hk : k = r'
    · subst hk; simp [usesOf, ih, Ne.symm h]
    · simp [usesOf, ih, hk]

/-- A rest never takes the uses above the limit: with one line for each resource, whoever had no
more than the limit has no more afterwards, and exactly the limit if the rest covers it. -/
theorem rest_uses {limits : List Limit} (hn : (limits.map (·.resource)).Nodup) (now : Rest)
    {x : Limit} (hx : x ∈ limits) (c : Creature) :
    (c.rest now limits).uses x.resource =
      if now.covers x.per then x.uses else c.uses x.resource := by
  unfold Creature.rest Creature.uses; dsimp only
  generalize c.resources = l
  induction limits generalizing l with
  | nil => cases hx
  | cons y ys ih =>
    obtain ⟨hy, hn⟩ := List.nodup_cons.mp hn
    have other : ∀ (zs : List Limit) l, x.resource ∉ zs.map (·.resource) →
        usesOf x.resource (zs.foldl (Limit.refill now) l) = usesOf x.resource l := by
      intro zs
      induction zs with
      | nil => exact fun _ _ => rfl
      | cons z zs ih =>
        intro l h
        simp only [List.map_cons, List.mem_cons, not_or] at h
        rw [List.foldl_cons, ih _ h.2]; unfold Limit.refill; split
        · simp [usesOf, Ne.symm h.1, usesOf_filter _ h.1]
        · rfl
    rcases List.mem_cons.mp hx with rfl | hx
    · rw [List.foldl_cons, other _ _ hy]; unfold Limit.refill; split <;> simp [usesOf]
    · rw [List.foldl_cons, ih hn hx]; split
      · rfl
      · have : x.resource ≠ y.resource := fun e => hy (List.mem_map.mpr ⟨x, hx, e⟩)
        unfold Limit.refill; split
        · simp [usesOf, Ne.symm this, usesOf_filter _ this]
        · rfl

/-- A Long Rest gives back a Hit Point maximum that was reduced, and nothing else does. -/
theorem rest_maximum (now : Rest) (limits : List Limit) (c : Creature) :
    (c.rest now limits).maxHp + (c.rest now limits).drained = c.maxHp + c.drained ∧
      ((c.rest now limits).drained = 0 ↔ now = .long ∨ c.drained = 0) := by
  unfold Creature.rest; dsimp only; split <;> simp [*]

/-- After a Short or Long Rest nothing waits for a die. -/
theorem rest_recharges {now : Rest} (h : now ≠ .day) (limits : List Limit) (c : Creature) :
    ∀ m ∈ (c.rest now limits).marks, m.recharges = none := by
  intro m hm
  have := (List.mem_filter.mp hm).2
  cases now <;> simp_all

end Dnd
