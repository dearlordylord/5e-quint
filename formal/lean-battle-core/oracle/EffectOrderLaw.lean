import oracle.ReactiveArmorLaw

namespace Dnd.EffectOrderLaw

/-- A bounded authoring contract for independent plain AC effects. Existing
benefits and passive eligibility cannot depend on the arriving effects. -/
structure Independent (rs : RuleSet) (c : Creature) (k l : EffectKind) : Prop where
  leftFresh : c.Fresh k
  rightFresh : c.Fresh l
  differentId : k.id ≠ l.id
  differentName : k.name ≠ l.name
  leftImmunities : k.conditionImmunities = []
  rightImmunities : l.conditionImmunities = []
  leftFixed : k.contributionRequires = []
  rightFixed : l.contributionRequires = []
  oldFixed : ∀ e ∈ c.effects, e.kind.contributionRequires = []
  staticPassives : ∀ p ∈ rs.passives, p.whilst = []
  plain : c.plainArmor
  leftPlain : k.armorBase = none ∧ k.armorFloor = none
  rightPlain : l.armorBase = none ∧ l.armorFloor = none

theorem fresh_after {c : Creature} {k l : EffectKind} {x t : CreatureId}
    (hk : c.Fresh k) (hl : c.Fresh l) (hid : k.id ≠ l.id)
    (hn : k.name ≠ l.name) : (c.gainEffect k x t).Fresh l := by
  have he := (Creature.Fresh.leads (x := x) (t := t) hk.id hk.name).1
  constructor
  · intro e hm
    rw [he] at hm
    rcases List.mem_cons.mp hm with rfl | hm
    · exact hid
    · exact hl.id e hm
  · intro e hm
    rw [he] at hm
    rcases List.mem_cons.mp hm with rfl | hm
    · exact hn
    · exact hl.name e hm
  · intro e hm
    rw [he] at hm
    rcases List.mem_cons.mp hm with rfl | hm
    · simp [newcomer, hk.itself]
    · exact hl.alone e hm
  · exact hl.itself

theorem fixed_after {c : Creature} {k : EffectKind} {x t : CreatureId}
    (hk : k.contributionRequires = [])
    (hc : ∀ e ∈ c.effects, e.kind.contributionRequires = []) :
    ∀ e ∈ (c.gainEffect k x t).effects, e.kind.contributionRequires = [] := by
  intro e he
  simp only [Creature.gainEffect, List.mem_cons, List.mem_filter] at he
  rcases he with rfl | he
  · exact hk
  · exact hc e he.1

theorem plain_after {c : Creature} {k : EffectKind} {x t : CreatureId}
    (hc : c.plainArmor) (hk : k.armorBase = none ∧ k.armorFloor = none) :
    (c.gainEffect k x t).plainArmor := by
  intro e he
  simp only [Creature.gainEffect, List.mem_cons, List.mem_filter] at he
  rcases he with rfl | he
  · exact hk
  · exact hc e he.1

theorem static_passives_after {rs : RuleSet} {c : Creature} {k : EffectKind}
    {x t : CreatureId} (hp : ∀ p ∈ rs.passives, p.whilst = []) :
    rs.passivesOf (c.gainEffect k x t) = rs.passivesOf c := by
  unfold RuleSet.passivesOf
  apply List.filter_congr
  intro p hm
  simp only [hp p hm, List.all_nil, and_true]
  rfl

/-- Both newcomers count in either order, and every old effect keeps its
selection. The effect lists themselves retain their application order. -/
theorem independent_selection {rs : RuleSet} {c : Creature} {k l : EffectKind}
    (h : Independent rs c k l) (x t y u : CreatureId) :
    let a := c.gainEffect k x t
    let b := c.gainEffect l y u
    let ab := a.gainEffect l y u
    let ba := b.gainEffect k x t
    ab.effects = newcomer l y u :: newcomer k x t :: c.effects ∧
    ba.effects = newcomer k x t :: newcomer l y u :: c.effects ∧
    ab.heeds (newcomer k x t) = true ∧ ab.heeds (newcomer l y u) = true ∧
    ba.heeds (newcomer k x t) = true ∧ ba.heeds (newcomer l y u) = true ∧
    ∀ e ∈ c.effects, ab.heeds e = c.heeds e ∧ ba.heeds e = c.heeds e := by
  have hk := h.leftFresh
  have hl := h.rightFresh
  obtain ⟨ha, _, _⟩ := Creature.Fresh.leads (x := x) (t := t) hk.id hk.name
  obtain ⟨hb, _, _⟩ := Creature.Fresh.leads (x := y) (t := u) hl.id hl.name
  have hla := fresh_after (x := x) (t := t) hk hl h.differentId h.differentName
  have hkb := fresh_after (x := y) (t := u) hl hk (Ne.symm h.differentId) (Ne.symm h.differentName)
  obtain ⟨hab, _, _⟩ := Creature.Fresh.leads (x := y) (t := u) hla.id hla.name
  obtain ⟨hba, _, _⟩ := Creature.Fresh.leads (x := x) (t := t) hkb.id hkb.name
  have sa := heeds_cons ha hk.name hk.alone hk.itself
  have sb := heeds_cons hb hl.name hl.alone hl.itself
  have sab := heeds_cons hab hla.name hla.alone hla.itself
  have sba := heeds_cons hba hkb.name hkb.alone hkb.itself
  dsimp only
  refine ⟨by rw [hab, ha], by rw [hba, hb], ?_, sab.1, sba.1, ?_, ?_⟩
  · exact (sab.2 _ (by rw [ha]; exact List.mem_cons_self)).trans sa.1
  · exact (sba.2 _ (by rw [hb]; exact List.mem_cons_self)).trans sb.1
  · intro e he
    exact ⟨(sab.2 e (by rw [ha]; exact List.mem_cons_of_mem _ he)).trans (sa.2 e he),
      (sba.2 e (by rw [hb]; exact List.mem_cons_of_mem _ he)).trans (sb.2 e he)⟩

theorem ac_after_two {rs : RuleSet} {c : Creature} {k l : EffectKind}
    (h : Independent rs c k l) (x t y u : CreatureId) :
    rs.ac ((c.gainEffect k x t).gainEffect l y u) =
      rs.ac c + k.contribution.acBonus + l.contribution.acBonus := by
  have hla := fresh_after (x := x) (t := t) h.leftFresh h.rightFresh h.differentId h.differentName
  have hf := fixed_after (x := x) (t := t) h.leftFixed h.oldFixed
  have ha := ac_gainEffect (rs := rs) (x := x) (t := t) h.leftFresh h.leftImmunities
    (static_passives_after h.staticPassives)
    (fun e he => by rw [EffectKind.ownContribution_always _ _ (h.oldFixed e he),
      EffectKind.ownContribution_always _ _ (h.oldFixed e he)]) h.plain h.leftPlain
  have hab := ac_gainEffect (rs := rs) (x := y) (t := u) hla h.rightImmunities
    (static_passives_after h.staticPassives)
    (fun e he => by rw [EffectKind.ownContribution_always _ _ (hf e he),
      EffectKind.ownContribution_always _ _ (hf e he)])
    (plain_after h.plain h.leftPlain) h.rightPlain
  rw [hab, ha, EffectKind.ownContribution_always _ _ h.leftFixed,
    EffectKind.ownContribution_always _ _ h.rightFixed]

theorem Independent.swap {rs : RuleSet} {c : Creature} {k l : EffectKind}
    (h : Independent rs c k l) : Independent rs c l k :=
  ⟨h.rightFresh, h.leftFresh, Ne.symm h.differentId, Ne.symm h.differentName,
    h.rightImmunities, h.leftImmunities, h.rightFixed, h.leftFixed, h.oldFixed,
    h.staticPassives, h.plain, h.rightPlain, h.leftPlain⟩

/-- Effective AC is derived from application and selection, including negative
bonuses. Equal final AC is a conclusion rather than an author-supplied fact. -/
theorem independent_ac_orders {rs : RuleSet} {c : Creature} {k l : EffectKind}
    (h : Independent rs c k l) (x t y u : CreatureId) :
    rs.ac ((c.gainEffect k x t).gainEffect l y u) =
      rs.ac c + k.contribution.acBonus + l.contribution.acBonus ∧
    rs.ac ((c.gainEffect l y u).gainEffect k x t) =
      rs.ac c + k.contribution.acBonus + l.contribution.acBonus := by
  refine ⟨ac_after_two h x t y u, ?_⟩
  rw [ac_after_two h.swap y u x t]
  omega

/-- No creature supplies an aura in this bounded observation. -/
def Auraless (rs : RuleSet) (s : State) : Prop :=
  ∀ b o, s.creature? b = some o → rs.aurasOf o = []

theorem auraless_ac {rs : RuleSet} {s : State} (h : Auraless rs s)
    (fs : Facts) (x : CreatureId) : rs.auraAc s fs x = 0 := by
  have ha : rs.auras s fs x = [] := by
    unfold RuleSet.auras
    apply List.flatMap_eq_nil_iff.mpr
    intro b _
    cases ho : s.creature? b with
    | none => simp
    | some o => simp [h b o ho]
  simp [RuleSet.auraAc, ha, bestOfEach]

/-- Apply both effects without observing the intermediate creature. Whether
Basic weapon damage is owed follows from their derived AC. The actual dice
groups and state are retained separately for each order. -/
theorem independent_damage_frontiers {rs : RuleSet} {paid c : Creature}
    {k l : EffectKind} {s₁ s₂ : State} {ctx : Ctx} {r : AttackRecord}
    (h : Independent rs paid k l) (x t y u : CreatureId)
    (hr : ctx.attack = some r)
    (hc₁ : s₁.creature? ctx.source = some c) (hc₂ : s₂.creature? ctx.source = some c)
    (hd₁ : s₁.creature? ctx.target = some ((paid.gainEffect k x t).gainEffect l y u))
    (hd₂ : s₂.creature? ctx.target = some ((paid.gainEffect l y u).gainEffect k x t))
    (ht : paid.life ≠ .dead) (ha₁ : Auraless rs s₁) (ha₂ : Auraless rs s₂)
    (hw : r.weapon.isSome = true) (hsure : r.sure = false) (hstray : r.stray = false)
    (hlo : r.face.val ≠ 1) (hhi : r.face.val ≠ 20) (hp : rs.potent ctx c = false) :
    let reaches := rs.ac paid + k.contribution.acBonus + l.contribution.acBonus +
      ctx.facts.cover ctx.target ≤ (r.face.val : Int) + r.bonus
    Frame.need rs s₁ (.proc ctx (Basic.weaponHit.drop 1)) =
      (if reaches then some (.dice (rs.groups s₁ ctx c
        ((paid.gainEffect k x t).gainEffect l y u) [.weapon])) else none) ∧
    Frame.need rs s₂ (.proc ctx (Basic.weaponHit.drop 1)) =
      (if reaches then some (.dice (rs.groups s₂ ctx c
        ((paid.gainEffect l y u).gainEffect k x t) [.weapon])) else none) ∧
    runAuto rs ctx (Basic.weaponHit.drop 1) s₁ =
      (if reaches then (s₁, ctx, Basic.weaponHit.drop 1) else (s₁, ctx, [])) ∧
    runAuto rs ctx (Basic.weaponHit.drop 1) s₂ =
      (if reaches then (s₂, ctx, Basic.weaponHit.drop 1) else (s₂, ctx, [])) ∧
    (Frame.need rs s₁ (.proc ctx (Basic.weaponHit.drop 1))).isSome =
      (Frame.need rs s₂ (.proc ctx (Basic.weaponHit.drop 1))).isSome ∧
    (runAuto rs ctx (Basic.weaponHit.drop 1) s₁).2.2 =
      (runAuto rs ctx (Basic.weaponHit.drop 1) s₂).2.2 := by
  obtain ⟨hac₁, hac₂⟩ := independent_ac_orders h x t y u
  have hf₁ := ReactiveArmorLaw.basic_damage_frontier hr hc₁ hd₁
    (by exact ht) hw hsure hstray hlo hhi hp
  have hf₂ := ReactiveArmorLaw.basic_damage_frontier hr hc₂ hd₂
    (by exact ht) hw hsure hstray hlo hhi hp
  dsimp only at hf₁ hf₂ ⊢
  rw [hac₁, auraless_ac ha₁, Int.add_zero] at hf₁
  rw [hac₂, auraless_ac ha₂, Int.add_zero] at hf₂
  refine ⟨hf₁.1, hf₂.1, hf₁.2, hf₂.2, ?_, ?_⟩
  · rw [hf₁.1, hf₂.1]
    split <;> rfl
  · rw [hf₁.2, hf₂.2]
    split <;> rfl

#print axioms independent_selection
#print axioms independent_ac_orders
#print axioms independent_damage_frontiers

end Dnd.EffectOrderLaw
