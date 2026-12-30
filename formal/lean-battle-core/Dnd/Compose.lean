import Dnd.Module

/-!
# Many modules, one rule set

Each `Module` carries the proof that its own rules are well-formed. What is left for the whole set
is that no two rules share an id, which one pass over the ids decides. So the registry does not
get slower than linear with the number of rules.
-/

namespace Dnd

def merge (ms : List Module) : RuleSet := ms.foldr (·.rules ++ ·) {}

theorem mem_merge {α : Type} {f : RuleSet → List α} (h0 : f {} = [])
    (happ : ∀ a b : RuleSet, f (a ++ b) = f a ++ f b) {ms : List Module} {x : α} :
    x ∈ f (merge ms) ↔ ∃ m ∈ ms, x ∈ f m.rules := by
  unfold merge
  induction ms with
  | nil => simp [h0]
  | cons m ms ih => simp [happ, ih]

/-- No two rules of one sort, and no two effects, share an id. -/
def RuleSet.distinct (rs : RuleSet) : Bool :=
  nodupBits HasNum.num 0 (rs.actions.map (·.id)) && nodupBits HasNum.num 0 (rs.reactions.map (·.id)) &&
    nodupBits HasNum.num 0 (rs.known.map (·.id))

/-- The ids that are there twice: of actions, of reactions, of effects. For a message, not a proof. -/
def RuleSet.clashes (rs : RuleSet) : List Nat × List Nat × List Nat :=
  let twice (l : List Nat) := l.filter (1 < l.count ·)
  (twice (rs.actions.map (·.id.id)), twice (rs.reactions.map (·.id.id)), twice (rs.known.map (·.id.id)))

/-- The effects of these modules that some module borrows. Two whole effects are dear to compare, so an id decides first
whether one has to be compared at all. -/
def lent (ms : List Module) : List EffectKind :=
  let ids := (ms.flatMap (·.borrows)).foldl (fun seen k => seen ||| (1 <<< k.id.id)) 0
  (merge ms).effects.filter fun k => ids.testBit k.id.id

/-- What the registry decides: no id is there twice, and every borrowed effect belongs to a module. -/
def registers (ms : List Module) : Bool :=
  (merge ms).distinct && ms.all fun m => m.borrows.all (lent ms).contains

/-- The merge of modules is well-formed if their ids are distinct. -/
theorem merge_wf {ms : List Module} (h : registers ms = true) : (merge ms).WF := by
  obtain ⟨h, hb⟩ := Bool.and_eq_true_iff.mp h
  have A := fun x => mem_merge (f := (·.actions)) rfl (fun _ _ => rfl) (ms := ms) (x := x)
  have R := fun x => mem_merge (f := (·.reactions)) rfl (fun _ _ => rfl) (ms := ms) (x := x)
  have E : ∀ m ∈ ms, ∀ k ∈ (m.rules.with m.borrows).known, k ∈ (merge ms).known := by
    intro m hm k hk
    rcases List.mem_append.mp hk with hk | hk
    · exact List.mem_append.mpr (.inl hk)
    · rcases List.mem_append.mp hk with hk | hk
      · exact List.mem_append.mpr (.inr ((mem_merge (f := (·.effects)) rfl (fun _ _ => rfl)).mpr ⟨m, hm, hk⟩))
      · have := List.all_eq_true.mp (List.all_eq_true.mp hb m hm) k hk
        exact List.mem_append.mpr (.inr (List.mem_filter.mp (List.contains_iff_mem.mp this)).1)
  simp only [RuleSet.distinct, Bool.and_eq_true] at h
  refine ⟨?_, ?_, nodupBits_sound h.1.1, nodupBits_sound h.1.2, nodupBits_sound h.2, ?_, ?_, ⟨?_, ?_⟩, ?_⟩
  · intro a hx; obtain ⟨m, _, hx⟩ := (A a).mp hx; exact m.wf.1 a hx
  · intro r hx; obtain ⟨m, _, hx⟩ := (R r).mp hx; exact m.wf.2.1 r hx
  · intro a hx k hk; obtain ⟨m, hm, hx⟩ := (A a).mp hx
    exact E m hm k (m.wf.2.2.2.2.2.1 a hx k hk)
  · intro r hx k hk; obtain ⟨m, hm, hx⟩ := (R r).mp hx
    exact E m hm k (m.wf.2.2.2.2.2.2.1 r hx k hk)
  · intro a hx; obtain ⟨m, _, hx⟩ := (A a).mp hx; exact m.wf.2.2.2.2.2.2.2.1.1 a hx
  · intro r hx; obtain ⟨m, _, hx⟩ := (R r).mp hx; exact m.wf.2.2.2.2.2.2.2.1.2 r hx
  · intro r hx; obtain ⟨m, _, hx⟩ := (R r).mp hx; exact m.wf.2.2.2.2.2.2.2.2 r hx

theorem merge_singleBlows (ms : List Module) : (merge ms).SingleBlows := by
  constructor
  · intro a hx
    obtain ⟨m, _, hx⟩ := (mem_merge (f := (·.actions)) rfl (fun _ _ => rfl)).mp hx
    exact m.single.1 a hx
  · intro r hx
    obtain ⟨m, _, hx⟩ := (mem_merge (f := (·.reactions)) rfl (fun _ _ => rfl)).mp hx
    exact m.single.2 r hx

end Dnd
