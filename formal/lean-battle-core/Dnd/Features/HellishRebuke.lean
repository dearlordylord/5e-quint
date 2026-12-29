import Dnd.Module

/-! # Hellish Rebuke (spell) -/

namespace Dnd.HellishRebuke

/-- On the sheet of a caster who has Hellish Rebuke prepared. -/
def feature : Feature := ⟨90⟩

def save : Instr := { op := .saveRoll .dex (.spell .cha) }

def burn : Instr :=
  { op := .damage [{ dice := .dice (.flat 2) 10, type := .fixed .fire }] (half := true) }

/-- SRD "Hellish Rebuke": a Reaction to taking damage from a creature, for a level 1
spell slot. The damager makes a Dexterity save against 2d10 Fire, half on a success.
The caster is a Warlock, so the ability is Charisma. Sight, the range of 60 feet and
higher-level slots are not modelled. -/
def reaction : ReactionSpec where
  id := ⟨90⟩
  magic := .spell 1
  trigger := .damaged
  role := .target
  requires := [.hasFeature feature]
  aim := .source
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1) }
  body := [{ op := .endEffect (.endedBy .casts) .source }, save, burn]

def module : Module where
  rules := { reactions := [reaction] }
  verbs := [("hellish-rebuke", .reaction reaction.id)]
  grants := [("hellish-rebuke", Creature.learn feature (some (.spellSlot1, 2)))]

/-! ## Who is asked -/

section
variable {rs : RuleSet} {s : State} {ctx : Ctx} {c d : Creature}

/-! ## What it does -/

/-- With available Dodge benefits, or anything else that gives Advantage on Dexterity saves, the damager
never saves at Disadvantage, and saves at Advantage unless something hampers it. -/
theorem save_helped {e : EffectInstance} (he : e ∈ d.counting)
    (hadv : 0 < (e.kind.ownContribution d).saveModes.dex.adv) :
    rs.saveMode d .dex true ≠ .disadvantage ∧
      ((rs.saveTotals d .dex true).dis = 0 → rs.saveMode d .dex true = .advantage) :=
  saveMode_favoured (a := .dex) he hadv true

end

/-! ## The chain of rebukes is bounded

Rebukes are paid with Reactions, and a Reaction comes back only when a turn starts. -/

section Chain
variable {rs : RuleSet}

example : module.rules.NeverGrants .reaction := by decide

/-- The Reactions left to those who know the spell. -/
def potential (s : State) : Nat := reactionsLeft (fun l => decide (feature ∈ l)) s

def isRebuke : Input → Bool := Input.uses (· == reaction.id)

/-- From any point in a turn, the rebukes cast before the turn passes are at most the
Reactions left to creatures that know the spell. -/
theorem rebukes_bounded (hrs : rs.WF) (hmem : reaction ∈ rs.reactions)
    (hno : rs.NeverGrants .reaction) {s s' : State} {is : List Input} (h : s.Ready rs)
    (hpend : Pending rs (NoGain .reaction) s) (hr : run rs s is = .ok s') (hsame : s.SameTurn s') :
    is.countP isRebuke + potential s' ≤ potential s :=
  reactions_bounded hrs hno (fun spec hs hid s r c hq => by
    obtain rfl := reaction_unique hrs hs hmem (by simpa using hid)
    simpa [reaction, State.meets] using hq) (fun spec hs hid => by
    obtain rfl := reaction_unique hrs hs hmem (by simpa using hid)
    decide) h hpend hr hsame

/-- Two creatures that know the spell, one Reaction each: at most two rebukes in one
turn, whatever else the others do. So A hits B, B rebukes A, A rebukes B, and there it
ends. -/
theorem two_knowers (hrs : rs.WF) (hmem : reaction ∈ rs.reactions)
    (hno : rs.NeverGrants .reaction) {s s' : State} {is : List Input} (h : s.Ready rs) (hidle : s.stack = [])
    (hknow : (s.roster.filter (feature ∈ ·.features)).length ≤ 2)
    (hone : ∀ c ∈ s.roster, c.budget.reactions ≤ 1)
    (hr : run rs s is = .ok s') (hsame : s.SameTurn s') : is.countP isRebuke ≤ 2 := by
  have hb := rebukes_bounded hrs hmem hno h (.of_idle hidle) hr hsame
  have : ∀ l : List Creature, (∀ c ∈ l, c.budget.reactions ≤ 1) →
      (l.map fun c => if decide (feature ∈ c.features) then c.budget.reactions else 0).sum ≤
        (l.filter (feature ∈ ·.features)).length := by
    intro l hl
    induction l with
    | nil => simp
    | cons c l ih =>
      have h₁ := ih fun d hd => hl d (by simp [hd])
      have h₂ := hl c (by simp)
      simp only [List.map_cons, List.sum_cons, List.filter_cons]
      split <;> simp_all <;> omega
  have := this s.roster hone
  simp only [potential, reactionsLeft] at hb; omega

end Chain

/-! ## The rebuke drops the attacker in the middle of its attack -/

section Interrupted
variable {rs : RuleSet} {s s' : State} {ctx : Ctx} {c d : Creature}

/-- The attack rolls that the interrupted body still had to make are skipped. -/
theorem no_more_attack_rolls {via : AttackVia} {g : Guard} (hc : s.creature? ctx.source = some c)
    (hl : c.life ≠ .alive) : need rs s ctx { op := .attackRoll via, guard := g } = none :=
  need_attack_down hc hl

/-- The target of an operation drops on its own turn, be it from a rebuke or from
anything else. When the frames that were waiting are done, the battle is over or the
turn has passed. No command reaches it, so attacks it still had, e.g. from Extra
Attack, are lost. -/
theorem dropped_attacker_loses_turn (hrs : rs.WF) (h : s.Ready rs) {i : Instr}
    {todo : List Instr} {rest : List Frame} {input : Input}
    (hstack : s.stack = .proc ctx (i :: todo) :: rest) (hturn : s.actorId? = some ctx.target)
    (hdown : ∀ e, (resolve rs s ctx i input (answerable rs s ctx)).1.creature? ctx.target = some e → e.life ≠ .alive)
    (hs : step rs s input = .ok s') :
    (∀ e, s'.creature? ctx.target = some e → e.life ≠ .alive) ∧
      (s'.winner = none → s'.stack = [] → s.TurnBefore s') := by
  have h := downed_loses_turn hrs h hstack hturn (State.lifeOf_down.mpr hdown) hs
  exact ⟨State.lifeOf_down.mp h.1, h.2⟩

end Interrupted

end Dnd.HellishRebuke
