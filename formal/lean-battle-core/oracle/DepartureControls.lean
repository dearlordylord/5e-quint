import oracle.DepartureDeadlines

namespace Dnd.DepartureControls

open DepartureDeadlines

def deathAnswer : State :=
  match selfPending.stack with
  | frame :: rest => answer rules selfPending frame rest selfDamage
  | [] => selfPending

def schedulerEntry : State := unwindTurn rules deathAnswer

def visitWithoutDeadEnd (s : State) (position : Nat) : StablePublic.Visit × Bool :=
  let selected := StablePublic.select s position
  if s.outcome? = none ∧ position < s.order.length ∧
      selected.lifeOf (selected.actorId?.getD 0) = .dead then
    (.quiet (StablePublic.begin selected), true)
  else (StablePublic.visit rules s position, false)

def scanWithoutDeadEnd : List Nat → State → StablePublic.Result × List Nat
  | [], s => (StablePublic.scan rules [] s, [])
  | position :: positions, s =>
    let (visit, changed) := visitWithoutDeadEnd s position
    let hits := if changed then [position] else []
    match visit with
    | .stopped reason state => (⟨state, reason, [position]⟩, hits)
    | .quiet state =>
      let (result, laterHits) := scanWithoutDeadEnd positions state
      ({ result with attempted := position :: result.attempted }, hits ++ laterHits)

def advanceWithoutDeadEnd (s : State) : StablePublic.Result × List Nat :=
  if s.stack = [] ∧ s.ending = true ∧ s.winner = none then
    scanWithoutDeadEnd (StablePublic.itinerary s) (StablePublic.endBoundary s)
  else (⟨s, .invalid, []⟩, [])

def wrongRun := advanceWithoutDeadEnd schedulerEntry
def wrongAfter := wrongRun.1.state
def wrongPending := advance wrongAfter nextAttack
def wrongHit := advance wrongPending nextRoll

def controlEntry : State := unwindTurn rules (endTurn rules atReserve {})
def controlRun := advanceWithoutDeadEnd controlEntry

theorem reached_scheduler_entry :
    schedulerEntry.actorId? = some 2 ∧ schedulerEntry.lifeOf 2 = .dead ∧
    schedulerEntry.stack = [] ∧ schedulerEntry.ending = true ∧
    schedulerEntry.outcome? = none ∧
    (StablePublic.advance rules schedulerEntry).state = afterDeath := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, rfl⟩

theorem reached_omitted_end :
    wrongRun.2 = [1] ∧ wrongRun.1.attempted = [1, 2] ∧
    wrongRun.1.why = .living ∧ wrongAfter.actorId? = some 1 ∧
    schedulerEntry.order[1]? = some 0 ∧ schedulerEntry.lifeOf 0 = .dead ∧
    effectIds wrongAfter = [bearerFocus.id, bearerEnd.id, sourceEnd.id] ∧
    wrongAfter.concentrates 0 = false ∧ wrongAfter.concentrates 1 = true := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide,
    by decide, by decide, by decide⟩

theorem wrong_action_is_reached :
    step rules wrongAfter nextAttack = .ok wrongPending ∧
    step rules wrongPending nextRoll = .ok wrongHit := by
  exact ⟨rfl, rfl⟩

theorem first_public_consequence_detects_omitted_end :
    question nextHit = some (.dice [{ count := 1, sides := 6 }]) ∧
    question wrongHit = none ∧ wrongHit.stack = [] ∧
    (bearer nextHit).budget.actions = (bearer wrongHit).budget.actions ∧
    (nextHit.creature? 3).map (·.hp) = (wrongHit.creature? 3).map (·.hp) ∧
    wrongHit.concentrates 1 = true := by
  exact ⟨by decide, by decide, by decide, by decide, by decide, by decide⟩

theorem lawful_live_control_has_no_mutation :
    step rules atReserve endInput = .ok atCurrent ∧
    controlRun.2 = [] ∧ controlRun.1.attempted = [0] ∧
    controlRun.1.state = atCurrent ∧
    controlRun.1 = StablePublic.advance rules controlEntry ∧
    effectIds atCurrent = [bearerFocus.id, bearerEnd.id, sourceFocus.id, sourceEnd.id] ∧
    atCurrent.concentrates 0 = true ∧ atCurrent.concentrates 1 = true := by
  exact ⟨rfl, by decide, by decide, rfl, rfl, by decide, by decide, by decide⟩

#print axioms reached_scheduler_entry
#print axioms reached_omitted_end
#print axioms wrong_action_is_reached
#print axioms first_public_consequence_detects_omitted_end
#print axioms lawful_live_control_has_no_mutation

end Dnd.DepartureControls
