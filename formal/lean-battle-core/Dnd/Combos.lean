import Dnd.Registry

/-!
# Features together, over all registered rules

Each theorem names features of different files. None needs the interpreter: the parts come from
the feature files and `Dnd.Library`.
-/

namespace Dnd.Combos

variable {s s' : State} {ctx : Ctx} {c d : Creature}

/-! ## Bless, Bane, Reckless Attack and Dodge on one attack roll -/

/-- One Bless and one Bane together move the extra dice of an attack roll by 3 less to 3 more. -/
theorem blessed_and_baned {bless bane : EffectInstance} (h₁ : c.Bears bless) (k₁ : bless.kind = Bless.effect)
    (h₂ : (c.without bless).Bears bane) (k₂ : bane.kind = Bane.effect) :
    (allRules.contribution c).attackDice.lo = (allRules.contribution ((c.without bless).without bane)).attackDice.lo - 3 ∧
      (allRules.contribution c).attackDice.hi = (allRules.contribution ((c.without bless).without bane)).attackDice.hi + 3 := by
  rw [contribution_erase h₁ (by rw [k₁]; rfl) (passives_without (by rw [k₁]; rfl) (by rw [k₁]; rfl) (by rw [k₁]; decide +kernel) h₁)
      (fun x _ => h₁.benefits_without (by rw [k₁]; rfl) (by rw [k₁]; rfl) (by rw [k₁]; rfl) (by rw [k₁]; rfl) x.kind),
    contribution_erase h₂ (by rw [k₂]; rfl) (passives_without (by rw [k₂]; rfl) (by rw [k₂]; rfl) (by rw [k₂]; decide +kernel) h₂)
      (fun x _ => h₂.benefits_without (by rw [k₂]; rfl) (by rw [k₂]; rfl) (by rw [k₂]; rfl) (by rw [k₂]; rfl) x.kind), k₁, k₂]
  simp only [Contribution.add_attackDice, Span.add_lo, Span.add_hi]
  have : ∀ x y, (Bless.effect.totalOn x).attackDice.lo = 1 ∧ (Bless.effect.totalOn x).attackDice.hi = 4 ∧
    (Bane.effect.totalOn y).attackDice.lo = -4 ∧ (Bane.effect.totalOn y).attackDice.hi = -1 :=
    fun _ _ => ⟨rfl, rfl, rfl, rfl⟩
  have := this c (c.without bless)
  omega

/-- A blessed and baned attacker that attacks recklessly against a dodger makes one plain
d20 roll. The extra dice are whatever it has from elsewhere, plus 1d4, minus 1d4: 3 less to
3 more. -/
theorem four_on_one_roll {bless bane reckless dodge : EffectInstance} {via : AttackVia}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hl : c.life = .alive) (ht : d.life ≠ .dead)
    (h₁ : c.Bears bless) (k₁ : bless.kind = Bless.effect)
    (h₂ : (c.without bless).Bears bane) (k₂ : bane.kind = Bane.effect)
    (h₃ : reckless ∈ c.effects) (k₃ : reckless.kind = Reckless.effect)
    (h₄ : dodge ∈ d.effects) (k₄ : dodge.kind = Dodge.effect) (hbenefits : Dodge.benefits d = true) :
    let rest := (allRules.contribution ((c.without bless).without bane)).attackDice
    ∃ x : Span, need allRules s ctx { op := .attackRoll via } = some (.d20 .normal x) ∧
      x.lo = rest.lo - 3 ∧ x.hi = rest.hi + 3 := by
  intro rest
  have hm : allRules.hitMode s ctx c d via = .normal := by
    unfold RuleSet.hitMode; split
    · rfl
    · exact Reckless.reckless_vs_dodger h₃ k₃ h₄ k₄ hbenefits
  exact ⟨_, by rw [need_attack hc hd hl ht, hm], blessed_and_baned h₁ k₁ h₂ k₂⟩

/-- "If two Clerics cast Bless on the same target, that target gains the spell's benefit only once; the target doesn't receive two bonus
dice": a casting that does not count adds nothing at all to any roll. Two such castings lie there in `h`, and `second_casting` says which of
them counts. -/
theorem blessed_once {old : EffectInstance} (h : old ∈ c.effects) (hk : old.kind = Bless.effect) (hl : c.leads old = false)
    (hfree : ∀ f ∈ c.effects, f.kind.during ≠ some old.kind.id) :
    allRules.contribution c = allRules.contribution (c.without old) :=
  (contribution_outshone h hl hfree (by rw [hk]; rfl) (by rw [hk]; rfl)
    (passives_apart (by rw [hk]; rfl) (by rw [hk]; rfl) (by rw [hk]; decide +kernel) h hfree)
    (by rw [hk]; rfl) (by rw [hk]; rfl)).symm

/-- So with two Blesses the four of them still make one plain d20 roll with 3 less to 3 more. `rest` is what it has without all three spells. -/
theorem five_on_one_roll {old bless bane reckless dodge : EffectInstance} {via : AttackVia}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hl : c.life = .alive) (ht : d.life ≠ .dead)
    (h₀ : old ∈ c.effects) (k₀ : old.kind = Bless.effect) (hold : c.leads old = false)
    (hfree : ∀ f ∈ c.effects, f.kind.during ≠ some old.kind.id)
    (h₁ : (c.without old).Bears bless) (k₁ : bless.kind = Bless.effect)
    (h₂ : ((c.without old).without bless).Bears bane) (k₂ : bane.kind = Bane.effect)
    (h₃ : reckless ∈ c.effects) (k₃ : reckless.kind = Reckless.effect)
    (h₄ : dodge ∈ d.effects) (k₄ : dodge.kind = Dodge.effect) (hbenefits : Dodge.benefits d = true) :
    let rest := (allRules.contribution (((c.without old).without bless).without bane)).attackDice
    ∃ x : Span, need allRules s ctx { op := .attackRoll via } = some (.d20 .normal x) ∧
      x.lo = rest.lo - 3 ∧ x.hi = rest.hi + 3 := by
  intro rest
  have hm : allRules.hitMode s ctx c d via = .normal := by
    unfold RuleSet.hitMode; split
    · rfl
    · exact Reckless.reckless_vs_dodger h₃ k₃ h₄ k₄ hbenefits
  refine ⟨_, by rw [need_attack hc hd hl ht, hm], ?_⟩
  rw [blessed_once h₀ k₀ hold hfree]
  exact blessed_and_baned h₁ k₁ h₂ k₂

/-! ## Rage, Temporary Hit Points and Concentration -/

/-- A weapon hit of `full` on a raging creature that concentrates, with no other damage in it:
half of it is taken. Temporary Hit Points absorb that first, and the Concentration save is against
the damage taken, absorbed or not: the DC comes from `full / 2`. -/
theorem rage_temp_concentration {rage : EffectInstance} {n : Nat}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) (hw : d.WF)
    (hl : d.life = .alive) (hr : rage ∈ d.effects) (hk : rage.kind = Rage.effect)
    (hone : allRules.packets ctx c d [.weapon] = [.weapon])
    (ht : (c.wield ctx).weapon.damageType ∈ Rage.effect.resistances)
    (hi : d.immuneTo (c.wield ctx).weapon.damageType = false)
    (hv : (c.wield ctx).weapon.damageType ∉ d.vulnerabilities) (hcon : s.concentrates ctx.target = true)
    (hkeep : ∀ e ∈ d.effects, e.kind.concentration = true → e.source = ctx.target →
      .damaged ∉ e.kind.endsOn)
    (hh : ctx.strikes.any (·.halved) = false) (hle : ∀ xs, trim ctx.strikes xs = xs)
    (hpot : allRules.potent ctx c = false) (hex : allRules.exposed s ctx c d = d) (hb : allRules.Unwarded s) :
    let full := ((n : Int) + Bonus.weaponAbility.eval (c.wield ctx)
      + ((allRules.extraDamage s ctx c d).1 + allRules.modDamage ctx (c.wield ctx) [.weapon])).toNat
    let r := Concentration.blow allRules s ctx [.weapon] false .hit [n]
    0 < full / 2 → full / 2 < d.tempHp + d.hp →
    (∃ d', r.1.creature? ctx.target = some d' ∧ d'.hp = d.hp - (full / 2 - d.tempHp)) ∧
      Concentration.pending ctx.target (full / 2) ctx.facts ∈ Concentration.demands allRules r := by
  intro full r hpos hup
  have hq : ∀ p ∈ allRules.packets ctx c d [.weapon], p.drains = false := by
    rw [hone]; intro p hp; cases List.mem_singleton.mp hp; rfl
  have htaken : allRules.taken s ctx c d [.weapon] false [n] = full / 2 := by
    unfold RuleSet.taken RuleSet.blow Ctx.soften RuleSet.spares RuleSet.halves; rw [hone, hh, hle, hex]
    exact (blowDamage_single ..).trans (Rage.halves hr hk full ht hi hv)
  constructor
  · obtain ⟨d', hd', hp⟩ := damage_hurts (rs := allRules) (ps := [.weapon])
      (half := false) (g := .hit) (ns := [n]) hc hd hpot nofun hb
    refine ⟨d', hd', hp.trans ?_⟩
    rw [htaken, drained_none _ _ hq, Creature.wound, Creature.drain_zero]
    refine (congrArg (·.hp) (Creature.hurt_of_alive hl (full / 2) _ (.inr hup))).trans ?_
    exact applyDamage_hp (c := d) (by rw [hl]; decide) (full / 2)
  · have := (Concentration.demanded_exactly (rs := allRules) (ps := [.weapon])
      (half := false) (g := .hit) (ns := [n]) (by decide +kernel) (by decide +kernel) hc hd hw hl hkeep hq hpot nofun hb).mpr
      (by rw [htaken]; exact ⟨hpos, Nat.lt_of_lt_of_le hup d.le_pool, hcon⟩)
    rwa [htaken] at this

/-! ## Reactions of every kind in one turn -/

/-- Whatever triggers whatever, one turn has at most one reaction for each creature that has a
Reaction when a command is due: Shield, Counterspell, Hellish Rebuke and Opportunity
Attacks share it. Choices about one's own roll, such as a Smite, are no Reactions. -/
theorem reaction_chain {is : List Input} (h : s.Ready allRules) (hidle : s.stack = [])
    (hone : ∀ c ∈ s.roster, c.budget.reactions ≤ 1) (hr : run allRules s is = .ok s')
    (hsame : s.SameTurn s') : is.countP (·.uses allRules.isReaction) ≤ s.roster.length := by
  have hb := reactions_bounded allRules_wf (by decide +kernel) (K := fun _ => true)
    (p := allRules.isReaction) (fun _ _ _ _ _ _ _ => rfl) (fun _ => isReaction_cost allRules_wf)
    h (.of_idle hidle) hr hsame
  have : ∀ l : List Creature, (∀ c ∈ l, c.budget.reactions ≤ 1) →
      (l.map fun c => if true then c.budget.reactions else 0).sum ≤ l.length := by
    intro l hl
    induction l with
    | nil => simp
    | cons c l ih =>
      have := ih fun d hd => hl d (by simp [hd]); have := hl c (by simp)
      simp only [List.map_cons, List.sum_cons, List.length_cons, ite_true] at *; omega
  have := this s.roster hone
  simp only [reactionsLeft] at hb; simp only [ite_true] at *; omega

/-- Whatever attacks with a weapon runs what a hit with it brings. So an Opportunity Attack or a Reckless Attack
with a claw does what the claw does. -/
theorem every_attack_counts :
    (∀ a ∈ allRules.actions, a.body.any (·.op.wields) = true →
      a.body.getLast? = some { op := .aftermath, guard := .hit }) ∧
    ∀ r ∈ allRules.reactions, r.body.any (·.op.wields) = true →
      r.body.getLast? = some { op := .aftermath, guard := .hit } := by decide +kernel

/-- Every spell that is cast as an answer ends what a spell ends, such as Invisibility. For a spell that is cast with an
action the trigger `casts` does it. -/
theorem answers_cast_too : ∀ r ∈ allRules.reactions, r.magic.casts = true →
    r.body.head? = some { op := .endEffect (.endedBy .casts) .source } := by decide +kernel

/-! ## Action Surge and Extra Attack -/

/-- The mark of Action Surge is on `c`. -/
def Surged (c : Creature) : Prop := ActionSurge.used ∈ c.marks

instance (c : Creature) : Decidable (Surged c) := inferInstanceAs (Decidable (_ ∈ _))

/-- Attacks the creature can still make in this turn: those it owes, and a full Attack action
for each action it has, the one of Action Surge included. -/
def attacksLeft (c : Creature) : Nat :=
  ExtraAttack.left allRules c +
    if ActionSurge.feature ∈ c.features ∧ ¬Surged c then 1 + allRules.extraAttacks c else 0

/-- 1 for a command that makes a weapon attack: the Attack action, one of its further attacks,
or Reckless Attack. -/
def isAttack : Input → Nat
  | .command (.use id _ _) =>
    if id = Basic.attack.id ∨ id = Basic.attackAgain.id ∨ id = Reckless.action.id then 1 else 0
  | _ => 0

/-- The attacker once it has paid for a Reckless Attack and owes its extra attacks. -/
def recklessly (rs : RuleSet) (a : CreatureId) (fs : Facts) (c : Creature) : Creature :=
  (((c.pay (Reckless.action.price fs)).gainEffect Reckless.effect a a).gain .attack
    (rs.extraAttacks c)).owe none

theorem recklessly_budget (rs : RuleSet) (a : CreatureId) (fs : Facts) (c : Creature) :
    (recklessly rs a fs c).budget.actions = c.budget.actions - 1 ∧
      (recklessly rs a fs c).budget.attacksLeft = c.budget.attacksLeft + rs.extraAttacks c ∧
      rs.extraAttacks (recklessly rs a fs c) = rs.extraAttacks c ∧
      (recklessly rs a fs c).features = c.features := by
  have hf : (recklessly rs a fs c).features = c.features := by
    simp only [recklessly, Creature.owe, Creature.gain, Creature.gainEffect, Creature.pay]
  have hp : (Reckless.action.price fs).budget.actions = 1 ∧
      (Reckless.action.price fs).budget.attacksLeft = 0 := ⟨rfl, rfl⟩
  refine ⟨?_, ?_, by simp only [RuleSet.extraAttacks, hf], hf⟩ <;>
    simp [recklessly, Creature.owe, Creature.gain, TurnBudget.gain, Creature.gainEffect, Creature.pay,
      TurnBudget.minus, hp]

/-- Reckless Attack owes the extra attacks as the Attack action does. -/
theorem reckless_owes {rs : RuleSet} (hspec : rs.action? Reckless.action.id = some Reckless.action)
    {a t : CreatureId} (h : Commands rs s a c)
    (hf : Reckless.feature ∈ c.features) {fs : Facts} (hpay : c.lacks (Reckless.action.price fs) = none) (hne : a ≠ t)
    (hd : s.creature? t = some d) (ht : d.life ≠ .dead) (hfs : fs.reaches t = true)
    (hsuit : s.suits a Reckless.action fs t = true) :
    ∃ s' c', step rs s (.command (.use Reckless.action.id [t] fs)) = .ok s' ∧
      s'.stack = [.proc { source := a, target := t, facts := Reckless.action.told fs } Basic.weaponHit] ∧
      s'.creature? a = some c' ∧ c'.features = c.features ∧
      ExtraAttack.left rs c' + 1 = ExtraAttack.left rs c := by
  let ctx : Ctx := { source := a, target := t, facts := Reckless.action.told fs }
  let auto := Reckless.action.body.take 2
  have hv : carryOut rs ctx auto (s.charge a Reckless.action fs) = s.updateCreature a (recklessly rs a fs) := by
    rw [State.charge_plain s a rfl]
    simp only [auto, Reckless.action, Basic.attack, List.take, carryOut_cons, carryOut_nil,
      exec_apply (k := Reckless.effect) rfl .source, exec_gain, State.updateCreature_twice, ctx]
    rfl
  have hc' := (congrArg (·.creature? a) hv).trans (State.updateCreature_read h.sheet _)
  have hd' := (congrArg (·.creature? t) hv).trans ((State.updateCreature_ne _ _ _ hne.symm).trans hd)
  have hstep := act_asks h hspec (by simpa [Reckless.action, State.meets] using hf) hpay (t := t) (targets := [t])
    (by simp [Reckless.action, Basic.attack, Targeting.resolve, hne])
    (by simp [State.badTarget, hd, admits_living ht, Reckless.action, Basic.attack, Targeting.places, hfs])
    (by simpa using hsuit)
    ⟨rfl, rfl, rfl⟩ (auto := auto) (i := { op := .attackRoll .weapon })
    (todo := Basic.weaponHit.drop 1) rfl (by decide +kernel)
    (Option.isSome_iff_exists.mpr
      ⟨_, need_attack (ctx := ctx) (via := .weapon) (c := recklessly rs a fs c) hc' hd'
        (by simpa only [recklessly, Creature.owe, Creature.gain, Creature.gainEffect, Creature.pay] using h.alive)
        ht⟩)
  generalize carryOut rs ctx auto (s.charge a Reckless.action fs) = m at hstep hc'
  obtain ⟨h₁, h₂, h₃, h₄⟩ := recklessly_budget rs a fs c
  have hact : 1 ≤ c.budget.actions := (canPay_iff.mp hpay).actions
  generalize recklessly rs a fs c = x at *
  refine ⟨_, x, hstep, rfl, hc', h₄, ?_⟩
  unfold ExtraAttack.left; rw [h₁, h₂, h₃]
  obtain ⟨n, hn⟩ : ∃ n, c.budget.actions = n + 1 := ⟨c.budget.actions - 1, by omega⟩
  rw [hn, Nat.add_sub_cancel, Nat.succ_mul]; omega

/-- One creature that is not the actor, and alive. -/
private theorem one_other {a : CreatureId} {targets ts : List CreatureId}
    (aim : (Targeting.creatures 1 true true).resolve a targets = .ok ts)
    {fs : Facts} (ok : s.badTarget (.creatures 1 true true) fs ts = none) :
    ∃ t d, targets = [t] ∧ a ≠ t ∧ s.creature? t = some d ∧ d.life ≠ .dead ∧ fs.reaches t = true ∧ ts = [t] := by
  have hne := Targeting.resolve_others aim
  obtain ⟨hl, hnil, _⟩ := Targeting.resolve_ok aim
  have hts : ts = targets := by
    simp only [Targeting.resolve] at aim; split at aim <;> cases aim; rfl
  subst hts
  match ts, hl, hnil with
  | [t], _, _ =>
    obtain ⟨d, hd, hdl, hfs⟩ := State.badTarget_none ok t (by simp)
    exact ⟨t, d, rfl, by simpa using hne, hd, by intro hx; simp [Targeting.admits, hx] at hdl, hfs, rfl⟩
  | _ :: _ :: _, h, _ => simp [Targeting.max] at h

/-- Whoever has paid for an Attack action and owes all its attacks. -/
def opened (rs : RuleSet) (p : Cost) (c : Creature) : Creature :=
  ((((c.pay p).gain .attack 1).owe none).gain .attack (rs.extraAttacks c)).owe none

theorem opened_left (rs : RuleSet) (c : Creature) {p : Cost} (h₁ : p.budget.actions = 1) (h₂ : p.budget.attacksLeft = 0)
    (hact : 1 ≤ c.budget.actions) :
    (opened rs p c).features = c.features ∧ ExtraAttack.left rs (opened rs p c) = ExtraAttack.left rs c := by
  have hf : (opened rs p c).features = c.features := by
    simp only [opened, Creature.owe, Creature.gain, Creature.pay]
  have e₁ : (opened rs p c).budget.actions = c.budget.actions - 1 := by
    simp [opened, Creature.owe, Creature.gain, TurnBudget.gain, Creature.pay, TurnBudget.minus, h₁]
  have e₂ : (opened rs p c).budget.attacksLeft = c.budget.attacksLeft + 1 + rs.extraAttacks c := by
    simp [opened, Creature.owe, Creature.gain, TurnBudget.gain, Creature.pay, TurnBudget.minus, h₂]
  have e₃ : rs.extraAttacks (opened rs p c) = rs.extraAttacks c := by simp only [RuleSet.extraAttacks, hf]
  refine ⟨hf, ?_⟩
  unfold ExtraAttack.left; rw [e₁, e₂, e₃]
  obtain ⟨n, hn⟩ : ∃ n, c.budget.actions = n + 1 := ⟨c.budget.actions - 1, by omega⟩
  rw [hn, Nat.add_sub_cancel, Nat.succ_mul]; omega

/-- An action that opens the Attack action turns the action into the attacks that it gives, no more. -/
theorem opens_left {rs : RuleSet} {spec : ActionSpec} {k : Option EffectKind} (ho : AttackAction.opens spec k)
    (hspec : rs.action? spec.id = some spec) {a : CreatureId} {targets ts : List CreatureId} {fs : Facts}
    (h : Commands rs s a c) (meets : spec.requires.all (s.meets a c) = true)
    (hpay : c.lacks (spec.price fs) = none) (aim : spec.targeting.resolve a targets = .ok ts)
    (ok : s.badTarget spec.targeting fs ts = none) (hsuit : ts.all (s.suits a spec fs) = true)
    (few : spec.allows c fs ts = true) :
    ∃ s' c', step rs s (.command (.use spec.id targets fs)) = .ok s' ∧ s'.stack = [] ∧
      s'.creature? a = some c' ∧ c'.features = c.features ∧ ExtraAttack.left rs c' = ExtraAttack.left rs c := by
  obtain ⟨ht, hm, ha, hc, h₁, h₂, _, h₃, hk, hb⟩ := ho
  have hts : ts = [a] := by
    rw [ht] at aim; simp only [Targeting.resolve] at aim; split at aim <;> cases aim; rfl
  subst hts
  have hauto : ∀ i ∈ spec.body, i.op.automatic = true := by
    rw [hb]; cases k <;> simp [AttackAction.take, Op.automatic]
  have hsteady : ∀ i ∈ spec.body, i.op.steady = true := by
    rw [hb]; cases k <;> simp_all [AttackAction.take, Op.steady]
  have hup : spec.upfront fs = spec.price fs := by simp [ActionSpec.upfront, hm]
  have hact : 1 ≤ c.budget.actions := by
    have := (canPay_iff.mp hpay).actions
    simpa [ActionSpec.price, h₁] using this
  have hgiven := opened_left rs c (p := spec.price fs) (by simp [ActionSpec.price, h₁]) (by simp [ActionSpec.price, h₂]) hact
  generalize hg : opened rs (spec.price fs) c = given at hgiven
  have hstep := act_automatic h hspec meets hpay aim ok hsuit ⟨ha, hm, h₃⟩ hauto hsteady few
  rw [State.charge_plain s a hc, hup] at hstep
  refine ⟨_, (k.elim given fun k => given.gainEffect k a (k.expiry.clock a a) (s.owns k a a) (if k.lingers then none else (spec.told fs).level)), hstep, rfl, ?_, ?_, ?_⟩
  · rw [hb]
    cases k with
    | none =>
      simp only [AttackAction.take, Option.toList, List.map_nil, List.append_nil, List.foldl, carryOut_cons, carryOut_nil,
        exec_gain, State.updateCreature_twice]
      refine (State.updateCreature_read h.sheet _).trans ?_
      subst hg; simp only [opened, Amount.mundane, Amount.names, Amount.eval, Option.elim, Function.comp,
        show rs.extraAttacks (Creature.owe none (Creature.gain .attack 1 (Creature.pay (spec.price fs) c))) = rs.extraAttacks c from rfl]
    | some k =>
      have ⟨hk, hn⟩ : k.mayIncapacitate = false ∧ k.conditions = [] := by simpa using hk
      simp only [AttackAction.take, Option.toList, List.map_cons, List.map_nil, List.cons_append, List.nil_append,
        List.foldl, carryOut_cons, carryOut_nil, exec_gain, exec_apply hk .source hn, State.updateCreature_twice]
      refine (State.updateCreature_read h.sheet _).trans ?_
      subst hg; simp only [opened, Amount.mundane, Amount.names, Amount.eval, Option.elim, Function.comp,
        show rs.extraAttacks (Creature.owe none (Creature.gain .attack 1 (Creature.pay (spec.price fs) c))) = rs.extraAttacks c from rfl]
      rfl
  · cases k <;> exact hgiven.1
  · cases k <;> exact hgiven.2

private theorem attack_listed : allRules.action? Basic.attack.id = some Basic.attack := by decide +kernel
private theorem again_listed : allRules.action? Basic.attackAgain.id = some Basic.attackAgain := by decide +kernel
private theorem reckless_listed : allRules.action? Reckless.action.id = some Reckless.action := by decide +kernel
private theorem surge_listed : allRules.action? ActionSurge.action.id = some ActionSurge.action := by decide +kernel
private theorem reactions_quiet : ∀ r ∈ allRules.reactions, ∀ i ∈ r.body, ExtraAttack.quietOp i.op = true := by
  decide +kernel

private theorem kinds_of_action : ∀ a ∈ allRules.actions, a = Basic.attack ∨ a = Reckless.action ∨
    a = ActionSurge.action ∨ a = Basic.multiattack ∨ (∃ k, AttackAction.opens a k) ∨ (∃ id e, a = Grapple.strike id e ∧
      ∀ i ∈ Grapple.hold e, ExtraAttack.quietOp i.op = true) ∨
    ∀ i ∈ a.body, ExtraAttack.quietOp i.op = true := by
  -- Nearly all of them hand out nothing, and that is cheap to see. So it is asked first.
  have : ∀ a ∈ allRules.actions, (∀ i ∈ a.body, ExtraAttack.quietOp i.op = true) ∨ a = Basic.attack ∨ a = Reckless.action ∨
      a = ActionSurge.action ∨ a = Basic.multiattack ∨ (∃ k ∈ [none, some Content.PaladinSacredWeapon.effect, some Content.BarbarianRecklessAttack.effect], AttackAction.opens a k) ∨
        a = Grapple.strike 360 Grapple.grappled ∨ a = Grapple.strike 362 prone := by decide +kernel
  intro a ha
  rcases this a ha with h | h | h | h | h | ⟨k, _, h⟩ | h | h
  · exact .inr (.inr (.inr (.inr (.inr (.inr h)))))
  · exact .inl h
  · exact .inr (.inl h)
  · exact .inr (.inr (.inl h))
  · exact .inr (.inr (.inr (.inl h)))
  · exact .inr (.inr (.inr (.inr (.inl ⟨k, h⟩))))
  · exact .inr (.inr (.inr (.inr (.inr (.inl ⟨_, _, h, by decide⟩)))))
  · exact .inr (.inr (.inr (.inr (.inr (.inl ⟨_, _, h, by decide⟩)))))

/-- What the bound carries from one input to the next. -/
structure Bounded (s : State) : Prop where
  quiet : Pending allRules ExtraAttack.Quiet s

-- Without this, comparing two states looks into the list of all rules.
/-- One accepted input within a turn: an attack uses one up. Action Surge only turns the
attacks that it can still give into attacks of an action. -/
theorem step_attacks {i : Input} (hr : s.Ready allRules) (hs : step allRules s i = .ok s')
    (hsame : s.SameTurn s') (hb : Bounded s) {a : CreatureId} (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) (hchar : Basic.statBlock ∉ c.features) :
    ∃ d, s'.creature? a = some d ∧ attacksLeft d + isAttack i ≤ attacksLeft c ∧
      s'.actorId? = some a ∧ Bounded s' := by
  have hrs := allRules_wf
  obtain ⟨_, hw, _, hacc⟩ := hr.accepted hs
  have hev := step_evolves hrs hr hs
  have hactor : s'.actorId? = some a := (step_actor hrs hr hs hsame).trans ha
  obtain ⟨d, hd, hdc⟩ := hev.creature hc
  have hext : ∀ {x : Creature}, x.features = c.features →
      allRules.extraAttacks x = allRules.extraAttacks c := fun h => by simp [RuleSet.extraAttacks, h]
  -- The mark stays, so the attacks that Action Surge can still give only fall.
  have hmark : (if ActionSurge.feature ∈ d.features ∧ ¬Surged d then 1 + allRules.extraAttacks d else 0) ≤
      if ActionSurge.feature ∈ c.features ∧ ¬Surged c then 1 + allRules.extraAttacks c else 0 := by
    rw [hdc.features, hext hdc.features]
    by_cases hm : Surged c
    · have : Surged d := mark_stays hr hs hsame hc hm rfl d hd
      rw [ite_eq_right fun h => h.2 this]; exact Nat.zero_le _
    · by_cases hf : ActionSurge.feature ∈ c.features
      · rw [ite_eq_left (show ActionSurge.feature ∈ c.features ∧ ¬Surged c from ⟨hf, hm⟩)]
        split <;> omega
      · rw [ite_eq_right fun h => hf h.1]; exact Nat.zero_le _
  have finish : ExtraAttack.left allRules d + isAttack i ≤ ExtraAttack.left allRules c →
      Pending allRules ExtraAttack.Quiet s' → ∃ d, s'.creature? a = some d ∧
        attacksLeft d + isAttack i ≤ attacksLeft c ∧ s'.actorId? = some a ∧ Bounded s' :=
    fun h hq => ⟨d, hd, by unfold attacksLeft; omega, hactor, ⟨hq⟩⟩
  have hquiet : Reacts allRules ExtraAttack.Quiet := fun r hr i hi _ =>
    reactions_quiet r hr i hi
  -- An input that starts no gain.
  have rest : isAttack i = ExtraAttack.isAttack i →
      ExtraAttack.QuietInput allRules i → ∃ d, s'.creature? a = some d ∧
        attacksLeft d + isAttack i ≤ attacksLeft c ∧ s'.actorId? = some a ∧ Bounded s' := by
    intro he hq
    obtain ⟨x, hx, hle, _, hp⟩ := ExtraAttack.step_left hrs hr hs hsame hquiet attack_listed again_listed
      hb.quiet hq ha hc
    cases hx.symm.trans hd
    exact finish (he ▸ hle) hp
  have weapon : Pending allRules ExtraAttack.Quiet { s with
      stack := [.proc { source := a, target := 0 } Basic.weaponHit] } := by
    intro f hf; cases List.mem_singleton.mp hf
    exact (by decide +kernel : ∀ i ∈ Basic.weaponHit, ExtraAttack.quietOp i.op = true)
  cases hacc with
  | endTurn | decline | react | volley | pass => exact rest rfl trivial
  | legend _ _ _ hspec leg =>
    refine rest rfl fun spec' h => ?_
    cases hspec.symm.trans h
    rcases kinds_of_action _ (List.mem_of_find?_eq_some hspec) with rfl | rfl | rfl | rfl | ⟨k, ho⟩ | ⟨_, _, rfl, _⟩ | hq
    all_goals first | (exact absurd leg (by decide)) | (simp [ActionSpec.legendary, ho.2.2.2.2.2.2.1] at leg; done) | (cases leg; done) | exact hq
  | roll _ _ ok =>
    cases i with
    | command | legend => revert ok; cases ‹Need› <;> simp [Need.reject]
    | _ => exact rest rfl trivial
  | @use a' actor id targets chosen spec ts fs hole ha' hc' hspec meets pays aim ok suits valid few =>
    have same : spec.magic.casts = false → ts = chosen := fun h => valid.trans (s.aimed_mundane h)
    cases ha.symm.trans ha'; cases hc.symm.trans hc'
    have hid : spec.id = id := by simpa using List.find?_some hspec
    have hcmd : Commands allRules s a c := ⟨hr, hw, hole, ha, hc⟩
    rcases kinds_of_action spec (List.mem_of_find?_eq_some hspec) with rfl | rfl | rfl | rfl | ⟨k, ho⟩ | ⟨n, e, rfl, hq⟩ | hq
    · subst hid
      obtain ⟨x, hx, hle, _, hp⟩ := ExtraAttack.step_left hrs hr hs hsame hquiet attack_listed
        again_listed hb.quiet (.inl rfl) ha hc
      cases hx.symm.trans hd
      exact finish hle hp
    · subst hid
      cases same rfl
      obtain ⟨t, x, rfl, hne, hx, hxl, hfs, rfl⟩ := one_other aim ok
      obtain ⟨u, c', hu, hstack, hc', _, hle⟩ := reckless_owes reckless_listed hcmd
        (by simpa [Reckless.action, State.meets] using meets) pays hne hx hxl hfs (by simpa using suits)
      cases hu.symm.trans hs
      cases hc'.symm.trans hd
      refine finish (Nat.le_of_eq hle) fun f hf => ?_
      rw [hstack] at hf; cases List.mem_singleton.mp hf
      exact weapon (.proc { source := a, target := 0 } Basic.weaponHit) (by simp)
    · subst hid
      have hm : ActionSurge.feature ∈ c.features ∧ ActionSurge.used ∉ c.marks :=
        ⟨by simpa [ActionSurge.action, State.meets] using meets,
          (canPay_iff.mp pays).unused _ (List.mem_append.mpr (.inl (List.mem_singleton.mpr rfl)))⟩
      have hself : targets = [] := by
        simp only [ActionSurge.action, Targeting.resolve] at aim; split at aim
        · assumption
        · cases aim
      subst hself
      have hu := ActionSurge.surge_step (rs := allRules) ⟨hcmd, hm.1, hm.2, surge_listed⟩
        ((canPay_iff.mp pays).resource _ _ rfl) fs
      have he := Except.ok.inj (hu.symm.trans hs)
      cases (State.updateCreature_read hc ActionSurge.surged).symm.trans
        ((congrArg (·.creature? a) he).trans hd)
      refine ⟨_, hd, ?_, hactor, ⟨.of_idle ((congrArg (·.stack) he).symm.trans hole)⟩⟩
      have h₁ : Surged (ActionSurge.surged c) := ActionSurge.surged_others.2.2
      have h₂ : ¬Surged c := hm.2
      have h₃ : isAttack (.command (.use ActionSurge.action.id [] fs)) = 0 := rfl
      unfold attacksLeft ExtraAttack.left
      rw [ite_eq_right fun h => h.2 h₁, ite_eq_left ⟨hm.1, h₂⟩, h₃, ActionSurge.surged_actions,
        ActionSurge.surged_others.1,
        hext (x := ActionSurge.surged c) rfl, Nat.succ_mul]
      omega
    · exact absurd (by simpa [Basic.multiattack, State.meets] using meets) hchar
    · -- The Attack action itself, before its first attack.
      subst hid
      cases same (by have := ho.2.1; simp_all)
      obtain ⟨u, c', hu, hstack, hc', _, hle⟩ := opens_left ho hspec hcmd meets pays aim ok suits few
      cases hu.symm.trans hs
      cases hc'.symm.trans hd
      have h₀ : isAttack (.command (.use spec.id targets fs)) = 0 := by
        have hne : ∀ x ∈ [Basic.attack, Basic.attackAgain, Reckless.action], spec.id ≠ x.id := by
          intro x hx he
          have : allRules.action? x.id = some x := by
            simp only [List.mem_cons, List.not_mem_nil, or_false] at hx
            rcases hx with rfl | rfl | rfl <;> first | exact attack_listed | exact again_listed | exact reckless_listed
          rw [← he, hspec] at this; cases this
          exact (by decide : ∀ x ∈ [Basic.attack, Basic.attackAgain, Reckless.action], x.targeting ≠ .self) spec hx ho.1
        simp [isAttack, hne Basic.attack (by simp), hne Basic.attackAgain (by simp), hne Reckless.action (by simp)]
      exact finish (by omega) (.of_idle hstack)
    · -- A Grapple or a Shove takes the action and owes what an attack would.
      subst hid
      cases same rfl
      obtain ⟨t, x, rfl, hne, hx, hxl, hfs, rfl⟩ := one_other aim ok
      have hact : 0 < c.budget.actions := (canPay_iff.mp pays).actions
      obtain ⟨u, c', hu, hstack, hc', hf, hmk, hal, hac⟩ := Grapple.strike_owes hcmd hspec hact hne hx hxl
        (canPay_iff.mp pays).free hfs (by simpa using suits)
      cases hu.symm.trans hs
      cases hc'.symm.trans hd
      refine finish ?_ fun f hf => ?_
      · have h₀ : isAttack (.command (.use (Grapple.strike n e).id [t] fs)) ≤ 1 := by
          simp only [isAttack]; split <;> omega
        unfold ExtraAttack.left; rw [hext hf, hac, hal]
        obtain ⟨m, hm⟩ : ∃ m, c.budget.actions = m + 1 := ⟨c.budget.actions - 1, by omega⟩
        rw [hm, Nat.add_sub_cancel, Nat.succ_mul]; omega
      · rw [hstack] at hf; cases List.mem_singleton.mp hf; exact hq
    · have hne₁ : id ≠ Basic.attack.id := by
        rintro rfl
        cases attack_listed.symm.trans hspec
        exact absurd hq (by decide +kernel)
      have hne₂ : id ≠ Reckless.action.id := by
        rintro rfl
        cases reckless_listed.symm.trans
          hspec
        exact absurd hq (by decide +kernel)
      refine rest (by simp [isAttack, ExtraAttack.isAttack, hne₂])
        (.inr fun spec' h => ?_)
      cases hspec.symm.trans h; exact hq

/-- SRD "Action Surge", "Extra Attack": a character (not a stat block with a Multiattack) with `n` extra
attacks makes at most `2 * (1 + n)` attacks of Attack actions by its own commands in a turn, whatever is rolled,
whoever reacts and whatever else it does. -/
theorem attacks_bounded {is : List Input} (hr : s.Ready allRules) (hidle : s.stack = [])
    (hrun : run allRules s is = .ok s') (hsame : s.SameTurn s') {a : CreatureId}
    (ha : s.actorId? = some a) (hc : s.creature? a = some c) (hfresh : c.budget = c.fresh)
    (hchar : Basic.statBlock ∉ c.features) : (is.map isAttack).sum ≤ 2 * (1 + allRules.extraAttacks c) := by
  have key : ∀ (is : List Input) (s : State) (c : Creature), s.Ready allRules → Bounded s →
      run allRules s is = .ok s' → s.SameTurn s' → s.actorId? = some a → s.creature? a = some c → Basic.statBlock ∉ c.features →
      (is.map isAttack).sum ≤ attacksLeft c := by
    intro is
    induction is with
    | nil => intros; exact Nat.zero_le _
    | cons i is ih =>
      intro s c hr hb hrun hsame ha hc hchar
      obtain ⟨m, hm, hrun⟩ := run_cons_ok.mp hrun
      have hready := step_ready allRules_wf hr hm
      have hlater := run_fuel allRules_wf hready hrun
      have hfirst := step_fuel allRules_wf hr hm
      have h₁ : s.SameTurn m ∧ m.SameTurn s' := by
        unfold State.SameTurn State.TurnBefore at *; omega
      obtain ⟨d, hd, hle, ha', hb'⟩ := step_attacks hr hm h₁.1 hb ha hc hchar
      have hf : d.features = c.features := by
        obtain ⟨d', hd', he⟩ := (step_evolves allRules_wf hr hm).creature hc
        cases hd'.symm.trans hd; exact he.features
      have := ih m d hready hb' hrun h₁.2 ha' hd (by rwa [hf])
      simp only [List.map_cons, List.sum_cons]; omega
  refine Nat.le_trans (key is s c hr ⟨.of_idle hidle⟩ hrun hsame ha hc hchar) ?_
  unfold attacksLeft ExtraAttack.left
  rw [hfresh]
  have e₁ : c.fresh.actions = 1 := rfl
  have e₂ : c.fresh.attacksLeft = 0 := rfl
  rw [e₁, e₂]; split <;> omega

/-- Four with one extra attack, which is what every class but the Fighter has at most. -/
theorem at_most_four_attacks {is : List Input} (hr : s.Ready allRules) (hidle : s.stack = [])
    (hrun : run allRules s is = .ok s') (hsame : s.SameTurn s') {a : CreatureId}
    (ha : s.actorId? = some a) (hc : s.creature? a = some c) (hfresh : c.budget = c.fresh)
    (hchar : Basic.statBlock ∉ c.features) (hone : allRules.extraAttacks c ≤ 1) :
    (is.map isAttack).sum ≤ 4 := by
  have := attacks_bounded hr hidle hrun hsame ha hc hfresh hchar; omega

end Dnd.Combos
