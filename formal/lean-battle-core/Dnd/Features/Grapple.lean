import Dnd.Features.Basic

/-! # Unarmed Strike: Grapple and Shove. Escaping -/

namespace Dnd.Grapple

/-- "It chooses which": a Strength or a Dexterity saving throw. -/
def resist : List Test := [.save .str, .save .dex]

/-- SRD "Grappling": the Grappled condition, until the target escapes "with a Strength (Athletics) or
Dexterity (Acrobatics) check against the grapple's escape DC", 8 + Strength modifier + Proficiency
Bonus. "The condition also ends if the grappler has the Incapacitated condition." -/
def grappled : EffectKind where
  id := ⟨360⟩
  conditions := [.grappled]
  escape := some { ways := [.check .str (some .athletics), .check .dex (some .acrobatics)], dc := .ability .str }
  expiry := .never
  tethered := true
  -- Nothing in the SRD lets a second grapple end the first, so each grappler has its own.
  perSource := true

/-- What a Grapple or a Shove does: a save against 8 + Strength modifier + Proficiency Bonus. -/
def hold (effect : EffectKind) : List Instr :=
  [{ op := .test .target resist (.dc (.ability .str)) }, { op := .applyEffect effect .target, guard := .notSaved }]

/-- An option of an Unarmed Strike, which is an attack of the Attack action. "Only if the target is no
more than one size larger than you". -/
def strike (id : Nat) (effect : EffectKind) : ActionSpec where
  id := ⟨id⟩
  magic := .mundane
  cost := { budget := { actions := 1 } }
  targeting := .creatures 1 (others := true)
  largerBy := some 1
  body := { op := .gain .attack .extraAttacks } :: hold effect

/-- The same with an attack that is owed. -/
def strikeAgain (id : Nat) (effect : EffectKind) : ActionSpec :=
  { strike id effect with cost := { budget := { attacksLeft := 1 } }, body := hold effect }

/-- An action to end one grapple, whoever holds: of several the one that the caller means (`Fact.meant`), or the newest. A success ends
that one and no other, because the check is against "the grapple's escape DC". The same record with `.restrained` serves a spell or
a web, whose effect says how one gets out. -/
def escape (id : Nat) (tag : ConditionTag) : ActionSpec where
  id := ⟨id⟩
  magic := .mundane
  requires := [.escapable tag]
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .escape tag }, { op := .endEffect (.condition tag) .source, guard := .saved }]

/-- "The grappler can release the target at any time (no action required)." -/
def release : ActionSpec where
  id := ⟨366⟩
  magic := .mundane
  cost := { budget := { extras := 1 } }
  targeting := .creatures 1 (others := true)
  targetRequires := [.has .grappled]
  body := [{ op := .deed (.release (.condition .grappled)) }]

/-- "The condition also ends if the distance between the Grappled target and the grappler exceeds the grapple's range." Where they are
only the caller knows: it says so with this, as soon as something has moved them apart. No creature does anything. If several hold the
target the caller names those that do not any more. -/
def tornAway : ActionSpec where
  id := ⟨367⟩
  magic := .mundane
  cost := { budget := { extras := 1 } }
  targeting := .creatures 1
  targetRequires := [.has .grappled]
  body := [{ op := .deed (.part (.condition .grappled)) }]

def module : Module where
  rules :=
    -- SRD "Shove" also has a push of 5 feet, which is for the caller.
    { actions := [strike 360 grappled, strikeAgain 361 grappled, strike 362 prone, strikeAgain 363 prone,
        escape 364 .grappled, escape 365 .restrained, release, tornAway]
      effects := [grappled] }
  verbs := [("grapple", .action ⟨360⟩), ("grapple-again", .action ⟨361⟩), ("shove-prone", .action ⟨362⟩),
    ("shove-prone-again", .action ⟨363⟩), ("escape", .action ⟨364⟩), ("break-free", .action ⟨365⟩),
    ("release", .action release.id), ("torn-away", .action tornAway.id)]

/-- The total to beat has to be rolled first. -/
example : ¬ ActionSpec.WF { escape 364 .grappled with body := [{ op := .test .target resist .lastTest }] } := by
  decide

/-! ## The other attacks of the action are still owed -/

variable {rs : RuleSet} {s : State} {c d : Creature}

/-- As for the Attack action with a weapon (`ExtraAttack.attack_owes`). -/
theorem strike_owes {id : Nat} {effect : EffectKind} {a t : CreatureId} (h : Commands rs s a c)
    (hspec : rs.action? ⟨id⟩ = some (strike id effect)) (hact : 0 < c.budget.actions)
    (hne : a ≠ t) (hd : s.creature? t = some d)
    (ht : d.life ≠ .dead) {fs : Facts}
    (hfree : ∀ e ∈ c.effects, ∀ x ∈ e.kind.barsOn c, ((strike id effect).price fs).takes x = false) (hfs : fs.reaches t = true)
    (hsuit : s.suits a (strike id effect) fs t = true) :
    ∃ s' c', step rs s (.command (.use ⟨id⟩ [t] fs)) = .ok s' ∧
      s'.stack = [.proc { source := a, target := t, facts := (strike id effect).told fs } (hold effect)] ∧
      s'.creature? a = some c' ∧ c'.features = c.features ∧ c'.marks = c.marks ∧
      c'.budget.attacksLeft = c.budget.attacksLeft + rs.extraAttacks c ∧
      c'.budget.actions = c.budget.actions - 1 := by
  let ctx : Ctx := { source := a, target := t, facts := (strike id effect).told fs }
  let auto : List Instr := [{ op := .gain .attack .extraAttacks }]
  have hv : carryOut rs ctx auto (s.charge a (strike id effect) fs) = s.updateCreature a fun c =>
      ((c.pay ((strike id effect).price fs)).gain .attack (rs.extraAttacks c)).owe none := by
    rw [State.charge_plain s a rfl]
    exact (exec_gain (rs := rs) (ctx := ctx) ..).trans (State.updateCreature_twice ..)
  have hc' := (congrArg (·.creature? a) hv).trans (State.updateCreature_read h.sheet _)
  have hd' := (congrArg (·.creature? t) hv).trans ((State.updateCreature_ne _ _ _ hne.symm).trans hd)
  have hpay : c.lacks ((strike id effect).price fs) = none := canPay_iff.mpr
    { free := hfree, actions := hact }
  refine ⟨_, _, act_asks (spec := strike id effect) h hspec rfl hpay (t := t)
    (by simp [strike, Targeting.resolve, hne])
    (by simp [State.badTarget, hd, admits_living ht, strike, Targeting.places, hfs])
    (by simpa using hsuit) ⟨rfl, rfl, rfl⟩
    (auto := auto) rfl (by decide) ?_, rfl, hc', rfl, rfl, rfl, rfl⟩
  have hway : ∃ w, Trial.way ⟨t, resist, (DcSource.ability .str).eval ((c.pay ((strike id effect).price fs)).gain
      .attack (rs.extraAttacks c)) 0, none, {}⟩ fs = some w := by
    refine Option.isSome_iff_exists.mp ?_
    unfold Trial.way; simp [resist]
  obtain ⟨w, hw⟩ := hway
  have hc'' : (carryOut rs ctx auto (s.charge a (strike id effect) fs)).creature? ctx.source = _ := hc'
  have hd'' : (carryOut rs ctx auto (s.charge a (strike id effect) fs)).creature? ctx.target = _ := hd'
  change (need rs (carryOut rs ctx auto _) ctx _).isSome = true
  simp only [need, hc'', hd'', RuleSet.holds, Bool.true_eq_false, ht, State.trial, Option.map_some,
    Option.bind_some, Against.value]
  have hw' : Trial.way ⟨ctx.target, resist, (DcSource.ability .str).eval (((c.pay ((strike id effect).price fs)).gain
      .attack (rs.extraAttacks c)).owe none) ctx.damage, none, {}⟩ ctx.facts = some w := hw
  rw [hw']; simp [ht]

end Dnd.Grapple
