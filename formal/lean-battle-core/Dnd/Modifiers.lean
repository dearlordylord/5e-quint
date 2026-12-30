import Dnd.Checks
import Dnd.Conditions

/-!
# Collected modifiers

`Contribution` is a commutative monoid. A creature's total is the sum over its
passive features, its active effects and its conditions. Each theorem is stated for an arbitrary list
of contributions, so it covers every combination of effects.
-/

namespace Dnd

/-! ## The monoid -/

instance : Add Modes := ⟨fun a b => { adv := a.adv + b.adv, dis := a.dis + b.dis }⟩
instance : Add Span := ⟨fun a b => { lo := a.lo + b.lo, width := a.width + b.width }⟩
instance {α : Type} [Add α] : Add (PerAbility α) :=
  ⟨fun a b => ⟨a.str + b.str, a.dex + b.dex, a.con + b.con, a.int + b.int, a.wis + b.wis,
    a.cha + b.cha⟩⟩

instance {α : Type} [Add α] : Add (PerSituation α) :=
  ⟨fun a b => ⟨a.near + b.near, a.far + b.far, a.fearSeen + b.fearSeen, a.veiled + b.veiled,
    a.allyNear + b.allyNear⟩⟩

instance : Add Strike := ⟨fun a b => { bonus := a.bonus + b.bonus, dice := a.dice + b.dice }⟩

instance : Add Contribution where
  add a b :=
    { attackModes := a.attackModes + b.attackModes
      attackBonus := a.attackBonus + b.attackBonus
      attackDice := a.attackDice + b.attackDice
      attackWhen := a.attackWhen + b.attackWhen
      defenseModes := a.defenseModes + b.defenseModes
      defenseWhen := a.defenseWhen + b.defenseWhen
      critNear := a.critNear + b.critNear
      noCrit := a.noCrit + b.noCrit
      acBonus := a.acBonus + b.acBonus
      saveModes := a.saveModes + b.saveModes
      magicModes := a.magicModes + b.magicModes
      magicProof := a.magicProof + b.magicProof
      saveBonus := a.saveBonus + b.saveBonus
      saveDice := a.saveDice + b.saveDice
      saveFails := a.saveFails + b.saveFails
      evades := a.evades + b.evades
      potent := a.potent + b.potent
      noHeal := a.noHeal + b.noHeal
      healMost := a.healMost + b.healMost
      noTempHp := a.noTempHp + b.noTempHp
      deathModes := a.deathModes + b.deathModes
      checkModes := a.checkModes + b.checkModes
      checkFear := a.checkFear + b.checkFear
      checkBonus := a.checkBonus + b.checkBonus
      checkDice := a.checkDice + b.checkDice
      strike := a.strike + b.strike }

def Contribution.sum (l : List Contribution) : Contribution := l.foldr (· + ·) {}

/-- SRD "They Don't Stack": counts above one change nothing. -/
def Modes.resolve (m : Modes) : RollMode :=
  combineRollModes (List.replicate m.adv .advantage ++ List.replicate m.dis .disadvantage)

/-- Its own numbers, subject to the declarative benefit requirements. -/
def EffectKind.ownContribution (k : EffectKind) (c : Creature) : Contribution :=
  if k.benefits c then k.contribution else {}

@[simp] theorem EffectKind.ownContribution_always (k : EffectKind) (c : Creature)
    (h : k.contributionRequires = []) : k.ownContribution c = k.contribution := by
  simp [EffectKind.ownContribution, EffectKind.benefits, h]

/-- What `k` adds to the rolls around `c`: its own contribution and that of its conditions. -/
def EffectKind.totalOn (k : EffectKind) (c : Creature) : Contribution :=
  k.ownContribution c + .sum ((k.tagsOn c).map (·.contribution))

/-- What one effect that lies on `c` adds: nothing of its own while a stronger casting of the same spell counts, but always what its
conditions do. -/
def EffectInstance.share (c : Creature) (e : EffectInstance) : Contribution :=
  (if c.heeds e then e.kind.ownContribution c else {}) + .sum ((e.kind.tagsOn c).map (·.contribution))

/-- What modifies `c` without any effect. -/
def RuleSet.ownContribution (rs : RuleSet) (c : Creature) : Contribution :=
  .sum (((rs.passivesOf c).map (·.contribution)) ++
    c.ownTags.map (·.contribution))

/-- Everything that modifies `c`. -/
def RuleSet.contribution (rs : RuleSet) (c : Creature) : Contribution :=
  rs.ownContribution c + .sum (c.effects.map (·.share c))

/-- SRD "Armor Class", "Only One Base AC": that of the sheet, or what an effect makes it, if that is better. -/
def Creature.baseArmor (c : Creature) : Int :=
  (c.effects.filterMap (·.kind.armorBase)).foldr (fun f n => max n (f.1 + (f.2.map c.mod).sum)) c.armorClass

/-- SRD "Armor Class": the base plus every bonus, or a number that it does not fall below. -/
def RuleSet.ac (rs : RuleSet) (c : Creature) : Int :=
  (c.effects.filterMap (·.kind.armorFloor)).foldr max (c.baseArmor + (rs.contribution c).acBonus)

/-- Nothing but bonuses changes its Armor Class. -/
def Creature.plainArmor (c : Creature) : Prop := ∀ e ∈ c.effects, e.kind.armorBase = none ∧ e.kind.armorFloor = none

theorem RuleSet.ac_plain (rs : RuleSet) {c : Creature} (h : c.plainArmor) :
    rs.ac c = c.armorClass + (rs.contribution c).acBonus := by
  have h₁ : c.effects.filterMap (·.kind.armorBase) = [] := List.filterMap_eq_nil_iff.mpr fun e he => (h e he).1
  have h₂ : c.effects.filterMap (·.kind.armorFloor) = [] := List.filterMap_eq_nil_iff.mpr fun e he => (h e he).2
  simp [RuleSet.ac, Creature.baseArmor, h₁, h₂]

/-! ## Laws -/

section Ext
variable (a b : Contribution)

@[simp] theorem Modes.add_adv (a b : Modes) : (a + b).adv = a.adv + b.adv := rfl
@[simp] theorem Modes.add_dis (a b : Modes) : (a + b).dis = a.dis + b.dis := rfl
@[simp] theorem Span.add_lo (a b : Span) : (a + b).lo = a.lo + b.lo := rfl
@[simp] theorem Span.add_width (a b : Span) : (a + b).width = a.width + b.width := rfl
@[simp] theorem Span.add_hi (a b : Span) : (a + b).hi = a.hi + b.hi := by simp [Span.hi]; omega
theorem Span.lo_le_hi (a : Span) : a.lo ≤ a.hi := by unfold Span.hi; omega
@[simp] theorem PerAbility.get_add {α : Type} [Add α] (p q : PerAbility α) (x : Ability) :
    (p + q).get x = p.get x + q.get x := by cases x <;> rfl
@[simp] theorem PerAbility.get_all {α : Type} (v : α) (x : Ability) :
    (PerAbility.all v).get x = v := by cases x <;> rfl

@[simp] theorem PerSituation.get_add {α : Type} [Add α] (p q : PerSituation α) (x : Situation) :
    (p + q).get x = p.get x + q.get x := by cases x <;> rfl
@[simp] theorem PerSituation.get_all {α : Type} (v : α) (x : Situation) :
    (PerSituation.all v).get x = v := by cases x <;> rfl

@[simp] theorem Contribution.add_attackWhen : (a + b).attackWhen = a.attackWhen + b.attackWhen := rfl
@[simp] theorem Contribution.add_defenseWhen :
    (a + b).defenseWhen = a.defenseWhen + b.defenseWhen := rfl
@[simp] theorem Contribution.add_critNear : (a + b).critNear = a.critNear + b.critNear := rfl
@[simp] theorem Contribution.add_saveFails : (a + b).saveFails = a.saveFails + b.saveFails := rfl
@[simp] theorem Contribution.add_checkModes : (a + b).checkModes = a.checkModes + b.checkModes := rfl
@[simp] theorem Contribution.add_checkFear : (a + b).checkFear = a.checkFear + b.checkFear := rfl
@[simp] theorem Contribution.add_checkBonus : (a + b).checkBonus = a.checkBonus + b.checkBonus := rfl
@[simp] theorem Contribution.add_checkDice : (a + b).checkDice = a.checkDice + b.checkDice := rfl
@[simp] theorem Contribution.add_attackModes : (a + b).attackModes = a.attackModes + b.attackModes := rfl
@[simp] theorem Contribution.add_attackBonus : (a + b).attackBonus = a.attackBonus + b.attackBonus := rfl
@[simp] theorem Contribution.add_attackDice : (a + b).attackDice = a.attackDice + b.attackDice := rfl
@[simp] theorem Contribution.add_defenseModes :
    (a + b).defenseModes = a.defenseModes + b.defenseModes := rfl
@[simp] theorem Contribution.add_acBonus : (a + b).acBonus = a.acBonus + b.acBonus := rfl
@[simp] theorem Contribution.add_saveModes : (a + b).saveModes = a.saveModes + b.saveModes := rfl
@[simp] theorem Contribution.add_magicModes : (a + b).magicModes = a.magicModes + b.magicModes := rfl
@[simp] theorem Contribution.add_magicProof : (a + b).magicProof = a.magicProof + b.magicProof := rfl
@[simp] theorem Contribution.add_evades : (a + b).evades = a.evades + b.evades := rfl
@[simp] theorem Contribution.add_potent : (a + b).potent = a.potent + b.potent := rfl
@[simp] theorem Contribution.add_noCrit : (a + b).noCrit = a.noCrit + b.noCrit := rfl
@[simp] theorem Contribution.add_noHeal : (a + b).noHeal = a.noHeal + b.noHeal := rfl
@[simp] theorem Contribution.add_noTempHp : (a + b).noTempHp = a.noTempHp + b.noTempHp := rfl
@[simp] theorem Contribution.add_deathModes : (a + b).deathModes = a.deathModes + b.deathModes := rfl
@[simp] theorem Contribution.add_healMost : (a + b).healMost = a.healMost + b.healMost := rfl
@[simp] theorem Contribution.add_saveBonus : (a + b).saveBonus = a.saveBonus + b.saveBonus := rfl
@[simp] theorem Contribution.add_saveDice : (a + b).saveDice = a.saveDice + b.saveDice := rfl
@[simp] theorem Contribution.add_strike : (a + b).strike = a.strike + b.strike := rfl
@[simp] theorem Strike.add_bonus (a b : Strike) : (a + b).bonus = a.bonus + b.bonus := rfl
@[simp] theorem Strike.add_dice (a b : Strike) : (a + b).dice = a.dice + b.dice := rfl

end Ext

theorem Modes.ext' {a b : Modes} (h₁ : a.adv = b.adv) (h₂ : a.dis = b.dis) : a = b := by
  cases a; cases b; simp_all

theorem Span.ext' {a b : Span} (h₁ : a.lo = b.lo) (h₂ : a.width = b.width) : a = b := by
  cases a; cases b; simp_all

theorem PerAbility.ext' {α : Type} {p q : PerAbility α} (h : ∀ x, p.get x = q.get x) : p = q := by
  have h₁ := h .str; have h₂ := h .dex; have h₃ := h .con
  have h₄ := h .int; have h₅ := h .wis; have h₆ := h .cha
  cases p; cases q; simp_all [PerAbility.get]

theorem PerSituation.ext' {α : Type} {p q : PerSituation α} (h : ∀ x, p.get x = q.get x) : p = q := by
  have h₁ := h .near; have h₂ := h .far; have h₃ := h .fearSeen; have h₄ := h .veiled
  have h₅ := h .allyNear
  cases p; cases q; simp_all [PerSituation.get]

theorem Contribution.ext' {a b : Contribution} (h₁ : a.attackModes = b.attackModes)
    (h₂ : a.attackBonus = b.attackBonus) (h₃ : a.attackDice = b.attackDice)
    (h₄ : a.defenseModes = b.defenseModes) (h₅ : a.acBonus = b.acBonus)
    (h₆ : a.saveModes = b.saveModes) (h₇ : a.saveBonus = b.saveBonus)
    (h₈ : a.saveDice = b.saveDice) (h₉ : a.strike = b.strike)
    (h₁₀ : a.attackWhen = b.attackWhen) (h₁₁ : a.defenseWhen = b.defenseWhen)
    (h₁₂ : a.critNear = b.critNear) (h₁₃ : a.saveFails = b.saveFails)
    (h₁₄ : a.checkModes = b.checkModes) (h₁₅ : a.checkFear = b.checkFear)
    (h₁₆ : a.checkBonus = b.checkBonus) (h₁₇ : a.checkDice = b.checkDice)
    (h₁₈ : a.magicModes = b.magicModes) (h₁₉ : a.magicProof = b.magicProof)
    (h₂₀ : a.evades = b.evades) (h₂₁ : a.potent = b.potent)
    (h₂₂ : a.noHeal = b.noHeal) (h₂₃ : a.healMost = b.healMost)
    (h₂₄ : a.noCrit = b.noCrit) (h₂₅ : a.noTempHp = b.noTempHp)
    (h₂₆ : a.deathModes = b.deathModes) : a = b := by
  cases a; cases b; simp_all

theorem Strike.ext' {a b : Strike} (h₁ : ∀ x, a.bonus.get x = b.bonus.get x)
    (h₂ : a.dice = b.dice) : a = b := by
  have := PerAbility.ext' h₁; cases a; cases b; simp_all

theorem Modes.add_comm (a b : Modes) : a + b = b + a :=
  Modes.ext' (Nat.add_comm ..) (Nat.add_comm ..)
theorem Modes.add_assoc (a b c : Modes) : a + b + c = a + (b + c) :=
  Modes.ext' (Nat.add_assoc ..) (Nat.add_assoc ..)
theorem Span.add_comm (a b : Span) : a + b = b + a :=
  Span.ext' (Int.add_comm ..) (Nat.add_comm ..)
theorem Span.add_assoc (a b c : Span) : a + b + c = a + (b + c) :=
  Span.ext' (Int.add_assoc ..) (Nat.add_assoc ..)
theorem Strike.add_comm (a b : Strike) : a + b = b + a :=
  Strike.ext' (fun _ => by simp [Int.add_comm]) (Span.add_comm ..)
theorem Strike.add_assoc (a b c : Strike) : a + b + c = a + (b + c) :=
  Strike.ext' (fun _ => by simp [Int.add_assoc]) (Span.add_assoc ..)
theorem Strike.zero_add (a : Strike) : ({} : Strike) + a = a :=
  Strike.ext' (fun x => by cases x <;> exact Int.zero_add _)
    (Span.ext' (Int.zero_add _) (Nat.zero_add _))

namespace Contribution

theorem add_comm (a b : Contribution) : a + b = b + a := by
  apply ext' <;> first
    | exact Modes.add_comm .. | exact Span.add_comm .. | exact Int.add_comm ..
    | exact Strike.add_comm .. | exact Nat.add_comm ..
    | exact PerAbility.ext' fun x => by simp [Modes.add_comm, Int.add_comm, Nat.add_comm]
    | exact PerSituation.ext' fun x => by simp [Modes.add_comm]

theorem add_assoc (a b c : Contribution) : a + b + c = a + (b + c) := by
  apply ext' <;> first
    | exact Modes.add_assoc .. | exact Span.add_assoc .. | exact Int.add_assoc ..
    | exact Strike.add_assoc .. | exact Nat.add_assoc ..
    | exact PerAbility.ext' fun x => by simp [Modes.add_assoc, Int.add_assoc, Nat.add_assoc]
    | exact PerSituation.ext' fun x => by simp [Modes.add_assoc]

theorem zero_add (a : Contribution) : ({} : Contribution) + a = a := by
  apply ext' <;> first
    | exact Modes.ext' (Nat.zero_add _) (Nat.zero_add _)
    | exact Span.ext' (Int.zero_add _) (Nat.zero_add _) | exact Int.zero_add _
    | exact Strike.zero_add _ | exact Nat.zero_add _
    | exact PerAbility.ext' fun x => by
        cases x <;> first
          | exact Modes.ext' (Nat.zero_add _) (Nat.zero_add _) | exact Int.zero_add _
          | exact Nat.zero_add _
    | exact PerSituation.ext' fun x => by
        cases x <;> exact Modes.ext' (Nat.zero_add _) (Nat.zero_add _)

@[simp] theorem sum_nil : sum [] = {} := rfl
@[simp] theorem sum_cons (a : Contribution) (l : List Contribution) : sum (a :: l) = a + sum l := rfl

/-- The order in which effects were gained does not matter. -/
theorem sum_perm {l m : List Contribution} (h : l.Perm m) : sum l = sum m := by
  induction h with
  | nil => rfl
  | cons a _ ih => simp [ih]
  | swap a b l => simp only [sum_cons, ← add_assoc, add_comm a b]
  | trans _ _ h k => exact h.trans k

theorem sum_acBonus (l : List Contribution) : (sum l).acBonus = (l.map (·.acBonus)).sum := by
  induction l with
  | nil => rfl
  | cons a l ih => simp [ih]

theorem sum_saveBonus (l : List Contribution) (x : Ability) :
    (sum l).saveBonus.get x = (l.map (·.saveBonus.get x)).sum := by
  induction l with
  | nil => cases x <;> rfl
  | cons a l ih => simp [ih]

theorem sum_append (l m : List Contribution) : sum (l ++ m) = sum l + sum m := by
  induction l with
  | nil => simp [zero_add]
  | cons a l ih => simp [ih, add_assoc]

end Contribution

/-! ## Advantage and Disadvantage from any number of sources -/

/-- A list of contributions grants Advantage through the projection `f` exactly
when one of them does. The same holds for Disadvantage. -/
theorem Contribution.sum_modes {f : Contribution → Modes} (h₀ : f {} = {})
    (hf : ∀ a b, f (a + b) = f a + f b) (l : List Contribution) :
    (0 < (f (sum l)).adv ↔ ∃ c ∈ l, 0 < (f c).adv) ∧
    (0 < (f (sum l)).dis ↔ ∃ c ∈ l, 0 < (f c).dis) := by
  induction l with
  | nil => simp [h₀]
  | cons a l ih =>
    simp only [sum_cons, hf, Modes.add_adv, Modes.add_dis, List.mem_cons, exists_eq_or_imp,
      ← ih.1, ← ih.2]
    omega

/-- SRD "Advantage/Disadvantage": either alone applies, both cancel, and the
number of sources does not matter. -/
theorem Modes.resolve_eq (m : Modes) :
    m.resolve = if 0 < m.adv ∧ m.dis = 0 then .advantage
      else if 0 < m.dis ∧ m.adv = 0 then .disadvantage else .normal := by
  unfold resolve
  split
  · rw [combineRollModes_eq_advantage_iff]; simp; omega
  · split
    · rw [combineRollModes_eq_disadvantage_iff]; simp; omega
    · cases h : combineRollModes _
      · rfl
      · rw [combineRollModes_eq_advantage_iff] at h; simp at h; omega
      · rw [combineRollModes_eq_disadvantage_iff] at h; simp at h; omega

/-- The mode of an attack roll. `m` is what the facts add (`Facts.modes`). -/
def RuleSet.attackMode (rs : RuleSet) (attacker defender : Creature) (m : Modes := {}) : RollMode :=
  ((rs.contribution attacker).attackModes + (rs.contribution defender).defenseModes + m).resolve

/-- What gives Advantage and Disadvantage on a save. -/
def RuleSet.saveTotals (rs : RuleSet) (c : Creature) (a : Ability) (magic : Bool) : Modes :=
  (rs.contribution c).saveModes.get a + if magic then (rs.contribution c).magicModes.get a else {}

/-- The mode of a saving throw. `magic`: against a spell or another magical effect. `more`: from auras. -/
def RuleSet.saveMode (rs : RuleSet) (c : Creature) (a : Ability) (magic : Bool := false) (more : Modes := {}) :
    RollMode :=
  (rs.saveTotals c a magic + more).resolve

/-- The mode of an ability check. `fear`: it sees what it is afraid of. `more`: from auras. -/
def RuleSet.checkMode (rs : RuleSet) (c : Creature) (a : Ability) (fear : Bool) (more : Modes := {}) : RollMode :=
  ((rs.contribution c).checkModes.get a + (if fear then (rs.contribution c).checkFear else {}) + more).resolve

/-- One attack roll, any contributions on both sides. -/
theorem attack_modes_combine (l m : List Contribution) :
    ((Contribution.sum l).attackModes + (Contribution.sum m).defenseModes).resolve =
      let adv := (∃ c ∈ l, 0 < c.attackModes.adv) ∨ ∃ c ∈ m, 0 < c.defenseModes.adv
      let dis := (∃ c ∈ l, 0 < c.attackModes.dis) ∨ ∃ c ∈ m, 0 < c.defenseModes.dis
      open Classical in
      if adv ∧ ¬ dis then .advantage else if dis ∧ ¬ adv then .disadvantage else .normal := by
  have hl := Contribution.sum_modes (f := (·.attackModes)) rfl (fun _ _ => rfl) l
  have hm := Contribution.sum_modes (f := (·.defenseModes)) rfl (fun _ _ => rfl) m
  simp only [Modes.resolve_eq, ← hl.1, ← hl.2, ← hm.1, ← hm.2, Modes.add_adv, Modes.add_dis]
  congr 1
  · simp; omega
  · congr 1; simp; omega

theorem save_modes_combine (l : List Contribution) (a : Ability) :
    ((Contribution.sum l).saveModes.get a).resolve =
      let adv := ∃ c ∈ l, 0 < (c.saveModes.get a).adv
      let dis := ∃ c ∈ l, 0 < (c.saveModes.get a).dis
      open Classical in
      if adv ∧ ¬ dis then .advantage else if dis ∧ ¬ adv then .disadvantage else .normal := by
  have hl := Contribution.sum_modes (f := (·.saveModes.get a)) (by cases a <;> rfl) (by simp) l
  simp only [Modes.resolve_eq, ← hl.1, ← hl.2]
  congr 1
  · simp
  · congr 1; simp

/-! ## A creature's total -/

theorem Creature.mem_counting {c : Creature} {e : EffectInstance} (h : e ∈ c.counting) : e ∈ c.effects := (List.mem_filter.mp h).1

/-- No spell lies on it twice, and nothing has lost what it hangs on. -/
structure Creature.once (c : Creature) : Prop where
  sole : ∀ e ∈ c.effects, ∀ f ∈ c.effects, f.kind.name = e.kind.name → e.kind.stacks = true ∨ f = e
  hung : ∀ e ∈ c.effects, e.kind.hangs c = true

theorem strongest_cons (n : EffectId) (e : EffectInstance) (es : List EffectInstance) : strongest n (e :: es) =
    if e.kind.name = n ∧ (strongest n es).all (·.kind.potency ≤ e.kind.potency) = true then some e else strongest n es := rfl

theorem strongest_isSome {n : EffectId} {es : List EffectInstance} {f : EffectInstance} (hf : f ∈ es) (hn : f.kind.name = n) :
    (strongest n es).isSome = true := by
  induction es with
  | nil => cases hf
  | cons a es ih =>
    rw [strongest_cons]; split
    · rfl
    · rename_i ha
      rcases List.mem_cons.mp hf with rfl | hf
      · cases hb : strongest n es with
        | none => rw [hb] at ha; simp [hn] at ha
        | some => rfl
      · exact ih hf

/-- What `strongest` finds has the name, is in the list, and nothing with that name is more potent. -/
theorem strongest_some {n : EffectId} {es : List EffectInstance} {e : EffectInstance} (h : strongest n es = some e) :
    e ∈ es ∧ e.kind.name = n ∧ ∀ f ∈ es, f.kind.name = n → f.kind.potency ≤ e.kind.potency := by
  induction es generalizing e with
  | nil => cases h
  | cons a es ih =>
    rw [strongest_cons] at h; split at h
    · rename_i ha
      cases h
      refine ⟨by simp, ha.1, fun f hf hn => ?_⟩
      rcases List.mem_cons.mp hf with rfl | hf
      · exact Nat.le_refl _
      · obtain ⟨b, hb⟩ := Option.isSome_iff_exists.mp (strongest_isSome hf hn)
        have hle := ha.2
        rw [hb] at hle
        exact Nat.le_trans ((ih hb).2.2 f hf hn) (by simpa using hle)
    · rename_i ha
      obtain ⟨h₁, h₂, h₃⟩ := ih h
      refine ⟨by simp [h₁], h₂, fun f hf hn => ?_⟩
      rcases List.mem_cons.mp hf with rfl | hf
      · rw [h] at ha; simp [hn] at ha; omega
      · exact h₃ f hf hn

/-- An effect that nothing else has the name of counts. -/
theorem Creature.counts {c : Creature} {e : EffectInstance} (he : e ∈ c.effects)
    (hh : e.kind.hangs c = true) (h : ∀ f ∈ c.effects, f.kind.name = e.kind.name → e.kind.stacks = true ∨ f = e) : e ∈ c.counting := by
  refine List.mem_filter.mpr ⟨he, ?_⟩
  obtain ⟨b, hb⟩ := Option.isSome_iff_exists.mp (strongest_isSome he rfl)
  obtain ⟨h₁, h₂, _⟩ := strongest_some hb
  rcases h b h₁ h₂ with h | h
  · simp [Creature.heeds, Creature.leads, hh, h]
  · simp [Creature.heeds, Creature.leads, hh, hb, h]

/-- What only one source can put there, such as Dodge or Reckless Attack, is no spell that several cast: it counts whenever it lies on the
creature, whatever else does. -/
theorem Creature.counts_always {c : Creature} {e : EffectInstance} (he : e ∈ c.effects) (hp : e.kind.perSource = false)
    (hd : e.kind.during = none) : e ∈ c.counting :=
  List.mem_filter.mpr ⟨he, by simp [Creature.heeds, Creature.leads, EffectKind.hangs, hp, hd]⟩

theorem Creature.once.heeds {c : Creature} (h : c.once) {e : EffectInstance} (he : e ∈ c.effects) : c.heeds e = true :=
  (List.mem_filter.mp (Creature.counts he (h.hung e he) (h.sole e he))).2

theorem Creature.counting_all {c : Creature} (h : c.once) : c.counting = c.effects :=
  List.filter_eq_self.mpr fun _ he => h.heeds he

/-- An effect that counts adds its eligible own numbers and all actual condition contributions. -/
theorem EffectInstance.share_all {c : Creature} {e : EffectInstance} (h : c.heeds e = true) : e.share c = e.kind.totalOn c := by
  simp [share, h, EffectKind.totalOn]

/-- SRD "Combining Spell Effects": of several castings of one spell exactly one counts, the most potent, or the newest of equally
potent ones. -/
theorem Creature.combined {c : Creature} {n : EffectId} (hs : ∀ e ∈ c.effects, e.kind.name = n → e.kind.stacks = false ∧ e.kind.perSource = true ∧ e.kind.hangs c = true) :
    c.counting.filter (·.kind.name == n) = c.effects.filter fun e => strongest n c.effects == some e := by
  rw [counting, List.filter_filter]
  refine List.filter_congr fun e he => ?_
  unfold heeds leads
  by_cases hn : e.kind.name = n
  · subst hn; have := hs e he rfl; simp [this.1, this.2]
  · have : ¬ strongest n c.effects = some e := fun h => hn (strongest_some h).2.1
    rw [beq_eq_false_iff_ne.mpr hn, beq_eq_false_iff_ne.mpr this]; rfl

/-- "The most recent effect applies if the castings are equally potent." -/
theorem newest_counts {e : EffectInstance} {es : List EffectInstance}
    (h : ∀ f ∈ es, f.kind.name = e.kind.name → f.kind.potency ≤ e.kind.potency) : strongest e.kind.name (e :: es) = some e := by
  rw [strongest_cons, ite_eq_left]
  refine ⟨rfl, ?_⟩
  cases hb : strongest e.kind.name es with
  | none => rfl
  | some b => simpa using h b (strongest_some hb).1 (strongest_some hb).2.1

namespace RuleSet
variable (rs : RuleSet)

theorem contribution_effects (c : Creature) :
    rs.contribution c = rs.ownContribution c + .sum (c.effects.map (·.share c)) := rfl

/-- In another order the same castings count. -/
def _root_.Dnd.Creature.SameLead (c : Creature) (es : List EffectInstance) : Prop :=
  ∀ e ∈ c.effects, Creature.leads { c with effects := es } e = c.leads e

/-- They do if no two castings of one spell are equally potent, or if of those that are the same one still comes first. So of several
castings the most potent counts, and of equally potent ones the newest, whatever the order of all the others. -/
theorem _root_.Dnd.Creature.sameLead {c : Creature} {es : List EffectInstance} (h : c.effects.Perm es)
    (ht : ∀ e ∈ c.effects, ∀ f ∈ c.effects, f.kind.name = e.kind.name → f.kind.potency = e.kind.potency →
      e.kind.stacks = true ∨ e.kind.perSource = false ∨ f = e ∨ strongest e.kind.name es = strongest e.kind.name c.effects) :
    c.SameLead es := by
  intro e he
  unfold Creature.leads; dsimp only
  cases hst : e.kind.stacks
  case true => rfl
  cases hps : e.kind.perSource
  case false => rfl
  obtain ⟨a, ha⟩ := Option.isSome_iff_exists.mp (strongest_isSome he rfl)
  obtain ⟨b, hb⟩ := Option.isSome_iff_exists.mp (strongest_isSome (h.mem_iff.mp he) rfl)
  obtain ⟨a₁, a₂, a₃⟩ := strongest_some ha
  obtain ⟨b₁, b₂, b₃⟩ := strongest_some hb
  have b₁ := h.mem_iff.mpr b₁
  have hab : b.kind.potency = a.kind.potency := Nat.le_antisymm (a₃ b b₁ b₂) (b₃ a (h.mem_iff.mp a₁) a₂)
  simp only [Bool.not_true, Bool.false_or, ha, hb]
  have key : (b = e ↔ a = e) := by
    constructor
    · intro hx; subst hx
      rcases ht b he a a₁ a₂ hab.symm with h | h | h | h
      · rw [hst] at h; cases h
      · rw [hps] at h; cases h
      · exact h
      · rw [hb, ha] at h; exact (Option.some.inj h).symm
    · intro hx; subst hx
      rcases ht a he b b₁ b₂ hab with h | h | h | h
      · rw [hst] at h; cases h
      · rw [hps] at h; cases h
      · exact h
      · rw [hb, ha] at h; exact Option.some.inj h
  rw [Bool.eq_iff_iff]; simpa using key

theorem _root_.Dnd.Creature.once.sameLead {c : Creature} {es : List EffectInstance} (ho : c.once) (h : c.effects.Perm es) : c.SameLead es :=
  Creature.sameLead h fun e he f hf hn _ => (ho.sole e he f hf hn).imp id (.inr ∘ .inl)

/-- "The most recent effect applies if the castings are equally potent": with the newest of the castings in front the order of what came
before it does not matter, of its older castings either. -/
theorem _root_.Dnd.Creature.newest_leads {c : Creature} {e : EffectInstance} {es es' : List EffectInstance} (hc : c.effects = e :: es)
    (h : es.Perm es') (hm : ∀ f ∈ es, f.kind.name = e.kind.name → f.kind.potency ≤ e.kind.potency)
    (ht : ∀ a ∈ es, ∀ b ∈ es, a.kind.name ≠ e.kind.name → b.kind.name = a.kind.name → b.kind.potency = a.kind.potency →
      a.kind.stacks = true ∨ a.kind.perSource = false ∨ b = a) : c.SameLead (e :: es') := by
  refine Creature.sameLead (hc ▸ h.cons e) fun a ha b hb hn hp => ?_
  by_cases hx : a.kind.name = e.kind.name
  · refine .inr (.inr (.inr ?_))
    rw [hx, hc, newest_counts hm, newest_counts fun f hf => hm f (h.mem_iff.mpr hf)]
  · rw [hc] at ha hb
    have ha := (List.mem_cons.mp ha).resolve_left fun h => hx (h ▸ rfl)
    have hb := (List.mem_cons.mp hb).resolve_left fun h => hx (hn ▸ h ▸ rfl)
    exact (ht a ha b hb hx hn hp).imp id (.imp id .inl)

/-- The order in which effects were gained does not matter, as long as the same castings count and their benefit requirements stay unchanged. -/
theorem contribution_perm {c : Creature} {es : List EffectInstance} (h : c.effects.Perm es) (ho : c.SameLead es)
    (hb : ∀ e ∈ c.effects, e.kind.ownContribution { c with effects := es } = e.kind.ownContribution c) :
    rs.contribution { c with effects := es } = rs.contribution c := by
  have hh : ∀ k : EffectKind, k.hangs { c with effects := es } = k.hangs c := fun k => by simp only [EffectKind.hangs, h.any_eq]
  have ha : Creature.admits { c with effects := es } = c.admits := by
    funext t; simp only [Creature.admits, h.any_eq]
  have hl : Creature.like { c with effects := es } = c.like := by
    have hh : ∀ t, Creature.has { c with effects := es } t = c.has t := fun t => by
      rw [Bool.eq_iff_iff]
      simp only [Creature.has, Creature.tags, List.contains_iff_mem, List.mem_append, List.mem_flatMap,
        EffectKind.tagsOn, EffectKind.live, hh, ha, h.mem_iff, Creature.ownTags]
    funext x; cases x <;> simp only [Creature.like, hh, ha, h.any_eq, (h.filter _).length_eq]
  have hp : rs.passivesOf { c with effects := es } = rs.passivesOf c := by simp only [RuleSet.passivesOf, hl]
  have : ∀ e ∈ es, e.share { c with effects := es } = e.share c := fun e he => by
    have hd : Creature.heeds { c with effects := es } e = c.heeds e := by
      unfold Creature.heeds; rw [ho e (h.mem_iff.mpr he), hh]
    unfold EffectInstance.share; rw [hd, hb e (h.mem_iff.mpr he)]
    simp only [EffectKind.tagsOn, EffectKind.live, hh, ha]
  simp only [contribution_effects, ownContribution, hp, Creature.ownTags, ha]
  rw [Contribution.sum_perm (h.map _), List.map_congr_left this]

/-- Merging rule sets in another order gives every creature the same total. -/
theorem contribution_passives_perm {rs' : RuleSet} (h : rs.passives.Perm rs'.passives)
    (c : Creature) : rs.contribution c = rs'.contribution c := by
  simp only [contribution_effects, ownContribution, Contribution.sum_append,
    RuleSet.passivesOf, Contribution.sum_perm ((h.filter _).map _)]

theorem _root_.Dnd.tags_ac (l : List ConditionTag) : (Contribution.sum (l.map (·.contribution))).acBonus = 0 := by
  induction l with
  | nil => rfl
  | cons t l ih => simp only [List.map_cons, Contribution.sum_cons, Contribution.add_acBonus, ih]; cases t <;> rfl

theorem _root_.Dnd.sum_heeded (l : List EffectInstance) (p : EffectInstance → Bool) (f : EffectInstance → Int) :
    (l.map fun e => if p e then f e else 0).sum = ((l.filter p).map f).sum := by
  induction l with
  | nil => rfl
  | cons e l ih => cases h : p e <;> simp [h, ih]

theorem _root_.Dnd.EffectInstance.share_ac (c : Creature) (e : EffectInstance) :
    (e.share c).acBonus = if c.heeds e then (e.kind.ownContribution c).acBonus else 0 := by
  unfold EffectInstance.share; rw [Contribution.add_acBonus, tags_ac]; split <;> simp

/-- Conditions never touch Armor Class. -/
theorem _root_.Dnd.EffectKind.totalOn_ac (k : EffectKind) (c : Creature) :
    (k.totalOn c).acBonus = (k.ownContribution c).acBonus := by
  simp [EffectKind.totalOn, tags_ac]

/-- Armor Class is the base plus the sum of all bonuses, in any order. -/
theorem ac_eq_sum (c : Creature) (ha : c.plainArmor) :
    rs.ac c = c.armorClass
      + ((rs.passivesOf c).map (·.contribution.acBonus)).sum
      + (c.counting.map (fun e => (e.kind.ownContribution c).acBonus)).sum := by
  have : (Contribution.sum (c.ownTags.map (·.contribution))).acBonus = 0 := tags_ac _
  simp only [rs.ac_plain ha, contribution_effects, ownContribution, Contribution.sum_append,
    Contribution.add_acBonus, this, Contribution.sum_acBonus,
    List.map_map, Function.comp_def, Int.add_assoc, EffectInstance.share_ac, Int.zero_add, Creature.counting, sum_heeded]

theorem ac_perm {c : Creature} {es : List EffectInstance} (h : c.effects.Perm es) (ho : c.SameLead es)
    (hb : ∀ e ∈ c.effects, e.kind.ownContribution { c with effects := es } = e.kind.ownContribution c) :
    rs.ac { c with effects := es } = rs.ac c := by
  have hm : Creature.mod { c with effects := es } = c.mod := by
    funext a; simp only [Creature.mod, Creature.score]
    congr 1
    exact (h.symm.map _).foldr_eq' (fun x _ y _ z => by omega) _
  simp only [ac, Creature.baseArmor, contribution_perm rs h ho hb, hm]
  rw [(h.symm.filterMap _).foldr_eq' (fun x _ y _ z => by omega) (_ : Int),
    (h.symm.filterMap _).foldr_eq' (fun x _ y _ z => by omega) (_ : Int)]

/-- Whatever the contributions say, a natural 1 misses and a natural 20 crits. -/
theorem natural_one_misses {face : D20} (h : face.val = 1) (attackerBonus : Int) (d : Creature) :
    attackOutcome face attackerBonus (rs.ac d) = .miss := attackOutcome_natural_one h _ _

theorem natural_twenty_crits {face : D20} (h : face.val = 20) (attackerBonus : Int)
    (d : Creature) : attackOutcome face attackerBonus (rs.ac d) = .critical :=
  attackOutcome_natural_twenty h _ _

end RuleSet

end Dnd
