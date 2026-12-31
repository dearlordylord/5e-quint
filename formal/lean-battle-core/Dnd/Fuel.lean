import Dnd.Same
import Dnd.WellFormed

/-!
# The measure behind "a turn ends"

Every counter, resource, waiting operation and open offer gets a weight. The
weights come from the rule set and a bound on the roster size alone. The bound (`State.room`)
counts the creatures that can still be summoned, so it never grows. `RuleSet.WF` makes each
price outweigh what it buys, reactions included.
-/

namespace Dnd

/-! ## Weights -/

def listMax (l : List Nat) : Nat := l.foldr max 0

theorem le_listMax {l : List Nat} {n : Nat} (h : n ∈ l) : n ≤ listMax l := by
  induction l with
  | nil => cases h
  | cons a l ih =>
    simp only [listMax, List.foldr_cons] at *
    rcases List.mem_cons.mp h with rfl | h
    · omega
    · have := ih h; omega

namespace RuleSet
variable (rs : RuleSet) (n : Nat)

/-- Most that the answers of one creature to one trigger can weigh, if each operation that an answer
does for free weighs at most `b`. -/
def load (b : Nat) : Nat :=
  (rs.reactions.map fun r => if r.paid then 1 else 2 + (1 + n) * (1 + r.body.length * b)).sum

/-- Most that a trigger of level `k` can put on the stack, by weight, with `n` creatures. -/
def heat : Nat → Nat
  | 0 => n * rs.load n 1
  | k + 1 => heat k + n * rs.load n (5 + 5 * heat k)

/-- Most weight of one operation that costs nothing and answers a trigger of level `k`. -/
def spark : Nat → Nat
  | 0 => 1
  | k + 1 => 5 + 5 * rs.heat n k

/-- Most that any trigger can put on the stack. -/
def fire : Nat := rs.heat n 3

theorem heat_step (k : Nat) : n * rs.load n (rs.spark n k) ≤ rs.heat n k := by
  cases k with
  | zero => exact Nat.le_refl _
  | succ k => exact Nat.le_add_left ..

theorem heat_mono {j k : Nat} (h : j ≤ k) : rs.heat n j ≤ rs.heat n k := by
  induction h with
  | refl => exact Nat.le_refl _
  | step _ ih => exact Nat.le_trans ih (Nat.le_add_right ..)

theorem load_mono {m a b : Nat} (hm : m ≤ n) (h : a ≤ b) : rs.load m a ≤ rs.load n b := by
  unfold load
  induction rs.reactions with
  | nil => exact Nat.le_refl _
  | cons r l ih =>
    have := Nat.mul_le_mul (Nat.add_le_add_left hm 1) (Nat.add_le_add_left (Nat.mul_le_mul_left r.body.length h) 1)
    simp only [List.map_cons, List.sum_cons]
    refine Nat.add_le_add ?_ ih
    split
    · exact Nat.le_refl _
    · exact Nat.add_le_add_left this _

theorem heat_mono_room {m : Nat} (h : m ≤ n) (k : Nat) : rs.heat m k ≤ rs.heat n k := by
  induction k with
  | zero => exact Nat.mul_le_mul h (rs.load_mono n h (Nat.le_refl _))
  | succ k ih => exact Nat.add_le_add ih (Nat.mul_le_mul h (rs.load_mono n h (by omega)))

def maxExtra : Nat := listMax (rs.passives.map (·.extraAttacks))

def maxMulti : Nat := listMax (rs.passives.map (·.multiattack.length))

end RuleSet

def Amount.bound (rs : RuleSet) : Amount → Nat
  | .flat n | .plain n => n
  | .extraAttacks => rs.maxExtra
  | .multiattack => rs.maxMulti
  | .speed _ | .halfSpeed _ => 100

/-- How much of any counter one operation can hand out. -/
def Op.gains (rs : RuleSet) : Op → Nat
  | .gain _ amount => amount.bound rs
  | _ => 0

def bodyGains (rs : RuleSet) (body : List Instr) : Nat := (body.map (·.op.gains rs)).sum

def arrivals (body : List Instr) : Nat := (body.map (·.op.arrivals)).sum

namespace RuleSet
variable (rs : RuleSet) (n : Nat)

/-- Most creatures that one use of a rule brings in. -/
def maxArrivals : Nat :=
  max (listMax (rs.actions.map fun a => a.targeting.max * arrivals a.body))
    (listMax (rs.reactions.map fun r => arrivals r.body))

/-- Longest use of any rule, counted in operations, and one for a shared roll and
the answers to a casting. -/
def maxSize (n : Nat) : Nat :=
  1 + max (listMax (rs.actions.map fun a => a.targeting.max * (1 + a.body.length)))
    (listMax (rs.reactions.map fun r => (1 + n) * (1 + r.body.length)))

/-- Largest gain of any rule. -/
def maxGain : Nat :=
  max (listMax (rs.actions.map fun a => a.targeting.max * bodyGains rs a.body))
    (listMax (rs.reactions.map fun r => bodyGains rs r.body))

/-- Weight of a counter of rank 1. -/
def unit : Nat := rs.maxSize n * (5 + 5 * rs.fire n) + 1

/-- Weight of a counter of rank `k + 1`. -/
def worth (k : Nat) : Nat := rs.unit n * (rs.maxGain + 1) ^ k

theorem worth_zero : rs.worth n 0 = rs.unit n := by simp [worth]

theorem worth_succ (k : Nat) :
    rs.worth n (k + 1) = rs.maxGain * rs.worth n k + rs.worth n k := by
  simp only [worth, Nat.pow_succ]
  rw [← Nat.mul_assoc, Nat.mul_add, Nat.mul_one, Nat.mul_comm _ rs.maxGain]

theorem worth_mono {j k : Nat} (h : j ≤ k) : rs.worth n j ≤ rs.worth n k :=
  Nat.mul_le_mul_left _ (Nat.pow_le_pow_right (by omega) h)

theorem unit_le_worth (k : Nat) : rs.unit n ≤ rs.worth n k := by
  rw [← worth_zero]; exact rs.worth_mono n (Nat.zero_le _)

end RuleSet

/-- What the triggers that an operation fires can put on the stack. A failed save against damage may
be answered, and then the damage still has to land. -/
def Op.fires (rs : RuleSet) (n : Nat) : Op → Nat
  | .saveRoll .. | .test .. | .escape _ | .unravel .. | .heal .. => rs.heat n 0
  -- Whoever is brought down has been damaged, too.
  | .fall => 2 * rs.heat n 1
  | .sink => rs.heat n 1 + (1 + 2 * rs.heat n 1)
  -- Somebody may have an answer before the damage lands, and somebody may take something off it before that.
  -- And one operation more if the target absorbs some of it.
  | .damage .. | .land _ => rs.heat n 1 + (1 + (rs.heat n 1 + (1 + 2 * rs.heat n 1))) + 1
  | .saveDamage .. => rs.heat n 0 + (1 + (rs.heat n 1 + (1 + (rs.heat n 1 + (1 + 2 * rs.heat n 1))) + 1))
  | .attackRoll _ | .aftermath => rs.heat n 2
  | .deathSave | .deed (.announce _) => rs.heat n 3
  | .deed .slay | .deed (.split _) | .deed .suffer => 2 * rs.heat n 1
  | _ => 0

theorem Op.fires_le (rs : RuleSet) (n : Nat) {op : Op} {k : Nat} (h : op.level ≤ k) :
    1 + op.fires rs n ≤ rs.spark n k := by
  have key : ∀ j, op.level = j + 1 → op.fires rs n ≤ 4 + 5 * rs.heat n j := by
    intro j hj
    have := rs.heat_mono n (Nat.zero_le j)
    rcases j with _ | _ | _ | _ | j <;> cases op <;> (try (rename Deed => x; cases x)) <;> simp [Op.level, Deed.level] at hj <;>
      simp only [Op.fires, Nat.zero_add, Nat.reduceAdd] at * <;> omega
  cases k with
  | zero =>
    cases op <;> (try (rename Deed => x; cases x)) <;> first | (simp [Op.level, Deed.level] at h; done) | exact Nat.le_refl _
  | succ k =>
    cases hl : op.level with
    | zero =>
      cases op <;> (try (rename Deed => x; cases x)) <;> simp [Op.level, Deed.level] at hl <;> simp [Op.fires, RuleSet.spark] <;> omega
    | succ j =>
      have := key j hl; have := rs.heat_mono n (show j ≤ k by omega)
      simp only [RuleSet.spark]; omega

/-- Whatever an operation is, it weighs no more than this, gains aside. -/
theorem Op.fires_max (rs : RuleSet) (n : Nat) (op : Op) : 1 + op.fires rs n ≤ 5 + 5 * rs.fire n :=
  op.fires_le rs n (k := 4) (by cases op <;> (try (rename Deed => x; cases x)) <;> simp [Op.level, Deed.level])

def Instr.weight (rs : RuleSet) (n : Nat) (i : Instr) : Nat :=
  1 + i.op.fires rs n +
    match i.op with
    | .gain counter amount => amount.bound rs * rs.worth n (counter.rank - 1)
    | _ => 0

def todoWeight (rs : RuleSet) (n : Nat) (is : List Instr) : Nat := (is.map (·.weight rs n)).sum

def Frame.weight (rs : RuleSet) (n : Nat) : Frame → Nat
  | .proc _ todo => 1 + todoWeight rs n todo
  -- An answer that costs nothing has to be there already.
  | .offer _ spec _ => if spec.paid then 1 else 2 + todoWeight rs n spec.body
  | .volley _ _ ts _ body => 1 + ts.length * (1 + todoWeight rs n body)
  -- A resource still to be paid outweighs all that the spell does.
  | .window _ => 1
  | .cast _ spec ts _ => if 0 < (spec.cost.resource.map (·.2)).getD 0 then 1
      else 1 + ts.length * (rs.fire n + (1 + todoWeight rs n spec.body))

def stackWeight (rs : RuleSet) (n : Nat) (fs : List Frame) : Nat := (fs.map (·.weight rs n)).sum

def TurnBudget.weight (rs : RuleSet) (n : Nat) (b : TurnBudget) : Nat :=
  rs.worth n 2 * b.actions + rs.worth n 1 * b.bonusActions +
    rs.worth n 0 * (b.reactions + b.attacksLeft + b.movement + b.extras) + rs.worth n 2 * b.legendary

/-- What all the uses are worth, see `Resource.value`. -/
def usesTotal (l : List (Resource × Nat)) : Nat := (l.map fun x => x.1.value * x.2).sum

theorem Resource.value_pos (r : Resource) : 1 ≤ r.value := by
  unfold value slotLevel isSlot; split <;> simp_all; omega

/-- What a price takes of them. -/
def Cost.spent (p : Cost) : Nat := (p.resource.map fun x => x.1.value * x.2).getD 0

theorem Cost.count_le_spent (p : Cost) : (p.resource.map (·.2)).getD 0 ≤ p.spent := by
  unfold spent; cases p.resource with
  | none => exact Nat.le_refl _
  | some x => exact Nat.le_mul_of_pos_left _ x.1.value_pos

def Creature.weight (rs : RuleSet) (n : Nat) (c : Creature) : Nat :=
  c.budget.weight rs n + rs.worth n 3 * usesTotal c.resources

def State.total (w : Creature → Nat) (s : State) : Nat := (s.roster.map w).sum

/-- What all creatures together may still spend. -/
def State.energy (rs : RuleSet) (n : Nat) (s : State) : Nat := s.total (·.weight rs n)

/-- Creatures that a waiting frame may still bring in. -/
def Frame.arrivals : Frame → Nat
  | .proc _ todo => Dnd.arrivals todo
  | .offer .. | .window _ => 0
  | .volley _ _ ts _ body => ts.length * Dnd.arrivals body
  -- Whoever a spell summons takes the seat that its unspent resource keeps.
  | .cast .. => 0

def stackArrivals (fs : List Frame) : Nat := (fs.map (·.arrivals)).sum

/-- Creatures here, and those that all resources together can bring in. Every rule that
summons costs a resource, and who is summoned has none. -/
def State.seats (rs : RuleSet) (s : State) : Nat :=
  s.roster.length + rs.maxArrivals * s.total (usesTotal ·.resources)

/-- No roster is ever larger. -/
def State.room (rs : RuleSet) (s : State) : Nat := s.seats rs + stackArrivals s.stack

/-- What ending the turn may put on the stack, as long as it is not ended. -/
def State.clockFuel (rs : RuleSet) (n : Nat) (s : State) : Nat :=
  if s.ending then 0 else 1 + rs.fire n + n

/-- The decreasing measure, and the bound on the inputs left in this turn. -/
def State.fuel (rs : RuleSet) (s : State) : Nat :=
  s.energy rs (s.room rs) + stackWeight rs (s.room rs) s.stack + s.clockFuel rs (s.room rs)

@[simp] theorem todoWeight_nil (rs : RuleSet) (n : Nat) : todoWeight rs n [] = 0 := rfl
@[simp] theorem todoWeight_cons (rs : RuleSet) (n : Nat) (i : Instr) (is : List Instr) :
    todoWeight rs n (i :: is) = i.weight rs n + todoWeight rs n is := by simp [todoWeight]
@[simp] theorem todoWeight_append (rs : RuleSet) (n : Nat) (is js : List Instr) :
    todoWeight rs n (is ++ js) = todoWeight rs n is + todoWeight rs n js := by simp [todoWeight]
@[simp] theorem stackWeight_nil (rs : RuleSet) (n : Nat) : stackWeight rs n [] = 0 := rfl
@[simp] theorem stackWeight_cons (rs : RuleSet) (n : Nat) (f : Frame) (fs : List Frame) :
    stackWeight rs n (f :: fs) = f.weight rs n + stackWeight rs n fs := by simp [stackWeight]
@[simp] theorem stackWeight_append (rs : RuleSet) (n : Nat) (fs gs : List Frame) :
    stackWeight rs n (fs ++ gs) = stackWeight rs n fs + stackWeight rs n gs := by
  simp [stackWeight]

@[simp] theorem arrivals_nil : arrivals [] = 0 := rfl
@[simp] theorem arrivals_cons (i : Instr) (is : List Instr) :
    arrivals (i :: is) = i.op.arrivals + arrivals is := by simp [arrivals]
@[simp] theorem arrivals_append (is js : List Instr) : arrivals (is ++ js) = arrivals is + arrivals js := by
  simp [arrivals]
@[simp] theorem stackArrivals_nil : stackArrivals [] = 0 := rfl
@[simp] theorem stackArrivals_cons (f : Frame) (fs : List Frame) :
    stackArrivals (f :: fs) = f.arrivals + stackArrivals fs := by simp [stackArrivals]
@[simp] theorem stackArrivals_append (fs gs : List Frame) :
    stackArrivals (fs ++ gs) = stackArrivals fs + stackArrivals gs := by simp [stackArrivals]

theorem State.length_le_room (rs : RuleSet) (s : State) : s.roster.length ≤ s.room rs := by
  unfold room seats; omega

/-! ### More room makes everything heavier -/

section Mono
variable (rs : RuleSet) {m n : Nat} (h : m ≤ n)
include h

theorem RuleSet.fire_mono : rs.fire m ≤ rs.fire n := rs.heat_mono_room n h 3

theorem RuleSet.worth_mono_room (k : Nat) : rs.worth m k ≤ rs.worth n k := by
  have hs : rs.maxSize m ≤ rs.maxSize n := by
    unfold maxSize
    refine Nat.add_le_add_left (Nat.max_le.mpr ⟨Nat.le_max_left .., Nat.le_trans ?_ (Nat.le_max_right ..)⟩) 1
    induction rs.reactions with
    | nil => exact Nat.le_refl _
    | cons r l ih =>
      have := Nat.mul_le_mul_right (1 + r.body.length) (Nat.add_le_add_left h 1)
      simp only [listMax, List.map_cons, List.foldr_cons] at *; omega
  have := Nat.mul_le_mul hs (Nat.add_le_add_left (Nat.mul_le_mul_left 5 (rs.fire_mono h)) 5)
  exact Nat.mul_le_mul_right _ (Nat.add_le_add_right this 1)

theorem todoWeight_mono (is : List Instr) : todoWeight rs m is ≤ todoWeight rs n is := by
  -- Not by `rfl`: the kernel would compare the weights for `m` and `n`.
  induction is with
  | nil => simp [todoWeight]
  | cons i is ih =>
    have : i.weight rs m ≤ i.weight rs n := by
      have : i.op.fires rs m ≤ i.op.fires rs n := by
        have := rs.heat_mono_room n h
        have h₀ := this 0; have h₁ := this 1; have h₂ := this 2; have h₃ := this 3
        cases i.op <;> (try (rename Deed => x; cases x)) <;> simp only [Op.fires] <;> omega
      unfold Instr.weight
      split <;> first
        | exact Nat.add_le_add_right (Nat.add_le_add_left this 1) 0
        | exact Nat.add_le_add (Nat.add_le_add_left this 1)
            (Nat.mul_le_mul_left (Amount.bound rs ‹_›) (rs.worth_mono_room h (Counter.rank ‹_› - 1)))
    simp only [todoWeight_cons]; exact Nat.add_le_add this ih

theorem stackWeight_mono (fs : List Frame) : stackWeight rs m fs ≤ stackWeight rs n fs := by
  induction fs with
  | nil => simp [stackWeight]
  | cons f fs ih =>
    have : f.weight rs m ≤ f.weight rs n := by
      cases f with
      | offer _ spec _ =>
        simp only [Frame.weight]; split
        · exact Nat.le_refl _
        · exact Nat.add_le_add_left (todoWeight_mono rs h spec.body) 2
      | window => simp only [Frame.weight]; exact Nat.le_refl _
      | proc _ todo => simp only [Frame.weight]; exact Nat.add_le_add_left (todoWeight_mono rs h todo) 1
      | volley _ _ ts _ body =>
        simp only [Frame.weight]
        exact Nat.add_le_add_left (Nat.mul_le_mul_left ts.length (Nat.add_le_add_left (todoWeight_mono rs h body) 1)) 1
      | cast _ spec ts _ =>
        simp only [Frame.weight]; split
        · exact Nat.le_refl _
        · exact Nat.add_le_add_left (Nat.mul_le_mul_left ts.length (Nat.add_le_add (rs.fire_mono h)
            (Nat.add_le_add_left (todoWeight_mono rs h spec.body) 1))) 1
    simp only [stackWeight_cons]; exact Nat.add_le_add this ih

theorem Creature.weight_mono (c : Creature) : c.weight rs m ≤ c.weight rs n := by
  have := rs.worth_mono_room h
  exact Nat.add_le_add (Nat.add_le_add (Nat.add_le_add (Nat.add_le_add (Nat.mul_le_mul_right _ (this 2))
    (Nat.mul_le_mul_right _ (this 1))) (Nat.mul_le_mul_right _ (this 0))) (Nat.mul_le_mul_right _ (this 2)))
      (Nat.mul_le_mul_right _ (this 3))

theorem State.energy_mono (s : State) : s.energy rs m ≤ s.energy rs n := by
  unfold energy total
  induction s.roster with
  | nil => simp
  | cons c l ih => simp only [List.map_cons, List.sum_cons]; exact Nat.add_le_add (c.weight_mono rs h) ih

theorem State.clockFuel_mono (s : State) : s.clockFuel rs m ≤ s.clockFuel rs n := by
  have := rs.fire_mono h
  unfold clockFuel; split <;> omega

end Mono

/-- The fuel is at most what it is with more room. -/
theorem State.fuel_le {rs : RuleSet} {s : State} {n : Nat} (h : s.room rs ≤ n) :
    s.fuel rs ≤ s.energy rs n + stackWeight rs n s.stack + s.clockFuel rs n := by
  have := s.energy_mono rs h; have := stackWeight_mono rs h s.stack; have := s.clockFuel_mono rs h
  unfold fuel; omega

theorem State.burns {rs : RuleSet} {s t : State} (h : t.room rs ≤ s.room rs)
    (hlt : t.energy rs (s.room rs) + stackWeight rs (s.room rs) t.stack + t.clockFuel rs (s.room rs) <
      s.fuel rs) : t.fuel rs < s.fuel rs ∧ t.room rs ≤ s.room rs :=
  ⟨Nat.lt_of_le_of_lt (State.fuel_le h) hlt, h⟩

theorem stackWeight_flatMap (rs : RuleSet) (n : Nat) {ts : List CreatureId}
    {g : CreatureId → List Frame} {w : Nat} (h : ∀ t ∈ ts, stackWeight rs n (g t) ≤ w) :
    stackWeight rs n (ts.flatMap g) ≤ ts.length * w := by
  induction ts with
  | nil => simp
  | cons t ts ih =>
    have := ih fun u hu => h u (by simp [hu]); have := h t (by simp)
    simp only [List.flatMap_cons, stackWeight_append, List.length_cons, Nat.add_mul]; omega

theorem length_eraseDups (l : List CreatureId) : l.eraseDups.length ≤ l.length := by
  induction h : l.length using Nat.strongRecOn generalizing l with
  | _ n ih =>
    cases l with
    | nil => simp
    | cons a l =>
      have hf := List.length_filter_le (fun b => !b == a) l
      simp only [List.length_cons] at h
      have := ih _ (by omega) (l.filter fun b => !b == a) rfl
      rw [List.eraseDups_cons, List.length_cons]; omega

theorem Frame.weight_pos (rs : RuleSet) (n : Nat) (f : Frame) : 1 ≤ f.weight rs n := by
  cases f <;> simp [Frame.weight]
  all_goals split <;> omega

/-- The stack is never deeper than its weight. -/
theorem length_le_stackWeight (rs : RuleSet) (n : Nat) (fs : List Frame) :
    fs.length ≤ stackWeight rs n fs := by
  induction fs with
  | nil => simp
  | cons f fs ih => have := f.weight_pos rs n; simp; omega

/-! ## Energy under the state changes -/

section Energy
variable {rs : RuleSet} {n : Nat}

theorem State.total_update (w : Creature → Nat) {s : State} {id : CreatureId} {c : Creature}
    (hc : s.creature? id = some c) (f : Creature → Creature) :
    (s.updateCreature id f).total w + w c = s.total w + w (f c) := by
  unfold total updateCreature creature? at *
  dsimp only
  generalize s.roster = l at *
  induction l generalizing id with
  | nil => simp at hc
  | cons a l ih =>
    cases id with
    | zero => simp at hc; subst hc; simp; omega
    | succ id =>
      have := ih (id := id) (by simpa using hc)
      simp only [List.modify_succ_cons, List.map_cons, List.sum_cons]; omega

theorem State.energy_update {s : State} {id : CreatureId} {c : Creature}
    (hc : s.creature? id = some c) (f : Creature → Creature) :
    (s.updateCreature id f).energy rs n + c.weight rs n =
      s.energy rs n + (f c).weight rs n := total_update _ hc f

/-- A quantity that only budget and resources matter for. -/
def Purse (w : Creature → Nat) : Prop :=
  ∀ c d : Creature, c.budget = d.budget → c.resources = d.resources → w c = w d

theorem purse_weight : Purse (·.weight rs n) := fun c d h k => by simp [Creature.weight, h, k]
theorem purse_uses : Purse (usesTotal ·.resources) := fun _ _ _ k => congrArg usesTotal k

section Total
variable {w : Creature → Nat}

theorem State.total_update_same (s : State) (id : CreatureId) {f : Creature → Creature}
    (hf : ∀ c, w (f c) = w c) : (s.updateCreature id f).total w = s.total w := by
  cases hc : s.creature? id with
  | none => rw [updateCreature_out_of_range _ _ _ (by simpa [creature?] using hc)]
  | some c => have := total_update w hc f; rw [hf] at this; omega

variable (hw : Purse w)
include hw

theorem State.total_mapEffects (s : State) (f : List EffectInstance → List EffectInstance) :
    (s.mapEffects f).total w = s.total w := by
  unfold total mapEffects; dsimp only
  rw [List.map_map]; congr 1; exact List.map_congr_left fun c _ => hw _ _ rfl rfl

theorem State.total_dropConcentration (s : State) (id : CreatureId) :
    (s.dropConcentration id).total w = s.total w := by
  unfold total dropConcentration; dsimp only
  congr 1
  refine List.ext_getElem? fun j => ?_
  simp only [List.getElem?_map, List.getElem?_mapIdx, Option.map_map]
  congr 1; funext c; exact hw _ _ (by dsimp only; split <;> rfl) (by dsimp only; split <;> rfl)

theorem State.total_lapse (s : State) (id : CreatureId) : (s.lapse id).total w = s.total w := by
  unfold lapse; split
  · exact s.total_dropConcentration hw id
  · exact s.total_mapEffects hw _

theorem State.total_dismiss (s : State) (id t : CreatureId) :
    (s.dismiss id t).total w = s.total w := by
  unfold dismiss; repeat' split
  all_goals first | rfl | (rw [total_mapEffects hw]; exact total_update_same _ _ fun _ => by exact hw _ _ rfl rfl)

theorem State.total_transform (s : State) (id : CreatureId) (x : Sheet) :
    (s.reshape id x).total w = s.total w := by
  rcases s.reshape_cases id x with h | h <;> rw [h]
  exact total_update_same _ _ fun c => hw _ _ (by unfold Creature.transform; split <;> rfl)
    (by unfold Creature.transform; split <;> rfl)

theorem State.total_revert (s : State) (id : CreatureId) :
    (s.updateCreature id Creature.revert).total w = s.total w :=
  total_update_same _ _ fun c => hw _ _ (by unfold Creature.revert; repeat' split
                                            all_goals rfl)
    (by unfold Creature.revert; repeat' split
        all_goals rfl)

theorem State.total_dealDamage (s : State) (t : CreatureId) (m : Nat)
    (crit : Bool) (drain : Nat) : (s.dealDamage t m crit drain).total w = s.total w := by
  have h : ((s.updateCreature t (·.wound m crit drain)).updateCreature t
      (Creature.jolt m)).total w = s.total w := by
    rw [total_update_same _ _ fun _ => by unfold Creature.jolt; split <;> exact hw _ _ rfl rfl,
      total_update_same _ _ fun c => by
        exact hw _ _ ((HpChange.damage m crit drain).budget c) ((HpChange.damage m crit drain).resources c)]
  unfold dealDamage untether; dsimp only
  split
  · exact h
  · rw [total_mapEffects hw, total_dropConcentration hw, total_update_same _ _ fun _ => by
        unfold Creature.fall; split <;> exact hw _ _ rfl rfl,
      total_update_same _ _ fun _ => by exact hw _ _ rfl rfl, h]

/-- Dice never touch counters or resources. -/
theorem resolve_total (s : State) (ctx : Ctx) (i : Instr) (input : Input) (held : Bool) :
    (resolve rs s ctx i input held).1.total w = s.total w := by
  unfold resolve
  split
  · rw [State.total_update_same _ _ fun _ => by exact hw _ _ rfl rfl,
      State.total_update_same _ _ fun _ => by exact hw _ _ rfl rfl]
  · exact State.total_update_same _ _ fun _ => by exact hw _ _ rfl rfl
  iterate 3
    · rcases (attempt_state rs s ctx _ _ _ _ _).1 with h | h <;> rw [h]
      exact State.total_update_same _ _ fun _ => by exact hw _ _ rfl rfl
  · dsimp only; split
    · exact State.total_update_same _ _ fun _ => by exact hw _ _ rfl rfl
    · rw [State.total_update_same _ _ fun _ => by exact hw _ _ rfl rfl]
      generalize hr : rs.deal s _ _ = r
      rcases (deal_cases hr).1 with h | ⟨_, _, _, h⟩ <;> rw [h]; exact s.total_dealDamage hw ..
  iterate 2
    · dsimp only
      generalize hr : rs.deal s _ _ = r
      rcases (deal_cases hr).1 with h | ⟨_, _, _, h⟩ <;> rw [h]; exact s.total_dealDamage hw ..
  · exact State.total_update_same _ _ fun _ => by exact hw _ _ (by simp) (by simp)
  · rename_i first _ extra _ _ _
    exact State.total_update_same _ _ fun c => by
      exact hw _ _ (HpChange.budget (.deathSave _ _) c) (HpChange.resources (.deathSave _ _) c)
  · exact State.total_update_same _ _ fun c => by
      unfold Creature.recover; split <;> exact hw _ _ rfl rfl
  · rfl
  · split
    · generalize hr : rs.deal s _ _ = r
      rcases (deal_cases hr).1 with h | ⟨_, _, _, h⟩ <;> rw [h]; exact s.total_dealDamage hw ..
    · rfl
  · split
    · exact s.total_dealDamage hw ..
    · rfl
  · exact State.total_update_same _ _ fun _ => by exact hw _ _ (by simp) (by simp)
  · rfl
  · exact State.total_update_same _ _ fun _ => by exact hw _ _ (by simp) (by simp)
  · rcases (does_cases rs s ctx _ _).1 with h | ⟨_, _, _, h⟩ | h | ⟨_, h⟩ | ⟨_, _, h⟩ <;> rw [h]
    · exact s.total_dealDamage hw ..
    · exact State.total_update_same _ _ fun _ => by exact hw _ _ rfl rfl
    · exact State.total_update_same _ _ fun c => by unfold Creature.stabilize; split <;> exact hw _ _ rfl rfl
    · exact State.total_update_same _ _ fun _ => by exact hw _ _ (by simp) (by simp)
  · rfl
  · rfl

theorem State.total_installSourceEffect (s : State) (a : CreatureId) (spec : ActionSpec) (fs : Facts) :
    (s.installSourceEffect a spec fs).total w = s.total w := by
  unfold installSourceEffect
  split
  · rfl
  · split
    · rfl
    · exact s.total_update_same a (fun _ => hw _ _ rfl rfl)

theorem State.total_giveEffect (s : State) (t : CreatureId) (k : EffectKind) (x : CreatureId) (l : Option Nat) :
    (s.giveEffect t k x l).total w = s.total w := by
  have h := s.total_update_same t (w := w) (f := (·.gainEffect k x (k.expiry.clock x t) (s.owns k x t) l)) fun _ => by exact hw _ _ rfl rfl
  unfold giveEffect; split
  · rfl
  dsimp only; unfold untether
  split
  · rw [total_mapEffects hw, total_lapse hw, total_update_same _ _ fun _ => by exact hw _ _ rfl rfl, h]
  · exact h

end Total

/-- Who is summoned brings neither budget nor resources. -/
theorem State.total_summon {w : Creature → Nat} (s : State) (id : CreatureId) {c : Creature}
    (k : EffectKind) (hw : ∀ x, w (c.arrive x id k) = 0) : (s.summon id c k).total w = s.total w := by
  unfold summon; repeat' split
  all_goals first | rfl | simp [total, join, hw]

theorem Creature.arrive_bare {c : Creature} (h : c.resources = []) (x : Team) (id : CreatureId)
    (k : EffectKind) : usesTotal (c.arrive x id k).resources = 0 ∧
      (c.arrive x id k).weight rs n = 0 := by
  have h : (c.arrive x id k).resources = [] := h
  constructor
  · rw [h]; rfl
  · unfold weight; rw [h]; simp [arrive, usesTotal, TurnBudget.weight]

theorem Op.diceWF_summon {c : Creature} {k : EffectKind} (h : (Op.summon c k).diceWF = true) :
    c.WF ∧ c.life = .alive ∧ c.resources = [] ∧ k.expiry = .never ∧ k.endsOn = [] := by
  simp only [Op.diceWF, Creature.summonable, Bool.and_eq_true, decide_eq_true_eq, beq_iff_eq] at h
  exact ⟨h.1.1.1, h.1.1.2.1, h.1.1.2.2, h.1.2, h.2⟩

/-- What the answers to a trigger can weigh. Whoever is brought down has been damaged, too. -/
def Trigger.cost (rs : RuleSet) (n : Nat) (t : Trigger) : Nat :=
  if t = .dropped then 2 * rs.heat n 1 else rs.heat n t.level

theorem deal_costs {rs : RuleSet} {n : Nat} {t : Option Trigger}
    (h : t = none ∨ t = some .damaged ∨ t = some .dropped ∨ t = some .wouldTake ∨ t = some .wouldDrop) :
    (t.map (·.cost rs n)).getD 0 ≤ if t = some .wouldDrop ∨ t = some .wouldTake then rs.heat n 1 else 2 * rs.heat n 1 := by
  rcases h with rfl | rfl | rfl | rfl | rfl <;> simp [Trigger.cost, Trigger.level]
  omega

/-- Damage that the target absorbs leaves one operation more. -/
theorem later_weight (i : Instr) (t : Option Trigger) (b : Bool) : todoWeight rs n (i.later t b) ≤ todoWeight rs n (i.wait t) + b.toNat ∧
    ((∀ ps half, i.op ≠ .damage ps half) → (∀ a dc half, i.op ≠ .saveDamage a dc half) → (∀ half, i.op ≠ .land half) →
      todoWeight rs n (i.later t b) = todoWeight rs n (i.wait t)) := by
  unfold Instr.later
  constructor
  · cases b <;> split <;> simp [todoWeight, Instr.weight, Op.fires]
  · intro h₁ h₂ h₃
    split <;> simp_all [todoWeight]

/-- What an operation has fired and what it leaves to do are paid for by its own weight. -/
theorem resolve_fires (s : State) (ctx : Ctx) (i : Instr) (input : Input) (held : Bool) :
    ((resolve rs s ctx i input held).2.2.map (·.cost rs n)).getD 0 +
      todoWeight rs n (i.later (resolve rs s ctx i input held).2.2 (0 < (resolve rs s ctx i input held).2.1.soaked)) + 1 ≤ i.weight rs n := by
  have hw : 1 + i.op.fires rs n ≤ i.weight rs n := Nat.le_add_right ..
  refine Nat.le_trans ?_ hw
  have fall : ∀ op : Op, op = .fall → todoWeight rs n [{ op }] = 1 + 2 * rs.heat n 1 := by
    rintro _ rfl; simp [todoWeight, Instr.weight, Op.fires]
  have sink : ∀ op : Op, op = .sink → todoWeight rs n [{ op }] = 1 + (rs.heat n 1 + (1 + 2 * rs.heat n 1)) := by
    rintro _ rfl; simp [todoWeight, Instr.weight, Op.fires]
  have dealt : ∀ (x : Ctx) (p : Blow), (∃ ps half, i.op = .damage ps half) ∨ (∃ half, i.op = .land half) ∨
      (∃ a dc half, i.op = .saveDamage a dc half) →
      ((rs.deal s x p).2.2.map (·.cost rs n)).getD 0 + todoWeight rs n (i.later (rs.deal s x p).2.2 (0 < (rs.deal s x p).2.1.soaked)) + 1 ≤
        1 + (rs.heat n 1 + (1 + (rs.heat n 1 + (1 + 2 * rs.heat n 1))) + 1) := by
    intro x p hop
    have h := (deal_cases (rs := rs) (s := s) (x := x) (p := p) rfl).2.2
    have hc := deal_costs (rs := rs) (n := n) h
    have hb := (later_weight (rs := rs) (n := n) i (rs.deal s x p).2.2 (0 < (rs.deal s x p).2.1.soaked)).1
    have hbb := Bool.toNat_le (decide (0 < (rs.deal s x p).2.1.soaked))
    refine Nat.le_trans (Nat.add_le_add_right (Nat.add_le_add_left hb _) 1) ?_
    generalize (rs.deal s x p).2.2 = t at *
    have hl : todoWeight rs n (i.wait t) = if t = some .wouldDrop then 1 + 2 * rs.heat n 1 else
        if t = some .wouldTake then 1 + (rs.heat n 1 + (1 + 2 * rs.heat n 1)) else 0 := by
      rcases hop with ⟨_, _, hop⟩ | ⟨_, hop⟩ | ⟨_, _, _, hop⟩ <;> rcases h with rfl | rfl | rfl | rfl | rfl <;>
        simp [Instr.wait, hop, fall, sink]
    rw [hl]; clear hl hb
    rcases h with rfl | rfl | rfl | rfl | rfl <;> simp at hc ⊢ <;> omega
  unfold resolve
  split <;> rename_i hop
  case h_3 | h_4 | h_5 =>
    rcases (attempt_state rs s ctx _ _ _ _ _).2.2.2.2 with h | h | h <;> rw [h, (later_weight i _ _).2 (by simp [hop]) (by simp [hop]) (by simp [hop])] <;> unfold Instr.wait <;> rw [hop] <;>
      simp [Op.fires, Trigger.level, Trigger.cost, todoWeight] <;> omega
  case h_6 =>
    dsimp only; split
    · simp [Instr.later, Instr.wait, hop, Op.fires, Trigger.cost, Trigger.level, todoWeight, Instr.weight]; omega
    · refine Nat.le_trans (dealt _ _ (.inr (.inr ⟨_, _, _, hop⟩))) ?_
      simp only [hop, Op.fires]; omega
  case h_7 =>
    refine Nat.le_trans (dealt _ _ (.inr (.inl ⟨_, hop⟩))) ?_
    simp only [hop, Op.fires]; omega
  case h_8 =>
    refine Nat.le_trans (dealt _ _ (.inl ⟨_, _, hop⟩)) ?_
    simp only [hop, Op.fires]; omega
  case h_13 =>
    split
    · rename_i p _
      have h := (deal_cases (rs := rs) (s := s) (x := ctx) (p := { p with asked := true }) rfl).2.2
      have hn := deal_asked rs s ctx p
      have hc := deal_costs (rs := rs) (n := n) h
      rw [(later_weight i _ _).2 (by simp [hop]) (by simp [hop]) (by simp [hop])]
      generalize (rs.deal s ctx { p with asked := true }).2.2 = t at *
      rcases h with rfl | rfl | rfl | rfl | rfl <;> simp [Instr.wait, hop, Op.fires, todoWeight, Instr.weight] at hn hc ⊢ <;> omega
    · rw [(later_weight i _ _).2 (by simp [hop]) (by simp [hop]) (by simp [hop])]
      simp [Instr.wait, hop, Op.fires, todoWeight]
  case h_18 =>
    rename Deed => x
    rcases (does_cases rs s ctx _ x).2.2 with h | ⟨hh, h⟩ | ⟨t, rfl, h⟩
    rotate_left
    · cases x <;> simp [Deed.hurts] at hh <;> rcases h with h | h <;>
        rw [h, (later_weight i _ _).2 (by simp [hop]) (by simp [hop]) (by simp [hop])] <;> unfold Instr.wait <;> rw [hop] <;>
        simp [Op.fires, Trigger.level, Trigger.cost, todoWeight] <;> omega
    all_goals
      rw [h, (later_weight i _ _).2 (by simp [hop]) (by simp [hop]) (by simp [hop])] <;> unfold Instr.wait <;> rw [hop] <;>
      simp [Op.fires, Trigger.level, Trigger.cost, todoWeight] <;> omega
  case h_20 =>
    -- The operation got something that is no answer. The interpreter does not let it come to that.
    clear hop
    cases i with | mk op g =>
    cases op <;> (try (rename Deed => x; cases x)) <;> simp only [Instr.later, Instr.wait, Option.map_none, Option.getD_none, Nat.zero_add] <;>
      first | (split <;> simp [todoWeight, Instr.weight, Op.fires] <;> omega) | (simp [todoWeight, Op.fires]; done) | (simp [todoWeight, Op.fires]; omega)
  all_goals rw [(later_weight i _ _).2 (by simp [hop]) (by simp [hop]) (by simp [hop])]
  all_goals unfold Instr.wait; simp only [hop]
  all_goals repeat' split
  all_goals simp_all [Op.fires, Trigger.level, Trigger.cost, todoWeight, Instr.weight, State.takes]
  all_goals repeat' split
  all_goals first | omega | (simp_all; done) | (simp_all; omega)

/-- Nobody joins by what is left. -/
@[simp] theorem later_arrivals (i : Instr) (t : Option Trigger) (b : Bool) : arrivals (i.later t b) = 0 := by
  unfold Instr.later Instr.wait; cases b <;> split <;> split <;> rfl

theorem listMax_mono {l m : List Nat} (h : ∀ x ∈ l, x ∈ m) : listMax l ≤ listMax m := by
  induction l with
  | nil => exact Nat.zero_le _
  | cons a l ih =>
    have h₁ := le_listMax (h a (by simp))
    have h₂ := ih fun x hx => h x (by simp [hx])
    simp only [listMax, List.foldr_cons] at *; omega

theorem Amount.eval_le (c : Creature) (a : Amount) : a.eval rs c ≤ a.bound rs := by
  cases a with
  | flat | plain => exact Nat.le_refl _
  | extraAttacks =>
    refine listMax_mono fun x hx => ?_
    simp only [List.mem_map, List.mem_filter] at hx ⊢
    obtain ⟨p, ⟨hp, _⟩, rfl⟩ := hx
    exact ⟨p, hp, rfl⟩
  | speed | halfSpeed => exact Nat.min_le_left ..
  | multiattack =>
    unfold eval bound RuleSet.multiattack RuleSet.maxMulti
    cases h : ((rs.passives.filter (·.feature ∈ c.features)).map (·.multiattack)).find? (· ≠ []) with
    | none => exact Nat.zero_le _
    | some l =>
      obtain ⟨p, hp, rfl⟩ := List.mem_map.mp (List.mem_of_find?_eq_some h)
      exact le_listMax (List.mem_map_of_mem (f := fun p : Passive => p.multiattack.length)
        (List.mem_filter.mp hp).1)

/-- Naming the owed attacks changes none of the counters. -/
@[simp] theorem Creature.weight_owe (c : Creature) (names : Option (List (List Nat))) (k : Nat) :
    (c.owe names k).weight rs n = c.weight rs n := rfl

theorem Creature.weight_gain (c : Creature) (counter : Counter) (k : Nat) :
    (c.gain counter k).weight rs n ≤
      c.weight rs n + k * rs.worth n (counter.rank - 1) := by
  cases counter <;>
    simp only [weight, gain, TurnBudget.gain, TurnBudget.weight, Counter.rank, Nat.mul_add,
      Nat.reduceSub, Nat.mul_comm k, Nat.sub_self] <;> omega

/-- To lose a counter makes nobody heavier. -/
theorem Creature.weight_forfeit (c : Creature) (p : TurnBudget) :
    (c.pay { budget := p }).weight rs n ≤ c.weight rs n := by
  have h (k a b : Nat) : k * (a - b) ≤ k * a := Nat.mul_le_mul_left _ (Nat.sub_le ..)
  have h₁ := h (rs.worth n 2) c.budget.actions p.actions
  have h₂ := h (rs.worth n 1) c.budget.bonusActions p.bonusActions
  have h₃ := h (rs.worth n 0) c.budget.reactions p.reactions
  have h₄ := h (rs.worth n 0) c.budget.attacksLeft p.attacksLeft
  have h₅ := h (rs.worth n 0) c.budget.movement (c.stepsDue { budget := p })
  have h₆ := h (rs.worth n 0) c.budget.extras p.extras
  have h₇ := h (rs.worth n 2) c.budget.legendary p.legendary
  simp only [weight, pay, TurnBudget.weight, TurnBudget.minus, Nat.mul_add] at *
  omega

theorem Creature.weight_note (c : Creature) (m : Mark) :
    (c.pay { marks := [m] }).weight rs n = c.weight rs n := by
  simp [weight, pay, TurnBudget.weight, TurnBudget.minus, stepsDue]

/-- An automatic operation creates no more than it weighs. -/
theorem usesTotal_spend {r : Resource} {m : Nat} {l : List (Resource × Nat)}
    (h : m ≤ usesOf r l) : usesTotal (spendUses r m l) + r.value * m = usesTotal l := by
  induction l with
  | nil => simp [usesOf] at h; simp [h, spendUses]
  | cons p l ih =>
    obtain ⟨k, v⟩ := p
    simp only [usesOf, spendUses] at *
    split
    · rename_i hk; subst hk
      rw [ite_eq_left rfl] at h; simp only [usesTotal, List.map_cons, List.sum_cons]
      have := congrArg (k.value * ·) (Nat.sub_add_cancel h)
      simp only [Nat.mul_add] at this; omega
    · rw [ite_eq_right ‹_›] at h
      have := ih h
      simp only [usesTotal, List.map_cons, List.sum_cons] at *; omega

theorem usesTotal_grant (r : Resource) (m : Nat) (l : List (Resource × Nat)) :
    usesTotal (grantUses r m l) = usesTotal l + r.value * m := by
  induction l with
  | nil => unfold grantUses; split <;> simp_all [usesTotal]
  | cons p l ih =>
    obtain ⟨k, v⟩ := p
    simp only [grantUses]; split
    · rename_i hk; subst hk; simp only [usesTotal, List.map_cons, List.sum_cons, Nat.mul_add]; omega
    · simp only [usesTotal, List.map_cons, List.sum_cons] at *; omega

/-- An exchange never gains: what comes in is worth no more than what goes out. -/
theorem Creature.uses_exchange {r r' : Resource} {n m : Nat} {most : Option Bonus} (h : r'.value * m ≤ r.value * n)
    (c : Creature) : usesTotal (c.exchange r n r' m most).resources ≤ usesTotal c.resources := by
  unfold exchange; split
  · rename_i hn
    have h₁ := usesTotal_spend (r := r) (m := n) (l := c.resources) hn
    dsimp only
    rw [usesTotal_grant]
    have h₂ := Nat.mul_le_mul_left r'.value (Nat.min_le_left m ((most.map fun (b : Bonus) => ((max 1 (b.eval c)) - c.uses r').toNat).getD m))
    omega
  · exact Nat.le_refl _

theorem exec_energy (s : State) (ctx : Ctx) {i : Instr} (hi : i.op.diceWF = true) :
    (exec rs s ctx i).energy rs n + 1 ≤ s.energy rs n + i.weight rs n := by
  have hw : 1 ≤ i.weight rs n := by unfold Instr.weight; omega
  unfold exec
  split
  · omega
  · dsimp only
    split
    · exact Nat.add_le_add (Nat.le_of_eq (s.total_giveEffect purse_weight _ _ _ _)) hw
    · exact Nat.add_le_add (Nat.le_of_eq (s.total_lapse purse_weight _)) hw
    · unfold State.energy; rw [State.total_update_same _ _ fun _ => by rfl]; omega
    · -- A mark is no part of the energy.
      unfold State.energy; rw [State.total_update_same _ _ fun c => c.weight_note _]
      exact Nat.add_le_add_left hw _
    · refine Nat.add_le_add ?_ hw
      cases hc : s.creature? ctx.target with
      | none => rw [State.updateCreature_out_of_range _ _ _ (by simpa [State.creature?] using hc)]; exact Nat.le_refl _
      | some c =>
        rename_i p _
        have h := State.energy_update (rs := rs) (n := n) hc (Creature.pay { budget := p })
        have := c.weight_forfeit (rs := rs) (n := n) p
        omega
    · rename_i r m r' m' most hop
      rw [hop] at hi
      refine Nat.add_le_add ?_ hw
      cases hc : s.creature? ctx.source with
      | none => rw [State.updateCreature_out_of_range _ _ _ (by simpa [State.creature?] using hc)]; exact Nat.le_refl _
      | some c =>
        have h := State.energy_update (rs := rs) (n := n) hc (Creature.exchange r m r' m' most)
        have : (c.exchange r m r' m' most).weight rs n ≤ c.weight rs n := by
          have hu := Nat.mul_le_mul_left (rs.worth n 3) (Creature.uses_exchange (most := most) (of_decide_eq_true hi) c)
          have hb : (c.exchange r m r' m' most).budget = c.budget := by
            obtain ⟨l, h⟩ := c.exchange_uses r m r' m' most; rw [h]
          unfold Creature.weight; rw [hb]; omega
        omega
    · rename_i counter amount hop
      simp only [Instr.weight, hop]
      cases hc : s.creature? ctx.source with
      | none =>
        rw [State.updateCreature_out_of_range _ _ _ (by simpa [State.creature?] using hc)]; omega
      | some c =>
        have h := State.energy_update (rs := rs) (n := n) hc
          fun c => (c.gain counter (amount.eval rs c)).owe (amount.names rs c) amount.mundane
        have := Nat.mul_le_mul_right (rs.worth n (counter.rank - 1)) (amount.eval_le (rs := rs) c)
        have hg := Creature.weight_gain (rs := rs) (n := n) c counter (amount.eval rs c)
        rw [Creature.weight_owe] at h; omega
    · rename_i hop
      rw [hop] at hi
      exact Nat.add_le_add (Nat.le_of_eq (s.total_summon (w := (·.weight rs n)) _ _ fun x =>
        (Creature.arrive_bare (Op.diceWF_summon hi).2.2.1 x _ _).2)) hw
    · exact Nat.add_le_add (Nat.le_of_eq (s.total_dismiss purse_weight _ _)) hw
    · exact Nat.add_le_add (Nat.le_of_eq (s.total_transform purse_weight _ _)) hw
    · exact Nat.add_le_add (Nat.le_of_eq (s.total_revert purse_weight _)) hw
    all_goals omega

/-- Whoever joins takes a seat that the operation had reserved. -/
theorem exec_seats (s : State) (ctx : Ctx) {i : Instr} (hi : i.op.diceWF = true) :
    (exec rs s ctx i).seats rs ≤ s.seats rs + i.op.arrivals := by
  have key : ∀ t : State, t.roster.length = s.roster.length →
      t.total (usesTotal ·.resources) ≤ s.total (usesTotal ·.resources) → t.seats rs ≤ s.seats rs :=
    fun t h k => by
      have := Nat.mul_le_mul_left rs.maxArrivals k
      simp only [State.seats, h]; omega
  have still : (∀ c k, i.op ≠ .summon c k) →
      (exec rs s ctx i).total (usesTotal ·.resources) ≤ s.total (usesTotal ·.resources) := by
    intro hs; unfold exec; split
    · exact Nat.le_refl _
    · dsimp only; split <;> first
        | exact Nat.le_refl _
        | exact Nat.le_of_eq (s.total_giveEffect purse_uses ..)
        | exact Nat.le_of_eq (s.total_lapse purse_uses _)
        | exact Nat.le_of_eq (s.total_dismiss purse_uses ..)
        | exact Nat.le_of_eq (s.total_transform purse_uses ..)
        | exact Nat.le_of_eq (s.total_revert purse_uses _)
        | exact Nat.le_of_eq (s.total_update_same _ fun _ => rfl)
        | (rename_i r m r' m' most hop
           rw [hop] at hi
           cases hc : s.creature? ctx.source with
           | none => rw [State.updateCreature_out_of_range _ _ _ (by simpa [State.creature?] using hc)]; exact Nat.le_refl _
           | some c =>
             have h := State.total_update (usesTotal ·.resources) hc (Creature.exchange r m r' m' most)
             have := Creature.uses_exchange (most := most) (of_decide_eq_true hi) c
             omega)
        | exact absurd ‹_› (hs _ _)
  cases hop : i.op with
  | summon c k =>
    have hr := (Op.diceWF_summon (hop ▸ hi)).2.2.1
    unfold exec; split
    · omega
    · have h := s.total_summon (w := (usesTotal ·.resources)) ctx.source k fun x =>
        (Creature.arrive_bare (rs := {}) (n := 0) hr x ctx.source k).1
      have hl : (s.summon ctx.source c k).roster.length ≤ s.roster.length + 1 := by
        unfold State.summon; repeat' split
        all_goals simp [State.join]
      simp only [hop, State.seats, h, Op.arrivals]; omega
  | _ =>
    refine Nat.le_trans (key _ ?_ (still (by simp [hop]))) (Nat.le_add_right ..)
    exact exec_length rs s ctx (by simp [hop])

/-- Passing a turn gives back budgets, not resources. -/
theorem State.passTurn_seats (s : State) : s.passTurn.seats rs = s.seats rs := by
  have hr : ∀ (u : State) ids, (u.refresh ids).total (usesTotal ·.resources) =
      u.total (usesTotal ·.resources) := by
    intro u ids; unfold total refresh; dsimp only; congr 1
    refine List.ext_getElem? fun j => ?_
    simp only [List.getElem?_map, List.getElem?_mapIdx, Option.map_map]
    congr 1; funext c; dsimp only [Function.comp]; split <;> rfl
  have ha : ∀ u : State, (advanceTurn u).total (usesTotal ·.resources) =
      u.total (usesTotal ·.resources) := by
    intro u; unfold advanceTurn; split
    · rfl
    · dsimp only; split
      · rfl
      · exact total_update_same _ _ fun _ => rfl
  unfold seats; rw [s.passTurn_length]
  unfold passTurn; split
  · rfl
  · have hw : ∀ (u : State) ids, (u.wipe ids).total (usesTotal ·.resources) =
        u.total (usesTotal ·.resources) := by
      intro u ids; unfold total wipe; dsimp only; congr 1
      refine List.ext_getElem? fun j => ?_
      simp only [List.getElem?_map, List.getElem?_mapIdx, Option.map_map]; rfl
    rw [ha, hw, hr, total_mapEffects purse_uses]

/-! ## Paying -/

theorem Creature.uses_pay {c : Creature} {p : Cost} (h : c.lacks p = none) :
    usesTotal (c.pay p).resources + p.spent = usesTotal c.resources := by
  have h : ∀ r m, p.resource = some (r, m) → m ≤ usesOf r c.resources := by
    unfold lacks uses at h; grind
  unfold pay Cost.spent
  cases hp : p.resource with
  | none => simp
  | some q => simpa using usesTotal_spend (h q.1 q.2 hp)

/-- Who can pay the whole price can pay it without its resource and some of its marks. -/
theorem lacks_part {c : Creature} {p : Cost} {ms ms' : List Mark}
    (h : c.lacks { p with marks := ms ++ ms' } = none) :
    c.lacks { p with resource := none, marks := ms } = none := by
  have ht : Cost.takes { p with resource := none, marks := ms } =
      Cost.takes { p with marks := ms ++ ms' } := by funext x; cases x <;> rfl
  have hdue : c.stepsDue { p with resource := none, marks := ms } = c.stepsDue p := rfl
  have hdue' : c.stepsDue { p with marks := ms ++ ms' } = c.stepsDue p := rfl
  unfold Creature.lacks at h ⊢; rw [ht]; dsimp only at h ⊢ hdue hdue'
  rw [hdue'] at h; rw [hdue]
  generalize c.stepsDue p = due at *
  by_cases h₁ : (c.effects.any fun e => (e.kind.barsOn c).any
      (Cost.takes { p with marks := ms ++ ms' })) = true
  · rw [ite_eq_left h₁] at h; cases h
  rw [ite_eq_right h₁] at h ⊢
  have hmis : c.misuses { p with resource := none, marks := ms } = c.misuses p := rfl
  have hmis' : c.misuses { p with marks := ms ++ ms' } = c.misuses p := rfl
  rw [hmis'] at h; rw [hmis]
  generalize c.misuses p = mis at *
  generalize c.budget.owes p.budget = o at *
  have h₂ : ms.any c.marks.contains = false := by
    rw [← Bool.not_eq_true]; intro hm
    have : (ms ++ ms').any c.marks.contains = true := by rw [List.any_append, hm]; rfl
    rw [ite_eq_left this] at h; repeat' split at h
    all_goals cases h
  rw [h₂]
  repeat' split at h
  all_goals first
    | (cases h; done)
    | (simp_all; repeat rw [ite_eq_right (by omega)]
       done)
    | grind

def Cost.weight (rs : RuleSet) (n : Nat) (p : Cost) : Nat :=
  p.budget.weight rs n + rs.worth n 3 * p.spent +
    if p.halfSpeed then rs.worth n 0 else 0

theorem Creature.weight_pay {c : Creature} {p : Cost} (h : c.lacks p = none) :
    (c.pay p).weight rs n + p.weight rs n ≤ c.weight rs n := by
  have hb : p.budget.actions ≤ c.budget.actions ∧ p.budget.bonusActions ≤ c.budget.bonusActions ∧
      p.budget.reactions ≤ c.budget.reactions ∧ p.budget.attacksLeft ≤ c.budget.attacksLeft ∧
      c.stepsDue p ≤ c.budget.movement ∧ p.budget.legendary ≤ c.budget.legendary ∧
      p.budget.extras ≤ c.budget.extras := by
    unfold lacks uses at h; grind
  obtain ⟨h₁, h₂, h₃, h₄, h₅, h₆, h₇⟩ := hb
  have hr := uses_pay h
  have e₁ := congrArg (rs.worth n 2 * ·) (Nat.sub_add_cancel h₁)
  have e₂ := congrArg (rs.worth n 1 * ·) (Nat.sub_add_cancel h₂)
  have e₃ := congrArg (rs.worth n 0 * ·) (Nat.sub_add_cancel h₃)
  have e₄ := congrArg (rs.worth n 0 * ·) (Nat.sub_add_cancel h₄)
  have e₅ := congrArg (rs.worth n 0 * ·) (Nat.sub_add_cancel h₅)
  have e₆ := congrArg (rs.worth n 3 * ·) hr
  have e₇ := congrArg (rs.worth n 2 * ·) (Nat.sub_add_cancel h₆)
  have e₉ := congrArg (rs.worth n 0 * ·) (Nat.sub_add_cancel h₇)
  -- Half the Speed is at least one step.
  have e₈ : rs.worth n 0 * p.budget.movement + (if p.halfSpeed then rs.worth n 0 else 0) ≤
      rs.worth n 0 * c.stepsDue p := by
    have travel : p.budget.movement ≤
        (if p.travels && c.has .prone then Crawling.cost p.budget.movement else p.budget.movement) := by
      split
      · change p.budget.movement ≤ p.budget.movement + p.budget.movement
        omega
      · exact Nat.le_refl _
    have standing : (if p.halfSpeed then rs.worth n 0 else 0) ≤
        rs.worth n 0 * (if p.halfSpeed then max 1 (c.speedOf .walk / 2) else 0) := by
      split
      · exact Nat.le_mul_of_pos_right _ (by omega)
      · simp
    unfold stepsDue; rw [Nat.mul_add]
    exact Nat.add_le_add (Nat.mul_le_mul_left _ travel) standing
  simp only [weight, Cost.weight, TurnBudget.weight, pay, TurnBudget.minus, Nat.mul_add] at *
  omega

/-- A price outweighs one counter of its rank. -/
theorem Cost.worth_le_weight {p : Cost} (hr : 0 < p.rank) :
    rs.worth n (p.rank - 1) ≤ p.weight rs n := by
  have key : ∀ {k m : Nat}, 0 < m → rs.worth n k ≤ rs.worth n k * m := fun h =>
    Nat.le_mul_of_pos_right _ h
  unfold rank at hr ⊢
  unfold weight TurnBudget.weight
  split
  · rename_i h; have := key (k := 3) (Nat.lt_of_lt_of_le h p.count_le_spent); simp only [Nat.reduceSub]; omega
  · split
    · rename_i h; have := key (k := 2) h; rw [Nat.mul_add] at this; simp only [Nat.reduceSub]; omega
    · split
      · rename_i h; have := key (k := 1) h; simp only [Nat.reduceSub]; omega
      · split
        · rename_i h
          rcases (Bool.or_eq_true _ _).mp h with h | h
          · simp only [h, ite_true, Nat.sub_self]; omega
          · have := key (k := 0) (of_decide_eq_true h); simp only [Nat.sub_self]; omega
        · simp_all

/-! ## A body weighs less than its price -/

theorem no_arrivals {body : List Instr} {k : Nat} (h : ∀ i ∈ body, i.op.gainsBelow k = true)
    (hk : k < 4) : arrivals body = 0 := by
  induction body with
  | nil => rfl
  | cons i is ih =>
    have hi := h i (by simp)
    rw [arrivals_cons, ih fun j hj => h j (by simp [hj])]
    cases hop : i.op <;> simp [Op.arrivals]
    simp only [hop, Op.gainsBelow, decide_eq_true_eq] at hi; omega

/-- A price that lets a rule summon takes at least one use of a resource. -/
theorem Cost.uses_pos {p : Cost} (h : 4 ≤ p.rank) : 1 ≤ (p.resource.map (·.2)).getD 0 := by
  unfold rank at h; repeat' split at h
  all_goals omega

/-- Paying for a rule frees the seats that `k` runs of its body may take. -/
theorem State.seats_pay {s : State} {a : CreatureId} {c : Creature} {p : Cost} {body : List Instr}
    {k : Nat} (hc : s.creature? a = some c) (h : c.lacks p = none)
    (hg : ∀ i ∈ body, i.op.gainsBelow p.rank = true) (hm : k * arrivals body ≤ rs.maxArrivals) :
    (s.updateCreature a (Creature.pay p)).seats rs + k * arrivals body ≤ s.seats rs := by
  have ht := total_update (usesTotal ·.resources) hc (Creature.pay p)
  have hu := Creature.uses_pay h
  have hv := p.count_le_spent
  unfold seats; rw [updateCreature_length]
  generalize (s.updateCreature a (Creature.pay p)).total _ = t at *
  by_cases hr : 4 ≤ p.rank
  · have := Nat.mul_le_mul_left rs.maxArrivals (show t + 1 ≤ s.total (usesTotal ·.resources) by
      have := Cost.uses_pos hr; omega)
    rw [Nat.mul_add, Nat.mul_one] at this; omega
  · have := Nat.mul_le_mul_left rs.maxArrivals (show t ≤ s.total (usesTotal ·.resources) by omega)
    rw [no_arrivals hg (by omega), Nat.mul_zero]; omega

theorem todoWeight_le (body : List Instr) {k : Nat} (h : ∀ i ∈ body, i.op.gainsBelow (k + 2)) :
    todoWeight rs n body ≤
      body.length * (5 + 5 * rs.fire n) + bodyGains rs body * rs.worth n k := by
  induction body with
  | nil => simp
  | cons i is ih =>
    have := ih fun j hj => h j (by simp [hj])
    have hi := h i (by simp)
    have hw : i.weight rs n ≤ 5 + 5 * rs.fire n + i.op.gains rs * rs.worth n k := by
      have hf := i.op.fires_max rs n
      unfold Instr.weight Op.gains
      generalize i.op.fires rs n = f at hf
      split
      · rename_i counter amount hop
        have hc : counter.rank - 1 ≤ k := by
          simp only [hop, Op.gainsBelow, decide_eq_true_eq] at hi; omega
        have := Nat.mul_le_mul_left (amount.bound rs) (rs.worth_mono n hc)
        omega
      · omega
    simp only [todoWeight_cons, List.length_cons, bodyGains, List.map_cons, List.sum_cons,
      Nat.add_mul, Nat.one_mul] at *
    omega

theorem todoWeight_le_one (body : List Instr) (h : ∀ i ∈ body, i.op.gainsBelow 1) :
    todoWeight rs n body ≤ body.length * (5 + 5 * rs.fire n) := by
  induction body with
  | nil => simp
  | cons i is ih =>
    have := ih fun j hj => h j (by simp [hj])
    have hi := h i (by simp)
    have hw : i.weight rs n ≤ 5 + 5 * rs.fire n := by
      have hf := i.op.fires_max rs n
      unfold Instr.weight
      generalize i.op.fires rs n = f at hf
      split
      · rename_i counter amount hop
        simp only [hop, Op.gainsBelow, decide_eq_true_eq] at hi
        cases counter <;> simp [Counter.rank] at hi
      · omega
    simp only [todoWeight_cons, List.length_cons, Nat.add_mul, Nat.one_mul] at *
    omega

/-- `k` runs of a body, each after one trigger, weigh less than the price. -/
theorem body_lt_price {body : List Instr} {p : Cost} {k : Nat} (hr : 0 < p.rank)
    (hg : ∀ i ∈ body, i.op.gainsBelow p.rank) (hs : 1 + k * (1 + body.length) ≤ rs.maxSize n)
    (hG : k * bodyGains rs body ≤ rs.maxGain) :
    1 + rs.fire n + k * (rs.fire n + (1 + todoWeight rs n body)) < p.weight rs n := by
  have hp := Cost.worth_le_weight (rs := rs) (n := n) hr
  have hs' := Nat.mul_le_mul_right (5 + 5 * rs.fire n) hs
  rw [Nat.add_mul 1] at hs'
  have hu : rs.unit n = rs.maxSize n * (5 + 5 * rs.fire n) + 1 := rfl
  obtain ⟨r, hr'⟩ : ∃ r, p.rank = r + 1 := ⟨p.rank - 1, by omega⟩
  rw [hr'] at hg hp
  cases r with
  | zero =>
    have hb := todoWeight_le_one (rs := rs) (n := n) body hg
    have : k * (rs.fire n + (1 + todoWeight rs n body)) ≤
        k * (1 + body.length) * (5 + 5 * rs.fire n) := by
      rw [Nat.mul_assoc]; apply Nat.mul_le_mul_left; rw [Nat.add_mul]; omega
    simp only [Nat.zero_add, Nat.sub_self, rs.worth_zero] at hp
    omega
  | succ r =>
    have hb := todoWeight_le (rs := rs) (n := n) body hg
    have h₁ : k * (rs.fire n + (1 + todoWeight rs n body)) ≤
        k * (1 + body.length) * (5 + 5 * rs.fire n) + k * bodyGains rs body * rs.worth n r := by
      rw [Nat.mul_assoc, Nat.mul_assoc, ← Nat.mul_add]
      apply Nat.mul_le_mul_left; rw [Nat.add_mul]; omega
    have h₂ := Nat.mul_le_mul_right (rs.worth n r) hG
    have h₃ := rs.unit_le_worth n r
    simp only [Nat.add_sub_cancel, rs.worth_succ] at hp
    omega

theorem action_lt_price {a : ActionSpec} (ha : a ∈ rs.actions) (h : a.WF) :
    1 + rs.fire n + a.targeting.max * (rs.fire n + (1 + todoWeight rs n a.body)) < a.cost.weight rs n := by
  refine body_lt_price h.1 (fun i hi => (h.2.2.1.1 i hi).2) ?_ ?_
  · exact Nat.add_le_add_left (Nat.le_trans (le_listMax (List.mem_map_of_mem
      (f := fun a : ActionSpec => a.targeting.max * (1 + a.body.length)) ha)) (Nat.le_max_left ..)) 1
  · exact Nat.le_trans (le_listMax (List.mem_map_of_mem
      (f := fun a : ActionSpec => a.targeting.max * bodyGains rs a.body) ha)) (Nat.le_max_left ..)

theorem Op.gainsBelow_mono {op : Op} {j k : Nat} (h : op.gainsBelow j = true) (hk : j ≤ k) : op.gainsBelow k = true := by
  cases op <;> simp_all [gainsBelow] <;> omega

/-- What an answer may hand out is below its price, and nothing if it is about several creatures. -/
theorem ReactionSpec.WF.gains {r : ReactionSpec} (h : r.WF) :
    ∀ i ∈ r.body, i.op.gainsBelow r.cost.rank = true := fun i hi => by
  have := (h.1.1 i hi).2
  split at this
  · exact Op.gainsBelow_mono this (Nat.zero_le _)
  · exact this

theorem no_gains {body : List Instr} (h : ∀ i ∈ body, i.op.gainsBelow 0 = true) : bodyGains rs body = 0 := by
  induction body with
  | nil => rfl
  | cons i is ih =>
    have := ih fun j hj => h j (by simp [hj])
    have hi := h i (by simp)
    simp only [bodyGains, List.map_cons, List.sum_cons] at *
    cases hop : i.op <;> simp_all [Op.gains, Op.gainsBelow]

/-- Paying for an answer covers it, for every creature that it is about. Without a price it has been covered since
it was offered. -/
theorem response_lt_price {r : ReactionSpec} (hr : r ∈ rs.reactions) (h : r.WF) (hf : r.forced = false)
    {s : State} (hn : s.roster.length ≤ n) (ctx : Ctx) (x : CreatureId) (fs : Facts) :
    (response s ctx x r fs).weight rs n <
      r.cost.weight rs n + if r.paid then 1 else 2 + todoWeight rs n r.body := by
  have size : (1 + n) * (1 + r.body.length) ≤ rs.maxSize n - 1 := by
    have := Nat.le_trans (le_listMax (List.mem_map_of_mem
      (f := fun r : ReactionSpec => (1 + n) * (1 + r.body.length)) hr)) (Nat.le_max_right
        (listMax (rs.actions.map fun a => a.targeting.max * (1 + a.body.length))) _)
    unfold RuleSet.maxSize; omega
  have pos : 1 ≤ rs.maxSize n := by unfold RuleSet.maxSize; omega
  have price : ∀ k, k ≤ 1 + n → k * bodyGains rs r.body ≤ rs.maxGain → r.paid = true →
      1 + rs.fire n + k * (rs.fire n + (1 + todoWeight rs n r.body)) < r.cost.weight rs n := by
    intro k hk hG hp
    have hrank : 0 < r.cost.rank := by simpa [ReactionSpec.paid, hf] using hp
    have := Nat.mul_le_mul_right (1 + r.body.length) hk
    exact body_lt_price hrank h.gains (by omega) hG
  have volleyBound (targets : List CreatureId) (facts : Facts) (ha : r.aim.isEach = true)
      (hk : targets.length ≤ n) :
      (Frame.volley x r.shared targets facts r.body).weight rs n <
        r.cost.weight rs n + if r.paid then 1 else 2 + todoWeight rs n r.body := by
    have hz : ∀ i ∈ r.body, i.op.gainsBelow 0 = true := fun i hi => by
      have := (h.1.1 i hi).2; simpa [ha] using this
    have hp : r.paid = true := by
      have hw := h.2.2.2.2.2
      cases hh : r.aim <;> simp_all [ReactionSpec.aimWF, Aim.isEach]
    have := price targets.length (by omega) (by rw [no_gains hz]; omega) hp
    simp only [Frame.weight, hp, ite_true]
    have h₁ : targets.length * (1 + todoWeight rs n r.body) ≤
        targets.length * (rs.fire n + (1 + todoWeight rs n r.body)) :=
      Nat.mul_le_mul_left _ (by omega)
    omega
  unfold response; split
  · rename_i selection hs
    split
    · rename_i targets ht
      exact volleyBound targets _ (by obtain ⟨f, hf⟩ := State.responseSelection_each hs; simp [hf, Aim.isEach])
        (Nat.le_trans (State.responseSelection_sub hs ht).1 hn)
    · simp only [Frame.weight, todoWeight, List.map_nil, List.sum_nil]
      cases hp : r.paid <;> simp only [Bool.false_eq_true, ↓reduceIte]
      · omega
      · have := price 0 (by omega) (by simp) hp; omega
  · split
    · rename_i who ha
      exact volleyBound _ _ (by simp [ha, Aim.isEach]) (Nat.le_trans (State.everybody_sub ..).1 hn)
    · simp only [reaction, Frame.weight]
      split
      · have := price 1 (by omega) (by
          rw [Nat.one_mul]
          exact Nat.le_trans (le_listMax (List.mem_map_of_mem (f := fun r => bodyGains rs r.body) hr))
            (Nat.le_max_right ..)) ‹_›
        omega
      · omega

/-- Nobody joins by an answer about several creatures. -/
theorem response_arrivals {r : ReactionSpec} (h : r.WF) (s : State) (ctx : Ctx) (x : CreatureId) (fs : Facts) :
    (response s ctx x r fs).arrivals ≤ arrivals r.body := by
  have volleyBound (targets : List CreatureId) (facts : Facts) (ha : r.aim.isEach = true) :
      (Frame.volley x r.shared targets facts r.body).arrivals ≤ arrivals r.body := by
    have hz : ∀ i ∈ r.body, i.op.gainsBelow 0 = true := fun i hi => by
      have := (h.1.1 i hi).2; simpa [ha] using this
    simp [Frame.arrivals, no_arrivals hz (by omega)]
  unfold response; split
  · rename_i selection hs
    split
    · exact volleyBound _ _ (by obtain ⟨f, hf⟩ := State.responseSelection_each hs; simp [hf, Aim.isEach])
    · simp [Frame.arrivals, arrivals]
  · split
    · rename_i who ha
      exact volleyBound _ _ (by simp [ha, Aim.isEach])
    · exact Nat.le_refl _

/-! ## Reactions to a trigger -/

/-- The body of an answer without a price. -/
theorem free_weight {r : ReactionSpec} (h : r.WF) (hf : r.paid = false) :
    todoWeight rs n r.body ≤ r.body.length * rs.spark n r.trigger.level := by
  have hb := h.1.1
  have hz : (if (r.forced || r.aim.isEach) = true then 0 else r.cost.rank) = 0 := by
    unfold ReactionSpec.paid at hf; split
    · rfl
    · simp_all
  rw [hz] at hb
  have hq := h.2.1 hf
  generalize r.body = body at *
  induction body with
  | nil => exact Nat.zero_le _
  | cons i is ih =>
    have := ih (fun j hj => hb j (by simp [hj])) fun j hj => hq j (by simp [hj])
    have hl := i.op.fires_le rs n (hq i (by simp))
    have hw : i.weight rs n = 1 + i.op.fires rs n := by
      have hi := (hb i (by simp)).2
      unfold Instr.weight; split
      · rename_i hop; simp [hop, Op.gainsBelow] at hi
      · rfl
    rw [todoWeight_cons, List.length_cons, Nat.add_mul]; omega

theorem State.responders_length (s : State) (x : CreatureId) : (s.responders x).length = s.roster.length := by
  have : ∀ l : List Nat, (l.filter (· != x)).length + (l.filter (· == x)).length = l.length := by
    intro l; induction l with
    | nil => rfl
    | cons a l ih => by_cases h : a = x <;> simp [h] <;> omega
  simp only [responders, List.length_append, this, List.length_range]

@[simp] theorem State.mem_responders {s : State} {x r : CreatureId} :
    r ∈ s.responders x ↔ r < s.roster.length := by
  simp only [responders, List.mem_append, List.mem_filter, List.mem_range, bne_iff_ne, beq_iff_eq]
  by_cases h : r = x <;> simp [h]

theorem todoWeight_filter (p : Instr → Bool) (is : List Instr) : todoWeight rs n (is.filter p) ≤ todoWeight rs n is := by
  induction is with
  | nil => exact Nat.le_refl _
  | cons i is ih => rw [List.filter_cons]; split <;> simp only [todoWeight_cons] <;> omega

/-- However many castings a forced answer speaks for, there are no more of them than creatures. -/
theorem consequences_weight {x : ReactionSpec} {s : State} {ctx : Ctx} {r : CreatureId} {b : Nat} (hn : s.roster.length ≤ n)
    (hb : todoWeight rs n x.body ≤ b) : stackWeight rs n (consequences s ctx r x) ≤ 2 + (1 + n) * (1 + b) := by
  have h₁ : 1 + b ≤ (1 + n) * (1 + b) := Nat.le_mul_of_pos_left _ (by omega)
  have one : (consequence s ctx r x).weight rs n ≤ 2 + (1 + n) * (1 + b) := by
    unfold consequence; split
    · have hl : (s.everybody ctx r x ‹_›).length ≤ n := Nat.le_trans (State.everybody_sub ..).1 hn
      have h₂ := Nat.mul_le_mul (Nat.le_trans hl (Nat.le_add_left n 1)) (Nat.add_le_add_left hb 1)
      simp only [Frame.weight]; omega
    · simp only [Frame.weight, reaction]; omega
  unfold consequences; split
  · simpa using one
  · simpa using one
  · split
    · simpa using one
    · rename_i k _ _ _
      have hl : (s.causers r k).length ≤ n := Nat.le_trans (List.length_filter_le ..) (by simpa using hn)
      have : ∀ l : List CreatureId, stackWeight rs n (l.map (plea s ctx r x k)) ≤ l.length * (1 + b) := by
        intro l
        induction l with
        | nil => simp
        | cons a l ih =>
          have : (plea s ctx r x k a).weight rs n ≤ 1 + b := by
            unfold plea reaction; dsimp only [Frame.weight]
            split
            · have := todoWeight_filter (rs := rs) (n := n) (!·.op.adds) x.body; omega
            · omega
          simp only [List.map_cons, stackWeight_cons, List.length_cons, Nat.add_mul]; omega
      have := this (s.causers r k)
      have := Nat.mul_le_mul_right (1 + b) (Nat.le_trans hl (Nat.le_add_left n 1))
      omega

/-- All reactions to one trigger weigh no more than the heat of its level. -/
theorem spawn_weight (hrs : ∀ r ∈ rs.reactions, r.WF) (s : State) (ctx : Ctx) (t : Trigger)
    (hn : s.roster.length ≤ n) : stackWeight rs n (spawn rs s ctx t) ≤ rs.heat n t.level := by
  have one : ∀ (r : CreatureId) (l : List ReactionSpec), (∀ x ∈ l, x.WF) →
      stackWeight rs n
        ((l.filter fun x => x.trigger = t ∧ eligible rs s ctx r x).flatMap fun x =>
          if x.forced then consequences s ctx r x else [.offer r x ctx]) ≤
      (l.map fun x => if x.paid then 1 else 2 + (1 + n) * (1 + x.body.length * rs.spark n t.level)).sum := by
    intro r l hl
    induction l with
    | nil => simp
    | cons x l ih =>
      have := ih fun y hy => hl y (by simp [hy])
      have hx : x.trigger = t → stackWeight rs n (if x.forced then consequences s ctx r x else [Frame.offer r x ctx]) ≤ if x.paid then 1 else 2 + (1 + n) * (1 + x.body.length * rs.spark n t.level) := by
        rintro rfl
        have hfree := free_weight (rs := rs) (n := n) (hl x (by simp))
        cases hf : x.forced
        · simp only [Bool.false_eq_true, ite_false, Frame.weight, stackWeight_cons, stackWeight_nil, Nat.add_zero]
          split
          · exact Nat.le_refl _
          · have := hfree (by simp_all)
            generalize x.body.length * rs.spark n x.trigger.level = b at *
            have h₁ : 1 + b ≤ (1 + n) * (1 + b) := Nat.le_mul_of_pos_left _ (by omega)
            omega
        · have hp : x.paid = false := by simp [ReactionSpec.paid, hf]
          simp only [ite_true, hp, Bool.false_eq_true, ite_false]
          exact consequences_weight hn (hfree hp)
      rw [List.filter_cons]
      split
      · rename_i ht
        have := hx (by simp at ht; exact ht.1)
        simp only [List.map_cons, List.flatMap_cons, stackWeight_append, List.sum_cons]; omega
      · simp only [List.map_cons, List.sum_cons]; omega
  have all : ∀ l : List CreatureId, stackWeight rs n
      (l.flatMap fun r => (rs.reactions.filter fun x => x.trigger = t ∧ eligible rs s ctx r x).flatMap
        fun x => if x.forced then consequences s ctx r x else [.offer r x ctx]) ≤
          l.length * rs.load n (rs.spark n t.level) := by
    intro l
    induction l with
    | nil => simp
    | cons r l ih =>
      have := one r rs.reactions hrs
      simp only [List.flatMap_cons, stackWeight_append, List.length_cons, Nat.add_mul, Nat.one_mul]
      unfold RuleSet.load at *; omega
  have := Nat.mul_le_mul_right (rs.load n (rs.spark n t.level)) hn
  have h := all (s.responders ctx.source)
  rw [s.responders_length] at h
  exact Nat.le_trans h (Nat.le_trans this (rs.heat_step n _))

theorem Trigger.heat_le (rs : RuleSet) (n : Nat) (t : Trigger) : rs.heat n t.level ≤ rs.fire n :=
  rs.heat_mono n (by cases t <;> simp [level])

theorem stackArrivals_zero {fs : List Frame} (h : ∀ f ∈ fs, f.arrivals = 0) : stackArrivals fs = 0 := by
  induction fs with
  | nil => rfl
  | cons f fs ih => rw [stackArrivals_cons, h f (by simp), ih fun g hg => h g (by simp [hg])]

/-- Who reacts to a trigger summons nobody before it has paid. -/
theorem spawn_arrives (hrs : ∀ r ∈ rs.reactions, r.WF) {s : State} {ctx : Ctx} {t : Trigger}
    {f : Frame} (hf : f ∈ spawn rs s ctx t) : f.arrivals = 0 := by
  obtain ⟨r, _, x, hx, _, _, ⟨hf, h⟩ | ⟨_, rfl⟩⟩ := mem_spawn_iff.mp hf
  · have hw := (hrs x hx).1.1
    simp only [hf, Bool.true_or, ite_true] at hw
    have h0 := no_arrivals (k := 0) (fun i hi => (hw i hi).2) (by omega)
    rcases mem_consequences h with rfl | ⟨_, _, _, _, _, _, _, _, _, _, rfl, _, _, _, _, rfl | rfl⟩
    · unfold consequence; split <;> simp [Frame.arrivals, reaction, h0]
    · exact h0
    · exact no_arrivals (k := 0) (fun i hi => (hw i (List.mem_filter.mp hi).1).2) (by omega)
  · rfl

theorem spawn_arrivals (hrs : ∀ r ∈ rs.reactions, r.WF) (s : State) (ctx : Ctx) (t : Trigger) :
    stackArrivals (spawn rs s ctx t) = 0 := stackArrivals_zero fun _ hf => spawn_arrives hrs hf

theorem spawn?_weight (hrs : ∀ r ∈ rs.reactions, r.WF) (s : State) (ctx : Ctx)
    (t : Option Trigger) (hn : s.roster.length ≤ n) :
    stackWeight rs n (spawn? rs s ctx t) ≤ (t.map (·.cost rs n)).getD 0 := by
  cases t with
  | none => simp [spawn?]
  | some t =>
    have h₁ := spawn_weight (rs := rs) (n := n) hrs s ctx t hn
    have h₂ := spawn_weight (rs := rs) (n := n) hrs s ctx .damaged hn
    simp only [spawn?, Option.elim, stackWeight_append, Option.map_some, Option.getD_some, Trigger.cost]
    split
    · rename_i ht; subst ht; simp only [Trigger.level] at *; omega
    · simpa using h₁

theorem turnFrames_weight (hrs : ∀ r ∈ rs.reactions, r.WF) (s : State) (t : Trigger)
    (fs : Facts) (hn : s.roster.length ≤ n) : stackWeight rs n (turnFrames rs s t fs) ≤ rs.fire n := by
  unfold turnFrames; cases s.actorId?
  · simp
  · exact Nat.le_trans (spawn_weight hrs s _ t hn) (t.heat_le rs n)

theorem spawn?_arrivals (hrs : ∀ r ∈ rs.reactions, r.WF) (s : State) (ctx : Ctx)
    (t : Option Trigger) : stackArrivals (spawn? rs s ctx t) = 0 := by
  cases t
  · rfl
  · simp only [spawn?, Option.elim, stackArrivals_append, spawn_arrivals hrs s ctx _]
    split <;> simp [spawn_arrivals hrs s ctx _]

theorem turnFrames_arrivals (hrs : ∀ r ∈ rs.reactions, r.WF) (s : State) (t : Trigger)
    (fs : Facts := {}) : stackArrivals (turnFrames rs s t fs) = 0 := by
  unfold turnFrames; cases s.actorId?
  · rfl
  · exact spawn_arrivals hrs s _ t


theorem spawn_noJoin (hrs : ∀ r ∈ rs.reactions, r.WF) {s : State} {ctx : Ctx} {t : Trigger}
    {f : Frame} (hf : f ∈ spawn rs s ctx t) : f.NoJoin := by
  obtain ⟨r, _, x, hx, _, _, ⟨hf, h⟩ | ⟨_, rfl⟩⟩ := mem_spawn_iff.mp hf
  · have hw := (hrs x hx).1.1
    simp only [hf, Bool.true_or, ite_true] at hw
    have hn : ∀ i ∈ x.body, ∀ c k, i.op ≠ .summon c k := by
      intro i hi c k hop
      have hg := (hw i hi).2
      simp [hop, Op.gainsBelow] at hg
    rcases mem_consequences h with rfl | ⟨_, _, _, _, _, _, _, _, _, _, rfl, _, _, _, _, rfl | rfl⟩
    · unfold consequence
      split
      · trivial
      · exact hn
    · exact hn
    · exact fun i hi => hn i (List.mem_filter.mp hi).1
  · trivial

theorem turnFrames_noJoin (hrs : ∀ r ∈ rs.reactions, r.WF) (s : State) (t : Trigger)
    (fs : Facts := {}) : ∀ f ∈ turnFrames rs s t fs, f.NoJoin := by
  unfold turnFrames
  cases s.actorId?
  · simp
  · exact fun _ hf => spawn_noJoin hrs hf

theorem endEffects_order_length {rs : RuleSet} (hrs : rs.WF) (s : State) :
    (StablePublic.endEffects rs s).order = s.order ∧
      (StablePublic.endEffects rs s).roster.length = s.roster.length := by
  apply unwind_order_length_of_noJoin
  intro f hf
  rcases List.mem_append.mp hf with hf | hf
  · exact turnFrames_noJoin hrs.2.1 s .turnEnds s.heard f hf
  · obtain ⟨r, _, rfl⟩ := List.mem_map.mp hf
    trivial


theorem State.mapEffects_seats (s : State) (f : List EffectInstance → List EffectInstance) :
    (s.mapEffects f).seats rs = s.seats rs := by
  unfold seats
  rw [mapEffects_length, total_mapEffects purse_uses]

theorem State.refresh_seats (s : State) (ids : List CreatureId) :
    (s.refresh ids).seats rs = s.seats rs := by
  have h : (s.refresh ids).total (usesTotal ·.resources) = s.total (usesTotal ·.resources) := by
    unfold total refresh
    dsimp only
    congr 1
    refine List.ext_getElem? fun j => ?_
    simp only [List.getElem?_map, List.getElem?_mapIdx, Option.map_map]
    congr 1
    funext c
    dsimp only [Function.comp]
    split <;> rfl
  unfold seats
  rw [(State.refresh_same s ids).length, h]

theorem State.wipe_seats (s : State) (ids : List CreatureId) :
    (s.wipe ids).seats rs = s.seats rs := by
  have h : (s.wipe ids).total (usesTotal ·.resources) = s.total (usesTotal ·.resources) := by
    unfold total wipe
    dsimp only
    congr 1
    refine List.ext_getElem? fun j => ?_
    simp only [List.getElem?_map, List.getElem?_mapIdx, Option.map_map]
    rfl
  unfold seats
  rw [(State.wipe_same s ids).length, h]

theorem StablePublic.begin_seats (s : State) : (begin s).seats rs = s.seats rs := by
  unfold begin
  rw [State.wipe_seats, State.refresh_seats, State.mapEffects_seats]

theorem StablePublic.endBoundary_seats (s : State) : (endBoundary s).seats rs = s.seats rs :=
  State.mapEffects_seats ..

theorem StablePublic.select_seats (s : State) (p : Nat) : (select s p).seats rs = s.seats rs := rfl

end Energy

end Dnd
