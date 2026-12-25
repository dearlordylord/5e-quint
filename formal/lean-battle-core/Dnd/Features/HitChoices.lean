import Dnd.Features.Basic

/-!
# Choices after a roll

The creature that rolled, or the one that was hit or failed a save, may answer the roll. Each rule here
is one record. What it costs says whether it is a Reaction, a use of something or free once a turn.
-/

namespace Dnd.HitChoices

/-- SRD "Rogue", "Sneak Attack": "Once per turn" extra dice of the attack's type with a Finesse or
Ranged weapon, with Advantage, or with an ally near the target and no Disadvantage. 1d6 at level 1,
one more at each odd level. -/
def sneakAttack : ReactionSpec where
  id := ⟨340⟩
  magic := .mundane
  trigger := .attackHit
  role := .source
  requires := [.hasFeature ⟨340⟩]
  occasions :=
    [[.advantage, .withTag .finesse], [.advantage, .withTag .ranged],
     [.told .allyNear, .noDisadvantage, .withTag .finesse],
     [.told .allyNear, .noDisadvantage, .withTag .ranged]]
  aim := .target
  cost := { marks := [{ id := 340 }] }
  alters := [.addPackets [{ dice := .dice .halfLevel 6, type := .weapon }]]
  body := []

/-- SRD "Divine Smite": a Bonus Action and a slot "immediately after hitting a target with a Melee
weapon or an Unarmed Strike", 2d8 Radiant and 1d8 for each slot level above 1. -/
def smite (id level : Nat) (extra : Nat) (against : Requirement) : ReactionSpec where
  id := ⟨id⟩
  magic := .spell level
  trigger := .attackHit
  role := .source
  requires := [.hasFeature ⟨341⟩]
  targetRequires := [against]
  occasions := [[.weapon, .withoutTag .ranged]]
  aim := .target
  cost := { budget := { bonusActions := 1 }, resource := some (.spellSlot level, 1) }
  alters := [.addPackets [{ dice := .dice (.flat (1 + level + extra)) 8, type := .fixed .radiant }]]
  body := [{ op := .endEffect (.endedBy .casts) .source }]

/-- "The damage increases by 1d8 if the target is a Fiend or an Undead." -/
def smites : List ReactionSpec :=
  [smite 341 1 0 (.notOfType [.fiend, .undead]), smite 342 1 1 (.ofType [.fiend, .undead]),
   smite 343 2 0 (.notOfType [.fiend, .undead]), smite 344 2 1 (.ofType [.fiend, .undead])]

/-- SRD "Weapon Mastery Properties", "Topple", with a Strength weapon: "you can force the creature to
make a Constitution saving throw … On a failed save, the creature has the Prone condition." -/
def topple : ReactionSpec where
  id := ⟨345⟩
  magic := .mundane
  trigger := .attackHit
  role := .source
  requires := [.hasFeature ⟨345⟩]
  occasions := [[.weapon]]
  aim := .target
  body := [{ op := .saveRoll .con (.ability .str) }, { op := .applyEffect prone .target, guard := .notSaved }]

/-- SRD "Rogue", "Uncanny Dodge": "When an attacker that you can see hits you with an attack roll, you
can take a Reaction to halve the attack's damage against you (round down)." -/
def uncannyDodge : ReactionSpec where
  id := ⟨346⟩
  magic := .mundane
  trigger := .attackHit
  role := .target
  requires := [.hasFeature ⟨346⟩]
  aim := .self
  cost := { budget := { reactions := 1 } }
  alters := [.halveBlow]
  body := []

/-- SRD "Legendary Resistance (3/Day)": "If the dragon fails a saving throw, it can choose to succeed
instead." -/
def legendaryResistance : ReactionSpec where
  id := ⟨347⟩
  magic := .mundane
  trigger := .saveFailed
  role := .target
  requires := [.hasFeature ⟨347⟩]
  aim := .self
  cost := { resource := some (⟨347⟩, 1) }
  alters := [.succeed]
  body := []

/-- A Rogue with the Finesse weapon that all its attacks are made with. -/
def rogue (features : List Feature) (c : Creature) : Creature :=
  { c with features := features ++ c.features, weapon := { c.weapon with tags := [.finesse] } }

def module : Module where
  rules := { reactions := [sneakAttack, topple, uncannyDodge, legendaryResistance] ++ smites }
  verbs := [("sneak-attack", .reaction sneakAttack.id), ("divine-smite", .reaction ⟨341⟩),
    ("divine-smite-undead", .reaction ⟨342⟩), ("divine-smite-2", .reaction ⟨343⟩),
    ("divine-smite-2-undead", .reaction ⟨344⟩), ("topple", .reaction topple.id),
    ("uncanny-dodge", .reaction uncannyDodge.id),
    ("legendary-resistance", .reaction legendaryResistance.id)]
  grants := [("sneak-attack", rogue [⟨340⟩]), ("uncanny-dodge", Creature.learn ⟨346⟩),
    ("divine-smite", Creature.learn ⟨341⟩ (some (.spellSlot1, 2))), ("topple", Creature.learn ⟨345⟩),
    ("legendary-resistance", Creature.learn ⟨347⟩ (some (⟨347⟩, 3)))]

/-- A choice without a price that makes another attack would never end. -/
example : ¬ { topple with body := Basic.weaponHit }.WF := by decide
/-- Whoever forgets that a Shield costs a Reaction is told. -/
example : ¬ { uncannyDodge with cost := {} }.WF := by decide

end Dnd.HitChoices
