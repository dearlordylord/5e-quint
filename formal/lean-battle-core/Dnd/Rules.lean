import Dnd.Run

/-!
# What the interpreter does, in SRD terms

`step_ok_iff` relates `step` to `Accepts`, but both share helpers, so a wrong
helper passes it. These theorems state the mechanics without the helpers. They are
also the lemmas a feature file uses for its own theorems.
-/

namespace Dnd

variable {rs : RuleSet} {s : State}

/-! ## D20 Tests under any effects -/

/-- An attack asks for the mode that all passives and effects of both sides give,
and for the attacker's extra dice. -/
theorem need_attack {ctx : Ctx} {via : AttackVia} {c d : Creature}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hl : c.life = .alive) (ht : d.life ≠ .dead) :
    need rs s ctx { op := .attackRoll via } =
      some (.d20 (rs.hitMode s ctx c d via) (rs.contribution c).attackDice) := by
  simp [need, hc, hd, hl, ht, RuleSet.holds]

/-- SRD "Making an Attack": face + ability and proficiency + bonuses + extra dice,
against Armor Class (`ac_plain`, `floor_holds`, `base_armor`) + cover. A spell attack misses whoever is proof against magic. Else a 20 crits and a 1 misses whatever is in effect. A hit with a number
that is high enough for the attacker is a Critical Hit, and so is any hit if a condition of the target says so and the attacker is
within 5 feet. Against somebody whom no Critical Hit can hurt they are normal hits. -/
theorem attack_outcome {ctx : Ctx} {via : AttackVia} {g : Guard} {c d : Creature}
    {first : D20} {second : Option D20} {extra : Int}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    let face := resolveRoll (rs.hitMode s ctx c d via) first (second.getD first)
    let r := resolve rs s ctx { op := .attackRoll via, guard := g } (.d20 first second extra)
    let best : AttackOutcome := if 0 < (rs.contribution d).noCrit then .hit else .critical
    rs.outcomeOf s r.2.1 = some (
      if (via.used (c.wield ctx)).isNone && rs.spellproof ctx d then .miss
      else if face.val = 1 then .miss
      else if face.val = 20 then best
      else if rs.ac d + ctx.facts.cover ctx.target +
          rs.auraAc s ctx.facts ctx.target ≤
        face.val + (via.eval (c.wield ctx) + (rs.contribution c).attackBonus + rs.modHit ctx (c.wield ctx) via + extra) then
          if rs.critFrom ctx (c.wield ctx) via ≤ face.val ∨ 0 < (rs.contribution d).critNear ∧ ctx.facts.says ctx.target .far = false then best
          else .hit
      else .miss) := by
  simp only [resolve, hc, hd, RuleSet.outcomeOf, d20Total, attackOutcome, Bool.false_or, show ∀ x : Ctx, x.facts = ctx.facts → rs.spellproof x d = rs.spellproof ctx d from fun _ h => by simp [RuleSet.spellproof, h]]
  congr 1; split
  · rfl
  repeat' split
  all_goals simp_all [AttackOutcome.sharpen, AttackOutcome.blunt]

/-- SRD "Saving Throws": the target's bonuses against the DC, unless a condition makes it fail or it is proof
against magic. -/
theorem save_outcome {ctx : Ctx} {a : Ability} {dc : DcSource} {g : Guard} {c d : Creature}
    {first : D20} {second : Option D20} {extra : Int}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    (resolve rs s ctx { op := .saveRoll a dc, guard := g } (.d20 first second extra)).2.1.saved =
      some ((rs.contribution d).saveFails.get a == 0 && (rs.spellproof ctx d || decide ((dc.eval c ctx.damage : Int) ≤
        (resolveRoll (rs.saveMode d a ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)) first (second.getD first)).val +
          (saveBonus d a + (rs.contribution d).saveBonus.get a + (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a))))) := by
  simp [resolve, hc, hd]
  rfl

/-- An effect that counts and hampers attacks against its bearer rules out Advantage, and
gives Disadvantage unless something grants Advantage. -/
theorem attackMode_hampered {c d : Creature} {m : Modes} {e : EffectInstance} (he : e ∈ d.counting)
    (hdis : 0 < (e.kind.ownContribution d).defenseModes.dis) :
    rs.attackMode c d m ≠ .advantage ∧
      ((rs.contribution c).attackModes.adv + (rs.contribution d).defenseModes.adv + m.adv = 0 →
        rs.attackMode c d m = .disadvantage) := by
  have h := ((Contribution.sum_modes (f := (·.defenseModes)) rfl (fun _ _ => rfl)
    (d.effects.map (·.share d))).2.mpr ⟨_, List.mem_map_of_mem (Creature.mem_counting he), by
      simp only [EffectInstance.share_all (List.mem_filter.mp he).2, EffectKind.totalOn, Contribution.add_defenseModes, Modes.add_dis]; omega⟩)
  have : 0 < (rs.contribution d).defenseModes.dis := by
    rw [rs.contribution_effects]; simp only [Contribution.add_defenseModes, Modes.add_dis]; omega
  unfold RuleSet.attackMode
  rw [Modes.resolve_eq]; simp only [Modes.add_adv, Modes.add_dis]
  constructor
  · split
    · omega
    · split <;> simp
  · intro h₀; rw [ite_eq_right (by omega), ite_eq_left (by omega)]

/-! ## Effects -/

theorem gainEffect_mem (k : EffectKind) (x t : CreatureId) (c : Creature) (own : Bool := false) (l : Option Nat := none) :
    { kind := k, source := x, turnsLeft := k.expiry.turns own, clock := t, level := l } ∈ (c.gainEffect k x t own l).effects := by
  simp [Creature.gainEffect]

/-- `k` is new to `c`: it bears no casting of it, nothing that hangs on it, and `k` hangs on nothing. -/
structure Creature.Fresh (c : Creature) (k : EffectKind) : Prop where
  id : ∀ e ∈ c.effects, e.kind.id ≠ k.id
  name : ∀ e ∈ c.effects, e.kind.name ≠ k.name
  alone : ∀ e ∈ c.effects, e.kind.during ≠ some k.id
  itself : k.during = none

theorem hangs_cons {c d : Creature} {e : EffectInstance} (h : d.effects = e :: c.effects) {k : EffectKind}
    (hk : k.during ≠ some e.kind.id) : k.hangs d = k.hangs c := by
  unfold EffectKind.hangs
  cases hd : k.during with
  | none => rfl
  | some x =>
    have : (e.kind.id == x) = false := beq_eq_false_iff_ne.mpr fun hx => hk (by rw [hd, hx])
    simp [h, this]

/-- What counts of the others is the same with an effect of another name. -/
theorem heeds_cons {c d : Creature} {e : EffectInstance} (h : d.effects = e :: c.effects)
    (hn : ∀ f ∈ c.effects, f.kind.name ≠ e.kind.name) (hf : ∀ f ∈ c.effects, f.kind.during ≠ some e.kind.id) (he : e.kind.during = none) : d.heeds e = true ∧ ∀ f ∈ c.effects, d.heeds f = c.heeds f := by
  have hs : ∀ f ∈ c.effects, strongest f.kind.name (e :: c.effects) = strongest f.kind.name c.effects := fun f hf => by
    rw [strongest_cons, ite_eq_right fun ha => hn f hf ha.1.symm]
  have hst : strongest e.kind.name (e :: c.effects) = some e := newest_counts fun f hf h => absurd h (hn f hf)
  refine ⟨by simp [Creature.heeds, Creature.leads, EffectKind.hangs, he, h, hst], fun f hm => ?_⟩
  unfold Creature.heeds Creature.leads; rw [h, hs f hm]
  congr 1
  exact hangs_cons h (hf f hm)

/-- What the same effect looks like among those of `c`. -/
def newcomer (k : EffectKind) (x t : CreatureId) : EffectInstance := { kind := k, source := x, turnsLeft := k.expiry.turns, clock := t }

/-- An effect that takes the place of none, that nothing else has waited for, and next to which the same castings count and retain their benefits as before,
adds its own share and nothing else. -/
theorem contribution_beside {k : EffectKind} {x t : CreatureId} {c : Creature}
    (hkeep : ∀ e ∈ c.effects, e.kind.id = k.id → k.stacks = true ∨ k.perSource = true ∧ e.source ≠ x) (himm : k.conditionImmunities = [])
    (hdep : ∀ e ∈ c.effects, e.kind.during = some k.id → ∃ f ∈ c.effects, f.kind.id = k.id)
    (hlead : ∀ e ∈ c.effects, (c.gainEffect k x t).leads e = c.leads e)
    (hown : rs.passivesOf (c.gainEffect k x t) = rs.passivesOf c)
    (hb : ∀ e ∈ c.effects, e.kind.ownContribution (c.gainEffect k x t) = e.kind.ownContribution c) :
    rs.contribution (c.gainEffect k x t) = rs.contribution c + (newcomer k x t).share (c.gainEffect k x t) := by
  have : (c.effects.filter fun e => e.kind.id != k.id || k.stacks || (k.perSource && e.source != x)) = c.effects :=
    List.filter_eq_self.mpr fun e he => by
      by_cases h : e.kind.id = k.id
      · rcases hkeep e he h with h | h <;> simp [h]
      · simp [h]
  have ha : (c.gainEffect k x t).admits = c.admits := by
    funext t; simp [Creature.admits, Creature.gainEffect, this, himm]
  have hes : (c.gainEffect k x t).effects = newcomer k x t :: c.effects := by
    simp [Creature.gainEffect, this, newcomer]
  have hh : ∀ e ∈ c.effects, e.kind.hangs (c.gainEffect k x t) = e.kind.hangs c := fun e he => by
    by_cases hd : e.kind.during = some k.id
    · obtain ⟨f, hf, hk⟩ := hdep e he hd
      have h₁ : c.effects.any (·.kind.id == k.id) = true := List.any_eq_true.mpr ⟨f, hf, by simp [hk]⟩
      simp [EffectKind.hangs, hd, hes, h₁]
    · exact hangs_cons hes hd
  have hot : (c.gainEffect k x t).ownTags = c.ownTags := by simp only [Creature.ownTags, ha]; rfl
  have hsh : c.effects.map (·.share (c.gainEffect k x t)) = c.effects.map (·.share c) := List.map_congr_left fun e he => by
    have hd : (c.gainEffect k x t).heeds e = c.heeds e := by unfold Creature.heeds; rw [hh e he, hlead e he]
    unfold EffectInstance.share; rw [hd, hb e he]
    simp only [EffectKind.tagsOn, EffectKind.live, ha, hh e he]
  simp only [rs.contribution_effects, RuleSet.ownContribution, hown, hot]
  rw [hes, List.map_cons, Contribution.sum_cons, hsh, Contribution.add_comm (EffectInstance.share _ _), ← Contribution.add_assoc]

theorem ac_beside {k : EffectKind} {x t : CreatureId} {c : Creature}
    (hkeep : ∀ e ∈ c.effects, e.kind.id = k.id → k.stacks = true ∨ k.perSource = true ∧ e.source ≠ x) (himm : k.conditionImmunities = [])
    (hdep : ∀ e ∈ c.effects, e.kind.during = some k.id → ∃ f ∈ c.effects, f.kind.id = k.id)
    (hlead : ∀ e ∈ c.effects, (c.gainEffect k x t).leads e = c.leads e)
    (hown : rs.passivesOf (c.gainEffect k x t) = rs.passivesOf c)
    (hb : ∀ e ∈ c.effects, e.kind.ownContribution (c.gainEffect k x t) = e.kind.ownContribution c) (ha : c.plainArmor)
    (hk : k.armorBase = none ∧ k.armorFloor = none) :
    rs.ac (c.gainEffect k x t) = rs.ac c + if (c.gainEffect k x t).heeds (newcomer k x t) then (k.ownContribution (c.gainEffect k x t)).acBonus else 0 := by
  have ha' : (c.gainEffect k x t).plainArmor := by
    intro e he
    simp only [Creature.gainEffect, List.mem_cons, List.mem_filter] at he
    rcases he with rfl | he
    · exact hk
    · exact ha e he.1
  rw [rs.ac_plain ha, rs.ac_plain ha', contribution_beside hkeep himm hdep hlead hown hb, Contribution.add_acBonus, EffectInstance.share_ac]
  simp only [Creature.gainEffect, newcomer]; omega

/-- Nothing that has another name changes which castings count. -/
theorem leads_cons {c d : Creature} {e : EffectInstance} (h : d.effects = e :: c.effects) {f : EffectInstance}
    (hn : f.kind.name ≠ e.kind.name) : d.leads f = c.leads f := by
  unfold Creature.leads; rw [h, strongest_cons, ite_eq_right fun ha => hn ha.1.symm]

theorem Creature.Fresh.leads {k : EffectKind} {x t : CreatureId} {c : Creature} (h : ∀ e ∈ c.effects, e.kind.id ≠ k.id)
    (hn : ∀ e ∈ c.effects, e.kind.name ≠ k.name) :
    (c.gainEffect k x t).effects = newcomer k x t :: c.effects ∧ (∀ e ∈ c.effects, (c.gainEffect k x t).leads e = c.leads e) ∧
      (c.gainEffect k x t).leads (newcomer k x t) = true := by
  have hes : (c.gainEffect k x t).effects = newcomer k x t :: c.effects := by
    have : (c.effects.filter fun e => e.kind.id != k.id || k.stacks || (k.perSource && e.source != x)) = c.effects :=
      List.filter_eq_self.mpr fun e he => by simp [h e he]
    simp [Creature.gainEffect, this, newcomer]
  refine ⟨hes, fun e he => leads_cons hes (hn e he), ?_⟩
  unfold Creature.leads; rw [hes, newest_counts fun f hf hx => absurd hx (hn f hf)]; simp

theorem admits_newcomer {k : EffectKind} {x t : CreatureId} {c : Creature} (h : (c.gainEffect k x t).effects = newcomer k x t :: c.effects)
    (himm : k.conditionImmunities = []) : (c.gainEffect k x t).admits = c.admits := by
  funext t'
  unfold Creature.admits
  rw [h, List.any_cons, show (c.gainEffect k x t).conditionImmunities = c.conditionImmunities from rfl]
  simp [newcomer, himm]

/-- A fresh effect adds its contribution, and that of its conditions, once. -/
theorem contribution_gainEffect {k : EffectKind} {x t : CreatureId} {c : Creature}
    (hnew : c.Fresh k) (himm : k.conditionImmunities = [])
    (hown : rs.passivesOf (c.gainEffect k x t) = rs.passivesOf c)
    (hb : ∀ e ∈ c.effects, e.kind.ownContribution (c.gainEffect k x t) = e.kind.ownContribution c)
    (hkbenefit : k.ownContribution (c.gainEffect k x t) = k.ownContribution c) :
    rs.contribution (c.gainEffect k x t) = rs.contribution c + k.totalOn c := by
  obtain ⟨hes, h₁, h₂⟩ := Creature.Fresh.leads (x := x) (t := t) hnew.id hnew.name
  have ha := admits_newcomer hes himm
  have hh : (c.gainEffect k x t).heeds (newcomer k x t) = true := by
    unfold Creature.heeds; rw [h₂, Bool.and_true]; simp [EffectKind.hangs, newcomer, hnew.itself]
  rw [contribution_beside (fun e he h => absurd h (hnew.id e he)) himm (fun e he h => absurd h (hnew.alone e he)) h₁ hown hb,
    EffectInstance.share_all hh]
  congr 1
  change k.totalOn _ = _
  simp only [EffectKind.totalOn, hkbenefit, EffectKind.tagsOn, EffectKind.live, ha, EffectKind.hangs, hnew.itself]
  rfl

/-- An effect that hangs on another one, such as being Unconscious while Poisoned, adds the same while the other one is there, and
nothing at all without it. -/
theorem contribution_hanging {k : EffectKind} {x t : CreatureId} {c : Creature}
    (hid : ∀ e ∈ c.effects, e.kind.id ≠ k.id) (hname : ∀ e ∈ c.effects, e.kind.name ≠ k.name)
    (halone : ∀ e ∈ c.effects, e.kind.during ≠ some k.id) (hself : k.during ≠ some k.id) (himm : k.conditionImmunities = [])
    (hown : rs.passivesOf (c.gainEffect k x t) = rs.passivesOf c)
    (hb : ∀ e ∈ c.effects, e.kind.ownContribution (c.gainEffect k x t) = e.kind.ownContribution c)
    (hkbenefit : k.ownContribution (c.gainEffect k x t) = k.ownContribution c) :
    rs.contribution (c.gainEffect k x t) = rs.contribution c + if k.hangs c then k.totalOn c else {} := by
  obtain ⟨hes, h₁, h₂⟩ := Creature.Fresh.leads (x := x) (t := t) hid hname
  have ha := admits_newcomer hes himm
  have hg : k.hangs (c.gainEffect k x t) = k.hangs c := hangs_cons hes hself
  rw [contribution_beside (fun e he h => absurd h (hid e he)) himm (fun e he h => absurd h (halone e he)) h₁ hown hb]
  have hd : (c.gainEffect k x t).heeds (newcomer k x t) = k.hangs c := by
    unfold Creature.heeds; rw [h₂, Bool.and_true]; exact hg
  unfold EffectInstance.share; rw [hd]
  change _ + ((if k.hangs c = true then k.ownContribution (c.gainEffect k x t) else {}) + .sum ((k.tagsOn _).map (·.contribution))) = _
  simp only [EffectKind.totalOn, hkbenefit, EffectKind.tagsOn, EffectKind.live, ha, hg]
  have hz : ∀ l : List ConditionTag, l.filter (fun _ => false) = [] := fun l => List.filter_eq_nil_iff.mpr fun _ _ => by simp
  cases hc : k.hangs c <;> simp [Contribution.zero_add, hz]

/-- SRD "Combining Spell Effects": a weaker casting of a spell that lies there already brings no numbers. Its conditions count, as they
would from anybody. -/
theorem contribution_weaker {k : EffectKind} {x t : CreatureId} {c : Creature} {b : EffectInstance} (hps : k.perSource = true)
    (hst : k.stacks = false) (hb : b ∈ c.effects) (hn : b.kind.name = k.name) (hp : k.potency < b.kind.potency)
    (hx : ∀ e ∈ c.effects, e.kind.id = k.id → e.source ≠ x) (himm : k.conditionImmunities = []) (hd : k.during ≠ some k.id)
    (hdep : ∀ e ∈ c.effects, e.kind.during = some k.id → ∃ f ∈ c.effects, f.kind.id = k.id)
    (hown : rs.passivesOf (c.gainEffect k x t) = rs.passivesOf c)
    (hbenefit : ∀ e ∈ c.effects, e.kind.ownContribution (c.gainEffect k x t) = e.kind.ownContribution c) :
    rs.contribution (c.gainEffect k x t) = rs.contribution c + .sum ((k.tagsOn c).map (·.contribution)) ∧
      (c.plainArmor → k.armorBase = none ∧ k.armorFloor = none → rs.ac (c.gainEffect k x t) = rs.ac c) := by
  have hkeep : ∀ e ∈ c.effects, e.kind.id = k.id → k.stacks = true ∨ k.perSource = true ∧ e.source ≠ x :=
    fun e he h => .inr ⟨hps, hx e he h⟩
  have hes : (c.gainEffect k x t).effects = newcomer k x t :: c.effects := by
    have : (c.effects.filter fun e => e.kind.id != k.id || k.stacks || (k.perSource && e.source != x)) = c.effects :=
      List.filter_eq_self.mpr fun e he => by by_cases h : e.kind.id = k.id <;> simp [h, hps, hx e he]
    simp [Creature.gainEffect, this, newcomer]
  obtain ⟨a, ha⟩ := Option.isSome_iff_exists.mp (strongest_isSome hb hn)
  have hap : k.potency < a.kind.potency := Nat.lt_of_lt_of_le hp ((strongest_some ha).2.2 b hb hn)
  have hs : ∀ n, strongest n (c.gainEffect k x t).effects = strongest n c.effects := fun n => by
    rw [hes, strongest_cons, ite_eq_right]
    rintro ⟨h, h'⟩
    have h : k.name = n := h
    subst h; rw [ha] at h'
    have : a.kind.potency ≤ k.potency := by simpa [newcomer] using of_decide_eq_true h'
    omega
  have hlead : ∀ e ∈ c.effects, (c.gainEffect k x t).leads e = c.leads e := fun e _ => by unfold Creature.leads; rw [hs]
  have hno : (c.gainEffect k x t).heeds (newcomer k x t) = false := by
    have hne : a ≠ newcomer k x t := fun h => by subst h; simp [newcomer] at hap
    have : strongest (newcomer k x t).kind.name (c.gainEffect k x t).effects = some a := (hs _).trans ha
    unfold Creature.heeds Creature.leads; rw [this]; simp [newcomer, hst, hps] at hne ⊢; exact fun _ => hne
  have had := admits_newcomer hes himm
  constructor
  · rw [contribution_beside hkeep himm hdep hlead hown hbenefit]
    unfold EffectInstance.share; rw [hno]
    simp [newcomer, EffectKind.tagsOn, EffectKind.live, had, hangs_cons hes hd, Contribution.zero_add]
  · intro hpl hk
    rw [ac_beside hkeep himm hdep hlead hown hbenefit hpl hk, hno]; simp

theorem ac_gainEffect {k : EffectKind} {x t : CreatureId} {c : Creature}
    (hnew : c.Fresh k) (himm : k.conditionImmunities = [])
    (hown : rs.passivesOf (c.gainEffect k x t) = rs.passivesOf c)
    (hb : ∀ e ∈ c.effects, e.kind.ownContribution (c.gainEffect k x t) = e.kind.ownContribution c) (ha : c.plainArmor)
    (hk : k.armorBase = none ∧ k.armorFloor = none := by exact ⟨rfl, rfl⟩) :
    rs.ac (c.gainEffect k x t) = rs.ac c + (k.ownContribution (c.gainEffect k x t)).acBonus := by
  obtain ⟨_, h₁, h₂⟩ := Creature.Fresh.leads (x := x) (t := t) hnew.id hnew.name
  rw [ac_beside (fun e he h => absurd h (hnew.id e he)) himm (fun e he h => absurd h (hnew.alone e he)) h₁ hown hb ha hk]
  have : (c.gainEffect k x t).heeds (newcomer k x t) = true := by
    unfold Creature.heeds; rw [h₂, Bool.and_true]; simp [EffectKind.hangs, newcomer, hnew.itself]
  rw [this]; rfl

theorem mem_tick {x : CreatureId} {b : Boundary} {es : List EffectInstance} {e : EffectInstance}
    (h : e ∈ tick x b es) : ∃ e₀ ∈ es, e.kind = e₀.kind ∧ e.source = e₀.source ∧
      e.clock = e₀.clock ∧ e.turnsLeft ≤ e₀.turnsLeft ∧
      (e.clock = x → (∃ n, e.kind.expiry = .startOfSource n ∨ e.kind.expiry = .startOfBearer n) →
        b = .starts → e.turnsLeft < e₀.turnsLeft ∧ 1 ≤ e.turnsLeft) := by
  simp only [tick, List.mem_filterMap] at h
  obtain ⟨e₀, he, h⟩ := h
  refine ⟨e₀, he, ?_⟩
  grind

/-- Everything that the passing of a turn does to a creature: its effects wait one boundary
less for each that goes by, its budget is fresh, with the Speed that the effects leave it, if a turn of its own starts, be it
skipped or not, and so are its marks. Marks for one turn go with every turn. Whoever is `reactive` has a Reaction again in any turn. -/
theorem passTurn_creature? {p : Nat} (hn : s.nextTurn? = some p) (j : CreatureId) :
    s.passTurn.creature? j = (s.creature? j).map fun c =>
      { c with effects := tickAll (s.boundaries p) c.effects
               budget := if j ∈ s.skipped p ∨ s.order[p]? = some j
                 then { c with effects := tickAll (s.boundaries p) c.effects : Creature }.fresh else c.renewed
               marks := c.marks.filter fun m =>
                 m.scope.outlasts (j ∈ s.skipped p ++ (s.order[p]?).toList) } := by
  let m := ((s.mapEffects (tickAll (s.boundaries p))).refresh (s.skipped p)).wipe
    (s.skipped p ++ (s.order[p]?).toList)
  have hsame : s.SameBody m := ((s.mapEffects_same _).trans (State.refresh_same _ _)).trans
    (State.wipe_same _ _)
  have hn' : m.nextTurn? = some p := by
    rw [← hn]; unfold State.nextTurn?
    rw [show m.actsAt = s.actsAt from funext hsame.actsAt, hsame.turn, hsame.order]
  obtain ⟨id, x, hord, hx, _, he⟩ := advanceTurn_of_next hn'
  have hm : ∀ i, m.creature? i = (s.creature? i).map fun c =>
      { (if i ∈ s.skipped p then { c with effects := tickAll (s.boundaries p) c.effects : Creature }.refreshBudget
          else { c with effects := tickAll (s.boundaries p) c.effects }) with
        marks := c.marks.filter fun m =>
          m.scope.outlasts (i ∈ s.skipped p ++ (s.order[p]?).toList)
        budget := (if i ∈ s.skipped p then { c with effects := tickAll (s.boundaries p) c.effects : Creature }.refreshBudget
          else { c with effects := tickAll (s.boundaries p) c.effects }).renewed } := by
    intro i
    simp only [m, State.wipe_creature?, State.mapEffects_creature?, State.refresh_creature?, Option.map_map]
    congr 1; funext c; dsimp only [Function.comp]; split <;> rfl
  have hord : s.order[p]? = some id := hord
  rw [show s.passTurn = advanceTurn m by simp [State.passTurn, hn, m], he]
  change (m.updateCreature id Creature.refreshBudget).creature? j = _
  by_cases hj : j = id
  · subst hj
    rw [State.updateCreature_self, hm, Option.map_map]
    congr 1; funext c; simp only [Function.comp, hord, or_true, ite_true]; split <;> rfl
  · rw [State.updateCreature_ne _ _ _ hj, hm]
    congr 1; funext c
    have : ¬ s.order[p]? = some j := by rw [hord]; simpa using Ne.symm hj
    simp only [this, or_false]; split
    · unfold Creature.renewed; split <;> rfl
    · rfl

theorem passTurn_actor {p : Nat} (hn : s.nextTurn? = some p) :
    s.passTurn.actorId? = s.order[p]? := by
  have := (State.nextTurn?_eq_some hn).1
  obtain ⟨id, c, hid, hc, hl⟩ := State.actsAt_iff.mp this
  let m := ((s.mapEffects (tickAll (s.boundaries p))).refresh (s.skipped p)).wipe
    (s.skipped p ++ (s.order[p]?).toList)
  have hsame : s.SameBody m := ((s.mapEffects_same _).trans (State.refresh_same _ _)).trans
    (State.wipe_same _ _)
  have hn' : m.nextTurn? = some p := by
    rw [← hn]; unfold State.nextTurn?
    rw [show m.actsAt = s.actsAt from funext hsame.actsAt, hsame.turn, hsame.order]
  obtain ⟨_, _, _, _, _, he⟩ := advanceTurn_of_next hn'
  rw [show s.passTurn = advanceTurn m by simp [State.passTurn, hn, m], he]; rfl

theorem nextTurn_of_undecided (hwf : s.WF) (ho : s.outcome? = none) :
    ∃ p, s.nextTurn? = some p := by
  obtain ⟨id, c, hid, _, hl⟩ := State.teamAlive_iff.mp (State.outcome?_eq_none.mp ho).1
  obtain ⟨q, hq⟩ := hwf.exists_actsAt hid (Creature.acts_of_alive hl)
  cases hn : s.nextTurn? with
  | none => simp [State.nextTurn?_eq_none.mp hn q] at hq
  | some p => exact ⟨p, rfl⟩

/-- An effect that lasts until the start of the next turn of its source, or of its bearer, is gone
when that turn starts, on every creature. -/
theorem passTurn_expires {s : State} (hwf : s.WF) (ho : s.outcome? = none) {a j : CreatureId}
    (ha : s.passTurn.actorId? = some a) {c d : Creature} (hc : s.creature? j = some c)
    (hd : s.passTurn.creature? j = some d) {e : EffectInstance} (he : e ∈ d.effects)
    (hclk : e.clock = a) {n : Nat}
    (hx : e.kind.expiry = .startOfSource n ∨ e.kind.expiry = .startOfBearer n) :
    ∃ e₀ ∈ c.effects, e₀.kind = e.kind ∧ e₀.source = e.source ∧ e₀.clock = a ∧ 2 ≤ e₀.turnsLeft := by
  obtain ⟨p, hn⟩ := nextTurn_of_undecided hwf ho
  · rw [passTurn_creature? hn, hc] at hd
    cases hd
    have hord' : s.order[p]? = some a := (passTurn_actor hn).symm.trans ha
    obtain ⟨pre, hb⟩ : ∃ pre, s.boundaries p = pre ++ [(a, .starts)] :=
      ⟨_, by unfold State.boundaries; rw [hord']; rfl⟩
    change e ∈ tickAll (s.boundaries p) c.effects at he
    rw [hb, tickAll, List.foldl_append] at he
    obtain ⟨e₁, he₁, hk, hs, hcl, _, hlt⟩ := mem_tick he
    have ⟨h₁, h₂⟩ := hlt hclk ⟨n, hx⟩ rfl
    have back : ∀ (bs : List (CreatureId × Boundary)) (es : List EffectInstance),
        ∀ e ∈ bs.foldl (fun es b => tick b.1 b.2 es) es, ∃ e₀ ∈ es, e₀.kind = e.kind ∧
          e₀.source = e.source ∧ e₀.clock = e.clock ∧ e.turnsLeft ≤ e₀.turnsLeft := by
      intro bs
      induction bs with
      | nil => exact fun es e he => ⟨e, he, rfl, rfl, rfl, Nat.le_refl _⟩
      | cons b bs ih =>
        intro es e he
        obtain ⟨e₁, he₁, hk, hs, hcl, hle⟩ := ih _ e he
        obtain ⟨e₀, he₀, hk', hs', hcl', hle', _⟩ := mem_tick he₁
        exact ⟨e₀, he₀, hk'.symm.trans hk, hs'.symm.trans hs, hcl'.symm.trans hcl, by omega⟩
    obtain ⟨e₀, he₀, hk', hs', hcl', hle⟩ := back _ _ e₁ he₁
    exact ⟨e₀, he₀, hk'.trans hk.symm, hs'.trans hs.symm, by rw [hcl', ← hcl, hclk], by omega⟩

/-- One casting per kind: a new one replaces the old. Of an effect that counts by its source, one per source. -/
theorem gainEffect_unique {k : EffectKind} {x t : CreatureId} {c : Creature} {e : EffectInstance} {own : Bool} {l : Option Nat}
    (he : e ∈ (c.gainEffect k x t own l).effects) (hid : e.kind.id = k.id) (hs : k.perSource = false ∨ e.source = x)
    (hst : k.stacks = false := by rfl) :
    e = { kind := k, source := x, turnsLeft := k.expiry.turns own, clock := t, level := l } := by
  simp only [Creature.gainEffect, List.mem_cons, List.mem_filter] at he
  grind

theorem State.updateCreature_back {id j : CreatureId} {f : Creature → Creature} {d : Creature}
    (h : (s.updateCreature id f).creature? j = some d) :
    ∃ c, s.creature? j = some c ∧ (j = id ∧ d = f c ∨ j ≠ id ∧ d = c) := by
  by_cases hj : j = id
  · subst hj
    rw [updateCreature_self, Option.map_eq_some_iff] at h
    obtain ⟨c, hc, rfl⟩ := h; exact ⟨c, hc, .inl ⟨rfl, rfl⟩⟩
  · exact ⟨d, by rwa [updateCreature_ne _ _ _ hj] at h, .inr ⟨hj, rfl⟩⟩

/-- An attack roll uses up what ends when its target is attacked, by anybody or by whoever has put it there, and what
ends when its source attacks. -/
theorem attack_uses_up {ctx : Ctx} {via : AttackVia} {g : Guard} {c d : Creature} {first : D20}
    {second : Option D20} {extra : Int} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) {j : CreatureId} {x : Creature}
    (hx : (resolve rs s ctx { op := .attackRoll via, guard := g }
      (.d20 first second extra)).1.creature? j = some x) :
    ∀ e ∈ x.effects, (j = ctx.target → .attacked ∉ e.kind.endsOn) ∧
      (j = ctx.source → .attacks ∉ e.kind.endsOn) ∧
      (j = ctx.target → e.source = ctx.source → .attackedBySource ∉ e.kind.endsOn) := by
  simp only [resolve, hc, hd] at hx
  obtain ⟨y, hy, h₂⟩ := State.updateCreature_back hx
  obtain ⟨z, _, h₁⟩ := State.updateCreature_back hy
  clear hx hy
  intro e he
  have left : ∀ (m : Moment) (w : Creature), e ∈ (w.endOn m).effects → e ∈ w.effects ∧ m ∉ e.kind.endsOn := by
    intro m w h; simp only [Creature.endOn, List.mem_filter] at h; simp_all
  have own : ∀ (x : CreatureId) (w : Creature), e ∈ (w.endOn (.attackedBy x)).effects →
      e.source = x → .attackedBySource ∉ e.kind.endsOn := by
    intro x w h hs hin
    have := (List.mem_filter.mp h).2
    simp [hs, hin] at this
  rcases h₂ with ⟨hj, rfl⟩ | ⟨hj, rfl⟩
  · have h₃ := (left _ _ (left _ _ he).1)
    refine ⟨fun _ => h₃.2, fun hs => ?_, fun _ => own _ _ he⟩
    rcases h₁ with ⟨_, rfl⟩ | ⟨h, _⟩
    · exact (left _ _ h₃.1).2
    · exact absurd hs h
  · refine ⟨fun h => absurd h hj, fun hs => ?_, fun h => absurd h hj⟩
    rcases h₁ with ⟨_, rfl⟩ | ⟨h, _⟩
    · exact (left _ _ he).2
    · exact absurd hs h

/-- "Your next attack roll against it": an attack of somebody else does not use it up. -/
theorem others_attack {c : Creature} {e : EffectInstance} {x : CreatureId} (he : e ∈ c.effects) (hs : e.source ≠ x)
    (h : .attacked ∉ e.kind.endsOn) (hx : .attackedBy x ∉ e.kind.endsOn) :
    e ∈ ((c.endOn .attacked).endOn (.attackedBy x)).effects := by
  simp [Creature.endOn, he, hs, h, hx]

/-- Attacking an enemy, or making it save, restarts an effect that renews on that, but
only in a turn of the effect's source. Every other effect stays as it is. -/
theorem engage_renews {c d : Creature} {a : Option CreatureId} {e : EffectInstance} :
    e ∈ (c.engage a d).effects ↔ ∃ e₀ ∈ c.effects, e =
      if c.team ≠ d.team ∧ .engages ∈ e₀.kind.renewsOn ∧ a = some e₀.source
      then { e₀ with turnsLeft := e₀.kind.expiry.turns (a == some e₀.clock) } else e₀ := by
  by_cases ht : c.team = d.team <;>
    simp [Creature.engage, Creature.renewOn, ht, List.mem_map, eq_comm]

/-- An attack roll engages the target, whatever the roll. -/
theorem attack_engages {ctx : Ctx} {via : AttackVia} {g : Guard} {c d : Creature} {first : D20}
    {second : Option D20} {extra : Int} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (hne : ctx.source ≠ ctx.target) :
    ∃ x, (resolve rs s ctx { op := .attackRoll via, guard := g }
        (.d20 first second extra)).1.creature? ctx.source = some x ∧
      x.effects = (c.engage s.actorId? d).effects.filter (!·.kind.endsOn.contains .attacks) :=
  ⟨_, by simp only [resolve, hc, hd]; rw [State.updateCreature_ne _ _ _ hne, State.updateCreature_read hc], by simp [Creature.endOn]⟩

/-- So does a save. -/
theorem save_engages {ctx : Ctx} {a : Ability} {dc : DcSource} {g : Guard} {c d : Creature}
    {first : D20} {second : Option D20} {extra : Int} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) :
    (resolve rs s ctx { op := .saveRoll a dc, guard := g }
        (.d20 first second extra)).1.creature? ctx.source = some (c.engage s.actorId? d) := by
  simp only [resolve, hc, hd]; exact State.updateCreature_read hc _

/-- Extra dice are admitted exactly within the bounds that the effects give, and a
second d20 exactly when the mode calls for one. -/
theorem d20_admitted_iff {mode : RollMode} {x : Span} {first : D20} {second : Option D20}
    {extra : Int} : (Need.d20 mode x).reject (.d20 first second extra) = none ↔
      (mode = .normal ↔ second = none) ∧ x.lo ≤ extra ∧ extra ≤ x.lo + x.width := by
  simp only [Need.reject, Span.hi]
  by_cases h₁ : mode = .normal <;> by_cases h₂ : second = none <;>
    by_cases h₃ : x.lo ≤ extra ∧ extra ≤ x.lo + x.width <;> simp [h₁, h₂, h₃]

/-! ## Concentration -/

/-- Nobody keeps an effect that `id` was concentrating on. -/
theorem dropConcentration_clears {id j : CreatureId} {c : Creature}
    (h : (s.dropConcentration id).creature? j = some c) :
    ∀ e ∈ c.effects, e.kind.concentration = true → e.source ≠ id := by
  rw [State.dropConcentration_creature?, Option.map_eq_some_iff] at h
  obtain ⟨d, _, rfl⟩ := h
  intro e he
  have : e ∈ s.release id d.effects := by split at he <;> exact he
  exact fun hk => ((State.mem_release.mp this).2 hk).1

theorem lapse_clears {id j : CreatureId} {c : Creature} (h : (s.lapse id).creature? j = some c) :
    ∀ e ∈ c.effects, e.kind.concentration = true → e.source ≠ id := by
  unfold State.lapse at h; split at h
  · exact dropConcentration_clears h
  · rw [State.mapEffects_creature?, Option.map_eq_some_iff] at h
    obtain ⟨d, _, rfl⟩ := h
    intro e he; simp only [unfocus, List.mem_filter] at he; grind

/-- SRD "Concentration", "Another Concentration Effect": starting a new one ends
the old one. -/
theorem launch_drops_concentration {a j : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts}
    {c : Creature} (hconc : spec.concentration = true)
    (h : (launch rs s a spec ts fs).creature? j = some c) :
    ∀ e ∈ c.effects, e.kind.concentration = true → e.source ≠ a := by
  simp only [launch, hconc, ite_true] at h
  exact dropConcentration_clears h

/-- SRD "Concentration", "Incapacitated or Dead": it ends when damage brings the
creature to 0 Hit Points. -/
theorem damage_drops_concentration {t j : CreatureId} {n : Nat} {crit : Bool}
    {k : Nat} {c : Creature} (hdown : (s.dealDamage t n crit k).lifeOf t ≠ .alive)
    (h : (s.dealDamage t n crit k).creature? j = some c) :
    ∀ e ∈ c.effects, e.kind.concentration = true → e.source ≠ t := by
  unfold State.dealDamage at h hdown
  dsimp only at h hdown
  split at h
  · rename_i hl; rw [ite_eq_left hl] at hdown; exact absurd hl hdown
  · rw [State.untether, State.mapEffects_creature?, Option.map_eq_some_iff] at h
    obtain ⟨y, hy, rfl⟩ := h
    exact fun e he => dropConcentration_clears hy e (List.mem_filter.mp he).1

/-! ## Paying -/

theorem usesOf_spend (r : Resource) (m : Nat) (l : List (Resource × Nat)) :
    usesOf r (spendUses r m l) = usesOf r l - m := by
  induction l with
  | nil => simp [usesOf, spendUses]
  | cons p l ih => obtain ⟨k, v⟩ := p; simp only [usesOf, spendUses]; split <;> simp_all [usesOf]

theorem usesOf_spend_le (r r' : Resource) (m : Nat) (l : List (Resource × Nat)) :
    usesOf r (spendUses r' m l) ≤ usesOf r l := by
  induction l with
  | nil => simp [usesOf, spendUses]
  | cons p l ih => obtain ⟨k, v⟩ := p; simp only [spendUses]; split <;> simp only [usesOf] <;> split <;> omega

/-- What a creature that can pay `p` had, and what it has after paying. -/
theorem pay_exact {c : Creature} {p : Cost} (h : c.lacks p = none) :
    (c.pay p).budget.actions + p.budget.actions = c.budget.actions ∧
    (c.pay p).budget.bonusActions + p.budget.bonusActions = c.budget.bonusActions ∧
    (c.pay p).budget.reactions + p.budget.reactions = c.budget.reactions ∧
    (c.pay p).budget.attacksLeft + p.budget.attacksLeft = c.budget.attacksLeft ∧
    (c.pay p).budget.movement + c.stepsDue p = c.budget.movement ∧
    ∀ r n, p.resource = some (r, n) → (c.pay p).uses r + n = c.uses r := by
  have hu := usesOf_spend
  unfold Creature.lacks at h
  unfold Creature.pay Creature.uses TurnBudget.minus at *
  grind

/-- `c` can pay `p`. A part of the price that is 0 proves itself, so a proof names only what
the rule costs. -/
structure CanPay (c : Creature) (p : Cost) : Prop where
  /-- No condition bars a counter that the price takes. See `free_of_only`. -/
  free : ∀ e ∈ c.effects, ∀ x ∈ e.kind.barsOn c, p.takes x = false
  actions : p.budget.actions ≤ c.budget.actions := by exact Nat.zero_le _
  /-- An action from Action Surge is not the Magic action. -/
  magic : p.magicAction = true → p.budget.actions + c.budget.plain ≤ c.budget.actions := by first | nofun | assumption
  bonusActions : p.budget.bonusActions ≤ c.budget.bonusActions := by exact Nat.zero_le _
  reactions : p.budget.reactions ≤ c.budget.reactions := by exact Nat.zero_le _
  attacksLeft : p.budget.attacksLeft ≤ c.budget.attacksLeft := by exact Nat.zero_le _
  /-- Of the Speed that is used, see `Creature.stepsLeft`. -/
  movement : c.stepsDue p = 0 ∨ c.stepsDue p ≤ c.stepsLeft p.by_ := by exact .inl rfl
  credit : c.stepsDue p ≤ c.budget.movement := by exact Nat.zero_le _
  legendary : p.budget.legendary ≤ c.budget.legendary := by exact Nat.zero_le _
  extras : p.budget.extras ≤ c.budget.extras := by exact Nat.zero_le _
  resource : ∀ r n, p.resource = some (r, n) → n ≤ c.uses r := by nofun
  /-- After a Multiattack the attack is one of those owed. -/
  owes : c.budget.owes p.budget = true := by first | rfl | assumption
  /-- Nothing that is possible only once has been done yet. -/
  unused : ∀ m ∈ p.marks, m ∉ c.marks := by first | exact fun _ h => nomatch h | assumption
  /-- The attack that the player has chosen is not one with a price of its own. -/
  suited : c.misuses p = false := by first | rfl | assumption

theorem canPay_iff {c : Creature} {p : Cost} : c.lacks p = none ↔ CanPay c p := by
  have h : (c.effects.any fun e => (e.kind.barsOn c).any p.takes) = false ↔
      ∀ e ∈ c.effects, ∀ x ∈ e.kind.barsOn c, p.takes x = false := by simp
  constructor
  · intro hl
    have hf : (c.effects.any fun e => (e.kind.barsOn c).any p.takes) = false := by
      unfold Creature.lacks at hl; grind
    refine { free := h.mp hf, actions := ?_, magic := ?_, bonusActions := ?_, reactions := ?_, attacksLeft := ?_
             movement := ?_, credit := ?_, legendary := ?_, extras := ?_, resource := ?_, owes := ?_, unused := ?_, suited := ?_ } <;> unfold Creature.lacks at hl <;> grind
  · rintro ⟨hf, _, _, _, _, _, _, _, _, _, _, _, _, _⟩
    rw [← h] at hf; unfold Creature.lacks; grind

/-- The price takes no counter but `k`. `by decide`. -/
def Cost.only (p : Cost) (k : Counter) : Prop :=
  ∀ x ∈ [Counter.action, .bonusAction, .reaction, .attack, .movement, .casting, .striking, .chasing, .healing, .standing], p.takes x = true → x = k

instance (p : Cost) (k : Counter) : Decidable (p.only k) := inferInstanceAs (Decidable (∀ x ∈ _, _))

theorem free_of_only {c : Creature} {p : Cost} {k : Counter} (hp : p.only k)
    (h : ∀ e ∈ c.effects, k ∉ e.kind.barsOn c) :
    ∀ e ∈ c.effects, ∀ x ∈ e.kind.barsOn c, p.takes x = false := by
  intro e he x hx
  cases ht : p.takes x with
  | false => rfl
  | true => cases hp x (by cases x <;> simp) ht; exact absurd hx (h e he)

/-- An accepted action starts from a state in which the actor has paid. -/
theorem launch_paid {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts} {c : Creature}
    (hc : s.creature? a = some c) : ∃ d, (launch rs s a spec ts fs).creature? a = some d ∧
      d.budget = (c.pay (spec.upfront fs)).budget ∧ d.resources = (c.pay (spec.upfront fs)).resources := by
  have h := State.updateCreature_read hc (Creature.pay (spec.upfront fs))
  unfold launch; dsimp only
  split
  · exact ⟨{ c.pay (spec.upfront fs) with effects := State.release _ a (c.pay (spec.upfront fs)).effects },
      (State.dropConcentration_self _ a).trans (by rw [h]; rfl), rfl, rfl⟩
  · exact ⟨_, h, rfl, rfl⟩

/-! ## Reactions -/

/-- Ordinary responses still need a living bearer; forced consequences can also apply while it is
dying, and explicit posthumous responses require it to be down or dead. -/
theorem ReactionSpec.ordinary_responder_life (spec : ReactionSpec) (life : Life)
    (hf : spec.forced = false) :
    spec.allowsResponderLife life = true ↔ (life = .alive ↔ spec.posthumous = false) := by
  cases life <;> cases hp : spec.posthumous <;> simp [ReactionSpec.allowsResponderLife, hf, hp]

theorem ReactionSpec.forced_responder_life (spec : ReactionSpec) (life : Life)
    (hf : spec.forced = true) (hp : spec.posthumous = false) :
    spec.allowsResponderLife life = true ↔ life ≠ .dead := by
  simp [ReactionSpec.allowsResponderLife, hf, hp]

theorem ReactionSpec.posthumous_responder_life (spec : ReactionSpec) (life : Life)
    (hp : spec.posthumous = true) :
    spec.allowsResponderLife life = true ↔ life ≠ .alive := by
  simp [ReactionSpec.allowsResponderLife, hp]

/-- Whoever may react meets its responder-life policy, can pay, and the trigger is still true. In
particular nobody is asked about a hit that has become a miss. A condition that `spec` does not
pose proves itself. -/
structure MayReact (rs : RuleSet) (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec)
    (c d : Creature) : Prop where
  lifeAllowed : spec.allowsResponderLife c.life = true
  role : s.inRole r c ctx spec.role = true
  hit : spec.trigger = .attackHit →
    rs.outcomeOf s ctx = some .hit ∨ rs.outcomeOf s ctx = some .critical := by nofun
  miss : spec.trigger = .attackMissed → rs.outcomeOf s ctx = some .miss := by nofun
  requires : ∀ x ∈ spec.requires, s.meets r c x = true := by nofun
  sourceRequires : ∀ x ∈ spec.sourceRequires, s.meets ctx.source d x = true := by nofun
  pays : spec.forced = true ∨ c.lacks spec.price = none
  bonusTurn : spec.forced = true ∨ spec.price.budget.bonusActions = 0 ∨ s.actorId? = some r := by
    first | exact .inl rfl | exact .inr (.inl rfl) | exact .inr (.inr (by assumption)) | assumption
  /-- A spell with a Verbal component needs a place where there is sound. -/
  speaks : spec.forced = true ∨ (spec.verbal && s.hushed ctx.facts r) = false := by first | exact .inl rfl | exact .inr rfl | assumption
  provoker : spec.aim = .source → d.life = .alive := by nofun
  victim : spec.aim = .target → s.lifeOf ctx.target ≠ .dead := by nofun
  /-- The table does not object. A forced consequence does not ask. -/
  placed : spec.forced = true ∨ ctx.facts.says r (.cannotReact spec.id) = false := by
    first | exact .inl rfl | exact .inr rfl | exact .inr (by assumption)
  /-- A charmed creature does not harm the charmer. -/
  willing : spec.aim = .source → s.willing r ctx.source spec.body = true := by nofun
  /-- The one that it happened to is what the rule asks for. -/
  targetRequires : spec.targetRequires = [] ∨ ∃ e, s.creature? ctx.target = some e ∧
    ∀ x ∈ spec.targetRequires, s.meets ctx.target e x = true := by first | exact .inl rfl | assumption
  /-- The roll is one that the rule is about. -/
  occasion : spec.suits ctx = true := by first | rfl | assumption
  /-- Nobody has made the save after all. -/
  failed : spec.trigger = .saveFailed → ctx.saved = some false := by nofun
  unmade : spec.trigger = .checkFailed → ctx.saved = some false := by nofun
  /-- The attack that has done its damage did hit. -/
  struck : spec.trigger = .struck →
    rs.outcomeOf s ctx = some .hit ∨ rs.outcomeOf s ctx = some .critical := by nofun
  /-- It has an attack for the answer, if the answer is one. -/
  armed : s.choices ctx r spec c ≠ some [] := by first | exact nofun | assumption
  fresh : s.unspoiled ctx r spec = true := by first | rfl | assumption
  foe : spec.foe = true → ∃ e, s.creature? ctx.target = some e ∧ e.team ≠ c.team := by nofun
  /-- Neither is away from the other, see `State.together`. -/
  near : spec.forced = true ∨ s.together r ctx.source = true := by
    first | exact .inl rfl | exact .inr (by simp [State.together]) | assumption
  /-- Whoever leaves the reach does it in a way that provokes. -/
  provoked : spec.chases = true → rs.slips ctx d = false := by first | exact nofun | assumption
  /-- There is somebody that it is about. -/
  crowd : ∀ who, spec.aim = .each who → spec.forced = true → s.everybody ctx r spec who ≠ [] := by nofun
  /-- It holds somebody. -/
  hangs : ∀ k, spec.aim = .bearer k → (s.bearer r k).isSome = true := by nofun

/-- A response that is actually offered retains the original up-or-posthumous restriction.
Forced ongoing consequences use the broader policy instead. -/
theorem MayReact.alive (h : MayReact rs s ctx r spec c d) (hf : spec.forced = false) :
    c.life = .alive ↔ spec.posthumous = false :=
  (spec.ordinary_responder_life c.life hf).mp h.lifeAllowed

theorem mayReact_iff {ctx : Ctx} {r : CreatureId} {spec : ReactionSpec} {c d : Creature}
    (hc : s.creature? r = some c) (hd : s.creature? ctx.source = some d) :
    eligible rs s ctx r spec = true ↔ MayReact rs s ctx r spec c d := by
  have hs : s.lifeOf ctx.source = d.life := by simp [State.lifeOf, hd]
  constructor
  · intro h
    simp only [eligible, hc, hd, Bool.and_eq_true, beq_iff_eq, List.all_eq_true, Bool.or_eq_true] at h
    refine { lifeAllowed := ?_, role := ?_, hit := ?_, miss := ?_, requires := ?_, sourceRequires := ?_
             pays := ?_, bonusTurn := ?_, speaks := ?_, provoker := ?_, victim := ?_, placed := ?_, willing := ?_
             targetRequires := ?_, occasion := ?_, failed := ?_, unmade := ?_, struck := ?_, armed := ?_, fresh := ?_, foe := ?_, near := ?_, provoked := ?_, crowd := ?_, hangs := ?_ } <;>
      grind [RuleSet.stands, RuleSet.holds, State.standing, Option.any_eq_true, List.isEmpty_iff]
  · rintro ⟨hal, hrole, hhit, hmiss, hreq, hsreq, hpay, hbonus, hspeak, hprov, hvic, hplace, hwill, ht', hocc, hfail, hun, hstr, harm, hfresh, hfoe, hnear, hslip, hcrowd, hhang⟩
    have hslip : (!(spec.chases && rs.slips ctx d)) = true := by cases h : spec.chases <;> simp_all
    have hstands : rs.stands s ctx spec.trigger = true := by
      cases ht : spec.trigger <;> simp_all [RuleSet.stands, RuleSet.holds]
    have hstanding : s.standing ctx r spec = true := by
      cases ha : spec.aim <;> simp_all [State.standing]
      cases hf : spec.forced <;> simp_all
    have hfoe : spec.foe = false ∨ ∃ x, s.creature? ctx.target = some x ∧ x.team ≠ c.team := by
      cases hg : spec.foe
      · exact .inl rfl
      · exact .inr (hfoe hg)
    have hwill : spec.aim ≠ .source ∨ s.willing r ctx.source spec.body = true := by
      by_cases ha : spec.aim = .source
      · exact .inr (hwill ha)
      · exact .inl ha
    have hpay : spec.forced = true ∨ (c.lacks spec.price = none ∧
        (spec.price.budget.bonusActions = 0 ∨ s.actorId? = some r)) ∧
        (spec.verbal && s.hushed ctx.facts r) = false :=
      hpay.elim .inl fun h => hbonus.elim .inl fun ht => hspeak.elim .inl fun h' => .inr ⟨⟨h, ht⟩, h'⟩
    simp only [eligible, hc, hd, hal, hslip, Bool.and_eq_true, beq_iff_eq, List.all_eq_true, Bool.or_eq_true,
      List.isEmpty_iff, Option.any_eq_true, Bool.not_eq_true', bne_iff_ne]
    exact ⟨⟨⟨⟨⟨⟨⟨⟨⟨⟨⟨⟨⟨⟨⟨trivial, hnear⟩, hrole⟩, hstands⟩, hstanding⟩, hplace⟩, hreq⟩, hsreq⟩, ht'⟩, hocc⟩, hfresh⟩, trivial⟩, hfoe⟩, harm⟩, hwill⟩, hpay⟩

/-- Nobody is asked to react against a creature that is down, or to act on a dead one. -/
theorem offer_counterpart (h : s.Ready rs) {r : CreatureId} {spec : ReactionSpec} {ctx : Ctx}
    {rest : List Frame} (hs : s.stack = .offer r spec ctx :: rest) :
    (spec.posthumous = false → s.lifeOf r = .alive) ∧ (spec.aim = .source → s.lifeOf ctx.source = .alive) ∧
      (spec.aim = .target → s.lifeOf ctx.target ≠ .dead) := by
  cases h with
  | finished _ empty => rw [hs] at empty; cases empty
  | pending live _ hole =>
    have hf : spec.forced = false := (live.frames (.offer r spec ctx) (by simp [hs])).2.2.2.2
    simp only [State.AtHole, hs, Frame.need] at hole
    split at hole
    · rename_i he
      obtain ⟨c, d, hc, hd⟩ : ∃ c d, s.creature? r = some c ∧ s.creature? ctx.source = some d := by
        unfold eligible at he; split at he
        · exact ⟨_, _, ‹_›, ‹_›⟩
        · cases he
      have := (mayReact_iff hc hd).mp he
      have hal := this.alive hf
      exact ⟨fun hp => by simpa [State.lifeOf, hc] using hal.mpr hp,
        fun ha => by simpa [State.lifeOf, hd] using this.provoker ha, this.victim⟩
    · cases hole

/-- SRD "Reactions": using one spends the Reaction, so the reactor is not asked
again before its next turn. `hreact`: it is a Reaction, not a choice about the creature's own roll. -/
theorem reaction_spent {ctx : Ctx} {r : CreatureId} {spec : ReactionSpec} {c d : Creature}
    (hreact : 0 < spec.cost.budget.reactions) (hf : spec.forced = false)
    (hc : s.creature? r = some c) (hd : s.creature? ctx.source = some d)
    (he : eligible rs s ctx r spec = true) :
    (c.pay spec.price).budget.reactions < c.budget.reactions := by
  have hp := ((mayReact_iff hc hd).mp he).pays
  simp only [hf, Bool.false_eq_true, false_or] at hp
  have := (pay_exact hp).2.2.1
  have hp : spec.price.budget.reactions = spec.cost.budget.reactions := rfl
  omega

/-! ## Conditions that keep a creature from acting -/

/-- A price is refused as barred exactly when an effect on the payer bars a counter that
the price takes. -/
theorem barred_iff {c : Creature} {p : Cost} : c.lacks p = some .barred ↔
    ∃ e ∈ c.effects, ∃ x ∈ e.kind.barsOn c, p.takes x = true := by
  have : (c.effects.any fun e => (e.kind.barsOn c).any p.takes) = true ↔
      ∃ e ∈ c.effects, ∃ x ∈ e.kind.barsOn c, p.takes x = true := by simp
  rw [← this]; unfold Creature.lacks; grind

theorem incapacitates_iff {k : EffectKind} {c : Creature} :
    k.incapacitates c = true ↔ ∀ x ∈ Counter.incapacitated, x ∈ k.barsOn c := by
  simp [EffectKind.incapacitates]

/-- SRD "Incapacitated [Condition]", "Inactive": every action that costs an Action, a
Bonus Action or an owed attack is refused. `endTurn_accepted` still holds. -/
theorem incapacitated_refused {a : CreatureId} {actor : Creature} {spec : ActionSpec}
    {id : ActionId} {ts : List CreatureId} {fs : Facts} {e : EffectInstance} (hw : s.winner = none)
    (ha : s.actorId? = some a) (hc : s.creature? a = some actor) (hspec : rs.action? id = some spec)
    (he : e ∈ actor.effects) (hk : e.kind.incapacitates actor = true)
    (hp : 0 < spec.cost.budget.actions ∨ 0 < spec.cost.budget.bonusActions ∨
      0 < spec.cost.budget.attacksLeft) (s' : State) :
    step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  have ⟨x, hx, hp⟩ : ∃ x ∈ Counter.incapacitated, (spec.price fs).takes x = true := by
    rcases hp with hp | hp | hp
    · exact ⟨.action, by decide, decide_eq_true (Nat.lt_of_lt_of_le hp (Nat.le_add_right ..))⟩
    · exact ⟨.bonusAction, by decide, decide_eq_true hp⟩
    · exact ⟨.attack, by decide, decide_eq_true hp⟩
  cases (step_ok_iff hw).mp h with
  | use _ ha' hc' hspec' _ pays =>
    cases ha.symm.trans ha'; cases hc.symm.trans hc'; cases hspec.symm.trans hspec'
    rw [(barred_iff (p := spec.price _)).mpr ⟨e, he, x, incapacitates_iff.mp hk x hx, hp⟩] at pays; cases pays
  | roll hole => rename_i hn ok; revert ok; cases ‹Need› <;> simp [Need.reject]

/-- … and it is offered no Reaction. Forced consequences still run. -/
theorem incapacitated_no_reaction {ctx : Ctx} {r : CreatureId}
    {spec : ReactionSpec} {c : Creature} {e : EffectInstance} (hreact : 0 < spec.cost.budget.reactions)
    (hf : spec.forced = false) (hc : s.creature? r = some c) (he : e ∈ c.effects)
    (hk : e.kind.incapacitates c = true) : eligible rs s ctx r spec = false := by
  have := (barred_iff (p := spec.price)).mpr ⟨e, he, .reaction, incapacitates_iff.mp hk _ (by decide),
    decide_eq_true hreact⟩
  unfold eligible; split
  · simp_all
  · rfl

/-- SRD "Incapacitated [Condition]", "No Concentration". -/
theorem incapacitated_drops_concentration {t x j : CreatureId} {k : EffectKind} {l : Option Nat} {b c : Creature}
    (hw : s.warded t k x = false) (hb : s.creature? t = some b) (hk : k.incapacitates (b.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l) = true) (h : (s.giveEffect t k x l).creature? j = some c) :
    ∀ e ∈ c.effects, e.kind.concentration = true → e.source ≠ t := by
  simp only [State.giveEffect, hw, Bool.false_eq_true, ite_false, State.updateCreature_self, hb, Option.map_some, Option.any_some, hk, ite_true] at h
  rw [State.untether, State.mapEffects_creature?, Option.map_eq_some_iff] at h
  obtain ⟨y, hy, rfl⟩ := h
  exact fun e he => lapse_clears hy e (List.mem_filter.mp he).1

/-- What ends on being Incapacitated is gone from the bearer. -/
theorem incapacitated_ends {t x : CreatureId} {k : EffectKind} {l : Option Nat} {b c : Creature}
    (hw : s.warded t k x = false) (hb : s.creature? t = some b) (hk : k.incapacitates (b.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l) = true) (h : (s.giveEffect t k x l).creature? t = some c) :
    ∀ e ∈ c.effects, .incapacitated ∉ e.kind.endsOn := by
  simp only [State.giveEffect, hw, Bool.false_eq_true, ite_false, State.updateCreature_self, hb, Option.map_some, Option.any_some, hk, ite_true] at h
  obtain ⟨f, hf, hl⟩ := State.lapse_self (((s.updateCreature t (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l)).updateCreature t (Creature.endOn .incapacitated))) t
  rw [State.untether, State.mapEffects_creature?, hl] at h
  simp only [State.updateCreature_self, hb, Option.map_some, Option.some.injEq] at h
  subst h
  intro e he
  have h := (List.mem_filter.mp (hf _ e (List.mem_filter.mp he).1)).2
  simpa using h

/-- A failed guard skips the operation: no dice are asked for. Only a cantrip of somebody with Potent Cantrip still
does damage. -/
theorem need_guarded {ctx : Ctx} {i : Instr} (h : rs.holds s ctx i.guard = false)
    (hz : ∀ c, rs.grazes s ctx c i = false) :
    need rs s ctx i = none := by
  unfold need; split <;> simp [h, hz]

/-! ## The stack -/

/-- A frame that still needs its input stays on top. -/
theorem unwind_hole {f : Frame} {rest : List Frame} (h : (f.need rs s).isSome = true) :
    unwind rs (f :: rest) s = { s with stack := f :: rest } := by
  cases f with
  | offer r spec ctx =>
    simp only [Frame.need] at h
    unfold unwind unwindWith; split <;> simp_all
  | proc ctx todo =>
    cases todo with
    | nil => cases h
    | cons i todo =>
      have : (need rs s ctx i).isSome = true := h
      have hc : i.op ≠ .cancel := by
        intro hc; unfold need at this; repeat' split at this
        all_goals simp_all
      simp [unwind, unwindWith, runAuto, this, hc]
  | volley a ps ts fs body =>
    have : (s.creature? a).isSome = true := by simpa [Frame.need] using h
    simp [unwind, unwindWith, this]
  | cast => cases h
  | window r =>
    simp only [Frame.need] at h
    unfold unwind unwindWith; split <;> simp_all

/-- A down actor's automatic end uses the shared end frames and stops at their real next question.
The nonempty pending frame keeps the turn from advancing; later answers see `ending = true`. -/
theorem implicit_end_waits {u : State} (ho : s.outcome? = none)
    (hu : unwind rs s.stack s = u) (hs : u.stack = [])
    (he : u.ending = false) (hd : u.aliveAt u.turn = false)
    {f : Frame} {rest : List Frame} (hf : (endTurn rs u u.heard).stack = f :: rest)
    (hn : (f.need rs (endTurn rs u u.heard)).isSome = true) :
    settle rs s = endTurn rs u u.heard := by
  have hturn : unwindTurn rs s = endTurn rs u u.heard := by
    unfold unwindTurn
    rw [hu, ite_eq_left ⟨hs, he, hd⟩]
    dsimp only
    rw [hf, unwind_hole hn]
    have hself : { endTurn rs u u.heard with stack := (endTurn rs u u.heard).stack } =
        endTurn rs u u.heard := rfl
    rw [hf] at hself
    exact hself
  unfold settle; rw [ho]; dsimp only
  rw [hturn]
  simp [hf]

/-- Declining resumes exactly the interrupted frame. Nothing else changes. -/
theorem decline_resumes (hs : s.Ready rs) {r : CreatureId} {spec : ReactionSpec} {ctx : Ctx}
    {f : Frame} {rest : List Frame} (hstack : s.stack = .offer r spec ctx :: f :: rest)
    (hf : (f.need rs s).isSome = true) (free : spec.compulsory = false) :
    step rs s .decline = .ok { s with stack := f :: rest } := by
  rw [decline_accepted hs hstack free]
  have ho : s.outcome? = none := by
    cases hs with
    | pending live => exact live.undecided
    | finished _ empty => rw [hstack] at empty; cases empty
  have ho' : ({ s with stack := f :: rest } : State).outcome? = none := ho
  have hf' : (f.need rs { s with stack := f :: rest }).isSome = true := by
    cases f with
    | offer | volley | cast | window => exact hf
    | proc ctx todo => cases todo <;> exact hf
  unfold settle unwindTurn; rw [ho']; dsimp only
  rw [unwind_hole hf']; simp

/-- A finished procedure hands over to the frame below it. -/
theorem unwind_done (ctx : Ctx) (rest : List Frame) :
    unwind rs (.proc ctx [] :: rest) s = unwind rs rest s := rfl

/-! ## Casting and cancelling -/

/-- What is no spell has no invalid target: it is refused (`State.badTarget`, `State.suits`). -/
theorem State.aimed_mundane (s : State) {a : CreatureId} {spec : ActionSpec} {fs : Facts} {ts : List CreatureId}
    (h : spec.magic.casts = false) : s.aimed a spec fs ts = ts :=
  List.filter_eq_self.mpr fun t _ => by simp [State.invalid, h]

theorem State.mem_aimed {a t : CreatureId} {spec : ActionSpec} {fs : Facts} {ts : List CreatureId} :
    t ∈ s.aimed a spec fs ts ↔ t ∈ ts ∧ s.invalid a spec fs t = false := by
  simp [State.aimed]

/-- Answers to a casting come first, with the price already paid except for the slot. Only then the
spell takes effect. -/
theorem launch_stack {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts} :
    ∃ m, (s.updateCreature a (Creature.pay (spec.upfront fs))).Drops a m ∧
      (launch rs s a spec ts fs).stack =
        if spec.magic.casts then spawn rs m { source := a, target := a, facts := spec.told fs } .casts ++
          [.cast a spec ts (spec.told fs)] else actionFrames rs m a spec ts (spec.told fs) := by
  let paid := s.updateCreature a (Creature.pay (spec.upfront fs))
  refine ⟨if spec.concentration then paid.dropConcentration a else paid, ?_, rfl⟩
  split
  · exact paid.dropConcentration_drops a
  · exact (State.SameBody.refl paid).drops a

/-- What an action does for its targets: answers to its announcement, and its body. -/
theorem mem_actionFrames {m : State} {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId}
    {fs : Facts} {f : Frame} (h : f ∈ actionFrames rs m a spec ts fs) :
    (∃ m ctx t, f ∈ spawn rs m ctx t) ∨
      (∃ t, f = .proc { source := a, target := t, facts := fs } spec.body) ∨
      ∃ ps us, f = .volley a ps us fs spec.body := by
  have hsp : ∀ ctx, f ∈ spawn? rs m ctx (spec.announces.map .announced) →
      ∃ m ctx t, f ∈ spawn rs m ctx t := by
    intro ctx hf
    cases hn : spec.announces <;> simp only [hn, spawn?, Option.map, Option.elim] at hf
    · cases hf
    · exact ⟨_, _, _, hf⟩
  unfold actionFrames at h; dsimp only at h
  rcases List.mem_append.mp h with h | h
  · obtain ⟨_, _, h⟩ := List.mem_flatMap.mp h; exact .inl (hsp _ h)
  · split at h
    · obtain ⟨_, _, rfl⟩ := List.mem_map.mp h; exact .inr (.inl ⟨_, rfl⟩)
    · split at h
      · cases h
      · exact .inr (.inr ⟨_, _, List.mem_singleton.mp h⟩)

/-- The same for all that a command puts on the stack. A spell waits there for its answers. -/
theorem mem_launch {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts} {f : Frame}
    (h : f ∈ (launch rs s a spec ts fs).stack) :
    (∃ m ctx t, f ∈ spawn rs m ctx t) ∨
      (∃ t, f = .proc { source := a, target := t, facts := spec.told fs } spec.body) ∨
      (∃ ps us, f = .volley a ps us (spec.told fs) spec.body) ∨ f = .cast a spec ts (spec.told fs) := by
  obtain ⟨m, _, hm⟩ := launch_stack (rs := rs) (s := s) (a := a) (spec := spec) (ts := ts) (fs := fs)
  rw [hm] at h; split at h
  · rcases List.mem_append.mp h with h | h
    · exact .inl ⟨_, _, _, h⟩
    · exact .inr (.inr (.inr (List.mem_singleton.mp h)))
  · rcases mem_actionFrames h with h | h | h
    · exact .inl h
    · exact .inr (.inl h)
    · exact .inr (.inr (.inl h))

/-- The answers to what has been fired are answers to a trigger. -/
theorem mem_spawn? {ctx : Ctx} {t : Option Trigger} {f : Frame} (h : f ∈ spawn? rs s ctx t) :
    ∃ u, f ∈ spawn rs s ctx u := by
  cases t with
  | none => cases h
  | some t =>
    simp only [spawn?, Option.elim, List.mem_append] at h
    rcases h with h | h
    · split at h
      · exact ⟨_, h⟩
      · cases h
    · exact ⟨_, h⟩

theorem mem_turnFrames {t : Trigger} {fs : Facts} {f : Frame} (h : f ∈ turnFrames rs s t fs) :
    ∃ ctx, f ∈ spawn rs s ctx t := by
  unfold turnFrames at h
  cases ha : s.actorId? <;> simp only [ha, Option.elim] at h
  · cases h
  · exact ⟨_, h⟩

/-- An enemy of the source is any creature of the other team. -/
theorem enemy_iff {ctx : Ctx} {r : CreatureId} {c : Creature} :
    s.inRole r c ctx .enemyOfSource = true ↔
      ∃ d, s.creature? ctx.source = some d ∧ d.team ≠ c.team := by
  cases h : s.creature? ctx.source <;> simp [State.inRole, h]

/-- A cancelled action does nothing more: all is gone down to the spell that was cast, and the spell. -/
theorem unwind_cancel {ctx : Ctx} {g : Guard} {todo : List Instr} {rest : List Frame}
    (hg : rs.holds s ctx g = true) :
    unwind rs (.proc ctx ({ op := .cancel, guard := g } :: todo) :: rest) s =
      { s with stack := belowCast rs s rest } := by
  have hr : runAuto rs ctx ({ op := .cancel, guard := g } :: todo) s =
      (s, ctx, { op := .cancel, guard := g } :: todo) := by
    rw [runAuto, ite_eq_left (.inr ⟨rfl, hg⟩)]
  unfold unwind unwindWith; rw [hr]; rfl

/-- Exactly the answers to the spell and the spell are gone. What lies below, the others who may take a
legendary action, goes on with the first of them that still can. A spell that was cast with a command
has nothing below it. -/
theorem belowCast_eq {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts}
    {above below : List Frame} (h : ∀ f ∈ above, f.isCast = false) :
    belowCast rs s (above ++ .cast a spec ts fs :: below) = below.dropWhile fun f => (f.need rs s).isNone := by
  have : (above ++ Frame.cast a spec ts fs :: below).dropWhile (fun f => !f.isCast) =
      .cast a spec ts fs :: below := by
    induction above with
    | nil => rfl
    | cons f l ih => simp [h f (by simp), ih fun g hg => h g (by simp [hg])]
  simp [belowCast, this]

/-- If the guard fails the interrupted action goes on as if nothing had happened. -/
theorem unwind_not_cancelled {ctx : Ctx} {g : Guard} {rest : List Frame}
    (hg : rs.holds s ctx g = false) :
    unwind rs (.proc ctx [{ op := .cancel, guard := g }] :: rest) s = unwind rs rest s := by
  have hr : runAuto rs ctx [{ op := .cancel, guard := g }] s = (s, ctx, []) := by
    rw [runAuto, ite_eq_right (by simp [need_guarded (i := ⟨.cancel, g⟩) hg fun _ => by simp [RuleSet.grazes], hg]), exec,
      ite_eq_left hg]; rfl
  unfold unwind; rw [unwindWith, hr]

/-! ## Starts and ends of turns -/

/-- Every rule for the start or end of a turn that applies is on the stack. -/
theorem turnFrames_mem {t : Trigger} {a r : CreatureId} {spec : ReactionSpec}
    (ha : s.actorId? = some a) (hmem : spec ∈ rs.reactions) (ht : spec.trigger = t)
    (hr : r < s.roster.length)
    (he : eligible rs s { source := a, target := a } r spec = true) {f : Frame}
    (hf : f ∈ if spec.forced then consequences s { source := a, target := a } r spec
      else [.offer r spec { source := a, target := a }]) : f ∈ turnFrames rs s t := by
  simp only [turnFrames, ha, Option.elim, spawn, List.mem_flatMap, State.mem_responders,
    List.mem_filter, decide_eq_true_eq]
  exact ⟨r, hr, spec, ⟨hmem, ht, he⟩, hf⟩

/-- An answer that speaks for no effect, or for several creatures, is one frame. -/
theorem one_consequence {ctx : Ctx} {r : CreatureId} {spec : ReactionSpec} (h : spec.onBehalf = none ∨ spec.aim.isEach = true) :
    consequences s ctx r spec = [consequence s ctx r spec] := by
  unfold consequences; split
  · rfl
  · rfl
  · rename_i hn; rcases h with h | h
    · simp_all
    · cases ha : spec.aim <;> simp [ha, Aim.isEach] at h; exact (hn _ ha).elim

theorem consequences_about {ctx : Ctx} {r : CreatureId} {spec : ReactionSpec} {z : Ctx} {body : List Instr}
    (h : .proc z body ∈ consequences s ctx r spec) (hz : z.about = none) : .proc z body = consequence s ctx r spec := by
  rcases mem_consequences h with h | ⟨_, _, _, _, _, _, _, _, _, _, h, _, _, _, ha, _⟩
  · exact h
  · cases h; rw [ha] at hz; cases hz

/-- Whoever bears an effect from several creatures answers to each of them, with that one's numbers and the level of its casting. -/
theorem asked_for_each {ctx : Ctx} {r : CreatureId} {spec : ReactionSpec} {c : Creature} {e : EffectInstance} (hc : s.creature? r = some c)
    (he : e ∈ c.effects) (hb : spec.onBehalf = some e.kind.id) (ha : spec.aim.isEach = false) (hsrc : e.source < s.roster.length) :
    plea s ctx r spec e.kind.id e.source ∈ consequences s ctx r spec := by
  have hm : e.source ∈ s.causers r e.kind.id := List.mem_filter.mpr ⟨List.mem_range.mpr hsrc, by
    rw [hc, Option.any_some]; exact List.any_eq_true.mpr ⟨e, he, by simp⟩⟩
  unfold consequences; split
  · rename_i h; simp [h, Aim.isEach] at ha
  · rename_i h _; rw [hb] at h; cases h
  · rename_i k h _; rw [hb] at h; cases h
    rw [ite_eq_right (List.ne_nil_of_mem hm)]
    exact List.mem_map_of_mem hm

/-- A procedure on behalf of an effect has the effect's source as its source. -/
theorem causer_eq {r : CreatureId} {c : Creature} {e : EffectInstance} (hc : s.creature? r = some c)
    (he : e ∈ c.effects) (huniq : ∀ e' ∈ c.effects, e'.kind.id = e.kind.id → e' = e)
    (hsrc : e.source < s.roster.length) : s.causer r (some e.kind.id) = e.source := by
  have hf : c.effects.find? (·.kind.id == e.kind.id) = some e := by
    cases h : c.effects.find? (·.kind.id == e.kind.id) with
    | none => have := List.find?_eq_none.mp h e he; simp at this
    | some e' =>
      rw [huniq e' (List.mem_of_find?_eq_some h) (by simpa using List.find?_some h)]
  simp [State.causer, hc, hf, hsrc]

/-- … and what it does has the level of that effect. -/
theorem sprung_eq {r : CreatureId} {c : Creature} {e : EffectInstance} {spec : ReactionSpec} (hc : s.creature? r = some c)
    (he : e ∈ c.effects) (huniq : ∀ e' ∈ c.effects, e'.kind.id = e.kind.id → e' = e) (hm : spec.magic.level = none)
    (hb : spec.onBehalf = some e.kind.id) (hr : ∀ x ∈ spec.requires, x.effect? = none ∨ x.effect? = some e.kind.id) :
    s.sprung r spec = e.level := by
  have hf : c.effects.find? (·.kind.id == e.kind.id) = some e := by
    cases h : c.effects.find? (·.kind.id == e.kind.id) with
    | none => have := List.find?_eq_none.mp h e he; simp at this
    | some e' => rw [huniq e' (List.mem_of_find?_eq_some h) (by simpa using List.find?_some h)]
  unfold State.sprung; rw [hm, Option.none_or, hb]
  cases h : e.level with
  | some n => simp [hc, hf, h]
  | none =>
    refine List.findSome?_eq_none_iff.mpr fun k hk => ?_
    have : k = e.kind.id := by
      rcases List.mem_append.mp hk with hk | hk
      · simpa using hk
      · obtain ⟨x, hx, hxk⟩ := List.mem_filterMap.mp hk
        rcases hr x hx with h' | h' <;> rw [h'] at hxk <;> cases hxk; rfl
    subst this; simp [hc, hf, h]

/-- The turn does not pass while something at its end waits for an answer. -/
theorem endTurn_waits (hw : s.winner = none) (ho : s.outcome? = none) (hs : s.stack = [])
    {f : Frame} {rest : List Frame} (hf : (endTurn rs s).stack = f :: rest)
    (hn : (f.need rs s).isSome = true) :
    step rs s (.command .endTurn) = .ok { s with stack := f :: rest, ending := true, heard := {} } := by
  rw [endTurn_accepted hw hs]
  have ho' : (endTurn rs s).outcome? = none := ho
  have hn' : (f.need rs (endTurn rs s)).isSome = true := by
    cases f with
    | offer | volley | cast | window => exact hn
    | proc ctx todo => cases todo <;> exact hn
  unfold settle unwindTurn; rw [ho']; dsimp only
  rw [show (endTurn rs s).stack = f :: rest from hf, unwind_hole hn']; simp [endTurn]


def State.AdjacentTurn (s : State) (p : Nat) : Prop :=
  (p = s.turn + 1 ∧ p < s.order.length) ∨ (s.turn + 1 = s.order.length ∧ p = 0)

instance (s : State) (p : Nat) : Decidable (s.AdjacentTurn p) :=
  inferInstanceAs (Decidable ((_ ∧ _) ∨ (_ ∧ _)))

private theorem adjacent_next {s : State} {p : Nat} (h : s.AdjacentTurn p)
    (ha : s.actsAt p = true) : s.nextTurn? = some p := by
  unfold State.nextTurn?
  simp only [Option.or_eq_some_iff, List.find?_range'_eq_some,
    List.find?_range'_eq_none, List.find?_range_eq_some, List.mem_range'_1, List.mem_range,
    Bool.not_eq_true']
  rcases h with ⟨rfl,hlt⟩ | ⟨hl,rfl⟩
  · left; exact ⟨ha, by omega, by omega⟩
  · right; exact ⟨by omega, ha, by omega, by omega⟩

private theorem adjacent_skipped {s : State} {p : Nat} (h : s.AdjacentTurn p) :
    s.skipped p = [] := by
  rcases h with ⟨rfl,hlt⟩ | ⟨hl,rfl⟩
  · simp [State.skipped]
  · simp [State.skipped,hl]

private theorem adjacent_itinerary {s : State} {p : Nat} (h : s.AdjacentTurn p) :
    ∃ ps, StablePublic.itinerary s = p :: ps := by
  rcases h with ⟨rfl,hlt⟩ | ⟨hl,rfl⟩
  · unfold StablePublic.itinerary
    rw [List.range_eq_range', List.drop_range']
    have hn : s.order.length - (s.turn + 1) = (s.order.length - (s.turn + 2)) + 1 := by omega
    rw [hn,List.range'_succ]
    exact ⟨List.range' (s.turn + 2) (s.order.length - (s.turn + 2)) ++
      (List.range' 0 s.order.length).take (s.turn + 1), by simp [Nat.add_assoc]⟩
  · unfold StablePublic.itinerary
    have hd : (List.range (s.turn + 1)).drop (s.turn + 1) = [] := by simp
    have ht : (List.range (s.turn + 1)).take (s.turn + 1) = List.range (s.turn + 1) := by simp
    rw [←hl,hd,ht,List.nil_append,List.range_succ_eq_map]
    exact ⟨_,rfl⟩

private theorem state_eq_of_fields {a b : State}
    (hr : a.roster = b.roster) (ho : a.order = b.order) (ht : a.turn = b.turn)
    (hn : a.round = b.round) (hs : a.stack = b.stack) (he : a.ending = b.ending)
    (hh : a.heard = b.heard) (hw : a.winner = b.winner) : a = b := by
  cases a; cases b; simp_all

private theorem passTurn_begin {s : State} {p : Nat} (hn : s.nextTurn? = some p)
    (hk : s.skipped p = []) :
    StablePublic.begin (StablePublic.select (StablePublic.endBoundary s) p) = s.passTurn := by
  let m := ((s.mapEffects (tickAll (s.boundaries p))).refresh (s.skipped p)).wipe
    (s.skipped p ++ (s.order[p]?).toList)
  have hm : s.SameBody m := ((s.mapEffects_same _).trans (State.refresh_same _ _)).trans
    (State.wipe_same _ _)
  have hn' : m.nextTurn? = some p := by
    rw [←hn]; unfold State.nextTurn?
    rw [show m.actsAt = s.actsAt from funext hm.actsAt, hm.turn, hm.order]
  obtain ⟨id,c,hid,hc,ha,he⟩ := advanceTurn_of_next hn'
  have hp : s.order[p]? = some id := hid
  have hs : s.passTurn =
      (StablePublic.select m p).updateCreature id Creature.refreshBudget := by
    rw [State.passTurn,hn]
    exact he
  apply state_eq_of_fields
  · apply List.ext_getElem?; intro j
    change (StablePublic.begin (StablePublic.select (StablePublic.endBoundary s) p)).creature? j =
      s.passTurn.creature? j
    rw [passTurn_creature? hn]
    simp only [StablePublic.begin, State.wipe_creature?, State.refresh_creature?,
      State.mapEffects_creature?]
    have hab : (StablePublic.select (StablePublic.endBoundary s) p).actorId? = s.order[p]? := rfl
    have hcb : (StablePublic.select (StablePublic.endBoundary s) p).creature? j =
        (StablePublic.endBoundary s).creature? j := rfl
    rw [hab,hcb]
    simp only [StablePublic.endBoundary, State.mapEffects_creature?, Option.map_map]
    simp only [State.boundaries,hk,hp,List.flatMap_nil,List.nil_append,List.append_nil,
      Option.toList_some,List.not_mem_nil,false_or,Option.some.injEq,List.mem_singleton]
    congr 1; funext x
    simp only [Function.comp, tickAll, List.foldl_append]
    by_cases hj : j = id
    · subst hj; simp only [eq_self,ite_true]
      unfold Creature.refreshBudget Creature.renewed Creature.fresh TurnBudget.fresh
      split <;> rfl
    · simp only [hj, Ne.symm hj, ite_false]
      unfold Creature.renewed
      split <;> rfl
  all_goals rw [hs] <;> rfl

private theorem phaseFrames_of_acts {rs : RuleSet} {s : State}
    (h : s.actsAt s.turn = true) : StablePublic.phaseFrames rs s = startFrames rs s := by
  obtain ⟨a,c,ha,hc,hact⟩ := State.actsAt_iff.mp h
  have ha' : s.actorId? = some a := ha
  cases hl : c.life with
  | alive =>
    simp [StablePublic.phaseFrames, startFrames, State.saveDue, ha', State.lifeOf, hc, hl]
  | dead => simp [Creature.acts, hl] at hact
  | dying =>
    have hs : c.stable = false := by simpa [Creature.acts,hl] using hact
    simp [StablePublic.phaseFrames, startFrames, State.saveDue, ha', State.lifeOf, hc, hl,
      Frame.need, need, RuleSet.holds, hs]

private theorem acts_not_dead {s : State} (h : s.actsAt s.turn = true) :
    s.lifeOf (s.actorId?.getD 0) ≠ .dead := by
  obtain ⟨a,c,ha,hc,hact⟩ := State.actsAt_iff.mp h
  have ha' : s.actorId? = some a := ha
  simp only [ha', Option.getD_some, State.lifeOf, hc, Option.map_some, Option.getD_some]
  cases hl : c.life <;> simp_all [Creature.acts]

private theorem adjacent_enter {rs : RuleSet} {s : State} {p : Nat}
    (hwf : s.WF) (ho : s.outcome? = none)
    (hn : s.nextTurn? = some p) (hk : s.skipped p = []) :
    StablePublic.enter rs (StablePublic.select (StablePublic.endBoundary s) p) = nextTurn rs s := by
  unfold StablePublic.enter
  rw [passTurn_begin hn hk]
  dsimp only
  rw [phaseFrames_of_acts (State.advance_acts hwf ho)]
  rfl

private theorem adjacent_visit {rs : RuleSet} {s : State} {p : Nat}
    (hrs : rs.WF) (hwf : s.WF) (ho : s.outcome? = none)
    (hp : s.AdjacentTurn p) (ha : s.actsAt p = true) :
    ∃ why, StablePublic.visit rs (StablePublic.endBoundary s) p =
      .stopped why (nextTurn rs s) := by
  have hn := adjacent_next hp ha
  have hk := adjacent_skipped hp
  have hlt := State.actsAt_lt ha
  have hb : (StablePublic.select (StablePublic.endBoundary s) p).actsAt
      (StablePublic.select (StablePublic.endBoundary s) p).turn = true := by
    change (StablePublic.endBoundary s).actsAt p = true
    rw [(StablePublic.endBoundary_same s).actsAt,ha]
  have hd := acts_not_dead hb
  have henter := adjacent_enter (rs := rs) hwf ho hn hk
  obtain ⟨hsame,hw,hframes,hhole⟩ := nextTurn_spec hrs hwf ho
  have hord : (nextTurn rs s).order = (StablePublic.endBoundary s).order := by
    rw [hsame.order,State.passTurn_order]; rfl
  have hout : (nextTurn rs s).outcome? = none := by
    rw [hsame.outcome?,State.passTurn_outcome?,ho]
  have he : (StablePublic.endBoundary s).outcome? = none :=
    (StablePublic.endBoundary_same s).outcome?.trans ho
  unfold StablePublic.visit
  rw [he]
  simp only [show p < (StablePublic.endBoundary s).order.length from hlt, ite_true]
  simp only [hd]
  rw [henter]
  simp only [hord,hout]
  by_cases hstack : (nextTurn rs s).stack = []
  · have hlive : (nextTurn rs s).aliveAt (nextTurn rs s).turn = true := by
      have hh := hhole
      simp only [State.AtHole,hstack] at hh
      exact hh.2
    exact ⟨.living,by simp [hstack,hlive]⟩
  · exact ⟨.startPending,by simp [hstack]⟩

private theorem adjacent_advance {rs : RuleSet} {s : State} {p : Nat}
    (hrs : rs.WF) (hwf : s.WF) (ho : s.outcome? = none)
    (hs : s.stack = []) (he : s.ending = true) (hw : s.winner = none)
    (hp : s.AdjacentTurn p) (ha : s.actsAt p = true) :
    (StablePublic.advance rs s).state = nextTurn rs s := by
  obtain ⟨ps,hps⟩ := adjacent_itinerary hp
  obtain ⟨why,hvisit⟩ := adjacent_visit hrs hwf ho hp ha
  simp only [StablePublic.advance,hs,he,hw,and_self,ite_true,hps,StablePublic.scan,hvisit]

theorem StablePublic.advance_adjacent {rs : RuleSet} {s : State} {p : Nat}
    (hrs : rs.WF) (hwf : s.WF) (ho : s.outcome? = none)
    (hs : s.stack = []) (he : s.ending = true) (hw : s.winner = none)
    (hp : s.AdjacentTurn p) (ha : s.actsAt p = true) :
    (StablePublic.advance rs s).state = nextTurn rs s :=
  adjacent_advance hrs hwf ho hs he hw hp ha

/-- With nothing due at its end, and nobody who could take a legendary action, the turn passes at
once, visiting quiet turns up to the next question or living actor. -/
theorem endTurn_passes (hw : s.winner = none) (ho : s.outcome? = none) (hs : s.stack = [])
    (hf : (endTurn rs s).stack = []) :
    step rs s (.command .endTurn) =
      .ok (StablePublic.advance rs { s with ending := true, heard := {} }).state := by
  rw [endTurn_accepted hw hs]
  have ho' : (endTurn rs s).outcome? = none := ho
  have he : endTurn rs s = { s with ending := true, heard := {} } := by
    have : endTurn rs s = { s with stack := (endTurn rs s).stack, ending := true, heard := {} } := rfl
    rw [this, hf, ← hs]
  unfold settle unwindTurn; rw [ho', hf]; simp [he, unwind, unwindWith, hs]


theorem endTurn_passes_nextTurn (hrs : rs.WF) (hwf : s.WF)
    (hw : s.winner = none) (ho : s.outcome? = none) (hs : s.stack = [])
    (hf : (endTurn rs s).stack = []) {p : Nat}
    (hp : s.AdjacentTurn p) (ha : s.actsAt p = true) :
    step rs s (.command .endTurn) = .ok (nextTurn rs { s with ending := true, heard := {} }) := by
  rw [endTurn_passes hw ho hs hf]
  have hwf' : ({ s with ending := true, heard := {} } : State).WF :=
    ⟨hwf.roster_wf,hwf.order_perm,hwf.turn_lt,hwf.roster_ne⟩
  rw [adjacent_advance hrs (s := { s with ending := true, heard := {} }) hwf' ho hs rfl hw hp ha]

private def adjacentLiving (t : Team) : Creature :=
  { team := t, type := .humanoid, level := 1,
    abilities := { str := 10, dex := 10, con := 10, int := 10, wis := 10, cha := 10 },
    maxHp := 10, hp := 10, armorClass := 10,
    weapon := { diceCount := 1, diceSides := 4, ability := .str, damageType := .bludgeoning } }

private theorem adjacentLiving_wf (t : Team) : (adjacentLiving t).WF := by
  constructor <;> simp [adjacentLiving]

private def adjacentPair : State :=
  { roster := [adjacentLiving .party,adjacentLiving .foes],order := [0,1],turn := 1 }

private theorem adjacentPair_wf : adjacentPair.WF := by
  constructor
  · intro c hc
    simp [adjacentPair] at hc
    rcases hc with rfl | rfl <;> exact adjacentLiving_wf _
  · decide
  · decide
  · decide

private def adjacentDying : State :=
  { roster := [{adjacentLiving .party with hp := 0,life := .dying},
      {adjacentLiving .party with hp := 0,life := .dying,deathSaves := {passed := 3}},
      adjacentLiving .party,adjacentLiving .foes], order := [0,1,2,3],turn := 3 }

private theorem adjacentDying_wf : adjacentDying.WF := by
  constructor
  · intro c hc
    simp [adjacentDying] at hc
    rcases hc with rfl | rfl | rfl | rfl
    · constructor <;> simp [adjacentLiving]
    · constructor <;> simp [adjacentLiving]
    · exact adjacentLiving_wf _
    · exact adjacentLiving_wf _
  · decide
  · decide
  · decide

theorem endTurn_passes_nextTurn_domain_nonempty :
    ∃ s : State, s.WF ∧ s.Ready ({} : RuleSet) ∧ s.winner = none ∧ s.outcome? = none ∧
      s.stack = [] ∧ (endTurn ({} : RuleSet) s).stack = [] ∧ s.AdjacentTurn 0 ∧
      s.actsAt 0 = true ∧ s.aliveAt 0 = true ∧
      step ({} : RuleSet) s (.command .endTurn) =
        .ok (nextTurn ({} : RuleSet) { s with ending := true,heard := {} }) := by
  refine ⟨adjacentPair,adjacentPair_wf,?_,by decide,by decide,by decide,by decide,
    by decide,by decide,by decide,?_⟩
  · apply State.Ready.pending
    · exact ⟨adjacentPair_wf,by decide,by simp [adjacentPair]⟩
    · rfl
    · change false = false ∧ true = true
      exact ⟨rfl,rfl⟩
  · exact endTurn_passes_nextTurn (by decide) adjacentPair_wf (by decide) (by decide)
      (by decide) (by decide) (p := 0) (by decide) (by decide)

theorem endTurn_passes_nextTurn_unstable_domain :
    ∃ s : State, s.WF ∧ s.Ready ({} : RuleSet) ∧ s.winner = none ∧ s.outcome? = none ∧
      s.stack = [] ∧ (endTurn ({} : RuleSet) s).stack = [] ∧ s.AdjacentTurn 0 ∧
      s.actsAt 0 = true ∧ s.aliveAt 0 = false ∧ s.actsAt 1 = false ∧
      step ({} : RuleSet) s (.command .endTurn) =
        .ok (nextTurn ({} : RuleSet) { s with ending := true,heard := {} }) := by
  refine ⟨adjacentDying,adjacentDying_wf,?_,by decide,by decide,by decide,by decide,
    by decide,by decide,by decide,by decide,?_⟩
  · apply State.Ready.pending
    · exact ⟨adjacentDying_wf,by decide,by simp [adjacentDying]⟩
    · rfl
    · change false = false ∧ true = true
      exact ⟨rfl,rfl⟩
  · exact endTurn_passes_nextTurn (by decide) adjacentDying_wf (by decide) (by decide)
      (by decide) (by decide) (p := 0) (by decide) (by decide)

/-- What is due at the start of a turn comes before the first command of that turn. A Death
Saving Throw is the first of it, see `nextTurn_save`. -/
theorem nextTurn_waits {f : Frame} {rest : List Frame}
    (hf : startFrames rs s.passTurn = f :: rest)
    (hn : (f.need rs s.passTurn).isSome = true) :
    nextTurn rs s = { s.passTurn with stack := f :: rest } := by
  rw [nextTurn, hf, unwind_hole hn]

theorem nextTurn_quiet (hf : startFrames rs s.passTurn = []) :
    nextTurn rs s = { s.passTurn with stack := [] } := by rw [nextTurn, hf]; rfl

/-- An ended effect is gone, and the others stay: those of another kind, and those of another creature if this is about one only. -/
theorem endEffect_iff {ctx : Ctx} {k : EffectRef} {c : Creature}
    (hc : s.creature? ctx.target = some c) :
    ∃ d, (exec rs s ctx { op := .endEffect k .target }).creature? ctx.target = some d ∧
      ∀ e, e ∈ d.effects ↔ e ∈ c.effects ∧ (k.picks e.kind = false ∨ e.isOf ctx.about = false) :=
  ⟨_, State.updateCreature_read hc _, fun e => by simp only [Creature.loseEffect, List.mem_filter, Bool.not_eq_true', Bool.and_eq_false_iff]⟩

/-! ## Damage and healing dice -/

/-- Until its first blow has landed, an attack counts as the attack it was. -/
theorem strikes_iff {ctx : Ctx} {r : AttackRecord} :
    ctx.strikes = some r ↔ ctx.attack = some r ∧ r.struck = false := by
  unfold Ctx.strikes; cases h : ctx.attack <;> simp [Option.filter] <;> grind

theorem critFactor_eq {ctx : Ctx} {r : AttackRecord} (hr : ctx.strikes = some r) :
    rs.critFactor s ctx = if rs.outcomeOf s ctx = some .critical then 2 else 1 := by
  obtain ⟨h₁, h₂⟩ := strikes_iff.mp hr
  simp [RuleSet.critFactor, h₁, h₂]

/-- The fixed extra damage of a hit: what the attacker's own effects and passives
give to attacks with this ability, plus what its marks on the target give. -/
theorem extraDamage_bonus {ctx : Ctx} {r : AttackRecord} (c d : Creature) (hr : ctx.strikes = some r) :
    (rs.extraDamage s ctx c d).1 = ((d.effects.filter (·.source == ctx.source)).map
      (·.kind.mark.bonus.get r.ability)).sum + (rs.contribution c).strike.bonus.get r.ability := by
  simp only [RuleSet.extraDamage, hr, RuleSet.strike]
  generalize d.effects.filter _ = es
  induction es with
  | nil => simp
  | cons e es ih => simp [ih, Int.add_assoc]

/-- The extra dice of a hit have the bounds of all sources added up, and roll twice
after a Critical Hit. -/
theorem extraDamage_dice {ctx : Ctx} {r : AttackRecord} (c d : Creature) (hr : ctx.strikes = some r) :
    let k : Nat := if rs.outcomeOf s ctx = some .critical then 2 else 1
    let marks := (d.effects.filter (·.source == ctx.source)).map (·.kind.mark.dice)
    (rs.extraDamage s ctx c d).2.lo = k * ((marks.map (·.lo)).sum + (rs.contribution c).strike.dice.lo) ∧
    (rs.extraDamage s ctx c d).2.width =
      k * ((marks.map (·.width)).sum + (rs.contribution c).strike.dice.width) := by
  simp only [RuleSet.extraDamage, hr, RuleSet.strike, Span.times, critFactor_eq hr]
  generalize d.effects.filter _ = es
  suffices h : ∀ z : Strike, ((es.map (·.kind.mark)).foldr (· + ·) z).dice =
      { lo := ((es.map (·.kind.mark.dice)).map (·.lo)).sum + z.dice.lo
        width := ((es.map (·.kind.mark.dice)).map (·.width)).sum + z.dice.width } by simp [h]
  intro z
  induction es with
  | nil => simp
  | cons e es ih => exact Span.ext' (by simp [ih, Int.add_assoc]) (by simp [ih, Nat.add_assoc])

/-- Damage without an attack roll, or after the blow of that attack, gets nothing extra. -/
theorem extraDamage_none {ctx : Ctx} (c d : Creature) (h : ctx.strikes = none) (ps : List Packet) :
    rs.extraDamage s ctx c d = (0, {}) ∧
      rs.packets ctx c d ps = ps.filter (·.needs.holds ctx c d) := by
  simp [RuleSet.extraDamage, RuleSet.packets, h]

/-- Totals are admitted exactly when there is one for each group, each within the bounds of its
dice, cut off at 0. -/
theorem dice_admitted_iff {gs : List DiceGroup} {ns : List Nat} :
    (Need.dice gs).reject (.dice ns) = none ↔ gs.length = ns.length ∧ ∀ p ∈ gs.zip ns,
      ((p.1.count : Int) + p.1.extra.lo).toNat ≤ p.2 ∧
        p.2 ≤ ((p.1.count * p.1.sides : Nat) + (p.1.extra.lo + p.1.extra.width)).toNat := by
  have h : (Need.dice gs).reject (.dice ns) = none ↔ DiceTotals gs ns := by
    by_cases h : DiceTotals gs ns <;> simp [Need.reject, h]
  rw [h]; clear h
  induction gs generalizing ns with
  | nil => cases ns <;> simp [DiceTotals]
  | cons g gs ih =>
    cases ns with
    | nil => simp [DiceTotals]
    | cons n ns =>
      constructor
      · rintro ⟨h₁, h₂⟩
        obtain ⟨hl, hr⟩ := ih.mp h₂
        refine ⟨by simp [hl], fun p hp => ?_⟩
        rcases List.mem_cons.mp hp with rfl | hp
        · exact h₁
        · exact hr p hp
      · rintro ⟨hl, hr⟩
        exact ⟨hr (g, n) (by simp), ih.mpr ⟨by simpa using hl, fun p hp => hr p (by simp [hp])⟩⟩

/-- SRD "Resistance and Vulnerability", "No Stacking": Immunity takes all. Resistance from the
sheet, from an effect or from both halves once, and before Vulnerability doubles. -/
theorem adjust_once (d : Creature) (n : Nat) (t : DamageType) :
    adjustDamage d n t =
      if t ∈ d.immunities ∨ ∃ e ∈ d.effects, t ∈ e.kind.immunities then 0 else
      let r := if t ∈ d.resistances ∨ (∃ e ∈ d.effects, t ∈ e.kind.resistances) ∨ d.has .petrified = true then n / 2 else n
      if t ∈ d.vulnerabilities then 2 * r else r := by
  simp only [adjustDamage, Creature.immuneTo, Creature.resistsTo, Bool.or_eq_true, List.any_eq_true,
    List.contains_iff_mem, or_assoc]

/-- Damage that is not for a miss, and no cantrip of somebody with Potent Cantrip, is what it says. -/
theorem struckBy_plain {ctx : Ctx} {c : Creature} {i : Instr} (hp : rs.potent ctx c = false) (hm : i.guard ≠ .miss) :
    rs.struckBy s ctx c i = ctx ∧ rs.grazes s ctx c i = false := by
  have : rs.grazes s ctx c i = false := by simp [RuleSet.grazes, hp]
  exact ⟨by simp [RuleSet.struckBy, this, hm], this⟩

/-- SRD "Critical Hits", "Damage Rolls": one group of dice for each packet, twice after a Critical
Hit, and the extra dice with the first. -/
theorem need_damage {ctx : Ctx} {ps : List Packet} {half : Bool}
    {g : Guard} {c d : Creature} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (hg : rs.holds s ctx g = true) (ht : d.life ≠ .dead)
    (hm : g ≠ .miss) :
    need rs s ctx { op := .damage ps half, guard := g } = some (.dice (rs.groups s ctx c d ps)) := by
  have : rs.struckBy s ctx c { op := .damage ps half, guard := g } = ctx := by
    simp [RuleSet.struckBy, RuleSet.grazes, hg, hm]
  simp [need, hc, hd, hg, ht, this]

/-- Nobody in `s` has an answer to damage that would bring somebody down. -/
def RuleSet.Unwarded (rs : RuleSet) (s : State) : Prop := ∀ x p, rs.awaits s x p = none

/-- Then damage lands at once. -/
theorem deal_lands (hb : rs.Unwarded s) (x : Ctx) (p : Blow) : rs.deal s x p = s.takes x p := by
  simp [RuleSet.deal, hb x p]

/-- What a damage operation does, `struckBy_plain`. -/
theorem resolve_damage {ctx : Ctx} {ps : List Packet} {half : Bool} {g : Guard} {c d : Creature} {ns : List Nat}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hp : rs.potent ctx c = false) (hm : g ≠ .miss) (hb : rs.Unwarded s) :
    resolve rs s ctx { op := .damage ps half, guard := g } (.dice ns) =
      s.takes { ctx with types := felt (rs.placed s ctx.facts ctx.target d) (rs.blow s ctx c d ps ns) (rs.halves ctx d half)
                         soaked := if rs.spares ctx d half then 0 else rs.soak d (rs.blow s ctx c d ps ns) (rs.halves ctx d half)
                         attack := ctx.attack.map ({ · with struck := true }) }
        { taken := rs.taken s ctx c d ps half ns, crit := rs.critFactor s ctx = 2
          drain := rs.drained s ctx c d ps half ns, outright := d.outright (rs.taken s ctx c d ps half ns) } := by
  obtain ⟨hx, hz⟩ := struckBy_plain (rs := rs) (s := s) (i := { op := .damage ps half, guard := g }) hp hm
  simp only [resolve, hc, hd, hx, hz, Bool.or_false, deal_lands hb]

/-- The target is hurt once, by all packets together, each type adjusted by itself. -/
theorem damage_hurts {ctx : Ctx} {ps : List Packet} {half : Bool}
    {g : Guard} {c d : Creature} {ns : List Nat} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (hp : rs.potent ctx c = false) (hm : g ≠ .miss) (hw : rs.Unwarded s) :
    ∃ d', (resolve rs s ctx { op := .damage ps half, guard := g } (.dice ns)).1.creature?
        ctx.target = some d' ∧
      d'.hp = (d.wound (rs.taken s ctx c d ps half ns) (rs.critFactor s ctx = 2)
        (rs.drained s ctx c d ps half ns)).hp := by
  have h := State.dealDamage_changed s ctx.target (rs.taken s ctx c d ps half ns)
    (rs.critFactor s ctx = 2) (rs.drained s ctx c d ps half ns)
  obtain ⟨d', hd', hb⟩ := State.Drops.self h (State.updateCreature_read hd _)
  exact ⟨d', by rw [resolve_damage hc hd hp hm hw]; exact hd', hb.hp⟩

/-- Packets that do not drain leave the maximum alone. -/
theorem drainOf_none {ctx : Ctx} {ps : List Packet} {c d : Creature} (half : Bool) (ns : List Nat)
    (h : ∀ p ∈ rs.packets ctx c d ps, p.drains = false) : rs.drainOf s ctx c d ps half ns = 0 := by
  have : ((rs.packets ctx c d ps).zip (rs.blow s ctx c d ps ns)).filter (·.1.drains) = [] :=
    List.filter_eq_nil_iff.mpr fun x hx => by simp [h x.1 (List.of_mem_zip hx).1]
  unfold RuleSet.drainOf; simp only [this, List.map_nil, blowDamage_nil]
  unfold Ctx.soften; split <;> rfl

theorem drained_none {ctx : Ctx} {ps : List Packet} {c d : Creature} (half : Bool) (ns : List Nat)
    (h : ∀ p ∈ rs.packets ctx c d ps, p.drains = false) : rs.drained s ctx c d ps half ns = 0 := by
  unfold RuleSet.drained; rw [drainOf_none _ _ h, ite_self]

/-- The same for a creature in its own shape: it loses what `applyDamage` says. -/
theorem damage_applied {ctx : Ctx} {ps : List Packet} {half : Bool}
    {g : Guard} {c d : Creature} {ns : List Nat} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (hp : rs.potent ctx c = false) (hm : g ≠ .miss) (hw : rs.Unwarded s) (hs : d.natural = none)
    (hq : ∀ p ∈ rs.packets ctx c d ps, p.drains = false) :
    ∃ d', (resolve rs s ctx { op := .damage ps half, guard := g } (.dice ns)).1.creature?
        ctx.target = some d' ∧ d'.hp = (applyDamage d (rs.taken s ctx c d ps half ns)).hp := by
  obtain ⟨d', hd', h⟩ := damage_hurts (rs := rs) (ps := ps) (half := half) (g := g) (ns := ns) hc hd hp hm hw
  refine ⟨d', hd', h.trans ?_⟩
  rw [drained_none _ _ hq, Creature.wound, Creature.drain_zero]
  rcases d.hurt_cases _ _ with ⟨o, ho, _⟩ | ⟨_, he⟩
  · rw [hs] at ho; cases ho
  · exact (congrArg (·.hp) he).trans (Creature.harm_hp ..)

/-- One blow, one event: however many packets it has, reactions and Concentration see one amount,
the sum over the damage types, and nothing if that is 0. Whoever it brings down has `dropped`. -/
theorem blow_fires_once {ctx : Ctx} {ps : List Packet} {half : Bool} {g : Guard} {c d : Creature}
    {ns : List Nat} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hp : rs.potent ctx c = false) (hm : g ≠ .miss) (hw : rs.Unwarded s) :
    let r := resolve rs s ctx { op := .damage ps half, guard := g } (.dice ns)
    r.2.1.damage = rs.taken s ctx c d ps half ns ∧
      r.2.2 = if rs.taken s ctx c d ps half ns = 0 then none
        else some (if s.lifeOf ctx.target = .alive ∧ r.1.lifeOf ctx.target ≠ .alive then .dropped else .damaged) := by
  intro r
  simp only [r, resolve_damage hc hd hp hm hw]; exact ⟨rfl, rfl⟩

/-- An action with a shared roll waits for that one roll before any target saves. -/
theorem shared_frames {a : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts}
    (h : spec.shared ≠ []) (hn : spec.announces = none) (ht : ts ≠ []) :
    actionFrames rs s a spec ts fs = [.volley a spec.shared ts fs spec.body] := by
  unfold actionFrames; cases hs : spec.shared with
  | nil => exact absurd hs h
  | cons p ps => simp [hn, spawn?, ht]

/-- SRD "Damage against Multiple Targets": every target faces the same amounts. -/
theorem volley_rolls_once (hw : s.winner = none) {a : CreatureId} {c : Creature}
    {ps : List Packet} {ts : List CreatureId} {fs : Facts} {body : List Instr} {rest : List Frame}
    {ns : List Nat} (hs : s.stack = .volley a ps ts fs body :: rest) (hc : s.creature? a = some c)
    (hn : DiceTotals (ps.map (·.dice.group c 1)) ns) :
    step rs s (.dice ns) = .ok (settle rs { s with stack := (ts.map fun t => .proc
      { source := a, target := t, pool := amounts c (rs.modDamage { source := a, target := a, facts := fs } c ps) ps ns, facts := fs } body) ++ rest }) :=
  (step_ok_iff hw).mpr (.volley hs hc hn)

/-- SRD "Saving Throws and Damage", "Half Damage": a failed save takes the shared amounts, a
successful one half of each type rounded down, or nothing. `hp` and `he`: neither Potent Cantrip nor Evasion. -/
theorem saveDamage_applied {ctx : Ctx} {a : Ability} {dc : DcSource} {half : Bool}
    {g : Guard} {c d : Creature} {first : D20} {second : Option D20} {extra : Int}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hp : rs.potent ctx c = false) (he : (rs.contribution d).evades.get a = 0) (hw : rs.Unwarded s) :
    ∃ d', (resolve rs s ctx { op := .saveDamage a dc half, guard := g }
        (.d20 first second extra)).1.creature? ctx.target = some d' ∧
      let made : Bool := (rs.contribution d).saveFails.get a == 0 && (rs.spellproof ctx d || decide ((dc.eval c ctx.damage : Int) ≤
        (resolveRoll (rs.saveMode d a ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)) first (second.getD first)).val +
          (saveBonus d a + (rs.contribution d).saveBonus.get a + (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a))))
      d'.hp = (d.hurt (if made = true ∧ half = false then 0 else blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool made)).hp := by
  let made := rs.saves d a (dc.eval c ctx.damage) first second (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
      ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)
  let x : Ctx := { ctx with
    saved := some made
    soaked := 0
    tested := some (rs.record d a (dc.eval c ctx.damage) first second (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
      ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)) }
  let n := rs.poured s x d half
  have hev : rs.evades x d = false := by simp [RuleSet.evades, x, RuleSet.record, he]
  have hn : n = if made = true ∧ half = false then 0 else blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool made := by
    simp only [n, RuleSet.poured, RuleSet.spares, RuleSet.halves, hev, x]
    cases made <;> cases half <;> simp
  have h := State.Drops.trans (s.dealDamage_changed ctx.target n)
    ((State.updateCreature_same _ ctx.source (f := (·.engage s.actorId? d)) fun _ => by rfl).drops _)
  obtain ⟨d', hd', hb⟩ := State.Drops.self h (State.updateCreature_read hd _)
  have hpx : rs.potent x c = false := hp
  exact ⟨d', by simpa [resolve, hc, hd, hpx, n, x, made, deal_lands hw, State.takes, RuleSet.facing] using hd', hb.hp.trans (by rw [hn]; rfl)⟩

/-- SRD "Cantrip Upgrade". -/
theorem cantripDice_eq (level : Nat) :
    cantripDice level = 1 + (if 5 ≤ level then 1 else 0) + (if 11 ≤ level then 1 else 0)
      + (if 17 ≤ level then 1 else 0) := by
  unfold cantripDice; grind

/-- SRD "Concentration": 10 or half the damage, at most 30. -/
theorem concentrationDC (c : Creature) (n : Nat) :
    DcSource.concentration.eval c n = if n < 22 then 10 else if n < 60 then n / 2 else 30 := by
  simp only [DcSource.eval]; grind

end Dnd
