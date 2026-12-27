import Dnd.Features.Opportunity

/-! # Attacks that depend on circumstances

Parts of five stat blocks, one for each word: a rider for whoever has been charged, Advantage under a condition of the target
or in the first round, a Fly Speed that provokes nothing, and a poison that keeps its victim from regaining Hit Points. -/

namespace Dnd.Circumstances

/-- SRD "Warhorse", "Hooves": "If the target is a Large or smaller creature and the horse moved 20+ feet straight toward it
immediately before the hit, the target takes an extra 5 (2d4) Bludgeoning damage and has the Prone condition." -/
def charge : List Circumstance := [.targetUpTo .large, .told .approached]

def hooves : Weapon where
  diceCount := 2
  diceSides := 4
  ability := .str
  damageType := .bludgeoning
  toHit := some 6
  flat := some 4
  riders := [{ dice := .dice (.flat 2) 4, type := .weapon, needs := .if_ charge }]

def trample : ReactionSpec :=
  { Basic.onHit 420 ⟨420⟩ 0 [{ op := .applyEffect prone .target }] (sizes := some .large) with
    occasions := [[.attack 0, .told .approached]] }

/-- SRD "Hunter Shark", "Bite": "with Advantage if the target doesn't have all its Hit Points". -/
def bloodInTheWater : Passive := { feature := ⟨421⟩, edges := [{ whenever := [.made (.attack 0), .target .hurt] }] }

/-- SRD "Doppelganger", "Slam": "with Advantage during the first round of each combat". -/
def ambush : Passive := { feature := ⟨422⟩, edges := [{ whenever := [.made (.attack 0)], firstRound := true }] }

/-- SRD "Owl", "Flyby": "The owl doesn't provoke an Opportunity Attack when it flies out of an enemy's reach." -/
def flyby : Passive := { feature := ⟨423⟩, slips := [.fly] }

/-- SRD "Bone Devil", "Infernal Sting": "the target has the Poisoned condition until the start of the devil's next turn. While
Poisoned, the target can't regain Hit Points." -/
def venom : EffectKind where
  id := ⟨424⟩
  conditions := [.poisoned]
  bars := [.healing]
  barsWith := some .poisoned
  expiry := .startOfSource 1

def sting : ReactionSpec := Basic.onHit 424 ⟨424⟩ 0 [{ op := .applyEffect venom .target }]

def armed (f : Feature) (c : Creature) : Creature := (c.learn f).learn Basic.statBlock

def module : Module where
  rules := { reactions := [trample, sting], effects := [venom], passives := [bloodInTheWater, ambush, flyby] }
  grants := [("warhorse", fun c => { armed ⟨420⟩ c with weapon := hooves }), ("hunter-shark", armed ⟨421⟩),
    ("doppelganger", armed ⟨422⟩), ("owl", fun c => { armed ⟨423⟩ c with speeds := [(.fly, 12)] }), ("bone-devil", armed ⟨424⟩)]

end Dnd.Circumstances
