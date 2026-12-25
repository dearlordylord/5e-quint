import Dnd.Zones

/-! # Moonbeam and Spirit Guardians: a zone and an aura -/

namespace Dnd.Moonbeam

/-- SRD "Moonbeam": Concentration, up to 1 minute. -/
def beam : EffectKind where
  id := ⟨380⟩
  expiry := .startOfSource 10
  concentration := true

/-- "On a failed save, the creature takes 2d10 Radiant damage", half on a success. -/
def zone : Zone where
  effect := beam
  first := 380
  body :=
    [{ op := .saveRoll .con (.spell .wis) },
     { op := .damage [{ dice := .dice (.flat 2) 10, type := .fixed .radiant }] (half := true) }]

/-- "When the Cylinder appears, each creature in it" saves, against one roll. -/
def cast : ActionSpec where
  id := ⟨380⟩
  magic := .spell 2
  requires := [.hasFeature ⟨380⟩]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot2, 1) }
  targeting := .creatures 20
  concentration := true
  shared := [{ dice := .dice (.flat 2) 10, type := .fixed .radiant }]
  body :=
    [{ op := .applyEffect beam .source }, { op := .mark zone.mark .target },
     { op := .saveDamage .con (.spell .wis) }]

/-- The same where nobody stands. -/
def castEmpty : ActionSpec :=
  { cast with id := ⟨381⟩, targeting := .self, shared := [], body := [{ op := .applyEffect beam .source }] }

/-- "On your later turns, you can take a Magic action to move the Cylinder up to 60 feet", onto these
creatures. Those that have saved already in this turn are not affected, so they cannot be named. -/
def move : ActionSpec where
  id := ⟨382⟩
  magic := .effect
  requires := [.hasEffect beam.id]
  targetRequires := [.unmarked zone.mark]
  cost := { budget := { actions := 1 } }
  targeting := .creatures 20
  body := zone.once

/-- SRD "Spirit Guardians": an Emanation around the caster, 3d8 Radiant. Whom the caster has designated
as unaffected is told by leaving the fact away. The halved Speed is not modelled. -/
def guardians : EffectKind where
  id := ⟨383⟩
  expiry := .startOfSource 100
  concentration := true

def aura : Zone where
  effect := guardians
  first := 382
  body :=
    [{ op := .saveRoll .wis (.spell .wis) },
     { op := .damage [{ dice := .dice (.flat 3) 8, type := .fixed .radiant }] (half := true) }]

def castGuardians : ActionSpec where
  id := ⟨383⟩
  magic := .spell 3
  requires := [.hasFeature ⟨383⟩]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot3, 1) }
  targeting := .self
  concentration := true
  body := [{ op := .applyEffect guardians .source }]

def module : Module where
  rules :=
    { actions := [cast, castEmpty, move, castGuardians]
      reactions := zone.reactions ++ aura.reactions
      effects := [beam, guardians] }
  verbs := [("moonbeam", .action cast.id), ("moonbeam-empty", .action castEmpty.id),
    ("moonbeam-move", .action move.id), ("spirit-guardians", .action castGuardians.id)]
  words := zone.words "moonbeam" ++ aura.words "spirit-guardians"
  grants := [("moonbeam", Creature.learn ⟨380⟩ (some (.spellSlot2, 1))),
    ("spirit-guardians", Creature.learn ⟨383⟩ (some (.spellSlot3, 1)))]

end Dnd.Moonbeam
