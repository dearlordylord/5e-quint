import Dnd.Conditions

/-!
# Well-formed rule sets

`RuleSet.WF` is the only obligation on a rule author, and `by decide` settles it.
Every global theorem assumes it and nothing else about the rules.
-/

namespace Dnd

instance (s : Sheet) : Decidable s.WF :=
  decidable_of_iff (0 < s.hp ∧ s.hp ≤ s.maxHp ∧ 1 ≤ s.weapon.diceSides)
    ⟨fun ⟨h₁, h₂, h₃⟩ => ⟨h₁, h₂, h₃⟩, fun ⟨h₁, h₂, h₃⟩ => ⟨h₁, h₂, h₃⟩⟩

instance (c : Creature) : Decidable c.WF :=
  decidable_of_iff
    (1 ≤ c.level ∧ 0 < c.maxHp ∧ c.hp ≤ c.maxHp ∧ (c.life = .alive ↔ 0 < c.hp) ∧
      1 ≤ c.weapon.diceSides ∧ c.natural.all (decide ·.WF) = true)
    ⟨fun ⟨h₁, h₂, h₃, h₄, h₅, h₆⟩ => ⟨h₁, h₂, h₃, h₄, h₅, by intro o ho; simpa [ho] using h₆⟩,
      fun ⟨h₁, h₂, h₃, h₄, h₅, h₆⟩ => ⟨h₁, h₂, h₃, h₄, h₅, by
        cases hn : c.natural with
        | none => rfl
        | some o => simpa using h₆ o hn⟩⟩

/-! Prices and gains have a rank: resource, action, Bonus Action, the rest. A rule
may only hand out counters of a lower rank than it costs, so no chain of rules can
feed itself. -/

def Counter.rank : Counter → Nat
  | .action => 3
  | .bonusAction => 2
  | .reaction | .attack | .movement => 1
  -- Nothing can give them.
  | .casting | .striking | .chasing | .healing | .standing => 5

/-- 0 means the price is nothing. -/
def Cost.rank (p : Cost) : Nat :=
  if 0 < (p.resource.map (·.2)).getD 0 then 4
  else if 0 < p.budget.actions + p.budget.legendary then 3
  else if 0 < p.budget.bonusActions then 2
  else if p.halfSpeed || 0 < p.budget.reactions + p.budget.attacksLeft + p.budget.movement + p.budget.extras then 1
  else 0

/-- Some total is possible. -/
def DiceSource.WF : DiceSource → Bool
  | .weapon => true
  | .dice _ sides => 1 ≤ sides
  | .byLevel steps => steps.all (1 ≤ ·.2.2)

/-- A creature that a rule may bring in: well-formed, up, and without resources, because those
could pay for another one. -/
def Creature.summonable (c : Creature) : Bool := decide (c.WF ∧ c.life = .alive ∧ c.resources = [])

/-- The dice of an operation have a possible total, and its creature or shape is one. -/
def Op.diceWF : Op → Bool
  | .summon sheet bond => sheet.summonable && bond.expiry == .never && bond.endsOn == []
  | .damage packets _ => packets != [] && packets.all (·.dice.WF)
  | .heal dice .. | .gainTempHp dice .. => dice.WF
  | .transform s => decide s.WF
  | .exchange r n r' m _ => r'.value * m ≤ r.value * n
  | .test _ ways _ => ways != []
  | _ => true

def Op.gainsBelow (rank : Nat) : Op → Bool
  | .gain counter _ => counter.rank < rank
  | .summon .. => 4 ≤ rank
  | _ => true

/-! What fires a trigger may be answered, and an answer may fire triggers again. Triggers have levels,
and a consequence that costs nothing only does what fires triggers below its own. So no chain of
free consequences feeds itself. -/

def Trigger.level : Trigger → Nat
  | .saveFailed | .checkFailed | .healed => 0
  | .damaged | .wouldTake | .wouldDrop | .dropped => 1
  | .attackHit | .attackMissed | .struck | .casts => 2
  | .announced _ | .turnStarts | .turnEnds => 3

/-- Does it take Hit Points? -/
def Deed.hurts : Deed → Bool
  | .slay | .split _ | .suffer => true
  | _ => false

/-- Can it end an effect of this kind? -/
def Deed.frees (k : EffectKind) : Deed → Bool
  | .release which | .part which => which.picks k
  | .detach ks => ks.contains k.id
  | .dispel _ => !k.lingers
  | _ => false

/-- Does it heal? -/
def Deed.mends : Deed → Bool
  | .leech | .restore | .share => true
  | _ => false

def Deed.level : Deed → Nat
  | .slay | .split _ | .suffer => 2
  | .announce _ => 4
  | _ => 0

/-- 0 for an operation that fires nothing, else one above the highest trigger that it can fire. -/
def Op.level : Op → Nat
  | .saveRoll .. | .test .. | .escape _ | .unravel .. | .heal .. => 1
  | .damage .. | .saveDamage .. | .land _ | .sink | .fall => 2
  | .attackRoll _ | .aftermath => 3
  | .deathSave => 4
  | .deed d => d.level
  | _ => 0

/-- The interpreter asks for these by itself, when a turn starts (`startFrames`) or after a failed
save (`Instr.later`). No rule contains them. -/
def Op.due : Op → Bool
  | .deathSave | .recharge _ | .land _ | .sink | .fall | .drink => true
  | _ => false

/-- Guards, `half` and `saveDamage` only look at rolls already asked for. The
theorems do not need this. It rejects a rule that could never do what it says. -/
def wellScoped (attack save shared cancel : Bool) (tested : Bool := false) : List Instr → Bool
  | [] => true
  | i :: is =>
    (match i.guard with
      | .always | .target _ | .if_ _ | .rolled .. => true
      | .hit | .miss | .hitUpTo _ => attack
      | .saved | .notSaved | .failedBy _ => save) &&
    (match i.op with
      | .damage _ true => save || i.guard == .miss
      | .saveDamage .. | .land _ => shared
      | .cancel => cancel
      | .test _ _ .lastTest => tested
      | op => !op.due) &&
    wellScoped (attack || match i.op with | .attackRoll _ => true | _ => false)
      (save || match i.op with | .saveRoll .. | .saveDamage .. | .test .. | .escape _ | .unravel .. | .adjust .raise .. | .deed (.settle _) => true | _ => false)
      (shared && match i.op with | .damage .. | .saveDamage .. | .land _ => false | _ => true) cancel
      (match i.op with | .test .. => true | _ => false) is

def Targeting.max : Targeting → Nat
  | .self => 1
  | .creatures n .. => n

/-- Creatures that an operation may bring in. -/
def Op.arrivals : Op → Nat
  | .summon .. => 1
  | _ => 0

def bodyWF (rank : Nat) (body : List Instr) (shared cancel : Bool := false) : Prop :=
  (∀ i ∈ body, i.op.diceWF = true ∧ i.op.gainsBelow rank = true) ∧
    wellScoped false false shared cancel false body = true

/-- Source setup is one passive, independent ongoing spell effect. -/
def ActionSpec.sourceWF (a : ActionSpec) : Prop :=
  match a.sourceEffect with
  | none => True
  | some k => a.magic.casts = true ∧ k.conditions = [] ∧ k.bars = [] ∧
    k.lingers = false ∧ k.during = none ∧ k.pins = [] ∧ k.tethered = false ∧ k.clinging = false ∧
    (k.concentration = true → a.concentration = true)

instance (a : ActionSpec) : Decidable a.sourceWF := by
  unfold ActionSpec.sourceWF
  split <;> infer_instance

/-- A price, and gains of a lower rank only. -/
def ActionSpec.WF (a : ActionSpec) : Prop :=
  0 < a.cost.rank ∧ 0 < a.targeting.max ∧ bodyWF a.cost.rank a.body (a.shared != []) ∧
    a.shared.all (·.dice.WF) = true ∧
    -- Casting costs something even if the spell is countered and its slot is kept.
    (a.magic.casts = true → 0 < Cost.rank { a.cost with resource := none }) ∧
    -- Nobody takes a legendary action in its own turn.
    (0 < a.cost.budget.legendary → .othersTurn ∈ a.requires) ∧ a.sourceWF

/-- Is it paid for? If not, it is a consequence or a free choice. -/
def ReactionSpec.paid (r : ReactionSpec) : Bool := !r.forced && 0 < r.cost.rank

/-- What an alteration needs to have something to alter. -/
def Alteration.fits : Alteration → Trigger → Bool
  | .addPackets _, .attackHit | .retype _, .attackHit | .remaster _, .attackHit | .halveBlow, .attackHit | .succeed, .saveFailed | .hit, .attackMissed
  | .spare, .wouldDrop => true
  | _, _ => false

def Aim.isEach : Aim → Bool
  | .each _ => true
  | _ => false

/-- Only a consequence, or an answer with a price, is about several creatures, and only then is there a roll for all
of them. -/
def ReactionSpec.aimWF (r : ReactionSpec) : Bool :=
  (match r.aim with
  | .each _ => (r.forced || r.paid && r.onBehalf.isNone) && r.shared.all (·.dice.WF)
  | _ => r.shared.isEmpty) &&
  r.responseTargeting.all (fun chosen =>
    !r.forced && !r.compulsory &&
    (match r.aim with | .each (.told _) => true | _ => false) &&
    (match chosen.targeting with | .creatures n _ _ repeats => decide (0 < n) && !repeats | _ => false) &&
    r.most.all (fun n => decide (chosen.targeting.max ≤ n)))

/-- An answer costs a Reaction, unless it is a forced consequence or it is about somebody's own roll:
the one who attacks may answer its hit, and the one who fails a save the failure. Without any price
its body must hand out no counters and stay below the level of its trigger. -/
def ReactionSpec.WF (r : ReactionSpec) : Prop :=
  bodyWF (if r.forced || r.aim.isEach then 0 else r.cost.rank) r.body (r.shared != []) (r.trigger = .casts) ∧
    (r.paid = false → ∀ i ∈ r.body, i.op.level ≤ r.trigger.level) ∧
    (r.forced = true ∨ 0 < r.cost.budget.reactions ∨ r.role = .source ∨ r.trigger = .saveFailed ∨
      r.trigger = .checkFailed ∨ r.trigger = .wouldDrop ∨ r.compulsory = true) ∧
    (r.forced = true → r.alters = []) ∧ r.alters.all (·.fits r.trigger) = true ∧ r.aimWF = true

def appliedEffects (body : List Instr) : List EffectKind :=
  body.filterMap fun i => match i.op with | .applyEffect k _ | .summon _ k => some k | _ => none

/-- SRD "Concentration", "Another Concentration Effect": only an action that ends the actor's
earlier Concentration may start another. An answer has no such flag, so it ends the earlier one in its body, before it applies
anything. -/
def concentrationWF (rs : RuleSet) : Prop :=
  (∀ a ∈ rs.actions, ∀ k ∈ appliedEffects a.instructions, k.concentration = true → a.concentration = true) ∧
  (∀ r ∈ rs.reactions, ∀ k ∈ appliedEffects r.body, k.concentration = true →
    ∃ i ∈ r.body.takeWhile (fun i => (appliedEffects [i]).isEmpty), i.op = .endConcentration .source)

instance (rs : RuleSet) : Decidable (concentrationWF rs) := inferInstanceAs (Decidable (_ ∧ _))

/-- Could it keep somebody from acting? -/
def EffectKind.mayIncapacitate (k : EffectKind) : Bool :=
  Counter.incapacitated.all
    (k.bars ++ (k.conditions.flatMap (·.all)).flatMap (·.bars)).contains

/-- Not so: what may end the turn of a creature before it can use it, and new shapes. -/
def Op.steady : Op → Bool
  | .summon .. | .dismiss | .endConcentration _ | .transform _ | .revert _ => false
  | .applyEffect k _ => !k.mayIncapacitate
  | _ => true

/-- What must happen at the start of a turn removes nobody, so whoever's turn it is can use it.
The interpreter does not look for the next creature a second time. What is about several creatures waits for its roll, and
after that it does look. -/
def startsWF (rs : RuleSet) : Prop :=
  ∀ r ∈ rs.reactions, r.trigger = .turnStarts → r.forced = true → r.aim.isEach = false → ∀ i ∈ r.body, i.op.steady = true

instance (rs : RuleSet) : Decidable (startsWF rs) := inferInstanceAs (Decidable (∀ _ ∈ _, _))

/-- The rule author's obligation. Discharge it with `by decide`. -/
def RuleSet.WF (rs : RuleSet) : Prop :=
  (∀ a ∈ rs.actions, a.WF) ∧ (∀ r ∈ rs.reactions, r.WF) ∧
  (rs.actions.map (·.id)).Nodup ∧ (rs.reactions.map (·.id)).Nodup ∧
  (rs.known.map (·.id)).Nodup ∧
  (∀ a ∈ rs.actions, ∀ k ∈ appliedEffects a.instructions, k ∈ rs.known) ∧
  (∀ r ∈ rs.reactions, ∀ k ∈ appliedEffects r.body, k ∈ rs.known) ∧ concentrationWF rs ∧
  startsWF rs

/-! A linear duplicate check: the seen ids are the bits of one number, which the
kernel handles with its big-number primitives. -/

def nodupBits {α : Type} (num : α → Nat) (seen : Nat) : List α → Bool
  | [] => true
  | x :: xs => !seen.testBit (num x) && nodupBits num (seen ||| (1 <<< num x)) xs

theorem nodupBits_spec {α : Type} (num : α → Nat) (xs : List α) (seen : Nat)
    (h : nodupBits num seen xs = true) : xs.Nodup ∧ ∀ x ∈ xs, seen.testBit (num x) = false := by
  induction xs generalizing seen with
  | nil => simp
  | cons x xs ih =>
    simp only [nodupBits, Bool.and_eq_true, Bool.not_eq_true'] at h
    obtain ⟨hnd, hs⟩ := ih _ h.2
    have hbit : ∀ y ∈ xs, seen.testBit (num y) = false ∧ num y ≠ num x := by
      intro y hy
      have := hs y hy
      simp only [Nat.testBit_or, Bool.or_eq_false_iff, Nat.one_shiftLeft, Nat.testBit_two_pow,
        decide_eq_false_iff_not] at this
      exact ⟨this.1, fun e => this.2 e.symm⟩
    refine ⟨List.nodup_cons.mpr ⟨fun hx => (hbit x hx).2 rfl, hnd⟩, ?_⟩
    intro y hy
    rcases List.mem_cons.mp hy with rfl | hy
    · exact h.1
    · exact (hbit y hy).1

class HasNum (α : Type) where
  num : α → Nat
  inj : ∀ {x y : α}, num x = num y → x = y
instance : HasNum ActionId := ⟨ActionId.id, by rintro ⟨_⟩ ⟨_⟩ rfl; rfl⟩
instance : HasNum ReactionId := ⟨ReactionId.id, by rintro ⟨_⟩ ⟨_⟩ rfl; rfl⟩
instance : HasNum EffectId := ⟨EffectId.id, by rintro ⟨_⟩ ⟨_⟩ rfl; rfl⟩

theorem nodupBits_sound {α : Type} [HasNum α] {xs : List α}
    (h : nodupBits HasNum.num 0 xs = true) : xs.Nodup :=
  (nodupBits_spec _ xs 0 h).1

private theorem nodupBits_complete {α : Type} [HasNum α] (xs : List α) (seen : Nat) (h : xs.Nodup)
    (hs : ∀ x ∈ xs, seen.testBit (HasNum.num x) = false) : nodupBits HasNum.num seen xs = true := by
  induction xs generalizing seen with
  | nil => rfl
  | cons x xs ih =>
    obtain ⟨hx, h⟩ := List.nodup_cons.mp h
    simp only [nodupBits, Bool.and_eq_true, Bool.not_eq_true']
    refine ⟨hs x (by simp), ih _ h fun y hy => ?_⟩
    simp only [Nat.testBit_or, Bool.or_eq_false_iff, Nat.one_shiftLeft, Nat.testBit_two_pow, decide_eq_false_iff_not]
    exact ⟨hs y (by simp [hy]), fun e => hx (HasNum.inj e ▸ hy)⟩

/-- Ids are compared in one pass, not each with each other. -/
instance (priority := high) decidableNodup {α : Type} [HasNum α] (xs : List α) : Decidable xs.Nodup :=
  decidable_of_iff (nodupBits HasNum.num 0 xs = true) ⟨nodupBits_sound, fun h => nodupBits_complete xs 0 h (by simp)⟩

instance (rank : Nat) (body : List Instr) (shared cancel : Bool) :
    Decidable (bodyWF rank body shared cancel) :=
  inferInstanceAs (Decidable (_ ∧ _))
instance (a : ActionSpec) : Decidable a.WF := inferInstanceAs (Decidable (_ ∧ _))
instance (r : ReactionSpec) : Decidable r.WF := inferInstanceAs (Decidable (_ ∧ _))
instance (rs : RuleSet) : Decidable rs.WF := inferInstanceAs (Decidable (_ ∧ _))

end Dnd
