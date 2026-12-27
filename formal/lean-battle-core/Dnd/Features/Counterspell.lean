import Dnd.Module

/-! # Counterspell -/

namespace Dnd.Counterspell

def feature : Feature := ⟨170⟩

/-- SRD "Counterspell": a Reaction to a creature that casts a spell, for a level 3 slot. The
caster makes a Constitution save. On a failure the spell has no effect and its action is
wasted.

The countered caster keeps its slot, see `perform`. Not modelled: a spell cast as a Reaction cannot
be countered. The reactor is a Wizard. -/
def reaction : ReactionSpec where
  id := ⟨170⟩
  magic := .spell 3
  trigger := .casts
  role := .other
  requires := [.hasFeature feature]
  aim := .source
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot3, 1) }
  body := [{ op := .endEffect (.endedBy .casts) .source }, { op := .saveRoll .con (.spell .int) }, { op := .cancel, guard := .notSaved }]

def module : Module where
  rules := { reactions := [reaction] }
  verbs := [("counterspell", .reaction reaction.id)]
  grants := [("counterspell", Creature.learn feature (some (.spellSlot3, 2)))]

/-- `cancel` is refused where the frames below may belong to something else. -/
example : ¬ { reaction with trigger := .damaged }.WF := by decide

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {s : State} {ctx : Ctx} {rest : List Frame}

/-- After the caster's save the spell is either gone altogether or goes on untouched. -/
theorem all_or_nothing {made : Bool} (h : ctx.saved = some made) :
    unwind rs (.proc ctx (reaction.body.drop 2) :: rest) s =
      if made then unwind rs rest s else { s with stack := belowCast rs s rest } := by
  cases made
  · exact unwind_cancel (by simp [RuleSet.holds, h])
  · exact unwind_not_cancelled (by simp [RuleSet.holds, h])

end Dnd.Counterspell
