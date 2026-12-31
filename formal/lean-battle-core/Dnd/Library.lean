import Dnd.Rules

/-!
# The lemma layer for feature files

Feature proofs use these lemmas and those of `Dnd.Rules` and do not unfold the
interpreter. Statements speak of creatures, their effects and budgets, of `step` and `run`, and of
the Hole that a state waits at. A change of the interpreter is repaired here once.

1. what one effect contributes
2. effects and budgets when turns pass
3. single operations
4. actions and reactions as whole steps
5. what a trigger offers
6. a property of one creature across any inputs, and the budget framing that follows
-/

namespace Dnd

variable {rs : RuleSet} {s s' : State} {c d : Creature} {e : EffectInstance}

/-! ## 1. What one effect contributes -/

/-- `c` with one effect instance taken away. -/
def Creature.without (e : EffectInstance) (c : Creature) : Creature :=
  { c with effects := c.effects.erase e }

/-- `e` is the only casting of its spell on `c`, and nothing there hangs on it. -/
structure Creature.Bears (c : Creature) (e : EffectInstance) : Prop where
  mem : e ∈ c.effects
  sole : ∀ f ∈ c.effects.erase e, f.kind.name ≠ e.kind.name
  free : ∀ f ∈ c.effects, f.kind.during ≠ some e.kind.id
  own : e.kind.hangs c = true

/-- Taking away an effect of another name changes nothing for a spell. -/
theorem strongest_erase {n : EffectId} (es : List EffectInstance) (h : e.kind.name ≠ n) :
    strongest n (es.erase e) = strongest n es := by
  induction es with
  | nil => rfl
  | cons a es ih =>
    by_cases ha : a = e
    · subst ha; rw [List.erase_cons_head, strongest_cons, ite_eq_right fun x => h x.1]
    · rw [List.erase_cons_tail (by simpa using ha), strongest_cons, strongest_cons, ih]

theorem Creature.Bears.counts (h : c.Bears e) : e ∈ c.counting := by
  refine Creature.counts h.mem h.own fun f hf hn => ?_
  by_cases he : f = e
  · exact .inr he
  · exact absurd hn (h.sole f ((List.mem_erase_of_ne he).mpr hf))

theorem hangs_without (h : e ∈ c.effects) {k : EffectKind} (hk : k.during ≠ some e.kind.id) : k.hangs (c.without e) = k.hangs c := by
  have hp := List.perm_cons_erase h
  unfold EffectKind.hangs
  cases hd : k.during with
  | none => rfl
  | some x =>
    have : (e.kind.id == x) = false := beq_eq_false_iff_ne.mpr fun hx => hk (by rw [hd, hx])
    simp [Creature.without, hp.any_eq, this]

theorem Creature.Bears.hangs (h : c.Bears e) {k : EffectKind} (hk : k.during ≠ some e.kind.id) : k.hangs (c.without e) = k.hangs c :=
  hangs_without h.mem hk

theorem Creature.Bears.heeds (h : c.Bears e) {f : EffectInstance} (hf : f ∈ c.effects.erase e) : (c.without e).heeds f = c.heeds f := by
  unfold Creature.heeds Creature.leads; rw [h.hangs (h.free f (List.mem_of_mem_erase hf))]
  unfold Creature.without; dsimp only
  rw [strongest_erase _ fun hn => h.sole f hf hn.symm]

/-- What counts besides it is what counts without it. -/
theorem Creature.Bears.counting (h : c.Bears e) : c.counting.Perm (e :: (c.without e).counting) := by
  have hk := (List.mem_filter.mp h.counts).2
  unfold Creature.counting at hk ⊢
  refine ((List.perm_cons_erase h.mem).filter _).trans ?_
  rw [List.filter_cons_of_pos hk]
  exact .cons e (.of_eq (List.filter_congr fun f hf => (h.heeds hf).symm))

theorem Creature.Bears.live (h : c.Bears e) (himm : e.kind.conditionImmunities = []) {k : EffectKind}
    (hk : k.during ≠ some e.kind.id) : k.live (c.without e) = k.live c := by
  have hp := List.perm_cons_erase h.mem
  have ha : (c.without e).admits = c.admits := by
    funext t; simp [Creature.admits, Creature.without, hp.any_eq, himm]
  unfold EffectKind.live; rw [ha, h.hangs hk]

/-- Removing an effect with no Speed data leaves the ordered Speed grants unchanged. -/
private theorem speed_data_without {e : EffectInstance} (hs : e.kind.speed = {}) (es : List EffectInstance) :
    es.findSome? (·.kind.speed.only) = (es.erase e).findSome? (·.kind.speed.only) ∧
      es.flatMap (·.kind.speed.grants) = (es.erase e).flatMap (·.kind.speed.grants) := by
  induction es with
  | nil => exact ⟨rfl, rfl⟩
  | cons a es ih =>
    by_cases ha : a = e
    · subst a; simp [hs]
    · rw [List.erase_cons_tail (by simpa using ha)]
      simp [List.findSome?_cons, List.flatMap_cons, ih.1, ih.2]

/-- The effective numerical speeds are unchanged by removing a Speed-neutral effect whose peers still count. -/
theorem Creature.speedOf_without (hb : c.Bears e) (hs : e.kind.speed = {}) (kind : SpeedKind) :
    (c.without e).speedOf kind = c.speedOf kind := by
  have hd := speed_data_without hs c.effects
  have hp : (c.without e).plainSpeed kind = c.plainSpeed kind := by
    simp only [Creature.plainSpeed, Creature.without, hd.1, hd.2]
  have hsum : (c.counting.map (·.kind.speed.plus)).sum = ((e :: (c.without e).counting).map (·.kind.speed.plus)).sum :=
    (hb.counting.map (fun x => x.kind.speed.plus)).foldr_eq' (f := fun (a b : Int) => a + b) (fun _ _ _ _ _ => by omega) (0 : Int)
  have hdouble := ((hb.counting.filter (·.kind.speed.doubled)).length_eq)
  have hhalf := ((hb.counting.filter (·.kind.speed.halved)).length_eq)
  simp only [List.map_cons, List.sum_cons, List.filter_cons, hs] at hsum hdouble hhalf
  simp only [Creature.speedOf, hp, hsum, hdouble, hhalf]
  simp

/-- Removing a condition-free effect cannot change condition membership when no peer depends on it. -/
theorem Creature.has_without (he : e ∈ c.effects) (himm : e.kind.conditionImmunities = [])
    (hcon : e.kind.conditions = []) (hfree : ∀ f ∈ c.effects, f.kind.during ≠ some e.kind.id) :
    (c.without e).has = c.has := by
  have hp := List.perm_cons_erase he
  have ha : (c.without e).admits = c.admits := by
    funext t; simp [Creature.admits, Creature.without, hp.any_eq, himm]
  have hu : ∀ x ∈ c.effects, x.kind.tagsOn (c.without e) = x.kind.tagsOn c := fun x hx => by
    simp only [EffectKind.tagsOn, EffectKind.live, ha, hangs_without he (hfree x hx)]
  have ho : (c.without e).ownTags = c.ownTags := by simp only [Creature.ownTags, ha]; rfl
  funext t
  rw [Bool.eq_iff_iff]
  simp only [Creature.has, Creature.tags, List.contains_iff_mem, List.mem_append, List.mem_flatMap, ho]
  constructor
  · rintro (h | ⟨x, hx, h⟩)
    · exact .inl h
    · exact .inr ⟨x, List.mem_of_mem_erase hx, (hu x (List.mem_of_mem_erase hx)) ▸ h⟩
  · rintro (h | ⟨x, hx, h⟩)
    · exact .inl h
    · by_cases hxe : x = e
      · subst x; simp [EffectKind.tagsOn, hcon] at h
      · exact .inr ⟨x, (List.mem_erase_of_ne hxe).mpr hx, (hu x hx).symm ▸ h⟩

/-- A neutral effect does not change any declarative contribution requirement when removed. -/
theorem Creature.benefits_without (he : e ∈ c.effects)
    (hfree : ∀ f ∈ c.effects, f.kind.during ≠ some e.kind.id)
    (hs : ∀ kind, (c.without e).speedOf kind = c.speedOf kind)
    (himm : e.kind.conditionImmunities = []) (hcon : e.kind.conditions = []) (hbars : e.kind.bars = [])
    (k : EffectKind) : k.ownContribution (c.without e) = k.ownContribution c := by
  have hp := List.perm_cons_erase he
  have ha : (c.without e).admits = c.admits := by
    funext t; simp [Creature.admits, Creature.without, hp.any_eq, himm]
  have hg : ∀ x ∈ c.effects, x.kind.barsOn (c.without e) = x.kind.barsOn c := fun x hx => by
    simp only [EffectKind.barsOn, EffectKind.tagsOn, EffectKind.live, ha, hangs_without he (hfree x hx)]
    rfl
  have hz : e.kind.barsOn c = [] := by simp [EffectKind.barsOn, EffectKind.tagsOn, hcon, hbars]
  have hm : (c.without e).effects.any (fun x => (x.kind.barsOn (c.without e)).contains .movement) =
      c.effects.any (fun x => (x.kind.barsOn c).contains .movement) := by
    rw [hp.any_eq, List.any_cons, hz]; simp only [List.contains_nil, Bool.false_or]
    change (c.effects.erase e).any _ = (c.effects.erase e).any _
    rw [Bool.eq_iff_iff, List.any_eq_true, List.any_eq_true]
    constructor <;> rintro ⟨x, hx, h⟩
    · exact ⟨x, hx, (hg x (List.mem_of_mem_erase hx)) ▸ h⟩
    · exact ⟨x, hx, (hg x (List.mem_of_mem_erase hx)).symm ▸ h⟩
  have heff : (c.without e).effectiveSpeed = c.effectiveSpeed := by
    funext kind; simp only [Creature.effectiveSpeed, hm, hs kind]
  have hhas := Creature.has_without he himm hcon hfree
  simp only [EffectKind.ownContribution, EffectKind.benefits, ContributionRequirement.holds, heff, hhas]
  rfl

/-- In particular, removing a neutral independent casting preserves every benefit requirement. -/
theorem Creature.Bears.benefits_without (hb : c.Bears e) (hs : e.kind.speed = {})
    (himm : e.kind.conditionImmunities = []) (hcon : e.kind.conditions = []) (hbars : e.kind.bars = [])
    (k : EffectKind) : k.ownContribution (c.without e) = k.ownContribution c :=
  Creature.benefits_without hb.mem hb.free (Creature.speedOf_without hb hs) himm hcon hbars k

/-- Does it ask for this effect? -/
def Like.asks (k : EffectId) : Like → Bool
  | .bears e | .bearsTimes e _ => e == k
  -- The name of an effect does not show in its number.
  | .under _ => true
  | _ => false

/-- An effect without conditions that no passive feature asks for: the same features count without it. -/
theorem passives_apart (himm : e.kind.conditionImmunities = []) (hcon : e.kind.conditions = [])
    (hask : ∀ p ∈ rs.passives, ∀ x ∈ p.whilst, x.asks e.kind.id = false) (he : e ∈ c.effects)
    (hfree : ∀ f ∈ c.effects, f.kind.during ≠ some e.kind.id) :
    rs.passivesOf (c.without e) = rs.passivesOf c := by
  have hp := List.perm_cons_erase he
  have ha : (c.without e).admits = c.admits := by
    funext t; simp [Creature.admits, Creature.without, hp.any_eq, himm]
  have hh : ∀ t, (c.without e).has t = c.has t := fun t => by
    have : e.kind.tagsOn c = [] := by simp [EffectKind.tagsOn, hcon]
    have hm : ∀ x, x ∈ c.effects ↔ x = e ∨ x ∈ c.effects.erase e := fun x => by rw [hp.mem_iff, List.mem_cons]
    have hu : ∀ x ∈ c.effects, x.kind.tagsOn (c.without e) = x.kind.tagsOn c := fun x hx => by
      simp only [EffectKind.tagsOn, EffectKind.live, ha, hangs_without he (hfree x hx)]
    have ho : (c.without e).ownTags = c.ownTags := by simp only [Creature.ownTags, ha]; rfl
    rw [Bool.eq_iff_iff]
    simp only [Creature.has, Creature.tags, List.contains_iff_mem, List.mem_append, List.mem_flatMap, ho]
    simp only [Creature.without]
    constructor
    · rintro (h | ⟨x, hx, h⟩)
      · exact .inl h
      · have hx := (hm x).mpr (.inr hx)
        exact .inr ⟨x, hx, hu x hx ▸ h⟩
    · rintro (h | ⟨x, hx, h⟩)
      · exact .inl h
      · rcases (hm x).mp hx with rfl | hx'
        · rw [this] at h; cases h
        · exact .inr ⟨x, hx', by rw [← hu x hx] at h; exact h⟩
  refine List.filter_congr fun p hpm => ?_
  have : ∀ x ∈ p.whilst, (c.without e).like x = c.like x := fun x hx => by
    have hk := hask p hpm x hx
    cases x <;> simp only [Creature.like, hh, ha] <;> try rfl
    · have hk : (e.kind.id == ‹EffectId›) = false := beq_eq_false_iff_ne.mpr fun h => beq_eq_false_iff_ne.mp hk h.symm
      rw [hp.any_eq, List.any_cons, hk, Bool.false_or]; rfl
    · have hk : (e.kind.id == ‹EffectId›) = false := beq_eq_false_iff_ne.mpr fun h => beq_eq_false_iff_ne.mp hk h.symm
      rw [(hp.filter _).length_eq, List.filter_cons, ite_eq_right (by simp [hk])]; rfl
    · cases hk
  have : p.whilst.all (c.without e).like = p.whilst.all c.like := by
    rw [Bool.eq_iff_iff, List.all_eq_true, List.all_eq_true]
    exact ⟨fun h x hx => this x hx ▸ h x hx, fun h x hx => (this x hx).symm ▸ h x hx⟩
  rw [this]; rfl

theorem passives_without (himm : e.kind.conditionImmunities = []) (hcon : e.kind.conditions = [])
    (hask : ∀ p ∈ rs.passives, ∀ x ∈ p.whilst, x.asks e.kind.id = false) (hb : c.Bears e) :
    rs.passivesOf (c.without e) = rs.passivesOf c := passives_apart himm hcon hask hb.mem hb.free

/-- Without a casting that does not count the same one counts. -/
theorem strongest_outshone {n : EffectId} {b : EffectInstance} {es : List EffectInstance} (h : strongest n es = some b) (hb : b ≠ e) :
    strongest n (es.erase e) = some b := by
  induction es with
  | nil => cases h
  | cons a es ih =>
    by_cases ha : a = e
    · subst ha; rw [List.erase_cons_head]; rw [strongest_cons] at h; split at h
      · exact absurd (Option.some.inj h).symm hb
      · exact h
    · rw [List.erase_cons_tail (by simpa using ha), strongest_cons]; rw [strongest_cons] at h; split at h
      · rename_i hc
        rw [ite_eq_left]
        · exact h
        refine ⟨hc.1, ?_⟩
        cases hs : strongest n (es.erase e) with
        | none => rfl
        | some x =>
          obtain ⟨h₁, h₂, _⟩ := strongest_some hs
          have hx := List.mem_of_mem_erase h₁
          obtain ⟨y, hy⟩ := Option.isSome_iff_exists.mp (strongest_isSome hx h₂)
          have := hc.2; rw [hy] at this
          have := (strongest_some hy).2.2 x hx h₂
          simp_all; omega
      · rename_i hc
        have := ih h
        rw [h] at hc
        rw [this, ite_eq_right hc]

/-- SRD "Combining Spell Effects": "if two Clerics cast Bless on the same target, that target gains the spell's benefit only once": a
casting that does not count, because another one of the same spell is more potent or newer, adds nothing to the numbers. -/
theorem contribution_outshone (he : e ∈ c.effects) (hl : c.leads e = false) (hfree : ∀ f ∈ c.effects, f.kind.during ≠ some e.kind.id)
    (himm : e.kind.conditionImmunities = []) (hcon : e.kind.conditions = [])
    (hown : rs.passivesOf (c.without e) = rs.passivesOf c)
    (hspeed : e.kind.speed = {}) (hbars : e.kind.bars = []) : rs.contribution (c.without e) = rs.contribution c := by
  have hp := List.perm_cons_erase he
  have ha : c.admits = (c.without e).admits := by
    funext t; simp [Creature.admits, Creature.without, hp.any_eq, himm]
  have ho : (c.without e).ownTags = c.ownTags := by simp only [Creature.ownTags, ha]; rfl
  have hs : ∀ n, strongest n (c.effects.erase e) = strongest n c.effects := fun n => by
    by_cases hn : e.kind.name = n
    · obtain ⟨b, hb⟩ := Option.isSome_iff_exists.mp (strongest_isSome he hn)
      have hne : b ≠ e := by
        rintro rfl
        subst hn; simp [Creature.leads, hb] at hl
      rw [hb, strongest_outshone hb hne]
    · exact strongest_erase _ hn
  have hno : c.heeds e = false := by unfold Creature.heeds; rw [hl, Bool.and_false]
  have hheeds : ∀ x ∈ c.effects.erase e, (c.without e).heeds x = c.heeds x := fun x hx => by
    unfold Creature.heeds Creature.leads; rw [hangs_without he (hfree x (List.mem_of_mem_erase hx))]
    unfold Creature.without; dsimp only; rw [hs]
  have hc : (c.without e).counting = c.counting := by
    unfold Creature.counting
    change (c.effects.erase e).filter _ = c.effects.filter _
    rw [List.filter_congr hheeds, ← List.erase_filter]
    apply List.erase_of_not_mem
    simp [List.mem_filter, hno]
  have hnumeric : ∀ kind, (c.without e).speedOf kind = c.speedOf kind := fun kind => by
    have hd := speed_data_without hspeed c.effects
    have hp : (c.without e).plainSpeed kind = c.plainSpeed kind := by
      simp only [Creature.plainSpeed, Creature.without, hd.1, hd.2]
    simp only [Creature.speedOf, hp, hc]
  have hbenefit := Creature.benefits_without he hfree hnumeric himm hcon hbars
  have hk : ∀ x ∈ c.effects.erase e, x.share c = x.share (c.without e) := fun x hx => by
    have hg := hangs_without he (hfree x (List.mem_of_mem_erase hx))
    have hd : (c.without e).heeds x = c.heeds x := by
      unfold Creature.heeds Creature.leads; rw [hg]; unfold Creature.without; dsimp only; rw [hs]
    unfold EffectInstance.share; rw [hd, hbenefit x.kind]
    simp only [EffectKind.tagsOn, EffectKind.live, ha, hg]
  have hz : e.share c = {} := by
    have : c.heeds e = false := by unfold Creature.heeds; rw [hl, Bool.and_false]
    unfold EffectInstance.share; rw [this]; simp [EffectKind.tagsOn, hcon, Contribution.zero_add]
  rw [rs.contribution_effects c, rs.contribution_effects (c.without e), Contribution.sum_perm (hp.map _), List.map_cons,
    Contribution.sum_cons, List.map_congr_left hk, hz, Contribution.zero_add]
  simp only [RuleSet.ownContribution, hown, ho]; rfl

/-- Of several castings of one kind one counts, whichever it is. -/
theorem some_casting_counts (he : e ∈ c.effects) (hd : e.kind.during = none)
    (hsame : ∀ f ∈ c.effects, f.kind.name = e.kind.name → f.kind = e.kind) : ∃ f ∈ c.counting, f.kind = e.kind := by
  obtain ⟨b, hb⟩ := Option.isSome_iff_exists.mp (strongest_isSome he rfl)
  obtain ⟨h₁, h₂, _⟩ := strongest_some hb
  have hk := hsame b h₁ h₂
  exact ⟨b, List.mem_filter.mpr ⟨h₁, by simp [Creature.heeds, Creature.leads, EffectKind.hangs, hk, hd, hb]⟩, hk⟩

/-- An active effect, with its conditions, is one summand of the total. -/
theorem contribution_erase (hb : c.Bears e) (himm : e.kind.conditionImmunities = [])
    (hown : rs.passivesOf (c.without e) = rs.passivesOf c)
    (hbenefit : ∀ x ∈ c.effects.erase e, x.kind.ownContribution (c.without e) = x.kind.ownContribution c) :
    rs.contribution c = rs.contribution (c.without e) + e.kind.totalOn c := by
  have hp := List.perm_cons_erase hb.mem
  have ha : c.admits = (c.without e).admits := by
    funext t; simp [Creature.admits, Creature.without, hp.any_eq, himm]
  have hk : ∀ x ∈ c.effects.erase e, x.share c = x.share (c.without e) := fun x hx => by
    simp only [EffectInstance.share, hb.heeds hx, hbenefit x hx, EffectKind.tagsOn, ha, hb.live himm (hb.free x (List.mem_of_mem_erase hx))]
  have ho : (c.without e).ownTags = c.ownTags := by simp only [Creature.ownTags, ha]; rfl
  rw [rs.contribution_effects, rs.contribution_effects, Contribution.sum_perm (hp.map _), List.map_cons,
    Contribution.sum_cons, List.map_congr_left hk, EffectInstance.share_all (List.mem_filter.mp hb.counts).2]
  simp only [RuleSet.ownContribution, hown, ho]
  rw [Contribution.add_comm (e.kind.totalOn _), ← Contribution.add_assoc]; rfl

theorem Modes.add_zero (m : Modes) : m + {} = m := Modes.ext' (Nat.add_zero _) (Nat.add_zero _)

/-- An effect without attack modes of its own leaves the bearer's attack mode alone. -/
theorem attackMode_without (hb : c.Bears e) (himm : e.kind.conditionImmunities = []) (hown : rs.passivesOf (c.without e) = rs.passivesOf c)
    (hbenefit : ∀ x ∈ c.effects.erase e, x.kind.ownContribution (c.without e) = x.kind.ownContribution c)
    (h : (e.kind.totalOn c).attackModes = {})
    (o : Creature) (m : Modes := {}) : rs.attackMode c o m = rs.attackMode (c.without e) o m := by
  unfold RuleSet.attackMode
  rw [contribution_erase hb himm hown hbenefit, Contribution.add_attackModes, h, Modes.add_zero]

theorem defenseMode_without (hb : c.Bears e) (himm : e.kind.conditionImmunities = []) (hown : rs.passivesOf (c.without e) = rs.passivesOf c)
    (hbenefit : ∀ x ∈ c.effects.erase e, x.kind.ownContribution (c.without e) = x.kind.ownContribution c)
    (h : (e.kind.totalOn c).defenseModes = {})
    (o : Creature) (m : Modes := {}) : rs.attackMode o c m = rs.attackMode o (c.without e) m := by
  unfold RuleSet.attackMode
  rw [contribution_erase hb himm hown hbenefit, Contribution.add_defenseModes, h, Modes.add_zero]

theorem saveMode_without (hb : c.Bears e) (himm : e.kind.conditionImmunities = [])
    (hown : rs.passivesOf (c.without e) = rs.passivesOf c)
    (hbenefit : ∀ x ∈ c.effects.erase e, x.kind.ownContribution (c.without e) = x.kind.ownContribution c) {a : Ability}
    (h : (e.kind.totalOn c).saveModes.get a = {}) (hm : (e.kind.totalOn c).magicModes.get a = {}) (m : Bool := false)
    (w : Modes := {}) : rs.saveMode c a m w = rs.saveMode (c.without e) a m w := by
  unfold RuleSet.saveMode RuleSet.saveTotals
  rw [contribution_erase hb himm hown hbenefit, Contribution.add_saveModes, Contribution.add_magicModes, PerAbility.get_add,
    PerAbility.get_add, h, hm, Modes.add_zero, Modes.add_zero]

/-- One effect that counts with a mode makes the creature's total have it. -/
theorem effect_modes {f : Contribution → Modes} (h₀ : f {} = {})
    (hf : ∀ a b, f (a + b) = f a + f b) (he : e ∈ c.counting) :
    (0 < (f (e.kind.ownContribution c)).adv → 0 < (f (rs.contribution c)).adv) ∧
    (0 < (f (e.kind.ownContribution c)).dis → 0 < (f (rs.contribution c)).dis) := by
  have h := Contribution.sum_modes h₀ hf (c.effects.map (·.share c))
  have hs := EffectInstance.share_all (List.mem_filter.mp he).2
  have he := Creature.mem_counting he
  rw [rs.contribution_effects, hf]
  simp only [Modes.add_adv, Modes.add_dis]
  constructor <;> intro hm
  · have := h.1.mpr ⟨_, List.mem_map_of_mem he, by
      simp only [hs, EffectKind.totalOn, hf, Modes.add_adv]; omega⟩
    omega
  · have := h.2.mpr ⟨_, List.mem_map_of_mem he, by
      simp only [hs, EffectKind.totalOn, hf, Modes.add_dis]; omega⟩
    omega

/-- A source of Advantage on either side of an attack: an effect on the attacker, or one on
the defender that favours attacks against it. -/
def FavoursAttack (c d : Creature) : Prop :=
  (∃ e ∈ c.counting, 0 < (e.kind.ownContribution c).attackModes.adv) ∨
    ∃ e ∈ d.counting, 0 < (e.kind.ownContribution d).defenseModes.adv

def HampersAttack (c d : Creature) : Prop :=
  (∃ e ∈ c.counting, 0 < (e.kind.ownContribution c).attackModes.dis) ∨
    ∃ e ∈ d.counting, 0 < (e.kind.ownContribution d).defenseModes.dis

private theorem favoured_pos (h : FavoursAttack c d) :
    0 < (rs.contribution c).attackModes.adv + (rs.contribution d).defenseModes.adv := by
  rcases h with ⟨e, he, h⟩ | ⟨e, he, h⟩
  · have := (effect_modes (rs := rs) (f := (·.attackModes)) rfl (fun _ _ => rfl) he).1 h; omega
  · have := (effect_modes (rs := rs) (f := (·.defenseModes)) rfl (fun _ _ => rfl) he).1 h; omega

private theorem hampered_pos (h : HampersAttack c d) :
    0 < (rs.contribution c).attackModes.dis + (rs.contribution d).defenseModes.dis := by
  rcases h with ⟨e, he, h⟩ | ⟨e, he, h⟩
  · have := (effect_modes (rs := rs) (f := (·.attackModes)) rfl (fun _ _ => rfl) he).2 h; omega
  · have := (effect_modes (rs := rs) (f := (·.defenseModes)) rfl (fun _ _ => rfl) he).2 h; omega

/-- With a source of Advantage the attack never has Disadvantage, and has Advantage unless
something gives Disadvantage. The dual of `attackMode_hampered`. -/
theorem attackMode_favoured (h : FavoursAttack c d) {m : Modes} :
    rs.attackMode c d m ≠ .disadvantage ∧
      ((rs.contribution c).attackModes.dis + (rs.contribution d).defenseModes.dis + m.dis = 0 →
        rs.attackMode c d m = .advantage) := by
  have h := favoured_pos (rs := rs) h
  unfold RuleSet.attackMode
  rw [Modes.resolve_eq]; simp only [Modes.add_adv, Modes.add_dis]
  refine ⟨?_, fun h₀ => ite_eq_left ⟨by omega, h₀⟩⟩
  split
  · simp
  · rw [ite_eq_right (by omega)]; simp

/-- Any Advantage and any Disadvantage make a normal roll, however many there are. -/
theorem attackMode_cancels (ha : FavoursAttack c d) (hd : HampersAttack c d) {m : Modes} :
    rs.attackMode c d m = .normal := by
  have ha := favoured_pos (rs := rs) ha
  have hd := hampered_pos (rs := rs) hd
  unfold RuleSet.attackMode
  rw [Modes.resolve_eq]; simp only [Modes.add_adv, Modes.add_dis]
  rw [ite_eq_right (by omega), ite_eq_right (by omega)]

/-- The same for saves. -/
theorem saveMode_favoured {a : Ability} (he : e ∈ d.counting)
    (h : 0 < ((e.kind.ownContribution d).saveModes.get a).adv) (m : Bool := false)
    (w : Modes := {}) : rs.saveMode d a m w ≠ .disadvantage ∧
      ((rs.saveTotals d a m).dis + w.dis = 0 → rs.saveMode d a m w = .advantage) := by
  have h := (effect_modes (rs := rs) (f := (·.saveModes.get a)) (by cases a <;> rfl)
    (fun _ _ => by simp) he).1 h
  have h : 0 < (rs.saveTotals d a m).adv := Nat.lt_of_lt_of_le h (Nat.le_add_right ..)
  unfold RuleSet.saveMode
  rw [Modes.resolve_eq]; simp only [Modes.add_adv, Modes.add_dis]
  refine ⟨?_, fun h₀ => ite_eq_left ⟨by omega, h₀⟩⟩
  split
  · simp
  · rw [ite_eq_right (by omega)]; simp

theorem saveMode_cancels {a : Ability} {e' : EffectInstance} (he : e ∈ d.counting)
    (he' : e' ∈ d.counting) (ha : 0 < ((e.kind.ownContribution d).saveModes.get a).adv)
    (hd : 0 < ((e'.kind.ownContribution d).saveModes.get a).dis) (m : Bool := false) (w : Modes := {}) :
    rs.saveMode d a m w = .normal := by
  have ha := (effect_modes (rs := rs) (f := (·.saveModes.get a)) (by cases a <;> rfl)
    (fun _ _ => by simp) he).1 ha
  have hd := (effect_modes (rs := rs) (f := (·.saveModes.get a)) (by cases a <;> rfl)
    (fun _ _ => by simp) he').2 hd
  have ha : 0 < (rs.saveTotals d a m).adv := Nat.lt_of_lt_of_le ha (Nat.le_add_right ..)
  have hd : 0 < (rs.saveTotals d a m).dis := Nat.lt_of_lt_of_le hd (Nat.le_add_right ..)
  unfold RuleSet.saveMode
  rw [Modes.resolve_eq]; simp only [Modes.add_adv, Modes.add_dis]
  rw [ite_eq_right (by omega), ite_eq_right (by omega)]

/-! ## 2. Effects and budgets when turns pass -/

theorem passTurn_effects {j : CreatureId} {p : Nat} (hn : s.nextTurn? = some p)
    (hc : s.creature? j = some c) :
    ∃ d, s.passTurn.creature? j = some d ∧ d.effects = tickAll (s.boundaries p) c.effects := by
  rw [passTurn_creature? hn, hc]; exact ⟨_, rfl, rfl⟩

private theorem mem_tick_ends {x : CreatureId} {b : Boundary} {es : List EffectInstance} {n : Nat}
    (hx : e.kind.expiry = .endOfSource n) (h : e ∈ tick x b es) :
    ∃ e₀ ∈ es, e₀.kind = e.kind ∧ e₀.clock = e.clock ∧
      e.turnsLeft + (if (x, b) = (e.clock, Boundary.ends) then 1 else 0) = e₀.turnsLeft ∧
      ((x, b) = (e.clock, Boundary.ends) → 0 < e.turnsLeft) := by
  simp only [tick, List.mem_filterMap] at h
  obtain ⟨e₀, he, h⟩ := h
  have same : e.kind = e₀.kind ∧ e.clock = e₀.clock := by grind
  have hx₀ : e₀.kind.expiry = .endOfSource n := same.1 ▸ hx
  refine ⟨e₀, he, same.1.symm, same.2.symm, ?_⟩
  rw [same.2]
  by_cases hp : e₀.clock = x <;> cases b <;>
    simp [hx₀, hp] at h ⊢
  · subst h; rfl
  · obtain ⟨h1, rfl⟩ := h; dsimp only; omega
  · subst h; rfl
  · subst h; simp [Ne.symm hp]

private theorem tick_keeps {x : CreatureId} {b : Boundary} {es : List EffectInstance} {n : Nat}
    (hx : e.kind.expiry = .endOfSource n) (he : e ∈ es)
    (h : (if (x, b) = (e.clock, Boundary.ends) then 1 else 0) < e.turnsLeft) :
    { e with turnsLeft := e.turnsLeft - (if (x, b) = (e.clock, Boundary.ends) then 1 else 0) }
      ∈ tick x b es := by
  simp only [tick, List.mem_filterMap]
  refine ⟨e, he, ?_⟩
  by_cases hp : e.clock = x <;> cases b <;> simp [hx, hp, Ne.symm] at h ⊢
  · subst hp; rfl
  · exact h

/-- Every end of a turn of the source that passes takes exactly one off the
count, and an effect that went through one has some left. -/
theorem mem_tickAll_ends {bs : List (CreatureId × Boundary)} {es : List EffectInstance} {n : Nat}
    (hx : e.kind.expiry = .endOfSource n) (h : e ∈ tickAll bs es) :
    ∃ e₀ ∈ es, e₀.kind = e.kind ∧ e₀.clock = e.clock ∧
      e.turnsLeft + bs.count (e.clock, Boundary.ends) = e₀.turnsLeft ∧
      (0 < bs.count (e.clock, Boundary.ends) → 0 < e.turnsLeft) := by
  induction bs generalizing es with
  | nil => exact ⟨e, h, rfl, rfl, by simp, by simp⟩
  | cons p bs ih =>
    obtain ⟨e₁, he₁, hk, hs, heq, hpos⟩ := ih (es := tick p.1 p.2 es) h
    obtain ⟨e₀, he₀, hk', hs', heq', hpos'⟩ := mem_tick_ends (hk ▸ hx) he₁
    rw [hs] at heq' hpos'
    refine ⟨e₀, he₀, hk'.trans hk, hs'.trans hs, ?_⟩
    simp only [List.count_cons, beq_iff_eq] at heq' hpos' ⊢
    by_cases hp : p = (e.clock, Boundary.ends)
    · have := hpos' hp
      simp only [hp, ite_true] at heq' ⊢; omega
    · simp only [hp, ite_false] at heq' ⊢; omega

/-- An effect with more ends of turns to wait than pass is still there. -/
theorem tickAll_keeps_ends {bs : List (CreatureId × Boundary)} {es : List EffectInstance} {n : Nat}
    (hx : e.kind.expiry = .endOfSource n) (he : e ∈ es)
    (h : bs.count (e.clock, Boundary.ends) < e.turnsLeft) :
    { e with turnsLeft := e.turnsLeft - bs.count (e.clock, Boundary.ends) } ∈ tickAll bs es := by
  induction bs generalizing es e with
  | nil => exact he
  | cons p bs ih =>
    simp only [List.count_cons, beq_iff_eq] at h ⊢
    have hstep := tick_keeps (x := p.1) (b := p.2) hx he (by grind)
    have := ih (e := { e with turnsLeft := e.turnsLeft -
      (if (p.1, p.2) = (e.clock, Boundary.ends) then 1 else 0) }) (es := tick p.1 p.2 es)
      hx hstep (by grind)
    change _ ∈ tickAll bs (tick p.1 p.2 es)
    grind

/-- An effect that waits for the start of its source's turn outlives every run of turn
boundaries without that start. -/
theorem tickAll_keeps {bs : List (CreatureId × Boundary)} {es : List EffectInstance} {n : Nat}
    (hx : e.kind.expiry = .startOfSource n) (hb : (e.clock, Boundary.starts) ∉ bs)
    (he : e ∈ es) : e ∈ tickAll bs es := by
  induction bs generalizing es with
  | nil => exact he
  | cons b bs ih =>
    rw [List.mem_cons, not_or] at hb
    refine ih hb.2 (List.mem_filterMap.mpr ⟨e, he, ?_⟩)
    obtain ⟨x, k⟩ := b
    cases k
    · have : e.clock ≠ x := fun h => hb.1 (by rw [h])
      simp [hx, this]
    · simp [hx]

/-- The turn that is ending ends exactly once. -/
theorem count_own_end (hwf : s.WF) {a : CreatureId} (ha : s.actorId? = some a) (p : Nat) :
    (s.boundaries p).count (a, Boundary.ends) = 1 := by
  have hturn : ∀ q, s.order[q]? = some a → q = s.turn := fun q hq => by
    have hlt := (List.getElem?_eq_some_iff.mp hq).1
    exact (hwf.order_nodup.getElem?_inj hlt).mp (hq.trans ha.symm)
  have hmid : ∀ l : List Nat, (∀ q ∈ l, q ≠ s.turn) →
      ((l.filterMap (s.order[·]?)).flatMap
        (fun x => [(x, Boundary.starts), (x, Boundary.ends)])).count (a, Boundary.ends) = 0 := by
    intro l hl
    refine List.count_eq_zero.mpr fun h => ?_
    simp only [List.mem_flatMap, List.mem_filterMap] at h
    obtain ⟨x, ⟨q, hq, hx⟩, h⟩ := h
    have : x = a := by simp_all
    exact hl q hq (hturn q (this ▸ hx))
  have hlast : (((s.order[p]?).toList.map (·, Boundary.starts))).count (a, Boundary.ends) = 0 :=
    List.count_eq_zero.mpr (by simp)
  unfold State.boundaries State.skipped
  simp only [List.count_append, ha, hlast]
  rw [hmid]
  · simp
  · intro q hq
    split at hq <;> simp only [List.mem_append, List.mem_range'_1, List.mem_range] at hq <;> omega

/-- An effect that waits for ends of its source's turn: when that turn ends it has waited
one more, and it is gone if that was the last. The counterpart of `passTurn_expires`. -/
theorem passTurn_ends (hwf : s.WF) (ho : s.outcome? = none) {a j : CreatureId}
    (ha : s.actorId? = some a) (hc : s.creature? j = some c)
    (hd : s.passTurn.creature? j = some d) (he : e ∈ d.effects) (hsrc : e.clock = a) {n : Nat}
    (hx : e.kind.expiry = .endOfSource n) :
    ∃ e₀ ∈ c.effects, e₀.kind = e.kind ∧ e₀.clock = a ∧ e₀.turnsLeft = e.turnsLeft + 1 ∧
      2 ≤ e₀.turnsLeft := by
  obtain ⟨p, hn⟩ := nextTurn_of_undecided hwf ho
  obtain ⟨d', hd', heff⟩ := passTurn_effects hn hc
  cases hd'.symm.trans hd
  obtain ⟨e₀, he₀, hk, hs, heq, hpos⟩ := mem_tickAll_ends hx (heff ▸ he)
  rw [hsrc, count_own_end hwf ha p] at heq hpos
  have := hpos (by omega)
  exact ⟨e₀, he₀, hk, hs.trans hsrc, by omega, by omega⟩

/-- The same without `State.WF`, for any state in which a next turn exists. -/
theorem passTurn_ended {a j : CreatureId} {p : Nat} (hn : s.nextTurn? = some p)
    (ha : s.actorId? = some a) (hc : s.creature? j = some c)
    (hd : s.passTurn.creature? j = some d) (he : e ∈ d.effects) (hsrc : e.clock = a) {n : Nat}
    (hx : e.kind.expiry = .endOfSource n) :
    ∃ e₀ ∈ c.effects, e₀.kind = e.kind ∧ e₀.clock = a ∧ 2 ≤ e₀.turnsLeft := by
  obtain ⟨d', hd', heff⟩ := passTurn_effects hn hc
  cases hd'.symm.trans hd
  obtain ⟨e₀, he₀, hk, hs, heq, hpos⟩ := mem_tickAll_ends hx (heff ▸ he)
  have hcount : 0 < (s.boundaries p).count (e.clock, Boundary.ends) := by
    rw [hsrc]; simp [State.boundaries, ha]
  have := hpos hcount
  exact ⟨e₀, he₀, hk, hs.trans hsrc, by omega⟩

/-- One that has another end to wait for is still there, with one less to wait. -/
theorem passTurn_waits (hwf : s.WF) (ho : s.outcome? = none) {a j : CreatureId}
    (ha : s.actorId? = some a) (hc : s.creature? j = some c) (he : e ∈ c.effects)
    (hsrc : e.clock = a) {n : Nat} (hx : e.kind.expiry = .endOfSource n) (h : 2 ≤ e.turnsLeft) :
    ∃ d, s.passTurn.creature? j = some d ∧ { e with turnsLeft := e.turnsLeft - 1 } ∈ d.effects := by
  obtain ⟨p, hn⟩ := nextTurn_of_undecided hwf ho
  obtain ⟨d, hd, heff⟩ := passTurn_effects hn hc
  have hcount : (s.boundaries p).count (e.clock, Boundary.ends) = 1 := by
    rw [hsrc]; exact count_own_end hwf ha p
  have := tickAll_keeps_ends (bs := s.boundaries p) hx he (by omega)
  rw [hcount] at this
  exact ⟨d, hd, heff ▸ this⟩

/-- One that waits for the start of its source's turn survives when another turn starts. -/
theorem passTurn_stays {j : CreatureId} {p : Nat} (hn : s.nextTurn? = some p)
    (hc : s.creature? j = some c) (he : e ∈ c.effects) {n : Nat}
    (hx : e.kind.expiry = .startOfSource n) (hb : (e.clock, Boundary.starts) ∉ s.boundaries p) :
    ∃ d, s.passTurn.creature? j = some d ∧ e ∈ d.effects := by
  obtain ⟨d, hd, heff⟩ := passTurn_effects hn hc
  exact ⟨d, hd, heff ▸ tickAll_keeps hx hb he⟩

/-- Whoever's turn is next has a use for it, to act or for a Death Saving Throw, and has a
fresh budget. -/
theorem passTurn_fresh (hwf : s.WF) (ho : s.outcome? = none) :
    ∃ a c, s.passTurn.actorId? = some a ∧ s.passTurn.creature? a = some c ∧ c.acts = true ∧
      c.budget = c.fresh := by
  obtain ⟨m, hm, _, _, he⟩ := s.passTurn_eq
  obtain ⟨id, x, hx, _, hl⟩ := State.teamAlive_iff.mp
    (State.outcome?_eq_none.mp (hm.outcome?.trans ho)).1
  rw [he]; exact advanceTurn_actor (hm.wf hwf) ⟨id, x, hx, hl⟩

theorem passTurn_moves (u : State) : u.passTurn = u ∨ u.TurnBefore u.passTurn := by
  cases hn : u.nextTurn? with
  | none => exact .inl (by simp [State.passTurn, hn])
  | some p =>
    obtain ⟨v, hv, _, _, he⟩ := u.passTurn_eq
    have := advanceTurn_moves (s := v) ⟨p, (hv.actsAt p).trans (State.nextTurn?_eq_some hn).1⟩
    rw [hv.turn, hv.round] at this
    rw [he]; unfold State.TurnBefore; right; omega

/-- A turn of `t` starts after the clock shows `s` and before it shows more than `u`. The
creature may be too hurt to use it. `o` is the order at that time: creatures may join before
and after. -/
def TurnCame (t : CreatureId) (s u : State) : Prop :=
  ∃ p r o, (s.order.Sublist o ∧ o.Sublist u.order ∧ o[p]? = some t) ∧ (s.round < r ∨ s.round = r ∧ s.turn < p) ∧
    (r < u.round ∨ r = u.round ∧ p ≤ u.turn)

/-- Only a creature of which a turn starts gets its budget back. Whoever is `reactive` gets its Reaction in every turn. -/
theorem passTurn_budget {j : CreatureId} (hc : s.creature? j = some c)
    (hd : s.passTurn.creature? j = some d) :
    d.budget = c.renewed ∨ d = c ∨ TurnCame j s s.passTurn := by
  cases hn : s.nextTurn? with
  | none =>
    rw [show s.passTurn = s by simp [State.passTurn, hn], hc] at hd
    cases hd; exact .inr (.inl rfl)
  | some p =>
    have hclock : s.passTurn.turn = p ∧
        s.passTurn.round = if p ≤ s.turn then s.round + 1 else s.round := by
      let m := ((s.mapEffects (tickAll (s.boundaries p))).refresh (s.skipped p)).wipe
        (s.skipped p ++ (s.order[p]?).toList)
      have hsame : s.SameBody m := ((s.mapEffects_same _).trans (State.refresh_same _ _)).trans
        (State.wipe_same _ _)
      have hn' : m.nextTurn? = some p := by
        rw [← hn]; unfold State.nextTurn?
        rw [show m.actsAt = s.actsAt from funext hsame.actsAt, hsame.turn, hsame.order]
      obtain ⟨_, _, _, _, _, he⟩ := advanceTurn_of_next hn'
      rw [show s.passTurn = advanceTurn m by simp [State.passTurn, hn, m], he]; exact ⟨rfl, rfl⟩
    rw [passTurn_creature? hn, hc] at hd
    cases hd
    by_cases h : j ∈ s.skipped p ∨ s.order[p]? = some j
    · right; right; unfold TurnCame; rw [hclock.1, hclock.2]
      have ord : s.order.Sublist s.order ∧ s.order.Sublist s.passTurn.order :=
        ⟨.refl _, by rw [State.passTurn_order]; exact .refl _⟩
      rcases h with h | h
      · obtain ⟨q, hq, ho⟩ := List.mem_filterMap.mp h
        split at hq <;> simp only [List.mem_append, List.mem_range'_1, List.mem_range] at hq
        · exact ⟨q, s.round, _, ⟨ord.1, ord.2, ho⟩, by omega, by split <;> omega⟩
        · rcases hq with hq | hq
          · exact ⟨q, s.round, _, ⟨ord.1, ord.2, ho⟩, by omega, by split <;> omega⟩
          · exact ⟨q, s.round + 1, _, ⟨ord.1, ord.2, ho⟩, by omega, by split <;> omega⟩
      · by_cases hp : p ≤ s.turn
        · exact ⟨p, s.round + 1, _, ⟨ord.1, ord.2, h⟩, by omega, by rw [ite_eq_left hp]; omega⟩
        · exact ⟨p, s.round, _, ⟨ord.1, ord.2, h⟩, by omega, by rw [ite_eq_right hp]; omega⟩
    · exact .inl (ite_eq_right h)

/-! ## 3. Single operations -/

/-- Operations that ask for nothing. -/
def Op.automatic : Op → Bool
  | .applyEffect .. | .endConcentration _ | .endEffect .. | .gain .. | .summon .. | .dismiss | .transform _
  | .revert _ => true
  | _ => false

/-- The state after `body`, if all of it is automatic. -/
def carryOut (rs : RuleSet) (ctx : Ctx) (body : List Instr) (s : State) : State :=
  body.foldl (fun s i => exec rs s ctx i) s

@[simp] theorem carryOut_nil (ctx : Ctx) (s : State) : carryOut rs ctx [] s = s := rfl
@[simp] theorem carryOut_cons (ctx : Ctx) (i : Instr) (is : List Instr) (s : State) :
    carryOut rs ctx (i :: is) s = carryOut rs ctx is (exec rs s ctx i) := rfl

theorem carryOut_same (ctx : Ctx) (body : List Instr) (h : ∀ i ∈ body, i.op.steady = true)
    (s : State) : s.SameBody (carryOut rs ctx body s) := by
  induction body generalizing s with
  | nil => exact .refl s
  | cons i is ih => exact (exec_same _ _ _ (h i (by simp))).trans (ih (fun j hj => h j (by simp [hj])) _)

@[simp] theorem carryOut_ending (ctx : Ctx) (body : List Instr) (s : State) :
    (carryOut rs ctx body s).ending = s.ending := by
  induction body generalizing s with
  | nil => rfl
  | cons i is ih => exact (ih _).trans (exec_ending ..)

/-- An effect that does not incapacitate and brings no condition goes on its subject and does nothing else. -/
theorem exec_apply_if {ctx : Ctx} {k : EffectKind} (hk : k.mayIncapacitate = false) (on : Subject)
    {g : Guard} (hg : rs.holds s ctx g = true) (hn : k.conditions = [] := by rfl) :
    exec rs s ctx { op := .applyEffect k on, guard := g } = s.updateCreature
      (match on with | .source => ctx.source | .target => ctx.target)
      (·.gainEffect k ctx.source (k.expiry.clock ctx.source
        (match on with | .source => ctx.source | .target => ctx.target))
        (s.owns k ctx.source (match on with | .source => ctx.source | .target => ctx.target)) (if k.lingers then none else ctx.facts.level)) := by
  have : ∀ o : Option Creature, o.any k.incapacitates = false := fun o => by
    rw [← Bool.not_eq_true, Option.any_eq_true]
    rintro ⟨c, _, hc⟩; rw [EffectKind.mayIncapacitate_of hc] at hk; cases hk
  cases on <;> simp [exec, hg, State.giveEffect, State.warded, hn, this]

theorem exec_apply {ctx : Ctx} {k : EffectKind} (hk : k.mayIncapacitate = false) (on : Subject) (hn : k.conditions = [] := by rfl) :
    exec rs s ctx { op := .applyEffect k on } = s.updateCreature
      (match on with | .source => ctx.source | .target => ctx.target)
      (·.gainEffect k ctx.source (k.expiry.clock ctx.source
        (match on with | .source => ctx.source | .target => ctx.target))
        (s.owns k ctx.source (match on with | .source => ctx.source | .target => ctx.target)) (if k.lingers then none else ctx.facts.level)) := exec_apply_if hk on rfl hn

theorem exec_gain {ctx : Ctx} (k : Counter) (n : Amount) :
    exec rs s ctx { op := .gain k n } =
      s.updateCreature ctx.source fun c => (c.gain k (n.eval rs c)).owe (n.names rs c) n.mundane := by simp [exec, RuleSet.holds]

/-- A save is asked of the target, with the modes and extra dice in effect on it. -/
theorem need_save {ctx : Ctx} {a : Ability} {dc : DcSource} {g : Guard}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hg : rs.holds s ctx g = true) (ht : d.life ≠ .dead) :
    need rs s ctx { op := .saveRoll a dc, guard := g } =
      some (.d20 (rs.saveMode d a ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)) (rs.contribution d).saveDice) := by
  simp [need, hc, hd, ht, hg]

theorem need_heal {ctx : Ctx} {dice : DiceSource} {b : Bonus} {g : Guard}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hg : rs.holds s ctx g = true) (ht : d.life ≠ .dead) :
    need rs s ctx { op := .heal dice b, guard := g } =
      some (.dice [dice.group c 1]) := by
  simp [need, hc, hd, ht, hg]

theorem heal_applied {ctx : Ctx} {dice : DiceSource} {b : Bonus} {g : Guard} {n : Nat}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    resolve rs s ctx { op := .heal dice b, guard := g } (.dice [n]) =
      (s.updateCreature ctx.target (heal · (rs.healing ctx c d dice b n)), ctx,
        if ctx.facts.slot.isSome && d.hp < (heal d (rs.healing ctx c d dice b n)).hp then some .healed else none) := by
  simp only [resolve, hc, hd]

/-- Nothing is asked about a dead target, but a hit that has killed may still have an answer. -/
theorem need_dead {ctx : Ctx} {i : Instr} (hd : s.creature? ctx.target = some d)
    (ht : d.life = .dead) (ha : i.op.outlives = false) : need rs s ctx i = none := by
  unfold need; split
  · rename_i h; cases hd.symm.trans h; simp [ht, ha]
  · rfl

/-- A creature that is down makes no attack roll. -/
theorem need_attack_down {ctx : Ctx} {via : AttackVia} {g : Guard}
    (hc : s.creature? ctx.source = some c) (hl : c.life ≠ .alive) :
    need rs s ctx { op := .attackRoll via, guard := g } = none := by
  unfold need; split
  · rename_i h _; cases hc.symm.trans h; simp [hl]
  · rfl

/-- What an attack roll puts on record. -/
theorem attack_recorded {ctx : Ctx} {via : AttackVia} {g : Guard} {first : D20}
    {second : Option D20} {extra : Int} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) :
    ∃ roll, (resolve rs s ctx { op := .attackRoll via, guard := g }
        (.d20 first second extra)).2.1.attack = some roll ∧
      roll.face = d20Total (rs.hitMode s ctx c d via) first second ∧ roll.ability = via.ability (c.wield ctx) ∧
      roll.bonus = via.eval (c.wield ctx) + (rs.contribution c).attackBonus + rs.modHit ctx (c.wield ctx) via + extra := by
  simp [resolve, hc, hd]

/-! ## 4. Actions and reactions as whole steps -/

theorem action?_of_mem (hrs : rs.WF) {a : ActionSpec} (h : a ∈ rs.actions) :
    rs.action? a.id = some a := by
  have hn := hrs.2.2.1
  unfold RuleSet.action?
  generalize rs.actions = l at *
  induction l with
  | nil => cases h
  | cons b l ih =>
    simp only [List.map_cons, List.nodup_cons, List.mem_map] at hn
    rcases List.mem_cons.mp h with rfl | h
    · simp
    · rw [List.find?_cons_of_neg (by simpa using fun he => hn.1 ⟨a, h, he.symm⟩)]
      exact ih h hn.2

private theorem eq_of_id {α β : Type} {f : α → β} {l : List α} (h : (l.map f).Nodup) {a b : α}
    (ha : a ∈ l) (hb : b ∈ l) (hid : f a = f b) : a = b := by
  induction l with
  | nil => cases ha
  | cons c l ih =>
    simp only [List.map_cons, List.nodup_cons, List.mem_map, not_exists, not_and] at h
    grind

theorem reaction_unique (hrs : rs.WF) {r r' : ReactionSpec} (h : r ∈ rs.reactions)
    (h' : r' ∈ rs.reactions) (hid : r.id = r'.id) : r = r' := eq_of_id hrs.2.2.2.1 h h' hid

theorem effect_unique (hrs : rs.WF) {k k' : EffectKind} (h : k ∈ rs.known) (h' : k' ∈ rs.known)
    (hid : k.id = k'.id) : k = k' := eq_of_id hrs.2.2.2.2.1 h h' hid

theorem State.updateCreature_twice (s : State) (t : CreatureId) (f g : Creature → Creature) :
    (s.updateCreature t f).updateCreature t g = s.updateCreature t (g ∘ f) := by
  simp [State.updateCreature, List.modify_modify_eq]

theorem State.updateCreature_congr {t : CreatureId} {f g : Creature → Creature}
    (hc : s.creature? t = some c) (h : f c = g c) : s.updateCreature t f = s.updateCreature t g := by
  unfold State.updateCreature
  rw [show s.roster.modify t f = s.roster.modify t g from List.ext_getElem? fun i => by
    rw [List.getElem?_modify, List.getElem?_modify]
    by_cases hi : t = i
    · subst hi; rw [show s.roster[t]? = some c from hc]; simp [h]
    · simp [hi]]

theorem State.updateCreature_fixed {t : CreatureId} {f : Creature → Creature}
    (hc : s.creature? t = some c) (hf : f c = c) : s.updateCreature t f = s := by
  unfold State.updateCreature
  rw [show s.roster.modify t f = s.roster from List.ext_getElem? fun i => by
    rw [List.getElem?_modify]
    by_cases h : t = i
    · subst h; rw [show s.roster[t]? = some c from hc]; simp [hf]
    · simp [h]]

/-- `a`, with sheet `c`, is to give a command. -/
structure Commands (rs : RuleSet) (s : State) (a : CreatureId) (c : Creature) : Prop where
  ready : s.Ready rs
  open_ : s.winner = none
  idle : s.stack = []
  actor : s.actorId? = some a
  sheet : s.creature? a = some c

theorem Ready.undecided (hr : s.Ready rs) (hw : s.winner = none) : s.outcome? = none := by
  cases hr with
  | finished over => simp [hw] at over
  | pending live => exact live.undecided

namespace Commands
variable {a : CreatureId}

theorem hole (h : Commands rs s a c) : s.ending = false ∧ s.aliveAt s.turn = true := by
  cases h.ready with
  | finished over => simp [h.open_] at over
  | pending _ _ hole => simpa [State.AtHole, h.idle] using hole

theorem alive (h : Commands rs s a c) : c.life = .alive := by
  obtain ⟨_, _, ho, hd, hl⟩ := State.aliveAt_iff.mp h.hole.2
  cases h.actor.symm.trans ho; cases h.sheet.symm.trans hd; exact hl

theorem undecided (h : Commands rs s a c) : s.outcome? = none := Ready.undecided h.ready h.open_

end Commands

/-- Where `unwind` stops, `settle` stops, unless the turn is over or a downed creature's
turn is due. -/
theorem settle_to {u : State} (ho : s.outcome? = none) (hu : unwind rs s.stack s = u)
    (h : u.stack ≠ [] ∨ (u.ending = false ∧ u.aliveAt u.turn = true)) : settle rs s = u := by
  have haut : ¬(u.stack = [] ∧ u.ending = false ∧ u.aliveAt u.turn = false) := by
    rintro ⟨hs, _, hd⟩
    rcases h with hn | hh
    · exact hn hs
    · simp [hh.2] at hd
  have hturn : unwindTurn rs s = u := by
    unfold unwindTurn; rw [hu]; exact ite_eq_right haut
  unfold settle; rw [ho]; dsimp only; rw [hturn]
  exact ite_eq_right fun k => h.elim (· k.1) fun h => by simp [h.1, h.2] at k

/-- A frame that needs an answer stops `settle`. -/
theorem settle_hole {f : Frame} {rest : List Frame} (ho : s.outcome? = none)
    (hstack : s.stack = f :: rest) (hf : (f.need rs s).isSome = true) : settle rs s = s := by
  refine settle_to ho ?_ (.inl (by simp [hstack]))
  rw [hstack, unwind_hole hf]; cases s; cases hstack; rfl

/-- When the last procedure is done, its owner's turn goes on. -/
theorem settle_done {ctx : Ctx} (ho : s.outcome? = none) (he : s.ending = false)
    (hl : s.aliveAt s.turn = true) (hstack : s.stack = [.proc ctx []]) :
    settle rs s = { s with stack := [] } :=
  settle_to ho (by rw [hstack]; rfl) (.inr ⟨he, hl⟩)

/-- `unwind` gets its frames as an argument and does not look at `stack`. -/
theorem unwind_stack (fs gs : List Frame) (s : State) :
    unwind rs fs { s with stack := gs } = unwind rs fs s := by
  have lapse : ∀ (s : State) x, ({ s with stack := gs } : State).lapse x =
      { s.lapse x with stack := gs } := by
    intro s x; unfold State.lapse
    rw [show ({ s with stack := gs } : State).lifeOf x = s.lifeOf x from rfl]; split <;> rfl
  have give : ∀ (s : State) t k x l, ({ s with stack := gs } : State).giveEffect t k x l =
      { s.giveEffect t k x l with stack := gs } := by
    intro s t k x l
    have h : ({ s with stack := gs } : State).updateCreature t (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l) =
        { s.updateCreature t (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l) with stack := gs } := rfl
    unfold State.giveEffect
    rw [show ({ s with stack := gs } : State).warded t k x = s.warded t k x from rfl]; split
    · rfl
    dsimp only
    change (if ((s.updateCreature t (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l)).creature? t).any k.incapacitates = true
      then _ else _) = _
    cases ((s.updateCreature t (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l)).creature? t).any k.incapacitates
    · rfl
    · exact congrArg (State.untether · t) (lapse ((s.updateCreature _ _).updateCreature _ _) _)
  have hexec : ∀ (s : State) ctx i, exec rs { s with stack := gs } ctx i =
      { exec rs s ctx i with stack := gs } := by
    intro s ctx i
    have hh : rs.holds { s with stack := gs } ctx i.guard = rs.holds s ctx i.guard := rfl
    unfold exec; rw [hh]
    split
    · rfl
    · dsimp only; split <;> first
        | rfl
        | exact lapse _ _
        | exact give ..
        | (have hp : ({ s with stack := gs } : State).pinned ctx.source = s.pinned ctx.source := rfl
           unfold State.reshape; rw [hp]; split <;> rfl)
        | (unfold State.summon; rw [show ({ s with stack := gs } : State).creature? ctx.source =
            s.creature? ctx.source from rfl]; repeat' split
           all_goals rfl)
        | (unfold State.dismiss; rw [show ({ s with stack := gs } : State).creature? ctx.source =
            s.creature? ctx.source from rfl, show ({ s with stack := gs } : State).creature?
            ctx.target = s.creature? ctx.target from rfl]; repeat' split
           all_goals rfl)
  have auto : ∀ (ctx : Ctx) (todo : List Instr) (s : State),
      runAuto rs ctx todo { s with stack := gs } =
        ({ (runAuto rs ctx todo s).1 with stack := gs }, (runAuto rs ctx todo s).2) := by
    intro ctx todo
    induction todo generalizing ctx with
    | nil => intro s; rfl
    | cons i is ih =>
      intro s
      have hn : need rs { s with stack := gs } ctx i = need rs s ctx i := rfl
      have hh : rs.holds { s with stack := gs } ctx i.guard = rs.holds s ctx i.guard := rfl
      unfold runAuto; rw [hn, hexec, hh]
      split
      · rfl
      · exact ih _ _
  have install : ∀ (s : State) a spec facts,
      ({ s with stack := gs } : State).installSourceEffect a spec facts =
        { s.installSourceEffect a spec facts with stack := gs } := by
    intro s a spec facts
    have hc : ({ s with stack := gs } : State).creature? a = s.creature? a := rfl
    unfold State.installSourceEffect
    rw [hc]
    split
    · rfl
    · split <;> rfl
  have cast : ∀ (s : State) a spec ts facts, perform rs { s with stack := gs } a spec ts facts =
      perform rs s a spec ts facts := by
    intro s a spec ts facts
    have hc : ({ s with stack := gs } : State).creature? a = s.creature? a := rfl
    unfold perform; rw [hc]; split
    · dsimp only
      rw [show ({ s with stack := gs } : State).updateCreature a (Creature.pay spec.later) =
        { s.updateCreature a (Creature.pay spec.later) with stack := gs } from rfl, install]
      rfl
    · rfl
  unfold unwind
  induction fs generalizing s with
  | nil => rfl
  | cons f fs ih =>
    cases f with
    | offer r spec ctx =>
      have he : eligible rs { s with stack := gs } ctx r spec = eligible rs s ctx r spec := rfl
      unfold unwindWith; rw [he, ih]
    | proc ctx todo =>
      unfold unwindWith; rw [auto]
      rcases h : runAuto rs ctx todo s with ⟨m, ctx', _ | ⟨i, is⟩⟩
      · exact ih m
      · rfl
    | volley a ps ts fs body =>
      have hc : ({ s with stack := gs } : State).creature? a = s.creature? a := rfl
      unfold unwindWith; rw [hc, ih]
    | cast a spec ts facts => unfold unwindWith; rw [cast]
    | window r =>
      have hm : ({ s with stack := gs } : State).mayLegend rs r = s.mayLegend rs r := rfl
      unfold unwindWith; rw [hm, ih]

/-- Automatic operations are carried out on the way to the next Hole. -/
theorem unwind_automatic {ctx : Ctx} {auto todo : List Instr} {rest : List Frame}
    (h : ∀ i ∈ auto, i.op.automatic = true) (s : State) :
    unwind rs (.proc ctx (auto ++ todo) :: rest) s =
      unwind rs (.proc ctx todo :: rest) (carryOut rs ctx auto s) := by
  induction auto generalizing s with
  | nil => rfl
  | cons i is ih =>
    have hi := h i (by simp)
    have hn : need rs s ctx i = none := by
      unfold need; split
      · split
        · rfl
        · revert hi; cases i.op <;> simp [Op.automatic]
      · rfl
    have hc : i.op ≠ .cancel := by intro h; rw [h] at hi; cases hi
    have hs : ctx.skip i = ctx := by unfold Ctx.skip; split <;> simp_all [Op.automatic]
    rw [carryOut_cons, ← ih fun j hj => h j (by simp [hj])]
    rw [List.cons_append]; unfold unwind; rw [unwindWith, runAuto, ite_eq_right (by simp [hn, hc]), hs]; rfl

/-- Everybody but the dead can be a target. -/
theorem admits_living (h : c.life ≠ .dead) (n : Nat) (o : Bool) :
    (Targeting.creatures n true o).admits c.life = true := by
  cases hl : c.life <;> simp_all [Targeting.admits]

/-- An action that fires nothing before its body and rolls nothing for all targets. -/
def ActionSpec.plain (a : ActionSpec) : Prop :=
  a.announces = none ∧ a.magic.casts = false ∧ a.shared = []

/-- The state in which `a` has paid, and lost its Concentration if `spec` needs it. -/
def State.charge (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) : State :=
  let s := s.updateCreature a (Creature.pay (spec.upfront fs))
  if spec.concentration then s.dropConcentration a else s

theorem State.charge_drops (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) :
    s.Drops a (s.charge a spec fs) := by
  have h := s.updateCreature_same a (f := Creature.pay (spec.upfront fs)) fun _ => rfl
  unfold charge; dsimp only; split
  · exact (h.drops a).trans (dropConcentration_drops _ _)
  · exact h.drops a

theorem State.charge_shifts {s : State} {a : CreatureId} (hc : s.creature? a = some c)
    (hl : c.life = .alive) (spec : ActionSpec) (fs : Facts) : s.Shifts (s.charge a spec fs) :=
  (s.charge_drops a spec fs).shifts (by simp [lifeOf, hc, hl])

@[simp] theorem State.charge_ending (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) :
    (s.charge a spec fs).ending = s.ending := by unfold charge; dsimp only; split <;> rfl

theorem State.charge_plain (s : State) (a : CreatureId) {spec : ActionSpec}
    (h : spec.concentration = false) (fs : Facts) : s.charge a spec fs =
      s.updateCreature a (Creature.pay (spec.upfront fs)) := by simp [charge, h]

theorem launch_plain {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts}
    (h : spec.plain) : launch rs s a spec ts fs = { s.charge a spec fs with
      stack := ts.map fun t => .proc { source := a, target := t, facts := spec.told fs } spec.body } := by
  simp [launch, State.charge, actionFrames, h.1, h.2.1, h.2.2, spawn?]

section Step
variable {a : CreatureId} {spec : ActionSpec} {targets ts : List CreatureId} {fs : Facts}

/-- An action whose body is all automatic is one step: the price is paid, the body is
carried out for each target, and the actor has the next command. `steady`: nobody joins or
leaves by the body. -/
theorem act_automatic (h : Commands rs s a c) (hspec : rs.action? spec.id = some spec)
    (meets : spec.requires.all (s.meets a c) = true) (pays : c.lacks (spec.price fs) = none)
    (aim : spec.targeting.resolve a targets = .ok ts) (ok : s.badTarget spec.targeting fs ts = none)
    (suits : ts.all (s.suits a spec fs) = true) (plain : spec.plain) (auto : ∀ i ∈ spec.body, i.op.automatic = true)
    (steady : ∀ i ∈ spec.body, i.op.steady = true := by decide)
    (few : spec.allows c fs ts = true := by first | rfl | assumption) :
    step rs s (.command (.use spec.id targets fs)) = .ok { ts.foldl
      (fun s t => carryOut rs { source := a, target := t, facts := spec.told fs } spec.body s) (s.charge a spec fs) with
        stack := [] } := by
  rw [(step_ok_iff h.open_).mpr (.use h.idle h.actor h.sheet hspec meets pays aim ok suits (s.aimed_mundane plain.2.1).symm few),
    launch_plain plain]
  have hun : ∀ (ts : List CreatureId) (m : State),
      unwind rs (ts.map fun t => .proc { source := a, target := t, facts := spec.told fs } spec.body) m =
        { ts.foldl (fun s t => carryOut rs { source := a, target := t, facts := spec.told fs } spec.body s) m with
          stack := [] } := by
    intro ts
    induction ts with
    | nil => intro m; rfl
    | cons t ts ih =>
      intro m
      have := unwind_automatic (rs := rs) (ctx := { source := a, target := t, facts := spec.told fs }) (todo := [])
        (rest := ts.map fun t => .proc { source := a, target := t, facts := spec.told fs } spec.body) auto m
      rw [List.append_nil] at this
      rw [List.map_cons, this]; exact ih _
  have hsame : ∀ (ts : List CreatureId) (m : State), m.SameBody
      (ts.foldl (fun s t => carryOut rs { source := a, target := t, facts := spec.told fs } spec.body s) m) ∧
      (ts.foldl (fun s t => carryOut rs { source := a, target := t, facts := spec.told fs } spec.body s) m).ending =
        m.ending := by
    intro ts
    induction ts with
    | nil => exact fun m => ⟨.refl m, rfl⟩
    | cons t ts ih =>
      exact fun m => ⟨(carryOut_same _ _ steady _).trans (ih _).1, (ih _).2.trans (carryOut_ending ..)⟩
  have hs := (s.charge_drops a spec fs)
  congr 1
  refine settle_to ((State.charge_shifts h.sheet h.alive spec fs).undecided h.undecided)
    ((unwind_stack ..).trans (hun ..)) (.inr ⟨(hsame ts _).2.trans ((s.charge_ending ..).trans h.hole.1), ?_⟩)
  obtain ⟨d, hd, hb⟩ := hs.self h.sheet
  refine ((hsame ts _).1.aliveAt _).trans (State.aliveAt_iff.mpr ⟨a, d, ?_, hd, hb.life.trans h.alive⟩)
  rw [(hsame ts _).1.turn, hs.order, hs.turn]; exact h.actor

/-- An action against one target stops at the first operation of its body that asks for
something, after the automatic ones before it. -/
theorem act_asks (h : Commands rs s a c) (hspec : rs.action? spec.id = some spec)
    (meets : spec.requires.all (s.meets a c) = true) (pays : c.lacks (spec.price fs) = none) {t : CreatureId}
    (aim : spec.targeting.resolve a targets = .ok [t]) (ok : s.badTarget spec.targeting fs [t] = none)
    (suits : [t].all (s.suits a spec fs) = true) (plain : spec.plain) {auto todo : List Instr} {i : Instr} (hbody : spec.body = auto ++ i :: todo)
    (hauto : ∀ i ∈ auto, i.op.automatic = true)
    (hn : (need rs (carryOut rs { source := a, target := t, facts := spec.told fs } auto (s.charge a spec fs))
      { source := a, target := t, facts := spec.told fs } i).isSome = true)
    (few : spec.allows c fs [t] = true := by first | rfl | assumption) :
    step rs s (.command (.use spec.id targets fs)) =
      .ok { carryOut rs { source := a, target := t, facts := spec.told fs } auto (s.charge a spec fs) with
        stack := [.proc { source := a, target := t, facts := spec.told fs } (i :: todo)] } := by
  rw [(step_ok_iff h.open_).mpr (.use h.idle h.actor h.sheet hspec meets pays aim ok suits (s.aimed_mundane plain.2.1).symm few),
    launch_plain plain]
  congr 1
  refine settle_to ((State.charge_shifts h.sheet h.alive spec fs).undecided h.undecided)
    ((unwind_stack ..).trans ?_) (.inl (by simp))
  rw [hbody, List.map_cons, List.map_nil, unwind_automatic hauto]
  exact unwind_hole (f := .proc { source := a, target := t, facts := spec.told fs } (i :: todo)) hn

end Step

/-- What is known when a reaction is offered. -/
theorem offered (hr : s.Ready rs) {r : CreatureId} {spec : ReactionSpec} {ctx : Ctx}
    {rest : List Frame} (hs : s.stack = .offer r spec ctx :: rest) :
    s.winner = none ∧ s.outcome? = none ∧ spec ∈ rs.reactions ∧ spec.forced = false ∧
      eligible rs s ctx r spec = true ∧
      ∃ c d, s.creature? r = some c ∧ s.creature? ctx.source = some d := by
  cases hr with
  | finished _ empty => rw [hs] at empty; cases empty
  | pending live open_ hole =>
    obtain ⟨_, _, _, hmem, hf⟩ := live.frames (.offer r spec ctx) (by simp [hs])
    simp only [State.AtHole, hs, Frame.need] at hole
    split at hole
    · rename_i he
      refine ⟨open_, live.undecided, hmem, hf, he, ?_⟩
      unfold eligible at he; split at he
      · exact ⟨_, _, ‹_›, ‹_›⟩
      · cases he
    · cases hole

/-- Taking an offered reaction whose body starts by asking for something: the price is
paid, and the body waits on top of what it interrupts. -/
theorem react_asks (hr : s.Ready rs) {r : CreatureId} {spec : ReactionSpec} {ctx : Ctx}
    {rest : List Frame} (hs : s.stack = .offer r spec ctx :: rest)
    {fs : Facts} (hn : ((response s ctx r spec fs).need rs (s.updateCreature r (Creature.pay spec.price))).isSome =
      true) (fits : s.wields ctx r spec fs = true) :
    step rs s (.react spec.id fs) = .ok { s.updateCreature r (Creature.pay spec.price) with
      stack := response s ctx r spec fs :: alterRoll ctx spec.alters rest } := by
  obtain ⟨hw, ho, _, _, he, _⟩ := offered hr hs
  have selected : (s.responseSelection ctx r spec).all (·.accepts fs) = true := by
    cases hsel : s.responseSelection ctx r spec with
    | none => rfl
    | some selection =>
      cases htargets : selection.checked fs with
      | none => simp [response, hsel, htargets, Frame.need] at hn
      | some targets => simp [ResponseSelection.accepts, htargets]
  rw [(step_ok_iff hw).mpr (.react hs he fits selected)]
  congr 1
  refine settle_hole ((s.updateCreature_same r (f := Creature.pay spec.price) fun _ => rfl).outcome?.trans ho) rfl ?_
  revert hn; unfold response
  split
  · split <;> exact id
  · cases spec.aim <;> cases spec.body <;> exact id

/-! ## 5. What a trigger offers -/

theorem mem_spawn {t : Trigger} {r : CreatureId} {spec : ReactionSpec} {ctx x : Ctx} :
    Frame.offer r spec x ∈ spawn rs s ctx t ↔ x = ctx ∧ r < s.roster.length ∧
      spec ∈ rs.reactions ∧ spec.trigger = t ∧ spec.forced = false ∧
      eligible rs s ctx r spec = true := by
  rw [mem_spawn_iff]
  constructor
  · rintro ⟨q, hq, y, hy, ht, he, ⟨_, h⟩ | ⟨hf, h⟩⟩
    · rcases mem_consequences h with h | ⟨_, _, _, _, _, _, _, _, _, _, h, _⟩
      · unfold consequence at h; split at h <;> simp [Dnd.reaction] at h
      · cases h
    · cases h; exact ⟨rfl, State.mem_responders.mp hq, hy, ht, hf, he⟩
  · rintro ⟨rfl, hr, hm, ht, hf, he⟩
    exact ⟨r, State.mem_responders.mpr hr, spec, hm, ht, he, .inr ⟨hf, rfl⟩⟩

/-- No other rule has the trigger of `spec`. `by decide` for a concrete rule set. -/
def Alone (rs : RuleSet) (spec : ReactionSpec) : Prop :=
  ∀ r ∈ rs.reactions, r.trigger = spec.trigger → r = spec

private theorem flatMap_responders_one {α : Type} {t x : Nat} {f : Nat → List α}
    (hn : t < s.roster.length) (hf : ∀ r, r ≠ t → f r = []) : (s.responders x).flatMap f = f t := by
  have key : ∀ l : List Nat, l.Nodup → t ∈ l → l.flatMap f = f t := by
    intro l hl ht
    induction l with
    | nil => cases ht
    | cons a l ih =>
      obtain ⟨ha, hl⟩ := List.nodup_cons.mp hl
      by_cases h : a = t
      · subst h
        rw [List.flatMap_cons, List.flatMap_eq_nil_iff.mpr fun r hr => hf r fun e => ha (e ▸ hr)]; simp
      · rw [List.flatMap_cons, hf a h, ih hl (by simpa [Ne.symm h] using ht)]; rfl
  refine key _ ?_ (State.mem_responders.mpr hn)
  refine List.nodup_append.mpr ⟨List.nodup_range.filter _, List.nodup_range.filter _, ?_⟩
  intro a ha b hb
  simp only [List.mem_filter, bne_iff_ne, beq_iff_eq] at ha hb
  exact fun e => ha.2 (e.trans hb.2)

/-- A trigger with one possible reaction, for the target, gives at most one offer. -/
theorem spawn_alone (hrs : rs.WF) {spec : ReactionSpec} (hmem : spec ∈ rs.reactions)
    (ha : Alone rs spec) (hrole : spec.role = .target) (hf : spec.forced = false) {ctx : Ctx}
    (ht : ctx.target < s.roster.length) :
    spawn rs s ctx spec.trigger =
      if eligible rs s ctx ctx.target spec then [.offer ctx.target spec ctx] else [] := by
  have hone : ∀ r, rs.reactions.filter (fun x => decide (x.trigger = spec.trigger ∧
      eligible rs s ctx r x = true)) = if eligible rs s ctx r spec then [spec] else [] := by
    intro r
    have hn := hrs.2.2.2.1
    unfold Alone at ha
    generalize rs.reactions = l at hmem ha hn
    induction l with
    | nil => cases hmem
    | cons b l ih =>
      simp only [List.map_cons, List.nodup_cons, List.mem_map] at hn
      by_cases hb : b = spec
      · subst hb
        have hnil : l.filter (fun x => decide (x.trigger = b.trigger ∧
            eligible rs s ctx r x = true)) = [] := by
          refine List.filter_eq_nil_iff.mpr fun x hx h => hn.1 ⟨x, hx, ?_⟩
          rw [ha x (by simp [hx]) (by simp at h; exact h.1)]
        rw [List.filter_cons, hnil]
        by_cases he : eligible rs s ctx r b = true <;> simp [he]
      · rw [List.filter_cons_of_neg (by simpa using fun h => absurd (ha b (by simp) h) hb)]
        exact ih (by simpa [Ne.symm hb] using hmem) (fun x hx => ha x (by simp [hx])) hn.2
  have hother : ∀ r, r ≠ ctx.target → eligible rs s ctx r spec = false := by
    intro r hr
    unfold eligible; split
    · simp [hrole, State.inRole, hr]
    · rfl
  unfold spawn
  rw [flatMap_responders_one ht fun r hr => by rw [hone, hother r hr]; rfl, hone]
  split <;> simp [hf]

/-! ## 6. A property of one creature across any inputs -/

/-- Creature `j`, if it exists, satisfies `I`. -/
def At (j : CreatureId) (I : Creature → Prop) (s : State) : Prop :=
  ∀ c, s.creature? j = some c → I c

/-- `I` survives payments, damage, healing, lost and renewed effects, and the operations `A`
of a procedure with the given source. This is the whole obligation of a feature file: one
line for each way in which a creature can change. -/
structure Keeps (A : CreatureId → Op → Prop) (I : Creature → Prop) : Prop where
  pay : ∀ p c, I c → I (c.pay p)
  hp : ∀ x c, I c → I (HpChange.apply c x)
  endOn : ∀ m c, I c → I (c.endOn m)
  drop : ∀ (p : EffectInstance → Bool) c, (∀ e, e.kind.concentration = false → e.kind.tethered = false → e.kind.clinging = false → p e = true) →
    I c → I { c with effects := c.effects.filter p }
  vanish : ∀ c, I c → I c.vanish
  transform : ∀ x y c, A x (.transform y) → I c → I (c.transform y)
  revert : ∀ c, I c → I c.revert
  engage : ∀ a d c, I c → I (c.engage a d)
  lose : ∀ x k on about c, A x (.endEffect k on) → I c → I (c.loseEffect k about)
  shed : ∀ x d ctx b c, A x (.deed d) → I c → I (c.shed (d.sheds ctx b))
  gain : ∀ x k a n names plain c, A x (.gain k a) → I c → I ((c.gain k n).owe names plain)
  effect : ∀ x k on t own l c, A x (.applyEffect k on) → I c → I (c.gainEffect k x t own l)
  /-- Falling Unconscious. -/
  prone : ∀ t c, I c → I (c.gainEffect Dnd.prone t t)
  /-- What the interpreter asks for by itself. -/
  exchange : ∀ x r n r' m most c, A x (.exchange r n r' m most) → I c → I (c.exchange r n r' m most) := by
    intro _ r n r' m most c _ h
    obtain ⟨l, e⟩ := c.exchange_uses r n r' m most
    rw [e]; exact h
  due : ∀ x op, op.due = true → A x op := by
    intro _ op h; cases op <;> first | trivial | rfl | cases h

theorem Keeps.and {A : CreatureId → Op → Prop} {I J : Creature → Prop} (h : Keeps A I)
    (k : Keeps A J) : Keeps A fun c => I c ∧ J c where
  due := h.due
  prone t c := .imp (h.prone t c) (k.prone t c)
  pay p c := .imp (h.pay p c) (k.pay p c)
  hp x c := .imp (h.hp x c) (k.hp x c)
  endOn m c := .imp (h.endOn m c) (k.endOn m c)
  drop p c hp := .imp (h.drop p c hp) (k.drop p c hp)
  vanish c := .imp (h.vanish c) (k.vanish c)
  transform x y c ha := .imp (h.transform x y c ha) (k.transform x y c ha)
  revert c := .imp (h.revert c) (k.revert c)
  engage a d c := .imp (h.engage a d c) (k.engage a d c)
  lose x e on b c ha := .imp (h.lose x e on b c ha) (k.lose x e on b c ha)
  shed x d m b c ha := .imp (h.shed x d m b c ha) (k.shed x d m b c ha)
  gain x e a n names p c ha := .imp (h.gain x e a n names p c ha) (k.gain x e a n names p c ha)
  effect x e on t own l c ha := .imp (h.effect x e on t own l c ha) (k.effect x e on t own l c ha)
  exchange x r n r' m o c ha := .imp (h.exchange x r n r' m o c ha) (k.exchange x r n r' m o c ha)

theorem Keeps.mono {A B : CreatureId → Op → Prop} {I : Creature → Prop} (h : Keeps A I)
    (hA : ∀ x op, B x op → A x op) (hs : ∀ x op, op.due = true → B x op) : Keeps B I where
  due := hs
  prone := h.prone
  pay := h.pay
  hp := h.hp
  endOn := h.endOn
  drop := h.drop
  vanish := h.vanish
  transform x y c hb := h.transform x y c (hA _ _ hb)
  revert := h.revert
  engage := h.engage
  lose x e on b c hb := h.lose x e on b c (hA _ _ hb)
  shed x d m b c hb := h.shed x d m b c (hA _ _ hb)
  gain x e a n names p c hb := h.gain x e a n names p c (hA _ _ hb)
  effect x e on t own l c hb := h.effect x e on t own l c (hA _ _ hb)
  exchange x r n r' m o c hb := h.exchange x r n r' m o c (hA _ _ hb)

/-- `I` holds for whoever joins by an operation in `A`. -/
def Arrives (A : CreatureId → Op → Prop) (I : Creature → Prop) : Prop :=
  ∀ x sheet bond team, A x (.summon sheet bond) → I (sheet.arrive team x bond)

/-- The reactions use operations in `A` only. -/
def Reacts (rs : RuleSet) (A : CreatureId → Op → Prop) : Prop :=
  ∀ r ∈ rs.reactions, ∀ i ∈ r.body, ∀ x, A x i.op

/-- The action that an input asks for, by command or as a legendary action. -/
def Input.action? : Input → Option (ActionId × List CreatureId × Facts)
  | .command (.use id ts fs) | .legend id ts fs => some (id, ts, fs)
  | _ => none

/-- Who takes the action of such an input: whoever's turn it is, or whoever is asked at its end. -/
def State.taker? (s : State) : Input → Option CreatureId
  | .legend .. => match s.stack with | .window r :: _ => some r | _ => none
  | _ => s.actorId?

/-- An input starts operations in `A` only. All inputs that ask for no action do. -/
def Starts (rs : RuleSet) (s : State) (A : CreatureId → Op → Prop) (i : Input) : Prop :=
  ∀ id ts fs spec a, i.action? = some (id, ts, fs) → rs.action? id = some spec → s.taker? i = some a →
    ∀ i ∈ spec.instructions, A a i.op

/-- The operations that still have to run are in `A`. -/
def Pending (rs : RuleSet) (A : CreatureId → Op → Prop) (s : State) : Prop :=
  ∀ f ∈ s.stack, match f with
    | .proc ctx todo => ∀ i ∈ todo, A ctx.source i.op
    | .offer _ spec _ => spec ∈ rs.reactions
    | .volley a _ _ _ body => ∀ i ∈ body, A a i.op
    | .cast a spec _ _ => ∀ i ∈ spec.instructions, A a i.op
    | .window _ => True

theorem Pending.of_idle {A : CreatureId → Op → Prop} (h : s.stack = []) : Pending rs A s := by
  simp [Pending, h]

/-- The state in which the price of an input is paid and nothing else has happened. -/
def State.paid (rs : RuleSet) (s : State) : Input → State
  | .command (.use id _ fs) =>
    match rs.action? id, s.actorId? with
    | some spec, some a => s.updateCreature a (Creature.pay (spec.upfront fs))
    | _, _ => s
  | .react _ _ =>
    match s.stack with
    | .offer r spec _ :: _ => s.updateCreature r (Creature.pay spec.price)
    | _ => s
  | .legend id _ fs =>
    match rs.action? id, s.stack with
    | some spec, .window r :: _ => s.updateCreature r (Creature.pay (spec.upfront fs))
    | _, _ => s
  | _ => s

section
variable {A : CreatureId → Op → Prop} {I : Creature → Prop} {j : CreatureId}

theorem At.update {f : Creature → Creature} (h : At j I s) (id : CreatureId)
    (hf : ∀ c, I c → I (f c)) : At j I (s.updateCreature id f) := by
  intro d hd
  obtain ⟨c, hc, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := State.updateCreature_back hd
  · exact hf _ (h c hc)
  · exact h _ hc

theorem At.drop (hk : Keeps A I) (h : At j I s) (x : CreatureId) :
    At j I (s.dropConcentration x) := by
  intro d hd
  rw [State.dropConcentration_creature?, Option.map_eq_some_iff] at hd
  obtain ⟨c, hc, rfl⟩ := hd
  have hr : I { c with effects := s.release x c.effects } := by
    unfold State.release
    have : ∀ (ids : List CreatureId) (es : List EffectInstance), I { c with effects := es } →
        I { c with effects := ids.foldl (fun es x => unfocus x es) es } := by
      intro ids
      induction ids with
      | nil => exact fun _ h => h
      | cons i ids ih => exact fun es h => ih _ (hk.drop _ _ (fun e hc _ => by simp [hc]) h)
    exact this _ _ (h c hc)
  split
  · exact hk.vanish _ hr
  · exact hr

theorem At.lapse (hk : Keeps A I) (h : At j I s) (x : CreatureId) : At j I (s.lapse x) := by
  unfold State.lapse; split
  · exact h.drop hk x
  · intro d hd
    rw [State.mapEffects_creature?, Option.map_eq_some_iff] at hd
    obtain ⟨c, hc, rfl⟩ := hd
    exact hk.drop _ c (fun e hc _ => by simp [hc]) (h c hc)

/-- `j` is here, or `I` also holds for newcomers. -/
def Settled (A : CreatureId → Op → Prop) (I : Creature → Prop) (j : CreatureId) (s : State) : Prop :=
  j < s.roster.length ∨ Arrives A I

theorem Settled.grows {t : State} (h : Settled A I j s) (hg : s.roster.length ≤ t.roster.length) :
    Settled A I j t := h.imp (Nat.lt_of_lt_of_le · hg) id

private theorem join_keeps {c : Creature} (h : At j I s) (hj : j < s.roster.length ∨ I c) :
    At j I (s.join c) := by
  intro d hd
  by_cases hlt : j < s.roster.length
  · exact h d (by rwa [State.join_creature? _ _ hlt] at hd)
  · have : j < s.roster.length + 1 := by simpa [State.join] using State.lt_of_creature hd
    have : j = s.roster.length := Nat.le_antisymm (Nat.le_of_lt_succ this) (Nat.not_lt.mp hlt)
    subst this; rw [State.join_new] at hd; cases hd; exact hj.resolve_left hlt

private theorem untether_keeps (hk : Keeps A I) (t : CreatureId) (h : At j I s) (down : Bool := false) : At j I (s.untether t down) := by
  intro d hd
  rw [State.untether, State.mapEffects_creature?, Option.map_eq_some_iff] at hd
  obtain ⟨c, hc, rfl⟩ := hd
  exact hk.drop _ c (fun e _ ht hd => by simp [ht, hd]) (h c hc)

private theorem giveEffect_keeps (hk : Keeps A I) {x : CreatureId} {k : EffectKind} {on : Subject} {l : Option Nat}
    (t : CreatureId) (ha : A x (.applyEffect k on)) (h : At j I s) : At j I (s.giveEffect t k x l) := by
  have h₁ := h.update t fun c => hk.effect x k on (k.expiry.clock x t) (s.owns k x t) l c ha
  unfold State.giveEffect; split
  · exact h
  dsimp only
  cases ((s.updateCreature t (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l)).creature? t).any k.incapacitates
  · exact h₁
  · exact untether_keeps hk t ((h₁.update _ (hk.endOn _)).lapse hk _)

private theorem exec_keeps (hk : Keeps A I) {ctx : Ctx} {i : Instr} (hi : A ctx.source i.op)
    (hj : Settled A I j s) (h : At j I s) : At j I (exec rs s ctx i) := by
  unfold exec
  split
  · exact h
  · dsimp only
    split <;> rename_i hop <;> try rw [hop] at hi
    · exact giveEffect_keeps hk _ hi h
    · exact h.lapse hk _
    · exact h.update _ fun c => hk.lose _ _ _ _ c hi
    · exact h.update _ (hk.pay _)
    · exact h.update _ (hk.pay _)
    · exact h.update _ fun c => hk.exchange _ _ _ _ _ _ c hi
    · exact h.update _ fun c => hk.gain _ _ _ _ _ _ c hi
    · unfold State.summon; repeat' split
      · exact join_keeps h (hj.imp id fun ha => ha _ _ _ _ hi)
      all_goals exact h
    · unfold State.dismiss; repeat' split
      · intro d hd
        rw [State.mapEffects_creature?, Option.map_eq_some_iff] at hd
        obtain ⟨c, hc, rfl⟩ := hd
        exact hk.drop _ c (fun e hc _ _ => by simp [hc]) ((h.update _ hk.vanish) c hc)
      all_goals exact h
    · rcases s.reshape_cases ctx.source ‹_› with he | he <;> rw [he]
      · exact h
      · exact h.update _ fun c => hk.transform _ _ c hi
    · exact h.update _ hk.revert
    all_goals exact h

private theorem dealDamage_keeps (hk : Keeps A I) (t : CreatureId) (n : Nat)
    (crit : Bool) (drain : Nat) (h : At j I s) : At j I (s.dealDamage t n crit drain) := by
  have h₁ := (h.update t (hk.hp (.damage n crit drain))).update t
    (f := Creature.jolt n) fun c hc => by
      unfold Creature.jolt; split
      · exact hc
      · exact hk.endOn _ c hc
  unfold State.dealDamage; dsimp only
  split
  · exact h₁
  · refine untether_keeps hk t (down := true) (((h₁.update _ (hk.endOn .downed)).update t fun c hc => ?_).drop hk _)
    unfold Creature.fall; split
    · exact hk.prone t c hc
    · exact hc

/-- `input` is no roll that gets `I` out of the way by taking a mark, see `Creature.recover`. Only
what is said about marks has to look at this. -/
def Untouched (s : State) (I : Creature → Prop) (j : CreatureId) (input : Input) : Prop :=
  ∀ ctx g m todo rest n, s.stack = .proc ctx ({ op := .recharge m, guard := g } :: todo) :: rest →
    input = .dice [n] → j = ctx.target → ∀ c, I c → I (c.recover m n)

private theorem resolve_keeps (hk : Keeps A I) (ctx : Ctx) (i : Instr) (input : Input) (hi : A ctx.source i.op)
    (hq : ∀ m n, i.op = .recharge m → input = .dice [n] → j = ctx.target → ∀ c, I c → I (c.recover m n))
    (h : At j I s) (held : Bool) : At j I (resolve rs s ctx i input held).1 := by
  unfold resolve
  split
  · exact (h.update _ fun c hc => hk.endOn _ _ (hk.engage _ _ c hc)).update _ fun c hc => hk.endOn _ _ (hk.endOn _ c hc)
  · exact h.update _ (hk.engage _ _)
  iterate 3
    · rcases (attempt_state rs s ctx _ _ _ _ _).1 with he | he <;> rw [he]
      · exact h
      · exact h.update _ (hk.engage _ _)
  · dsimp only; split
    · exact h.update _ (hk.engage _ _)
    · refine At.update ?_ _ (hk.engage _ _)
      generalize hr : rs.deal s _ _ = r
      rcases (deal_cases hr).1 with he | ⟨_, _, _, he⟩ <;> rw [he]
      · exact h
      · exact dealDamage_keeps hk _ _ _ _ h
  iterate 2
    · dsimp only
      generalize hr : rs.deal s _ _ = r
      rcases (deal_cases hr).1 with he | ⟨_, _, _, he⟩ <;> rw [he]
      · exact h
      · exact dealDamage_keeps hk _ _ _ _ h
  · exact h.update _ fun c => hk.hp (.heal _) c
  · rename_i first _ extra _ _ _
    exact h.update _ fun c => hk.hp (.deathSave _ _) c
  · intro d hd
    obtain ⟨c, hc, ⟨ht, rfl⟩ | ⟨_, rfl⟩⟩ := State.updateCreature_back hd
    · exact hq _ _ ‹_› rfl ht c (h c hc)
    · exact h _ hc
  · exact h
  · split
    · generalize hr : rs.deal s _ _ = r
      rcases (deal_cases hr).1 with he | ⟨_, _, _, he⟩ <;> rw [he]
      · exact h
      · exact dealDamage_keeps hk _ _ _ _ h
    · exact h
  · split
    · exact dealDamage_keeps hk _ _ _ _ h
    · exact h
  · exact h.update _ fun c => hk.hp (.tempHp _) c
  · exact h
  · exact h.update _ fun c => hk.hp (.heal _) c
  · rename Deed => x
    have hop : i.op = .deed x := by assumption
    rcases (does_cases rs s ctx _ x).1 with he | ⟨_, n, k, he⟩ | he | ⟨rfl, he⟩ | ⟨_, n, he⟩ <;> rw [he]
    · exact h
    · exact dealDamage_keeps hk _ _ _ _ h
    · exact h.update _ fun c => hk.shed _ _ _ _ c (hop ▸ hi)
    · exact h.update _ fun c => hk.hp .stabilize c
    · exact h.update _ fun c => hk.hp (.heal n) c
  · exact h
  · exact h

private theorem runAuto_keeps (hk : Keeps A I) {ctx : Ctx} {todo : List Instr}
    (ha : ∀ i ∈ todo, A ctx.source i.op) (hj : Settled A I j s) (h : At j I s) :
    At j I (runAuto rs ctx todo s).1 := by
  induction todo generalizing s ctx with
  | nil => exact h
  | cons i is ih =>
    unfold runAuto
    split
    · exact h
    · exact ih (fun k hk => by simpa using ha k (by simp [hk]))
        (hj.grows (exec_grows ..).length) (exec_keeps hk (ha i (by simp)) hj h)

/-- What `runAuto` leaves of the procedure. -/
private theorem runAuto_rest (ctx : Ctx) (todo : List Instr) (s : State) :
    let r := runAuto rs ctx todo s
    s.Grows r.1 ∧ (∀ i ∈ r.2.2, i ∈ todo) ∧ r.2.1.source = ctx.source := by
  induction todo generalizing s ctx with
  | nil => exact ⟨.refl s, by simp [runAuto], rfl⟩
  | cons i is ih =>
    unfold runAuto; split
    · exact ⟨.refl s, fun _ h => h, rfl⟩
    · obtain ⟨h₁, h₂, h₃⟩ := ih (ctx.skip i) (exec rs s ctx i)
      have hg := exec_grows rs s ctx i
      exact ⟨hg.trans h₁, fun j hj => List.mem_cons_of_mem _ (h₂ j hj), by simpa using h₃⟩

/-- Paying for a spell and starting its body. -/
private theorem perform_grows (s : State) (a : CreatureId) (spec : ActionSpec) (ts : List CreatureId)
    (fs : Facts) : s.SameBody (perform rs s a spec ts fs) := by
  unfold perform; split
  · exact ((s.updateCreature_same a (f := Creature.pay spec.later) fun _ => rfl).trans
      ((s.updateCreature a (Creature.pay spec.later)).installSourceEffect_same a spec fs)).control _ _
  · exact (State.SameBody.refl s).control _ _

private theorem unwindWith_grows {inner : State → State} (hin : ∀ s : State, s.Grows (inner s))
    (fs : List Frame) (s : State) : s.Grows (unwindWith rs inner fs s) := by
  have stack : ∀ {u v : State} {gs}, u.Grows v → u.Grows { v with stack := gs } := fun h =>
    ⟨h.order, h.turn, h.round, h.length, h.creature⟩
  induction fs generalizing s with
  | nil => exact stack (.refl s)
  | cons f fs ih =>
    cases f with
    | offer | volley | window =>
      unfold unwindWith; split
      · exact stack (.refl s)
      · exact ih s
    | proc ctx todo =>
      have hr := (runAuto_rest (rs := rs) ctx todo s).1
      unfold unwindWith; split <;> rename_i heq <;> rw [heq] at hr
      · exact hr.trans (ih _)
      · split <;> exact stack hr
    | cast a spec ts facts =>
      have h := (perform_grows (rs := rs) s a spec ts facts).shifts.grows.trans (hin _)
      unfold unwindWith; dsimp only; split
      · exact h.trans (ih _)
      · exact stack h

/-- Finding the next Hole, for any frames. -/
theorem unwind_grows (fs : List Frame) (s : State) : s.Grows (unwind rs fs s) := by
  have triv : ∀ s : State, s.Grows { s with stack := [] } := fun s =>
    let h := State.Grows.refl s; ⟨h.order, h.turn, h.round, h.length, h.creature⟩
  exact unwindWith_grows (fun s => unwindWith_grows triv _ s) fs s

private theorem spawn_pending (hu : Reacts rs A) {ctx : Ctx} {t : Trigger} {f : Frame}
    (hf : f ∈ spawn rs s ctx t) (u : State) : Pending rs A { u with stack := [f] } := by
  obtain ⟨r, _, spec, hs, _, _, ⟨_, h⟩ | ⟨_, rfl⟩⟩ := mem_spawn_iff.mp hf <;> intro g hg <;> cases List.mem_singleton.mp hg
  · rcases mem_consequences h with rfl | ⟨_, _, _, _, _, _, _, _, _, _, rfl, _, _, _, _, rfl | rfl⟩
    · unfold consequence; cases spec.aim <;> exact fun i hi => hu spec hs i hi _
    · exact fun i hi => hu spec hs i hi _
    · exact fun i hi => hu spec hs i (List.mem_filter.mp hi).1 _
  · exact hs

private theorem perform_keeps (hk : Keeps A I) (hu : Reacts rs A) {a : CreatureId}
    {spec : ActionSpec} {ts : List CreatureId} {facts : Facts} (hb : ∀ i ∈ spec.instructions, A a i.op)
    (h : At j I s) : At j I (perform rs s a spec ts facts) ∧ Pending rs A (perform rs s a spec ts facts) := by
  unfold perform; split
  · have hp := h.update a (hk.pay spec.later)
    have hs : At j I ((s.updateCreature a (Creature.pay spec.later)).installSourceEffect a spec facts) := by
      unfold State.installSourceEffect
      split
      · exact hp
      · rename_i k he
        split
        · exact hp
        · exact hp.update a (fun c hc => hk.effect a k .source _ _ _ c
            (hb { op := .applyEffect k .source } (by simp [ActionSpec.instructions, he])) hc)
    refine ⟨hs, fun f hf => ?_⟩
    rcases mem_actionFrames hf with ⟨_, _, _, hf⟩ | ⟨_, rfl⟩ | ⟨_, _, rfl⟩
    · exact spawn_pending hu hf s f (by simp)
    · exact fun i hi => hb i (List.mem_append_right _ hi)
    · exact fun i hi => hb i (List.mem_append_right _ hi)
  · exact ⟨h, .of_idle rfl⟩

private theorem unwindWith_keeps (hk : Keeps A I) (hu : Reacts rs A) {inner : State → State}
    (hg : ∀ s : State, s.Grows (inner s)) (hin : ∀ s : State, Pending rs A s → Settled A I j s → At j I s →
      At j I (inner s) ∧ Pending rs A (inner s)) {fs : List Frame}
    (hp : Pending rs A { s with stack := fs }) (hj : Settled A I j s) (h : At j I s) :
    At j I (unwindWith rs inner fs s) ∧ Pending rs A (unwindWith rs inner fs s) := by
  induction fs generalizing s with
  | nil => exact ⟨h, .of_idle rfl⟩
  | cons f fs ih =>
    have htail : ∀ u : State, Pending rs A { u with stack := fs } := fun u g hg => hp g (by
      simpa using Or.inr hg)
    cases f with
    | offer | volley | window =>
      unfold unwindWith; split
      · exact ⟨h, hp⟩
      · exact ih (htail s) hj h
    | proc ctx todo =>
      have htodo : ∀ i ∈ todo, A ctx.source i.op := hp (.proc ctx todo) (by simp)
      have h₁ := runAuto_keeps (rs := rs) (ctx := ctx) hk htodo hj h
      have hr := runAuto_rest (rs := rs) ctx todo s
      unfold unwindWith; split <;> rename_i heq <;> rw [heq] at h₁ hr
      · exact ih (htail _) (hj.grows hr.1.length) h₁
      · split
        · exact ⟨h₁, fun g hg => htail s g ((belowCast_sublist ..).subset hg)⟩
        refine ⟨h₁, fun g hg => ?_⟩
        rcases List.mem_cons.mp hg with rfl | hg
        · exact fun k hk => hr.2.2 ▸ htodo k (hr.2.1 k hk)
        · exact htail s g hg
    | cast a spec ts facts =>
      obtain ⟨h₁, h₂⟩ := perform_keeps (rs := rs) (ts := ts) (facts := facts) hk hu
        (hp (.cast a spec ts facts) (by simp)) h
      have hl := (perform_grows (rs := rs) s a spec ts facts).length
      have hj' := hj.grows (Nat.le_of_eq hl.symm)
      obtain ⟨h₃, h₄⟩ := hin _ h₂ hj' h₁
      unfold unwindWith; dsimp only; split
      · exact ih (htail _) (hj'.grows (hg _).length) h₃
      · refine ⟨h₃, fun g hg => ?_⟩
        rcases List.mem_append.mp hg with hg | hg
        · exact h₄ g hg
        · exact htail s g hg

private theorem unwind_keeps (hk : Keeps A I) (hu : Reacts rs A) {fs : List Frame}
    (hp : Pending rs A { s with stack := fs }) (hj : Settled A I j s) (h : At j I s) :
    At j I (unwind rs fs s) ∧ Pending rs A (unwind rs fs s) := by
  have triv : ∀ s : State, s.Grows { s with stack := [] } := fun s =>
    let h := State.Grows.refl s; ⟨h.order, h.turn, h.round, h.length, h.creature⟩
  exact unwindWith_keeps hk hu (fun s => unwindWith_grows triv _ s) (fun s hp hj h =>
    unwindWith_keeps hk hu triv (fun _ _ _ h => ⟨h, .of_idle rfl⟩) hp hj h) hp hj h

/-- Finishing a down actor's turn still changes nobody's living status to alive. -/
theorem unwindTurn_grows (s : State) : s.Grows (unwindTurn rs s) := by
  have h := unwind_grows (rs := rs) s.stack s
  unfold unwindTurn
  dsimp only
  split
  · let p := unwind rs s.stack s
    let e := endTurn rs p p.heard
    have hpe : p.Grows e :=
      let k := State.Grows.refl p; ⟨k.order, k.turn, k.round, k.length, k.creature⟩
    exact h.trans (hpe.trans (unwind_grows (rs := rs) e.stack e))
  · exact h

private theorem unwindTurn_keeps (hk : Keeps A I) (hu : Reacts rs A) (hp : Pending rs A s)
    (hj : Settled A I j s) (h : At j I s) :
    At j I (unwindTurn rs s) ∧ Pending rs A (unwindTurn rs s) := by
  obtain ⟨h₁, h₂⟩ := unwind_keeps hk hu hp hj h
  have hg := unwind_grows (rs := rs) s.stack s
  unfold unwindTurn
  dsimp only
  split
  · let p := unwind rs s.stack s
    have hp' : Pending rs A (endTurn rs p p.heard) := by
      intro f hf
      rcases List.mem_append.mp hf with hf | hf
      · obtain ⟨ctx, hf⟩ := mem_turnFrames hf
        exact spawn_pending hu hf p f (by simp)
      · obtain ⟨r, _, rfl, _⟩ := mem_windows.mp hf; trivial
    exact unwind_keeps hk hu hp' (hj.grows hg.length) h₁
  · exact ⟨h₁, h₂⟩

namespace LibraryStable

private def Teams (s t : State) : Prop := ∀ x, s.teamAlive x = true → t.teamAlive x = true

private theorem Teams.refl (s : State) : Teams s s := fun _ h => h

private theorem Teams.trans {s t u : State} (h : Teams s t) (k : Teams t u) : Teams s u :=
  fun x hx => k x (h x hx)

private theorem Teams.undecided {s t : State} (h : Teams s t) (ho : s.outcome? = none) :
    t.outcome? = none := by
  obtain ⟨hp,hf⟩ := State.outcome?_eq_none.mp ho
  exact State.outcome?_eq_none.mpr ⟨h _ hp,h _ hf⟩

private theorem update_teams (s : State) (id : CreatureId) (f : Creature → Creature)
    (ht : ∀ c, (f c).team = c.team) (hl : ∀ c, (f c).life = c.life) :
    Teams s (s.updateCreature id f) := by
  intro x hx
  rw [State.teamAlive_updateCreature (fun c _ => by rw [ht,hl])]
  exact hx

private theorem join_teams (s : State) (c : Creature) : Teams s (s.join c) := by
  intro x hx
  simp only [State.teamAlive,State.join,List.any_append,Bool.or_eq_true] at *
  exact .inl hx

private theorem exec_teams (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) : Teams s (exec rs s ctx i) := by
  unfold exec
  split
  · exact .refl s
  · dsimp only
    split <;> first
      | exact (s.giveEffect_shifts ..).teams
      | exact (s.updateCreature_same _ fun _ => by rfl).shifts.teams
      | exact (s.updateCreature_same _ (Creature.exchange_same _ _ _ _ _)).shifts.teams
      | exact (s.lapse_shifts _).teams
      | exact (s.dismiss_shifts ..).teams
      | exact .refl s
      | (rcases s.reshape_cases ctx.source ‹_› with h | h <;> rw [h]
         · exact .refl s
         · exact update_teams _ _ _ (fun c => by unfold Creature.transform; split <;> rfl)
             (fun c => (c.own_transform _).2))
      | exact update_teams _ _ _ (fun c => (Creature.Fades.revert c).team)
          (fun c => c.own_revert.2)
      | (unfold State.summon; repeat' split
         all_goals first | exact join_teams _ _ | exact .refl s)

private theorem runAuto_teams (rs : RuleSet) (ctx : Ctx) (todo : List Instr) (s : State) :
    Teams s (runAuto rs ctx todo s).1 := by
  induction todo generalizing ctx s with
  | nil => exact .refl s
  | cons i is ih =>
    unfold runAuto
    split
    · exact .refl s
    · exact (exec_teams rs s ctx i).trans (ih (ctx.skip i) (exec rs s ctx i))

private theorem unwindWith_teams {rs : RuleSet} {inner : State → State}
    (hin : ∀ s, Teams s (inner s)) (fs : List Frame) (s : State) :
    Teams s (unwindWith rs inner fs s) := by
  induction fs generalizing s with
  | nil => exact .refl s
  | cons f fs ih =>
    cases f with
    | offer | volley | window =>
      unfold unwindWith; split
      · exact .refl s
      · exact ih s
    | proc ctx todo =>
      have hr := runAuto_teams rs ctx todo s
      unfold unwindWith; split <;> rename_i heq <;> rw [heq] at hr
      · exact hr.trans (ih _)
      · split <;> exact hr
    | cast a spec ts facts =>
      have h := (perform_grows (rs := rs) s a spec ts facts).shifts.teams
      have hm := (show Teams s (perform rs s a spec ts facts) from h).trans (hin _)
      unfold unwindWith; dsimp only; split
      · exact hm.trans (ih _)
      · exact hm

private theorem unwind_teams (rs : RuleSet) (fs : List Frame) (s : State) :
    Teams s (unwind rs fs s) :=
  unwindWith_teams (rs := rs) (inner := unwindBody rs) (fun s =>
    unwindWith_teams (rs := rs) (inner := fun t => {t with stack := []})
      (fun _ _ h => h) s.stack s) fs s

private theorem unwindTurn_teams (rs : RuleSet) (s : State) : Teams s (unwindTurn rs s) := by
  have h := unwind_teams rs s.stack s
  unfold unwindTurn
  dsimp only
  split
  · let m := unwind rs s.stack s
    let e := endTurn rs m m.heard
    have he : Teams m e := fun _ hx => hx
    exact h.trans (he.trans (unwind_teams rs e.stack e))
  · exact h

private structure Walk (s t : State) : Prop where
  order : s.order.Sublist t.order
  length : s.roster.length ≤ t.roster.length
  teams : Teams s t
  creature : ∀ {j c}, s.creature? j = some c → ∃ d, t.creature? j = some d ∧
    (c.life ≠ .alive → d.life ≠ .alive)
  clock : s.round < t.round ∨ (s.round = t.round ∧ s.turn ≤ t.turn)

private theorem Walk.refl (s : State) : Walk s s :=
  ⟨.refl _,Nat.le_refl _,.refl _,(State.Grows.refl s).creature,.inr ⟨rfl,Nat.le_refl _⟩⟩

private theorem Walk.trans {s t u : State} (h : Walk s t) (k : Walk t u) : Walk s u where
  order := h.order.trans k.order
  length := Nat.le_trans h.length k.length
  teams := h.teams.trans k.teams
  creature hc := by
    obtain ⟨d,hd,hcd⟩ := h.creature hc
    obtain ⟨e,he,hde⟩ := k.creature hd
    exact ⟨e,he,fun hl => hde (hcd hl)⟩
  clock := by have := h.clock; have := k.clock; omega

private theorem Walk.ofGrows {s t : State} (h : s.Grows t) (ht : Teams s t) : Walk s t :=
  ⟨h.order,h.length,ht,h.creature,.inr ⟨h.round.symm,by have hh := h.turn; omega⟩⟩

private theorem Walk.ofSameBody {s t : State} (h : s.SameBody t) : Walk s t :=
  .ofGrows h.shifts.grows h.shifts.teams

private theorem Walk.terminal {s t : State} (h : Walk s t) (w : Team) :
    Walk s (StablePublic.terminal t w) :=
  ⟨h.order,h.length,h.teams,h.creature,h.clock⟩

private theorem select_walk (s : State) (p : Nat) : Walk s (StablePublic.select s p) := by
  refine ⟨.refl _,Nat.le_refl _,.refl _,?_,?_⟩
  · intro j c hc; exact ⟨c,hc,id⟩
  · have := StablePublic.select_later s p
    omega

private theorem enter_walk (rs : RuleSet) (s : State) : Walk s (StablePublic.enter rs s) :=
  (Walk.ofSameBody (StablePublic.begin_same s)).trans
    (Walk.ofGrows (unwind_grows _ _) (unwind_teams rs _ _))

private theorem endEffects_walk (rs : RuleSet) (s : State) : Walk s (StablePublic.endEffects rs s) := by
  let e := endTurn rs s s.heard
  have he : s.Grows e :=
    let k := State.Grows.refl s; ⟨k.order,k.turn,k.round,k.length,k.creature⟩
  exact (Walk.ofGrows he (fun _ h => h)).trans
    (Walk.ofGrows (unwind_grows _ _) (unwind_teams rs _ _))

private theorem strict_after {s t u : State} (h : s.TurnBefore t) (k : Walk t u) : s.TurnBefore u := by
  have hc := k.clock
  unfold State.TurnBefore at *
  omega

private theorem visit_walk (rs : RuleSet) (s : State) (p : Nat) :
    match StablePublic.visit rs s p with
    | .quiet t | .stopped _ t => Walk s t ∧
      (s.outcome? = none → p < s.order.length → s.TurnBefore t) := by
  have hb := select_walk s p
  have hm := hb.trans (enter_walk rs _)
  have he := hm.trans (endEffects_walk rs _)
  have hd := (hb.trans (Walk.ofSameBody (StablePublic.begin_same _))).trans
    (Walk.ofSameBody (StablePublic.endBoundary_same _))
  have hstrict : s.TurnBefore (StablePublic.select s p) := StablePublic.select_later s p
  have hmstrict := strict_after hstrict (enter_walk rs (StablePublic.select s p))
  have hestrict := strict_after hmstrict
    (endEffects_walk rs (StablePublic.enter rs (StablePublic.select s p)))
  have hdstrict := strict_after (strict_after hstrict
    (Walk.ofSameBody (StablePublic.begin_same (StablePublic.select s p))))
    (Walk.ofSameBody (StablePublic.endBoundary_same _))
  cases ho : s.outcome? with
  | some w =>
    simp only [StablePublic.visit,ho]
    exact ⟨(Walk.refl s).terminal w,fun h _ => by cases h⟩
  | none =>
    by_cases hp : p < s.order.length
    · simp only [StablePublic.visit,ho,hp,↓reduceIte]
      by_cases hdead : (StablePublic.select s p).lifeOf ((StablePublic.select s p).actorId?.getD 0) = .dead
      · simp only [hdead,↓reduceIte]
        exact ⟨hd,fun _ _ => hdstrict⟩
      · simp only [hdead,↓reduceIte]
        by_cases hord : ((StablePublic.enter rs (StablePublic.select s p)).order != s.order) = true
        · simp only [hord,↓reduceIte]
          exact ⟨hm,fun _ _ => hmstrict⟩
        · simp only [hord]
          cases hout : (StablePublic.enter rs (StablePublic.select s p)).outcome? with
          | some w => exact ⟨hm.terminal w,fun _ _ => hmstrict⟩
          | none =>
            by_cases hstack : ((StablePublic.enter rs (StablePublic.select s p)).stack != []) = true
            · simp only [hstack,↓reduceIte]
              exact ⟨hm,fun _ _ => hmstrict⟩
            · simp only [hstack]
              by_cases hlive : (StablePublic.enter rs (StablePublic.select s p)).aliveAt
                  (StablePublic.enter rs (StablePublic.select s p)).turn = true
              · simp only [hlive,↓reduceIte]
                exact ⟨hm,fun _ _ => hmstrict⟩
              · simp only [hlive]
                by_cases heord : ((StablePublic.endEffects rs (StablePublic.enter rs
                    (StablePublic.select s p))).order != s.order) = true
                · simp only [heord,↓reduceIte]
                  exact ⟨he,fun _ _ => hestrict⟩
                · simp only [heord]
                  cases heout : (StablePublic.endEffects rs (StablePublic.enter rs
                      (StablePublic.select s p))).outcome? with
                  | some w => exact ⟨he.terminal w,fun _ _ => hestrict⟩
                  | none =>
                    by_cases hestack : ((StablePublic.endEffects rs (StablePublic.enter rs
                        (StablePublic.select s p))).stack != []) = true
                    · simp only [hestack,↓reduceIte]
                      exact ⟨he,fun _ _ => hestrict⟩
                    · simp only [hestack]
                      exact ⟨he.trans (Walk.ofSameBody (StablePublic.endBoundary_same _)),
                        fun _ _ => hestrict⟩
    · simp only [StablePublic.visit,ho,hp,↓reduceIte]
      exact ⟨.refl s,fun _ h => False.elim h⟩

private theorem scan_walk (rs : RuleSet) (ps : List Nat) (s : State) :
    Walk s (StablePublic.scan rs ps s).state := by
  induction ps generalizing s with
  | nil =>
    unfold StablePublic.scan
    split
    · exact (Walk.refl s).terminal _
    · exact .refl s
  | cons p ps ih =>
    have hv := visit_walk rs s p
    cases he : StablePublic.visit rs s p with
    | stopped why t =>
      simp only [he] at hv
      simpa only [StablePublic.scan,he] using hv.1
    | quiet t =>
      simp only [he] at hv
      simpa only [StablePublic.scan,he] using hv.1.trans (ih t)

private theorem advance_walk (rs : RuleSet) (s : State) : Walk s (StablePublic.advance rs s).state := by
  unfold StablePublic.advance
  split
  · exact (Walk.ofSameBody (StablePublic.endBoundary_same s)).trans (scan_walk rs _ _)
  · exact .refl s

private theorem advance_strict (rs : RuleSet) {s : State} (horder : s.order ≠ []) (ho : s.outcome? = none)
    (hs : s.stack = []) (he : s.ending = true) (hw : s.winner = none) :
    s.TurnBefore (StablePublic.advance rs s).state := by
  have hn : StablePublic.itinerary s ≠ [] := by
    intro hz
    have hl := StablePublic.itinerary_length s
    rw [hz] at hl
    exact horder (List.eq_nil_of_length_eq_zero hl.symm)
  obtain ⟨p,ps,hps⟩ := List.exists_cons_of_ne_nil hn
  have hp : p < s.order.length := (StablePublic.itinerary_complete s p).mp (by rw [hps]; simp)
  have hboundary := StablePublic.endBoundary_same s
  have hout : (StablePublic.endBoundary s).outcome? = none := hboundary.outcome?.trans ho
  have hv := visit_walk rs (StablePublic.endBoundary s) p
  unfold StablePublic.advance
  simp only [hs,he,hw,and_self,↓reduceIte,hps]
  cases hvisit : StablePublic.visit rs (StablePublic.endBoundary s) p with
  | stopped why t =>
    simp only [hvisit] at hv
    have ht := hv.2 hout hp
    rw [StablePublic.scan,hvisit]
    simpa only [State.TurnBefore,StablePublic.endBoundary,State.mapEffects] using ht
  | quiet t =>
    simp only [hvisit] at hv
    have ht := strict_after (hv.2 hout hp) (scan_walk rs ps t)
    rw [StablePublic.scan,hvisit]
    simpa only [State.TurnBefore,StablePublic.endBoundary,State.mapEffects] using ht


end LibraryStable

/-- `I` holds again at the next Hole, or it held when the turn passed. -/
private def Kept (rs : RuleSet) (A : CreatureId → Op → Prop) (I : Creature → Prop) (j : CreatureId)
    (s s' : State) : Prop :=
  (At j I s' ∧ Pending rs A s') ∨
    ∃ u : State, s' = (StablePublic.advance rs u).state ∧ (At j I u ∧ Pending rs A u) ∧ s.SameTurn u ∧ s.order.Sublist u.order ∧
      s.roster.length ≤ u.roster.length ∧ u.outcome? = none

private theorem settle_keeps (hk : Keeps A I) (hu : Reacts rs A) (hp : Pending rs A s) (hj : Settled A I j s)
    (h : At j I s) :
    Kept rs A I j s (settle rs s) := by
  cases ho : s.outcome? with
  | some w =>
    simp only [settle, ho]
    exact .inl ⟨h, .of_idle rfl⟩
  | none =>
    simp only [settle, ho]
    obtain ⟨h₁, h₂⟩ := unwindTurn_keeps hk hu hp hj h
    split
    · have hg := unwindTurn_grows (rs := rs) s
      have ht := LibraryStable.unwindTurn_teams rs s
      have hout := State.outcome?_eq_none.mp ho
      exact .inr ⟨_, rfl, ⟨h₁, h₂⟩, ⟨hg.round, hg.turn⟩, hg.order, hg.length,
        State.outcome?_eq_none.mpr ⟨ht _ hout.1, ht _ hout.2⟩⟩
    · exact .inl ⟨h₁, h₂⟩

private theorem startFrames_pending (hu : Reacts rs A) {f : Frame} (hf : f ∈ startFrames rs s)
    (hd : ∀ x op, op.due = true → A x op) (u : State) : Pending rs A { u with stack := [f] } := by
  rcases mem_startFrames hf with hf | ⟨a, op, _, _, rfl, hop⟩
  · obtain ⟨ctx, hf⟩ := mem_turnFrames hf
    exact spawn_pending hu hf u
  · intro g hg; cases List.mem_singleton.mp hg
    intro i hi; cases List.mem_singleton.mp hi; exact hd _ _ hop

private theorem advance_invariant (rs : RuleSet) {P : State → Prop}
    (hbegin : ∀ s p, P s → P (StablePublic.begin (StablePublic.select s p)))
    (henter : ∀ s p, P s → P (StablePublic.enter rs (StablePublic.select s p)))
    (hend : ∀ s, P s → P (StablePublic.endEffects rs s))
    (hboundary : ∀ s, P s → P (StablePublic.endBoundary s))
    (hterminal : ∀ s w, P s → P (StablePublic.terminal s w))
    {s : State} (h : P s) : P (StablePublic.advance rs s).state := by
  have visit : ∀ s p, P s → match StablePublic.visit rs s p with
      | .quiet t | .stopped _ t => P t := by
    intro s p h
    have hm := henter s p h
    have he := hend _ hm
    have hd := hboundary _ (hbegin s p h)
    have hf := hboundary _ he
    cases ho : s.outcome? with
    | some w => simpa only [StablePublic.visit, ho] using hterminal s _ h
    | none =>
      by_cases hp : p < s.order.length
      · simp only [StablePublic.visit, ho, hp, ↓reduceIte]
        by_cases hdead : (StablePublic.select s p).lifeOf ((StablePublic.select s p).actorId?.getD 0) = .dead
        · simpa only [hdead, ↓reduceIte] using hd
        · simp only [hdead, ↓reduceIte]
          by_cases hord : ((StablePublic.enter rs (StablePublic.select s p)).order != s.order) = true
          · simpa only [hord, ↓reduceIte] using hm
          · simp only [hord, Bool.false_eq_true, ↓reduceIte]
            cases hout : (StablePublic.enter rs (StablePublic.select s p)).outcome? with
            | some w => exact hterminal _ _ hm
            | none =>
              by_cases hstack : ((StablePublic.enter rs (StablePublic.select s p)).stack != []) = true
              · simpa only [hstack, ↓reduceIte] using hm
              · simp only [hstack, Bool.false_eq_true, ↓reduceIte]
                by_cases hlive : (StablePublic.enter rs (StablePublic.select s p)).aliveAt
                    (StablePublic.enter rs (StablePublic.select s p)).turn = true
                · simpa only [hlive, ↓reduceIte] using hm
                · simp only [hlive, Bool.false_eq_true, ↓reduceIte]
                  by_cases heord : ((StablePublic.endEffects rs (StablePublic.enter rs
                      (StablePublic.select s p))).order != s.order) = true
                  · simpa only [heord, ↓reduceIte] using he
                  · simp only [heord, Bool.false_eq_true, ↓reduceIte]
                    cases heout : (StablePublic.endEffects rs (StablePublic.enter rs
                        (StablePublic.select s p))).outcome? with
                    | some w => exact hterminal _ _ he
                    | none =>
                      by_cases hestack : ((StablePublic.endEffects rs (StablePublic.enter rs
                          (StablePublic.select s p))).stack != []) = true
                      · simpa only [hestack, ↓reduceIte] using he
                      · simpa only [hestack, Bool.false_eq_true, ↓reduceIte] using hf
      · simpa only [StablePublic.visit, ho, hp, ↓reduceIte] using h
  have scan : ∀ ps s, P s → P (StablePublic.scan rs ps s).state := by
    intro ps
    induction ps with
    | nil => intro s h; unfold StablePublic.scan; split
             · exact hterminal _ _ h
             · exact h
    | cons p ps ih =>
      intro s h
      have hv := visit s p h
      cases he : StablePublic.visit rs s p with
      | quiet t => simpa only [StablePublic.scan, he] using ih t (by simpa only [he] using hv)
      | stopped why t => simpa only [StablePublic.scan, he] using hv
  unfold StablePublic.advance
  split
  · exact scan _ _ (hboundary _ h)
  · exact h

private theorem phaseFrames_pending (hu : Reacts rs A) {f : Frame}
    (hf : f ∈ StablePublic.phaseFrames rs s) (hd : ∀ x op, op.due = true → A x op)
    (u : State) : Pending rs A { u with stack := [f] } := by
  rcases StablePublic.mem_phaseFrames hf with hf | ⟨a, op, _, _, rfl, hop⟩
  · obtain ⟨ctx, hf⟩ := mem_turnFrames hf
    exact spawn_pending hu hf u
  · intro g hg; cases List.mem_singleton.mp hg
    intro i hi; cases List.mem_singleton.mp hi; exact hd _ _ hop

private theorem advance_keeps (hk : Keeps A I) (hu : Reacts rs A)
    (hb : ∀ s, At j I s → At j I (StablePublic.begin s))
    (he : ∀ s, At j I s → At j I (StablePublic.endBoundary s))
    (hj : Settled A I j s) (h : At j I s) (hp : Pending rs A s) :
    At j I (StablePublic.advance rs s).state ∧ Pending rs A (StablePublic.advance rs s).state := by
  have key : At j I (StablePublic.advance rs s).state ∧
      Pending rs A (StablePublic.advance rs s).state ∧ Settled A I j (StablePublic.advance rs s).state := by
    apply advance_invariant (P := fun s => At j I s ∧ Pending rs A s ∧ Settled A I j s) rs
    · intro s p h
      exact ⟨hb (StablePublic.select s p) h.1, h.2.1,
        h.2.2.grows (Nat.le_of_eq (StablePublic.begin_same (StablePublic.select s p)).length.symm)⟩
    · intro s p h
      have h' := hb (StablePublic.select s p) h.1
      have hj' := h.2.2.grows (Nat.le_of_eq (StablePublic.begin_same (StablePublic.select s p)).length.symm)
      let b := StablePublic.begin (StablePublic.select s p)
      have hp' : Pending rs A { b with stack := StablePublic.phaseFrames rs b } := by
        intro f hf
        exact phaseFrames_pending (s := b) hu hf hk.due b f (by simp)
      have hu' := unwind_keeps (s := b) (fs := StablePublic.phaseFrames rs b) hk hu hp' hj' h'
      exact ⟨hu'.1, hu'.2,
        hj'.grows (unwind_grows (rs := rs) (StablePublic.phaseFrames rs b) b).length⟩
    · intro s h
      have hp' : Pending rs A (endTurn rs s s.heard) := by
        intro f hf
        rcases List.mem_append.mp hf with hf | hf
        · obtain ⟨ctx, hf⟩ := mem_turnFrames hf
          exact spawn_pending hu hf s f (by simp)
        · obtain ⟨r, _, rfl, _⟩ := mem_windows.mp hf; trivial
      have hu' := unwind_keeps (s := endTurn rs s s.heard) hk hu hp' h.2.2 h.1
      exact ⟨hu'.1, hu'.2, h.2.2.grows
        (unwind_grows (rs := rs) (endTurn rs s s.heard).stack (endTurn rs s s.heard)).length⟩
    · intro s h
      exact ⟨he s h.1, h.2.1, h.2.2.grows (Nat.le_of_eq (StablePublic.endBoundary_same s).length.symm)⟩
    · intro s w h
      exact ⟨h.1, .of_idle rfl, h.2.2⟩
    · exact ⟨h, hp, hj⟩
  exact ⟨key.1, key.2.1⟩

private theorem at_body (hb : ∀ {c d : Creature}, c.SameBody d → I c → I d)
    {s t : State} (ht : s.SameBody t) (h : At j I s) : At j I t := by
  intro d hd
  obtain ⟨c, hc, hcd⟩ := State.creature_back ht.length ht.creature hd
  exact hb hcd (h c hc)

private theorem begin_creature? (s : State) (j : CreatureId) :
    (StablePublic.begin s).creature? j = (s.creature? j).map fun c =>
      let d := { c with effects := tickAll (s.actorId?.toList.map (·, Boundary.starts)) c.effects }
      let e := if j ∈ s.actorId?.toList then d.refreshBudget else d
      { e with marks := e.marks.filter (fun m => m.scope.outlasts (j ∈ s.actorId?.toList)), budget := e.renewed } := by
  simp only [StablePublic.begin, State.wipe_creature?, State.refresh_creature?, State.mapEffects_creature?, Option.map_map]
  congr 1

private theorem nextTurn_keeps (hk : Keeps A I) (hu : Reacts rs A) {u : State}
    (hj : Settled A I j u) (h : At j I u.passTurn) : At j I (nextTurn rs u) ∧ Pending rs A (nextTurn rs u) :=
  unwind_keeps (rs := rs) (s := u.passTurn) (fs := startFrames rs u.passTurn) hk hu
    (fun f hf => startFrames_pending hu hf hk.due u f (by simp)) (hj.grows (Nat.le_of_eq u.passTurn_length.symm)) h

private theorem step_kept (hk : Keeps A I) (hu : Reacts rs A) {i : Input} (hr : s.Ready rs)
    (hs : step rs s i = .ok s') (hst : Starts rs s A i) (hp : Pending rs A s)
    (hj : Settled A I j s) (h : At j I (s.paid rs i)) (hq : Untouched s I j i) : Kept rs A I j s s' := by
  have key : ∀ m : State, s.SameTurn m → s.order = m.order ∧ m.roster.length = s.roster.length →
      Pending rs A m → At j I m → Kept rs A I j s (settle rs m) := by
    intro m ht ho hp h
    refine (settle_keeps hk hu hp (hj.grows (Nat.le_of_eq ho.2.symm)) h).imp id ?_
    rintro ⟨u, he, h₁, h₂, h₃, h₄, h₅⟩
    exact ⟨u, he, h₁, ⟨h₂.1.trans ht.1, h₂.2.trans ht.2⟩, ho.1 ▸ h₃, ho.2 ▸ h₄, h₅⟩
  obtain ⟨live, hw, _, ha⟩ := hr.accepted hs
  cases ha with
  | endTurn hole =>
    refine key _ ⟨rfl, rfl⟩ ⟨rfl, rfl⟩ (fun f hf => ?_) h
    rcases List.mem_append.mp hf with hf | hf
    · obtain ⟨ctx, hf⟩ := mem_turnFrames hf
      exact spawn_pending hu hf s f (by simp)
    · obtain ⟨r, _, rfl, _⟩ := mem_windows.mp hf; trivial
  | @use a actor id targets _ spec ts fs hole ha _ hspec =>
    have hsame := launch_drops rs s a spec ts fs
    refine key _ ⟨hsame.round, hsame.turn⟩ ⟨hsame.order.symm, hsame.length⟩ (fun f hf => ?_) ?_
    · rcases mem_launch hf with ⟨m, ctx, t, hf⟩ | ⟨_, rfl⟩ | ⟨_, _, rfl⟩ | rfl
      · exact spawn_pending hu hf s f (by simp)
      · exact fun i hi => hst _ _ _ _ _ rfl hspec ha i (ActionSpec.mem_instructions_of_body hi)
      · exact fun i hi => hst _ _ _ _ _ rfl hspec ha i (ActionSpec.mem_instructions_of_body hi)
      · exact hst _ _ _ _ _ rfl hspec ha
    · simp only [State.paid, hspec, ha] at h
      unfold launch; dsimp only; split
      · exact h.drop hk a
      · exact h
  | @legend r actor id targets _ spec ts fs rest hole _ _ hspec =>
    have hsame := launch_drops rs s r spec ts fs
    refine key _ ⟨hsame.round, hsame.turn⟩ ⟨hsame.order.symm, hsame.length⟩ (fun f hf => ?_) ?_
    · have hbody : ∀ i ∈ spec.instructions, A r i.op := hst _ _ _ _ _ rfl hspec (by simp [State.taker?, hole])
      rcases List.mem_append.mp hf with hf | hf
      · rcases mem_launch hf with ⟨m, ctx, t, hf⟩ | ⟨_, rfl⟩ | ⟨_, _, rfl⟩ | rfl
        · exact spawn_pending hu hf s f (by simp)
        · exact fun i hi => hbody i (ActionSpec.mem_instructions_of_body hi)
        · exact fun i hi => hbody i (ActionSpec.mem_instructions_of_body hi)
        · exact hbody
      · exact hp f (by simp [hole, hf])
    · simp only [State.paid, hspec, hole] at h
      change At j I (launch rs s r spec ts fs)
      unfold launch; dsimp only; split
      · exact h.drop hk r
      · exact h
  | @pass r rest hole _ =>
    exact key _ ⟨rfl, rfl⟩ ⟨rfl, rfl⟩ (fun f hf => hp f (by simp [hole, show f ∈ rest from hf])) h
  | @react r spec ctx rest fs hole _ =>
    have hspec : spec ∈ rs.reactions := hp (.offer r spec ctx) (by simp [hole])
    simp only [State.paid, hole] at h
    refine key _ ⟨rfl, rfl⟩ ⟨rfl, by simp⟩ (fun f hf => ?_) h
    rcases List.mem_cons.mp hf with rfl | hf
    · cases hsel : s.responseSelection ctx r spec with
      | none =>
        simp only [response, hsel]
        cases spec.aim <;> exact fun i hi => hu spec hspec i hi _
      | some selection =>
        cases htargets : selection.checked fs with
        | none => simp [response, hsel, htargets]
        | some targets =>
          simp only [response, hsel, htargets]
          exact fun i hi => hu spec hspec i hi _
    · refine alterRoll_all (φ := fun f => Pending rs A { s with stack := [f] }) ?_ ?_ ?_ f hf f (by simp)
      · intro x todo
        simp only [Pending, List.mem_singleton, forall_eq, (Ctx.alters_keep spec.alters x).1]
      · intro _ _ _; simp only [Pending, List.mem_singleton, forall_eq]
      · intro g hg g' hg'; cases List.mem_singleton.mp hg'; exact hp g (by simp [hole, hg])
  | @decline r spec ctx rest hole _ =>
    exact key _ ⟨rfl, rfl⟩ ⟨rfl, rfl⟩ (fun f hf => hp f (by simp [hole, show f ∈ rest from hf])) h
  | @roll ctx op todo rest n _ hole hn ok =>
    have hpaid : s.paid rs i = s := by
      unfold State.paid; split
      · cases n <;> simp [Need.reject] at ok
      · rw [hole]
      · cases n <;> simp [Need.reject] at ok
      · rfl
    rw [hpaid] at h
    obtain ⟨_, _, hx⟩ := resolve_changed rs s ctx op i (answerable rs s ctx)
    have hc := resolve_ctx rs s ctx op i (answerable rs s ctx)
    refine key _ ⟨hx.clock.2, hx.clock.1⟩ ⟨(State.Drops.order hx).symm, hx.length⟩ (fun f hf => ?_)
      (resolve_keeps hk ctx op i (hp (.proc ctx (op :: todo)) (by simp [hole]) op (by simp)) (fun m n ho => by
        obtain ⟨o, g⟩ := op; cases ho; exact hq ctx g m todo rest n hole) h _)
    simp only [answer, List.mem_append, List.mem_cons] at hf
    rcases hf with hf | rfl | hf
    · obtain ⟨_, hf⟩ := mem_spawn? hf; exact spawn_pending hu hf s f (by simp)
    · intro k hin
      rcases List.mem_append.mp hin with hin | hin
      · exact hk.due _ _ (later_due k hin)
      · exact hc.1 ▸ hp (.proc ctx (op :: todo)) (by simp [hole]) k (by simp [hin])
    · obtain ⟨y, as, hsway⟩ := sway_eq s ctx op.op i rest
      rw [hsway] at hf
      refine alterRoll_all (φ := fun f => Pending rs A { s with stack := [f] }) ?_ ?_ ?_ f hf f (by simp)
      · intro x todo
        simp only [Pending, List.mem_singleton, forall_eq, (Ctx.alters_keep as x).1]
      · intro _ _ _; simp only [Pending, List.mem_singleton, forall_eq]
      · intro g hg g' hg'; cases List.mem_singleton.mp hg'; exact hp g (by simp [hole, hg])
  | @volley a ps ts fs body rest c k hole _ _ =>
    refine key _ ⟨rfl, rfl⟩ ⟨rfl, rfl⟩ (fun f hf => ?_) h
    rcases List.mem_append.mp hf with hf | hf
    · obtain ⟨_, _, rfl⟩ := List.mem_map.mp hf
      exact hp (.volley a ps ts fs body) (by simp [hole])
    · exact hp f (by simp [hole, hf])

/-- One accepted input within a turn, under any reactions that use operations in `A` only.
It is enough that `I` holds once the price of the input is paid. `hj` is there because
creatures may join. -/
theorem step_keeps (hk : Keeps A I) (hu : Reacts rs A) {i : Input} (hr : s.Ready rs)
    (hs : step rs s i = .ok s') (hsame : s.SameTurn s') (hst : Starts rs s A i)
    (hp : Pending rs A s) (hj : Settled A I j s) (h : At j I (s.paid rs i))
    (hq : ∀ m n c, I c → I (Creature.recover m n c) := by
      intro m n c h; first | exact True.intro | (unfold Creature.recover; split <;> exact h)) :
    At j I s' ∧ Pending rs A s' := by
  rcases step_kept hk hu hr hs hst hp hj h (fun _ _ _ _ _ _ _ _ _ => hq _ _) with
      h | ⟨u, rfl, h₁, h₂, ho, _, hout⟩
  · exact h
  · unfold StablePublic.advance
    split
    · rename_i he
      have hn : u.order ≠ [] := by
        intro hempty
        have hlen := ho.length_le
        have hpos := hr.wf.turn_lt
        simp only [hempty, List.length_nil] at hlen
        omega
      have hb := LibraryStable.advance_strict rs hn hout he.1 he.2.1 he.2.2
      have hc := h₂
      unfold State.SameTurn State.TurnBefore at *
      simp only [StablePublic.advance, he] at hb hsame
      omega
    · exact h₁

theorem At.paid (hk : Keeps A I) (h : At j I s) (i : Input) : At j I (s.paid rs i) := by
  unfold State.paid; repeat' split
  all_goals first | exact h | exact h.update _ (hk.pay _)

/-- What every accepted input keeps lasts for the rest of the turn. -/
theorem run_keeps (hrs : rs.WF) (hk : Keeps A I) (hu : Reacts rs A)
    (ha : ∀ a ∈ rs.actions, ∀ i ∈ a.instructions, ∀ x, A x i.op) {is : List Input} (hr : s.Ready rs)
    (hrun : run rs s is = .ok s') (hsame : s.SameTurn s') (hp : Pending rs A s) (hj : Settled A I j s)
    (h : At j I s) (hq : ∀ m n c, I c → I (Creature.recover m n c) := by
      intro m n c h; first | exact True.intro | (unfold Creature.recover; split <;> exact h)) : At j I s' := by
  induction is generalizing s with
  | nil => cases hrun; exact h
  | cons i is ih =>
    obtain ⟨u, hu', hrun⟩ := run_cons_ok.mp hrun
    have hready := step_ready hrs hr hu'
    have hlater := run_fuel hrs hready hrun
    have hfirst := step_fuel hrs hr hu'
    have h₁ : s.SameTurn u ∧ u.SameTurn s' := by
      unfold State.SameTurn State.TurnBefore at *; omega
    obtain ⟨k₁, k₂⟩ := step_keeps hk hu hr hu' h₁.1
      (fun _ _ _ spec a _ hs _ i hi => ha spec (List.mem_of_find?_eq_some hs) i hi a) hp hj (h.paid hk i) hq
    exact ih hready hrun h₁.2 k₂ (hj.grows (step_evolves hrs hr hu').length) k₁

end

/-- What the passing of a turn also keeps lasts for the whole battle. -/
theorem run_lasts (hrs : rs.WF) {A : CreatureId → Op → Prop} {I : Creature → Prop} {j : CreatureId}
    (hk : Keeps A I) (hu : Reacts rs A) (hb : ∀ {c d : Creature}, c.SameBody d → I c → I d)
    (ha : ∀ a ∈ rs.actions, ∀ i ∈ a.instructions, ∀ x, A x i.op) {is : List Input} (hr : s.Ready rs)
    (hrun : run rs s is = .ok s') (hp : Pending rs A s) (hj : Settled A I j s) (h : At j I s)
    (hq : ∀ m n c, I c → I (Creature.recover m n c) := by
      intro m n c h; first | exact True.intro | (unfold Creature.recover; split <;> exact h)) :
    At j I s' := by
  induction is generalizing s with
  | nil => cases hrun; exact h
  | cons i is ih =>
    obtain ⟨u, hu', hrun⟩ := run_cons_ok.mp hrun
    have key : At j I u ∧ Pending rs A u := by
      rcases step_kept hk hu hr hu' (fun _ _ _ spec a _ hs _ i hi =>
        ha spec (List.mem_of_find?_eq_some hs) i hi a) hp hj (h.paid hk i)
          (fun _ _ _ _ _ _ _ _ _ => hq _ _) with h | ⟨v, rfl, h₁, _, _, hl, _⟩
      · exact h
      · exact advance_keeps hk hu
          (fun u h => at_body hb (StablePublic.begin_same u) h)
          (fun u h => at_body hb (StablePublic.endBoundary_same u) h)
          (hj.grows hl) h₁.1 h₁.2
    exact ih (step_ready hrs hr hu') hrun key.2 (hj.grows (step_evolves hrs hr hu').length) key.1

/-- What waits on the stack stays within the operations `A`. -/
theorem step_pending {A : CreatureId → Op → Prop} (hu : Reacts rs A) {i : Input} (hr : s.Ready rs)
    (hs : step rs s i = .ok s') (hsame : s.SameTurn s') (hst : Starts rs s A i)
    (hp : Pending rs A s) (hd : ∀ x op, op.due = true → A x op := by
      intro _ op h; cases op <;> first | trivial | rfl | cases h) :
    Pending rs A s' :=
  (step_keeps (j := 0) (I := fun _ => True) (A := A) (by constructor <;> intros <;> first | exact hd _ _ ‹_› | exact fun _ _ _ _ _ _ _ _ _ => trivial | trivial) hu hr hs
    hsame hst hp (.inr fun _ _ _ _ _ => trivial) fun _ _ => trivial).2

/-! ### Marks -/

/-- Nothing takes a mark away before a turn passes. -/
theorem mark_keeps (m : Mark) : Keeps (fun _ _ => True) (fun c => m ∈ c.marks) where
  pay _ _ h := List.mem_append.mpr (.inr h)
  hp x c h := by rw [x.marks]; exact h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ _ _ _ _ _ _ _ h := h
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

/-- What is possible once on a turn stays used up for the rest of it, whatever happens. -/
theorem mark_stays {i : Input} (hr : s.Ready rs) (hs : step rs s i = .ok s') (hsame : s.SameTurn s')
    {j : CreatureId} (hc : s.creature? j = some c) {m : Mark} (hm : m ∈ c.marks)
    (hscope : m.recharges = none) :
    ∀ d, s'.creature? j = some d → m ∈ d.marks := by
  have h : At j (fun c => m ∈ c.marks) s := fun x hx => by cases hc.symm.trans hx; exact hm
  exact (step_keeps (mark_keeps m) (fun _ _ _ _ _ => trivial) hr hs hsame (fun _ _ _ _ _ _ _ _ _ _ => trivial)
    (fun f hf => by
      cases f <;> simp only [implies_true]
      exact ((hr.accepted hs).1.frames _ hf).2.2.2.1) (.inl (State.lt_of_creature hc)) (At.paid (mark_keeps m) h i)
    fun k n x hx => by
      unfold Creature.recover; split
      · refine List.mem_filter.mpr ⟨hx, bne_iff_ne.mpr fun h => ?_⟩
        subst h; simp_all
      · exact hx).1

/-- SRD "Recharge X–Y": an ability that is spent stays spent through any input, also when turns pass,
except the d6 for it that its owner is asked for, if that shows enough. -/
theorem spent_until_recharged {i : Input} (hr : s.Ready rs) (hs : step rs s i = .ok s')
    {j : CreatureId} (hc : s.creature? j = some c) {m : Mark} (hm : m ∈ c.marks) {min : Nat}
    (hscope : m.recharges = some min) (hroll : ∀ ctx g todo rest n,
      s.stack = .proc ctx ({ op := .recharge m, guard := g } :: todo) :: rest → ctx.target = j →
        i = .dice [n] → n < min) : ∀ d, s'.creature? j = some d → m ∈ d.marks := by
  have h : At j (fun c => m ∈ c.marks) s := fun x hx => by cases hc.symm.trans hx; exact hm
  rcases step_kept (mark_keeps m) (fun _ _ _ _ _ => trivial) hr hs (fun _ _ _ _ _ _ _ _ _ _ => trivial)
    (fun f hf => by
      cases f <;> simp only [implies_true]
      exact ((hr.accepted hs).1.frames _ hf).2.2.2.1) (.inl (State.lt_of_creature hc))
    (At.paid (mark_keeps m) h i) (fun ctx g k todo rest n hst hi hj x hx => by
      unfold Creature.recover; split <;> rename_i he
      · refine List.mem_filter.mpr ⟨hx, bne_iff_ne.mpr fun e => ?_⟩
        subst e
        have := hroll ctx g todo rest n hst hj.symm hi
        rw [hscope] at he; simp at he; omega
      · exact hx) with h | ⟨u, rfl, h₁, _, _, hl, _⟩
  · exact h.1
  · refine (advance_keeps (mark_keeps m) (fun _ _ _ _ _ => trivial) ?_ ?_
      (.inl (Nat.lt_of_lt_of_le (State.lt_of_creature hc) hl)) h₁.1 h₁.2).1
    · intro u h d hd
      rw [begin_creature?, Option.map_eq_some_iff] at hd
      obtain ⟨c, hc, rfl⟩ := hd
      dsimp only
      split <;> refine List.mem_filter.mpr ⟨h c hc, ?_⟩
      all_goals unfold Mark.recharges at hscope; split at hscope <;> simp_all [MarkScope.outlasts]
    · intro u h d hd
      unfold StablePublic.endBoundary at hd
      rw [State.mapEffects_creature?, Option.map_eq_some_iff] at hd
      obtain ⟨c, hc, rfl⟩ := hd
      exact h c hc

/-! ### Limited uses -/

def Op.fills (r : Resource) : Op → Bool
  | .exchange _ _ r' _ _ => r' == r
  | _ => false

/-- Procedures that turn nothing into `r`. -/
def NoFill (r : Resource) (_ : CreatureId) (op : Op) : Prop := op.fills r = false

/-- No rule turns anything into `r`. `by decide` for a concrete rule set. -/
def RuleSet.NeverFills (rs : RuleSet) (r : Resource) : Prop :=
  (∀ a ∈ rs.actions, ∀ i ∈ a.instructions, i.op.fills r = false) ∧
  (∀ x ∈ rs.reactions, ∀ i ∈ x.body, i.op.fills r = false)

instance (rs : RuleSet) (r : Resource) : Decidable (rs.NeverFills r) :=
  inferInstanceAs (Decidable (_ ∧ _))

theorem usesOf_grant_ne {r r' : Resource} (h : r' ≠ r) (m : Nat) (l : List (Resource × Nat)) :
    usesOf r (grantUses r' m l) = usesOf r l := by
  induction l with
  | nil => unfold grantUses; split <;> simp [usesOf, h]
  | cons p l ih => obtain ⟨k, v⟩ := p; simp only [grantUses]; split <;> simp_all [usesOf]

/-- Nothing but an exchange gives a use back. -/
theorem uses_keeps (r : Resource) (n : Nat) : Keeps (NoFill r) (fun c => c.uses r ≤ n) where
  exchange _ r₁ k r' m most c ha h := by
    have hne : r' ≠ r := by simpa [NoFill, Op.fills] using ha
    unfold Creature.exchange; split
    · unfold Creature.uses at *; dsimp only
      rw [usesOf_grant_ne hne]; exact Nat.le_trans (usesOf_spend_le ..) h
    · exact h
  pay p c h := by
    unfold Creature.pay Creature.uses; dsimp only; split
    · exact h
    · rename_i r' m _
      exact Nat.le_trans (usesOf_spend_le r r' m c.resources) h
  hp x c h := by unfold Creature.uses at *; rw [x.resources]; exact h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ _ _ _ _ _ _ _ h := h
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

/-- After any accepted input, turns that pass included, nobody has more uses of `r` than after
paying for the input. -/
theorem uses_fall {i : Input} (hr : s.Ready rs) (hs : step rs s i = .ok s') {r : Resource}
    (hf : rs.NeverFills r) (hp : Pending rs (NoFill r) s) {j : CreatureId} {c d : Creature} (hc : (s.paid rs i).creature? j = some c)
    (hd : s'.creature? j = some d) : d.uses r ≤ c.uses r ∧ Pending rs (NoFill r) s' := by
  have hl : j < s.roster.length := by
    have := State.lt_of_creature hc
    unfold State.paid at this; repeat' split at this
    all_goals simpa using this
  have h : At j (fun c' => c'.uses r ≤ c.uses r) (s.paid rs i) := fun x hx => by
    cases hc.symm.trans hx; exact Nat.le_refl _
  have hk := uses_keeps r (c.uses r)
  have hre : Reacts rs (NoFill r) := fun x hx i hi _ => hf.2 x hx i hi
  rcases step_kept hk hre hr hs (fun _ _ _ spec _ _ hspec _ i hi => hf.1 spec (List.mem_of_find?_eq_some hspec) i hi)
    hp (.inl hl) h (fun _ _ _ _ _ _ _ _ _ _ h => by
      unfold Creature.recover; split <;> exact h) with h | ⟨u, rfl, h₁, _, _, hu, _⟩
  · exact ⟨h.1 d hd, h.2⟩
  · refine And.imp (· d hd) id (advance_keeps hk hre ?_ ?_
      (.inl (Nat.lt_of_lt_of_le hl hu)) h₁.1 h₁.2)
    · intro u h x hx
      rw [begin_creature?, Option.map_eq_some_iff] at hx
      obtain ⟨y, hy, rfl⟩ := hx
      dsimp only
      split <;> exact h y hy
    · intro u h x hx
      unfold StablePublic.endBoundary at hx
      rw [State.mapEffects_creature?, Option.map_eq_some_iff] at hx
      obtain ⟨y, hy, rfl⟩ := hx
      exact h y hy

/-- An accepted command to use the action `id` by creature `j`. -/
def State.commands (s : State) (j : CreatureId) (id : ActionId) : Input → Bool
  | .command (.use id' _ _) => id' == id && s.actorId? == some j
  | _ => false

/-- How often creature `j` uses the action `id` in a run. -/
def timesUsed (rs : RuleSet) (j : CreatureId) (id : ActionId) : State → List Input → Nat
  | _, [] => 0
  | s, i :: is => (s.commands j id i).toNat +
      match step rs s i with
      | .ok m => timesUsed rs j id m is
      | .error _ => 0

/-- SRD "Limited Usage", "X/Day": in a whole battle, however long, whatever anybody else does, an
ability that costs `n` uses of `r` is used at most as often as the uses on the sheet allow. Not for what other
resources can be turned into, such as Bardic Inspiration with Font of Inspiration, and not for
spells: they pay when they take effect, so a countered one does not count. -/
theorem use_limit (hrs : rs.WF) {spec : ActionSpec} {id : ActionId} (hspec : rs.action? id = some spec)
    (hm : spec.magic.casts = false) {r : Resource} {n : Nat} (hcost : spec.cost.resource = some (r, n))
    (hf : rs.NeverFills r) (hp : Pending rs (NoFill r) s) {j : CreatureId} {is : List Input} (hr : s.Ready rs) (hrun : run rs s is = .ok s')
    (hc : s.creature? j = some c) : timesUsed rs j id s is * n ≤ c.uses r := by
  induction is generalizing s c with
  | nil => simp [timesUsed]
  | cons i is ih =>
    obtain ⟨m, hstep, hrun⟩ := run_cons_ok.mp hrun
    obtain ⟨d, hd, _⟩ := (step_evolves hrs hr hstep).creature hc
    have h := fun hp => ih hp (step_ready hrs hr hstep) hrun hd
    simp only [timesUsed, hstep, Nat.add_mul]
    cases hu : s.commands j id i with
    | false =>
      have hp : ∃ x, (s.paid rs i).creature? j = some x ∧ x.uses r ≤ c.uses r := by
        have := At.paid (uses_keeps r (c.uses r)) (j := j) (s := s) (rs := rs)
          (fun x hx => by cases hc.symm.trans hx; exact Nat.le_refl _) i
        have hl : (s.paid rs i).roster.length = s.roster.length := by
          unfold State.paid; repeat' split
          all_goals simp
        have hx : (s.paid rs i).creature? j = some _ :=
          List.getElem?_eq_getElem (hl ▸ State.lt_of_creature hc)
        exact ⟨_, hx, this _ hx⟩
      obtain ⟨x, hx, hle⟩ := hp
      have ⟨_, hq⟩ := uses_fall hr hstep (r := r) hf hp hx hd
      have := h hq
      simp only [Bool.toNat_false, Nat.zero_mul]; omega
    | true =>
      obtain ⟨_, hw, _, ha⟩ := hr.accepted hstep
      unfold State.commands at hu; split at hu
      · simp only [Bool.and_eq_true, beq_iff_eq] at hu
        obtain ⟨hid, hj⟩ := hu
        subst hid
        rename_i id ts fs
        cases ha with
        | use hole ha hc' hspec' _ pays =>
          cases hspec.symm.trans hspec'; cases hj.symm.trans ha; cases hc.symm.trans hc'
          have hx : (s.paid rs (.command (.use id ts fs))).creature? j =
              some (c.pay (spec.upfront fs)) := by
            simp only [State.paid, hspec, hj]; exact State.updateCreature_read hc _
          have ⟨h₁, hq⟩ := uses_fall hr hstep (r := r) hf hp hx hd
          have h := h hq
          have h₂ := (pay_exact pays).2.2.2.2.2 r n hcost
          have h₃ : spec.upfront fs = spec.price fs := by simp [ActionSpec.upfront, hm]
          rw [h₃] at h₁
          simp only [Bool.toNat_true, Nat.one_mul]; omega
        | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]
      · cases hu

/-! ### An effect that nothing takes away -/

/-- Operations that apply effects of the rule set and end no effect with the id of `k` by name. Dispel Magic is one of them if `k` is no
ongoing spell (`EffectKind.lingers`). -/
def Spares (rs : RuleSet) (k : EffectKind) (_ : CreatureId) : Op → Prop
  | .applyEffect k' _ => k' ∈ rs.known
  | .endEffect r _ => r.picks k = false
  | .deed d => d.frees k = false
  | _ => True

/-- An effect that no moment and no lost Concentration ends stays on its bearer through every
input of the turn. -/
theorem bears_keeps (hrs : rs.WF) {k : EffectKind} (hmem : k ∈ rs.known) (hm : k.endsOn = [])
    (hcon : k.concentration = false) (ht : k.tethered = false := by rfl) (hc : k.clinging = false := by rfl) :
    Keeps (Spares rs k) (fun c => ∃ e ∈ c.effects, e.kind = k) where
  pay _ _ h := h
  hp x c h := by rw [x.effects]; exact h
  endOn m c := by
    rintro ⟨e, he, hk⟩
    exact ⟨e, by cases m <;> simp [Creature.endOn, he, hk, hm], hk⟩
  drop p c hp := by
    rintro ⟨e, he, hk⟩
    exact ⟨e, List.mem_filter.mpr ⟨he, hp e (hk ▸ hcon) (hk ▸ ht) (hk ▸ hc)⟩, hk⟩
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage a d c := by
    rintro ⟨e, he, hk⟩
    refine ⟨_, engage_renews.mpr ⟨e, he, rfl⟩, ?_⟩
    split <;> exact hk
  lose _ i _ _ c hi := by
    rintro ⟨e, he, hd⟩
    exact ⟨e, by simp only [Spares] at hi; simp [Creature.loseEffect, he, hd, hi], hd⟩
  shed _ d m b c hi := by
    rintro ⟨e, he, hd⟩
    refine ⟨e, List.mem_filter.mpr ⟨he, ?_⟩, hd⟩
    simp only [Spares] at hi
    cases d with
    | dispel k' => cases k' <;> simp_all [Deed.sheds, Deed.frees]
    | _ => simp_all [Deed.sheds, Deed.frees]
  gain _ _ _ _ _ _ _ _ h := h
  prone t c := by
    rintro ⟨e, he, hd⟩
    by_cases h : Dnd.prone.id = k.id
    · exact ⟨_, gainEffect_mem Dnd.prone t t c, effect_unique hrs (by simp [RuleSet.known, sharedEffects]) hmem h⟩
    · exact ⟨e, by simp [Creature.gainEffect, he, hd, Ne.symm h], hd⟩
  effect x k' _ t own l c hk' := by
    rintro ⟨e, he, hd⟩
    by_cases h : k'.id = k.id
    · exact ⟨_, gainEffect_mem k' x t c own l, effect_unique hrs hk' hmem h⟩
    · exact ⟨e, by simp [Creature.gainEffect, he, hd, Ne.symm h], hd⟩

def Op.ends (k : EffectKind) : Op → Bool
  | .endEffect r _ => r.picks k
  | .deed d => d.frees k
  | _ => false

/-- No rule ends `k`, by name or by a condition, or by dispelling it if it is a spell. `by decide` for a concrete rule set. -/
def RuleSet.NeverEnds (rs : RuleSet) (k : EffectKind) : Prop :=
  (∀ a ∈ rs.actions, ∀ i ∈ a.body, i.op.ends k = false) ∧
  (∀ r ∈ rs.reactions, ∀ i ∈ r.body, i.op.ends k = false)

instance (rs : RuleSet) (k : EffectKind) : Decidable (rs.NeverEnds k) :=
  inferInstanceAs (Decidable (_ ∧ _))

theorem all_spare (hrs : rs.WF) {k : EffectKind} (hend : rs.NeverEnds k) :
    Reacts rs (Spares rs k) ∧ ∀ a ∈ rs.actions, ∀ i ∈ a.instructions, ∀ x, Spares rs k x i.op := by
  have key : ∀ body : List Instr, (∀ k ∈ appliedEffects body, k ∈ rs.known) →
      (∀ i ∈ body, i.op.ends k = false) →
      ∀ i ∈ body, ∀ x, Spares rs k x i.op := by
    intro body h h' i hi x
    cases hop : i.op <;> simp only [Spares]
    · simpa [Op.ends, hop] using h' i hi
    · exact h _ (List.mem_filterMap.mpr ⟨i, hi, by simp [hop]⟩)
    · simpa [Op.ends, hop] using h' i hi
  exact ⟨fun r hr => key _ (hrs.2.2.2.2.2.2.1 r hr) (hend.2 r hr),
    fun a ha => key _ (hrs.2.2.2.2.2.1 a ha) (by
      intro i hi
      rcases List.mem_append.mp hi with hi | hi
      · obtain ⟨e, _, rfl⟩ := List.mem_map.mp hi
        rfl
      · exact hend.1 a ha i hi)⟩

/-- The passing of turns ends nothing that has no end. -/
theorem tickAll_never {bs : List (CreatureId × Boundary)} {es : List EffectInstance} (he : e ∈ es) (hx : e.kind.expiry = .never) :
    e ∈ tickAll bs es := by
  unfold tickAll
  induction bs generalizing es with
  | nil => exact he
  | cons b bs ih =>
    refine ih (List.mem_filterMap.mpr ⟨e, he, ?_⟩)
    simp [hx]

/-- What has no end and is no ongoing spell is there at the end of the battle, if no rule names it or a condition of it: whatever anybody
does, however many turns pass, and also if Dispel Magic is among the rules. -/
theorem run_bears (hrs : rs.WF) {k : EffectKind} (hmem : k ∈ rs.known) (hend : rs.NeverEnds k) (hx : k.expiry = .never) (hm : k.endsOn = [])
    (hcon : k.concentration = false) (ht : k.tethered = false) (hcl : k.clinging = false) {is : List Input} (hr : s.Ready rs)
    (hrun : run rs s is = .ok s') (hp : Pending rs (Spares rs k) s) {j : CreatureId} (hj : j < s.roster.length)
    (h : At j (fun c => ∃ e ∈ c.effects, e.kind = k) s) : At j (fun c => ∃ e ∈ c.effects, e.kind = k) s' := by
  have hk := bears_keeps hrs hmem hm hcon ht hcl
  obtain ⟨hu, ha⟩ := all_spare hrs hend
  induction is generalizing s with
  | nil => cases hrun; exact h
  | cons i is ih =>
    obtain ⟨u, hu', hrun⟩ := run_cons_ok.mp hrun
    have key : At j (fun c => ∃ e ∈ c.effects, e.kind = k) u ∧ Pending rs (Spares rs k) u := by
      rcases step_kept hk hu hr hu' (fun _ _ _ spec a _ hs _ i hi => ha spec (List.mem_of_find?_eq_some hs) i hi a) hp (.inl hj)
        (h.paid hk i) (fun _ _ _ _ _ _ _ _ _ _ h => by unfold Creature.recover; split <;> exact h) with h | ⟨v, rfl, h₁, _, _, hl, _⟩
      · exact h
      · refine advance_keeps hk hu ?_ ?_ (.inl (Nat.lt_of_lt_of_le hj hl)) h₁.1 h₁.2
        · intro u h d hd
          rw [begin_creature?, Option.map_eq_some_iff] at hd
          obtain ⟨c, hc, rfl⟩ := hd
          obtain ⟨e, he, hek⟩ := h c hc
          dsimp only
          split <;> exact ⟨e, tickAll_never he (hek ▸ hx), hek⟩
        · intro u h d hd
          unfold StablePublic.endBoundary at hd
          rw [State.mapEffects_creature?, Option.map_eq_some_iff] at hd
          obtain ⟨c, hc, rfl⟩ := hd
          obtain ⟨e, he, hek⟩ := h c hc
          exact ⟨e, tickAll_never he (hek ▸ hx), hek⟩
    exact ih (step_ready hrs hr hu') hrun key.2 (Nat.lt_of_lt_of_le hj (step_evolves hrs hr hu').length) key.1

/-! ### Budgets -/

def TurnBudget.get (b : TurnBudget) : Counter → Nat
  | .action => b.actions
  | .bonusAction => b.bonusActions
  | .reaction => b.reactions
  | .attack => b.attacksLeft
  | .movement => b.movement
  | .casting | .striking | .chasing | .healing | .standing => 0

def Op.grants (k : Counter) : Op → Bool
  | .gain k' _ => k' == k
  | _ => false

/-- Procedures that do not hand out `k`. -/
def NoGain (k : Counter) (_ : CreatureId) (op : Op) : Prop := op.grants k = false

/-- No rule hands out `k` during a turn. `by decide` for a concrete rule set. -/
def RuleSet.NeverGrants (rs : RuleSet) (k : Counter) : Prop :=
  (∀ a ∈ rs.actions, ∀ i ∈ a.instructions, i.op.grants k = false) ∧
  (∀ r ∈ rs.reactions, ∀ i ∈ r.body, i.op.grants k = false)

instance (rs : RuleSet) (k : Counter) : Decidable (rs.NeverGrants k) :=
  inferInstanceAs (Decidable (_ ∧ _))

/-- Nothing but a gain adds to a counter. -/
theorem counter_keeps (k : Counter) (n : Nat) :
    Keeps (NoGain k) (fun c => c.budget.get k ≤ n) where
  pay p c h := by
    refine Nat.le_trans ?_ h
    cases k <;> simp [Creature.pay, TurnBudget.minus, TurnBudget.get]
  hp x c h := by rw [x.budget]; exact h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ k' _ _ _ _ _ ha h := by
    revert ha h; cases k <;> cases k' <;> simp [NoGain, Op.grants, Creature.owe, Creature.gain, TurnBudget.gain, TurnBudget.get]
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

theorem passTurn_reactive {j : CreatureId} (hc : s.creature? j = some c) (hd : s.passTurn.creature? j = some d) :
    d.reactive = c.reactive := by
  cases hn : s.nextTurn? with
  | none => rw [show s.passTurn = s by simp [State.passTurn, hn], hc] at hd; cases hd; rfl
  | some p => rw [passTurn_creature? hn, hc] at hd; cases hd; rfl

/-- Nothing makes a creature `reactive`. -/
theorem reactive_keeps : Keeps (fun _ _ => True) (fun c => c.reactive = false) where
  pay _ _ h := h
  hp x c h := by rw [(x.kin c).reactive]; exact h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ _ _ _ _ _ _ _ h := h
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

/-- Who joins has an empty budget. -/
theorem counter_arrives (k : Counter) (n : Nat) : Arrives (NoGain k) (fun c => c.budget.get k ≤ n) :=
  fun _ _ _ _ _ => by cases k <;> exact Nat.zero_le _

/-- Within a turn a counter only falls, if nothing hands it out: below what each creature
had after the price of the input. Who has just joined has none. -/
theorem counter_falls {k : Counter} (hu : Reacts rs (NoGain k)) {i : Input} (hr : s.Ready rs)
    (hs : step rs s i = .ok s') (hsame : s.SameTurn s') (hst : Starts rs s (NoGain k) i)
    (hp : Pending rs (NoGain k) s) :
    Pending rs (NoGain k) s' ∧ (∀ {j c d}, (s.paid rs i).creature? j = some c →
      s'.creature? j = some d → d.budget.get k ≤ c.budget.get k) ∧
      ∀ {j d}, s.roster.length ≤ j → s'.creature? j = some d → d.budget.get k = 0 := by
  refine ⟨step_pending hu hr hs hsame hst hp, ?_, ?_⟩
  case refine_2 =>
    intro j d hj hd
    have hl : (s.paid rs i).roster.length = s.roster.length := by
      unfold State.paid; repeat' split
      all_goals simp
    exact Nat.le_zero.mp ((step_keeps (counter_keeps k 0) hu hr hs hsame hst hp
      (.inr (counter_arrives k 0)) fun c hc => absurd (State.lt_of_creature hc) (hl ▸ Nat.not_lt.mpr hj)).1 d hd)
  intro j c d hc hd
  refine (step_keeps (counter_keeps k (c.budget.get k)) hu hr hs hsame hst hp
    (.inr (counter_arrives k _)) ?_).1 d hd
  intro c' hc'
  cases hc.symm.trans hc'; exact Nat.le_refl _

/-! ### Reactions -/

private theorem came_after {t : CreatureId} {s u v : State}
    (ho : u.order.Sublist v.order)
    (hc : u.round < v.round ∨ u.round = v.round ∧ u.turn ≤ v.turn)
    (h : TurnCame t s u) : TurnCame t s v := by
  obtain ⟨p, r, o, ⟨hso, hou, hp⟩, hlow, hhigh⟩ := h
  refine ⟨p, r, o, ⟨hso, hou.trans ho, hp⟩, hlow, ?_⟩
  omega

private theorem advance_budget {A : CreatureId → Op → Prop} {f : Bool → TurnBudget → Prop}
    (hk : Keeps A fun c => f c.reactive c.budget) (hu : Reacts rs A)
    (hf : ∀ b, f true b → f true { b with reactions := 1 }) {t : CreatureId} {u : State}
    (ho : s.order.Sublist u.order) (ht : s.SameTurn u)
    (hj : Settled A (fun c => f c.reactive c.budget) t u)
    (h : At t (fun c => f c.reactive c.budget) u) (hp : Pending rs A u) :
    (At t (fun c => f c.reactive c.budget) (StablePublic.advance rs u).state ∧
      Pending rs A (StablePublic.advance rs u).state) ∨ TurnCame t s (StablePublic.advance rs u).state := by
  let I := fun c : Creature => f c.reactive c.budget
  let Q := fun v : State => s.order.Sublist v.order ∧
    (s.round < v.round ∨ s.round = v.round ∧ s.turn ≤ v.turn) ∧
    ((At t I v ∧ Pending rs A v ∧ Settled A I t v) ∨ TurnCame t s v)
  have move : ∀ {v w : State}, LibraryStable.Walk v w → Q v →
      s.order.Sublist w.order ∧ (s.round < w.round ∨ s.round = w.round ∧ s.turn ≤ w.turn) := by
    intro v w hw hq
    exact ⟨hq.1.trans hw.order, by have := hq.2.1; have := hw.clock; omega⟩
  have finish : ∀ v fs, (∀ g ∈ fs, Pending rs A { v with stack := [g] }) → Q v →
      Q (unwind rs fs v) := by
    intro v fs hfs hq
    have hw := LibraryStable.Walk.ofGrows (unwind_grows (rs := rs) fs v)
      (LibraryStable.unwind_teams rs fs v)
    refine ⟨(move hw hq).1, (move hw hq).2, ?_⟩
    rcases hq.2.2 with hv | hbad
    · have hu' := unwind_keeps hk hu (fun g hg => hfs g hg g (by simp)) hv.2.2 hv.1
      exact .inl ⟨hu'.1, hu'.2, hv.2.2.grows hw.length⟩
    · exact .inr (came_after hw.order hw.clock hbad)
  have beginning : ∀ v p, Q v → Q (StablePublic.begin (StablePublic.select v p)) := by
    intro v p hq
    let b := StablePublic.select v p
    have hw := (LibraryStable.select_walk v p).trans
      (LibraryStable.Walk.ofSameBody (StablePublic.begin_same b))
    refine ⟨(move hw hq).1, (move hw hq).2, ?_⟩
    rcases hq.2.2 with hv | hbad
    · by_cases ha : t ∈ b.actorId?.toList
      · right
        have hid : b.actorId? = some t := by simpa using ha
        refine ⟨p, b.round, v.order, ⟨hq.1, hw.order, ?_⟩, ?_, ?_⟩
        · exact hid
        · have hl := StablePublic.select_later v p
          have hclock := hq.2.1
          unfold State.TurnBefore at hl
          exact by dsimp only [b, StablePublic.select] at *; omega
        · exact .inr ⟨rfl, Nat.le_refl _⟩
      · left
        refine ⟨?_, hv.2.1, hv.2.2.grows hw.length⟩
        intro d hd
        rw [begin_creature?, Option.map_eq_some_iff] at hd
        obtain ⟨c, hc, rfl⟩ := hd
        dsimp only
        split
        · rename_i hactive
          exact False.elim (ha hactive)
        · change f c.reactive c.renewed
          unfold Creature.renewed
          split
          · rename_i hr
            have hc' := hv.1 c hc
            change f c.reactive c.budget at hc'
            rw [hr] at hc' ⊢
            exact hf _ hc'
          · exact hv.1 c hc
    · exact .inr (came_after hw.order hw.clock hbad)
  have result : Q (StablePublic.advance rs u).state := by
    apply advance_invariant (P := Q) rs beginning
    · intro v p hv
      have hb := beginning v p hv
      exact finish _ _ (fun g hg => phaseFrames_pending hu hg hk.due _)
        hb
    · intro v hv
      let e := endTurn rs v v.heard
      have hp' : Pending rs A e := by
        intro g hg
        rcases List.mem_append.mp hg with hg | hg
        · obtain ⟨ctx, hg⟩ := mem_turnFrames hg
          exact spawn_pending hu hg v g (by simp)
        · obtain ⟨r, _, rfl, _⟩ := mem_windows.mp hg; trivial
      have he : Q e := by
        refine ⟨hv.1, hv.2.1, ?_⟩
        rcases hv.2.2 with h | h
        · exact .inl ⟨h.1, hp', h.2.2⟩
        · exact .inr h
      exact finish e e.stack (fun g hg _ hf => by cases List.mem_singleton.mp hf; exact hp' g hg) he
    · intro v hv
      have hw := LibraryStable.Walk.ofSameBody (StablePublic.endBoundary_same v)
      refine ⟨(move hw hv).1, (move hw hv).2, ?_⟩
      rcases hv.2.2 with h | h
      · left
        refine ⟨?_, h.2.1, h.2.2.grows hw.length⟩
        intro d hd
        unfold StablePublic.endBoundary at hd
        rw [State.mapEffects_creature?, Option.map_eq_some_iff] at hd
        obtain ⟨c, hc, rfl⟩ := hd
        exact h.1 c hc
      · exact .inr (came_after hw.order hw.clock h)
    · intro v w hv
      refine ⟨hv.1, hv.2.1, ?_⟩
      rcases hv.2.2 with h | h
      · exact .inl ⟨h.1, .of_idle rfl, h.2.2⟩
      · exact .inr h
    · exact ⟨ho, by unfold State.SameTurn at ht; omega, .inl ⟨h, hp, hj⟩⟩
  exact result.2.2.imp (fun h => ⟨h.1, h.2.1⟩) id

/-- A bound on some part of the budget of `t` that every input keeps lasts until a turn of `t` starts. `hf`: it survives a Reaction
for this turn, if `t` is `reactive`. -/
private theorem budget_kept {A : CreatureId → Op → Prop} {f : Bool → TurnBudget → Prop}
    (hk : Keeps A fun c => f c.reactive c.budget) (hu : Reacts rs A) (hf : ∀ b, f true b → f true { b with reactions := 1 })
    {i : Input} (hr : s.Ready rs)
    (hs : step rs s i = .ok s') (hst : Starts rs s A i) (hp : Pending rs A s) {t : CreatureId}
    (hj : Settled A (fun c => f c.reactive c.budget) t s) (h : At t (fun c => f c.reactive c.budget) (s.paid rs i)) :
    (At t (fun c => f c.reactive c.budget) s' ∧ Pending rs A s') ∨ TurnCame t s s' := by
  rcases step_kept hk hu hr hs hst hp hj h (fun _ _ _ _ _ _ _ _ _ _ h => by
      unfold Creature.recover; split <;> exact h) with h | ⟨u, rfl, h₁, h₂, ho, hl, _⟩
  · exact .inl h
  · exact advance_budget hk hu hf ho h₂ (hj.grows hl) h₁.1 h₁.2

/-- Nobody but whoever has a Reaction on every turn gets one back without a gain. -/
private theorem spent_keeps : Keeps (NoGain .reaction) (fun c => c.reactive = false → c.budget.reactions ≤ 0) where
  pay p c h hr := by
    have : c.budget.reactions ≤ 0 := h hr
    simp only [Creature.pay, TurnBudget.minus]; omega
  hp x c h hr := by rw [x.budget]; exact h ((x.kin c).reactive ▸ hr)
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ k' _ _ _ _ _ ha h := by
    revert ha h; cases k' <;> simp [NoGain, Op.grants, Creature.owe, Creature.gain, TurnBudget.gain]
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

private theorem spent_kept (hno : Reacts rs (NoGain .reaction)) {i : Input} (hr : s.Ready rs)
    (hs : step rs s i = .ok s') (hst : Starts rs s (NoGain .reaction) i)
    (hp : Pending rs (NoGain .reaction) s) {t : CreatureId}
    (h : At t (fun c => c.reactive = false → c.budget.reactions ≤ 0) s) :
    (At t (fun c => c.reactive = false → c.budget.reactions ≤ 0) s' ∧ Pending rs (NoGain .reaction) s') ∨ TurnCame t s s' :=
  budget_kept (f := fun q b => q = false → b.reactions ≤ 0) spent_keeps hno (fun _ _ h => absurd h (by decide)) hr hs hst hp
    (.inr fun _ _ _ _ _ _ => Nat.zero_le _) (At.paid spent_keeps h i)

/-- SRD "Reactions": a spent Reaction stays spent through any inputs until a turn of the
creature starts, also one that it is too hurt to use. Not of a creature that has one on every turn (`reaction_every_turn`). `t` may be
somebody who is not here yet: whoever joins has no Reaction before its first turn. -/
theorem spent_until_turn (hrs : rs.WF) (hno : rs.NeverGrants .reaction) {is : List Input}
    (hr : s.Ready rs) (hrun : run rs s is = .ok s') (hp : Pending rs (NoGain .reaction) s)
    {t : CreatureId} (h : At t (fun c => c.reactive = false → c.budget.reactions ≤ 0) s) :
    At t (fun c => c.reactive = false → c.budget.reactions ≤ 0) s' ∨ TurnCame t s s' := by
  induction is generalizing s with
  | nil => cases hrun; exact .inl h
  | cons i is ih =>
    obtain ⟨m, hm, hrun⟩ := run_cons_ok.mp hrun
    have hready := step_ready hrs hr hm
    have hlater := run_fuel hrs hready hrun
    have hfirst := step_fuel hrs hr hm
    have hord := (step_evolves hrs hr hm).order
    have hord' := (run_evolves hrs hready hrun).order
    rcases spent_kept (fun r hr i hi _ => hno.2 r hr i hi) hr hm
      (fun _ _ _ spec a _ hs _ i hi => hno.1 spec (List.mem_of_find?_eq_some hs) i hi) hp h with
      ⟨h₁, h₂⟩ | ⟨p, r, o, h₁, h₂, h₃⟩
    · refine (ih hready hrun h₂ h₁).imp id ?_
      rintro ⟨p, r, o, ho, h₄, h₅⟩
      refine ⟨p, r, o, ⟨hord.trans ho.1, ho.2⟩, ?_, h₅⟩
      unfold State.SameTurn State.TurnBefore at *; omega
    · refine .inr ⟨p, r, o, ⟨h₁.1, h₁.2.1.trans hord', h₁.2.2⟩, h₂, ?_⟩
      unfold State.SameTurn State.TurnBefore at *; omega

/-- Without a Reaction nothing is offered that costs one. -/
theorem spent_no_offer (hr : s.Ready rs) {t : CreatureId}
    (h : At t (·.budget.reactions ≤ 0) s) {spec : ReactionSpec} (hreact : 0 < spec.cost.budget.reactions)
    (ctx : Ctx) (rest : List Frame) : s.stack ≠ .offer t spec ctx :: rest := by
  intro hstack
  obtain ⟨_, _, _, hf, he, c, d, hc, hd⟩ := offered hr hstack
  have := reaction_spent hreact hf hc hd he
  have : c.budget.reactions ≤ 0 := h c hc
  omega

/-- Is it the id of a rule that costs a Reaction? The others are choices about one's own roll. -/
def RuleSet.isReaction (rs : RuleSet) (id : ReactionId) : Bool :=
  rs.reactions.any fun r => r.id == id && 0 < r.cost.budget.reactions

theorem isReaction_cost (hrs : rs.WF) {spec : ReactionSpec} (h : spec ∈ rs.reactions)
    (hi : rs.isReaction spec.id = true) : 0 < spec.cost.budget.reactions := by
  simp only [RuleSet.isReaction, List.any_eq_true, Bool.and_eq_true, beq_iff_eq, decide_eq_true_eq] at hi
  obtain ⟨r, hr, hid, hc⟩ := hi
  exact reaction_unique hrs hr h hid ▸ hc

/-- The Reactions left to the creatures whose sheet satisfies `K`. -/
def reactionsLeft (K : List Feature → Bool) (s : State) : Nat :=
  (s.roster.map fun c => if K c.features then c.budget.reactions else 0).sum

/-- An input that uses a reaction with an id in `p`. -/
def Input.uses (p : ReactionId → Bool) : Input → Bool
  | .react id _ => p id
  | _ => false

private theorem reactionsLeft_update (K : List Feature → Bool) {id : CreatureId}
    (hc : s.creature? id = some c) (f : Creature → Creature) :
    reactionsLeft K (s.updateCreature id f) + (if K c.features then c.budget.reactions else 0) =
      reactionsLeft K s + if K (f c).features then (f c).budget.reactions else 0 := by
  unfold reactionsLeft State.updateCreature State.creature? at *
  dsimp only
  generalize s.roster = l at *
  induction l generalizing id with
  | nil => simp at hc
  | cons a l ih =>
    cases id with
    | zero => simp at hc; subst hc; simp; omega
    | succ id =>
      have := ih (id := id) (by simpa using hc)
      simp only [List.modify_succ_cons, List.map_cons, List.sum_cons]; omega

private theorem sum_le {f : Creature → Nat} : ∀ {l m : List Creature},
    (∀ {j : Nat} {c d : Creature}, l[j]? = some c → m[j]? = some d → f d ≤ f c) →
    (∀ {j : Nat} {d : Creature}, l.length ≤ j → m[j]? = some d → f d = 0) →
    (m.map f).sum ≤ (l.map f).sum
  | _, [], _, _ => Nat.zero_le _
  | [], d :: m, _, h' => by
    have := sum_le (f := f) (l := []) (m := m) nofun fun {j d} _ hd =>
      h' (j := j + 1) (Nat.zero_le _) (by simpa using hd)
    have := h' (j := 0) (d := d) (Nat.le_refl _) rfl
    simp only [List.map_cons, List.sum_cons]; omega
  | c :: l, d :: m, h, h' => by
    have := sum_le (f := f) (l := l) (m := m) (fun {j c d} hc hd =>
      h (j := j + 1) (by simpa using hc) (by simpa using hd)) fun {j d} hj hd =>
      h' (j := j + 1) (by simp only [List.length_cons]; omega) (by simpa using hd)
    have := h (j := 0) (c := c) (d := d) rfl rfl
    simp only [List.map_cons, List.sum_cons]; omega

/-- One input: a counted reaction uses up a Reaction of somebody that `K` covers, and nothing
in the turn gives one back. -/
private theorem step_reactions (hrs : rs.WF) (hno : rs.NeverGrants .reaction)
    {K : List Feature → Bool} {p : ReactionId → Bool}
    (hp : ∀ spec ∈ rs.reactions, p spec.id = true → ∀ (s : State) r c,
      spec.requires.all (s.meets r c) = true → K c.features = true)
    (hcost : ∀ spec ∈ rs.reactions, p spec.id = true → 0 < spec.cost.budget.reactions)
    {i : Input} (hr : s.Ready rs) (hs : step rs s i = .ok s') (hsame : s.SameTurn s')
    (hpend : Pending rs (NoGain .reaction) s) :
    (i.uses p).toNat + reactionsLeft K s' ≤ reactionsLeft K s ∧ Pending rs (NoGain .reaction) s' := by
  obtain ⟨h₁, h₂, h₃⟩ := counter_falls (k := .reaction) (fun r hr i hi _ => hno.2 r hr i hi) hr hs hsame
    (fun _ _ _ spec a _ hs _ i hi => hno.1 spec (List.mem_of_find?_eq_some hs) i hi) hpend
  refine ⟨?_, h₁⟩
  have hev := step_evolves hrs hr hs
  -- After the price: the paid state has the same sheets, and at least one Reaction less.
  have hpaid : (i.uses p).toNat + reactionsLeft K (s.paid rs i) ≤ reactionsLeft K s ∧
      s.SameBody (s.paid rs i) := by
    have pay : ∀ {id c} (q : Cost), s.creature? id = some c →
        reactionsLeft K (s.updateCreature id (Creature.pay q)) +
          (if K c.features then c.budget.reactions - (c.pay q).budget.reactions else 0) =
            reactionsLeft K s := by
      intro id c q hc
      have := reactionsLeft_update K hc (Creature.pay q)
      have hf : (c.pay q).features = c.features := rfl
      have hle : (c.pay q).budget.reactions ≤ c.budget.reactions := Nat.sub_le ..
      rw [hf] at this; split at this <;> split <;> simp_all <;> omega
    have hsb := fun id (q : Cost) => s.updateCreature_same id (f := Creature.pay q) fun _ => rfl
    unfold State.paid; repeat' split
    · refine ⟨?_, hsb _ _⟩
      rename_i spec a _ _
      cases hc : s.creature? a with
      | none =>
        rw [State.updateCreature_out_of_range _ _ _ (by simpa [State.creature?] using hc)]
        simp [Input.uses]
      | some c => have := pay (spec.upfront ‹_›) hc; simp only [Input.uses, Bool.toNat_false]; omega
    · exact ⟨by simp [Input.uses], .refl s⟩
    · rename_i id _ _ r spec ctx rest hstack
      obtain ⟨hw, _, hmem, hf, he, c, d, hc, hd⟩ := offered hr hstack
      refine ⟨?_, hsb _ _⟩
      have hid : spec.id = id := by
        cases (step_ok_iff hw).mp hs with
        | react hole => rw [hstack] at hole; cases hole; rfl
        | roll hole => rw [hstack] at hole; cases hole
      have h₁ := pay spec.price hc
      simp only [Input.uses, ← hid]
      cases hpi : p spec.id with
      | false => simp only [Bool.toNat_false]; omega
      | true =>
        have h₂ := reaction_spent (hcost spec hmem hpi) hf hc hd he
        have := hp spec hmem hpi s r c (List.all_eq_true.mpr ((mayReact_iff hc hd).mp he).requires)
        rw [ite_eq_left this] at h₁
        simp only [Bool.toNat_true]; omega
    · rename_i h
      exfalso
      obtain ⟨_, hw, _, ha⟩ := hr.accepted hs
      cases ha with
      | react hole => exact h _ _ _ _ hole
      | roll hole hn ok =>
        revert hn ok; cases ‹Need› <;> simp [Need.reject]
        unfold need; repeat' split
        all_goals first
          | (simp; done)
          | (intro hn; rw [Option.bind_eq_some_iff] at hn
             obtain ⟨t, _, hn⟩ := hn
             repeat' split at hn
             all_goals cases hn)
    · refine ⟨?_, hsb _ _⟩
      rename_i spec r _ _ _
      cases hc : s.creature? r with
      | none =>
        rw [State.updateCreature_out_of_range _ _ _ (by simpa [State.creature?] using hc)]
        simp [Input.uses]
      | some c => have := pay (spec.upfront ‹_›) hc; simp only [Input.uses, Bool.toNat_false]; omega
    · exact ⟨by simp [Input.uses], .refl s⟩
    · refine ⟨?_, .refl s⟩
      cases i <;> simp_all [Input.uses]
  refine Nat.le_trans (Nat.add_le_add_left (sum_le ?_ fun {j d} hj hd => ?_) _) hpaid.1
  case refine_2 =>
    have : d.budget.reactions = 0 := h₃ (j := j) (hpaid.2.length ▸ hj) hd
    rw [this]; split <;> rfl
  intro j c d hc hd
  · obtain ⟨c₀, hc₀, hb⟩ := hpaid.2.back hc
    obtain ⟨d', hd', he⟩ := hev.creature hc₀
    cases hd'.symm.trans hd
    have hle : d.budget.reactions ≤ c.budget.reactions := h₂ hc hd
    have hf : d.features = c.features := by rw [he.features, ← hb]
    rw [hf]; split <;> omega

/-- The bound on any offered reactions in one turn: from any point where a command is due, the
uses of the reactions `p` are at most the Reactions left to those who may use them. -/
theorem reactions_bounded (hrs : rs.WF) (hno : rs.NeverGrants .reaction)
    {K : List Feature → Bool} {p : ReactionId → Bool}
    (hp : ∀ spec ∈ rs.reactions, p spec.id = true → ∀ (s : State) r c,
      spec.requires.all (s.meets r c) = true → K c.features = true)
    (hcost : ∀ spec ∈ rs.reactions, p spec.id = true → 0 < spec.cost.budget.reactions)
    {is : List Input} (hr : s.Ready rs) (hpend : Pending rs (NoGain .reaction) s)
    (hrun : run rs s is = .ok s') (hsame : s.SameTurn s') :
    is.countP (·.uses p) + reactionsLeft K s' ≤ reactionsLeft K s := by
  induction is generalizing s with
  | nil => cases hrun; simp
  | cons i is ih =>
    obtain ⟨m, hm, hrun⟩ := run_cons_ok.mp hrun
    have hready := step_ready hrs hr hm
    have hlater := run_fuel hrs hready hrun
    have hfirst := step_fuel hrs hr hm
    have h₁ : s.SameTurn m ∧ m.SameTurn s' := by
      unfold State.SameTurn State.TurnBefore at *; omega
    obtain ⟨k₁, k₂⟩ := step_reactions hrs hno hp hcost hr hm h₁.1 hpend
    have := ih hready k₂ hrun h₁.2
    rw [List.countP_cons]; cases h : Input.uses p i <;> simp [h] at k₁ ⊢ <;> omega

/-! ### Legendary actions -/

/-- No operation gives a legendary use back. -/
theorem legendary_keeps (n : Nat) : Keeps (fun _ _ => True) (fun c => c.budget.legendary ≤ n) where
  pay p c h := Nat.le_trans (Nat.sub_le ..) h
  hp x c h := by rw [x.budget]; exact h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ k _ _ _ _ _ _ h := by cases k <;> exact h
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

/-- What a sheet allows bounds what is left. -/
theorem legendary_max_keeps :
    Keeps (fun _ _ => True) (fun c => c.budget.legendary ≤ c.legendaryActions) where
  pay p c h := Nat.le_trans (Nat.sub_le ..) h
  hp x c h := by rw [x.budget, x.legendaryActions]; exact h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ h := h
  transform _ _ _ _ h := by unfold Creature.transform; split <;> exact h
  revert c h := by
    unfold Creature.revert; repeat' split
    all_goals exact h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ k _ _ _ _ _ _ h := by cases k <;> exact h
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

private theorem pending_any (hr : s.Ready rs) : Pending rs (fun _ _ => True) s := by
  intro f hf
  cases hr with
  | finished _ empty => rw [empty] at hf; cases hf
  | pending live =>
    cases f <;> simp only [implies_true]
    exact (live.frames _ hf).2.2.2.1

/-- The same said of a creature that is here: it stays one of those that have a Reaction for each round only. -/
theorem spent_until_own_turn (hrs : rs.WF) (hno : rs.NeverGrants .reaction) {is : List Input}
    (hr : s.Ready rs) (hrun : run rs s is = .ok s') (hp : Pending rs (NoGain .reaction) s)
    {t : CreatureId} (ht : t < s.roster.length) (h : At t (fun c => c.reactive = false ∧ c.budget.reactions ≤ 0) s) :
    At t (fun c => c.reactive = false ∧ c.budget.reactions ≤ 0) s' ∨ TurnCame t s s' := by
  have h₁ := run_lasts hrs reactive_keeps (fun _ _ _ _ _ => trivial) (fun hb h => by rw [← hb]; exact h) (fun _ _ _ _ _ => trivial) hr hrun
    (pending_any hr) (.inl ht) (fun c hc => (h c hc).1)
  exact (spent_until_turn hrs hno hr hrun hp fun c hc _ => (h c hc).2).imp (fun h₂ c hc => ⟨h₁ c hc, h₂ c hc (h₁ c hc)⟩) id

/-- The uses never exceed what the sheet says, in any battle, however long. -/
theorem legendary_bounded (hrs : rs.WF) {is : List Input} (hr : s.Ready rs)
    (hrun : run rs s is = .ok s') (h : ∀ c ∈ s.roster, c.budget.legendary ≤ c.legendaryActions) :
    ∀ c ∈ s'.roster, c.budget.legendary ≤ c.legendaryActions := by
  induction is generalizing s with
  | nil => cases hrun; exact h
  | cons i is ih =>
    obtain ⟨u, hu, hrun⟩ := run_cons_ok.mp hrun
    refine ih (step_ready hrs hr hu) hrun fun c hc => ?_
    obtain ⟨j, hj⟩ := List.mem_iff_getElem?.mp hc
    have hat : At j (fun c => c.budget.legendary ≤ c.legendaryActions) s := fun x hx =>
      h x (List.mem_of_getElem? hx)
    have hk := legendary_max_keeps
    have harr : Arrives (fun _ _ => True) (fun c : Creature => c.budget.legendary ≤ c.legendaryActions) :=
      fun _ _ _ _ _ => Nat.zero_le _
    rcases step_kept hk (fun _ _ _ _ _ => trivial) hr hu (fun _ _ _ _ _ _ _ _ _ _ => trivial)
      (pending_any hr) (.inr harr) (At.paid hk hat i)
      (fun _ _ _ _ _ _ _ _ _ _ h => by unfold Creature.recover; split <;> exact h) with h | ⟨v, rfl, h₁, _⟩
    · exact h.1 c hj
    · refine (advance_keeps hk (fun _ _ _ _ _ => trivial) ?_ ?_ (.inr harr) h₁.1 h₁.2).1 c hj
      · intro u h d hd
        rw [begin_creature?, Option.map_eq_some_iff] at hd
        obtain ⟨x, hx, rfl⟩ := hd
        dsimp only
        split
        · unfold Creature.renewed; split <;> exact Nat.le_refl _
        · unfold Creature.renewed; split <;> exact h x hx
      · intro u h d hd
        unfold StablePublic.endBoundary at hd
        rw [State.mapEffects_creature?, Option.map_eq_some_iff] at hd
        obtain ⟨x, hx, rfl⟩ := hd
        exact h x hx

/-- SRD "Legendary Actions": one is taken only when the creature is asked, at the end of another
creature's turn, and it costs at least one use. -/
theorem legend_accepted (hrs : rs.WF) (hr : s.Ready rs) {id : ActionId} {ts : List CreatureId} {fs : Facts}
    (hs : step rs s (.legend id ts fs) = .ok s') : ∃ r c d rest, s.stack = .window r :: rest ∧
      s.actorId? ≠ some r ∧ s.creature? r = some c ∧ c.life = .alive ∧
      (s.paid rs (.legend id ts fs)).creature? r = some d ∧ d.budget.legendary < c.budget.legendary := by
  obtain ⟨live, hw, _, ha⟩ := hr.accepted hs
  cases ha with
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]
  | @legend r c _ _ _ spec _ _ rest hole may hc hspec leg meets pays =>
    have hleg : 0 < spec.cost.budget.legendary := by simpa [ActionSpec.legendary] using leg
    have hreq := (hrs.1 spec (List.mem_of_find?_eq_some hspec)).2.2.2.2.2.1 hleg
    have hme := List.all_eq_true.mp meets _ hreq
    refine ⟨r, c, c.pay (spec.upfront fs), rest, hole, by simpa [State.meets] using hme, hc, ?_, ?_, ?_⟩
    · simp only [State.mayLegend, hc, Option.any_some, Bool.and_eq_true, beq_iff_eq] at may; exact may.1
    · simp only [State.paid, hspec, hole]; exact State.updateCreature_read hc _
    · have h₁ : (spec.price fs).budget.legendary ≤ c.budget.legendary := (canPay_iff.mp pays).legendary
      have h₂ : (c.pay (spec.upfront fs)).budget.legendary = c.budget.legendary - spec.cost.budget.legendary := by
        simp only [Creature.pay, TurnBudget.minus, ActionSpec.upfront]; split <;> rfl
      have h₃ : (spec.price fs).budget.legendary = spec.cost.budget.legendary := rfl
      omega

/-- A command never takes a legendary action: those are not for one's own turn. -/
theorem command_not_legendary (hrs : rs.WF) (hw : s.winner = none) {id : ActionId} {spec : ActionSpec}
    (hspec : rs.action? id = some spec) (hleg : 0 < spec.cost.budget.legendary) {ts : List CreatureId}
    {fs : Facts} (s' : State) : step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ ha _ hspec' meets =>
    cases hspec.symm.trans hspec'
    have := List.all_eq_true.mp meets _ ((hrs.1 spec (List.mem_of_find?_eq_some hspec)).2.2.2.2.2.1 hleg)
    simp [State.meets, ha] at this
  | roll hole => rename_i hn ok; revert ok; cases ‹Need› <;> simp [Need.reject]

/-- Is it a legendary action of `t`? -/
def State.legendBy (s : State) (t : CreatureId) : Input → Bool
  | .legend .. => match s.stack with | .window r :: _ => r == t | _ => false
  | _ => false

/-- How many legendary actions `t` takes in a run. -/
def legendsOf (rs : RuleSet) (t : CreatureId) : State → List Input → Nat
  | _, [] => 0
  | s, i :: is => (s.legendBy t i).toNat +
      match step rs s i with
      | .ok m => legendsOf rs t m is
      | .error _ => 0

/-- SRD "Legendary Actions": until a turn of its own starts, a creature takes at most as many as it has
uses left, over however many turns of others and whatever they do. -/
theorem legends_bounded (hrs : rs.WF) {is : List Input} (hr : s.Ready rs)
    (hrun : run rs s is = .ok s') {t : CreatureId} (hc : s.creature? t = some c) :
    legendsOf rs t s is ≤ c.budget.legendary ∨ TurnCame t s s' := by
  suffices ∀ n, c.budget.legendary ≤ n → legendsOf rs t s is ≤ n ∨ TurnCame t s s' from
    this _ (Nat.le_refl _)
  induction is generalizing s c with
  | nil => intro n _; exact .inl (Nat.zero_le _)
  | cons i is ih =>
    intro n hle
    obtain ⟨m, hm, hrun⟩ := run_cons_ok.mp hrun
    have hready := step_ready hrs hr hm
    have hlater := run_fuel hrs hready hrun
    have hfirst := step_fuel hrs hr hm
    have hord := (step_evolves hrs hr hm).order
    have hord' := (run_evolves hrs hready hrun).order
    obtain ⟨d, hd, _⟩ := (step_evolves hrs hr hm).creature hc
    -- What is left after the price, and whether this input was one of them.
    obtain ⟨k, hk, hat⟩ : ∃ k, k + (s.legendBy t i).toNat ≤ n ∧
        At t (fun c => c.budget.legendary ≤ k) (s.paid rs i) := by
      cases hb : s.legendBy t i with
      | false =>
        exact ⟨n, by simp, At.paid (legendary_keeps n) (fun x hx => by cases hc.symm.trans hx; exact hle) i⟩
      | true =>
        unfold State.legendBy at hb; split at hb
        · obtain ⟨r, x, y, rest, hst, _, hx, _, hy, hlt⟩ := legend_accepted hrs hr hm
          rw [hst] at hb
          have hrt : r = t := by simpa using hb
          subst hrt
          cases hc.symm.trans hx
          exact ⟨n - 1, by simp; omega, fun z hz => by cases hy.symm.trans hz; omega⟩
        · cases hb
    simp only [legendsOf, hm]
    rcases budget_kept (f := fun _ b => b.legendary ≤ k) (legendary_keeps k) (fun _ _ _ _ _ => trivial)
      (fun _ h => h) hr hm (fun _ _ _ _ _ _ _ _ _ _ => trivial) (pending_any hr) (.inl (State.lt_of_creature hc)) hat with
      ⟨h₁, _⟩ | ⟨p, r, o, h₁, h₂, h₃⟩
    · rcases ih hready hrun hd k (h₁ d hd) with h | ⟨p, r, o, ho, h₄, h₅⟩
      · exact .inl (by omega)
      · refine .inr ⟨p, r, o, ⟨hord.trans ho.1, ho.2⟩, ?_, h₅⟩
        unfold State.SameTurn State.TurnBefore at *; omega
    · refine .inr ⟨p, r, o, ⟨h₁.1, h₁.2.1.trans hord', h₁.2.2⟩, h₂, ?_⟩
      unfold State.SameTurn State.TurnBefore at *; omega

/-! ### Life -/

theorem State.lifeOf_down {j : CreatureId} : s.lifeOf j ≠ .alive ↔
    ∀ c, s.creature? j = some c → c.life ≠ .alive := by
  unfold lifeOf; cases s.creature? j <;> simp

/-- After an operation, nobody gets up in the same step. -/
theorem settle_body {m : State} {j : CreatureId} (hc : m.creature? j = some c) :
    ∃ d, (settle rs m).creature? j = some d ∧ (c.life ≠ .alive → d.life ≠ .alive) := by
  unfold settle; split
  · exact ⟨c, hc, fun h => h⟩
  · obtain ⟨d, hd, hb⟩ := (unwindTurn_grows (rs := rs) m).creature hc
    dsimp only; split
    · obtain ⟨e, he, hb'⟩ := (LibraryStable.advance_walk rs (unwindTurn rs m)).creature hd
      exact ⟨e, he, hb' ∘ hb⟩
    · exact ⟨d, hd, hb⟩

/-- If the operation that a procedure waits for leaves its target down in the target's own
turn, then the battle is over or the turn has passed once nothing waits any more. No
command reaches the target, so attacks it still had are lost. -/
theorem downed_loses_turn (hrs : rs.WF) (h : s.Ready rs) {ctx : Ctx} {i : Instr}
    {todo : List Instr} {rest : List Frame} {input : Input}
    (hstack : s.stack = .proc ctx (i :: todo) :: rest) (hturn : s.actorId? = some ctx.target)
    (hdown : (resolve rs s ctx i input (answerable rs s ctx)).1.lifeOf ctx.target ≠ .alive)
    (hs : step rs s input = .ok s') :
    s'.lifeOf ctx.target ≠ .alive ∧ (s'.winner = none → s'.stack = [] → s.TurnBefore s') := by
  have hbody : s'.lifeOf ctx.target ≠ .alive := by
    obtain ⟨live, _, _, ha⟩ := h.accepted hs
    have ht := (live.frames (.proc ctx (i :: todo)) (by simp [hstack])).2.1
    cases ha with
    | endTurn hole | use hole | react hole | decline hole | volley hole | legend hole | pass hole =>
      simp [hole] at hstack
    | @roll ctx' i' todo' rest' n _ hole _ _ =>
      cases hole.symm.trans hstack
      obtain ⟨_, _, hx⟩ := resolve_changed rs s ctx i input (answerable rs s ctx)
      have hc : (answer rs s (.proc ctx (i :: todo)) rest input).creature? ctx.target = some _ :=
        List.getElem?_eq_getElem (show _ < (resolve rs s ctx i input (answerable rs s ctx)).1.roster.length by
          rw [hx.length]; exact ht)
      obtain ⟨d, hd, hb⟩ := settle_body (rs := rs) hc
      intro hl; apply hdown
      have hc' : (resolve rs s ctx i input (answerable rs s ctx)).1.creature? ctx.target = some _ := hc
      simp only [State.lifeOf, hd, hc', Option.map_some, Option.getD_some] at hl ⊢
      exact Classical.byContradiction fun h => hb h hl
  refine ⟨hbody, fun hw hempty => ?_⟩
  rcases step_fuel hrs h hs with ⟨hst, _⟩ | ⟨hb, _⟩
  · exfalso
    have hcmd := step_ready hrs h hs
    cases hcmd with
    | finished over => rw [hw] at over; cases over
    | pending _ _ hole =>
      simp only [State.AtHole, hempty] at hole
      obtain ⟨j, e, ho, he, hl⟩ := State.aliveAt_iff.mp hole.2
      cases ho.symm.trans ((step_actor hrs h hs hst).trans hturn)
      exact hbody (by simp [State.lifeOf, he, hl])
  · exact hb

end Dnd
