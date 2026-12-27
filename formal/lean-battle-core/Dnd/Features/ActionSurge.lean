import Dnd.Features.Basic
import Dnd.Features.Dodge
import Dnd.Features.Shield

/-! # Action Surge (Fighter) -/

namespace Dnd.ActionSurge

/-- On the sheet of a Fighter of level 2 or higher. -/
def feature : Feature := ⟨60⟩

/-- Uses left until a rest. -/
def resource : Resource := ⟨60⟩

/-- "Only once on a turn." -/
def used : Mark := { id := 60 }

/-- SRD "Fighter", "Action Surge": on your turn you can take one additional
action, except the Magic action. One use per rest at this level; only once on a
turn. -/
def action : ActionSpec where
  id := ⟨60⟩
  magic := .mundane
  requires := [.hasFeature feature]
  cost := { resource := some (resource, 1), marks := [used] }
  targeting := .self
  body := [{ op := .gain .action (.plain 1) }]

def module : Module where
  rules := { actions := [action] }
  verbs := [("action-surge", .action action.id)]
  grants := [("action-surge", Creature.learn feature (some (resource, 1)))]

/-! ## What it does, whatever else is in effect -/

variable {rs : RuleSet} {s : State} {a : CreatureId} {c : Creature}

/-- The actor after Action Surge. -/
def surged (c : Creature) : Creature := ((c.pay (action.price {})).gain .action 1).owe none 1

/-- The command is due from `a`, a living creature that has the feature and has
not surged on this turn. -/
structure CanSurge (rs : RuleSet) (s : State) (a : CreatureId) (c : Creature) : Prop extends
    Commands rs s a c where
  has : feature ∈ c.features
  fresh : used ∉ c.marks
  listed : rs.action? action.id = some action

/-- The whole step, as an equation: the use is paid, the mark is set, one action
is added, and nothing else changes. -/
theorem surge_step (h : CanSurge rs s a c) (hu : 1 ≤ c.uses resource) (fs : Facts) :
    step rs s (.command (.use action.id [] fs)) = .ok (s.updateCreature a surged) := by
  have pays : c.lacks (action.price fs) = none := canPay_iff.mpr
    { free := fun _ _ x _ => by cases x <;> rfl
      resource := by rintro _ _ ⟨⟩; exact hu
      unused := by
        intro m hm
        have : m = used := by simpa [ActionSpec.price, action, Cost.slotMarks, resource, Resource.isSlot] using hm
        exact this ▸ h.fresh }
  rw [act_automatic h.toCommands h.listed (by simpa [action, State.meets] using h.has) pays (ts := [a]) rfl
    (by simp [State.badTarget, h.sheet, action, Targeting.admits, Targeting.places])
    (by simp [State.suits, State.willing, State.together, h.sheet, action, Op.harms, Op.wields]) ⟨rfl, rfl, rfl⟩ (by decide)]
  congr 1
  rw [State.charge_plain s a rfl]
  simp only [action, List.foldl, carryOut_cons, carryOut_nil, exec_gain, State.updateCreature_twice]
  rw [← h.idle]; rfl

theorem surged_actions : (surged c).budget.actions = c.budget.actions + 1 := rfl

/-- No other counter moves, and the mark is set. -/
theorem surged_others : (surged c).budget.attacksLeft = c.budget.attacksLeft ∧
    (surged c).features = c.features ∧ used ∈ (surged c).marks :=
  ⟨rfl, rfl, List.mem_append.mpr (.inl (by decide))⟩

end Dnd.ActionSurge
