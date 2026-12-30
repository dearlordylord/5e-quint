import Dnd.Module

/-! # Hold Person -/

namespace Dnd.HoldPerson

def feature : Feature := ⟨150⟩

/-- SRD "Hold Person": Paralyzed. -/
def effect : EffectKind where
  id := ⟨150⟩
  conditions := [.paralyzed]
  expiry := .startOfSource 10
  concentration := true
  perSource := true

/-- SRD "Hold Person": a Humanoid makes a Wisdom save or is Paralyzed, with Concentration up to
1 minute. The caster is a Cleric. -/
def action : ActionSpec where
  id := ⟨150⟩
  magic := .spell 2
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot2, 1) }
  targeting := .creatures 1
  targetRequires := [.ofType [.humanoid]]
  concentration := true
  body :=
    [{ op := .saveRoll .wis (.spell .wis) }, { op := .applyEffect effect .target, guard := .notSaved }]

/-- "At the end of each of its turns, the target repeats the save, ending the spell on
itself on a success." -/
def repeatSave : ReactionSpec where
  id := ⟨150⟩
  magic := .effect
  trigger := .turnEnds
  role := .target
  requires := [.hasEffect effect.id]
  aim := .self
  onBehalf := some effect.id
  forced := true
  body :=
    [{ op := .saveRoll .wis (.spell .wis) }, { op := .endEffect (.kind effect.id) .target, guard := .saved }]

def module : Module where
  rules := { actions := [action], reactions := [repeatSave], effects := [effect] }
  verbs := [("hold-person", .action action.id)]
  grants := [("hold-person", Creature.learn feature (some (.spellSlot2, 1)))]

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {s : State} {a : CreatureId} {c d : Creature} {e : EffectInstance}

private theorem find_own (he : e ∈ c.effects) (huniq : ∀ e' ∈ c.effects, e'.kind.id = e.kind.id → e'.source = e.source → e' = e) :
    c.effects.find? (fun f => f.kind.id == e.kind.id && f.source == e.source) = some e := by
  cases h : c.effects.find? (fun f => f.kind.id == e.kind.id && f.source == e.source) with
  | none => have := List.find?_eq_none.mp h e he; simp at this
  | some e' =>
    have := List.find?_some h
    simp only [Bool.and_eq_true, beq_iff_eq] at this
    rw [huniq e' (List.mem_of_find?_eq_some h) this.1 this.2]

/-- Ending the turn queues the repeated save against the DC of each caster who holds it, however many there are. A success ends the
spell of that caster and no other (`ends_its_own`). -/
theorem repeats_save (hr : repeatSave ∈ rs.reactions) (ha : s.actorId? = some a)
    (hc : s.creature? a = some c) (hl : c.life = .alive) (he : e ∈ c.effects)
    (hk : e.kind = effect) (huniq : ∀ e' ∈ c.effects, e'.kind.id = e.kind.id → e'.source = e.source → e' = e)
    (hsrc : e.source < s.roster.length) :
    .proc { source := e.source, target := a, about := some (e.source, none), facts := { magic := .effect, level := e.level, answers := some .turnEnds, stake := stakes repeatSave.body } } repeatSave.body ∈ turnFrames rs s .turnEnds := by
  have hb : repeatSave.onBehalf = some e.kind.id := by rw [hk]; rfl
  refine turnFrames_mem (rs := rs) ha hr rfl (State.lt_of_creature hc) ((mayReact_iff hc hc).mpr
    { lifeAllowed := by simp [ReactionSpec.allowsResponderLife, repeatSave, hl], role := by simp [repeatSave, State.inRole], pays := .inl rfl
      requires := by simpa [repeatSave, State.meets] using ⟨e, he, by rw [hk]⟩ }) ?_
  have h := asked_for_each (ctx := { source := a, target := a, facts := {} }) hc he hb rfl hsrc
  have hf : c.effects.find? (fun f => f.kind.id == e.kind.id && f.source == e.source) = some e := find_own he huniq
  have hb' : (if (some e).any (fun f => (some c).any fun c => !c.leads f) = true then
      repeatSave.body.filter (!·.op.adds) else repeatSave.body) = repeatSave.body := by split <;> rfl
  have hp : plea s { source := a, target := a, facts := {} } a repeatSave e.kind.id e.source =
      .proc { source := e.source, target := a, about := some (e.source, none), facts := { magic := .effect, level := e.level, answers := some .turnEnds, stake := stakes repeatSave.body } } repeatSave.body := by
    unfold plea reaction; dsimp only
    rw [hc, Option.bind_some, hf]
    simp only [Option.bind_some]
    rw [hb']
    rfl
  rw [hp] at h
  exact h

end Dnd.HoldPerson
