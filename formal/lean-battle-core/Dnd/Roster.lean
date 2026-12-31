import Dnd.Library

/-!
# Creatures that join and leave

Global theorems for every well-formed rule set. `roster_bounded` is in `Dnd.Run`.
-/

namespace Dnd

variable {rs : RuleSet} {s s' : State} {c d : Creature}

/-! ## The order -/

/-- Is `id` alive? -/
def State.up (s : State) (id : CreatureId) : Bool := s.lifeOf id == .alive

/-- Whoever has joined or left, each living creature has exactly one turn in the order, and
nobody else living is in it. -/
theorem living_order (h : s.Ready rs) :
    (s.order.filter s.up).Perm ((List.range s.roster.length).filter s.up) :=
  h.wf.order_perm.filter _

/-- Who joins gets the turn right after the current one, whoever else is in the order. -/
theorem join_acts_next (hwf : s.WF) (hl : c.life = .alive) :
    (s.join c).passTurn.actorId? = some s.roster.length := by
  have hlen : (s.order.take (s.turn + 1)).length = s.turn + 1 := by
    rw [List.length_take]; have := hwf.turn_lt; omega
  have hord : (s.join c).order[s.turn + 1]? = some s.roster.length := by
    unfold State.join; dsimp only
    rw [List.getElem?_append_right (by omega), hlen]; simp
  have hal : (s.join c).actsAt (s.turn + 1) = true :=
    State.actsAt_iff.mpr ⟨_, c, hord, s.join_new c, Creature.acts_of_alive hl⟩
  have hn : (s.join c).nextTurn? = some (s.turn + 1) := by
    have hlt := State.actsAt_lt hal
    cases h : (s.join c).nextTurn? with
    | none => rw [State.nextTurn?_eq_none.mp h] at hal; cases hal
    | some p =>
      have ht : (s.join c).turn = s.turn := rfl
      obtain ⟨hp, ⟨h₁, h₂⟩ | ⟨h₁, h₂, _⟩⟩ := State.nextTurn?_eq_some h
      · by_cases h : s.turn + 1 < p
        · rw [h₂ _ (by omega) h] at hal; cases hal
        · congr 1; omega
      · rw [h₂ _ (by omega)] at hal; cases hal
  rw [passTurn_actor hn, hord]

/-! ## Leaving -/

/-- A creature is here only as long as `t` concentrates: once that ends it is gone. -/
theorem bound_leaves {t j : CreatureId} {k : EffectId} (hj : j ≠ t) (hc : s.creature? j = some c)
    (hd : s.creature? t = some d) (hteam : d.team = c.team) (hb : c.bond = some k)
    (he : ∃ e ∈ c.effects, e.kind.id = k ∧ e.kind.concentration = true ∧ e.source = t) :
    (s.dropConcentration t).lifeOf j = .dead := by
  obtain ⟨e, he, hk, hcon, hs⟩ := he
  have : s.leaves t j c = true := by
    simp only [State.leaves, Creature.boundTo, hb, hd, Bool.and_eq_true, bne_iff_ne, Option.any_some,
      List.any_eq_true, beq_iff_eq]
    exact ⟨⟨hj, e, he, ⟨hk, hs⟩, hcon⟩, hteam⟩
  simp [State.lifeOf, State.dropConcentration_creature?, hc, this, Creature.vanish]

/-- So a summoned creature does not outlast its summoner: damage that brings the summoner down
takes it away in the same step, whatever else ends what binds it. -/
theorem summoner_down {t j : CreatureId} {k : EffectId} {n : Nat} {crit : Bool}
    (hj : j ≠ t)
    (hc : s.creature? j = some c) (hd : s.creature? t = some d) (hteam : d.team = c.team)
    (hb : c.bond = some k)
    (he : ∃ e ∈ c.effects, e.kind.id = k ∧ e.kind.concentration = true ∧ e.source = t)
    {drain : Nat} (hdown : (s.dealDamage t n crit drain).lifeOf t ≠ .alive) :
    (s.dealDamage t n crit drain).lifeOf j = .dead := by
  unfold State.dealDamage at hdown ⊢; dsimp only at hdown ⊢
  split
  · rename_i h; rw [ite_eq_left h] at hdown; exact absurd h hdown
  · have same : ∀ (m : State) i, (m.untether t true).lifeOf i = m.lifeOf i := fun m i => by
      simp only [State.lifeOf, State.untether, State.mapEffects_creature?, Option.map_map]; rfl
    rw [same]
    refine bound_leaves (c := c) (k := k) (d := (((d.wound n crit drain).jolt n).endOn .downed).fall t) hj
      ?_ ?_ (by
        rw [(Creature.fall_same t _).team]
        exact ((Creature.jolt_same n _).team.trans ((HpChange.damage n crit drain).team d)).trans hteam) hb he
    · simp only [State.updateCreature_ne _ _ _ hj, hc]
    · simp [hd]

/-- As long as a creature is dead it has no turn, does not react, unless to its own death, and no
operation asks about it, except for whoever may still answer the hit that killed it. -/
theorem dead_is_out (h : s.Ready rs) {j : CreatureId} (hc : s.creature? j = some c) (hl : c.life = .dead) :
    (s.winner = none → s.stack = [] → s.actorId? ≠ some j) ∧
      (∀ spec ctx rest, spec.posthumous = false → s.stack ≠ .offer j spec ctx :: rest) ∧
      ∀ ctx i, ctx.target = j → i.op.outlives = false → need rs s ctx i = none := by
  refine ⟨fun hw hs ha => ?_, fun spec ctx rest hpost hs => ?_, fun ctx i ht => need_dead (ht ▸ hc) hl⟩
  · have := (Commands.alive ⟨h, hw, hs, ha, hc⟩); rw [hl] at this; cases this
  · have := (offer_counterpart h hs).1 hpost
    simp [State.lifeOf, hc, hl] at this

/-- Does the operation bring a dead creature back? None of today does. The reviving operation of SRD
"Revivify" is the one that will set it, and with it `RuleSet.NeverRevives` is false for a rule set that
has the spell. -/
def Op.revives : Op → Bool
  | _ => false

/-- No rule brings the dead back. `by decide` for a concrete rule set. -/
def RuleSet.NeverRevives (rs : RuleSet) : Prop :=
  (∀ a ∈ rs.actions, ∀ i ∈ a.instructions, i.op.revives = false) ∧
  (∀ r ∈ rs.reactions, ∀ i ∈ r.body, i.op.revives = false)

instance (rs : RuleSet) : Decidable rs.NeverRevives := inferInstanceAs (Decidable (_ ∧ _))

private theorem dead_keeps : Keeps (fun _ op => op.revives = false) (fun c => c.life = .dead) where
  pay _ _ h := h
  hp x c h := (x.kin c).dead h
  endOn _ _ h := h
  drop _ _ _ h := h
  vanish _ _ := rfl
  transform x y c _ h := by unfold Creature.transform; split <;> exact h
  revert c h := (Creature.Fades.revert c).dead h
  engage _ _ _ h := h
  lose _ _ _ _ _ _ h := h
  shed _ _ _ _ _ _ h := h
  gain _ _ _ _ _ _ _ _ h := h
  effect _ _ _ _ _ _ _ _ h := h
  prone _ _ h := h

/-- Who has left or died stays away for good if no rule revives, and nothing that already waits on the
stack does: it never has a turn, never reacts, unless to its own death, and no operation asks about it, except
for whoever may still answer the hit that killed it. -/
theorem gone_for_good (hrs : rs.WF) (hno : rs.NeverRevives) (h : s.Ready rs)
    (hp : Pending rs (fun _ op => op.revives = false) s) {is : List Input} (hr : run rs s is = .ok s')
    {j : CreatureId} (hc : s.creature? j = some c) (hl : c.life = .dead) :
    s'.lifeOf j = .dead ∧ (s'.winner = none → s'.stack = [] → s'.actorId? ≠ some j) ∧
      (∀ spec ctx rest, spec.posthumous = false → s'.stack ≠ .offer j spec ctx :: rest) ∧
      ∀ ctx i, ctx.target = j → i.op.outlives = false → need rs s' ctx i = none := by
  obtain ⟨d, hd, _⟩ := (run_evolves hrs h hr).creature hc
  have hdl := (run_lasts hrs dead_keeps (fun r hr i hi _ => hno.2 r hr i hi)
    (fun hb hi => hb.life.trans hi) (fun a ha i hi _ => hno.1 a ha i hi) h hr hp
    (.inl (State.lt_of_creature hc)) (fun x hx => by cases hc.symm.trans hx; exact hl)) d hd
  exact ⟨by simp [State.lifeOf, hd, hdl], dead_is_out (run_ready hrs h hr) hd hdl⟩

/-- A summoned creature that has left stays away for good, whatever the rules can do. -/
theorem summoned_gone_for_good (hrs : rs.WF) (h : s.Ready rs) {is : List Input} (hr : run rs s is = .ok s')
    {j : CreatureId} (hc : s.creature? j = some c) (hb : c.bond.isSome = true) (hl : c.life = .dead) :
    s'.lifeOf j = .dead ∧ (s'.winner = none → s'.stack = [] → s'.actorId? ≠ some j) ∧
      (∀ spec ctx rest, spec.posthumous = false → s'.stack ≠ .offer j spec ctx :: rest) ∧
      ∀ ctx i, ctx.target = j → i.op.outlives = false → need rs s' ctx i = none := by
  obtain ⟨d, hd, hev⟩ := (run_evolves hrs h hr).creature hc
  have hdl := hev.gone hb hl
  exact ⟨by simp [State.lifeOf, hd, hdl], dead_is_out (run_ready hrs h hr) hd hdl⟩

/-! ## Joining -/

/-- What the operation does: one more creature, of the summoner's team, that has the bond from
the summoner, and no budget before its first turn. Everybody else is as before. -/
theorem summon_adds {x : CreatureId} {sheet : Creature} {k : EffectKind} (hc : s.creature? x = some c)
    (hl : c.life = .alive) :
    ∃ d, (s.summon x sheet k).creature? s.roster.length = some d ∧ d.team = c.team ∧
      d.life = sheet.life ∧ d.hp = sheet.hp ∧ d.budget = {} ∧ d.bond = some k.id ∧
      (∀ e, e ∈ d.effects ↔ e = { kind := k, source := x, turnsLeft := k.expiry.turns }) ∧
      (s.summon x sheet k).roster.length = s.roster.length + 1 ∧
      ∀ j, j < s.roster.length → (s.summon x sheet k).creature? j = s.creature? j := by
  have : s.summon x sheet k = s.join (sheet.arrive c.team x k) := by simp [State.summon, hc, hl]
  rw [this]
  exact ⟨_, s.join_new _, rfl, rfl, rfl, rfl, rfl, by simp [Creature.arrive], by simp [State.join],
    fun j => s.join_creature? _⟩

/-- A creature that is down summons nobody. -/
theorem summon_down {x : CreatureId} {sheet : Creature} {k : EffectKind}
    (hl : s.lifeOf x ≠ .alive) : s.summon x sheet k = s := by
  unfold State.summon; split
  · rename_i c hc; rw [ite_eq_right (by simpa [State.lifeOf, hc] using hl)]
  · rfl

end Dnd
