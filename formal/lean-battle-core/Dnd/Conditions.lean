import Dnd.Core

/-!
# Conditions

What each condition does, as one table. An effect only names its conditions
(`EffectKind.conditions`). They reach the rolls as contributions like everything else, so no rule
and no part of the interpreter asks whether somebody is Prone to work out a roll.
-/

namespace Dnd

/-- SRD: a condition that includes others. -/
def ConditionTag.included : ConditionTag → List ConditionTag
  | .paralyzed | .petrified | .stunned => [.incapacitated]
  | .unconscious => [.incapacitated, .prone]
  | _ => []

/-- With the conditions that it includes. -/
def ConditionTag.all (t : ConditionTag) : List ConditionTag := t :: t.included

private def helpless : Contribution where
  defenseModes := { adv := 1 }
  saveFails := { PerAbility.all 0 with str := 1, dex := 1 }

/-- What the condition itself does to rolls. What it includes has an entry of its own. -/
def ConditionTag.contribution : ConditionTag → Contribution
  | .blinded => { attackModes := { dis := 1 }, defenseModes := { adv := 1 } }
  | .exhaustion => { attackBonus := -2, saveBonus := .all (-2), checkBonus := .all (-2) }
  | .frightened =>
    { attackWhen := { PerSituation.all {} with fearSeen := { dis := 1 } }, checkFear := { dis := 1 } }
  | .invisible =>
    { attackWhen := { PerSituation.all {} with veiled := { adv := 1 } }
      defenseWhen := { PerSituation.all {} with veiled := { dis := 1 } } }
  | .paralyzed | .unconscious => { helpless with critNear := 1 }
  | .petrified | .stunned => helpless
  | .poisoned => { attackModes := { dis := 1 }, checkModes := .all { dis := 1 } }
  | .prone =>
    { attackModes := { dis := 1 }
      defenseWhen := { PerSituation.all {} with near := { adv := 1 }, far := { dis := 1 } } }
  | .restrained =>
    { attackModes := { dis := 1 }, defenseModes := { adv := 1 }
      saveModes := { PerAbility.all {} with dex := { dis := 1 } } }
  | .charmed | .deafened | .grappled | .incapacitated => {}

/-- What the bearer cannot pay with. Speed 0 bars movement. -/
def ConditionTag.bars : ConditionTag → List Counter
  | .incapacitated => Counter.incapacitated
  | .grappled | .paralyzed | .petrified | .restrained | .unconscious => [.movement]
  | _ => []

/-- On the bearer's attack rolls against anybody but the source of the condition. -/
def ConditionTag.othersModes : ConditionTag → Modes
  | .grappled => { dis := 1 }
  | _ => {}

/-- SRD "Condition Immunity", from the sheet or an effect. An effect that imposes such a condition
stays, but the condition has no effect as long as the immunity lasts. -/
def Creature.admits (c : Creature) (t : ConditionTag) : Bool :=
  !c.conditionImmunities.contains t && !c.effects.any (·.kind.conditionImmunities.contains t)

/-- Does `k` impose its conditions and bars right now? Not while `c` is immune to the condition that they go with, or has lost the
effect that they hang on. -/
def EffectKind.live (k : EffectKind) (c : Creature) : Bool :=
  k.barsWith.all c.admits && k.hangs c

/-- The conditions that `k` puts on `c`, with those included. -/
def EffectKind.tagsOn (k : EffectKind) (c : Creature) : List ConditionTag :=
  (k.conditions.filter fun t => k.live c && c.admits t).flatMap (·.all)

/-- SRD "Falling Unconscious": a creature at 0 Hit Points has the condition. And what it always has. -/
def Creature.ownTags (c : Creature) : List ConditionTag :=
  (if c.life = .dying then ConditionTag.unconscious.all else []) ++ (c.innate.filter c.admits).flatMap (·.all)

/-- All conditions of `c`. -/
def Creature.tags (c : Creature) : List ConditionTag :=
  c.ownTags ++ c.effects.flatMap (·.kind.tagsOn c)

def Creature.has (c : Creature) (t : ConditionTag) : Bool := c.tags.contains t

/-- Is `c` like this right now? -/
def Creature.like (c : Creature) : Like → Bool
  | .bloodied => 2 * c.hp ≤ c.maxHp
  | .hurt => c.hp < c.maxHp
  | .has t => c.has t
  | .hasNot t => !c.has t
  | .ofType l => c.type ∈ l
  | .notOfType l => c.type ∉ l
  | .bears e => c.effects.any (·.kind.id == e)
  | .immune t => !c.admits t
  | .bearsTimes e n => n ≤ (c.effects.filter (·.kind.id == e)).length
  | .hpAtMost n => c.hp ≤ n
  | .hpAbove n => n < c.hp
  | .dead => c.life = .dead
  | .armored => c.armored
  | .unarmored => !c.armored
  | .notHeavy => !c.heavy
  | .unshielded => !c.shielded
  | .knows f => f ∈ c.features
  | .under e => c.effects.any (·.kind.name == e)

/-- The passive features that count for `c` right now. -/
def RuleSet.passivesOf (rs : RuleSet) (c : Creature) : List Passive :=
  rs.passives.filter fun p => p.feature ∈ c.features ∧ p.whilst.all c.like = true

/-- The counters that `k` keeps `c` from paying with. -/
def EffectKind.barsOn (k : EffectKind) (c : Creature) : List Counter :=
  (if k.live c then k.bars else []) ++ (k.tagsOn c).flatMap (·.bars)

/-- Current Speed after movement-preventing effects and numerical modifiers, not movement remaining. -/
def Creature.effectiveSpeed (c : Creature) (kind : SpeedKind) : Nat :=
  if c.effects.any (fun e => (e.kind.barsOn c).contains .movement) then 0 else c.speedOf kind

/-- SRD "Dodge": its benefits are unavailable while Incapacitated or at Speed 0. -/
def Dodge.benefits (c : Creature) : Bool :=
  !c.has .incapacitated && 0 < c.effectiveSpeed .walk

/-- Evaluated without changing which castings count, so Speed evaluation cannot recurse through itself. -/
def ContributionRequirement.holds (c : Creature) : ContributionRequirement → Bool
  | .positiveSpeed kind => 0 < c.effectiveSpeed kind
  | .withoutCondition condition => !c.has condition

/-- Whether the effect may add its own numbers right now. -/
def EffectKind.benefits (k : EffectKind) (c : Creature) : Bool :=
  k.contributionRequires.all (·.holds c)

/-- SRD "Prone": it lasts until the creature stands up. An effect of its own, because it outlives
what caused it. -/
def prone : EffectKind where
  id := ⟨1⟩
  conditions := [.prone]
  expiry := .never
  lingers := true

/-- Effects that any rule may apply without listing them. -/
def sharedEffects : List EffectKind := [prone]

/-- Everything that may be applied under `rs`. -/
def RuleSet.known (rs : RuleSet) : List EffectKind := sharedEffects ++ rs.effects

def EffectRef.picks : EffectRef → EffectKind → Bool
  | .kind id, k => k.id == id
  | .condition t, k => k.conditions.contains t
  | .endedBy m, k => k.endsOn.contains m

end Dnd
