import Dnd.Features.Basic

/-!
The public model has no permanent roster-removal input. `Creature.vanish`
retains a dead roster entry and its Initiative slot; it is not A33 removal.
This file checks the nearest native implication under A73: a retained dead
clock still passes its end boundary, independently of another creature's
deadline and Concentration. No claim about production removal follows.

The public witness uses visibly synthetic modifier actions and self-damage,
with ordinary Basic attacks and ordinary turn scheduling. It begins without
active effects. All later effects and both deaths are reached by public inputs.
-/

namespace Dnd.DepartureDeadlines

def turnClock (expiry : Expiry) : Prop :=
  match expiry with
  | .startOfSource _ | .endOfSource _ | .startOfBearer _ | .endOfBearer _ => True
  | _ => False

theorem tick_append (x : CreatureId) (b : Boundary) (es fs : List EffectInstance) :
    tick x b (es ++ fs) = tick x b es ++ tick x b fs := by
  simp only [tick, List.filterMap_append]

/-- A boundary of a different creature cannot consume a turn-clock deadline.
`endOfTurn` is deliberately excluded: its clock is the current turn itself. -/
theorem foreign_clock {e : EffectInstance} {x : CreatureId}
    (h : turnClock e.kind.expiry) (hx : e.clock ≠ x) (b : Boundary) :
    tick x b [e] = [e] := by
  cases he : e.kind.expiry <;> cases b <;> simp_all [turnClock, tick]

/-- Passing a dead creature's retained slot discharges its last END deadline,
while an independent turn-clock effect keeps its entire record. Life and
Concentration are not timer selectors. -/
theorem skipped_end_separates {e f : EffectInstance} {x : CreatureId}
    (he : e.kind.expiry = .endOfSource 1 ∨ e.kind.expiry = .endOfBearer 1)
    (hc : e.clock = x) (hl : e.turnsLeft = 1)
    (hf : turnClock f.kind.expiry) (hx : f.clock ≠ x) :
    tickAll [(x, .starts), (x, .ends)] [e, f] = [f] := by
  have fs := foreign_clock hf hx Boundary.starts
  have fe := foreign_clock hf hx Boundary.ends
  have es : tick x .starts [e] = [e] := by
    rcases he with he | he <;> simp [tick, he]
  have ee : tick x .ends [e] = [] := by
    rcases he with he | he <;> simp [tick, he, hc, hl]
  change tick x .ends (tick x .starts ([e] ++ [f])) = [f]
  rw [tick_append, es, fs, tick_append, ee, fe]
  rfl

/-- Concentration cleanup selects the source of Concentration, not a deadline's
clock. The independent effect remains even when its deadline names that source. -/
theorem concentration_and_deadline_separate {e f : EffectInstance} {x : CreatureId}
    (he : e.kind.concentration = true) (hs : e.source = x)
    (hf : f.kind.concentration = false ∨ f.source ≠ x) :
    unfocus x [e, f] = [f] := by
  rcases hf with hf | hf <;> simp [unfocus, he, hs, hf]

def sourceEnd : EffectKind where
  id := ⟨970⟩
  expiry := .endOfSource 1
  contribution := { attackBonus := -2 }

def sourceFocus : EffectKind where
  id := ⟨971⟩
  expiry := .never
  concentration := true
  contribution := { attackBonus := -3 }

def bearerEnd : EffectKind where
  id := ⟨972⟩
  expiry := .endOfBearer 2
  contribution := { attackBonus := 1 }

def bearerFocus : EffectKind where
  id := ⟨973⟩
  expiry := .never
  concentration := true
  contribution := { attackBonus := 4 }

def sourceSetup : ActionSpec where
  id := ⟨970⟩
  magic := .mundane
  concentration := true
  cost := { budget := { actions := 1 } }
  targeting := .creatures 1 (others := true)
  body := [{ op := .applyEffect sourceEnd .target },
    { op := .applyEffect sourceFocus .target }]

def bearerSetup : ActionSpec where
  id := ⟨971⟩
  magic := .mundane
  concentration := true
  cost := { budget := { actions := 1 } }
  targeting := .self
  body := [{ op := .applyEffect bearerEnd .target },
    { op := .applyEffect bearerFocus .target }]

def selfHarm : ActionSpec where
  id := ⟨972⟩
  magic := .mundane
  cost := { budget := { bonusActions := 1 } }
  targeting := .self
  body := [{ op := .damage [{ dice := .dice (.flat 1) 4, type := .fixed .fire }] }]

def rules : RuleSet := Basic.module.rules ++
  { actions := [sourceSetup, bearerSetup, selfHarm],
    effects := [sourceEnd, sourceFocus, bearerEnd, bearerFocus] }

def weapon : Weapon :=
  { diceCount := 1, diceSides := 6, ability := .str, damageType := .slashing,
    toHit := some 3, flat := some 2 }

def living (team : Team) : Creature :=
  { team, type := .humanoid, level := 1,
    abilities := ⟨10, 10, 10, 10, 10, 10⟩,
    maxHp := 10, hp := 10, armorClass := 12, weapon }

def clockOwner : Creature :=
  { living .party with hp := 1, armorClass := 10, diesAtZero := true }

def currentActor : Creature :=
  { living .foes with hp := 1, diesAtZero := true }

def roster : List Creature := [clockOwner, living .party, currentActor, living .foes]
def totals : List Int := [20, 10, 30, 5]
def initial : State := Battle.begin (Battle.seat roster totals)

def advance (s : State) (i : Input) : State := (step rules s i).toOption.getD s
def endInput : Input := .command (.endTurn {})
def sourceInput : Input := .command (.use sourceSetup.id [1] {})
def bearerInput : Input := .command (.use bearerSetup.id [] {})
def killInput : Input := .command (.use Basic.attack.id [0] {})
def hitInput : Input := .d20 ⟨9, by decide, by decide⟩
def damageInput : Input := .dice [3]
def selfInput : Input := .command (.use selfHarm.id [] {})
def selfDamage : Input := .dice [1]
def nextAttack : Input := .command (.use Basic.attack.id [3] {})
def nextRoll : Input := .d20 ⟨4, by decide, by decide⟩

def atSource := advance initial endInput
def installedSource := advance atSource sourceInput
def atBearer := advance installedSource endInput
def installedBearer := advance atBearer bearerInput
def atReserve := advance installedBearer endInput
def atCurrent := advance atReserve endInput
def killPending := advance atCurrent killInput
def killHit := advance killPending hitInput
def deadClock := advance killHit damageInput
def selfPending := advance deadClock selfInput
def afterDeath := advance selfPending selfDamage
def nextPending := advance afterDeath nextAttack
def nextHit := advance nextPending nextRoll

def bearer (s : State) : Creature := (s.creature? 1).getD (living .party)
def effectIds (s : State) : List EffectId := (bearer s).effects.map (·.kind.id)
def question (s : State) : Option Need := s.stack.head?.bind (·.need rules s)
def retainedBonus (s : State) : Option Int :=
  s.stack.head?.bind fun f => match f with
    | .proc ctx _ => ctx.attack.map (·.bonus)
    | _ => none

def actualSourceEnd : EffectInstance :=
  ((bearer selfPending).effects[2]?).getD
    { kind := sourceEnd, source := 0, turnsLeft := 1, clock := 0 }

def actualBearerEnd : EffectInstance :=
  ((bearer selfPending).effects[1]?).getD
    { kind := bearerEnd, source := 1, turnsLeft := 2, clock := 1 }

theorem rules_wf : rules.WF := by decide
theorem opening_admitted : Battle.start roster totals = .ok initial := by
  rw [Battle.start_ok_iff]
  exact ⟨by decide, by decide, by decide, rfl⟩
theorem initial_ready : initial.Ready rules := Battle.start_ready rules opening_admitted

theorem accepted_prefix :
    step rules initial endInput = .ok atSource ∧
    step rules atSource sourceInput = .ok installedSource ∧
    step rules installedSource endInput = .ok atBearer ∧
    step rules atBearer bearerInput = .ok installedBearer ∧
    step rules installedBearer endInput = .ok atReserve ∧
    step rules atReserve endInput = .ok atCurrent ∧
    step rules atCurrent killInput = .ok killPending ∧
    step rules killPending hitInput = .ok killHit ∧
    step rules killHit damageInput = .ok deadClock := by
  exact ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem accepted_current_death_and_attack :
    step rules deadClock selfInput = .ok selfPending ∧
    step rules selfPending selfDamage = .ok afterDeath ∧
    step rules afterDeath nextAttack = .ok nextPending ∧
    step rules nextPending nextRoll = .ok nextHit := by
  exact ⟨rfl, rfl, rfl, rfl⟩

/-- The law is instantiated on the records reached just before current-actor
death. The option equalities establish that neither fallback supplies evidence. -/
theorem actual_records_present :
    (bearer selfPending).effects[2]? = some actualSourceEnd ∧
    (bearer selfPending).effects[1]? = some actualBearerEnd := by
  exact ⟨by decide, by decide⟩

theorem actual_clock_law :
    tickAll [(0, .starts), (0, .ends)] [actualSourceEnd, actualBearerEnd] =
      [actualBearerEnd] := by
  apply skipped_end_separates
  · exact Or.inl (by decide)
  · decide
  · decide
  · change True
    trivial
  · decide

theorem source_loss_keeps_deadline :
    deadClock.lifeOf 0 = .dead ∧ deadClock.actorId? = some 2 ∧
    effectIds deadClock = [bearerFocus.id, bearerEnd.id, sourceEnd.id] ∧
    (bearer deadClock).effects.map (·.turnsLeft) = [0, 2, 1] ∧
    deadClock.concentrates 0 = false ∧ deadClock.concentrates 1 = true := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem skipped_end_preserves_other_clocks :
    afterDeath.lifeOf 2 = .dead ∧ afterDeath.lifeOf 0 = .dead ∧
    afterDeath.order = [2, 0, 1, 3] ∧ afterDeath.actorId? = some 1 ∧
    afterDeath.round = 2 ∧ afterDeath.stack = [] ∧
    effectIds afterDeath = [bearerFocus.id, bearerEnd.id] ∧
    (bearer afterDeath).effects.map (·.turnsLeft) = [0, 2] ∧
    afterDeath.concentrates 1 = true := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide⟩

theorem next_public_consequence :
    retainedBonus nextHit = some 8 ∧
    question nextHit = some (.dice [{ count := 1, sides := 6 }]) ∧
    (bearer nextHit).budget.actions = 0 ∧
    (nextHit.creature? 3).map (·.hp) = some 10 := by
  exact ⟨by decide, by decide, by decide, by decide⟩

#print axioms skipped_end_separates
#print axioms concentration_and_deadline_separate
#print axioms initial_ready
#print axioms actual_clock_law
#print axioms skipped_end_preserves_other_clocks
#print axioms next_public_consequence

end Dnd.DepartureDeadlines
