import Dnd.Core

/-!
# Turn order, action economy and the single-creature update

Other modules should use the frame lemmas here instead of unfolding
`State.updateCreature` or `advanceTurn`.
-/

namespace Dnd

/-! ## Definitions -/

/-- Well-formed battle state. Says nothing about `stack`. -/
structure State.WF (s : State) : Prop where
  roster_wf : ∀ c ∈ s.roster, c.WF
  /-- See `State.WF.order_nodup`, `mem_order` and `order_length` for the parts. -/
  order_perm : s.order.Perm (List.range s.roster.length)
  turn_lt : s.turn < s.order.length
  roster_ne : s.roster ≠ []

/-- The single way to change one creature. An out-of-range `id` is the identity. -/
def State.updateCreature (s : State) (id : CreatureId) (f : Creature → Creature) : State :=
  { s with roster := s.roster.modify id f }

/-- SRD "Reactions", "Your Turn": the start of a turn restores the whole budget. -/
def Creature.refreshBudget (c : Creature) : Creature :=
  { c with budget := c.fresh }

/-- The winner once at most one team has a living creature. The SRD does not
define a winner. If neither team is alive this returns `.foes`: the party has
lost, which is a modelling choice. -/
def State.outcome? (s : State) : Option Team :=
  match s.teamAlive .party, s.teamAlive .foes with
  | true, true => none
  | true, false => some .party
  | false, _ => some .foes

/-- Is the creature at position `p` of the initiative order alive? -/
def State.aliveAt (s : State) (p : Nat) : Bool :=
  ((s.order[p]?).bind s.creature?).any (·.life == .alive)

/-- Does the creature at position `p` have a turn? -/
def State.actsAt (s : State) (p : Nat) : Bool := ((s.order[p]?).bind s.creature?).any (·.acts)

/-- Next position with a turn: first those after `turn`, then from the top of the
order down to and including `turn`. Visits each position once. -/
def State.nextTurn? (s : State) : Option Nat :=
  ((List.range' (s.turn + 1) (s.order.length - (s.turn + 1))).find? s.actsAt).or
    ((List.range (s.turn + 1)).find? s.actsAt)

/-- End the current turn and start that of the next creature that has one: the dead and the
Stable have none. SRD "The Order of Combat": turns go in Initiative order, and a new round
starts once everyone has had a turn. If nobody has a turn the state is unchanged. -/
def advanceTurn (s : State) : State :=
  match s.nextTurn? with
  | none => s
  | some p =>
    let moved := { s with turn := p, round := if p ≤ s.turn then s.round + 1 else s.round
                          ending := false }
    match s.order[p]? with
    | none => moved
    | some id => moved.updateCreature id Creature.refreshBudget

/-- `a` acts no later than `b`: higher total first, ties by lower id. -/
def InitBefore (a b : CreatureId × Int) : Prop :=
  b.2 < a.2 ∨ (a.2 = b.2 ∧ a.1 ≤ b.1)

instance (a b : CreatureId × Int) : Decidable (InitBefore a b) :=
  inferInstanceAs (Decidable (_ ∨ _))

def insertInit (e : CreatureId × Int) : List (CreatureId × Int) → List (CreatureId × Int)
  | [] => [e]
  | x :: xs => if InitBefore e x then e :: x :: xs else x :: insertInit e xs

def sortInit : List (CreatureId × Int) → List (CreatureId × Int)
  | [] => []
  | e :: es => insertInit e (sortInit es)

/-- SRD "Initiative": combatants act from highest to lowest total. The SRD lets
the GM and players order ties; here the lower id goes first. -/
def mkInitiative (totals : List (CreatureId × Int)) : List CreatureId :=
  (sortInit totals).map Prod.fst

/-- Battle at round 1, with the first creature in Initiative order to act. -/
def State.init (roster : List Creature) (totals : List (CreatureId × Int)) : State :=
  { roster := roster, order := mkInitiative totals, turn := 0 }

/-! ## Spending and refreshing the budget -/

namespace Creature

theorem WF.with_budget {c : Creature} (h : c.WF) (b : TurnBudget) :
    ({ c with budget := b } : Creature).WF :=
  { level_pos := h.level_pos, maxHp_pos := h.maxHp_pos, hp_le := h.hp_le,
    alive_iff := h.alive_iff, weapon_dice := h.weapon_dice, natural_wf := h.natural_wf }

theorem WF.refreshBudget {c : Creature} (h : c.WF) : c.refreshBudget.WF := h.with_budget _

/-- Two creatures that agree on everything except `budget`. -/
def SameButBudget (c d : Creature) : Prop := { c with budget := d.budget } = d

theorem refreshBudget_same (c : Creature) : c.SameButBudget c.refreshBudget := rfl

@[simp] theorem refreshBudget_budget (c : Creature) :
    c.refreshBudget.budget = c.fresh := rfl

section Frame
variable (c : Creature)

@[simp] theorem refreshBudget_team : c.refreshBudget.team = c.team := rfl
@[simp] theorem refreshBudget_level : c.refreshBudget.level = c.level := rfl
@[simp] theorem refreshBudget_abilities : c.refreshBudget.abilities = c.abilities := rfl
@[simp] theorem refreshBudget_maxHp : c.refreshBudget.maxHp = c.maxHp := rfl
@[simp] theorem refreshBudget_hp : c.refreshBudget.hp = c.hp := rfl
@[simp] theorem refreshBudget_tempHp : c.refreshBudget.tempHp = c.tempHp := rfl
@[simp] theorem refreshBudget_life : c.refreshBudget.life = c.life := rfl
@[simp] theorem refreshBudget_armorClass : c.refreshBudget.armorClass = c.armorClass := rfl
@[simp] theorem refreshBudget_weapon : c.refreshBudget.weapon = c.weapon := rfl
@[simp] theorem refreshBudget_saveProficiencies : c.refreshBudget.saveProficiencies = c.saveProficiencies := rfl
@[simp] theorem refreshBudget_resistances : c.refreshBudget.resistances = c.resistances := rfl
@[simp] theorem refreshBudget_vulnerabilities : c.refreshBudget.vulnerabilities = c.vulnerabilities := rfl
@[simp] theorem refreshBudget_features : c.refreshBudget.features = c.features := rfl
@[simp] theorem refreshBudget_resources : c.refreshBudget.resources = c.resources := rfl
@[simp] theorem refreshBudget_effects : c.refreshBudget.effects = c.effects := rfl
@[simp] theorem refreshBudget_diesAtZero : c.refreshBudget.diesAtZero = c.diesAtZero := rfl

end Frame

end Creature

/-! ## Parts of `State.WF` -/

namespace State

theorem WF.order_nodup {s : State} (h : s.WF) : s.order.Nodup :=
  h.order_perm.nodup_iff.mpr List.nodup_range

theorem WF.mem_order {s : State} (h : s.WF) {id : CreatureId} :
    id ∈ s.order ↔ id < s.roster.length := by
  rw [h.order_perm.mem_iff, List.mem_range]

theorem WF.order_length {s : State} (h : s.WF) : s.order.length = s.roster.length := by
  simpa using h.order_perm.length_eq

theorem WF.creature {s : State} (h : s.WF) {id : CreatureId} {c : Creature}
    (hc : s.creature? id = some c) : c.WF :=
  h.roster_wf c (List.mem_of_getElem? hc)

/-- In a well-formed state there is always a current actor. -/
theorem WF.actor {s : State} (h : s.WF) :
    ∃ id c, s.actorId? = some id ∧ s.creature? id = some c := by
  have hlt : s.order[s.turn]'h.turn_lt < s.roster.length :=
    h.mem_order.mp (List.getElem_mem h.turn_lt)
  exact ⟨_, _, List.getElem?_eq_getElem h.turn_lt, List.getElem?_eq_getElem hlt⟩

/-! ## `updateCreature` -/

section Update
variable (s : State) (id : CreatureId) (f : Creature → Creature)

@[simp] theorem updateCreature_order : (s.updateCreature id f).order = s.order := rfl
@[simp] theorem updateCreature_turn : (s.updateCreature id f).turn = s.turn := rfl
@[simp] theorem updateCreature_round : (s.updateCreature id f).round = s.round := rfl
@[simp] theorem updateCreature_stack : (s.updateCreature id f).stack = s.stack := rfl
@[simp] theorem updateCreature_winner : (s.updateCreature id f).winner = s.winner := rfl
@[simp] theorem updateCreature_ending : (s.updateCreature id f).ending = s.ending := rfl
@[simp] theorem updateCreature_actorId? : (s.updateCreature id f).actorId? = s.actorId? := rfl
@[simp] theorem updateCreature_length :
    (s.updateCreature id f).roster.length = s.roster.length := by
  simp [updateCreature]

@[simp] theorem updateCreature_self :
    (s.updateCreature id f).creature? id = (s.creature? id).map f := by
  simp [updateCreature, creature?]

@[simp] theorem updateCreature_ne {j : CreatureId} (h : j ≠ id) :
    (s.updateCreature id f).creature? j = s.creature? j := by
  simp [updateCreature, creature?, List.getElem?_modify_ne _ _ (Ne.symm h)]

theorem updateCreature_out_of_range (h : s.roster.length ≤ id) :
    s.updateCreature id f = s := by
  simp [updateCreature, List.modify_eq_self h]

theorem updateCreature_comm (g : Creature → Creature) {j : CreatureId} (h : id ≠ j) :
    (s.updateCreature id f).updateCreature j g = (s.updateCreature j g).updateCreature id f := by
  simp [updateCreature, List.modify_modify_ne f g s.roster h]

end Update

theorem updateCreature_read {s : State} {id : CreatureId} {c : Creature}
    (h : s.creature? id = some c) (f : Creature → Creature) :
    (s.updateCreature id f).creature? id = some (f c) := by
  simp [h]

/-- What an update did to the creature at `j`. -/
theorem updateCreature_cases {s : State} {j : CreatureId} {c : Creature}
    (h : s.creature? j = some c) (id : CreatureId) (f : Creature → Creature) :
    ∃ d, (s.updateCreature id f).creature? j = some d ∧ (j = id ∧ d = f c ∨ j ≠ id ∧ d = c) := by
  by_cases hj : j = id
  · subst hj; exact ⟨f c, updateCreature_read h f, .inl ⟨rfl, rfl⟩⟩
  · exact ⟨c, by rwa [updateCreature_ne _ _ _ hj], .inr ⟨hj, rfl⟩⟩

/-- Pointwise form: `f` only has to preserve `WF` for the creature at `id`. -/
theorem WF.updateCreature_at {s : State} (h : s.WF) {id : CreatureId} {f : Creature → Creature}
    (hf : ∀ c, s.creature? id = some c → c.WF → (f c).WF) : (s.updateCreature id f).WF where
  roster_wf := by
    intro d hd
    obtain ⟨j, hj⟩ := List.mem_iff_getElem?.mp hd
    change (s.updateCreature id f).creature? j = some d at hj
    by_cases hji : j = id
    · subst hji
      rw [updateCreature_self, Option.map_eq_some_iff] at hj
      obtain ⟨c, hc, rfl⟩ := hj
      exact hf c hc (h.creature hc)
    · rw [updateCreature_ne _ _ _ hji] at hj
      exact h.creature hj
  order_perm := by simpa using h.order_perm
  turn_lt := h.turn_lt
  roster_ne := by
    have := h.roster_ne
    simpa [← List.length_eq_zero_iff] using this

theorem WF.updateCreature {s : State} (h : s.WF) (id : CreatureId) {f : Creature → Creature}
    (hf : ∀ c, c.WF → (f c).WF) : (s.updateCreature id f).WF :=
  h.updateCreature_at fun c _ => hf c

/-! ## Living creatures and the outcome -/

theorem teamAlive_iff {s : State} {t : Team} :
    s.teamAlive t = true ↔ ∃ id c, s.creature? id = some c ∧ c.team = t ∧ c.life = .alive := by
  simp only [teamAlive, List.any_eq_true, Bool.and_eq_true, beq_iff_eq, creature?,
    List.mem_iff_getElem?]
  exact ⟨fun ⟨c, ⟨i, hi⟩, h⟩ => ⟨i, c, hi, h⟩, fun ⟨i, c, hi, h⟩ => ⟨c, ⟨i, hi⟩, h⟩⟩

theorem outcome?_eq_none {s : State} :
    s.outcome? = none ↔ s.teamAlive .party = true ∧ s.teamAlive .foes = true := by
  unfold outcome?; split <;> simp_all

theorem outcome?_eq_party {s : State} :
    s.outcome? = some .party ↔ s.teamAlive .party = true ∧ s.teamAlive .foes = false := by
  unfold outcome?; split <;> simp_all

theorem outcome?_eq_foes {s : State} :
    s.outcome? = some .foes ↔ s.teamAlive .party = false := by
  unfold outcome?; split <;> simp_all

theorem aliveAt_iff {s : State} {p : Nat} :
    s.aliveAt p = true ↔
      ∃ id c, s.order[p]? = some id ∧ s.creature? id = some c ∧ c.life = .alive := by
  simp [aliveAt, Option.any_eq_true, Option.bind_eq_some_iff]
  grind

theorem aliveAt_lt {s : State} {p : Nat} (h : s.aliveAt p = true) : p < s.order.length := by
  obtain ⟨_, _, ho, _⟩ := aliveAt_iff.mp h
  exact (List.getElem?_eq_some_iff.mp ho).1

/-- `f` may change a creature freely as long as it counts for team `t` as before. -/
theorem teamAlive_updateCreature {s : State} {id : CreatureId} {f : Creature → Creature} {t : Team}
    (hf : ∀ c, s.creature? id = some c →
      ((f c).team = t ∧ (f c).life = .alive ↔ c.team = t ∧ c.life = .alive)) :
    (s.updateCreature id f).teamAlive t = s.teamAlive t := by
  rw [Bool.eq_iff_iff, teamAlive_iff, teamAlive_iff]
  constructor <;> rintro ⟨j, c, hc, h⟩ <;> by_cases hj : j = id
  · subst hj
    obtain ⟨d, hd, rfl⟩ := Option.map_eq_some_iff.mp ((updateCreature_self ..).symm.trans hc)
    exact ⟨j, d, hd, (hf d hd).mp h⟩
  · exact ⟨j, c, by rwa [updateCreature_ne _ _ _ hj] at hc, h⟩
  · subst hj
    exact ⟨j, f c, updateCreature_read hc f, (hf c hc).mpr h⟩
  · exact ⟨j, c, by rwa [updateCreature_ne _ _ _ hj], h⟩

theorem aliveAt_updateCreature {s : State} {id : CreatureId} {f : Creature → Creature}
    (hf : ∀ c, s.creature? id = some c → ((f c).life = .alive ↔ c.life = .alive)) (p : Nat) :
    (s.updateCreature id f).aliveAt p = s.aliveAt p := by
  rw [Bool.eq_iff_iff, aliveAt_iff, aliveAt_iff]
  constructor <;> rintro ⟨j, c, ho, hc, h⟩ <;> by_cases hj : j = id
  · subst hj
    obtain ⟨d, hd, rfl⟩ := Option.map_eq_some_iff.mp ((updateCreature_self ..).symm.trans hc)
    exact ⟨j, d, ho, hd, (hf d hd).mp h⟩
  · exact ⟨j, c, ho, by rwa [updateCreature_ne _ _ _ hj] at hc, h⟩
  · subst hj
    exact ⟨j, f c, ho, updateCreature_read hc f, (hf c hc).mpr h⟩
  · exact ⟨j, c, ho, by rwa [updateCreature_ne _ _ _ hj], h⟩

theorem _root_.Dnd.Creature.acts_of_alive {c : Creature} (h : c.life = .alive) : c.acts = true := by
  simp [Creature.acts, h]

theorem actsAt_iff {s : State} {p : Nat} :
    s.actsAt p = true ↔
      ∃ id c, s.order[p]? = some id ∧ s.creature? id = some c ∧ c.acts = true := by
  simp [actsAt, Option.any_eq_true, Option.bind_eq_some_iff]
  grind

theorem actsAt_lt {s : State} {p : Nat} (h : s.actsAt p = true) : p < s.order.length := by
  obtain ⟨_, _, ho, _⟩ := actsAt_iff.mp h
  exact (List.getElem?_eq_some_iff.mp ho).1

theorem actsAt_of_aliveAt {s : State} {p : Nat} (h : s.aliveAt p = true) : s.actsAt p = true := by
  obtain ⟨id, c, ho, hc, hl⟩ := aliveAt_iff.mp h
  exact actsAt_iff.mpr ⟨id, c, ho, hc, Creature.acts_of_alive hl⟩

/-- `p` is the first position with a turn after `turn`, cyclically. -/
theorem nextTurn?_eq_some {s : State} {p : Nat} (h : s.nextTurn? = some p) :
    s.actsAt p = true ∧
    ((s.turn < p ∧ ∀ q, s.turn < q → q < p → s.actsAt q = false) ∨
     (p ≤ s.turn ∧ (∀ q, s.turn < q → s.actsAt q = false) ∧
      ∀ q, q < p → s.actsAt q = false)) := by
  have hlt := @actsAt_lt s
  simp only [nextTurn?, Option.or_eq_some_iff, List.find?_range'_eq_some,
    List.find?_range'_eq_none, List.find?_range_eq_some, List.mem_range'_1, List.mem_range,
    Bool.not_eq_true'] at h
  grind

theorem nextTurn?_eq_none {s : State} :
    s.nextTurn? = none ↔ ∀ p, s.actsAt p = false := by
  have hlt := @actsAt_lt s
  simp only [nextTurn?, Option.or_eq_none_iff, List.find?_eq_none, List.mem_range]
  grind

/-- Every living creature of a well-formed state has a position in the order. -/
theorem WF.exists_aliveAt {s : State} (h : s.WF) {id : CreatureId} {c : Creature}
    (hc : s.creature? id = some c) (ha : c.life = .alive) : ∃ p, s.aliveAt p = true := by
  have hlt : id < s.roster.length := (List.getElem?_eq_some_iff.mp hc).1
  obtain ⟨p, hp⟩ := List.mem_iff_getElem?.mp (h.mem_order.mpr hlt)
  exact ⟨p, aliveAt_iff.mpr ⟨id, c, hp, hc, ha⟩⟩

/-- Every creature with a turn of a well-formed state has a position in the order. -/
theorem WF.exists_actsAt {s : State} (h : s.WF) {id : CreatureId} {c : Creature}
    (hc : s.creature? id = some c) (ha : c.acts = true) : ∃ p, s.actsAt p = true := by
  have hlt : id < s.roster.length := (List.getElem?_eq_some_iff.mp hc).1
  obtain ⟨p, hp⟩ := List.mem_iff_getElem?.mp (h.mem_order.mpr hlt)
  exact ⟨p, actsAt_iff.mpr ⟨id, c, hp, hc, ha⟩⟩

end State

/-! ## `advanceTurn` -/

section Advance
variable {s : State}

/-- Normal form when somebody has a turn. The other theorems go through this. -/
theorem advanceTurn_of_next {p : Nat} (h : s.nextTurn? = some p) :
    ∃ id c, s.order[p]? = some id ∧ s.creature? id = some c ∧ c.acts = true ∧
      advanceTurn s =
        ({ s with turn := p, round := if p ≤ s.turn then s.round + 1 else s.round
                  ending := false } : State).updateCreature id Creature.refreshBudget := by
  obtain ⟨id, c, ho, hc, ha⟩ := State.actsAt_iff.mp (State.nextTurn?_eq_some h).1
  exact ⟨id, c, ho, hc, ha, by simp [advanceTurn, h, ho]⟩

theorem advanceTurn_of_none (h : s.nextTurn? = none) : advanceTurn s = s := by
  simp [advanceTurn, h]

/-- If nobody has a turn, `advanceTurn` changes nothing. -/
theorem advanceTurn_none_acts (h : ∀ id c, s.creature? id = some c → c.acts = false) :
    advanceTurn s = s := by
  refine advanceTurn_of_none (State.nextTurn?_eq_none.mpr fun p => ?_)
  rw [← Bool.not_eq_true, State.actsAt_iff]
  rintro ⟨id, c, _, hc, ha⟩
  rw [h id c hc] at ha; cases ha

@[simp] theorem advanceTurn_order (s : State) : (advanceTurn s).order = s.order := by
  unfold advanceTurn; split
  · rfl
  · dsimp only; split <;> rfl

@[simp] theorem advanceTurn_stack (s : State) : (advanceTurn s).stack = s.stack := by
  unfold advanceTurn; split
  · rfl
  · dsimp only; split <;> rfl

@[simp] theorem advanceTurn_winner (s : State) : (advanceTurn s).winner = s.winner := by
  unfold advanceTurn; split
  · rfl
  · dsimp only; split <;> rfl

theorem advanceTurn_ending (h : ∃ p, s.actsAt p = true) : (advanceTurn s).ending = false := by
  obtain ⟨q, hq⟩ := h
  cases hn : s.nextTurn? with
  | none => simp [State.nextTurn?_eq_none.mp hn q] at hq
  | some p => obtain ⟨_, _, _, _, _, he⟩ := advanceTurn_of_next hn; rw [he]; rfl

@[simp] theorem advanceTurn_length (s : State) :
    (advanceTurn s).roster.length = s.roster.length := by
  unfold advanceTurn; split
  · rfl
  · dsimp only; split <;> simp

theorem State.WF.advanceTurn (h : s.WF) : (advanceTurn s).WF := by
  cases hn : s.nextTurn? with
  | none => rwa [advanceTurn_of_none hn]
  | some p =>
    obtain ⟨id, c, _, _, _, he⟩ := advanceTurn_of_next hn
    rw [he]
    refine State.WF.updateCreature ?_ id fun _ hc => hc.refreshBudget
    exact { roster_wf := h.roster_wf, order_perm := h.order_perm, roster_ne := h.roster_ne,
            turn_lt := State.actsAt_lt (State.nextTurn?_eq_some hn).1 }

/-- Every creature except the new actor is untouched, budget included. -/
theorem advanceTurn_other {j : CreatureId} (h : (advanceTurn s).actorId? ≠ some j) :
    (advanceTurn s).creature? j = s.creature? j := by
  cases hn : s.nextTurn? with
  | none => rw [advanceTurn_of_none hn]
  | some p =>
    obtain ⟨id, c, ho, _, _, he⟩ := advanceTurn_of_next hn
    rw [he] at h ⊢
    have hj : j ≠ id := by
      rintro rfl
      exact h ho
    rw [State.updateCreature_ne _ _ _ hj]
    rfl

/-- No creature changes in any field other than `budget`. -/
theorem advanceTurn_same {j : CreatureId} {c : Creature} (h : s.creature? j = some c) :
    ∃ d, (advanceTurn s).creature? j = some d ∧ c.SameButBudget d := by
  cases hn : s.nextTurn? with
  | none => exact ⟨c, by rw [advanceTurn_of_none hn, h], rfl⟩
  | some p =>
    obtain ⟨id, _, _, _, _, he⟩ := advanceTurn_of_next hn
    rw [he]
    by_cases hj : j = id
    · subst hj
      exact ⟨_, State.updateCreature_read h _, c.refreshBudget_same⟩
    · exact ⟨c, by rw [State.updateCreature_ne _ _ _ hj]; exact h, rfl⟩

/-- If anyone is alive, the new actor exists, has a turn and a full budget. -/
theorem advanceTurn_actor (hwf : s.WF)
    (h : ∃ id c, s.creature? id = some c ∧ c.life = .alive) :
    ∃ id c, (advanceTurn s).actorId? = some id ∧ (advanceTurn s).creature? id = some c ∧
      c.acts = true ∧
      c.budget = c.fresh := by
  obtain ⟨_, _, hc, ha⟩ := h
  obtain ⟨q, hq⟩ := hwf.exists_actsAt hc (Creature.acts_of_alive ha)
  cases hn : s.nextTurn? with
  | none => simp [State.nextTurn?_eq_none.mp hn q] at hq
  | some p =>
    obtain ⟨id, c, ho, hc, ha, he⟩ := advanceTurn_of_next hn
    rw [he]
    exact ⟨id, _, ho, State.updateCreature_read hc _, ha, rfl⟩

/-- Exact movement: either the turn moves down the order within the round, or it
wraps and the round goes up by one. Only positions without a turn are
skipped. -/
theorem advanceTurn_moves (h : ∃ p, s.actsAt p = true) :
    (s.turn < (advanceTurn s).turn ∧ (advanceTurn s).round = s.round ∧
      ∀ q, s.turn < q → q < (advanceTurn s).turn → s.actsAt q = false) ∨
    ((advanceTurn s).turn ≤ s.turn ∧ (advanceTurn s).round = s.round + 1 ∧
      (∀ q, s.turn < q → s.actsAt q = false) ∧
      ∀ q, q < (advanceTurn s).turn → s.actsAt q = false) := by
  obtain ⟨q, hq⟩ := h
  cases hn : s.nextTurn? with
  | none => simp [State.nextTurn?_eq_none.mp hn q] at hq
  | some p =>
    obtain ⟨_, _, _, _, _, he⟩ := advanceTurn_of_next hn
    have := (State.nextTurn?_eq_some hn).2
    simp only [he, State.updateCreature_turn, State.updateCreature_round]
    grind

theorem advanceTurn_round_le (s : State) : s.round ≤ (advanceTurn s).round := by
  cases hn : s.nextTurn? with
  | none => rw [advanceTurn_of_none hn]; exact Nat.le_refl _
  | some p =>
    have := advanceTurn_moves ⟨p, (State.nextTurn?_eq_some hn).1⟩
    omega

@[simp] theorem advanceTurn_teamAlive (s : State) (t : Team) :
    (advanceTurn s).teamAlive t = s.teamAlive t := by
  rw [Bool.eq_iff_iff, State.teamAlive_iff, State.teamAlive_iff]
  constructor
  · rintro ⟨id, d, hd, ht, ha⟩
    have hlt : id < s.roster.length := by
      simpa using (List.getElem?_eq_some_iff.mp hd).1
    have hc : s.creature? id = some s.roster[id] := List.getElem?_eq_getElem hlt
    obtain ⟨d', hd', hs⟩ := advanceTurn_same hc
    obtain rfl : d' = d := Option.some.inj (hd'.symm.trans hd)
    rw [← hs] at ht ha
    exact ⟨id, _, hc, ht, ha⟩
  · rintro ⟨id, c, hc, ht, ha⟩
    obtain ⟨d, hd, hs⟩ := advanceTurn_same hc
    exact ⟨id, d, hd, by rw [← hs]; exact ht, by rw [← hs]; exact ha⟩

@[simp] theorem advanceTurn_aliveAt (s : State) (p : Nat) :
    (advanceTurn s).aliveAt p = s.aliveAt p := by
  cases hn : s.nextTurn? with
  | none => rw [advanceTurn_of_none hn]
  | some q =>
    obtain ⟨id, _, _, _, _, he⟩ := advanceTurn_of_next hn
    rw [he]
    exact State.aliveAt_updateCreature (fun _ _ => by simp) p

@[simp] theorem advanceTurn_actsAt (s : State) (p : Nat) :
    (advanceTurn s).actsAt p = s.actsAt p := by
  cases hn : s.nextTurn? with
  | none => rw [advanceTurn_of_none hn]
  | some q =>
    obtain ⟨id, _, _, _, _, he⟩ := advanceTurn_of_next hn
    rw [he]
    rw [Bool.eq_iff_iff, State.actsAt_iff, State.actsAt_iff]
    constructor <;> rintro ⟨j, c, ho, hc, h⟩ <;> by_cases hj : j = id
    · subst hj
      obtain ⟨d, hd, rfl⟩ := Option.map_eq_some_iff.mp ((State.updateCreature_self ..).symm.trans hc)
      exact ⟨j, d, ho, hd, h⟩
    · exact ⟨j, c, ho, by rwa [State.updateCreature_ne _ _ _ hj] at hc, h⟩
    · subst hj; exact ⟨j, _, ho, State.updateCreature_read hc _, h⟩
    · exact ⟨j, c, ho, by rwa [State.updateCreature_ne _ _ _ hj], h⟩

/-- Passing the turn never decides the battle. -/
@[simp] theorem advanceTurn_outcome? (s : State) : (advanceTurn s).outcome? = s.outcome? := by
  simp [State.outcome?]

end Advance

/-! ## Initiative -/

theorem insertInit_perm (e : CreatureId × Int) (l : List (CreatureId × Int)) :
    (insertInit e l).Perm (e :: l) := by
  induction l with
  | nil => exact .refl _
  | cons x xs ih =>
    unfold insertInit
    split
    · exact .refl _
    · exact (ih.cons x).trans (.swap e x xs)

theorem sortInit_perm (l : List (CreatureId × Int)) : (sortInit l).Perm l := by
  induction l with
  | nil => exact .refl _
  | cons e es ih => exact (insertInit_perm e _).trans (ih.cons e)

theorem mkInitiative_perm (totals : List (CreatureId × Int)) :
    (mkInitiative totals).Perm (totals.map Prod.fst) :=
  (sortInit_perm totals).map _

theorem insertInit_sorted {e : CreatureId × Int} {l : List (CreatureId × Int)}
    (h : l.Pairwise InitBefore) : (insertInit e l).Pairwise InitBefore := by
  induction l with
  | nil => simp [insertInit]
  | cons x xs ih =>
    obtain ⟨hx, hxs⟩ := List.pairwise_cons.mp h
    unfold insertInit
    split
    · rename_i hex
      refine List.pairwise_cons.mpr ⟨fun y hy => ?_, h⟩
      rcases List.mem_cons.mp hy with rfl | hy
      · exact hex
      · have := hx y hy
        grind [InitBefore]
    · rename_i hex
      refine List.pairwise_cons.mpr ⟨fun y hy => ?_, ih hxs⟩
      rcases List.mem_cons.mp ((insertInit_perm e xs).mem_iff.mp hy) with rfl | hy
      · grind [InitBefore]
      · exact hx y hy

/-- `mkInitiative` reads off a list sorted by total descending, then id. -/
theorem sortInit_sorted (l : List (CreatureId × Int)) : (sortInit l).Pairwise InitBefore := by
  induction l with
  | nil => exact .nil
  | cons e es ih => exact insertInit_sorted ih

/-- The order in plain inequalities, independent of the definition of `InitBefore`. -/
theorem sortInit_descending (l : List (CreatureId × Int)) :
    (sortInit l).Pairwise fun a b => b.2 ≤ a.2 ∧ (a.2 = b.2 → a.1 ≤ b.1) :=
  (sortInit_sorted l).imp fun h => by grind [InitBefore]

/-- `htotals` says there is exactly one initiative entry per roster index. -/
theorem State.init_wf {roster : List Creature} {totals : List (CreatureId × Int)}
    (hne : roster ≠ []) (hwf : ∀ c ∈ roster, c.WF)
    (htotals : (totals.map Prod.fst).Perm (List.range roster.length)) :
    (State.init roster totals).WF := by
  have hp : (mkInitiative totals).Perm (List.range roster.length) :=
    (mkInitiative_perm totals).trans htotals
  refine { roster_wf := hwf, order_perm := hp, roster_ne := hne, turn_lt := ?_ }
  have := List.length_pos_iff.mpr hne
  simpa [State.init, hp.length_eq] using this

example : mkInitiative [(0, 12), (1, 17), (2, -1), (3, 17)] = [1, 3, 0, 2] := by decide

end Dnd
