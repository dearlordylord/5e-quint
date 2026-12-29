import Dnd.Module

/-! # Concentration -/

namespace Dnd.Concentration

/-- SRD "Concentration", "Damage": a creature that takes damage must succeed on a
Constitution save to maintain Concentration, DC 10 or half the damage taken, at
most 30. The other two ways to lose it are in the interpreter: dropping to 0 Hit
Points, and an action with `concentration := true`. -/
def save : ReactionSpec where
  id := ⟨110⟩
  magic := .mundane
  trigger := .damaged
  role := .target
  requires := [.concentrating]
  aim := .self
  forced := true
  body :=
    [{ op := .saveRoll .con .concentration },
     { op := .endConcentration .target, guard := .notSaved }]

/-! Test data, not SRD content: a spell on up to two creatures, whose attackers
have Disadvantage, and sheets on which the numbers of the rule show. -/

def testFeature : Feature := ⟨111⟩

def testWard : EffectKind where
  id := ⟨111⟩
  contribution := { defenseModes := { dis := 1 } }
  expiry := .startOfSource 10
  concentration := true

def castTestWard : ActionSpec where
  id := ⟨111⟩
  magic := .mundane
  requires := [.hasFeature testFeature]
  cost := { budget := { actions := 1 } }
  targeting := .creatures 2
  concentration := true
  body := [{ op := .applyEffect testWard .target }]

def module : Module where
  rules := { actions := [castTestWard], reactions := [save], effects := [testWard] }
  verbs := [("test-ward", .action castTestWard.id)]
  grants :=
    [("test-ward", Creature.learn testFeature),
     ("test-resist-slashing", fun c => { c with resistances := .slashing :: c.resistances }),
     ("test-humanoid", fun c => { c with type := .humanoid }),
     ("test-temp-hp-60", (gainTempHp · 60)),
     ("test-weapon-10d6", fun c => { c with weapon := { c.weapon with diceCount := 10 } })]

/-! ## Lemmas about the interpreter -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {t : CreatureId} {c d : Creature}

theorem concentrates_iff : s.concentrates t = true ↔
    ∃ j x, s.creature? j = some x ∧ ∃ e ∈ x.effects, e.kind.concentration = true ∧ e.source = t := by
  simp only [State.concentrates, List.any_eq_true, Bool.and_eq_true, beq_iff_eq, State.creature?,
    List.mem_iff_getElem?]
  exact ⟨fun ⟨x, ⟨j, hj⟩, h⟩ => ⟨j, x, hj, h⟩, fun ⟨j, x, hj, h⟩ => ⟨x, ⟨j, hj⟩, h⟩⟩

theorem not_concentrates_drop : (s.dropConcentration t).concentrates t = false := by
  rw [← Bool.not_eq_true, concentrates_iff]
  rintro ⟨j, x, hx, e, he, hk, hs⟩
  exact dropConcentration_clears hx e he hk hs

theorem dealDamage_alive {n : Nat} {crit : Bool} (hd : s.creature? t = some d)
    (halive : (d.hurt n crit).life = .alive) : s.dealDamage t n crit =
      (s.updateCreature t (·.hurt n crit)).updateCreature t (Creature.jolt n) := by
  unfold State.dealDamage; dsimp only
  simp only [Creature.wound, Creature.drain_zero]
  rw [ite_eq_left]
  simp only [State.lifeOf, State.updateCreature_self, hd, Option.map_some, Option.getD_some]
  exact ((d.hurt n crit).jolt_same n).life.trans halive

/-- Damage that leaves the creature alive does not itself touch what it
concentrates on, unless an effect on it says that damage ends it. -/
theorem concentrates_dealDamage {n : Nat} {crit : Bool} (hd : s.creature? t = some d)
    (halive : (d.hurt n crit).life = .alive)
    (hkeep : ∀ e ∈ d.effects, e.kind.concentration = true → e.source = t →
      .damaged ∉ e.kind.endsOn) :
    (s.dealDamage t n crit).concentrates t = s.concentrates t := by
  rw [dealDamage_alive hd halive, Bool.eq_iff_iff, concentrates_iff, concentrates_iff]
  constructor
  · rintro ⟨j, x, hx, e, he, h⟩
    obtain ⟨y, hy, h₂⟩ := State.updateCreature_back hx
    obtain ⟨z, hz, h₁⟩ := State.updateCreature_back hy
    refine ⟨j, z, hz, e, ?_, h⟩
    rcases h₁ with ⟨_, rfl⟩ | ⟨_, rfl⟩ <;> rcases h₂ with ⟨_, rfl⟩ | ⟨_, rfl⟩ <;>
      simp_all [Creature.jolt, Creature.endOn] <;> split at he <;> simp_all
  · rintro ⟨j, x, hx, e, he, h⟩
    by_cases hj : j = t
    · subst hj
      cases hd.symm.trans hx
      refine ⟨j, _, State.updateCreature_read (State.updateCreature_read hd _) _, e, ?_, h⟩
      unfold Creature.jolt; split
      · simpa using he
      · simpa [Creature.endOn, he] using hkeep e he h.1 h.2
    · exact ⟨j, x, by simpa [hj] using hx, e, he, h⟩

/-! ## When the save is demanded -/

/-- The save of `t` for `m` damage, waiting on the stack. -/
def pending (t : CreatureId) (m : Nat) (fs : Facts := {}) : Frame :=
  .proc { source := t, target := t, damage := m, facts := { fs.places with answers := some .damaged } } save.body

/-- The state after the dice `ns` of a blow, the new registers and the trigger. -/
abbrev blow (rs : RuleSet) (s : State) (ctx : Ctx) (ps : List Packet) (half : Bool) (g : Guard)
    (ns : List Nat) : State × Ctx × Option Trigger :=
  resolve rs s ctx { op := .damage ps half, guard := g } (.dice ns)

/-- The frames that a damage operation puts on top of itself. -/
abbrev demands (rs : RuleSet) (r : State × Ctx × Option Trigger) : List Frame :=
  spawn? rs r.1 r.2.1 r.2.2

variable {ps : List Packet} {half : Bool} {g : Guard} {ns : List Nat} {m : Nat}

/-- Exactly the creature that took damage saves, once for all packets of the blow, if it is
still alive and concentrating. `honly` says that no other rule repeats this body. -/
theorem demanded_iff (hmem : save ∈ rs.reactions)
    (honly : ∀ x ∈ rs.reactions, x.body = save.body → x = save)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hq : ∀ p ∈ rs.packets ctx c d ps, p.drains = false) (hp : rs.potent ctx c = false) (hm : g ≠ .miss) (hb : rs.Unwarded s) :
    let taken := rs.taken s ctx c d ps half ns
    let r := blow rs s ctx ps half g ns
    pending t m ctx.facts ∈ demands rs r ↔ t = ctx.target ∧ m = taken ∧ 0 < taken ∧
      (d.hurt taken (rs.critFactor s ctx = 2)).life = .alive ∧ r.1.concentrates t = true := by
  intro taken r
  let crit : Bool := rs.critFactor s ctx = 2
  let ctx' : Ctx := { ctx with
    damage := taken, types := felt (rs.placed s ctx.facts ctx.target d) (rs.blow s ctx c d ps ns) (rs.halves ctx d half), soaked := if rs.spares ctx d half then 0 else rs.soak d (rs.blow s ctx c d ps ns) (rs.halves ctx d half), pending := none
    attack := ctx.attack.map ({ · with struck := true }) }
  have hr : r = (s.dealDamage ctx.target taken crit, ctx',
      if taken = 0 then none
      else some (if s.lifeOf ctx.target = .alive ∧ (s.dealDamage ctx.target taken crit).lifeOf ctx.target ≠ .alive
        then .dropped else .damaged)) := by
    simp only [r, resolve_damage hc hd hp hm hb, drained_none _ _ hq]; rfl
  rw [hr]
  -- Whoever drops has been damaged as well, and no answer to dropping looks like this save.
  have fires : ∀ (m' : State) (x : Ctx) (u : Trigger), u = .damaged ∨ u = .dropped →
      (pending t m ctx.facts ∈ spawn? rs m' x (some u) ↔ pending t m ctx.facts ∈ spawn rs m' x .damaged) := by
    rintro m' x u (rfl | rfl)
    · simp [spawn?]
    · simp only [spawn?, Option.elim, ite_true, List.mem_append, or_iff_left_iff_imp]
      intro h
      obtain ⟨r', _, y, hy, ht, _, ⟨_, hf⟩ | ⟨_, hf⟩⟩ := mem_spawn_iff.mp h
      · have hf := (consequences_about hf rfl).symm
        have hf : reaction m' x r' y x.facts.places = pending t m ctx.facts := by
          unfold consequence at hf; split at hf
          · cases hf
          · exact hf
        have : y.body = save.body := by simp only [reaction, pending, Frame.proc.injEq] at hf; exact hf.2
        cases honly y hy this; cases ht
      · cases hf
  have hch := s.dealDamage_changed ctx.target taken crit
  obtain ⟨d', hd', hb⟩ := State.Drops.self hch (State.updateCreature_read hd _)
  obtain ⟨c₀, hc₀, _⟩ := State.updateCreature_cases hc ctx.target
    fun x => (HpChange.damage taken crit 0).apply x
  obtain ⟨c', hc', _⟩ := State.Drops.creature hch hc₀
  have hlife : d'.life = (d.hurt taken crit).life := by
    rw [hb.life]; simp only [HpChange.apply, Creature.wound, Creature.drain_zero]
  by_cases h0 : taken = 0
  · simp only [demands, h0, ite_true, spawn?, Option.elim_none, List.not_mem_nil, false_iff]
    omega
  · rw [ite_eq_right h0]
    refine Iff.trans (fires (s.dealDamage ctx.target taken crit) ctx' _ (by split <;> simp)) ?_
    rw [mem_spawn_iff]
    constructor
    · rintro ⟨r', _, x, hx, _, he, ⟨_, hf⟩ | ⟨_, hf⟩⟩
      · have hf := (consequences_about hf rfl).symm
        have hf : reaction (s.dealDamage ctx.target taken crit) ctx' r' x ctx'.facts.places = pending t m ctx.facts := by
          unfold consequence at hf; split at hf
          · cases hf
          · exact hf
        simp only [reaction, pending, Frame.proc.injEq, Ctx.mk.injEq] at hf
        obtain ⟨⟨rfl, _, _, _, _, _, rfl, _, _, _, _⟩, hbody⟩ := hf
        cases honly x hx hbody
        obtain ⟨y, hy⟩ : ∃ y, (s.dealDamage ctx.target taken crit).creature? r' = some y := by
          unfold eligible at he; split at he
          · exact ⟨_, ‹_›⟩
          · cases he
        have h := (mayReact_iff (rs := rs) (ctx := ctx') hy hc').mp he
        have : r' = ctx.target := by simpa [State.inRole, save] using h.role
        subst this
        cases hd'.symm.trans hy
        have hcon := h.requires .concentrating (by simp [save])
        have halive : d'.life = .alive := by
          by_cases halive : d'.life = .alive
          · exact halive
          · have hdown : (s.dealDamage ctx.target taken crit).lifeOf ctx.target ≠ .alive := by
              simpa [State.lifeOf, hd'] using halive
            obtain ⟨j, x, hx, e, he, hk, hs⟩ := concentrates_iff.mp hcon
            exact False.elim (damage_drops_concentration hdown hx e he hk hs)
        exact ⟨rfl, rfl, by omega, hlife ▸ halive, hcon⟩
      · cases hf
    · rintro ⟨rfl, rfl, _, hl, hcon⟩
      refine ⟨ctx.target, State.mem_responders.mpr (State.lt_of_creature hd'), save, hmem, rfl, ?_,
        .inl ⟨rfl, by rw [one_consequence (.inl rfl)]; exact List.mem_singleton.mpr rfl⟩⟩
      exact (mayReact_iff (rs := rs) (ctx := ctx') hd' hc').mpr
        { lifeAllowed := by simp [ReactionSpec.allowsResponderLife, save, hlife.trans hl], role := by simp [State.inRole, save, ctx'], pays := .inl rfl
          requires := by simpa [save, State.meets] using hcon }

/-- The rule in SRD terms: a living creature saves for a blow exactly when it is
concentrating, the damage after Resistance is above 0, and it does not drop to 0
Hit Points. In another shape its own Hit Points count too. Damage that Temporary Hit Points absorb counts as taken.
`hkeep`: no concentration effect on it is one that damage ends anyway. -/
theorem demanded_exactly (hmem : save ∈ rs.reactions)
    (honly : ∀ x ∈ rs.reactions, x.body = save.body → x = save)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hw : d.WF) (hl : d.life = .alive)
    (hkeep : ∀ e ∈ d.effects, e.kind.concentration = true → e.source = ctx.target →
      .damaged ∉ e.kind.endsOn)
    (hq : ∀ p ∈ rs.packets ctx c d ps, p.drains = false) (hp : rs.potent ctx c = false) (hm : g ≠ .miss) (hb : rs.Unwarded s) :
    let taken := rs.taken s ctx c d ps half ns
    pending ctx.target taken ctx.facts ∈ demands rs (blow rs s ctx ps half g ns) ↔
      0 < taken ∧ taken < d.pool ∧ s.concentrates ctx.target = true := by
  intro taken
  refine (demanded_iff hmem honly hc hd hq hp hm hb).trans ?_
  rw [Creature.hurt_alive_iff hw hl]
  have key : taken < d.pool →
      (blow rs s ctx ps half g ns).1.concentrates ctx.target =
        s.concentrates ctx.target := fun h => by
    simp only [blow, resolve_damage hc hd hp hm hb, drained_none _ _ hq, State.takes]
    exact concentrates_dealDamage hd ((Creature.hurt_alive_iff hw hl ..).mpr h) hkeep
  exact ⟨fun ⟨_, _, h, h', h''⟩ => ⟨h, h', key h' ▸ h''⟩,
    fun ⟨h, h', h''⟩ => ⟨rfl, rfl, h, h', key h' ▸ h''⟩⟩

/-! ## The save itself -/

/-- It is an ordinary Constitution save: every Advantage, Disadvantage and extra
die in effect on the creature applies. -/
theorem save_need {fs : Facts} (hc : s.creature? t = some c) (hl : c.life ≠ .dead) :
    (pending t m fs).need rs s =
      some (.d20 (rs.saveMode c .con false (rs.auraSaveModes s fs.places t .con)) (rs.contribution c).saveDice) := by
  exact need_save hc hc rfl hl

/-- The DC for `m` damage. -/
def dc (m : Nat) : Nat := if m < 22 then 10 else if m < 60 then m / 2 else 30

/-- The DC is 10 or half the damage, whichever is higher, at most 30. -/
theorem dc_eq (m : Nat) : dc m = min 30 (max 10 (m / 2)) := by unfold dc; grind

/-! ## Several packets, and no chain reactions -/

/-! ## Another concentration effect -/

end Dnd.Concentration
