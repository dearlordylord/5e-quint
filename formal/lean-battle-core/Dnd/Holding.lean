import Dnd.Laws

/-!
# Holding on, castings of one spell, spells that end

What the words of wave 12 mean, for every rule set.
-/

namespace Dnd

variable {rs : RuleSet} {s s' : State} {ctx : Ctx} {c d : Creature} {e : EffectInstance}

/-! ## A part of the body that holds somebody -/

/-- Whom `a` holds: whoever bears the effect from it and is not dead. -/
theorem gripped_iff {a t : CreatureId} {k : EffectId} :
    t ∈ s.gripped a k ↔ ∃ d, s.creature? t = some d ∧ d.life ≠ .dead ∧ ∃ e ∈ d.effects, e.kind.id = k ∧ e.source = a := by
  simp only [State.gripped, List.mem_filter, List.mem_range, Option.any_eq_true, Bool.and_eq_true, List.any_eq_true, beq_iff_eq,
    bne_iff_ne]
  exact ⟨fun ⟨_, h⟩ => h, fun h => ⟨State.lt_of_creature h.choose_spec.1, h⟩⟩

/-- SRD "Grappling", "One Grapple per Hand": with all `n` parts in use the attack can be aimed at whoever is held, and at nobody
else. As long as one is free it can be aimed at anybody. -/
theorem one_grapple_per_hand {a t : CreatureId} {k : EffectId} {n : Nat} :
    Grip.frees s a t { by_ := k, most := some n } = true ↔ t ∈ s.gripped a k ∨ (s.gripped a k).length < n := by
  unfold Grip.frees; split <;> simp_all

/-- "It can't make Tail attacks against the grappled target": only that attack, only that target. -/
theorem not_at_the_held {a t : CreatureId} {k : EffectId} :
    Grip.frees s a t { by_ := k, own := false } = true ↔ t ∉ s.gripped a k := by
  unfold Grip.frees; split <;> simp_all

/-- "While attached, it can't make Proboscis attacks." -/
theorem not_while_attached {a t : CreatureId} {k : EffectId} :
    Grip.frees s a t { by_ := k, most := some 1, own := false } = true ↔ s.gripped a k = [] := by
  unfold Grip.frees; split
  · rename_i h; simp [List.ne_nil_of_mem h]
  · simp only [Option.all_some, decide_eq_true_eq]
    exact ⟨fun h => List.eq_nil_of_length_eq_zero (by omega), fun h => by simp [h]⟩

/-- An attack that such a part does not allow is refused, whichever action it is a part of. At its end of the turn of another one a
legendary action asks the same (`Accepts.legend`), and an answer has only the attacks that are left (`answer_armed`). -/
theorem busy_refused (hw : s.winner = none) {id : ActionId} {spec : ActionSpec} (hspec : rs.action? id = some spec)
    (hb : spec.body.any (·.op.wields) = true) (hm : spec.magic.casts = false) {a t : CreatureId} (ha : s.actorId? = some a)
    {n : Nat} {x y z : Bool} (htg : spec.targeting = .creatures n x y z) {ts : List CreatureId} {fs : Facts} (ht : t ∈ ts)
    (h : s.aims a (spec.told fs).attack t = false) : step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro hs
  cases (step_ok_iff hw).mp hs with
  | use _ ha' _ hspec' _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases ha.symm.trans ha'
    simp only [htg, Targeting.resolve] at aim; split at aim <;> cases aim
    rw [s.aimed_mundane hm] at valid; subst valid
    have := List.all_eq_true.mp suits t ht
    simp only [State.suits, h, hb, Bool.not_true, Bool.false_or, Bool.and_false, Bool.and_eq_true, Option.any_eq_true] at this
    obtain ⟨⟨_, _, h'⟩, _⟩ := this
    simp at h'
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- The same for a legendary action, at the end of somebody else's turn. -/
theorem busy_refused_legend (hw : s.winner = none) {id : ActionId} {spec : ActionSpec} (hspec : rs.action? id = some spec)
    (hb : spec.body.any (·.op.wields) = true) (hm : spec.magic.casts = false) {r t : CreatureId} {rest : List Frame}
    (hr : s.stack = .window r :: rest) {n : Nat} {x y z : Bool} (htg : spec.targeting = .creatures n x y z) {ts : List CreatureId}
    {fs : Facts} (ht : t ∈ ts) (h : s.aims r (spec.told fs).attack t = false) : step rs s (.legend id ts fs) ≠ .ok s' := by
  intro hs
  cases (step_ok_iff hw).mp hs with
  | legend hole _ _ hspec' _ _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases hr.symm.trans hole
    simp only [htg, Targeting.resolve] at aim; split at aim <;> cases aim
    rw [s.aimed_mundane hm] at valid; subst valid
    have := List.all_eq_true.mp suits t ht
    simp only [State.suits, h, hb, Bool.not_true, Bool.false_or, Bool.and_false, Bool.and_eq_true, Option.any_eq_true] at this
    obtain ⟨⟨_, _, h'⟩, _⟩ := this
    simp at h'
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- What an attack, a packet or a guard asks of whoever it hangs on. -/
theorem mine_iff {k : EffectId} {made : Option (Option Weapon × Ability)} :
    ((Circumstance.mine k).holds ctx made c d = true ↔ ∃ e ∈ d.effects, e.kind.id = k ∧ e.source = ctx.source) ∧
      (Circumstance.notMine k).holds ctx made c d = !(Circumstance.mine k).holds ctx made c d := by
  simp [Circumstance.holds]

/-- "The grappler can release the target at any time": what others do to it stays. -/
theorem released {k : EffectRef} : e ∈ (d.shed ((Deed.release k).sheds ctx c)).effects ↔
    e ∈ d.effects ∧ ¬ (e.source = ctx.source ∧ k.picks e.kind = true) := by
  simp only [Creature.shed, Deed.sheds, List.mem_filter, Bool.not_eq_true', Bool.and_eq_false_iff, beq_eq_false_iff_ne]
  cases k.picks e.kind <;> simp

/-- Something has moved them apart: whoever the caller names does not hold `d` any more, and the others still do. If it names nobody,
it is everybody. -/
theorem parted {k : EffectRef} : e ∈ (d.shed ((Deed.part k).sheds ctx d)).effects ↔
    e ∈ d.effects ∧ (k.picks e.kind = false ∨ ctx.facts.says e.source .meant = false ∧ ∃ x, ctx.facts.says x .meant = true) := by
  simp only [Creature.shed, Deed.sheds, List.mem_filter, Bool.not_eq_true', Bool.and_eq_false_iff, Bool.or_eq_false_iff,
    Bool.not_eq_false', List.any_eq_true, beq_iff_eq, Facts.says, List.contains_iff_mem]
  refine and_congr_right fun _ => or_congr_right (and_congr_right fun _ => ⟨fun ⟨x, h, hx⟩ => ⟨x.1, ?_⟩, fun ⟨x, h⟩ => ⟨_, h, rfl⟩⟩)
  obtain ⟨a, b⟩ := x; cases hx; exact h

/-- SRD "Grappling", "Ending a Grapple": the check is against the escape DC of one grapple, and a success ends that one. Whatever others
do to the creature stays, and so it is still Grappled if somebody else holds it. -/
theorem escapes_one {tag : ConditionTag} {g : Guard} {first : D20} {second : Option D20} {extra : Int}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) (he : c.holding tag ctx.facts = some e) :
    (resolve rs s ctx { op := .escape tag, guard := g } (.d20 first second extra)).2.1.about = some (e.source, some e.kind.id) ∧
      ∀ (b : Creature) (f : EffectInstance), f ∈ b.effects → f.source ≠ e.source ∨ f.kind.id ≠ e.kind.id →
        f ∈ (b.loseEffect (.condition tag) (some (e.source, some e.kind.id))).effects := by
  refine ⟨by simp [resolve, hc, hd, he], fun b f hf h => ?_⟩
  refine List.mem_filter.mpr ⟨hf, ?_⟩
  rcases h with h | h
  · simp [EffectInstance.isOf, h]
  · simp [EffectInstance.isOf, Ne.symm h]

/-- Which one it is the caller says, if several hold the creature. -/
theorem escape_meant {tag : ConditionTag} {fs : Facts} (he : e ∈ c.effects) (ht : tag ∈ e.kind.conditions) (hx : e.kind.escape.isSome = true)
    (hm : fs.says e.source .meant = true) : ∃ f, c.holding tag fs = some f ∧ fs.says f.source .meant = true := by
  unfold Creature.holding; dsimp only
  cases hf : c.effects.find? fun e => e.kind.conditions.contains tag && e.kind.escape.isSome && fs.says e.source .meant with
  | none =>
    have := List.find?_eq_none.mp hf e he
    simp [ht, hx, hm] at this
  | some f =>
    have := List.find?_some hf
    simp only [Bool.and_eq_true] at this
    exact ⟨f, rfl, this.2⟩

/-- Two creatures can hold the same one, and neither grapple is the end of the other. -/
theorem held_by_both {k : EffectKind} {x t : CreatureId} {own : Bool} {l : Option Nat} (hp : k.perSource = true) (he : e ∈ c.effects)
    (hs : e.source ≠ x) : e ∈ (c.gainEffect k x t own l).effects :=
  List.mem_cons_of_mem _ (List.mem_filter.mpr ⟨he, by simp [hp, hs]⟩)

/-- Whoever takes something off that hangs on `d` takes off one creature, the one that the caller says, and nothing else. -/
theorem detached {k : EffectId} {ks : List EffectId} {f : EffectInstance}
    (hf : (d.effects.filter (·.kind.id == k))[ctx.facts.choice ctx.target]? = some f) :
    e ∈ (d.shed ((Deed.detach (k :: ks)).sheds ctx d)).effects ↔
      e ∈ d.effects ∧ ¬ (e.source = f.source ∧ e.kind.id ∈ k :: ks) := by
  have hs : (Deed.detach (k :: ks)).sheds ctx d e = (f.source == e.source && (k :: ks).contains e.kind.id) := by
    simp only [Deed.sheds, List.head?_cons, Option.any_some, hf]
  simp only [Creature.shed, List.mem_filter, hs, Bool.not_eq_true', Bool.and_eq_false_iff, beq_eq_false_iff_ne, List.contains_eq_mem,
    decide_eq_false_iff_not, ne_eq, eq_comm (a := f.source)]
  constructor
  · rintro ⟨h, h'⟩; exact ⟨h, fun x => h'.elim (fun k => k x.1) fun k => k x.2⟩
  · rintro ⟨h, h'⟩
    refine ⟨h, ?_⟩
    by_cases hx : e.source = f.source
    · exact .inr fun k => h' ⟨hx, k⟩
    · exact .inl hx

/-- What hangs on somebody lets go when its source drops to 0 Hit Points … -/
theorem lets_go {t j : CreatureId} {n : Nat} {crit : Bool} {k : Nat} (hdown : (s.dealDamage t n crit k).lifeOf t ≠ .alive)
    (h : (s.dealDamage t n crit k).creature? j = some c) : ∀ e ∈ c.effects, e.kind.clinging = true → e.source ≠ t := by
  unfold State.dealDamage at h hdown; dsimp only at h hdown
  split at h
  · rename_i hl; rw [ite_eq_left hl] at hdown; exact absurd hl hdown
  · rw [State.untether, State.mapEffects_creature?, Option.map_eq_some_iff] at h
    obtain ⟨y, _, rfl⟩ := h
    intro e he hk hs
    have := (List.mem_filter.mp he).2
    simp [hk, hs] at this

/-- … and not when it is only Incapacitated. -/
theorem hangs_on_asleep {t : CreatureId} (hc : e.kind.tethered = false) {j : CreatureId} (h : s.creature? j = some c) (he : e ∈ c.effects) :
    ∃ d, (s.untether t).creature? j = some d ∧ e ∈ d.effects :=
  ⟨{ c with effects := c.effects.filter fun e => !((e.kind.tethered || false && e.kind.clinging) && e.source == t) },
    by rw [State.untether, State.mapEffects_creature?, h]; rfl, List.mem_filter.mpr ⟨he, by simp [hc]⟩⟩

/-! ## Damage that two creatures share -/

/-- "It halves the damage it takes (round down), and the target takes the same amount of damage": the two halves. With `rest` nothing
of the damage is lost. -/
theorem split_shares (n : Nat) (p : Blow) (hp : ctx.pending = some p) (hn : p.taken = n) :
    ((ctx.alter .halve).pending.map (·.taken)) = some (n / 2) ∧ n / 2 + (n + 1) / 2 = n := by
  simp only [Ctx.alter, hp, Option.map_some, hn, true_and]; omega

theorem split_taken {g : Guard} {rest : Bool} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    (resolve rs s ctx { op := .deed (.split rest), guard := g } (.dice [])).1 =
      s.dealDamage ctx.target (if rest then (ctx.damage + 1) / 2 else ctx.damage / 2) := by
  simp [resolve, hc, hd, RuleSet.does]

/-- The answer that halves the damage is told what is left of it by then. -/
theorem told_what_is_left {r : CreatureId} {spec : ReactionSpec} {fs : Facts} {p : Blow} (hp : ctx.pending = some p) :
    ∃ x, reaction s ctx r spec fs = .proc x spec.body ∧ x.damage = p.taken :=
  ⟨_, rfl, by simp [hp]⟩

/-- "Each time it takes damage, you take the same amount of damage." -/
theorem suffered {g : Guard} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d) :
    (resolve rs s ctx { op := .deed .suffer, guard := g } (.dice [])).1 = s.dealDamage ctx.target ctx.damage := by
  simp [resolve, hc, hd, RuleSet.does]

/-! ## A place without sound -/

/-- "Any creature inside is immune to Thunder damage": also to damage that everybody faces together. -/
theorem kept_off {b : CreatureId} {o : Creature} {u : Aura} {fs : Facts} {x : CreatureId} {t : DamageType} (hb : s.creature? b = some o)
    (hu : u ∈ rs.aurasOf o) (hr : u.reaches s fs x b o = true) (ht : t ∈ u.immunities) (n : Nat) :
    adjustDamage (rs.placed s fs x d) n t = 0 := by
  have : t ∈ (rs.placed s fs x d).immunities := List.mem_append_left _ (List.mem_flatMap.mpr ⟨(u, o), by
    unfold RuleSet.auras
    exact List.mem_flatMap.mpr ⟨b, List.mem_range.mpr (State.lt_of_creature hb), by
      rw [hb]; exact List.mem_map.mpr ⟨u, List.mem_filter.mpr ⟨hu, hr⟩, rfl⟩⟩, ht⟩)
  simp [adjust_once, this]

/-- A place that keeps nothing off changes nothing. -/
theorem nothing_kept_off {fs : Facts} {x : CreatureId} (h : ∀ p ∈ rs.auras s fs x, p.1.immunities = []) : rs.placed s fs x d = d := by
  unfold RuleSet.placed; rw [List.flatMap_eq_nil_iff.mpr h]; rfl

/-- "Casting a spell that includes a Verbal component is impossible there": the slot is not lost, also at a target that the spell could not
affect. One without that component can be cast. -/
theorem no_word_heard (hw : s.winner = none) {id : ActionId} {spec : ActionSpec} (hspec : rs.action? id = some spec)
    (hv : spec.verbal = true) {a : CreatureId} (ha : s.actorId? = some a) {ts : List CreatureId} {fs : Facts}
    (h : s.hushed fs a = true) : step rs s (.command (.use id ts fs)) ≠ .ok s' := by
  intro hs
  cases (step_ok_iff hw).mp hs with
  | @use _ _ _ _ chosen _ ts _ _ ha' _ hspec' _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases ha.symm.trans ha'
    have hne : chosen ≠ [] := by
      intro he; subst he
      cases ht : spec.targeting <;> simp only [ht, Targeting.resolve] at aim <;> split at aim <;> simp_all
    have hall : ts = chosen := by
      rw [valid]; exact List.filter_eq_self.mpr fun t _ => by simp [State.invalid, hv, h]
    obtain ⟨t, l, hl⟩ := List.exists_cons_of_ne_nil hne
    have := List.all_eq_true.mp suits t (by rw [hall, hl]; simp)
    simp [State.suits, hv, h] at this
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- Nor as a legendary action. -/
theorem no_word_heard_legend (hw : s.winner = none) {id : ActionId} {spec : ActionSpec} (hspec : rs.action? id = some spec)
    (hv : spec.verbal = true) {r : CreatureId} {rest : List Frame} (hr : s.stack = .window r :: rest) {ts : List CreatureId} {fs : Facts}
    (h : s.hushed fs r = true) : step rs s (.legend id ts fs) ≠ .ok s' := by
  intro hs
  cases (step_ok_iff hw).mp hs with
  | @legend _ _ _ _ chosen _ ts _ _ hole _ _ hspec' _ _ _ aim _ suits valid =>
    cases hspec.symm.trans hspec'; cases hr.symm.trans hole
    have hne : chosen ≠ [] := by
      intro he; subst he
      cases ht : spec.targeting <;> simp only [ht, Targeting.resolve] at aim <;> split at aim <;> simp_all
    have hall : ts = chosen := by
      rw [valid]; exact List.filter_eq_self.mpr fun t _ => by simp [State.invalid, hv, h]
    obtain ⟨t, l, hl⟩ := List.exists_cons_of_ne_nil hne
    have := List.all_eq_true.mp suits t (by rw [hall, hl]; simp)
    simp [State.suits, hv, h] at this
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- Nor as an answer. -/
theorem no_word_answered {r : CreatureId} {spec : ReactionSpec} (hf : spec.forced = false) (hv : spec.verbal = true)
    (h : s.hushed ctx.facts r = true) : eligible rs s ctx r spec = false := by
  unfold eligible; split <;> simp [hf, hv, h]

/-- "You regain at least 1 Hit Point." -/
theorem heals_at_least {dice : DiceSource} {b : Bonus} {n k : Nat} (h : rs.healing ctx c d dice b n k ≠ 0) : k ≤ rs.healing ctx c d dice b n k := by
  unfold RuleSet.healing at h ⊢; split
  · rename_i h'; simp [h'] at h
  · exact Nat.le_max_left ..

/-! ## Several castings of one spell -/

/-- The casting of a second caster lies beside the first, and one of them counts: the newer one, unless the older is more potent. -/
theorem second_casting {k : EffectKind} {x t : CreatureId} {own : Bool} {l : Option Nat} (hp : k.perSource = true)
    (he : e ∈ c.effects) (hk : e.kind.name = k.name) (hdk : k.during = none) (hs : e.source ≠ x)
    (hall : ∀ f ∈ c.effects, f.kind.name = k.name → f.kind.potency ≤ k.potency) :
    e ∈ (c.gainEffect k x t own l).effects ∧ (e.kind.stacks = false → e.kind.perSource = true → (c.gainEffect k x t own l).heeds e = false) ∧
      (c.gainEffect k x t own l).heeds { kind := k, source := x, turnsLeft := k.expiry.turns own, clock := t, level := l } = true := by
  let new : EffectInstance := { kind := k, source := x, turnsLeft := k.expiry.turns own, clock := t, level := l }
  have hnew : strongest k.name (c.gainEffect k x t own l).effects = some new :=
    newest_counts (e := new) fun f hf h => hall f (List.mem_filter.mp hf).1 h
  have hne : new ≠ e := fun h => hs (h ▸ rfl)
  refine ⟨List.mem_cons_of_mem _ (List.mem_filter.mpr ⟨he, by simp [hp, hs]⟩), ?_, ?_⟩
  · intro hst hps; simp [Creature.heeds, Creature.leads, hk, hnew, hne, hst, hps]
  · simp only [Creature.heeds, Creature.leads, EffectKind.hangs, hdk, Option.all_none, Bool.true_and]
    rw [show ({ kind := k, source := x, turnsLeft := k.expiry.turns own, clock := t, level := l } : EffectInstance).kind.name = k.name from rfl, hnew]
    simp [new]

/-- "The effect continues until the duration of the second ends": with the newer one gone the older counts again. -/
theorem casting_resumes {es : List EffectInstance} (hd : e.kind.during = none)
    (hn : ∀ g ∈ es, g.kind.name = e.kind.name → g.kind.potency ≤ e.kind.potency) :
    ({ c with effects := e :: es } : Creature).heeds e = true := by
  simp [Creature.heeds, Creature.leads, EffectKind.hangs, hd, newest_counts hn]

/-- A creature that bears a spell with a repeated save from several casters saves against each of them, and one success ends the spell
of one: the effects of the others are untouched. "The effect continues until the duration of the second ends." -/
theorem ends_its_own {k : EffectId} {x : CreatureId} (hc : s.creature? ctx.target = some c) (ha : ctx.about = some (x, none)) :
    ∃ d, (exec rs s ctx { op := .endEffect (.kind k) .target }).creature? ctx.target = some d ∧
      ∀ e, e ∈ d.effects ↔ e ∈ c.effects ∧ ¬ (e.kind.id = k ∧ e.source = x) := by
  obtain ⟨d, hd, h⟩ := endEffect_iff (rs := rs) (k := .kind k) hc
  refine ⟨d, hd, fun e => (h e).trans (and_congr_right fun _ => ?_)⟩
  rw [Decidable.not_and_iff_or_not]
  simp [ha, EffectInstance.isOf, EffectRef.picks]

/-! ## Spells that end -/

/-- What a spell or an answer to it puts on somebody has its level, whatever the caller says. -/
theorem level_of_spell (spec : ActionSpec) (fs : Facts) (r : CreatureId) (a : ReactionSpec) :
    (spec.told fs).level = spec.magic.level ∧
      (a.magic.casts = true → s.sprung r a = a.magic.level) := by
  refine ⟨rfl, fun h => ?_⟩
  unfold State.sprung; cases hm : a.magic <;> simp_all [Magic.casts, Magic.level]

/-- What a spell does later has the level of the effect that it comes from. -/
theorem level_of_effect {r : CreatureId} {a : ReactionSpec} {k : EffectId} (hm : a.magic = .effect) (hk : a.onBehalf = some k)
    (hr : s.creature? r = some c) (he : c.effects.find? (·.kind.id == k) = some e) {l : Nat} (hl : e.level = some l) :
    s.sprung r a = some l := by
  simp [State.sprung, hm, Magic.level, hk, hr, he, hl]

/-- An effect that somebody gets has the level of the spell, unless it is what the spell leaves behind. -/
theorem gets_level {k : EffectKind} {g : Guard} (hg : rs.holds s ctx g = true) (hn : k.conditions = []) (hb : k.bars = []) :
    ∃ own, exec rs s ctx { op := .applyEffect k .target, guard := g } =
      s.updateCreature ctx.target (·.gainEffect k ctx.source (k.expiry.clock ctx.source ctx.target) own (if k.lingers then none else ctx.facts.level)) := by
  refine ⟨s.owns k ctx.source ctx.target, ?_⟩
  have hw : s.warded ctx.target k ctx.source = false := by simp [State.warded, hn]
  have hi : ∀ o : Option Creature, o.any k.incapacitates = false := fun o => by
    cases o <;> simp [EffectKind.incapacitates, EffectKind.barsOn, EffectKind.tagsOn, hn, hb, Counter.incapacitated]
  simp [exec, hg, State.giveEffect, hw, hi]

/-- SRD "Dispel Magic": "Any ongoing spell of level 3 or lower on the target ends", with a higher slot of that level or lower. What is
no spell stays. -/
theorem dispelled {l : Nat} (hl : ctx.facts.level = some l) : e ∈ (d.shed ((Deed.dispel none).sheds ctx c)).effects ↔
    e ∈ d.effects ∧ (e.kind.lingers = true ∨ ∀ n, e.level = some n → l < n) := by
  cases h : e.level <;> cases h' : e.kind.lingers <;> simp [Creature.shed, Deed.sheds, hl, h, h']

/-- What is no ongoing spell is not ended by Dispel Magic, whatever its level says and whichever spell the caster names. -/
theorem not_dispelled {k : Option Nat} (he : e ∈ d.effects) (h : e.kind.lingers = true) :
    e ∈ (d.shed ((Deed.dispel k).sheds ctx c)).effects :=
  List.mem_filter.mpr ⟨he, by cases k <;> simp [Deed.sheds, h]⟩

/-- "For each ongoing spell of level 4 or higher on the target, make an ability check using your spellcasting ability (DC 10 plus that
spell's level)." -/
theorem unravel_check {a : Ability} {k l n : Nat} (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hl : ctx.facts.level = some l) (he : (d.spellsAbove l)[k]? = some e) (hn : e.level = some n) :
    s.trial ctx (.unravel a k) = some { who := ctx.source, ways := [.check (c.castWith a)], dc := 10 + n } := by
  simp [State.trial, hc, hd, hl, he, hn]

/-- One casting is one spell, whatever number of effects it has brought. -/
theorem one_casting {f : EffectInstance} : e.together f = true ↔
    e.source = f.source ∧ (e.kind.id = f.kind.id ∨ ∃ n, e.kind.ofSpell = some n ∧ f.kind.ofSpell = some n) := by
  unfold EffectInstance.together
  simp only [Bool.and_eq_true, Bool.or_eq_true, beq_iff_eq]
  refine and_congr_right fun _ => or_congr_right ⟨fun ⟨h, h'⟩ => ?_, fun ⟨n, h, h'⟩ => ⟨by rw [h]; rfl, by rw [h, h']⟩⟩
  obtain ⟨n, hn⟩ := Option.isSome_iff_exists.mp h
  exact ⟨n, hn, h' ▸ hn⟩

/-- There is no check for a spell that is not there. -/
theorem unravel_nothing {a : Ability} {k : Nat} {g : Guard} (hd : s.creature? ctx.target = some d)
    (h : (d.spellsAbove (ctx.facts.level.getD 0)).length ≤ k) : need rs s ctx { op := .unravel a k, guard := g } = none := by
  unfold need; repeat' split
  all_goals first
    | rfl
    | (rename_i h' _ _ _; simp_all [State.trial])

/-- Number `k` of them ends as a whole, with all that the same casting has put there, and no other. -/
theorem unravelled {k l : Nat} {f : EffectInstance} (hl : ctx.facts.level = some l) (hf : (d.spellsAbove l)[k]? = some f) :
    e ∈ (d.shed ((Deed.dispel (some k)).sheds ctx d)).effects ↔ e ∈ d.effects ∧ (e.kind.lingers = true ∨ e.together f = false) := by
  cases h : e.kind.lingers <;> simp [Creature.shed, Deed.sheds, hl, hf, h]

/-! ## A save that is made again for somebody else -/

/-- "If you or a creature within 30 feet of you fails a saving throw against an effect that applies the Charmed or Frightened condition":
nobody is asked about any other save. -/
theorem only_against {r : CreatureId} {spec : ReactionSpec} (h : eligible rs s ctx r spec = true) (ha : spec.against ≠ []) :
    ∃ d, s.creature? ctx.target = some d ∧ ∃ t ∈ spec.against, ctx.facts.stake.about d t = true := by
  have hu : s.unspoiled ctx r spec = true := by
    unfold eligible at h; split at h
    · simp only [Bool.and_eq_true] at h; exact h.1.1.1.1.1.2
    · cases h
  simp only [State.unspoiled, Bool.and_eq_true, Bool.or_eq_true, List.isEmpty_iff, ha, false_or, Option.any_eq_true, List.any_eq_true] at hu
  exact hu.2

/-- "The new roll has Advantage": two dice, the higher one counts, whatever the first roll was, and the old one is gone. After a save with
Disadvantage it is one die. -/
theorem made_again {t : Tested} {i : Instr} (hi : i.op = .recast) (ht : ctx.tested = some t) (a b : D20) :
    (rs.holds s ctx i.guard = true → (s.creature? ctx.source).isSome = true → s.lifeOf ctx.target ≠ .dead →
      need rs s ctx i = some (.d20 (if t.mode = .disadvantage then .normal else .advantage) {})) ∧
      (ctx.alter (.recast a (some b))).tested.map (·.face) = some (resolveRoll .advantage a b) ∧
      (ctx.alter (.recast a none)).tested.map (·.face) = some a ∧
      ∀ t', (ctx.alter (.recast a (some b))).tested = some t' → (ctx.alter (.recast a (some b))).saved = some t'.made := by
  refine ⟨fun hg hc hd => ?_, by simp [Ctx.alter, ht], by simp [Ctx.alter, ht, resolveRoll], fun t' h => ?_⟩
  · obtain ⟨c, hc⟩ := Option.isSome_iff_exists.mp hc
    cases hx : s.creature? ctx.target with
    | none => simp [State.lifeOf, hx] at hd
    | some d =>
      have hd : d.life ≠ .dead := by simpa [State.lifeOf, hx] using hd
      unfold need; rw [hc, hx]; dsimp only
      rw [ite_eq_right (by simp [hg, hd]), hi]
      simp [ht]
  · simp only [Ctx.alter, ht, Option.some.injEq] at h ⊢; rw [h]

/-! ## The margin, the mode of an escape, a Reaction on every turn -/

/-- "Failure by 5 or More." -/
theorem failed_by {n : Nat} {t : Tested} (ht : ctx.tested = some t) (hs : ctx.saved = some false) :
    rs.holds s ctx (.failedBy n) = true ↔ t.total + n ≤ t.dc := by
  simp [RuleSet.holds, ht, hs]

/-- "Ability checks made to escape this grapple have Disadvantage." -/
theorem escape_mode {x : CreatureId} {ends : Option ConditionTag} {m : Modes} {a : Ability} {k : Option Skill} (h : 0 < m.dis) :
    rs.testMode s ctx x d ends m (.check a k) ≠ .advantage := by
  have hd : ∀ l : List Modes, m.dis ≤ (l.foldr (· + ·) m).dis := by
    intro l
    induction l with
    | nil => exact Nat.le_refl _
    | cons b l ih => simp only [List.foldr_cons, Modes.add_dis]; omega
  have := hd ((rs.checks d k ends).map (·.modes))
  simp only [RuleSet.testMode, RuleSet.checkMode, Modes.resolve_eq, Modes.add_dis, Modes.add_adv]
  repeat' split
  all_goals first | omega | simp

/-- "It can take one Reaction on every turn of combat": it has one when any turn starts, and not more. -/
theorem reaction_every_turn {j : CreatureId} {p : Nat} (hn : s.nextTurn? = some p) (hc : s.creature? j = some c) (hr : c.reactive = true)
    (hd : s.passTurn.creature? j = some d) : d.budget.reactions = 1 := by
  rw [passTurn_creature? hn, hc] at hd; cases hd
  dsimp only; split
  · rfl
  · simp [Creature.renewed, hr]

/-- Whoever has none of that has its Reaction back only with a turn of its own. -/
theorem no_reaction_every_turn {j : CreatureId} {p : Nat} (hn : s.nextTurn? = some p) (hc : s.creature? j = some c) (hr : c.reactive = false)
    (hj : ¬ (j ∈ s.skipped p ∨ s.order[p]? = some j)) (hd : s.passTurn.creature? j = some d) : d.budget = c.budget := by
  rw [passTurn_creature? hn, hc] at hd; cases hd
  dsimp only; rw [ite_eq_right hj]; simp [Creature.renewed, hr]

/-- Neither more nor fewer targets than there are darts, rays or beams. -/
theorem as_many_as_darts {spec : ActionSpec} {fs : Facts} {ts : List CreatureId} {n : Nat} {x y : Bool}
    (ht : spec.targeting = .creatures n x y true) (h : spec.allows c fs ts = true) :
    ts.length = (((spec.tiers.filter (·.1 ≤ c.level)).getLast?).map (·.2)).getD n := by
  simp only [ActionSpec.allows, ActionSpec.exact, ht, Bool.and_eq_true, beq_iff_eq] at h
  exact h.1.1.1

/-- What a spell announces is announced to each target once, however many darts it gets, and before the first dart strikes. -/
theorem announced_once {spec : ActionSpec} {fs : Facts} {ts : List CreatureId} {a : CreatureId} (h : spec.shared = []) :
    actionFrames rs s a spec ts fs =
      (ts.eraseDups.flatMap fun t => spawn? rs s { source := a, target := t, facts := fs } (spec.announces.map .announced)) ++
        ts.map fun t => .proc { source := a, target := t, facts := fs } spec.body := by
  simp only [actionFrames, h]

/-- An effect of the spell counts whoever cast it and from what. -/
theorem under_iff {n : EffectId} : c.like (.under n) = true ↔ ∃ e ∈ c.effects, e.kind.name = n := by
  simp [Creature.like]

/-! ## What an invalid target looks like -/

/-- SRD "Invalid Targets": who is not valid is not told. If the spell does nothing to whoever makes the save, an invalid target looks
like one that has made it: after a success nothing that is left of the body asks for anything, and nothing of it happens. `hp`: Potent
Cantrip is such a thing, and then the spell does something after a success. -/
theorem looks_saved {rest : List Instr} (h : restsOnSave rest = true) (hs : ctx.saved = some true) (hp : ∀ c, rs.potent ctx c = false) :
    ∀ i ∈ rest, need rs s ctx i = none ∧ exec rs s ctx i = s := by
  intro i hi
  have hg : rs.holds s ctx i.guard = false := by
    have := List.all_eq_true.mp h i hi
    revert this; cases i.guard <;> simp [RuleSet.holds, hs]
  exact ⟨need_guarded hg fun c => by simp [RuleSet.grazes, hp c], by simp [exec, hg]⟩

theorem glimpse_iff {a t : CreatureId} {spec : ActionSpec} {fs : Facts} :
    (s.glimpse a spec fs t = some .saved ↔ s.invalid a spec fs t = true ∧ spec.sparing = true) ∧
      (s.glimpse a spec fs t = none ↔ s.invalid a spec fs t = false) := by
  unfold State.glimpse; cases s.invalid a spec fs t <;> cases spec.sparing <;> simp

end Dnd
