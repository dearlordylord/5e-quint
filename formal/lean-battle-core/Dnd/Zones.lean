import Dnd.Spellcasting

/-!
# Zones and auras

A zone is an effect on whoever has made it, and the caller says who is inside. It is anchored to a place
or to a creature: for the rule that is the same. The effect carries the Concentration and the duration,
so when it ends, the zone does nothing any more.

SRD "Moonbeam": "A creature also makes this save when the spell's area moves into its space and when it
enters the spell's area or ends its turn there. A creature makes this save only once per turn."
-/

namespace Dnd

/-- What announces a step, see `Opportunity.move`. -/
def stepTag : Nat := 70

structure Zone where
  /-- On the one who has made it. The caller names the zone by this. -/
  effect : EffectKind
  /-- The ids of the two reactions are `first` and `first + 1`, and the mark that says that a creature
  has had its share of this turn is `first`. -/
  first : Nat
  /-- Whom it affects. -/
  affects : List Requirement := []
  /-- What it does to one creature. The source is the one who has made it. -/
  body : List Instr
  /-- The zone of a spell or an item is a magical effect. The aura of a creature is not. -/
  magic : Magic := .effect
  deriving Repr

def Zone.mark (z : Zone) : Mark := { id := z.first }

/-- The body, and the note that this creature has had it in this turn. -/
def Zone.once (z : Zone) : List Instr := { op := .mark z.mark .target } :: z.body

/-- One of the two moments. Nobody is asked, and it costs nothing. -/
def Zone.at_ (z : Zone) (id : Nat) (trigger : Trigger) (fact : Fact) : ReactionSpec where
  id := ⟨id⟩
  magic := z.magic
  trigger := trigger
  role := .anyone
  requires := [.hasEffect z.effect.id]
  targetRequires := .unmarked z.mark :: z.affects
  occasions := [[.told fact]]
  aim := .target
  forced := true
  body := z.once

/-- "Ends its turn there." -/
def Zone.atEnd (z : Zone) : ReactionSpec := z.at_ z.first .turnEnds (.inside z.effect.id)
/-- "Enters the area", with a step of its own. -/
def Zone.onEntry (z : Zone) : ReactionSpec := z.at_ (z.first + 1) (.announced stepTag) (.enters z.effect.id)

def Zone.reactions (z : Zone) : List ReactionSpec := [z.atEnd, z.onEntry]

/-- Words for the facts: `goblin:in-moonbeam`, `goblin:into-moonbeam`. -/
def Zone.words (z : Zone) (name : String) : List (String × Fact) :=
  [("in-" ++ name, .inside z.effect.id), ("into-" ++ name, .enters z.effect.id)]

/-! ## What a zone promises -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {r : CreatureId} {c d e : Creature} {z : Zone}

/-- A zone acts on a creature exactly if its maker is not dead and still has it, the caller says that the
creature is there, it is not dead, the zone affects it, and it has not had its share of this turn.
`hno`: its body is no weapon attack of the maker. -/
theorem zone_acts {id : Nat} {t : Trigger} {f : Fact} (hno : s.choices ctx r (z.at_ id t f) c ≠ some [])
    (ht : t = .turnEnds ∨ ∃ n, t = .announced n) (hc : s.creature? r = some c)
    (hd : s.creature? ctx.source = some d) (he : s.creature? ctx.target = some e) :
    eligible rs s ctx r (z.at_ id t f) = true ↔
      c.life ≠ .dead ∧ (∃ x ∈ c.effects, x.kind.id = z.effect.id) ∧
        ctx.facts.says ctx.target f = true ∧ e.life ≠ .dead ∧ z.mark ∉ e.marks ∧
        ∀ x ∈ z.affects, s.meets ctx.target e x = true := by
  rw [mayReact_iff hc hd]
  have hocc : (z.at_ id t f).suits ctx = ctx.facts.says ctx.target f := by
    simp [ReactionSpec.suits, Zone.at_, Ctx.is]
  constructor
  · intro h
    have ho := h.occasion; rw [hocc] at ho
    have hr := h.requires (.hasEffect z.effect.id) (by simp [Zone.at_])
    have hv := h.victim rfl
    obtain ht | ⟨e', he', hall⟩ := h.targetRequires
    · simp [Zone.at_] at ht
    · cases he.symm.trans he'
      refine ⟨by simpa [ReactionSpec.allowsResponderLife, Zone.at_] using h.lifeAllowed, by simpa [State.meets] using hr, ho, by simpa [State.lifeOf, he] using hv, ?_, ?_⟩
      · simpa [State.meets] using hall (.unmarked z.mark) (by simp [Zone.at_])
      · exact fun x hx => hall x (by simp [Zone.at_, hx])
  · rintro ⟨h₁, h₂, h₃, h₄, h₅, h₆⟩
    have hne : ∀ u, u = .attackHit ∨ u = .attackMissed ∨ u = .saveFailed ∨ u = .checkFailed ∨ u = .struck → (z.at_ id t f).trigger ≠ u := by
      rintro _ hu rfl
      rcases ht with rfl | ⟨_, rfl⟩ <;> simp [Zone.at_] at hu
    have hreq : ∀ x ∈ (z.at_ id t f).targetRequires, s.meets ctx.target e x = true := by
      intro x hx
      rcases List.mem_cons.mp hx with rfl | hx
      · simpa [State.meets] using h₅
      · exact h₆ x hx
    exact { lifeAllowed := by simpa [ReactionSpec.allowsResponderLife, Zone.at_] using h₁, role := by simp [Zone.at_, State.inRole], pays := .inl rfl
            requires := by simpa [Zone.at_, State.meets] using h₂
            hit := fun h => absurd h (hne _ (.inl rfl)), miss := fun h => absurd h (hne _ (.inr (.inl rfl)))
            failed := fun h => absurd h (hne _ (.inr (.inr (.inl rfl))))
            unmade := fun h => absurd h (hne _ (.inr (.inr (.inr (.inl rfl)))))
            struck := fun h => absurd h (hne _ (.inr (.inr (.inr (.inr rfl)))))
            armed := hno
            victim := fun _ => by simpa [State.lifeOf, he] using h₄
            targetRequires := .inr ⟨e, he, hreq⟩, occasion := by rw [hocc]; exact h₃ }

/-- The first thing that a zone does to a creature is to note it, so neither moment comes up again in
the same turn (`mark_stays`), and in the next turn both do (`mark_clear`). -/
theorem zone_marks (he : s.creature? ctx.target = some e) :
    ∃ i, z.once = i :: z.body ∧ ∃ x, (exec rs s ctx i).creature? ctx.target = some x ∧ z.mark ∈ x.marks ∧
      z.mark.recharges = none :=
  ⟨_, rfl, _, State.updateCreature_read he _, List.mem_append.mpr (.inl (by simp)), rfl⟩

/-- When the Concentration of its maker ends, the zone is gone. -/
theorem zone_ends {id : Nat} {t : Trigger} {f : Fact} (hz : z.effect.concentration = true)
    (hown : ∀ x ∈ c.effects, x.kind.id = z.effect.id → x.kind = z.effect ∧ x.source = r)
    (hc : s.creature? r = some c) : eligible rs (s.dropConcentration r) ctx r (z.at_ id t f) = false := by
  rw [← Bool.not_eq_true]; intro h
  have hc' := (s.dropConcentration_self r).trans (congrArg _ hc)
  unfold eligible at h; rw [hc'] at h
  split at h
  · rename_i heq _
    cases heq
    simp only [Zone.at_, Bool.and_eq_true, List.all_eq_true] at h
    have := h.1.1.1.1.1.1.1.1.1.2 (.hasEffect z.effect.id) (by simp)
    simp only [State.meets, List.any_eq_true, beq_iff_eq] at this
    obtain ⟨x, hx, hid⟩ := this
    obtain ⟨hx, hcon⟩ := State.mem_release.mp hx
    obtain ⟨hk, hs⟩ := hown x hx hid
    exact (hcon (hk ▸ hz)).1 hs
  · cases h

end Dnd
