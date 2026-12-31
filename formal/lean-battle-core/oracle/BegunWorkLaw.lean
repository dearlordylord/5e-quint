import Dnd.Laws
import Dnd.Zones

namespace Dnd.BegunWorkLaw

/-- A failed save commits its result before the answers to that failure run.
It has not yet rolled the following damage and does not alter the pool, facts,
or identities that the retained procedure uses. -/
theorem failed_save_commits {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} {a : Ability} {dc : DcSource} {first : D20}
    {second : Option D20} {extra : Int}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hf : rs.saves d a (dc.eval c ctx.damage) first second
      (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
      ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a) = false) :
    let result := resolve rs s ctx { op := .saveRoll a dc } (.d20 first second extra)
    result.2.2 = some .saveFailed ∧ result.2.1.saved = some false ∧
      result.2.1.pool = ctx.pool ∧ result.2.1.facts = ctx.facts ∧
      result.2.1.source = ctx.source ∧ result.2.1.target = ctx.target := by
  simp [resolve, hc, hd, hf]

/-- Losing Concentration removes its effects, rather than deleting the creature
or repaying its cost. A target that was not summoned by the lost effect stays.
No condition on the source's life is needed. -/
theorem loss_keeps_participants {s : State} {ctx : Ctx} {c d : Creature}
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hs : s.leaves ctx.source ctx.target d = false) :
    (s.dropConcentration ctx.source).creature? ctx.source =
      some { c with effects := s.release ctx.source c.effects } ∧
    (s.dropConcentration ctx.source).creature? ctx.target =
      some { d with effects := s.release ctx.source d.effects } ∧
    (s.dropConcentration ctx.source).stack = s.stack := by
  refine ⟨?_, ?_, rfl⟩
  · rw [State.dropConcentration_self, hc]; rfl
  · rw [State.dropConcentration_creature?, hd]; simp [hs]

/-- A pending damage roll belongs to the already begun save procedure. Its
source can lose the area, or be down, without suppressing that roll. The target
must still be present and not dead; this does not license a new attack or move.
The groups are derived from the state after the loss, not frozen beforehand. -/
theorem loss_keeps_damage_question {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} (packets : List Packet) (half : Bool) (rest : List Frame)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hs : s.leaves ctx.source ctx.target d = false) (hl : d.life ≠ .dead) :
    let ended := s.dropConcentration ctx.source
    let caster := { c with effects := s.release ctx.source c.effects }
    let target := { d with effects := s.release ctx.source d.effects }
    let i : Instr := { op := .damage packets half }
    need rs ended ctx i = some (.dice (rs.groups ended (rs.struckBy ended ctx caster i)
      caster target packets)) ∧
    unwind rs (.proc ctx [i] :: rest) ended =
      { ended with stack := .proc ctx [i] :: rest } := by
  have ⟨hc', hd', _⟩ := loss_keeps_participants hc hd hs
  have hn : (need rs (s.dropConcentration ctx.source) ctx
      { op := .damage packets half }).isSome = true := by
    simp [need, hc', hd', RuleSet.holds, hl]
  refine ⟨?_, unwind_hole (f := .proc ctx [{ op := .damage packets half }]) hn⟩
  simp [need, hc', hd', RuleSet.holds, hl]

/-- An area that cannot start another save can still owe this save's immediate
damage. This says nothing about later instructions that create a new effect. -/
theorem ended_area_still_owes_damage {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} {z : Zone} {id : Nat} {trigger : Trigger} {fact : Fact}
    (packets : List Packet) (half : Bool) (rest : List Frame)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hs : s.leaves ctx.source ctx.target d = false) (hl : d.life ≠ .dead)
    (hz : z.effect.concentration = true)
    (ho : ∀ e ∈ c.effects, e.kind.id = z.effect.id →
      e.kind = z.effect ∧ e.source = ctx.source) :
    eligible rs (s.dropConcentration ctx.source) ctx ctx.source (z.at_ id trigger fact) = false ∧
    (Frame.need rs (s.dropConcentration ctx.source)
      (.proc ctx [{ op := .damage packets half }])).isSome = true ∧
    unwind rs (.proc ctx [{ op := .damage packets half }] :: rest)
      (s.dropConcentration ctx.source) =
      { s.dropConcentration ctx.source with
        stack := .proc ctx [{ op := .damage packets half }] :: rest } := by
  have ⟨hn, hu⟩ := loss_keeps_damage_question (rs := rs) packets half rest hc hd hs hl
  exact ⟨zone_ends hz ho hc, by simp [Frame.need, hn], hu⟩

/-- The shared-roll counterpart owes a zero-dice landing step after a failed
save. Removing the source effect preserves that step as well. -/
theorem loss_keeps_landing_question {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} (half : Bool) (rest : List Frame)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hs : s.leaves ctx.source ctx.target d = false) (hl : d.life ≠ .dead) :
    need rs (s.dropConcentration ctx.source) ctx { op := .land half } = some (.dice []) ∧
    unwind rs (.proc ctx [{ op := .land half }] :: rest) (s.dropConcentration ctx.source) =
      { s.dropConcentration ctx.source with stack := .proc ctx [{ op := .land half }] :: rest } := by
  have ⟨hc', hd', _⟩ := loss_keeps_participants hc hd hs
  have hn : need rs (s.dropConcentration ctx.source) ctx { op := .land half } = some (.dice []) := by
    simp [need, hc', hd', RuleSet.holds, hl]
  exact ⟨hn, unwind_hole (f := .proc ctx [{ op := .land half }]) (by simp [Frame.need, hn])⟩

/-- Losing an area prevents its next trigger without cancelling the immediate
landing that its already failed save has committed. Later instructions may
still create an effect; the claim stops at this retained landing step. -/
theorem ended_area_still_owes_landing {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} {z : Zone} {id : Nat} {trigger : Trigger} {fact : Fact}
    (half : Bool) (rest : List Frame)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hs : s.leaves ctx.source ctx.target d = false) (hl : d.life ≠ .dead)
    (hz : z.effect.concentration = true)
    (ho : ∀ e ∈ c.effects, e.kind.id = z.effect.id →
      e.kind = z.effect ∧ e.source = ctx.source) :
    eligible rs (s.dropConcentration ctx.source) ctx ctx.source (z.at_ id trigger fact) = false ∧
    need rs (s.dropConcentration ctx.source) ctx { op := .land half } = some (.dice []) ∧
    unwind rs (.proc ctx [{ op := .land half }] :: rest) (s.dropConcentration ctx.source) =
      { s.dropConcentration ctx.source with stack := .proc ctx [{ op := .land half }] :: rest } := by
  have ⟨hn, hu⟩ := loss_keeps_landing_question (rs := rs) half rest hc hd hs hl
  exact ⟨zone_ends hz ho hc, hn, hu⟩

/-- The actual automatic Concentration-ending instruction does not consume the
retained landing. This composes cleanup and the next question, instead of
assuming that unwinding has already reached the desired frontier. -/
theorem end_concentration_reaches_landing {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} (half : Bool) (rest : List Frame)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hs : s.leaves ctx.source ctx.target d = false)
    (hcAlive : c.life = .alive) (hdLive : d.life ≠ .dead) :
    unwind rs (.proc ctx [{ op := .endConcentration .source }, { op := .land half }] :: rest) s =
      { s.dropConcentration ctx.source with stack := .proc ctx [{ op := .land half }] :: rest } := by
  have he : exec rs s ctx { op := .endConcentration .source } =
      s.dropConcentration ctx.source := by
    simp [exec, RuleSet.holds, State.lapse, State.lifeOf, hc, hcAlive]
  have hn0 : need rs s ctx { op := .endConcentration .source } = none := by
    simp [need, hc, hd, RuleSet.holds]
  have ⟨hn, _⟩ := loss_keeps_landing_question (rs := rs) half rest hc hd hs hdLive
  simp [unwind, unwindWith, runAuto, hn0, he, Ctx.skip, hn]

/-- The pending landing is obtained from an actual failed shared-damage save,
not assumed as the conclusion. Ending Concentration after that failure retains
its exact failed result and pool, and public unwinding reaches its landing.
The target is an independent creature, not a summon lost with this spell. -/
theorem failed_shared_save_keeps_landing {rs : RuleSet} {s : State} {ctx : Ctx}
    {c d : Creature} {a : Ability} {dc : DcSource} {half : Bool}
    {first : D20} {second : Option D20} {extra : Int} (rest : List Frame)
    (hc : s.creature? ctx.source = some c) (hd : s.creature? ctx.target = some d)
    (hne : ctx.target ≠ ctx.source) (hb : d.bond = none) (hl : d.life ≠ .dead)
    (hf : rs.saves d a (dc.eval c ctx.damage) first second
      (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
      ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a) = false) :
    let i : Instr := { op := .saveDamage a dc half }
    let result := resolve rs s ctx i (.d20 first second extra) true
    let ended := result.1.dropConcentration result.2.1.source
    result.2.2 = some .saveFailed ∧ result.2.1.saved = some false ∧
      result.2.1.pool = ctx.pool ∧ i.later result.2.2 = [{ op := .land half }] ∧
    need rs ended result.2.1 { op := .land half } = some (.dice []) ∧
    unwind rs (.proc result.2.1 (i.later result.2.2) :: rest) ended =
      { ended with stack := .proc result.2.1 [{ op := .land half }] :: rest } := by
  have hwait := failed_save_waits (half := half) (g := .always) hc hd hf
  dsimp only at hwait
  obtain ⟨ht, ⟨hsaved, hpool⟩, hlater, _⟩ := hwait
  let st := s.updateCreature ctx.source (·.engage s.actorId? d)
  let saved : Ctx :=
    { ctx with saved := some false
               tested := some (rs.record d a (dc.eval c ctx.damage) first second
                 (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
                 ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a))
               soaked := 0 }
  have hc' : st.creature? saved.source = some (c.engage s.actorId? d) :=
    State.updateCreature_read hc _
  have hd' : st.creature? saved.target = some d :=
    (State.updateCreature_ne _ _ _ hne).trans hd
  have hstay : st.leaves saved.source saved.target d = false := by
    simp [State.leaves, Creature.boundTo, hb]
  have ⟨hn, hu⟩ := loss_keeps_landing_question (rs := rs) half rest hc' hd' hstay hl
  refine ⟨ht, hsaved, hpool, hlater, ?_, ?_⟩
  · simpa only [resolve, hc, hd, hf, Bool.not_false, Bool.and_true, ite_true] using hn
  · rw [hlater]
    simpa only [resolve, hc, hd, hf, Bool.not_false, Bool.and_true, ite_true] using hu

#print axioms failed_save_commits
#print axioms loss_keeps_participants
#print axioms loss_keeps_damage_question
#print axioms ended_area_still_owes_damage
#print axioms loss_keeps_landing_question
#print axioms ended_area_still_owes_landing
#print axioms end_concentration_reaches_landing
#print axioms failed_shared_save_keeps_landing

end Dnd.BegunWorkLaw
