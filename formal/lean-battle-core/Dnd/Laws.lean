import Dnd.Library

/-!
# Laws of the shared vocabulary

What a rule author may rely on, for any rule set. Laws belong to primitives, not to rules.
-/

namespace Dnd

variable {rs : RuleSet} {s s' : State} {c d : Creature} {ctx : Ctx}

/-! ## Facts -/

/-- Nothing said changes nothing: no cover, no Advantage or Disadvantage, everybody in reach. -/
theorem silent_facts (h : ctx.facts = {}) (id : CreatureId) :
    ctx.modes = {} ∧ ctx.facts.cover id = 0 ∧ ctx.facts.reaches id = true := by
  simp [Ctx.modes, h, Facts.cover, Facts.reaches, Facts.says]

/-- No action is accepted against a creature that the caller puts out of range or behind Total
Cover. -/
theorem out_of_reach_refused (hw : s.winner = none) {id : ActionId} {spec : ActionSpec}
    {ts : List CreatureId} {fs : Facts} {t : CreatureId} (hspec : rs.action? id = some spec)
    (hself : spec.targeting ≠ .self) (ht : t ∈ ts)
    (hf : (t, .outOfRange) ∈ fs.said ∨ (t, .totalCover) ∈ fs.said) :
    step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ _ _ hspec' _ _ aim ok _ valid =>
    cases hspec.symm.trans hspec'
    cases htg : spec.targeting with
    | self => exact hself htg
    | creatures =>
      simp only [htg, Targeting.resolve] at aim; split at aim <;> cases aim
      have hr : spec.targeting.places fs t = true := by
        cases hi : s.invalid _ spec fs t with
        | true => simp only [State.invalid, Bool.and_eq_true] at hi; exact hi.1.1.1.2
        | false =>
          obtain ⟨_, _, _, hr⟩ := State.badTarget_none ok t (valid ▸ State.mem_aimed.mpr ⟨ht, hi⟩); exact hr
      simp only [htg, Targeting.places, Facts.reaches, Facts.says, Bool.and_eq_true,
        Bool.not_eq_true', ← Bool.not_eq_true, List.contains_iff_mem] at hr
      exact hf.elim hr.1 hr.2
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- SRD "Invalid Targets": a spell at somebody who cannot be affected by it is cast, and it runs for nobody. -/
theorem invalid_target (hw : s.winner = none) (hidle : s.stack = []) {a t : CreatureId} (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) (hd : s.creature? t = some d) {id : ActionId} {spec : ActionSpec} {fs : Facts}
    {targets : List CreatureId} (hspec : rs.action? id = some spec) (hcast : spec.magic.casts = true)
    (meets : spec.requires.all (s.meets a c) = true) (pays : c.lacks (spec.price fs) = none)
    (aim : spec.targeting.resolve a targets = .ok [t]) (place : spec.targeting.places fs t = true)
    (will : s.willing a t spec.body = true) (hno : s.affects a spec t = false) (few : spec.allows c fs [t] = true)
    (heard : (spec.verbal && s.hushed fs a) = false := by first | rfl | assumption) :
    step rs s (.command (.use id targets fs)) = .ok (settle rs (launch rs s a spec [] fs)) :=
  (step_ok_iff hw).mpr (.use hidle ha hc hspec meets pays aim rfl rfl (by
    simp [State.aimed, State.invalid, hcast, hd, place, will, hno, heard]) few)

/-- An empty effective target list still pays and installs source setup, with no target work. -/
theorem wasted_spell {a : CreatureId} {spec : ActionSpec} {fs : Facts} (hc : s.creature? a = some c)
    (h : c.lacks spec.later = none) :
    perform rs s a spec [] fs =
      { (s.updateCreature a (Creature.pay spec.later)).installSourceEffect a spec fs with stack := [] } := by
  simp only [perform, hc, Option.any_some, h, beq_self_eq_true, ite_true, actionFrames]
  split <;> simp

/-- A spell without source setup retains the paid-only empty-target behavior. -/
theorem wasted_spell_without_source {a : CreatureId} {spec : ActionSpec} {fs : Facts}
    (hc : s.creature? a = some c) (h : c.lacks spec.later = none) (hn : spec.sourceEffect = none) :
    perform rs s a spec [] fs = { s.updateCreature a (Creature.pay spec.later) with stack := [] } := by
  simpa [State.installSourceEffect, hn] using wasted_spell (rs := rs) (fs := fs) hc h

/-- Nobody is offered a reaction that the caller rules out for it. -/
theorem kept_from_reacting (h : s.Ready rs) {r : CreatureId} {spec : ReactionSpec} {rest : List Frame}
    (hf : (r, .cannotReact spec.id) ∈ ctx.facts.said) : s.stack ≠ .offer r spec ctx :: rest := by
  intro hs
  obtain ⟨_, _, _, hfo, he, c, d, hc, hd⟩ := offered h hs
  have := ((mayReact_iff hc hd).mp he).placed.resolve_left (by simp [hfo])
  simp [Facts.says, hf] at this

theorem modes_mem {l : List Modes} {m : Modes} (h : m ∈ l) :
    m.adv ≤ (l.foldr (· + ·) ({} : Modes)).adv ∧ m.dis ≤ (l.foldr (· + ·) ({} : Modes)).dis := by
  induction l with
  | nil => cases h
  | cons x l ih =>
    simp only [List.foldr_cons, Modes.add_adv, Modes.add_dis]
    rcases List.mem_cons.mp h with rfl | h
    · omega
    · have := ih h; omega

/-- SRD "Cover": it adds to Armor Class and Dexterity saves, only the best counts, and it never
helps an attacker. -/
theorem cover_helps (fs : Facts) (id : CreatureId) :
    0 ≤ fs.cover id ∧ (fs.says id .threeQuartersCover = true → fs.cover id = 5) ∧
      (fs.says id .halfCover = true → fs.says id .threeQuartersCover = false → fs.cover id = 2) := by
  unfold Facts.cover; refine ⟨?_, ?_, ?_⟩ <;> grind

/-- SRD "Pack Tactics": what an ally next to the target gives counts if the caller says that it is there, and does
nothing if not. -/
theorem ally_near :
    (ctx.facts.says ctx.target .allyNear = true → 0 < (rs.contribution c).attackWhen.allyNear.adv →
      rs.attackMode c d (rs.fight s ctx c d via) ≠ .disadvantage) ∧
    ∀ p : PerSituation Modes, ctx.facts.says ctx.target .allyNear = false →
      p.now ctx true = ({ p with allyNear := {} } : PerSituation Modes).now ctx true := by
  constructor
  · intro hs hp
    have h : 0 < ((rs.contribution c).attackWhen.now ctx true).adv := by
      simp only [PerSituation.now, List.foldr, Modes.add_adv, Situation.holds, hs, ite_true, PerSituation.get]; omega
    unfold RuleSet.attackMode RuleSet.fight RuleSet.circumstances
    rw [Modes.resolve_eq]; simp only [Modes.add_adv, Modes.add_dis]
    split
    · simp
    · rw [ite_eq_right (by omega)]; simp
  · intro p hs
    simp only [PerSituation.now, List.foldr, Situation.holds, hs, Bool.false_eq_true, ite_false]; rfl

/-- What a creature has in some circumstances only counts in an attack roll if all of them hold, and then it does. -/
theorem edge_counts {e : Edge} {via : AttackVia} (he : ∃ p ∈ rs.passivesOf c, e ∈ p.edges) :
    let on := (e.firstRound = false ∨ s.round = 1) ∧
      ∀ x ∈ e.whenever, x.holds ctx (some (via.used (c.wield ctx), via.ability (c.wield ctx))) c d = true
    (on → e.modes.adv ≤ (rs.edge s ctx c d via).adv ∧ e.modes.dis ≤ (rs.edge s ctx c d via).dis) ∧
      ((∀ f, (∃ p ∈ rs.passivesOf c, f ∈ p.edges) → f = e) → ¬on → rs.edge s ctx c d via = {}) := by
  intro on
  have hon : ((!e.firstRound || s.round == 1) && e.whenever.all
      (·.holds ctx (some (via.used (c.wield ctx), via.ability (c.wield ctx))) c d)) = true ↔ on := by
    simp only [on, Bool.and_eq_true, Bool.or_eq_true, Bool.not_eq_true', beq_iff_eq, List.all_eq_true]
  constructor
  · intro h
    have hm : e ∈ ((rs.passivesOf c).flatMap (·.edges)).filter fun e => (!e.firstRound || s.round == 1) &&
        e.whenever.all (·.holds ctx (some (via.used (c.wield ctx), via.ability (c.wield ctx))) c d) :=
      List.mem_filter.mpr ⟨List.mem_flatMap.mpr he, hon.mpr h⟩
    exact modes_mem (List.mem_map_of_mem (f := (·.modes)) hm)
  · intro hall h
    have : ((rs.passivesOf c).flatMap (·.edges)).filter (fun e => (!e.firstRound || s.round == 1) &&
        e.whenever.all (·.holds ctx (some (via.used (c.wield ctx), via.ability (c.wield ctx))) c d)) = [] := by
      refine List.filter_eq_nil_iff.mpr fun f hf => ?_
      rw [hall f (List.mem_flatMap.mp hf)]; exact fun hx => h (hon.mp hx)
    simp [RuleSet.edge, this]

/-- "Or 2d8 if …": of two packets that ask for opposite things exactly one is in the blow. -/
theorem one_of_two {l : Like} :
    (PacketWhen.if_ [.source l]).holds ctx c d = !(PacketWhen.if_ [.notSource l]).holds ctx c d ∧
      (PacketWhen.if_ [.target l]).holds ctx c d = !(PacketWhen.if_ [.notTarget l]).holds ctx c d ∧
      ∀ t, (PacketWhen.if_ [.held t]).holds ctx c d = !(PacketWhen.if_ [.notHeld t]).holds ctx c d := by
  simp [PacketWhen.holds, Circumstance.holds]

/-- "If the target is a Large or smaller creature and it moved 20+ feet straight toward it": both have to be so. -/
theorem charged_iff {z : Size} : (PacketWhen.if_ [.targetUpTo z, .told .approached]).holds ctx c d = true ↔
    d.sizeRank ≤ z.rank ∧ ctx.facts.says ctx.target .approached = true := by
  simp [PacketWhen.holds, Circumstance.holds]

/-- Whoever moves in a way that provokes nothing is not chased, and no other answer to a step is lost. -/
theorem slips_past {r : CreatureId} {spec : ReactionSpec} (hd : s.creature? ctx.source = some d) (h : rs.slips ctx d = true) :
    spec.chases = true → eligible rs s ctx r spec = false := by
  intro hc; unfold eligible; rw [hd]; split
  · rename_i h₂; cases h₂; simp [hc, h]
  · rfl

/-- An Opportunity Attack is the only thing that an effect against Opportunity Attacks keeps its bearer from. -/
theorem chasing_barred {spec : ReactionSpec} : spec.price.takes .chasing = spec.chases := rfl

/-! ## Blows

`blowDamage_cons`, `blowDamage_same` and `blowDamage_immune` (`Dnd.Damage`) say how packets add up,
`damage_hurts` that they hurt once, `blow_fires_once` that they are one event, and
`blow_needs_attack` (`Dnd.Semantics`) that a blow behind a hit had its own attack roll. -/

/-- One more packet of a type that the blow does not have yet is Resistance, Immunity and
Vulnerability to that type and nothing else. Immunity to it makes the packet vanish. -/
theorem immune_packet {t : DamageType} {xs : List (DamageType × Nat)} (h : ∀ x ∈ xs, x.1 ≠ t)
    (hi : d.immuneTo t = true) (n : Nat) (half : Bool) :
    blowDamage d ((t, n) :: xs) half = blowDamage d xs half := by
  rw [blowDamage_cons h, adjustDamage_immune hi, Nat.zero_add]

/-- After its first blow an attack roll is spent: later damage in the same body gets no riders, no
extra damage and no Critical Hit from it. -/
theorem attack_spent {i : Instr} {ps : List Packet} {half : Bool} {ns : List Nat}
    (hi : i.op = .damage ps half) (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) :
    let r := resolve rs s ctx i (.dice ns)
    r.2.1.strikes = none ∧ (ctx.attack.isSome = true → ∀ u, rs.critFactor u r.2.1 = 1) := by
  simp only [resolve, hc, hd, hi]
  generalize hr : rs.deal s _ _ = r
  have := (deal_cases hr).2.1.2.2
  cases ha : ctx.attack <;> simp [Ctx.strikes, RuleSet.critFactor, this, ha]

/-- An attack or healing without dice rolls nothing, also after a Critical Hit: its only sum is 0. -/
theorem nothing_rolled (c : Creature) (k sides : Nat) {ns : List Nat} :
    DiceTotals [(DiceSource.dice (.flat 0) sides).group c k] ns ↔ ns = [0] := by
  cases ns with
  | nil => simp [DiceTotals]
  | cons n ns =>
    cases ns <;> simp [DiceTotals, DiceTotal, DiceSource.group, DiceSource.eval, DiceCount.eval, Span.hi]

/-- Whoever fills in the sums that are fixed gives sums that are possible, if the others are. -/
theorem fill_possible {gs : List DiceGroup} {ns : List Nat}
    (h : DiceTotals (gs.filter (!·.fixed)) ns) : DiceTotals gs (DiceGroup.fill gs ns) := by
  induction gs generalizing ns with
  | nil => simpa [DiceGroup.fill] using h
  | cons g gs ih =>
    cases hf : g.fixed with
    | true =>
      simp only [DiceGroup.fixed, Bool.and_eq_true, beq_iff_eq] at hf
      have hg : g.fixed = true := by simp [DiceGroup.fixed, hf]
      rw [List.filter_cons_of_neg (by simp [hg])] at h
      simp only [DiceGroup.fill, hg, ite_true]
      refine ⟨?_, ih h⟩
      simp [DiceTotal, DiceGroup.least, Span.hi, hf]
    | false =>
      rw [List.filter_cons_of_pos (by simp [hf])] at h
      cases ns with
      | nil => simp [DiceTotals] at h
      | cons n ns => simp only [DiceGroup.fill, hf, Bool.false_eq_true, ite_false]; exact ⟨h.1, ih h.2⟩

/-- A die that grows with the level: the last step that the source has reached counts. -/
theorem by_level {before after : List (Nat × Nat × Nat)} {l n k : Nat} (h : l ≤ c.level)
    (ha : ∀ x ∈ after, c.level < x.1) : (DiceSource.byLevel (before ++ (l, n, k) :: after)).eval c = (n, k) := by
  have : after.filter (·.1 ≤ c.level) = [] :=
    List.filter_eq_nil_iff.mpr fun x hx => by have := ha x hx; simp; omega
  simp [DiceSource.eval, List.filter_append, h, this]

/-! ## Modifiers of some attacks and spells only -/

/-- A modifier counts for the attacks that pass all its filters, for no others, and only if a feature or an effect of
the attacker brings it. -/
theorem modifier_counts {made : Option (Option Weapon × Ability)} {m : Modifier} :
    m ∈ rs.modifiers ctx c made ↔
      ((∃ p ∈ rs.passivesOf c, m ∈ p.modifiers) ∨ ∃ e ∈ c.counting, m ∈ e.kind.modifiers) ∧
        ∀ f ∈ m.of, f.holds ctx made = true := by
  simp only [RuleSet.modifiers, List.mem_filter, List.mem_append, List.mem_flatMap, List.all_eq_true]

/-- An attack gets a bonus to its damage with its first blow and never again. -/
theorem modified_once {r : AttackRecord} (hr : ctx.attack = some r) (hs : r.struck = true) (ps : List Packet) :
    rs.modDamage ctx c ps = 0 := by
  simp [RuleSet.modDamage, Ctx.strikes, hr, hs, Option.filter_some]

/-- "When you cast a spell": what a spell does on a later turn, and what a feature or an item does, is no casting. -/
theorem cast_only {made : Option (Option Weapon × Ability)} :
    (Filter.cast.holds ctx made = true → ctx.facts.magic ≠ .mundane ∧ ctx.facts.magic ≠ .effect) ∧
      (Filter.spellAttack.holds ctx none = false) := by
  constructor
  · intro h; constructor <;> intro hm <;> simp [Filter.holds, hm, Magic.casts] at h
  · rfl

/-- SRD "Two-Weapon Fighting", "Cleave": an attack that leaves the ability modifier out of its damage, "unless that
modifier is negative", keeps everything else that it adds. -/
theorem without_modifier :
    Bonus.weaponRest.eval c = Bonus.weaponAbility.eval c - max 0 (Bonus.weaponModifier.eval c) := rfl

/-- "Minimum bonus of +1." -/
theorem least_bonus {m : Modifier} :
    m.hitBonus c = match m.least with | some n => max n (m.toHit.eval c) | none => m.toHit.eval c := by
  unfold Modifier.hitBonus; cases m.least <;> rfl

/-- An answer of the attacker about its own attack is about the weapon that the attack was made with. An attack that
answers something is made with the weapon that is chosen for it. -/
theorem answer_weapon {spec : ReactionSpec} {fs : Facts} :
    (spec.role = .source → spec.body.any (·.op.wields) = false → spec.wielded ctx fs = ctx.facts.attack) ∧
      (spec.body.any (·.op.wields) = true → spec.wielded ctx fs = fs.attack) := by
  constructor
  · intro h₁ h₂; simp [ReactionSpec.wielded, h₁, h₂]
  · intro h; simp [ReactionSpec.wielded, h]

/-- "When you hit with this weapon": a mastery property works with a weapon that has it, and an Unarmed Strike is an
attack without a weapon. -/
theorem with_what {r : AttackRecord} {w : Weapon} (hr : ctx.attack = some r) (hw : r.weapon = some w) (t : WeaponTag) :
    (ctx.is (.withTag t) = true ↔ t ∈ w.tags) ∧ (ctx.is .weapon = true ↔ .unarmed ∉ w.tags) ∧
      ∀ made : Option (Option Weapon × Ability), made = some (some w, r.ability) →
        (Filter.weapon.holds ctx made = true ↔ .unarmed ∉ w.tags) := by
  refine ⟨by simp [Ctx.is, hr, hw], by simp [Ctx.is, hr, hw], ?_⟩
  rintro _ rfl; simp [Filter.holds]

/-! ## The attacks of an Attack action -/

/-- SRD "Loading": one shot in an Attack action, whatever number of attacks is still owed. -/
theorem one_shot {p : Cost} {n : Nat} (hp : p.with_ = some n) (ha : 0 < p.budget.attacksLeft)
    (hl : (c.attack n).tags.contains .loading = true) (hf : c.budget.fired = true) : c.misuses p = true := by
  simp [Creature.misuses, hp, ha, hf, hl, -List.contains_eq_mem]

/-- Whoever has fired has fired, until another action. An action of its own may fire again. -/
theorem fired_iff {p : Cost} : (c.pay p).budget.fired = true ↔
    c.strikesWith p .loading = true ∨ (c.budget.fired = true ∧ p.budget.actions = 0) := by
  simp [Creature.pay]

/-- SRD "Light": the extra attack is made with a Light weapon, and an Attack action of this turn was made with another
one. -/
theorem off_hand {p : Cost} {n : Nat} (hp : p.with_ = some n) (ho : p.offHand = true) (hpay : c.lacks p = none) :
    (c.attack n).tags.contains .light = true ∧ ∃ m ∈ c.budget.light, m ≠ n := by
  have := (canPay_iff.mp hpay).suited
  simp only [Creature.misuses, hp, ho, Option.any_some, Bool.or_eq_false_iff, Bool.true_and, Bool.not_eq_false',
    Bool.and_eq_true, List.any_eq_true, bne_iff_ne] at this
  exact this.2

/-- An attack counts for that only if it is one of an Attack action and the weapon is Light. -/
theorem light_made {p : Cost} {m : Nat} : m ∈ (c.pay p).budget.light ↔
    m ∈ c.budget.light ∨ (p.attacks = true ∧ p.with_ = some m ∧ (c.attack m).tags.contains .light = true) := by
  cases h : p.with_ with
  | none => simp [Creature.pay, Creature.strikesWith, h]
  | some n =>
    by_cases hl : p.attacks = true ∧ (c.attack n).tags.contains .light = true
    · have : c.strikesWith p .light = true := by simp [Creature.strikesWith, h, hl.1, hl.2, -List.contains_eq_mem]
      simp only [Creature.pay, this, ite_true, h, Option.toList, List.mem_append, List.mem_singleton]
      constructor
      · rintro (rfl | hm)
        · exact .inr ⟨hl.1, rfl, hl.2⟩
        · exact .inl hm
      · rintro (hm | ⟨_, hn, _⟩)
        · exact .inr hm
        · exact .inl (Option.some.inj hn).symm
    · have : c.strikesWith p .light = false := by
        simpa [Creature.strikesWith, h, -List.contains_eq_mem] using hl
      simp only [Creature.pay, this, Bool.false_eq_true, ite_false]
      refine ⟨.inl, ?_⟩
      rintro (hm | ⟨h₁, hn, h₂⟩)
      · exact hm
      · cases hn; exact absurd ⟨h₁, h₂⟩ hl

/-- An attack with a spellcasting ability: that ability stands in for the weapon's, for the roll and for the damage.
What the weapon adds besides stays. -/
theorem other_ability (a : Ability) :
    (AttackVia.weaponWith a).eval c - (AttackVia.weapon).eval c = c.swap a ∧
      (Bonus.weaponWith a).eval c - Bonus.weaponAbility.eval c = c.swap a ∧
      (c.weapon.toHit = none → (AttackVia.weaponWith a).eval c =
        c.mod (c.castWith a) + (profBonus c.level : Int)) := by
  refine ⟨by simp only [AttackVia.eval]; omega, by simp only [Bonus.eval]; omega, fun h => ?_⟩
  simp only [AttackVia.eval, attackBonus, h, Option.map_none, Option.getD_none, Creature.swap]; omega

/-- Radiant instead of the weapon's own type: that is all that changes, and only for the weapon's own dice. -/
theorem retyped_weapon {r : AttackRecord} {t : DamageType} (hr : ctx.attack = some r) (u : DamageType) :
    DamageKind.weapon.eval (c.wield (ctx.alter (.retype t))) = t ∧
      (DamageKind.fixed u).eval (c.wield (ctx.alter (.retype t))) = u ∧
      (c.wield (ctx.alter (.retype t))).weapon.ability = (c.wield ctx).weapon.ability ∧
      Bonus.weaponAbility.eval (c.wield (ctx.alter (.retype t))) = Bonus.weaponAbility.eval (c.wield ctx) := by
  simp [Ctx.alter, hr, Creature.wield, DamageKind.eval, Bonus.eval, Creature.weaponFlat, Creature.lift, Creature.mod,
    Creature.score]

/-- Another mastery property for one attack: whoever asks for a property of the weapon finds this one and no other, and all its
other properties are as they were. -/
theorem remastered {r : AttackRecord} {w : Weapon} {m n : Nat} {t : WeaponTag} (hr : ctx.attack = some r) (hw : r.weapon = some w)
    (ht : t.isMastery = false) :
    ((ctx.alter (.remaster m)).is (.withTag (.mastery n)) = true ↔ n = m) ∧
      (ctx.alter (.remaster m)).is (.withTag t) = ctx.is (.withTag t) := by
  constructor
  · simp [Ctx.alter, Ctx.is, hr, hw, Weapon.remaster, WeaponTag.isMastery]
  · have hn : t ≠ .mastery m := by rintro rfl; cases ht
    simp only [Ctx.alter, Ctx.is, hr, hw, Option.map_some, Option.any_some, Weapon.remaster]
    rw [Bool.eq_iff_iff]
    simp [hn, ht]

/-- What is between two creatures: the attacker holds the target (Grappler), the target is ready for this sort of
attack (Escape the Horde), the target has made the attacker wary (Multiattack Defense), or one of them has something about
creatures like the other (`pairing_iff`). -/
theorem between_two {m : Modes} (h :
    (∃ p ∈ rs.passivesOf c, ∃ t, (t, m) ∈ p.holds ∧ d.holds ctx.source t = true) ∨
      (∃ p ∈ rs.passivesOf d, ∃ t, (t, m) ∈ p.guards ∧ ctx.facts.answers = some t) ∨
      (∃ e ∈ c.effects, e.source = ctx.target ∧ e.kind.sourceModes = m) ∨ m ∈ rs.pairing c d) :
    m.adv ≤ (rs.circumstances ctx c d).adv ∧ m.dis ≤ (rs.circumstances ctx c d).dis := by
  have : m.adv ≤ (rs.between ctx c d).adv ∧ m.dis ≤ (rs.between ctx c d).dis := by
    apply modes_mem
    simp only [List.mem_append, List.mem_map, List.mem_filter, List.mem_flatMap]
    rcases h with ⟨p, hp, t, ht, hd⟩ | ⟨p, hp, t, ht, ha⟩ | ⟨e, he, hs, hm⟩ | h
    · exact .inl (.inl (.inl ⟨(t, m), ⟨⟨p, hp, ht⟩, hd⟩, rfl⟩))
    · exact .inl (.inl (.inr ⟨(t, m), ⟨⟨p, hp, ht⟩, by simp [ha]⟩, rfl⟩))
    · exact .inl (.inr ⟨e, ⟨he, by simp [hs]⟩, hm⟩)
    · exact .inr h
  simp only [RuleSet.circumstances, Modes.add_adv, Modes.add_dis]; omega

/-- A passive feature counts for whoever has it and is like it asks for. -/
theorem mem_passivesOf {p : Passive} {x : Creature} :
    p ∈ rs.passivesOf x ↔ p ∈ rs.passives ∧ p.feature ∈ x.features ∧ ∀ l ∈ p.whilst, x.like l = true := by
  simp [RuleSet.passivesOf]

/-- What `Like` asks. The rest of it is what it says on the sheet. -/
theorem like_iff {x : Creature} {t : ConditionTag} {k : EffectId} :
    (x.like .bloodied = true ↔ 2 * x.hp ≤ x.maxHp) ∧ (x.like .hurt = true ↔ x.hp < x.maxHp) ∧
      (x.like (.has t) = true ↔ x.has t = true) ∧ (x.like (.hasNot t) = true ↔ x.has t = false) ∧
      (x.like (.bears k) = true ↔ ∃ e ∈ x.effects, e.kind.id = k) ∧ (x.like .dead = true ↔ x.life = .dead) := by
  simp [Creature.like]

/-- A guard on the target looks at it as it is when the operation is reached. So "killed by this spell" is a guard behind
the damage. -/
theorem guard_target {l : List Like} (hd : s.creature? ctx.target = some d) :
    rs.holds s ctx (.target l) = true ↔ ∀ x ∈ l, d.like x = true := by
  simp [RuleSet.holds, hd]

/-- What an attack roll gets for the sort of creature on the other side: of both, and only if it is one. -/
theorem pairing_iff {m : Modes} : m ∈ rs.pairing c d ↔
    (∃ x ∈ (rs.passivesOf c).flatMap (·.versus) ++ c.effects.flatMap (·.kind.versus), (∀ l ∈ x.1, d.like l = true) ∧ x.2 = m) ∨
      ∃ x ∈ (rs.passivesOf d).flatMap (·.wary) ++ d.effects.flatMap (·.kind.wary), (∀ l ∈ x.1, c.like l = true) ∧ x.2 = m := by
  simp only [RuleSet.pairing, List.mem_map, List.mem_append, List.mem_filter, List.all_eq_true, or_and_right, exists_or, and_assoc]

/-- A Vulnerability to a weapon in some hands: it is there for a weapon, before its damage is dealt, in such hands. Nothing
else about the target changes. -/
theorem exposed_iff {t : DamageType} :
    t ∈ (rs.exposed s ctx c d).vulnerabilities ↔ t ∈ d.vulnerabilities ∨
      (∃ r w, ctx.strikes = some r ∧ r.weapon = some w ∧ .unarmed ∉ w.tags) ∧
        ∃ p ∈ rs.passivesOf d, ∃ l, (t, l) ∈ p.weakTo ∧ ∀ x ∈ l, c.like x = true := by
  have hw : ctx.strikes.any (·.weapon.any (!·.tags.contains .unarmed)) = true ↔
      ∃ r w, ctx.strikes = some r ∧ r.weapon = some w ∧ .unarmed ∉ w.tags := by
    simp [Option.any_eq_true]
  unfold RuleSet.exposed
  split
  · rename_i h
    simp only [List.mem_append, List.mem_map, List.mem_filter, List.mem_flatMap, List.all_eq_true, hw.mp h, true_and]
    constructor
    · rintro (⟨⟨_, l⟩, ⟨⟨p, hp, hm⟩, hl⟩, rfl⟩ | h)
      · exact .inr ⟨p, hp, l, hm, hl⟩
      · exact .inl h
    · rintro (h | ⟨p, hp, l, hm, hl⟩)
      · exact .inr h
      · exact .inl ⟨_, ⟨⟨p, hp, hm⟩, hl⟩, rfl⟩
  · rename_i h
    simp only [show ¬∃ r w, ctx.strikes = some r ∧ r.weapon = some w ∧ .unarmed ∉ w.tags from fun x => h (hw.mpr x), false_and, or_false]
    exact Iff.rfl

/-- "Grappled by you": from this creature, not from anybody. -/
theorem holds_iff {a : CreatureId} {t : ConditionTag} :
    d.holds a t = true ↔ ∃ e ∈ d.effects, e.source = a ∧ t ∈ e.kind.tagsOn d := by
  simp [Creature.holds]

/-- And nothing else is between them. -/
theorem nothing_between (hc : ∀ p ∈ rs.passives, p.feature ∈ c.features → ∀ x ∈ p.holds, d.holds ctx.source x.1 = false)
    (hd : ∀ p ∈ rs.passives, p.feature ∈ d.features → ∀ x ∈ p.guards, ctx.facts.answers ≠ some x.1)
    (he : ∀ e ∈ c.effects, e.source ≠ ctx.target) (hq : rs.pairing c d = []) : rs.between ctx c d = {} := by
  have h₁ : ((rs.passivesOf c).flatMap (·.holds)).filter (d.holds ctx.source ·.1) = [] := by
    simp only [List.filter_eq_nil_iff, List.mem_flatMap]
    rintro x ⟨p, hp, hx⟩; obtain ⟨hp, hf⟩ := mem_passivesOf.mp hp; simp [hc p hp hf.1 x hx]
  have h₂ : ((rs.passivesOf d).flatMap (·.guards)).filter (ctx.facts.answers == some ·.1) = [] := by
    simp only [List.filter_eq_nil_iff, List.mem_flatMap]
    rintro x ⟨p, hp, hx⟩; obtain ⟨hp, hf⟩ := mem_passivesOf.mp hp; simpa using hd p hp hf.1 x hx
  have h₃ : c.effects.filter (·.source == ctx.target) = [] := by
    simp only [List.filter_eq_nil_iff, beq_iff_eq]; exact he
  simp only [RuleSet.between, h₁, h₂, h₃, hq]; rfl

/-! ## What a hit does besides damage -/

/-- Whoever attacks and however: when the damage of a hit is done, everybody with an answer to it has it. Who
has a forced one, such as "the target has the Prone condition", has it whatever came between. -/
theorem hit_answered {i : Instr} (hi : i.op = .aftermath) (hg : rs.holds s ctx i.guard = true)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    (need rs s ctx i = none ↔ spawn rs s ctx .struck = []) ∧
      resolve rs s ctx i (.dice []) = (s, ctx, some .struck) := by
  constructor
  · simp only [need, hc, hd, hg, hi, List.isEmpty_iff]; simp [Op.outlives]
  · simp [resolve, hc, hd, hi]

/-- An attack with a price of its own is not made by an action that lets the player choose the attack: that one
does not have the price. -/
theorem limited_refused (hw : s.winner = none) {a : CreatureId} {id : ActionId} {spec : ActionSpec}
    {ts : List CreatureId} {fs : Facts} (hspec : rs.action? id = some spec) (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) (hb : spec.body.any (·.op.wields) = true) (hn : spec.attack = none)
    (hl : (c.attack fs.attack).limited = true) :
    step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ ha' hc' hspec' _ pays =>
    cases hspec.symm.trans hspec'; cases ha.symm.trans ha'; cases hc.symm.trans hc'
    have := (canPay_iff.mp pays).suited
    simp [Creature.misuses, ActionSpec.price, hn, hb, hl] at this
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- The same for an answer such as an Opportunity Attack: only the attacks that suit it, and with a part of the body that holds
somebody no attack on somebody else. -/
theorem answer_armed (hw : s.winner = none) {r : CreatureId} {spec : ReactionSpec} {rest : List Frame}
    {id : ReactionId} {fs : Facts} (hs : s.stack = .offer r spec ctx :: rest) (hc : s.creature? r = some c)
    (hb : spec.body.any (·.op.wields) = true) (h : step rs s (.react id fs) = .ok s') :
    (c.attack fs.attack).limited = false ∧
      (spec.melee = true → .ranged ∉ (c.attack fs.attack).tags) ∧ (∀ n, spec.attack = some n → fs.attack = n) ∧
      (spec.aim = .source → s.aims r fs.attack ctx.source = true) ∧ (spec.aim = .target → s.aims r fs.attack ctx.target = true) := by
  cases (step_ok_iff hw).mp h with
  | react hs' _ fits _ =>
    cases hs.symm.trans hs'
    simp only [State.wields, hc, Option.bind_some, State.choices, Creature.choices, hb, ite_true, Option.map_some, Option.all_some,
      List.contains_iff_mem, List.mem_filter, Bool.and_eq_true, Bool.not_eq_true', Bool.and_eq_false_iff] at fits
    obtain ⟨⟨_, ⟨hl, hm⟩, hn⟩, ha⟩ := fits
    refine ⟨hl, fun h hr => ?_, fun n h => ?_, fun h => ?_, fun h => ?_⟩
    · rcases hm with hm | hm
      · rw [h] at hm; cases hm
      · simp [hr] at hm
    · rw [h] at hn; exact (beq_iff_eq.mp hn).symm
    · rw [h] at ha; exact ha
    · rw [h] at ha; exact ha
  | roll hs' _ ok => cases hs.symm.trans hs'

/-- "The target gains no benefit from Half Cover or Three-Quarters Cover for this save." -/
theorem uncovered_save {a : Ability} {dc : DcSource} {g : Guard} {fs : Facts} {first : D20}
    {second : Option D20} {extra : Int} (hm : fs.magic = ctx.facts.magic) (hk : fs.stake = ctx.facts.stake)
    (hi : ∀ z, fs.says ctx.target (.inside z) = ctx.facts.says ctx.target (.inside z)) :
    (resolve rs s ctx { op := .saveRoll a dc (cover := false), guard := g } (.d20 first second extra)).2.1.saved =
      (resolve rs s { ctx with facts := fs } { op := .saveRoll a dc (cover := false), guard := g }
        (.d20 first second extra)).2.1.saved := by
  have ha : rs.auras s fs ctx.target = rs.auras s ctx.facts ctx.target := by
    simp only [RuleSet.auras, Aura.reaches, hi]
  cases hc : s.creature? ctx.source <;> cases hd : s.creature? ctx.target <;>
    simp [resolve, hc, hd, hm, RuleSet.auraSave, RuleSet.auraSaveModes, RuleSet.stakeModes, hk, ha]

/-! ## Spells and other magical effects -/

/-- Whether something is magical is up to the rule. What the caller says about it does not count. -/
theorem magic_of_rule (spec : ActionSpec) (fs : Facts) (m : Magic) :
    (spec.told { fs with magic := m }) = spec.told fs ∧ (spec.told fs).magic = spec.magic := ⟨rfl, rfl⟩

/-- The same for what it answers, such as leaving somebody's reach. A command answers nothing. -/
theorem answers_of_rule (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (a : ActionSpec) (fs : Facts)
    (t : Option Trigger) : (a.told { fs with answers := t }).answers = none ∧
      ∃ x, reaction s ctx r spec { fs with answers := t } = .proc x spec.body ∧ x.facts.answers = some spec.trigger :=
  ⟨rfl, _, rfl, rfl⟩

/-- The same for an answer, forced ones such as a repeated save included. -/
theorem magic_of_answer (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (fs : Facts) :
    ∃ x, reaction s ctx r spec fs = .proc x spec.body ∧ x.facts.magic = spec.magic := ⟨_, rfl, rfl⟩

/-- SRD "Magic Resistance": Advantage on saves against magic, unless something gives Disadvantage. It says
nothing about other saves. -/
theorem magic_resisted {p : Passive} {a : Ability} (hp : p ∈ rs.passivesOf d)
    (h : 0 < (p.contribution.magicModes.get a).adv) :
    (∀ w, rs.saveMode d a true w ≠ .disadvantage ∧
      ((rs.saveTotals d a true).dis + w.dis = 0 → rs.saveMode d a true w = .advantage)) ∧
      rs.saveTotals d a false = (rs.contribution d).saveModes.get a := by
  have hs : 0 < ((rs.ownContribution d).magicModes.get a).adv :=
    (Contribution.sum_modes (f := (·.magicModes.get a)) (by cases a <;> rfl) (fun _ _ => by simp) _).1.mpr
      ⟨_, List.mem_append.mpr (.inl (List.mem_map_of_mem hp)), h⟩
  have hs : 0 < (rs.saveTotals d a true).adv := by
    simp only [RuleSet.saveTotals, ite_true, rs.contribution_effects, Contribution.add_magicModes, PerAbility.get_add,
      Modes.add_adv]; omega
  refine ⟨fun w => ?_, Modes.add_zero _⟩
  unfold RuleSet.saveMode
  rw [Modes.resolve_eq]; simp only [Modes.add_adv, Modes.add_dis]
  refine ⟨?_, fun h₀ => ite_eq_left ⟨by omega, h₀⟩⟩
  split
  · simp
  · rw [ite_eq_right (by omega)]; simp

/-- SRD "Greater Magic Resistance": every save against magic is made, whatever the roll, unless a condition makes
it fail. -/
theorem proof_against_magic {a : Ability} (h : 0 < (rs.contribution d).magicProof)
    (hf : (rs.contribution d).saveFails.get a = 0) (dc : Nat) (first : D20) (second : Option D20) (extra : Int) :
    rs.saves d a dc first second extra true = true := by simp [RuleSet.saves, h, hf]

/-- "… and the attack rolls of spells automatically miss it." -/
theorem spells_miss {r : AttackRecord} (hr : ctx.attack = some r) (hw : r.weapon = none)
    (hd : s.creature? ctx.target = some d) (hm : ctx.facts.magic.magical = true)
    (h : 0 < (rs.contribution d).magicProof) : rs.outcomeOf s ctx = some .miss := by
  simp [RuleSet.outcomeOf, hr, hd, hw, RuleSet.spellproof, hm, h]

/-- "Advantage on saving throws you make to avoid or end the Charmed condition": a save of any body whose failure brings the
condition, and one whose success ends an effect with it. No other save has it. -/
theorem stake_iff {body : List Instr} {t : ConditionTag} : (stakes body).about d t = true ↔
    (∃ i ∈ body, i.guard = .notSaved ∧ ∃ k on, i.op = .applyEffect k on ∧ t ∈ k.conditions) ∨
      ∃ i ∈ body, i.guard = .saved ∧ ∃ e ∈ d.effects, t ∈ e.kind.conditions ∧ ∃ on, i.op = .endEffect (.kind e.kind.id) on := by
  simp only [Stake.about, stakes, Bool.or_eq_true, List.contains_iff_mem, List.mem_flatMap, List.any_eq_true, Bool.and_eq_true,
    List.mem_filterMap]
  constructor
  · rintro (⟨i, hi, h⟩ | ⟨e, he, ⟨i, hi, h⟩, ht⟩)
    · split at h
      · rename_i hg ho; exact .inl ⟨i, hi, hg, _, _, ho, h⟩
      · cases h
    · split at h
      · rename_i hg ho; cases h; exact .inr ⟨i, hi, hg, e, he, ht, _, ho⟩
      · cases h
  · rintro (⟨i, hi, hg, k, on, ho, ht⟩ | ⟨i, hi, hg, e, he, ht, on, ho⟩)
    · exact .inl ⟨i, hi, by simp only [hg, ho]; exact ht⟩
    · exact .inr ⟨e, he, ⟨i, hi, by simp only [hg, ho]⟩, ht⟩

/-- Whoever has it has it then. -/
theorem stake_counts {fs : Facts} {x : CreatureId} {m : SaveShift} {t : ConditionTag} (hx : s.creature? x = some d)
    (hm : (∃ p ∈ rs.passivesOf d, m ∈ p.saves) ∨ ∃ e ∈ d.effects, m ∈ e.kind.saves) (ht : t ∈ m.against)
    (hs : fs.stake.about d t = true) (hf : m.from_ = []) (a : Ability) :
    m.modes.adv ≤ (rs.auraSaveModes s fs x a).adv ∧ m.modes.dis ≤ (rs.auraSaveModes s fs x a).dis := by
  have h : m ∈ ((rs.passivesOf d).flatMap (·.saves) ++ d.effects.flatMap (·.kind.saves)).filter
      (fun m => m.against.any fun t => if m.from_ = [] then fs.stake.about d t else
      d.effects.any fun e => fs.stake.ends.contains e.kind.id && e.kind.conditions.contains t &&
        (s.creature? e.source).any (·.type ∈ m.from_)) := by
    refine List.mem_filter.mpr ⟨?_, List.any_eq_true.mpr ⟨t, ht, by simp [hf, hs]⟩⟩
    simpa only [List.mem_append, List.mem_flatMap] using hm
  have := modes_mem (List.mem_map_of_mem (f := (·.modes)) h)
  simp only [RuleSet.auraSaveModes, RuleSet.stakeModes, hx, Modes.add_adv, Modes.add_dis]; omega

/-- "A spell with a spell slot that restores Hit Points": the healing of anything else, and one that restores none, has no
answer. The healing that answers it has no slot, so it is not answered again. -/
theorem healed_with_slot {dice : DiceSource} {b : Bonus} {g : Guard} {n : Nat} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) :
    ((resolve rs s ctx { op := .heal dice b, guard := g } (.dice [n])).2.2 = some .healed ↔
      ctx.facts.slot.isSome = true ∧ d.hp < (heal d (rs.healing ctx c d dice b n)).hp) ∧
      ∀ (r : CreatureId) (spec : ReactionSpec) (fs : Facts), spec.magic.casts = false →
        ∃ x, reaction s ctx r spec fs = .proc x spec.body ∧ x.facts.slot = none := by
  refine ⟨?_, fun r spec fs h => ⟨_, rfl, by simp [h]⟩⟩
  rw [heal_applied hc hd]
  simp only [Bool.and_eq_true, decide_eq_true_eq]
  split <;> simp_all

/-- What is at stake is what the body of the rule says. -/
theorem stake_of_rule (spec : ActionSpec) (fs : Facts) (r : CreatureId) (x : ReactionSpec) :
    (spec.told fs).stake = stakes spec.body ∧ ∃ c, reaction s ctx r x fs = .proc c x.body ∧ c.facts.stake = stakes x.body :=
  ⟨rfl, _, rfl, rfl⟩

/-- A valid declared response attacks exactly the selected set. There is no roster
filter or maximum truncation after the check. -/
theorem selected_response_exact {r : CreatureId} {spec : ReactionSpec}
    {selection : ResponseSelection} {fs : Facts} {targets : List CreatureId}
    (hs : s.responseSelection ctx r spec = some selection)
    (ht : selection.checked fs = some targets) :
    response s ctx r spec fs = .volley r spec.shared (selection.targets fs)
      { fs with castTargeting := none, magic := spec.magic, school := none, level := s.sprung r spec, attack := ctx.facts.attack, stake := stakes spec.body } spec.body := by
  simp only [response, hs, ht]
  rw [(ResponseSelection.checked_spec ht).1]

/-- Invalid declared targets have no actionable response. The normal input check
rejects them before the interpreter pays the response's price. -/
theorem selected_response_invalid_no_need {r : CreatureId} {spec : ReactionSpec}
    {selection : ResponseSelection} {fs : Facts}
    (hs : s.responseSelection ctx r spec = some selection)
    (ht : selection.checked fs = none) (u : State) :
    (response s ctx r spec fs).need rs u = none := by
  simp [response, hs, ht, Frame.need]

/-- Target refusal returns no new state: neither payment nor pending work changes. -/
theorem selected_response_refused {r : CreatureId} {spec : ReactionSpec}
    {selection : ResponseSelection} {fs : Facts} {rest : List Frame}
    (hw : s.winner = none) (hole : s.stack = .offer r spec ctx :: rest)
    (he : eligible rs s ctx r spec = true) (fits : s.wields ctx r spec fs = true)
    (hs : s.responseSelection ctx r spec = some selection) (ht : selection.checked fs = none) :
    step rs s (.react spec.id fs) = .error .wrongTargets := by
  simp [step, hw, hole, Frame.need, he, Need.reject, hs, ResponseSelection.accepts, ht,
    State.wields] at *
  simp_all

/-! ## Consequences for several creatures, and the start of a turn -/

/-- What a storm does in its third turn it does in no other: with ten turn boundaries at the start, `n` have passed exactly
if `10 - n` are left. -/
theorem effect_age {r : CreatureId} {k : EffectId} {lo hi : Nat} :
    s.meets r c (.turnsLeft k lo hi) = true ↔ ∃ e ∈ c.effects, e.kind.id = k ∧ lo ≤ e.turnsLeft ∧ e.turnsLeft ≤ hi := by
  simp [State.meets, and_assoc]

/-- An answer for whoever has left a place: it is not said to be there. -/
theorem told_or_not (f : Fact) : ctx.is (.told f) = !ctx.is (.untold f) ∧ (ctx.is (.told f) = true ↔ ctx.facts.says ctx.target f = true) := by
  simp [Ctx.is]

/-- "Each creature in the area": everybody but the dead and the one whose area it is, if the caller says that it is
there and it is what the rule asks for. -/
theorem everybody_iff {r t : CreatureId} {spec : ReactionSpec} {f : Fact} (hm : spec.most = none) :
    t ∈ s.everybody ctx r spec (.told f) ↔ t ≠ r ∧ (spec.forced = true ∨ s.together r t = true) ∧ ctx.facts.says t f = true ∧
      ∃ d, s.creature? t = some d ∧ d.life ≠ .dead ∧ ∀ x ∈ spec.eachRequires, s.meets t d x = true := by
  simp only [State.everybody, State.eachCandidate, hm, List.mem_filter, List.mem_range, Bool.and_eq_true, Bool.or_eq_true, bne_iff_ne, Option.any_eq_true,
    List.all_eq_true]
  constructor
  · rintro ⟨_, ⟨⟨hne, hn⟩, d, hd, hl, ha⟩, hs⟩; exact ⟨hne, hn, hs, d, hd, hl, ha⟩
  · rintro ⟨hne, hn, hs, d, hd, hl, ha⟩; exact ⟨State.lt_of_creature hd, ⟨⟨hne, hn⟩, d, hd, hl, ha⟩, hs⟩

/-- "A second creature": no more than the rule says, whoever else is named. -/
theorem everybody_most {r : CreatureId} {spec : ReactionSpec} {who : Others} {n : Nat} (hm : spec.most = some n) :
    (s.everybody ctx r spec who).length ≤ n := by
  simp only [State.everybody, hm, List.length_take]; omega

/-- They all face one roll, and the body runs against each of them. -/
theorem area_rolls_once {r : CreatureId} {spec : ReactionSpec} {who : Others} (h : spec.aim = .each who) :
    consequence s ctx r spec =
      .volley (s.causer r spec.onBehalf) spec.shared (s.everybody ctx r spec who)
        { ctx.facts.places with magic := spec.magic, level := s.sprung r spec, attack := ctx.facts.attack, answers := some spec.trigger, stake := stakes spec.body }
        spec.body := by
  simp [consequence, h]

/-- Shared damage without a save is taken in full. -/
theorem shared_lands {half : Bool} {g : Guard} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (hs : ctx.saved = none) :
    (resolve rs s ctx { op := .land half, guard := g } (.dice [])).2.1.damage = blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool := by
  have hm : ∀ x p, (rs.deal s x p).2.1.damage = p.taken := fun x p => by unfold RuleSet.deal State.takes; split <;> rfl
  cases half <;> cases hp : rs.potent ctx c <;>
    simp [resolve, hc, hd, RuleSet.poured, RuleSet.spares, RuleSet.halves, hs, hp, hm]

/-- What the caller says with the end of a turn holds for what starts with the next one. -/
theorem heard_at_start (s : State) (fs : Facts) : (endTurn rs s fs).passTurn.heard = fs ∧
    ∀ u : State, u.saveDue = [] → startFrames rs u = u.rechargeDue ++ turnFrames rs u .turnStarts u.heard := by
  constructor
  · unfold State.passTurn; split
    · rfl
    · unfold advanceTurn; repeat' split
      all_goals rfl
  · intro u hu; simp [startFrames, hu]

/-- "Immune to this ghast's Stench": what one creature has done keeps only that creature from doing it again, and an
effect that counts by its source leaves those of others alone. -/
theorem immune_to_one {r : CreatureId} {spec : ReactionSpec} {k : EffectId} {e : EffectInstance} (hk : spec.unless_ = some k)
    (hd : s.creature? ctx.target = some d) (he : e ∈ d.effects) (hid : e.kind.id = k) :
    (e.source = r → eligible rs s ctx r spec = false) ∧
      (spec.mine = none → spec.bySide = none → spec.largerBy = none → spec.against = [] → (∀ e ∈ d.effects, e.kind.id = k → e.source ≠ r) → s.unspoiled ctx r spec = true) ∧
      ∀ kind src clock, kind.perSource = true → e.source ≠ src → e ∈ (d.gainEffect kind src clock).effects := by
  constructor
  · intro hs
    have : s.unspoiled ctx r spec = false := by
      simp only [State.unspoiled, hk, Option.all_some, hd, Option.any_some, Bool.and_eq_false_iff, Bool.not_eq_false',
        List.any_eq_true]
      exact .inl (.inl (.inl (.inl ⟨e, he, by simp [hid, hs]⟩)))
    unfold eligible; split <;> simp [this]
  refine ⟨fun hm hb hl ha h => ?_, ?_⟩
  · simp only [State.unspoiled, hk, hm, hb, hl, ha, List.isEmpty_nil, Bool.true_or, Option.all_some, Option.all_none, Bool.and_true, hd, Option.any_some, Bool.not_eq_true']
    rw [← Bool.not_eq_true, List.any_eq_true]
    rintro ⟨x, hx, hxr⟩
    simp only [Bool.and_eq_true, beq_iff_eq] at hxr
    exact h x hx hxr.1 hxr.2
  · intro kind src clock hp hs
    exact List.mem_cons_of_mem _ (List.mem_filter.mpr ⟨he, by simp [hp, hs]⟩)

/-! ## Dropping to 0 Hit Points -/

/-- As long as somebody can keep a creature from dropping, nothing has happened to it: the damage waits. -/
theorem ward_first {x : Ctx} {p : Blow} (h : rs.brink s x p = true) (hs : rs.softens s x p = false) :
    (rs.deal s x p).1 = s ∧ (rs.deal s x p).2.2 = some .wouldDrop ∧
      ((s.dealDamage x.target p.taken p.crit p.drain).lifeOf x.target ≠ .alive) := by
  refine ⟨by simp [RuleSet.deal, RuleSet.awaits, h, hs], by simp [RuleSet.deal, RuleSet.awaits, h, hs], ?_⟩
  simp only [RuleSet.brink, Bool.and_eq_true, bne_iff_ne] at h; exact h.1.2

/-- Before that, whoever can take something off the damage is asked, once, and nothing has happened yet either. What it takes off
counts whatever the damage is from, and there is no less than none. -/
theorem softened_first {x : Ctx} {p : Blow} (h : rs.softens s x p = true) :
    (rs.deal s x p).1 = s ∧ (rs.deal s x p).2.2 = some .wouldTake ∧
      ∀ n, ((rs.deal s x p).2.1.alter (.soften n)).pending = some { p with asked := true, taken := p.taken - n } := by
  simp [RuleSet.deal, RuleSet.awaits, h, Ctx.alter]

/-- "It drops to 1 Hit Point instead": it takes less than all it has, so it stays up, and if the damage was enough
to bring it down, 1 Hit Point is what is left of its pool. -/
theorem spared_stays_up {p : Blow} {t : CreatureId} (hw : d.WF) (hl : d.life = .alive) (hs : p.spared = true) :
    (d.hurt (p.landed s t d).taken p.crit).life = .alive ∧
      (d.pool ≤ p.taken → d.pool - (p.landed s t d).taken = 1) := by
  have hpos : 0 < d.pool := Nat.lt_of_lt_of_le ((hw.alive_iff.mp hl)) (by unfold Creature.pool; omega)
  have ht : (p.landed s t d).taken = min p.taken (d.pool - 1) := by
    unfold Blow.landed; rw [ite_eq_left hs]; dsimp only; split <;> rfl
  rw [ht]
  exact ⟨(Creature.hurt_alive_iff hw hl _ _).mpr (by omega), by omega⟩

/-- Damage that nobody has kept back lands as it was. -/
theorem unspared_lands {p : Blow} {t : CreatureId} (hs : p.spared = false) : p.landed s t d = p := by
  simp [Blow.landed, hs]

/-- What has to happen is not declined. -/
theorem compulsory_not_declined (hw : s.winner = none) {r : CreatureId} {spec : ReactionSpec} {rest : List Frame}
    (hs : s.stack = .offer r spec ctx :: rest) (hc : spec.compulsory = true) : step rs s .decline ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | decline hs' _ free => cases hs.symm.trans hs'; rw [hc] at free; cases free
  | pass hs' => cases hs.symm.trans hs'
  | roll hs' => cases hs.symm.trans hs'

/-- "Can score a Critical Hit on a roll of 19 or 20": the lowest number that any of its modifiers names for this attack, and never
more than 20. -/
theorem crit_from {via : AttackVia} : rs.critFrom ctx c via ≤ 20 ∧
    ∀ m ∈ rs.modifiers ctx c (some (via.used c, via.ability c)), rs.critFrom ctx c via ≤ m.critFrom := by
  unfold RuleSet.critFrom
  generalize rs.modifiers ctx c (some (via.used c, via.ability c)) = l
  induction l with
  | nil => simp
  | cons a l ih =>
    simp only [List.map_cons, List.foldr_cons, List.mem_cons, forall_eq_or_imp]
    exact ⟨by omega, by omega, fun m hm => Nat.le_trans (Nat.min_le_right ..) (ih.2 m hm)⟩

/-- "Any Critical Hit against you becomes a normal hit." -/
theorem no_critical (hd : s.creature? ctx.target = some d) (h : 0 < (rs.contribution d).noCrit) :
    rs.outcomeOf s ctx ≠ some .critical ∧ rs.critFactor s ctx = 1 := by
  have : rs.outcomeOf s ctx ≠ some .critical := by
    unfold RuleSet.outcomeOf; rw [hd]
    split
    · rename_i hx; cases hx
      simp only [h, decide_true, ne_eq, Option.some.injEq]
      split
      · simp
      · generalize AttackOutcome.sharpen _ _ = o; cases o <;> simp [AttackOutcome.blunt]
    · simp
  exact ⟨this, by simp [RuleSet.critFactor, this]⟩

/-- "You can hit instead", whatever the roll is. A natural 20 is still a Critical Hit. -/
theorem made_hit {r : AttackRecord} (hr : ctx.attack = some r) (hd : s.creature? ctx.target = some d)
    (hp : rs.spellproof ctx d = false) (hst : r.stray = false) : rs.holds s (ctx.alter .hit) .hit = true := by
  have hp : (ctx.facts.magic.magical && decide (0 < (rs.contribution d).magicProof)) = false := hp
  simp only [RuleSet.holds, RuleSet.outcomeOf, Ctx.alter, hr, Option.map_some, hd, RuleSet.spellproof, hp,
    Bool.and_false, hst, Bool.or_false, Bool.false_eq_true, ite_false, Bool.true_and]
  have key : ∀ b g : Bool, ((some ((AttackOutcome.critical.sharpen b).blunt g) == some .hit) || (some ((AttackOutcome.critical.sharpen b).blunt g) == some .critical)) = true ∧
      ((some ((AttackOutcome.hit.sharpen b).blunt g) == some .hit) || (some ((AttackOutcome.hit.sharpen b).blunt g) == some .critical)) = true := by decide
  by_cases h : r.face.val = 20
  · simp only [h, bne_self_eq_false, Bool.false_eq_true, ite_false, attackOutcome_natural_twenty h]; exact (key _ _).1
  · simp only [bne_iff_ne, ne_eq, h, not_false_eq_true, ite_true]; exact (key _ _).2

/-- "A creature marked by your spell": the mark of somebody else does not count. -/
theorem only_mine {r : CreatureId} {spec : ReactionSpec} {k : EffectId} (hk : spec.mine = some k)
    (hd : s.creature? ctx.target = some d) (h : s.unspoiled ctx r spec = true) :
    ∃ e ∈ d.effects, e.kind.id = k ∧ e.source = r := by
  simp only [State.unspoiled, hk, Option.all_some, hd, Option.any_some, Bool.and_eq_true, List.any_eq_true,
    beq_iff_eq] at h
  exact h.1.1.1.2

/-- "Until you or your allies damage the target": nobody else ends it so. -/
theorem by_side {r : CreatureId} {spec : ReactionSpec} {k : EffectId} (hk : spec.bySide = some k)
    (hd : s.creature? ctx.target = some d) (h : s.unspoiled ctx r spec = true) :
    ∃ e ∈ d.effects, e.kind.id = k ∧ (e.source = ctx.source ∨
      ∃ a b, s.creature? e.source = some a ∧ s.creature? ctx.source = some b ∧ b.team = a.team) := by
  simp only [State.unspoiled, State.sideOf, hk, Option.all_some, hd, Option.any_some, Bool.and_eq_true, List.any_eq_true,
    beq_iff_eq, Bool.or_eq_true, Option.any_eq_true] at h
  obtain ⟨e, he, hid, h | ⟨a, ha, b, hb, ht⟩⟩ := h.1.1.2
  · exact ⟨e, he, hid, .inl h⟩
  · exact ⟨e, he, hid, .inr ⟨a, b, ha, hb, ht⟩⟩

/-! ## One resource turned into another, and healing with a spell slot -/

/-- SRD "Font of Magic", "Font of Inspiration": what goes out, what comes in, and never more than the maximum. -/
theorem exchange_exact {r r' : Resource} {n m : Nat} {most : Option Bonus} (hne : r' ≠ r) (hn : n ≤ c.uses r) :
    (c.exchange r n r' m most).uses r = c.uses r - n ∧
      (c.exchange r n r' m most).uses r' =
        c.uses r' + min m ((most.map fun (b : Bonus) => (max 1 (b.eval c) - c.uses r').toNat).getD m) ∧
      ∀ b, most = some b → (c.uses r' : Int) ≤ max 1 (b.eval c) →
        ((c.exchange r n r' m most).uses r' : Int) ≤ max 1 (b.eval c) := by
  have own : ∀ (k : Nat) (l : List (Resource × Nat)), usesOf r' (grantUses r' k l) = usesOf r' l + k := by
    intro k l; induction l with
    | nil => unfold grantUses; split <;> simp_all [usesOf]
    | cons p l ih => obtain ⟨a, v⟩ := p; simp only [grantUses]; split <;> simp_all [usesOf]
  have other : usesOf r' (spendUses r n c.resources) = usesOf r' c.resources := by
    generalize c.resources = l
    induction l with
    | nil => rfl
    | cons p l ih =>
      obtain ⟨a, v⟩ := p; simp only [spendUses]; split
      · rename_i h; subst h; simp [usesOf, Ne.symm hne]
      · simp only [usesOf, ih]
  have h₂ : (c.exchange r n r' m most).uses r' =
      c.uses r' + min m ((most.map fun (b : Bonus) => (max 1 (b.eval c) - c.uses r').toNat).getD m) := by
    unfold Creature.exchange; rw [ite_eq_left hn]
    simp only [Creature.uses, own, other]
  refine ⟨?_, h₂, fun b hb hle => ?_⟩
  · unfold Creature.exchange; rw [ite_eq_left hn]
    simp only [Creature.uses, usesOf_grant_ne hne, usesOf_spend]
  · rw [h₂]; subst hb; simp only [Option.map_some, Option.getD_some]; omega

/-- Whoever has not got enough gets nothing for it. -/
theorem exchange_refused {r r' : Resource} {n m : Nat} {most : Option Bonus} (hn : c.uses r < n) :
    c.exchange r n r' m most = c := by
  unfold Creature.exchange; exact ite_eq_right (by omega)

/-- SRD "Disciple of Life": 2 plus the level of the slot, only for a spell that is cast with one. -/
theorem mends_with_slot {p : Passive} {n l : Nat} (hp : rs.passivesOf c = [p])
    (hm : p.mends = some n) : (ctx.facts.slot = some l → rs.mending ctx c = n + l) ∧
      (ctx.facts.slot = none → rs.mending ctx c = 0) := by
  constructor <;> intro h <;> simp [RuleSet.mending, h, hp, hm]

/-- Who cannot regain Hit Points regains none, and neither does whoever is not in the place where it could. Else it is the dice
or their highest sum, the bonus, and what a feature adds to a spell cast with a slot. -/
theorem healing_amount {dice : DiceSource} {b : Bonus} {n : Nat} :
    (0 < (rs.contribution d).noHeal → rs.healing ctx c d dice b n = 0) ∧
      (∀ e ∈ d.effects, ∀ z, e.kind.dry = some z → ctx.facts.says ctx.target (.inside z) = false → rs.healing ctx c d dice b n = 0) ∧
      (d.unhealing = true → rs.healing ctx c d dice b n = 0) ∧
      ((rs.contribution d).noHeal = 0 → d.unhealing = false → (∀ e ∈ d.effects, ∀ z, e.kind.dry = some z → ctx.facts.says ctx.target (.inside z) = true) →
        rs.healing ctx c d dice b n = (((if 0 < (rs.contribution d).healMost then (dice.eval c).1 * (dice.eval c).2 else n : Nat) : Int) +
          b.eval c + rs.mending ctx c).toNat) := by
  refine ⟨fun h => by simp [RuleSet.healing, h], fun e he z hz hs => ?_, fun h => by simp [RuleSet.healing, h], fun h hu hall => ?_⟩
  · have : (d.effects.any fun e => e.kind.dry.any fun z => !ctx.facts.says ctx.target (.inside z)) = true :=
      List.any_eq_true.mpr ⟨e, he, by simp [hz, hs]⟩
    simp [RuleSet.healing, this]
  · have : (d.effects.any fun e => e.kind.dry.any fun z => !ctx.facts.says ctx.target (.inside z)) = false := by
      rw [← Bool.not_eq_true, List.any_eq_true]
      rintro ⟨e, he, hx⟩
      cases hz : e.kind.dry with
      | none => simp [hz] at hx
      | some z => simp [hz, hall e he z hz] at hx
    simp [RuleSet.healing, this, h, hu]

/-- What keeps a creature from regaining Hit Points together with a condition does not count while it is immune to that. -/
theorem unhealing_iff : d.unhealing = true ↔ ∃ e ∈ d.effects, .healing ∈ e.kind.barsOn d := by
  simp [Creature.unhealing, List.any_eq_true]

/-- The slot is what the rule is cast with, whatever the caller says. A use of something else is no slot. -/
theorem slot_of_rule (spec : ActionSpec) (fs : Facts) (x : Option Nat) :
    (spec.told { fs with slot := x }).slot = (if spec.magic.casts then spec.cost.resource.bind (·.1.slotLevel) else none) ∧
      ∀ l, 1 ≤ l → l ≤ 9 → (Resource.spellSlot l).slotLevel = some l := by
  refine ⟨rfl, fun l h₁ h₂ => ?_⟩
  have : (Resource.spellSlot l).isSlot = true := by
    simp [Resource.isSlot, Resource.spellSlot]; omega
  simp only [Resource.slotLevel, this, ite_true]
  simp [Resource.spellSlot]

/-! ## Another ability score for a while -/

/-- "Your Strength score is 21. It has no effect if your score is that or higher": the sheet or the best effect. -/
theorem score_iff {a : Ability} {n : Nat} :
    n ≤ c.score a ↔ n ≤ c.abilities.get a ∨ ∃ e ∈ c.effects, n ≤ e.kind.scores.get a := by
  unfold Creature.score
  induction c.effects with
  | nil => simp
  | cons e l ih =>
    simp only [List.map_cons, List.foldr_cons, List.mem_cons, exists_eq_or_imp]
    rw [show ∀ x y : Nat, (n ≤ max x y ↔ n ≤ x ∨ n ≤ y) from fun x y => by omega, ih]
    exact ⟨fun h => by rcases h with h | h | h <;> simp [h], fun h => by rcases h with h | h | h <;> simp [h]⟩

/-- Numbers that are printed count the modifier of the sheet, and they move with the score. -/
theorem printed_moves {n : Int} {a : Ability} :
    (c.weapon.toHit = some n → attackBonus c = n + (c.mod c.weapon.ability - abilityMod (c.abilities.get c.weapon.ability))) ∧
      (c.weapon.flat = some n →
        Bonus.weaponAbility.eval c = n + (c.mod c.weapon.ability - abilityMod (c.abilities.get c.weapon.ability))) ∧
      (c.printedSaves.lookup a = some n → saveBonus c a = n + (c.mod a - abilityMod (c.abilities.get a))) := by
  refine ⟨fun h => ?_, fun h => ?_, fun h => ?_⟩
  · simp [attackBonus, h, Creature.lift]
  · simp [Bonus.eval, Creature.weaponFlat, h, Creature.lift]
  · simp [saveBonus, h, Creature.lift]

/-- An ability check without a printed skill goes by the score that counts now: Athletics after a Potion of Giant Strength. -/
theorem check_moves {a : Ability} {k : Option Skill} (h : (k.bind fun k => (c.skills.lookup k).map (·, k)) = none) :
    checkBonus c a k = c.mod a := by simp [checkBonus, h]

/-- Without such an effect the sheet counts. -/
theorem sheet_score {a : Ability} (h : ∀ e ∈ c.effects, e.kind.scores.get a = 0) :
    c.mod a = abilityMod (c.abilities.get a) ∧ c.lift a = 0 := by
  have : c.score a = c.abilities.get a := by
    apply Nat.le_antisymm
    · rcases score_iff.mp (Nat.le_refl (c.score a)) with h' | ⟨e, he, h'⟩
      · exact h'
      · rw [h e he] at h'; omega
    · exact score_iff.mpr (.inl (Nat.le_refl _))
  exact ⟨by rw [Creature.mod, this], by simp [Creature.lift, Creature.mod, this]⟩

/-- An effect that adds to the spell save DC adds to every one, as printed or not. -/
theorem dc_effect {e : EffectInstance} {a : Ability} (h : e ∈ c.counting) :
    c.spellDC a = c.spellDC a - e.kind.spellDc + e.kind.spellDc ∧ e.kind.spellDc ≤ c.spellDC a := by
  have key : ∀ l : List EffectInstance, e ∈ l → e.kind.spellDc ≤ (l.map (·.kind.spellDc)).sum := by
    intro l hl
    induction l with
    | nil => cases hl
    | cons b l ih =>
      rw [List.map_cons, List.sum_cons]
      rcases List.mem_cons.mp hl with rfl | hl
      · omega
      · have := ih hl; omega
  have : e.kind.spellDc ≤ c.spellDC a := Nat.le_trans (key _ h) (Nat.le_add_left ..)
  exact ⟨by omega, this⟩

/-! ## Auras -/

/-- Whom an aura helps: SRD "you and your allies", and only while they are inside. Its bearer always is. -/
theorem aura_iff {fs : Facts} {x : CreatureId} {u : Aura} {o : Creature} :
    (u, o) ∈ rs.auras s fs x ↔ ∃ b, s.creature? b = some o ∧ u ∈ rs.aurasOf o ∧ u.reaches s fs x b o = true := by
  simp only [RuleSet.auras, List.mem_flatMap, List.mem_range]
  constructor
  · rintro ⟨b, _, h⟩
    split at h
    · rename_i o' ho
      obtain ⟨v, hv, he⟩ := List.mem_map.mp h
      cases he
      exact ⟨b, ho, (List.mem_filter.mp hv).1, (List.mem_filter.mp hv).2⟩
    · simp at h
  · rintro ⟨b, ho, hu, hr⟩
    refine ⟨b, (List.getElem?_eq_some_iff.mp ho).1, ?_⟩
    rw [ho]
    exact List.mem_map.mpr ⟨u, List.mem_filter.mpr ⟨hu, hr⟩, rfl⟩

/-- A place that is bad for its bearer, such as sunlight for a wraith: whenever the caller says that it is there, each of
its attack rolls, saves and checks has the modes of that aura. -/
theorem bad_place {fs : Facts} {x : CreatureId} {u : Aura} {o : Creature} {a : Ability} (hx : s.creature? x = some o)
    (hu : u ∈ rs.aurasOf o) (hm : u.members = .selfInside) (ha : u.awake = false) (hi : fs.says x (.inside u.zone) = true) :
    u.attackModes.dis ≤ (rs.auraAttack s fs x).dis ∧ (u.saveModes.get a).dis ≤ (rs.auraSaveModes s fs x a).dis ∧
      (u.checkModes.get a).dis ≤ (rs.auraCheckModes s fs x a).dis := by
  have h : (u, o) ∈ rs.auras s fs x := aura_iff.mpr ⟨x, hx, hu, by simp [Aura.reaches, hm, ha, hi]⟩
  exact ⟨(modes_mem (List.mem_map_of_mem (f := fun y : Aura × Creature => y.1.attackModes) h)).2,
    Nat.le_trans (modes_mem (List.mem_map_of_mem (f := fun y : Aura × Creature => y.1.saveModes.get a) h)).2 (Nat.le_add_right ..),
    (modes_mem (List.mem_map_of_mem (f := fun y : Aura × Creature => y.1.checkModes.get a) h)).2⟩

/-- "Creatures of your choice in the aura": attack rolls against whoever is said to be inside have the modes of the aura,
whoever attacks and whatever team it is in. -/
theorem aura_guards {b : CreatureId} {u : Aura} {o : Creature} (hb : s.creature? b = some o) (hu : u ∈ rs.aurasOf o)
    (hm : u.members = .whoever) (ho : u.awake = false ∨ o.life = .alive ∧ o.has .incapacitated = false)
    (hi : ctx.facts.says ctx.target (.inside u.zone) = true) :
    u.defenseModes.adv ≤ (rs.auraFight s ctx).adv ∧ u.defenseModes.dis ≤ (rs.auraFight s ctx).dis := by
  have h : (u, o) ∈ rs.auras s ctx.facts ctx.target := aura_iff.mpr ⟨b, hb, hu, by
    unfold Aura.reaches; rw [hm]; rcases ho with ho | ⟨h₁, h₂⟩ <;> simp [*]⟩
  have := modes_mem (List.mem_map_of_mem (f := fun y : Aura × Creature => y.1.defenseModes) h)
  simp only [RuleSet.auraFight, RuleSet.auraDefense, Modes.add_adv, Modes.add_dis]; dsimp only at this; omega

/-- "Until the end of your next turn": the end of the turn in which the effect comes is not that one, and it does not matter whose
turn it was when it came. -/
theorem next_turn_end {k : EffectKind} {x y : CreatureId} {own : Bool} (h : k.expiry = .endOfSource 1 ∨ k.expiry = .endOfBearer 1) :
    let e : EffectInstance := { kind := k, source := x, turnsLeft := k.expiry.turns own, clock := y }
    tick y .ends [e] = (if own then [{ e with turnsLeft := 1 }] else []) ∧ tick y .ends [{ e with turnsLeft := 1 }] = [] := by
  rcases h with h | h <;> cases own <;> simp [tick, h, Expiry.turns]

/-- Whether it is the turn that counts is read off the battle. -/
theorem owns_iff {k : EffectKind} {x t : CreatureId} : s.owns k x t = true ↔ s.actorId? = some (k.expiry.clock x t) := by
  simp [State.owns]

/-- "Cumulative": each new one adds itself, and none of those before is lost. -/
theorem stacked {k : EffectKind} (h : k.stacks = true) (x t : CreatureId) :
    (c.gainEffect k x t).effects = { kind := k, source := x, turnsLeft := k.expiry.turns, clock := t } :: c.effects := by
  simp [Creature.gainEffect, h]

/-- An answer to a melee attack finds a weapon that is not a ranged one, or a spell that says it is one. -/
theorem melee_iff {v : AttackVia} : v.melee c = true ↔
    ((v = .weapon ∨ ∃ a, v = .weaponWith a) ∧ .ranged ∉ c.weapon.tags) ∨ ∃ a, v = .spell a true := by
  cases v <;> simp [AttackVia.melee]

/-- An aura of an Incapacitated creature is gone, if the rule says so. Somebody of another team has nothing from it,
and somebody else only what is said to be inside. -/
theorem aura_reaches {fs : Facts} {x b : CreatureId} {u : Aura} {o : Creature} (h : u.reaches s fs x b o = true) :
    (u.awake = true → o.life = .alive ∧ o.has .incapacitated = false) ∧
      (x = b ∨ u.members = .whoever ∨ ∃ d, s.creature? x = some d ∧ d.team = o.team) ∧
      (x ≠ b ∨ u.members ≠ .selfAndAllies → fs.says x (.inside u.zone) = true) := by
  unfold Aura.reaches at h
  cases hm : u.members <;> cases hx : s.creature? x <;> cases hi : fs.says x (.inside u.zone) <;>
    simp_all <;> grind

/-- "Only one such aura": of two auras of one kind the better one counts, whoever has them. -/
theorem one_aura {f : Aura × Creature → Int} {l : List (Aura × Creature)} {z : EffectId} (hl : l ≠ [])
    (h : ∀ p ∈ l, p.1.zone = z) : bestOfEach f l = (l.map f).foldr max 0 := by
  have hd : (l.map (·.1.zone)).eraseDups = [z] := by
    cases l with
    | nil => exact absurd rfl hl
    | cons p l =>
      simp only [List.map_cons, List.eraseDups_cons, h p List.mem_cons_self]
      rw [List.filter_eq_nil_iff.mpr]
      · rfl
      · intro y hy
        obtain ⟨q, hq, rfl⟩ := List.mem_map.mp hy
        simp [h q (List.mem_cons_of_mem _ hq)]
  have hf : l.filter (·.1.zone == z) = l := List.filter_eq_self.mpr fun p hp => by simp [h p hp]
  simp [bestOfEach, hd, hf]

/-- Who is in an area is known to every consequence. Nothing else that is said with an input is. -/
theorem places_known {fs : Facts} {x : CreatureId} {f : Fact} :
    fs.places.says x f = (fs.says x f && match f with | .inside _ => true | _ => false) := by
  simp only [Facts.places, Facts.says, List.contains_eq_any_beq, List.any_filter]
  induction fs.said with
  | nil => rfl
  | cons p l ih =>
    simp only [List.any_cons, ih]
    by_cases h : (x, f) = p
    · subst h; cases f <;> simp
    · have : ((x, f) == p) = false := by simpa using h
      simp [this]

/-- "While Poisoned in this way, it can't take an action": whoever is immune to the condition can. -/
theorem bars_with {k : EffectKind} {t : ConditionTag} (h : k.barsWith = some t) (hi : c.admits t = false) :
    k.barsOn c = [] ∧ k.tagsOn c = [] := by
  simp [EffectKind.barsOn, EffectKind.tagsOn, EffectKind.live, h, hi]

/-- "While Poisoned, the target has the Unconscious condition": it is over as soon as the other effect is gone. -/
theorem hangs_on {k : EffectKind} {x : EffectId} (h : k.during = some x) (hx : ∀ e ∈ c.effects, e.kind.id ≠ x) :
    k.barsOn c = [] ∧ k.tagsOn c = [] ∧ ∀ e : EffectInstance, e.kind = k → c.heeds e = false := by
  have : (c.effects.any (·.kind.id == x)) = false := by simpa using hx
  refine ⟨?_, ?_, ?_⟩
  rotate_right
  · rintro e rfl; simp [Creature.heeds, EffectKind.hangs, h, this]
  all_goals simp [EffectKind.barsOn, EffectKind.tagsOn, EffectKind.live, EffectKind.hangs, h, this]

/-! ## Conditions -/

/-- SRD: a condition brings those that it includes. Whoever is Paralyzed, Petrified, Stunned or
Unconscious is Incapacitated, and whoever is Unconscious is Prone. -/
theorem has_included {t u : ConditionTag} (ht : c.has t = true) (hu : u ∈ t.included) :
    c.has u = true := by
  have key : ∀ l : List ConditionTag, t ∈ l.flatMap (·.all) → u ∈ l.flatMap (·.all) := by
    intro l h
    obtain ⟨v, hv, h⟩ := List.mem_flatMap.mp h
    refine List.mem_flatMap.mpr ⟨v, hv, ?_⟩
    revert h hu; cases v <;> cases t <;> simp [ConditionTag.all, ConditionTag.included] <;> grind
  simp only [Creature.has, Creature.tags, List.contains_iff_mem, List.mem_append] at ht ⊢
  refine ht.imp (fun h => ?_) fun h => ?_
  · unfold Creature.ownTags at h ⊢
    rcases List.mem_append.mp h with h | h
    · split at h
      · rw [ite_eq_left ‹_›]
        exact List.mem_append.mpr (.inl (by simpa using key [.unconscious] (by simpa using h)))
      · cases h
    · exact List.mem_append.mpr (.inr (key _ h))
  · obtain ⟨e, he, h⟩ := List.mem_flatMap.mp h
    exact List.mem_flatMap.mpr ⟨e, he, key _ h⟩

/-- "The stalker has the Invisible condition": it has it whatever ends, unless something makes it immune. -/
theorem innate_iff {t : ConditionTag} (hl : c.life ≠ .dying) (he : c.effects = []) (hi : ∀ u ∈ c.innate, u.included = []) :
    c.has t = true ↔ t ∈ c.innate ∧ c.admits t = true := by
  simp only [Creature.has, Creature.tags, Creature.ownTags, ite_eq_right hl, he, List.flatMap_nil, List.append_nil, List.nil_append,
    List.contains_iff_mem, List.mem_flatMap, List.mem_filter, ConditionTag.all, List.mem_cons]
  constructor
  · rintro ⟨u, ⟨hu, ha⟩, rfl | h⟩
    · exact ⟨hu, ha⟩
    · rw [hi u hu] at h; cases h
  · rintro ⟨h, ha⟩; exact ⟨t, ⟨h, ha⟩, .inl rfl⟩

/-- Immunity to a condition: no effect imposes it. Only another condition may still bring it, as
Unconscious brings Prone. -/
theorem immune_to_condition {t : ConditionTag} (hl : c.life ≠ .dying) (hi : c.admits t = false)
    (honly : ∀ u : ConditionTag, t ∈ u.included → c.admits u = false) : c.has t = false := by
  rw [← Bool.not_eq_true]
  intro h
  simp only [Creature.has, Creature.tags, List.contains_iff_mem, List.mem_append,
    Creature.ownTags, ite_eq_right hl, List.not_mem_nil, false_or, List.mem_flatMap, EffectKind.tagsOn,
    List.mem_filter, ConditionTag.all, List.mem_cons, Bool.and_eq_true] at h
  rcases h with ⟨u, ⟨_, hu⟩, rfl | h⟩ | ⟨e, _, u, ⟨_, _, hu⟩, rfl | h⟩
  · rw [hi] at hu; cases hu
  · rw [honly u h] at hu; cases hu
  · rw [hi] at hu; cases hu
  · rw [honly u h] at hu; cases hu

private theorem tag_sum {f : Contribution → Nat}
    (hf : ∀ a b, f (a + b) = f a + f b) {t : ConditionTag} (h : c.has t = true) :
    f t.contribution ≤ f (rs.contribution c) := by
  have sum : ∀ {l : List ConditionTag}, t ∈ l →
      f t.contribution ≤ f (.sum (l.map (·.contribution))) := by
    intro l hl
    induction l with
    | nil => cases hl
    | cons a l ih =>
      simp only [List.map_cons, Contribution.sum_cons, hf]
      rcases List.mem_cons.mp hl with rfl | hl
      · omega
      · have := ih hl; omega
  have outer : ∀ {l : List EffectInstance} {e : EffectInstance}, e ∈ l →
      f (e.share c) ≤ f (.sum (l.map (·.share c))) := by
    intro l e hl
    induction l with
    | nil => cases hl
    | cons a l ih =>
      simp only [List.map_cons, Contribution.sum_cons, hf]
      rcases List.mem_cons.mp hl with rfl | hl
      · omega
      · have := ih hl; omega
  simp only [Creature.has, Creature.tags, List.contains_iff_mem, List.mem_append] at h
  rw [rs.contribution_effects, hf]
  rcases h with h | h
  · have := sum h
    simp only [RuleSet.ownContribution, Contribution.sum_append, hf]; omega
  · obtain ⟨e, he, h⟩ := List.mem_flatMap.mp h
    refine Nat.le_trans (sum h) (Nat.le_trans ?_ (Nat.le_trans (outer he) (Nat.le_add_left ..)))
    rw [EffectInstance.share, hf]; exact Nat.le_add_left ..

/-- SRD "Paralyzed", "Petrified", "Stunned", "Unconscious": Strength and Dexterity saves fail,
whatever is rolled and whatever helps. -/
theorem helpless_fails_save {t : ConditionTag} {a : Ability} (h : d.has t = true)
    (ht : t = .paralyzed ∨ t = .petrified ∨ t = .stunned ∨ t = .unconscious)
    (ha : a = .str ∨ a = .dex) (dc : Nat) (first : D20) (second : Option D20) (extra : Int) :
    rs.saves d a dc first second extra = false := by
  have hs := tag_sum (rs := rs) (f := (·.saveFails.get a)) (fun _ _ => by simp) h
  have : 1 ≤ t.contribution.saveFails.get a := by
    rcases ht with rfl | rfl | rfl | rfl <;> rcases ha with rfl | rfl <;> decide
  have : ((rs.contribution d).saveFails.get a == 0) = false := by
    rw [beq_eq_false_iff_ne]; omega
  simp [RuleSet.saves, this]

/-- SRD "Paralyzed", "Unconscious": every hit from within 5 feet is a Critical Hit, and from
farther away nothing changes. -/
theorem helpless_critical {t : ConditionTag} {r : AttackRecord} (h : d.has t = true)
    (ht : t = .paralyzed ∨ t = .unconscious) (hr : ctx.attack = some r)
    (hd : s.creature? ctx.target = some d) (hf : ctx.facts.says ctx.target .far = false) (hn : (rs.contribution d).noCrit = 0) :
    rs.outcomeOf s ctx ≠ some .hit := by
  have hs := tag_sum (rs := rs) (f := (·.critNear)) (fun _ _ => rfl) h
  have : 1 ≤ t.contribution.critNear := by rcases ht with rfl | rfl <;> decide
  have : 0 < (rs.contribution d).critNear := by omega
  simp only [RuleSet.outcomeOf, hr, hd, this, hf, decide_true, Bool.not_false, Bool.and_self, Bool.or_true, hn, Nat.lt_irrefl, decide_false]
  split
  · simp
  · generalize (if (r.sure && _) = true then _ else _) = o
    cases o <;> simp [AttackOutcome.sharpen, AttackOutcome.blunt]

/-- SRD "Incapacitated": whoever has the condition by an effect can pay with no Action, Bonus
Action, Reaction or owed attack. -/
theorem incapacitated_bars {e : EffectInstance}
    (h : .incapacitated ∈ e.kind.tagsOn c) : e.kind.incapacitates c = true := by
  refine incapacitates_iff.mpr fun x hx => ?_
  exact List.mem_append.mpr (.inr (List.mem_flatMap.mpr ⟨_, h, hx⟩))

/-- SRD "Charmed": no action of a charmed creature attacks or damages the charmer. -/
theorem charmed_refused (hw : s.winner = none) {id : ActionId} {spec : ActionSpec}
    {ts : List CreatureId} {fs : Facts} {a t : CreatureId} (hspec : rs.action? id = some spec)
    (ha : s.actorId? = some a) (hself : spec.targeting ≠ .self) (ht : t ∈ ts)
    (hh : spec.body.any (·.op.harms) = true) (hc : s.charmedBy a t = true) :
    step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ ha' _ hspec' _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases ha.symm.trans ha'
    cases htg : spec.targeting with
    | self => exact hself htg
    | creatures =>
      simp only [htg, Targeting.resolve] at aim; split at aim <;> cases aim
      have : s.willing a t spec.body = true := by
        cases hi : s.invalid a spec fs t with
        | true => simp only [State.invalid, Bool.and_eq_true] at hi; exact hi.1.1.2
        | false =>
          have := List.all_eq_true.mp suits t (valid ▸ State.mem_aimed.mpr ⟨ht, hi⟩)
          simp only [State.suits, Bool.and_eq_true] at this; exact this.2
      simp [State.willing, hh, hc] at this
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-! ## Attacks of a stat block -/

/-- SRD "Multiattack": while the owed attacks have names, an owed attack is accepted only as one of
them, and uses that one up. So the attacks made are the attacks named, each once. -/
theorem owed_paid {spec : ActionSpec} {fs : Facts} (h : c.lacks (spec.price fs) = none)
    (hcost : 0 < spec.cost.budget.attacksLeft) (hne : c.budget.owed ≠ []) :
    ∃ l ∈ c.budget.owed, (spec.told fs).attack ∈ l ∧
      (c.pay (spec.price fs)).budget.owed.length + 1 = c.budget.owed.length := by
  have ho := (canPay_iff.mp h).owes
  have hp : (spec.price fs).budget.owed = [[(spec.told fs).attack]] := by
    simp [ActionSpec.price, hcost]
  simp only [TurnBudget.owes, hp, List.flatten_cons, List.flatten_nil, List.append_nil, List.all_cons,
    List.all_nil, Bool.and_true, List.isEmpty_iff, hne, Bool.or_eq_true, or_false,
    List.any_eq_true, List.contains_iff_mem] at ho
  obtain ⟨l, hl, hn⟩ := ho
  refine ⟨l, hl, hn, ?_⟩
  have : (c.pay (spec.price fs)).budget.owed =
      c.budget.owed.eraseP (·.contains (spec.told fs).attack) := by
    simp [Creature.pay, TurnBudget.minus, hp, settleOwed]
  rw [this, List.length_eraseP_of_mem hl (by simpa using hn)]
  have := List.length_pos_of_mem hl; omega

/-! ## Once per turn, once per round -/

/-- A mark for one turn is gone whenever a turn passes. One for a round is gone when a turn of its
owner starts, used or skipped. So each is clear at the start of each of its owner's turns. Only what
has to recharge outlasts that. -/
theorem mark_clear {p : Nat} (hn : s.nextTurn? = some p) {j : CreatureId}
    (hd : s.passTurn.creature? j = some d) {m : Mark} (hm : m ∈ d.marks) :
    (m.scope = .round ∧ j ∉ s.skipped p ∧ s.order[p]? ≠ some j) ∨ m.recharges.isSome = true := by
  rw [passTurn_creature? hn, Option.map_eq_some_iff] at hd
  obtain ⟨c, _, rfl⟩ := hd
  have hm := (List.mem_filter.mp hm).2
  unfold MarkScope.outlasts at hm; split at hm <;> simp_all [Mark.recharges]

/-- SRD "Recharge X–Y": at the start of its owner's turn a die is due for every ability that is
spent, whoever's turn it was before and whatever else is due. -/
theorem recharge_asked {a : CreatureId} (ha : s.actorId? = some a) (hc : s.creature? a = some c)
    {m : Mark} (hm : m ∈ c.marks) (hr : m.recharges.isSome = true) :
    .proc { source := a, target := a } [{ op := .recharge m }] ∈ startFrames rs s ∧
      need rs s { source := a, target := a } { op := .recharge m } =
        if c.life = .dead then none else some (.dice [{ count := 1, sides := 6 }]) := by
  refine ⟨List.mem_append.mpr (.inr (List.mem_append.mpr (.inl ?_))), ?_⟩
  · simp only [State.rechargeDue, ha, Option.elim, hc, Option.map_some, Option.getD_some, List.mem_filterMap]
    exact ⟨m, hm, by simp [hr]⟩
  · simp [need, hc, hm, RuleSet.holds, Op.outlives]

/-- The ability is ready again exactly if the die shows the number or more. -/
theorem recharge_rolled {t : CreatureId} (hc : s.creature? t = some c) {m : Mark} (hm : m ∈ c.marks)
    {min : Nat} (hr : m.recharges = some min) {g : Guard} {n : Nat} :
    ∃ d, (resolve rs s { source := t, target := t } { op := .recharge m, guard := g } (.dice [n])).1.creature?
        t = some d ∧ (m ∈ d.marks ↔ n < min) := by
  refine ⟨_, by simp only [resolve, hc]; exact State.updateCreature_read hc _, ?_⟩
  unfold Creature.recover; rw [hr]; simp only [Option.any_some, decide_eq_true_eq]
  split
  · simp; omega
  · simp [hm]; omega

/-- What has been paid with a mark cannot be paid again while the mark is there (`mark_stays`). -/
theorem once {p : Cost} {m : Mark} (hm : m ∈ p.marks) (q : Cost) (hq : m ∈ q.marks) :
    (c.pay p).lacks q ≠ none := fun h =>
  (canPay_iff.mp h).unused m hq (List.mem_append.mpr (.inl hm))

/-- SRD "One Spell with a Spell Slot per Turn": after one slot no action and no reaction with a slot
in its price can be paid. No rule has to say so. -/
theorem one_slot {p q : Cost} (hp : p.resource.any (·.1.isSlot) = true)
    (hq : q.resource.any (·.1.isSlot) = true) :
    (c.pay { p with marks := p.marks ++ p.slotMarks }).lacks { q with marks := q.marks ++ q.slotMarks } ≠
      none :=
  once (m := .slot) (by simp [Cost.slotMarks, hp]) _ (by simp [Cost.slotMarks, hq])

/-- SRD "Counterspell": the slot of a spell is not spent before all answers to it are given. A
`cancel` then empties the stack, `perform` never runs, and the caster keeps the slot. -/
theorem casting_keeps_slot {a j : CreatureId} {spec : ActionSpec} {ts : List CreatureId} {fs : Facts}
    (hm : spec.magic.casts = true) (hc : s.creature? j = some c)
    (hd : (launch rs s a spec ts fs).creature? j = some d) :
    d.resources = c.resources := by
  obtain ⟨d', hd', hb⟩ : ∃ d', (s.updateCreature a (Creature.pay (spec.upfront fs))).creature? j = some d' ∧
      d'.resources = c.resources := by
    obtain ⟨x, hx, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := State.updateCreature_cases hc a (Creature.pay (spec.upfront fs))
    · exact ⟨_, hx, by simp [Creature.pay, ActionSpec.upfront, hm]⟩
    · exact ⟨_, hx, rfl⟩
  have : (launch rs s a spec ts fs).creature? j =
      (if spec.concentration = true then
        (s.updateCreature a (Creature.pay (spec.upfront fs))).dropConcentration a
        else s.updateCreature a (Creature.pay (spec.upfront fs))).creature? j := rfl
  rw [this] at hd; split at hd
  · rw [State.dropConcentration_creature?, hd', Option.map_some, Option.some.injEq] at hd
    split at hd <;> subst hd
    · exact hb
    · exact hb
  · rw [hd'] at hd; cases hd; exact hb

/-! ## Choices after a roll -/

/-- Whoever has made the roll answers it last, so a choice about the own hit is made when the hit
stands. -/
theorem source_answers_last (x : CreatureId) : ∃ l, x ∉ l ∧
    s.responders x = l ++ (List.range s.roster.length).filter (· == x) :=
  ⟨_, by simp, rfl⟩

/-- An answer changes the roll of the procedure that it interrupts and no other: neither what is left
of the other answers nor what waits below. -/
theorem alterRoll_interrupted {ctx x : Ctx} {as : List Alteration} {above rest : List Frame}
    {todo : List Instr} (hx : ctx.rolled x = true)
    (ha : ∀ f ∈ above, (∃ r spec y, f = .offer r spec y) ∨ ∃ y todo, f = .proc y todo ∧ ctx.rolled y = false) :
    ∃ above', above'.length = above.length ∧ alterRoll ctx as (above ++ .proc x todo :: rest) =
      above' ++ .proc (as.foldl Ctx.alter x) todo :: rest := by
  induction above with
  | nil => exact ⟨[], rfl, by simp [alterRoll, hx]⟩
  | cons f fs ih =>
    obtain ⟨l, hl, h⟩ := ih fun g hg => ha g (by simp [hg])
    rcases ha f (by simp) with ⟨r, spec, y, rfl⟩ | ⟨y, t, rfl, hy⟩
    · exact ⟨_ :: l, by simp [hl], by rw [List.cons_append, alterRoll, h]; rfl⟩
    · exact ⟨_ :: l, by simp [hl], by rw [List.cons_append, alterRoll, hy, h]; rfl⟩

/-- Packets added after the hit are part of the blow of that attack, like the riders of a weapon: they
double with it (`need_damage`), and once it has landed they are spent. -/
theorem added_packets {ctx : Ctx} {ps qs : List Packet} {p : Packet} :
    p ∈ rs.packets (ctx.alter (.addPackets ps)) c d qs ↔
      p ∈ rs.packets ctx c d qs ∨ (ctx.strikes.isSome = true ∧ p ∈ ps ∧ p.needs.holds ctx c d = true) := by
  have hn : p.needs.holds (ctx.alter (.addPackets ps)) c d = p.needs.holds ctx c d := by
    cases p.needs with
    | always => rfl
    | advantage => simp only [PacketWhen.holds, Ctx.alter]; cases ctx.attack <;> rfl
    | of fs => simp only [PacketWhen.holds, Ctx.alter]; cases ctx.attack <;> rfl
    | if_ l =>
      simp only [PacketWhen.holds]; congr 1; funext x
      cases x <;> simp only [Circumstance.holds, Ctx.alter] <;> cases ctx.attack <;> rfl
  unfold RuleSet.packets
  simp only [List.mem_filter, hn, List.mem_append]
  cases ha : ctx.attack with
  | none => simp [Ctx.strikes, Ctx.alter, ha]
  | some r =>
    cases hr : r.struck
    · simp only [Ctx.strikes, Ctx.alter, ha, Option.map_some, Option.filter_some, hr, Bool.not_false,
        ite_true, Option.getD_some, RuleSet.riders, List.mem_append, Option.isSome_some]
      grind
    · simp [Ctx.strikes, Ctx.alter, ha, Option.filter_some, hr]

/-- SRD "Uncanny Dodge": the attack's damage is halved, rounded down, after everything else. -/
theorem halved_blow {ctx : Ctx} {r : AttackRecord} (hr : ctx.strikes = some r) (hh : r.halved = false)
    (n : Nat) : ctx.soften n = n ∧ (ctx.alter .halveBlow).soften n = n / 2 := by
  obtain ⟨ha, hs⟩ := strikes_iff.mp hr
  simp [Ctx.soften, Ctx.strikes, Ctx.alter, ha, hs, hh, Option.filter_some]

/-- A failed save against damage that somebody can answer has not hurt anybody yet, and the damage
waits below the answers. -/
theorem failed_save_waits {ctx : Ctx} {a : Ability} {dc : DcSource} {half : Bool} {g : Guard}
    {first : D20} {second : Option D20} {extra : Int}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hf : rs.saves d a (dc.eval c ctx.damage) first second (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
      ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a) = false) :
    let i : Instr := { op := .saveDamage a dc half, guard := g }
    let r := resolve rs s ctx i (.d20 first second extra) true
    r.2.2 = some .saveFailed ∧ (r.2.1.saved = some false ∧ r.2.1.pool = ctx.pool) ∧
      i.later r.2.2 = [{ op := .land half }] ∧
      ∀ {j x}, r.1.creature? j = some x → ∃ y, s.creature? j = some y ∧ x.hp = y.hp := by
  simp only [resolve, hc, hd, hf, Bool.not_false, Bool.and_true, ite_true]
  refine ⟨by trivial, ⟨by trivial, by trivial⟩, rfl, fun hx => ?_⟩
  obtain ⟨y, hy, ⟨_, rfl⟩ | ⟨_, rfl⟩⟩ := State.updateCreature_back hx
  · exact ⟨y, hy, rfl⟩
  · exact ⟨_, hy, rfl⟩

/-- SRD "Legendary Resistance": "it can choose to succeed instead". When the damage lands it is what a
successful save leaves: half of each type, or nothing. Without the choice it is all. `he`: no Evasion. -/
theorem chosen_success {ctx : Ctx} (half : Bool) (he : rs.evades ctx d = false) :
    rs.poured s (ctx.alter .succeed) d half = (if half = true then blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool true else 0) ∧
      (ctx.saved = some false → rs.poured s ctx d half = blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool) := by
  have he' : rs.evades { ctx with saved := some true } d = false := he
  constructor
  · cases half <;> simp [RuleSet.poured, RuleSet.spares, RuleSet.halves, he', Ctx.alter]
  · intro h; cases half <;> simp [RuleSet.poured, RuleSet.spares, RuleSet.halves, he, h]

/-! ## Changing a roll after it is seen -/

/-- What an answer rolls changes the roll that it answers, and nothing else on the stack but what the others
who may still answer it see. -/
theorem answer_sways {x : Ctx} {above rest : List Frame} {todo : List Instr} {op : Op} {input : Input}
    (hc : s.creature? ctx.source = some c) (hx : x.isRolled = true)
    (ha : ∀ f ∈ above, (∃ r spec y, f = .offer r spec y) ∨ ∃ y todo, f = .proc y todo ∧ y.isRolled = false) :
    ∃ above', above'.length = above.length ∧ sway s ctx op input (above ++ .proc x todo :: rest) =
      above' ++ .proc ((op.alterations c input).foldl Ctx.alter x) todo :: rest := by
  have hi : interrupted (above ++ .proc x todo :: rest) = some x := by
    induction above with
    | nil => simp only [List.nil_append, interrupted, hx, ite_true]
    | cons f above ih =>
      have := ih fun g hg => ha g (by simp [hg])
      rcases ha f (by simp) with ⟨r, spec, y, rfl⟩ | ⟨y, todo', rfl, h₁⟩
      · simpa [interrupted] using this
      · simpa [interrupted, h₁] using this
  have hr : x.rolled x = true := by simpa [Ctx.rolled] using hx
  simp only [sway, hc, hi]
  refine alterRoll_interrupted hr fun f hf => (ha f hf).imp id ?_
  rintro ⟨y, todo', h, h₁⟩
  exact ⟨y, todo', h, by simp [Ctx.rolled, h₁]⟩

/-- A die added to a save counts as if it had been rolled with it, against the same DC. What a condition or a
trait has decided stays. -/
theorem raised_save {t : Tested} (ht : ctx.tested = some t) (n : Int) :
    (ctx.alter (.raise n)).saved = some (t.fixed.getD (decide (t.dc ≤ t.total + n))) ∧
      (ctx.alter (.raise n)).attack = ctx.attack := by
  simp only [Ctx.alter, ht, Tested.made, Tested.total, Int.add_assoc]; exact ⟨by trivial, by trivial⟩

/-- A die added to an attack roll: natural 1 and natural 20 stay what they are. -/
theorem raised_attack {r : AttackRecord} (ht : ctx.tested = none) (hr : ctx.attack = some r)
    (hd : s.creature? ctx.target = some d) (hp : rs.spellproof ctx d = false) (hs : r.sure = false) (hst : r.stray = false) (n : Int) :
    rs.outcomeOf s (ctx.alter (.raise n)) = some
      (((attackOutcome r.face (r.bonus + n) (rs.ac d + ctx.facts.cover ctx.target + rs.auraAc s ctx.facts ctx.target)).sharpen
        (r.critFrom ≤ r.face.val || 0 < (rs.contribution d).critNear && !ctx.facts.says ctx.target .far)).blunt (0 < (rs.contribution d).noCrit)) := by
  simp only [Ctx.alter, ht, hr, Option.map_some, RuleSet.outcomeOf, hd]
  simp only [show ∀ x : Ctx, x.facts = ctx.facts → rs.spellproof x d = rs.spellproof ctx d from
    fun _ h => by simp [RuleSet.spellproof, h], hp, hs, hst, Bool.false_and, Bool.and_false, Bool.or_false, Bool.false_eq_true, ite_false]

/-- What is on record for a save is the save that was made. -/
theorem record_made (a : Ability) (dc : Nat) (first : D20) (second : Option D20) (extra : Int) (magic : Bool) :
    (rs.record d a dc first second extra magic).made = rs.saves d a dc first second extra magic := by
  simp only [RuleSet.record, Tested.made, Tested.total, RuleSet.saves, saveSucceeds]
  split
  · rename_i h; have : ((rs.contribution d).saveFails.get a == 0) = false := by rw [beq_eq_false_iff_ne]; omega
    simp [this]
  · rename_i h; have : (rs.contribution d).saveFails.get a = 0 := by omega
    split
    · rename_i h'; simp [this, h'.1, h'.2]
    · rename_i h'
      have : (magic && decide (0 < (rs.contribution d).magicProof)) = false := by
        rw [Bool.and_eq_false_iff, decide_eq_false_iff_not]
        cases magic <;> simp_all
      rw [this, show ((rs.contribution d).saveFails.get a == 0) = true by simpa using ‹(rs.contribution d).saveFails.get a = 0›,
        Bool.true_and, Bool.false_or]
      exact decide_eq_decide.mpr .rfl

/-- SRD "Interactions with Rerolls": with Advantage the higher die stays, so the new roll can only help, and with
Disadvantage it counts only if it is the lower one. -/
theorem rerolled (h die : D20) :
    (rejoin .advantage (some h) die).val = max h.val die.val ∧
      (rejoin .disadvantage (some h) die).val = min h.val die.val ∧ rejoin .normal none die = die := by
  refine ⟨?_, ?_, rfl⟩ <;> simp only [rejoin, resolveRoll] <;> split <;> omega

/-- "Reduces the damage": the whole blow is that much smaller, but not below nothing. -/
theorem lessened (k : Nat) (xs : List (DamageType × Nat)) :
    ((lessen k xs).map (·.2)).sum = (xs.map (·.2)).sum - k ∧ (lessen k xs).map (·.1) = xs.map (·.1) := by
  induction xs generalizing k with
  | nil => simp [lessen]
  | cons x xs ih =>
    obtain ⟨t, n⟩ := x
    simp only [lessen, List.map_cons, List.sum_cons, (ih _).1, (ih _).2]
    exact ⟨by omega, trivial⟩

/-- "This can't reduce the damage below 1": of damage that is there, something is left. And nothing is taken off unless an
answer says so. -/
theorem shaved (r : Option AttackRecord) (xs : List (DamageType × Nat)) :
    ((r.map (·.lessened)).getD 0 < (xs.map (·.2)).sum → 0 < ((trim r xs).map (·.2)).sum) ∧
      ((r.map (·.lessened)).getD 0 = 0 → (r.map (·.shaved)).getD 0 = 0 → trim r xs = xs) := by
  constructor
  · intro h; unfold trim; rw [(lessened _ _).1]; omega
  · intro h₁ h₂
    have h₀ : ∀ ys : List (DamageType × Nat), lessen 0 ys = ys := by
      intro ys; induction ys with
      | nil => rfl
      | cons y ys ih => obtain ⟨t, n⟩ := y; simp [lessen, ih]
    simp [trim, h₁, h₂, h₀]

/-- "It regains a number of Hit Points equal to the damage dealt": the whole of it, or the half that a save leaves, whatever else
is in the blow and whether the target takes any of it or not. -/
theorem absorbed {p : Passive} {t : DamageType} {xs : List (DamageType × Nat)} {half : Bool} (hp : p ∈ rs.passivesOf d) (ht : t ∈ p.absorbs) :
    (if half = true then amountOf t xs / 2 else amountOf t xs) ≤ rs.soak d xs half ∧
      ((∀ q ∈ rs.passivesOf d, ∀ u ∈ q.absorbs, u = t) → rs.soak d xs half = if half = true then amountOf t xs / 2 else amountOf t xs) := by
  have hm : t ∈ ((rs.passivesOf d).flatMap (·.absorbs)).eraseDups := List.mem_eraseDups.mpr (List.mem_flatMap.mpr ⟨p, hp, ht⟩)
  have le : ∀ (l : List DamageType) (f : DamageType → Nat), t ∈ l → f t ≤ (l.map f).sum := by
    intro l f h
    induction l with
    | nil => cases h
    | cons a l ih =>
      simp only [List.map_cons, List.sum_cons]
      rcases List.mem_cons.mp h with rfl | h
      · omega
      · have := ih h; omega
  refine ⟨le _ (fun t => if half = true then amountOf t xs / 2 else amountOf t xs) hm, fun hall => ?_⟩
  have hone : ((rs.passivesOf d).flatMap (·.absorbs)).eraseDups = [t] := by
    have hsub : ∀ u ∈ (rs.passivesOf d).flatMap (·.absorbs), u = t := fun u hu => by
      obtain ⟨q, hq, hu⟩ := List.mem_flatMap.mp hu; exact hall q hq u hu
    generalize (rs.passivesOf d).flatMap (·.absorbs) = l at hm hsub
    cases l with
    | nil => cases hm
    | cons a l =>
      have ha := hsub a (by simp)
      subst ha
      rw [List.eraseDups_cons]
      have : l.filter (fun b => !b == a) = [] := List.filter_eq_nil_iff.mpr fun x hx => by
        have := hsub x (by simp [hx]); subst this; simp
      rw [this]; rfl
  simp [RuleSet.soak, hone]

/-- Of a shared roll it absorbs its share: nothing if a save has spared it all, and the half that the save has left. -/
theorem absorbs_its_share (half : Bool) :
    (ctx.saved = some true → half = false → (rs.facing s ctx d half).soaked = 0) ∧
      (ctx.saved = some false → rs.spares ctx d half = false → (rs.facing s ctx d half).soaked = rs.soak d ctx.pool (rs.halves ctx d half)) := by
  constructor
  · intro h₁ h₂; simp [RuleSet.facing, h₁, h₂]
  · intro h₁ h₂; simp [RuleSet.facing, h₁, h₂]

/-- What it absorbs it gets when the damage is done, once. -/
theorem drinks {g : Guard} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    resolve rs s ctx { op := .drink, guard := g } (.dice []) =
      (s.updateCreature ctx.target (heal · ctx.soaked), { ctx with soaked := 0 }, none) ∧
      ∀ (ps : List Packet) (half : Bool) (t : Option Trigger), ({ op := .damage ps half, guard := g } : Instr).later t true =
        ({ op := .damage ps half, guard := g } : Instr).wait t ++ [{ op := .drink }] := by
  refine ⟨by simp only [resolve, hc, hd], fun ps half t => rfl⟩

/-- "Roll 1d10": what the die shows decides, and nothing that is rolled later or was rolled before. Who does not roll because
an operation is skipped has no number. -/
theorem die_decides {g : Guard} {sides n lo hi : Nat} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    let r := (resolve rs s ctx { op := .roll sides, guard := g } (.dice [n])).2.1
    (rs.holds s r (.rolled lo hi) = true ↔ lo ≤ n ∧ n ≤ hi) ∧
      rs.holds s (ctx.skip { op := .roll sides, guard := g }) (.rolled (lo + 1) hi) = false := by
  constructor
  · simp only [resolve, hc, hd, RuleSet.holds, Bool.and_eq_true, decide_eq_true_eq]; constructor <;> (intro h; exact ⟨by omega, by omega⟩)
  · simp only [Ctx.skip, RuleSet.holds, Bool.and_eq_false_iff]; exact .inl (decide_eq_false (by omega))

/-- "It must use its Reaction": it has none after that, if it had one. -/
theorem forfeited {g : Guard} (hd : s.creature? ctx.target = some d) (hg : rs.holds s ctx g = true) (p : TurnBudget) :
    ∃ x, (exec rs s ctx { op := .forfeit p, guard := g }).creature? ctx.target = some x ∧
      x.budget.reactions = d.budget.reactions - p.reactions ∧ x.budget.actions = d.budget.actions - p.actions ∧ x.effects = d.effects := by
  refine ⟨d.pay { budget := p }, ?_, rfl, rfl, rfl⟩
  simp only [exec, hg, Bool.true_eq_false, ite_false]; exact State.updateCreature_read hd _

/-- SRD "Bloodied": "half its Hit Points or fewer remaining". Who is not that is above the half. -/
theorem bloodied_or_not (id : CreatureId) :
    s.meets id c .notBloodied = !s.meets id c .bloodied ∧ (s.meets id c .bloodied = true ↔ 2 * c.hp ≤ c.maxHp) := by
  simp [State.meets, ← Nat.not_lt]

/-- An action whose attack has to be a melee attack is no use to a bow. -/
theorem melee_only {p : Cost} {n : Nat} (hp : p.with_ = some n) (hm : p.melee = true) (h : c.lacks p = none) :
    .ranged ∉ (c.attack n).tags := by
  have := (canPay_iff.mp h).suited
  simp only [Creature.misuses, hp, Option.any_some, hm, Bool.true_and, Bool.or_eq_false_iff] at this
  simpa using this.1.1.2

/-- An action of Action Surge cannot become the Magic action, a spell least of all: what is left for that are the others. -/
theorem no_magic_from_surge {spec : ActionSpec} {fs : Facts} (h : c.lacks (spec.price fs) = none)
    (hm : 0 < spec.cost.budget.actions) (hs : spec.magic.casts = true ∨ spec.magicAction = true) :
    spec.cost.budget.actions + c.budget.plain ≤ c.budget.actions :=
  (canPay_iff.mp h).magic (by rcases hs with hs | hs <;> simp [ActionSpec.price, hm, hs])

/-- And what is not the Magic action takes one of those first, so nobody loses a spell by the order of its actions. -/
theorem surge_first {p : Cost} : (c.pay p).budget.plain = if p.magicAction = true then c.budget.plain else c.budget.plain - p.budget.actions := rfl

/-- A creature that is kept from casting pays for no spell, as an action or as an answer, and one that is kept from attacking for
no attack, whatever else it can do. -/
theorem kept_from {e : EffectInstance} (he : e ∈ c.effects) (spec : ActionSpec) (fs : Facts) (r : ReactionSpec) :
    (.casting ∈ e.kind.barsOn c → (spec.magic.casts = true → c.lacks (spec.price fs) ≠ none) ∧ (r.magic.casts = true → c.lacks r.price ≠ none)) ∧
      (.striking ∈ e.kind.barsOn c →
        (0 < spec.cost.budget.attacksLeft ∨ (∃ i ∈ spec.body, i.op.extends = true ∨ i.op.strikes = true) → c.lacks (spec.price fs) ≠ none) ∧
          ((∃ i ∈ r.body, i.op.strikes = true) → c.lacks r.price ≠ none)) := by
  have key : ∀ (p : Cost) x, x ∈ e.kind.barsOn c → p.takes x = true → c.lacks p ≠ none := fun p x hx hp h => by
    rw [(canPay_iff.mp h).free e he x hx] at hp; cases hp
  refine ⟨fun h => ⟨fun hm => key _ _ h (by simp [Cost.takes, ActionSpec.price, hm]), fun hm => key _ _ h (by simp [Cost.takes, ReactionSpec.price, hm])⟩,
    fun h => ⟨fun hm => key _ _ h ?_, fun ⟨i, hi, hs⟩ => key _ _ h ?_⟩⟩
  · simp only [Cost.takes, ActionSpec.price, Bool.or_eq_true, decide_eq_true_eq, List.any_eq_true]
    exact hm
  · simp only [Cost.takes, ReactionSpec.price, List.any_eq_true]
    exact ⟨i, hi, hs⟩

/-- What a spell ends, one that is cast as an answer ends as well. -/
theorem ended_by {m : Moment} : (c.loseEffect (.endedBy m)).effects = c.effects.filter fun e => !e.kind.endsOn.contains m := by
  simp [Creature.loseEffect, EffectInstance.isOf, EffectRef.picks]

/-- A larger or smaller creature is compared by its size right now, and there is nothing beyond Tiny and Gargantuan. -/
theorem resized : c.sizeRank ≤ 5 ∧ ((∀ e ∈ c.effects, e.kind.size = 0) → c.sizeRank = c.size.rank) := by
  refine ⟨Nat.min_le_left .., fun h => ?_⟩
  have h : ∀ e ∈ c.counting, e.kind.size = 0 := fun e he => h e (Creature.mem_counting he)
  have : (c.counting.map (·.kind.size)).sum = 0 := by
    generalize c.counting = l at h
    induction l with
    | nil => rfl
    | cons e l ih => simp [h e (by simp), ih fun x hx => h x (by simp [hx])]
  unfold Creature.sizeRank; rw [this]; cases c.size <;> simp [Size.rank]

/-- Whoever is kept in its shape takes no other one, until the effect that keeps it goes, or the one of whoever has caused it. -/
theorem pinned_stays {id : CreatureId} {x : Sheet} : (s.pinned id = true → s.reshape id x = s) ∧
    (s.pinned id = true ↔ ∃ d, s.creature? id = some d ∧ ∃ e ∈ d.effects, ∃ k ∈ e.kind.pins,
      ∃ o, s.creature? e.source = some o ∧ ∃ y ∈ o.effects, y.kind.id = k) := by
  refine ⟨fun h => by simp [State.reshape, h], ?_⟩
  simp [State.pinned, Option.any_eq_true, List.any_eq_true]

/-- SRD "Evasion": nothing after a success, half after a failure. -/
theorem evasion {a : Ability} {t : Tested} (ht : ctx.tested = some t) (ha : t.save = some a)
    (he : 0 < (rs.contribution d).evades.get a) (hi : d.has .incapacitated = false) :
    (ctx.saved = some true → rs.poured s ctx d true = 0) ∧
      (ctx.saved = some false → rs.poured s ctx d true = blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool true) ∧
      ((ctx.saved = some false → rs.poured s ctx d false = blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool)) := by
  have hev : rs.evades ctx d = true := by simp [RuleSet.evades, ht, ha, he, hi]
  refine ⟨?_, ?_, ?_⟩ <;> intro hs <;> simp [RuleSet.poured, RuleSet.spares, RuleSet.halves, hev, hs]

/-- "It can't use this if it has the Incapacitated condition." Then a save is worth what it is to anybody. -/
theorem evasion_lost (hi : d.has .incapacitated = true) (half : Bool) :
    rs.poured s ctx d half = if ctx.saved = some true ∧ half = false then 0
      else blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool (half && ctx.saved == some true) := by
  have hev : rs.evades ctx d = false := by simp [RuleSet.evades, hi]
  simp [RuleSet.poured, RuleSet.spares, RuleSet.halves, hev]

/-- After a miss damage is no part of the attack: nothing joins it. If the rule says so it is halved. -/
theorem missed_damage {ps : List Packet} {half : Bool} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (hl : d.life ≠ .dead) (hm : rs.outcomeOf s ctx = some .miss)
    (he : rs.evades ctx d = false) :
    let x : Ctx := { ctx with attack := none, saved := some true }
    need rs s ctx { op := .damage ps half, guard := .miss } = some (.dice (rs.groups s x c d ps)) ∧
      rs.packets x c d ps = ps.filter (·.needs.holds x c d) ∧
      ∀ ns, rs.taken s x c d ps half ns = blowDamage (rs.placed s ctx.facts ctx.target d) (rs.blow s x c d ps ns) half := by
  have hs : rs.struckBy s ctx c { op := .damage ps half, guard := .miss } =
      { ctx with attack := none, saved := some true } := by simp [RuleSet.struckBy]
  have he' : rs.evades { ctx with attack := none, saved := some true } d = false := he
  refine ⟨by simp [need, hc, hd, hl, RuleSet.holds, hm, hs], by simp [RuleSet.packets, Ctx.strikes], fun ns => ?_⟩
  cases half <;> simp [RuleSet.taken, RuleSet.exposed, RuleSet.spares, RuleSet.halves, he', Ctx.soften, Ctx.strikes]

/-- SRD "Potent Cantrip": the damage of the cantrip that the guard would have kept back happens after all, halved, and
nothing else of its body does. -/
theorem potent_cantrip {ps : List Packet} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hl : d.life ≠ .dead) (hp : rs.potent ctx c = true) (hm : rs.outcomeOf s ctx = some .miss) :
    let i : Instr := { op := .damage ps, guard := .hit }
    (need rs s ctx i).isSome = true ∧ rs.struckBy s ctx c i = { ctx with attack := none, saved := some true } ∧
      ∀ op, (∀ ps half, op ≠ .damage ps half) → need rs s ctx { op, guard := .hit } = none := by
  have hh : rs.holds s ctx .hit = false := by simp [RuleSet.holds, hm]
  have hg : rs.grazes s ctx c { op := .damage ps, guard := .hit } = true := by simp [RuleSet.grazes, hp, hh, hm]
  refine ⟨by simp [need, hc, hd, hl, hh, hg], by simp [RuleSet.struckBy, hg], fun op hop => need_guarded hh fun c => ?_⟩
  unfold RuleSet.grazes; cases op <;> simp_all

/-! ## The Hit Point maximum -/

/-- SRD "Life Drain": the maximum decreases by exactly the amount, and at 0 the target is dead. Hit
Points are never above the new maximum. -/
theorem drain_exact (hw : c.WF) (hl : c.life ≠ .dead) (k : Nat) :
    (k < c.maxHp → (c.drain k).maxHp + k = c.maxHp ∧ (c.drain k).drained = c.drained + k ∧
      ((c.drain k).life = c.life)) ∧
    (c.maxHp ≤ k → (c.drain k).life = .dead) ∧ (c.drain k).hp ≤ (c.drain k).maxHp := by
  have := hw.maxHp_pos
  refine ⟨fun h => ?_, fun h => ?_, (Creature.drain_wf hw k).hp_le⟩
  · by_cases h0 : k = 0
    · subst h0; simp
    · simp only [Creature.drain, h0, hl, or_self, ite_false, Nat.not_le.mpr h]
      exact ⟨by omega, trivial, trivial⟩
  · have h0 : k ≠ 0 := by omega
    simp [Creature.drain, h0, hl, h]

/-- In any battle, however long: nobody has more Hit Points than the maximum of its sheet less what has
been drained from it, whatever heals it. In its own shape that is the maximum that it began with. -/
theorem hp_within_maximum (hrs : rs.WF) (hr : s.Ready rs) {is : List Input}
    (hrun : run rs s is = .ok s') {j : CreatureId} (hc : s.creature? j = some c) :
    ∃ d, s'.creature? j = some d ∧ d.own.maxHp + d.own.drained = c.own.maxHp + c.own.drained ∧
      d.own.hp + d.own.drained ≤ c.own.maxHp + c.own.drained := by
  obtain ⟨d, hd, he⟩ := (run_evolves hrs hr hrun).creature hc
  have hw := (run_ready hrs hr hrun).wf.creature hd
  have hm : d.own.maxHp + d.own.drained = c.own.maxHp + c.own.drained := congrArg (·.maxHp) he.own
  refine ⟨d, hd, hm, ?_⟩
  have : d.own.hp ≤ d.own.maxHp := by
    unfold Creature.own
    cases hn : d.natural with
    | none => exact hw.hp_le
    | some o => exact (hw.natural_wf o hn).hp_le
  omega

/-! ## Speeds -/

theorem speedOf_le_top (c : Creature) (k : SpeedKind) : c.speedOf k ≤ c.topSpeed := by
  have : ∀ (l : List Nat) n, n ∈ l → n ≤ l.foldr max 0 := by
    intro l n h
    induction l with
    | nil => cases h
    | cons a l ih =>
      simp only [List.foldr_cons]
      rcases List.mem_cons.mp h with rfl | h
      · omega
      · have := ih h; omega
  exact this _ _ (List.mem_map_of_mem (by cases k <;> decide))

/-- At the start of its turn a creature has each of its Speeds in full, and none that it lacks. -/
theorem fresh_steps (c : Creature) (k : SpeedKind) : c.refreshBudget.stepsLeft k = c.speedOf k := by
  change (if c.speedOf k = 0 then 0 else c.speedOf k + 0 - 0) = _
  split <;> omega

/-- Dash adds its steps to each available Speed, a step takes one off each, and current modifiers apply at once. -/
theorem steps_left (c : Creature) (k : SpeedKind) (n : Nat) :
    (c.gain .movement n).stepsLeft k = (if c.speedOf k = 0 then 0 else c.speedOf k + (c.budget.dashed + n) - c.budget.moved) ∧
      ∀ x : Creature, x.budget = c.budget → x.stepsLeft k = (if x.speedOf k = 0 then 0 else x.speedOf k + c.budget.dashed - c.budget.moved) :=
  ⟨rfl, fun x h => by unfold Creature.stepsLeft; rw [h]⟩

/-- What one effect that counts does to each Speed that the creature has: more or fewer steps, half, double. And nothing gives a
Speed that is not there but a grant. -/
theorem speed_shift {e : EffectInstance} {r : List EffectInstance} (h : c.effects = e :: r) (hr : ∀ x ∈ r, x.kind.speed = {})
    (hs : c.heeds e = true) (ho : e.kind.speed.only = none) (k : SpeedKind) : c.plainSpeed k = ((e.kind.speed.grants.filterMap fun g => if g.1 = k then some (g.2.getD c.speed) else none).foldr max
        (if k = .walk then c.speed else (c.speeds.lookup k).getD 0)) ∧
      c.speedOf k = if c.plainSpeed k = 0 then 0 else
        ((c.plainSpeed k : Int) + e.kind.speed.plus).toNat * (if e.kind.speed.doubled = true then 2 else 1) /
          (if e.kind.speed.halved = true then 2 else 1) := by
  have h₁ : r.flatMap (·.kind.speed.grants) = [] := List.flatMap_eq_nil_iff.mpr fun x hx => by rw [hr x hx]
  have hr' : ∀ x ∈ r.filter c.heeds, x.kind.speed = {} := fun x hx => hr x (List.mem_filter.mp hx).1
  have h₂ : ((r.filter c.heeds).map (·.kind.speed.plus)).sum = 0 := by
    generalize r.filter c.heeds = r' at hr'
    induction r' with
    | nil => rfl
    | cons a r ih => simp [hr' a (by simp), ih fun x hx => hr' x (by simp [hx])]
  have h₃ : (r.filter c.heeds).filter (·.kind.speed.doubled) = [] := List.filter_eq_nil_iff.mpr fun x hx => by simp [hr' x hx]
  have h₄ : (r.filter c.heeds).filter (·.kind.speed.halved) = [] := List.filter_eq_nil_iff.mpr fun x hx => by simp [hr' x hx]
  have hcount : c.counting = e :: r.filter c.heeds := by
    have : c.effects.filter c.heeds = (e :: r).filter c.heeds := congrArg _ h
    exact this.trans (List.filter_cons_of_pos hs)
  have h₅ : r.findSome? (·.kind.speed.only) = none := List.findSome?_eq_none_iff.mpr fun x hx => by rw [hr x hx]
  refine ⟨by simp only [Creature.plainSpeed, h, List.findSome?_cons, ho, h₅, List.flatMap_cons, h₁, List.append_nil], ?_⟩
  unfold Creature.speedOf
  rw [hcount]
  simp only [List.map_cons, List.sum_cons, h₂, Int.add_zero, List.filter_cons, h₃, h₄]
  cases e.kind.speed.doubled <;> cases e.kind.speed.halved <;> simp

/-- SRD "Speed", "Using Different Speeds": "subtract the distance you've already moved from the new
speed. The result determines how much farther you can move." Whatever Speed the steps were made
with, every other one has that much less. -/
theorem steps_paid {p : Cost} (h : c.lacks p = none) (k : SpeedKind) :
    (c.pay p).stepsLeft k = c.stepsLeft k - c.stepsDue p ∧
      (c.stepsDue p = 0 ∨ c.stepsDue p ≤ c.stepsLeft p.by_) := by
  refine ⟨?_, (canPay_iff.mp h).movement⟩
  change (if c.speedOf k = 0 then 0 else c.speedOf k + c.budget.dashed - (c.budget.moved + c.stepsDue p)) = (if c.speedOf k = 0 then 0 else c.speedOf k + c.budget.dashed - c.budget.moved) - c.stepsDue p
  split <;> omega

/-- SRD "Prone": standing up takes half the Speed, rounded down to whole steps, and a creature without
any movement left stays down. -/
theorem half_speed (p : Cost) (hp : p.halfSpeed = true) (hb : p.budget.movement = 0) :
    c.stepsDue p = max 1 (c.speedOf .walk / 2) ∧ (c.budget.movement = 0 → c.lacks p ≠ none) := by
  have hd : c.stepsDue p = max 1 (c.speedOf .walk / 2) := by simp [Creature.stepsDue, Crawling.cost, hp, hb]
  refine ⟨hd, fun h0 h => ?_⟩
  have := (canPay_iff.mp h).credit
  omega

/-! ## Saving throws and ability checks in general -/

/-- SRD "D20 Tests": face, the bonus of the way that is chosen and extra dice against the DC. The total
is on record for a contest. -/
theorem test_made {ctx : Ctx} {by_ : Subject} {ways : List Test} {against : Against} {g : Guard}
    {first : D20} {second : Option D20} {extra : Int} {x : Creature} {w : Test}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hx : s.creature? (match by_ with | .source => ctx.source | .target => ctx.target) = some x)
    (hw : Trial.way ⟨match by_ with | .source => ctx.source | .target => ctx.target, ways, against.value c ctx, none, {}⟩
      ctx.facts = some w) :
    let who := match by_ with | .source => ctx.source | .target => ctx.target
    let r := resolve rs s ctx { op := .test by_ ways against, guard := g } (.d20 first second extra)
    let total := ((max (rs.testLeast x none w) (resolveRoll (rs.testMode s ctx who x none {} w) first (second.getD first)).val : Nat) : Int) +
      (rs.testBonus s ctx who x w + extra)
    r.2.1.total = total ∧
      r.2.1.saved = some (!rs.testFails x w && (rs.testSucceeds ctx x w || decide (against.value c ctx ≤ total))) := by
  cases by_ with
  | source =>
    cases Option.some.inj (hc.symm.trans hx)
    simp only [resolve, hc, hd, RuleSet.attempt, State.trial, Option.map_some, Option.bind_some, hw]
    exact ⟨rfl, rfl⟩
  | target =>
    cases Option.some.inj (hd.symm.trans hx)
    simp only [resolve, hc, hd, RuleSet.attempt, State.trial, Option.map_some, Option.bind_some, hw]
    exact ⟨rfl, rfl⟩

/-- An ability check: the ability modifier, or the printed bonus of the skill, and what effects add. No
face fails or succeeds by itself. -/
theorem check_bonus (rs : RuleSet) (s : State) (ctx : Ctx) (x : CreatureId) (d : Creature) (a : Ability) (k : Option Skill) :
    rs.testBonus s ctx x d (.check a k) = checkBonus d a k + (rs.contribution d).checkBonus.get a ∧
      rs.testFails d (.check a k) = false := ⟨rfl, rfl⟩

/-- What a feature or an effect does to some checks only: to those with its skills, to those that end its condition, and to
those with a skill that the creature has proficiency in. -/
theorem check_shift {k : Option Skill} {ends : Option ConditionTag} {m : CheckShift} :
    m ∈ rs.checks d k ends ↔ ((∃ p ∈ rs.passivesOf d, m ∈ p.checks) ∨ ∃ e ∈ d.counting, m ∈ e.kind.checks) ∧
      (m.skills = [] ∨ ∃ x ∈ m.skills, k = some x) ∧ (m.ends = none ∨ m.ends = ends) ∧
        (m.proficient = true → ∃ x n, k = some x ∧ d.skills.lookup x = some n ∧ n ≠ abilityMod (d.abilities.get x.ability)) := by
  simp only [RuleSet.checks, List.mem_filter, List.mem_append, List.mem_flatMap, CheckShift.fits, Creature.proficient,
    Bool.and_eq_true, Bool.or_eq_true, Option.any_eq_true, List.isEmpty_iff, Option.isNone_iff_eq_none, beq_iff_eq,
    List.contains_iff_mem, Bool.not_eq_true', bne_iff_ne, and_assoc]
  constructor
  · rintro ⟨h, h₁, h₂, h₃⟩
    refine ⟨h, h₁.imp_right fun ⟨x, hx, hm⟩ => ⟨x, hm, hx⟩, h₂, fun hp => ?_⟩
    rcases h₃ with h₃ | ⟨x, hx, n, hn, hne⟩
    · rw [hp] at h₃; cases h₃
    · exact ⟨x, n, hx, hn, hne⟩
  · rintro ⟨h, h₁, h₂, h₃⟩
    refine ⟨h, h₁.imp_right fun ⟨x, hm, hx⟩ => ⟨x, hx, hm⟩, h₂, ?_⟩
    cases hp : m.proficient
    · exact .inl rfl
    · obtain ⟨x, n, hx, hn, hne⟩ := h₃ hp; exact .inr ⟨x, hx, n, hn, hne⟩

private theorem resolve_leans (m : Modes) : (0 < m.adv → m.resolve ≠ .disadvantage) ∧ (0 < m.dis → m.resolve ≠ .advantage) := by
  rw [Modes.resolve_eq]
  constructor <;> intro h <;> split <;> (try split) <;> intro h' <;> first | omega | cases h'

/-- Such a modifier counts in the mode, the dice and the lowest face of the check, whatever else there is: `more` is what the test has by
itself, such as the Disadvantage that some grapples give. -/
theorem check_shifted {a : Ability} {k : Option Skill} {x : CreatureId} {ends : Option ConditionTag} {m : CheckShift} {more : Modes}
    (h : m ∈ rs.checks d k ends) :
    m.least ≤ rs.testLeast d ends (.check a k) ∧ m.dice.width ≤ (rs.testDice d ends (.check a k)).width ∧
      (0 < m.modes.adv → rs.testMode s ctx x d ends more (.check a k) ≠ .disadvantage) ∧
      (0 < m.modes.dis → rs.testMode s ctx x d ends more (.check a k) ≠ .advantage) := by
  have hl : ∀ l : List CheckShift, m ∈ l → m.least ≤ (l.map (·.least)).foldr max 0 ∧
      m.dice.width ≤ ((l.map (·.dice)).foldr (· + ·) ({} : Span)).width := by
    intro l h
    induction l with
    | nil => cases h
    | cons b l ih =>
      simp only [List.map_cons, List.foldr_cons, Span.add_width]
      rcases List.mem_cons.mp h with rfl | h
      · omega
      · have := ih h; omega
  have hm : m.modes.adv ≤ (((rs.checks d k ends).map (·.modes)).foldr (· + ·) more).adv ∧
      m.modes.dis ≤ (((rs.checks d k ends).map (·.modes)).foldr (· + ·) more).dis := by
    generalize rs.checks d k ends = l at h
    induction l with
    | nil => cases h
    | cons b l ih =>
      simp only [List.map_cons, List.foldr_cons, Modes.add_adv, Modes.add_dis]
      rcases List.mem_cons.mp h with rfl | h
      · omega
      · have := ih h; omega
  refine ⟨(hl _ h).1, ?_, ?_, ?_⟩
  · have := (hl _ h).2
    simp only [RuleSet.testDice, Span.add_width]; omega
  · intro hp
    refine (resolve_leans _).1 ?_
    simp only [Modes.add_adv]; omega
  · intro hp
    refine (resolve_leans _).2 ?_
    simp only [Modes.add_dis]; omega

/-- Reliable Talent: also a roll that is made again, or a die that is added, finds the lowest face that counts. -/
theorem least_face (t : Tested) (h : t.fixed = none) : t.made = true ↔ t.dc ≤ (max t.least t.face.val : Nat) + t.bonus := by
  simp only [Tested.made, h, Option.getD_none, Tested.total]; exact ⟨of_decide_eq_true, decide_eq_true⟩

/-- An answer that adds to a failed check knows whether the check is made now. -/
theorem redone {t : Tested} (ht : ctx.tested = some t) (k : Int) :
    ((ctx.redo k).saved = some true ↔ t.fixed = some true ∨ t.fixed = none ∧ t.dc ≤ t.total + k) := by
  cases hf : t.fixed <;> simp only [Ctx.redo, ht, Tested.made, hf, Tested.total, Int.add_assoc, Option.map_some, Option.getD_none,
    Option.getD_some, Option.some_or]
  · simp only [Option.some.injEq, reduceCtorEq, true_and, false_or]
    exact ⟨of_decide_eq_true, decide_eq_true⟩
  · simp

/-- Legendary Resistance and the like are for saving throws. A failed check is offered to them as little as a success, but it
has a trigger of its own. -/
theorem check_not_resisted {ctx : Ctx} {op : Op} {t : Trial} {a : Ability} {k : Option Skill}
    (ht : s.trial ctx op = some t) (hw : t.way ctx.facts = some (.check a k)) (first : D20)
    (second : Option D20) (extra : Int) : (rs.attempt s ctx d op first second extra).2.2 ≠ some .saveFailed := by
  unfold RuleSet.attempt; rw [ht]; simp only [Option.bind_some, hw]
  split
  · rename_i t' w x h
    obtain ⟨y, _, he⟩ := Option.map_eq_some_iff.mp h
    cases he; simp only [Test.isSave]; split <;> simp
  · simp

/-- SRD "Skills": the printed bonus counts as it is for the skill's own ability. -/
theorem printed_skill {k : Skill} {n : Int} (h : d.skills.lookup k = some n) :
    checkBonus d k.ability (some k) = n + d.lift k.ability := by
  simp only [checkBonus, Option.bind_some, h, Option.map_some, Creature.lift]; omega

/-- A contest: the source rolls first and the target against its total. -/
def contest (source target : List Test) : List Instr :=
  [{ op := .test .source source (.dc (.flat 0)) }, { op := .test .target target .lastTest }]

/-- A contest has exactly one winner. The target wins a tie: whoever wants to change something has to
roll more. `saved` is true afterwards exactly if the target has won. -/
theorem contest_decided {ctx : Ctx} {ways ways' : List Test} {g g' : Guard} {w w' : Test}
    {first first' : D20} {second second' : Option D20} {extra extra' : Int}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hw : Trial.way ⟨ctx.source, ways, 0, none, {}⟩ ctx.facts = some w) (hck : ∃ a k, w = .check a k)
    (hck' : ∃ a k, w' = .check a k)
    (hw' : ∀ t, Trial.way ⟨ctx.target, ways', t, none, {}⟩ ctx.facts = some w') :
    let r := resolve rs s ctx { op := .test .source ways (.dc (.flat 0)), guard := g } (.d20 first second extra)
    let r' := resolve rs r.1 r.2.1 { op := .test .target ways' .lastTest, guard := g' }
      (.d20 first' second' extra')
    (r'.2.1.saved = some true ↔ r.2.1.total ≤ r'.2.1.total) ∧
      (r'.2.1.saved = some false ↔ r'.2.1.total < r.2.1.total) := by
  obtain ⟨a, k, rfl⟩ := hck; obtain ⟨a', k', rfl⟩ := hck'
  simp only [resolve, hc, hd, RuleSet.attempt, State.trial, Option.map_some, Option.bind_some, Against.value,
    DcSource.eval, hw, Test.isSave, Int.natCast_zero, Bool.false_eq_true, ite_false, hw', RuleSet.testFails,
    RuleSet.testSucceeds, Bool.false_or, Bool.not_false, Bool.true_and, Option.some.injEq, decide_eq_true_eq, decide_eq_false_iff_not]
  exact ⟨by trivial, by omega⟩

/-- SRD "Unarmed Strike": a target that is too large for the actor is refused. At a spell see `invalid_target`. -/
theorem too_large_refused (hw : s.winner = none) {id : ActionId} {spec : ActionSpec}
    (hspec : rs.action? id = some spec) {n : Nat} (hn : spec.largerBy = some n) {a t : CreatureId}
    (ha : s.actorId? = some a) (hc : s.creature? a = some c) (hd : s.creature? t = some d)
    (hl : c.sizeRank + n < d.sizeRank) {ts : List CreatureId} {fs : Facts} (ht : t ∈ ts)
    {k : Nat} {x y : Bool} (htg : spec.targeting = .creatures k x y) (hm : spec.magic.casts = false) :
    step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ ha' _ hspec' _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases ha.symm.trans ha'
    simp only [htg, Targeting.resolve] at aim; split at aim <;> cases aim
    rw [s.aimed_mundane hm] at valid; subst valid
    have := List.all_eq_true.mp suits t ht
    simp [State.suits, hd, hn, hc] at this; omega
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- SRD "Grappling", "Ending a Grapple": the check is against the DC of whoever holds the creature. -/
theorem escape_dc {ctx : Ctx} {tag : ConditionTag} {e : EffectInstance} {x : Escape} {holder : Creature}
    (hc : s.creature? ctx.source = some c) (he : c.holding tag ctx.facts = some e) (hx : e.kind.escape = some x)
    (hh : s.creature? e.source = some holder) :
    s.trial ctx (.escape tag) = some { who := ctx.source, ways := x.ways, dc := x.dc.eval holder 0, ends := some tag, modes := x.modes } := by
  simp [State.trial, hc, he, hx, hh]

/-! ## Falling and leaving -/

/-- SRD "Falling Unconscious": damage that leaves a creature dying leaves it Prone, by an effect
that healing does not end. While it is dying it is Unconscious as well (`Creature.ownTags`). -/
theorem falls_prone {t : CreatureId} {n : Nat} {crit : Bool}
    {k : Nat} (hd : (s.dealDamage t n crit k).creature? t = some d) (hl : d.life = .dying) :
    (∃ e ∈ d.effects, e.kind = prone) ∧ d.has .unconscious = true := by
  refine ⟨?_, by simp [Creature.has, Creature.tags, Creature.ownTags, hl, ConditionTag.all]⟩
  unfold State.dealDamage at hd; dsimp only at hd
  split at hd
  · rename_i ha; simp [State.lifeOf, hd, hl] at ha
  · rw [State.untether, State.mapEffects_creature?, State.dropConcentration_self, State.updateCreature_self, Option.map_map, Option.map_map,
      Option.map_eq_some_iff] at hd
    obtain ⟨y, _, rfl⟩ := hd
    have hy : y.life = .dying := (y.fall_same t).life.symm.trans hl
    refine ⟨{ kind := prone, source := t, turnsLeft := 0, clock := t },
      List.mem_filter.mpr ⟨State.mem_release.mpr ⟨?_, by intro h; cases h⟩, by simp [prone]⟩, rfl⟩
    unfold Creature.fall; rw [ite_eq_left hy]; exact gainEffect_mem prone t t y

/-- Nobody sends away a creature that somebody else has summoned. -/
theorem dismiss_own (hw : s.winner = none) {id : ActionId} {spec : ActionSpec} {ts : List CreatureId}
    {fs : Facts} {a t : CreatureId} (hspec : rs.action? id = some spec) (ha : s.actorId? = some a)
    (hself : spec.targeting ≠ .self) (ht : t ∈ ts) (hdis : spec.body.any (·.op == .dismiss) = true)
    (hc : s.creature? t = some c) (hb : c.boundTo a (!·.stays) = false) (hm : spec.magic.casts = false) :
    step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ ha' _ hspec' _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases ha.symm.trans ha'
    cases htg : spec.targeting with
    | self => exact hself htg
    | creatures =>
      simp only [htg, Targeting.resolve] at aim; split at aim <;> cases aim
      rw [s.aimed_mundane hm] at valid; subst valid
      have := List.all_eq_true.mp suits t ht
      simp [State.suits, hc, hdis, hb] at this
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- What a creature concentrated on ends when the Concentration that kept it here ends. -/
theorem leaver_releases {t j k : CreatureId} (hj : j ∈ s.leavers t)
    (hd : (s.dropConcentration t).creature? k = some d) :
    ∀ e ∈ d.effects, e.kind.concentration = true → e.source ≠ j := by
  rw [State.dropConcentration_creature?, Option.map_eq_some_iff] at hd
  obtain ⟨x, _, rfl⟩ := hd
  intro e he hk hs
  have : e ∈ s.release t x.effects := by split at he <;> exact he
  exact ((State.mem_release.mp this).2 hk).2 (hs ▸ hj)

/-! ## Several rolls in one action, limits by level -/

/-- One creature can be chosen more than once if the rule says so, and only then. The body runs once for each time (`launch_plain`). -/
theorem repeats_iff {n : Nat} {d o r : Bool} {a : CreatureId} {ts : List CreatureId} (hne : ts ≠ []) (hl : ts.length ≤ n)
    (ho : o = true → a ∉ ts) : (Targeting.creatures n d o r).resolve a ts = .ok ts ↔ r = true ∨ ts.Nodup := by
  simp only [Targeting.resolve]; split
  · rename_i h; simp [h.2.2.1]
  · rename_i h; constructor
    · intro h'; cases h'
    · intro h'; exact absurd ⟨hne, hl, h', ho⟩ h

/-- "Two beams at level 5": the last step that the level has reached is the limit. -/
theorem tier_limits {spec : ActionSpec} {fs : Facts} {ts : List CreatureId} {k n : Nat}
    (h : (spec.tiers.filter (·.1 ≤ c.level)).getLast? = some (k, n)) (hl : n < ts.length) : spec.allows c fs ts = false := by
  have : ¬ ts.length ≤ n := by omega
  simp [ActionSpec.allows, h, this]

/-- What is shared out is no more than there is, and nobody gets above half of its maximum. -/
theorem pool_shared {spec : ActionSpec} {fs : Facts} {ts : List CreatureId} {p : Bonus} (hp : spec.pool = some p)
    (h : spec.allows c fs ts = true) : ((ts.map fs.choice).sum : Int) ≤ p.eval c ∧
      ∀ d : Creature, Deed.share.heals ctx d ≤ ctx.facts.choice ctx.target ∧ (d.hp ≤ d.maxHp / 2 → d.hp + Deed.share.heals ctx d ≤ d.maxHp / 2) := by
  simp only [ActionSpec.allows, hp, Option.all_some, Bool.and_eq_true, decide_eq_true_eq] at h
  exact ⟨h.2, fun d => ⟨Nat.min_le_left .., fun hd => by simp only [Deed.heals]; omega⟩⟩

/-! ## Away -/

/-- Nobody chooses a creature that is away, and whoever is away chooses only itself. -/
theorem apart_refused (hw : s.winner = none) {id : ActionId} {spec : ActionSpec}
    {ts : List CreatureId} {fs : Facts} {a t : CreatureId} (hspec : rs.action? id = some spec)
    (ha : s.actorId? = some a) (hself : spec.targeting ≠ .self) (ht : t ∈ ts) (hc : s.together a t = false) :
    step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro h
  cases (step_ok_iff hw).mp h with
  | use _ ha' _ hspec' _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases ha.symm.trans ha'
    cases htg : spec.targeting with
    | self => exact hself htg
    | creatures =>
      simp only [htg, Targeting.resolve] at aim; split at aim <;> cases aim
      have : s.willing a t spec.body = true := by
        cases hi : s.invalid a spec fs t with
        | true => simp only [State.invalid, Bool.and_eq_true] at hi; exact hi.1.1.2
        | false =>
          have := List.all_eq_true.mp suits t (valid ▸ State.mem_aimed.mpr ⟨ht, hi⟩)
          simp only [State.suits, Bool.and_eq_true] at this; exact this.2
      simp [State.willing, hc] at this
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- Who is away: whoever bears an effect that says so. It is together with itself, and two are together if neither is away. -/
theorem together_iff {a t : CreatureId} (hc : s.creature? a = some c) (hd : s.creature? t = some d) :
    s.together a t = true ↔ a = t ∨ (∀ e ∈ c.effects, e.kind.away = false) ∧ ∀ e ∈ d.effects, e.kind.away = false := by
  simp [State.together, hc, hd, Creature.away]

/-- Nobody answers what a creature does from which it is apart. -/
theorem apart_no_answer {r : CreatureId} {spec : ReactionSpec} (hf : spec.forced = false) (h : s.together r ctx.source = false) :
    eligible rs s ctx r spec = false := by
  unfold eligible; split <;> simp [h, hf]

/-! ## Deeds -/

/-- It is done to the target and to nobody else, whatever the caller gives as its roll. -/
theorem slain {g : Guard} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) (hw : d.WF) (hl : d.life ≠ .dead) :
    ∃ x, (resolve rs s ctx { op := .deed .slay, guard := g } (.dice [])).1.creature? ctx.target = some x ∧ x.life = .dead := by
  have h := State.dealDamage_changed s ctx.target 0 false d.maxHp
  obtain ⟨x, hx, hb⟩ := State.Drops.fades h (State.updateCreature_read hd _)
  exact ⟨x, by simpa [resolve, hc, hd, RuleSet.does] using hx, hb.dead (Creature.wound_out hw hl)⟩

/-- "Automatically succeeds" and "automatically fails". -/
theorem settled {g : Guard} {made : Bool} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    let r := resolve rs s ctx { op := .deed (.settle made), guard := g } (.dice [])
    r.1 = s ∧ rs.holds s r.2.1 .saved = made ∧ rs.holds s r.2.1 .notSaved = !made := by
  cases made <;> simp [resolve, hc, hd, RuleSet.does, RuleSet.holds]

/-- SRD "Stable": no more Death Saving Throws, and no Hit Points. -/
theorem stabilized (hl : d.life = .dying) : d.stabilize.stable = true ∧ d.stabilize.hp = d.hp ∧ d.stabilize.life = .dying := by
  simp [Creature.stabilize, Creature.stable, hl]

/-- A hit that is diverted is a miss, also a Critical Hit. -/
theorem diverted {r : AttackRecord} (hr : ctx.attack = some r) (hd : s.creature? ctx.target = some d) :
    rs.outcomeOf s (ctx.alter .miss) = some .miss := by
  simp [RuleSet.outcomeOf, Ctx.alter, hr, hd]

/-- An announcement changes nothing and fires its own trigger. -/
theorem announced {g : Guard} {tag : Nat} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    resolve rs s ctx { op := .deed (.announce tag), guard := g } (.dice []) = (s, ctx, some (.announced tag)) := by
  simp [resolve, hc, hd, RuleSet.does]

/-- What a deed heals: half of the damage, everything, or a share. Whoever regains nothing gets nothing. -/
theorem deed_heals {g : Guard} {x : Deed} (hx : x.mends = true) (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    (resolve rs s ctx { op := .deed x, guard := g } (.dice [])).1 =
      s.updateCreature ctx.target (heal · (if rs.heals ctx d then x.heals ctx d else 0)) := by
  cases x <;> simp [Deed.mends] at hx <;> simp [resolve, hc, hd, RuleSet.does]

theorem leech_half : Deed.leech.heals ctx d = ctx.damage / 2 := rfl

/-! ## What ends with its source -/

/-- "If you have the Incapacitated condition or if you die": nothing is left that depends on the creature that went down. -/
theorem tether_cut {t j : CreatureId} {n : Nat} {crit : Bool} {k : Nat} (hdown : (s.dealDamage t n crit k).lifeOf t ≠ .alive)
    (h : (s.dealDamage t n crit k).creature? j = some c) : ∀ e ∈ c.effects, e.kind.tethered = true → e.source ≠ t := by
  unfold State.dealDamage at h hdown
  dsimp only at h hdown
  split at h
  · rename_i hl; rw [ite_eq_left hl] at hdown; exact absurd hl hdown
  · intro e he ht hs
    rw [State.untether, State.mapEffects_creature?, Option.map_eq_some_iff] at h
    obtain ⟨y, _, rfl⟩ := h
    simp [ht, hs] at he

/-! ## Armor Class from an effect, and one Speed only -/

/-- "Its Armor Class is 17 if it is lower." -/
theorem floor_holds {e : EffectInstance} {n : Int} (he : e ∈ c.effects) (hn : e.kind.armorFloor = some n) : n ≤ rs.ac c := by
  have : n ∈ c.effects.filterMap (·.kind.armorFloor) := List.mem_filterMap.mpr ⟨e, he, hn⟩
  unfold RuleSet.ac; revert this
  generalize c.effects.filterMap (·.kind.armorFloor) = l
  induction l with
  | nil => intro h; cases h
  | cons x l ih =>
    intro h; simp only [List.foldr_cons]
    rcases List.mem_cons.mp h with rfl | h
    · omega
    · have := ih h; omega

/-- "Its base Armor Class becomes 13 plus its Dexterity modifier", unless what it has is better. -/
theorem base_armor {e : EffectInstance} {n : Nat} {as : List Ability} (he : e ∈ c.effects) (hn : e.kind.armorBase = some (n, as)) :
    n + (as.map c.mod).sum ≤ c.baseArmor ∧ (c.armorClass : Int) ≤ c.baseArmor := by
  have : (n, as) ∈ c.effects.filterMap (·.kind.armorBase) := List.mem_filterMap.mpr ⟨e, he, hn⟩
  unfold Creature.baseArmor; revert this
  generalize c.effects.filterMap (·.kind.armorBase) = l
  induction l with
  | nil => intro h; cases h
  | cons x l ih =>
    intro h; simp only [List.foldr_cons]
    rcases List.mem_cons.mp h with rfl | h
    · have low : ∀ l : List (Nat × List Ability),
          (c.armorClass : Int) ≤ l.foldr (fun f (n : Int) => max n (f.1 + (f.2.map c.mod).sum)) (c.armorClass : Int) := by
        intro l
        induction l with
        | nil => exact Int.le_refl _
        | cons y l ih => simp only [List.foldr_cons]; omega
      have := low l; dsimp only
      constructor <;> omega
    · have := ih h; omega

/-- "Its only method of movement is a Fly Speed of 10 feet." -/
theorem only_speed {k k' : SpeedKind} {n : Nat} (h : c.effects.findSome? (·.kind.speed.only) = some (k', n)) :
    c.plainSpeed k = if k = k' then n else 0 := by
  simp [Creature.plainSpeed, h]

/-! ## Protection from some creatures -/

/-- An effect that would do nothing but give a condition from which its bearer is protected does not come about, and one
from another sort of creature does. -/
theorem warded_off {t x : CreatureId} {k : EffectKind} (h : s.warded t k x = true) : s.giveEffect t k x = s := by
  simp [State.giveEffect, h]

theorem not_warded {t x : CreatureId} {k : EffectKind} (hx : s.creature? x = some c)
    (h : ∀ d, s.creature? t = some d → ∀ e ∈ d.effects, ∀ w ∈ e.kind.wards, c.type ∉ w.2) : s.warded t k x = false ∨ k.conditions = [] := by
  by_cases hk : k.conditions = []
  · exact .inr hk
  refine .inl ?_
  obtain ⟨u, us, hu⟩ := List.exists_cons_of_ne_nil hk
  rw [← Bool.not_eq_true]; intro hw
  simp only [State.warded, hu, List.all_cons, Bool.and_eq_true, Option.any_eq_true, List.any_eq_true] at hw
  obtain ⟨d, hd, e, he, w, hw, _, y, hy, ht⟩ := hw.2.1
  rw [hx] at hy; cases hy
  exact h d hd e he w hw (by simpa using ht)

/-! ## Giving up Advantage, standing up, and the rest -/

/-- An attacker that gives up its Advantage rolls one die, and nothing else changes by that. -/
theorem forgone_normal {via : AttackVia} :
    (rs.forgoes s ctx c d via = true → rs.hitMode s ctx c d via = .normal) ∧
      (ctx.facts.says ctx.source .forgoes = false → rs.hitMode s ctx c d via = rs.attackMode c d (rs.fight s ctx c d via)) := by
  constructor <;> intro h
  · unfold RuleSet.hitMode; rw [ite_eq_left h]
  · have : rs.forgoes s ctx c d via = false := by unfold RuleSet.forgoes; rw [h]; rfl
    unfold RuleSet.hitMode; rw [ite_eq_right (by simp [this])]

/-- "It can't end the Prone condition on itself." -/
theorem kept_down {e : EffectInstance} {p : Cost} (he : e ∈ c.effects) (hb : .standing ∈ e.kind.barsOn c) (hp : p.halfSpeed = true) :
    c.lacks p = some .barred := by
  have : (c.effects.any fun e => (e.kind.barsOn c).any p.takes) = true :=
    List.any_eq_true.mpr ⟨e, he, List.any_eq_true.mpr ⟨_, hb, by simpa [Cost.takes] using hp⟩⟩
  simp [Creature.lacks, this]

/-- Tallies count what lies on the creature. -/
theorem tally_iff {k : EffectId} {n : Nat} : c.like (.bearsTimes k n) = true ↔ n ≤ (c.effects.filter (·.kind.id == k)).length := by
  simp [Creature.like]

/-- "100 Hit Points or fewer" and "otherwise" are opposites. -/
theorem few_or_many {n : Nat} : c.like (.hpAtMost n) = !c.like (.hpAbove n) := by
  simp only [Creature.like]; rw [Bool.eq_iff_iff]; simp

/-- Who gains no Temporary Hit Points keeps those that it has. -/
theorem no_temp {dice : DiceSource} {bs : List Bonus} {k n : Nat} {g : Guard} (hc : s.creature? ctx.source = some c)
    (hd : s.creature? ctx.target = some d) (h : 0 < (rs.contribution d).noTempHp) :
    (resolve rs s ctx { op := .gainTempHp dice bs k, guard := g } (.dice [n])).1 = s.updateCreature ctx.target (gainTempHp · 0) := by
  simp [resolve, hc, hd, h]

/-- Advantage on Death Saving Throws asks for the second d20. -/
theorem death_mode {g : Guard} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) (hl : d.life = .dying)
    (hs : d.stable = false) (hg : rs.holds s ctx g = true) :
    need rs s ctx { op := .deathSave, guard := g } = some (.d20 (rs.contribution d).deathModes.resolve (rs.contribution d).saveDice) := by
  simp [need, hc, hd, hg, hl, hs]

/-- "The target and each creature near it": the target is always one of them. -/
theorem target_among {r : CreatureId} {spec : ReactionSpec} {f : Fact} (hf : spec.forced = true) (hr : ctx.target ≠ r)
    (hd : s.creature? ctx.target = some d) (hl : d.life ≠ .dead) (he : spec.eachRequires = []) (hm : spec.most = none) :
    ctx.target ∈ s.everybody ctx r spec (.targetAnd f) := by
  simp only [State.everybody, hm]
  exact List.mem_filter.mpr ⟨List.mem_range.mpr (State.lt_of_creature hd), by simp [State.eachCandidate, hr, hd, hl, he, hf]⟩

/-- "A number of creatures equal to your Charisma modifier", at least one. -/
theorem most_limits {spec : ActionSpec} {fs : Facts} {ts : List CreatureId} {p : Bonus} (hp : spec.most = some p)
    (h : spec.allows c fs ts = true) : (ts.length : Int) ≤ max 1 (p.eval c) := by
  simp only [ActionSpec.allows, hp, Option.all_some, Bool.and_eq_true, decide_eq_true_eq] at h; exact h.1.2

/-- "Up to half your Speed". -/
theorem half_steps {k : SpeedKind} (h : c.speedOf k ≤ 200) : (Amount.halfSpeed k).eval rs c = c.speedOf k / 2 := by
  simp only [Amount.eval]; omega

/-- What comes next comes also if the target has not survived: the shard explodes, and the caster regains what it drained. -/
theorem announced_dead {g : Guard} {tag : Nat} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hg : rs.holds s ctx g = true) : need rs s ctx { op := .deed (.announce tag), guard := g } = some (.dice []) := by
  simp [need, hc, hd, hg, Op.outlives]

/-- A consequence for several creatures has the numbers of whoever caused the effect, if it says so. -/
theorem consequence_numbers {r : CreatureId} {spec : ReactionSpec} {w : Others} (h : spec.aim = .each w) :
    ∃ ts fs, consequence s ctx r spec = .volley (s.causer r spec.onBehalf) spec.shared ts fs spec.body := by
  unfold consequence; rw [h]; exact ⟨_, _, rfl⟩

/-- "Advantage on saves against such an effect that it has already": only if one of the effects that a success would end is from
such a creature. -/
theorem from_others {m : SaveShift} {t : CreatureId} {fs : Facts} (hd : s.creature? t = some d) (hm : m.from_ ≠ [])
    (hall : (rs.passivesOf d).flatMap (·.saves) ++ d.effects.flatMap (·.kind.saves) = [m])
    (h : ∀ e ∈ d.effects, fs.stake.ends.contains e.kind.id = true → ∀ x, s.creature? e.source = some x → x.type ∉ m.from_) :
    rs.stakeModes s fs t = {} := by
  have : ¬ (m.against.any fun t => if m.from_ = [] then fs.stake.about d t else
      d.effects.any fun e => fs.stake.ends.contains e.kind.id && e.kind.conditions.contains t &&
        (s.creature? e.source).any (·.type ∈ m.from_)) = true := by
    simp only [hm, ite_false, List.any_eq_true, Bool.and_eq_true, Option.any_eq_true, not_exists, not_and]
    intro u _ e he hx x hs
    simpa using h e he hx.1 x hs
  unfold RuleSet.stakeModes; rw [hd]; dsimp only; rw [hall, List.filter_cons, ite_eq_right this]; rfl

/-- To provoke nothing is about the movement that the feature names. -/
theorem slips_iff : rs.slips ctx d = true ↔ ∃ p ∈ rs.passivesOf d, ctx.facts.speed ∈ p.slips := by
  simp [RuleSet.slips]

/-- Only who says so forgoes, and only an Advantage that it would have. -/
theorem forgoes_iff {via : AttackVia} : rs.forgoes s ctx c d via = true ↔
    ctx.facts.says ctx.source .forgoes = true ∧ rs.attackMode c d (rs.fight s ctx c d via) = .advantage := by
  simp [RuleSet.forgoes]

end Dnd
