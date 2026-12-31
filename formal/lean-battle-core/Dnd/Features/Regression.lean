import Dnd.Features.Basic

/-! # Defects that feature authors found, kept fixed

Test data, not SRD content, and one theorem per defect that fails on the interpreter as it
was. The scenarios `scenarios/fix-*.txt` play the same situations. -/

namespace Dnd.Regression

/-- Two attacks in one body. -/
def doubleStrike : ActionSpec where
  id := ⟨990⟩
  magic := .mundane
  cost := { budget := { actions := 1 } }
  targeting := .creatures 1 (others := true)
  body := Basic.weaponHit ++ Basic.weaponHit

def module : Module where
  rules := { actions := [doubleStrike] }
  verbs := [("test-double-strike", .action doubleStrike.id)]

variable {rs : RuleSet} {s : State} {ctx : Ctx} {c : Creature}

/-- An attacker that is down after its first hit makes no second attack roll, and the first
roll does not count for the second damage: whatever it was, nothing more happens. -/
theorem no_damage_from_old_roll (hc : s.creature? ctx.source = some c) (hl : c.life ≠ .alive) :
    runAuto rs ctx Basic.weaponHit s = (s, { ctx with attack := none }, []) := by
  have h₁ : need rs s ctx { op := .attackRoll .weapon } = none := by
    unfold need; split
    · rename_i h _; cases hc.symm.trans h; simp [hl]
    · rfl
  have h₂ : rs.holds s { ctx with attack := none } .hit = false := by
    simp [RuleSet.holds, RuleSet.outcomeOf]
  have h₃ : ∀ c i, rs.grazes s { ctx with attack := none } c i = false ∨ i.guard ≠ .hit := fun c i => by
    cases hg : i.guard <;> simp [RuleSet.grazes, RuleSet.outcomeOf, hg]
  have h₄ : ∀ c op, rs.grazes s { ctx with attack := none } c ⟨op, .hit⟩ = false := fun c op =>
    (h₃ c ⟨op, .hit⟩).resolve_right fun h => h rfl
  simp [Basic.weaponHit, runAuto, h₁, Ctx.skip, exec, h₂, need_guarded, h₄]

/-- Whatever was on the stack, no reaction is offered against a creature that is down, such
as a second rebuke against a caster that the first one dropped. -/
theorem no_offer_against_downed (h : s.Ready rs) {r : CreatureId} {spec : ReactionSpec}
    (ha : spec.aim = .source) (hdown : s.lifeOf ctx.source ≠ .alive) (rest : List Frame) :
    s.stack ≠ .offer r spec ctx :: rest :=
  fun hs => hdown ((offer_counterpart h hs).2.1 ha)

/-- An action that asks for another creature is never accepted against the actor itself. -/
theorem not_against_itself {s' : State} {a : CreatureId} {id : ActionId} {spec : ActionSpec}
    {ts : List CreatureId} {fs : Facts} {n : Nat} {d : Bool} (hw : s.winner = none) (ha : s.actorId? = some a)
    (hspec : rs.action? id = some spec) (hself : spec.targeting = .creatures n d true)
    (hs : step rs s (.command (.use id ts fs)) = .ok s') : a ∉ ts := by
  cases (step_ok_iff hw).mp hs with
  | use _ ha' _ hspec' _ _ aim =>
    cases ha.symm.trans ha'; cases hspec.symm.trans hspec'
    rw [hself] at aim
    have := Targeting.resolve_others aim
    simp only [Targeting.resolve] at aim; split at aim <;> cases aim
    exact this
  | roll _ _ ok => revert ok; cases ‹Need› <;> simp [Need.reject]

/-- Every creature of which a turn starts, used or skipped, has its budget back. So does the
one that acts. A creature that was down has its Reaction as soon as it is healed. -/
theorem budget_back {p : Nat} (hn : s.nextTurn? = some p) {j : CreatureId}
    (hj : j ∈ s.skipped p ∨ s.order[p]? = some j) (h : s.passTurn.creature? j = some c) :
    c.budget = c.fresh := by
  rw [passTurn_creature? hn, Option.map_eq_some_iff] at h
  obtain ⟨_, _, rfl⟩ := h; exact ite_eq_left hj

/-- A rule set in which an action starts a Concentration effect without saying so. -/
def careless : RuleSet :=
  let k : EffectKind := { id := ⟨991⟩, expiry := .never, concentration := true }
  { effects := [k]
    actions := [{ id := ⟨991⟩, magic := .mundane, cost := { budget := { actions := 1 } }, targeting := .self
                  body := [{ op := .applyEffect k .target }] }] }

theorem careless_rejected : ¬ careless.WF := by decide

/-- Whatever the rules, an action that starts Concentration ends what the actor was
concentrating on before it does anything else. -/
theorem new_concentration_ends_old (hrs : rs.WF) {a j : CreatureId} {spec : ActionSpec}
    {ts : List CreatureId} {fs : Facts} {k : EffectKind} (hspec : spec ∈ rs.actions)
    (hk : k ∈ appliedEffects spec.body) (hc : k.concentration = true)
    (h : (launch rs s a spec ts fs).creature? j = some c) :
    ∀ e ∈ c.effects, e.kind.concentration = true → e.source ≠ a :=
  launch_drops_concentration (hrs.2.2.2.2.2.2.2.1.1 spec hspec k (by
    simp only [ActionSpec.instructions, appliedEffects, List.filterMap_append]
    exact List.mem_append_right _ hk) hc) h

/-- NOT FIXED, stated so that it is visible: one creature bears at most one casting of a
kind. The second caster's casting replaces the first, so when the second one's Concentration
ends nothing is left, though the first caster still concentrates in the fiction. -/
theorem second_casting_replaces (k : EffectKind) (hk : k.concentration = true) (hps : k.perSource = false) (hst : k.stacks = false)
    {x y t : CreatureId}
    (hc : s.creature? t = some c) :
    ∃ d, ((s.updateCreature t fun c => (c.gainEffect k x x).gainEffect k y y).dropConcentration
      y).creature? t = some d ∧ ∀ e ∈ d.effects, e.kind.id ≠ k.id := by
  refine ⟨_, by rw [State.dropConcentration_creature?,
    State.updateCreature_read hc]; rfl, fun e he hid => ?_⟩
  obtain ⟨he, hrel⟩ := State.mem_release.mp
    (show e ∈ State.release _ y _ by dsimp only at he; split at he <;> exact he)
  have := gainEffect_unique he hid (.inl hps) hst
  subst this
  exact (hrel hk).1 rfl

end Dnd.Regression
