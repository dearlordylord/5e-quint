import Dnd.Module

/-! # Bane (spell) -/

namespace Dnd.Bane

/-- On the sheet of a caster who has Bane prepared. -/
def feature : Feature := ⟨100⟩

/-- SRD "Bane": subtract 1d4 from attack rolls and saving throws, while the
caster concentrates, up to 1 minute (ten rounds). -/
def effect : EffectKind where
  id := ⟨100⟩
  contribution := { attackDice := Span.minus 1 4, saveDice := Span.minus 1 4 }
  expiry := .startOfSource 10
  concentration := true
  perSource := true

/-- SRD "Bane": a Charisma save against the caster's spell save DC. The caster is
a Cleric, so the spellcasting ability is Wisdom. -/
def saveStep : Instr := { op := .saveRoll .cha (.spell .wis) }

def curseStep : Instr := { op := .applyEffect effect .target, guard := .notSaved }

/-- SRD "Bane": an action and a level 1 spell slot, up to three creatures. -/
def action : ActionSpec where
  id := ⟨100⟩
  magic := .spell 1
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot1, 1) }
  targeting := .creatures 3
  concentration := true
  body := [saveStep, curseStep]

def module : Module where
  rules := { actions := [action], effects := [effect] }
  verbs := [("bane", .action action.id)]
  grants := [("bane", Creature.learn feature (some (.spellSlot1, 2)))]

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d x : Creature} {e : EffectInstance}
  {first : D20} {second : Option D20}

/-! ## Casting -/

theorem casting_price (h : c.lacks action.cost = none) :
    (c.pay action.cost).budget.actions + 1 = c.budget.actions ∧
      (c.pay action.cost).uses .spellSlot1 + 1 = c.uses .spellSlot1 :=
  ⟨(pay_exact h).1, (pay_exact h).2.2.2.2.2 _ _ rfl⟩

theorem up_to_three_targets (a : CreatureId) (ts : List CreatureId) :
    action.targeting.resolve a ts = .ok ts ↔ ts ≠ [] ∧ ts.length ≤ 3 ∧ ts.Nodup := by
  simp only [action, Targeting.resolve]
  split <;> simp_all

/-- Each target is asked for a Charisma save, with whatever modes and extra dice
are in effect on it. -/
theorem asks_charisma_save (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (ht : d.life ≠ .dead) :
    need rs s ctx saveStep =
      some (.d20 (rs.saveMode d .cha ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target .cha)) (rs.contribution d).saveDice) := by
  exact need_save hc hd rfl ht

private theorem curse_needs_nothing (s : State) (ctx : Ctx) : need rs s ctx curseStep = none := by
  unfold need curseStep; split <;> simp

/-! ## The penalty, among any other effects -/

/-- The extra-dice totals admitted with Bane are exactly an otherwise admitted
total minus one d4. -/
theorem admitted_minus_d4 (y : Span) (n : Int) :
    ((y + Span.minus 1 4).lo ≤ n ∧ n ≤ (y + Span.minus 1 4).hi) ↔
      ∃ r q : Int, y.lo ≤ r ∧ r ≤ y.hi ∧ 1 ≤ q ∧ q ≤ 4 ∧ n = r - q := by
  have hw := y.lo_le_hi
  have hlo : (Span.minus 1 4).lo = -4 := rfl
  have hhi : (Span.minus 1 4).hi = -1 := rfl
  simp only [Span.add_lo, Span.add_hi, hlo, hhi]
  constructor
  · intro h
    exact ⟨n + max 1 (y.lo - n), max 1 (y.lo - n), by omega, by omega, by omega, by omega,
      by omega⟩
  · rintro ⟨r, q, _, _, _, _, rfl⟩; omega

/-! ## Concentration and duration -/

/-- When the caster's concentration ends, for whatever reason, no creature keeps
this caster's Bane. `endConcentration` of any rule runs `dropConcentration`. -/
theorem ends_on_all_targets {caster j : CreatureId}
    (h : (s.dropConcentration caster).creature? j = some x) :
    ∀ e ∈ x.effects, e.kind = effect → e.source ≠ caster :=
  fun e he hk => dropConcentration_clears h e he (by rw [hk]; rfl)

/-- A fresh casting survives nine starts of the caster's turn and ends at the
tenth. -/
theorem lasts_ten_rounds (a : CreatureId) :
    let fresh : EffectInstance := { kind := effect, source := a, turnsLeft := effect.expiry.turns }
    tickAll (List.replicate 9 (a, .starts)) [fresh] = [{ fresh with turnsLeft := 1 }] ∧
      tickAll (List.replicate 10 (a, .starts)) [fresh] = [] := by
  simp [tickAll, tick, effect, Expiry.turns, List.replicate]

/-! ## Interaction with a +1d4 effect

A local stand-in for Bless: only the dice matter here. -/

def testBoon : EffectKind where
  id := ⟨109⟩
  contribution := { attackDice := Span.plus 1 4, saveDice := Span.plus 1 4 }
  expiry := .never

/-- With both, the admitted totals are exactly: the other dice, plus one d4, minus
one d4. They do not cancel to nothing. -/
theorem admitted_plus_and_minus (y : Span) (n : Int) :
    ((y + Span.plus 1 4 + Span.minus 1 4).lo ≤ n ∧ n ≤ (y + Span.plus 1 4 + Span.minus 1 4).hi) ↔
      ∃ r p q : Int, y.lo ≤ r ∧ r ≤ y.hi ∧ 1 ≤ p ∧ p ≤ 4 ∧ 1 ≤ q ∧ q ≤ 4 ∧ n = r + p - q := by
  have hw := y.lo_le_hi
  have h₁ : (Span.minus 1 4).lo = -4 := rfl
  have h₂ : (Span.minus 1 4).hi = -1 := rfl
  have h₃ : (Span.plus 1 4).lo = 1 := rfl
  have h₄ : (Span.plus 1 4).hi = 4 := rfl
  simp only [Span.add_lo, Span.add_hi, h₁, h₂, h₃, h₄]
  constructor
  · intro h
    obtain ⟨r, hr₁, hr₂, hr₃, hr₄⟩ :
        ∃ r, y.lo ≤ r ∧ r ≤ y.hi ∧ -3 ≤ n - r ∧ n - r ≤ 3 :=
      ⟨max y.lo (min y.hi n), by omega, by omega, by omega, by omega⟩
    exact ⟨r, max 1 (1 + (n - r)), max 1 (1 + (n - r)) - (n - r), hr₁, hr₂, by omega, by omega,
      by omega, by omega, by omega⟩
  · rintro ⟨r, p, q, _, _, _, _, _, _, rfl⟩; omega

end Dnd.Bane
