/-!
# Core types for the battle prototype

Creatures, collected modifiers, the procedure language and the battle state.
Rules are values of these types, collected in a `RuleSet`. Nothing here names a
rule. Identifiers are plain numbers, so a feature adds one without editing this
file; `FEATURES.md` says which numbers are free.

Conventions
* Whole numbers only (`Nat`, `Int`). No `Rat`, no `String` for outcomes.
* Update records with `{ c with field := value }`, never with `⟨..⟩`.
* Dice are inputs. A rule never invents a roll.
-/

namespace Dnd

/-! ## Numbers and dice -/

/-- An admitted d20 face. -/
abbrev D20 := { n : Nat // 1 ≤ n ∧ n ≤ 20 }

inductive Ability
  | str | dex | con | int | wis | cha
  deriving DecidableEq, Repr

structure AbilityScores where
  str : Nat
  dex : Nat
  con : Nat
  int : Nat
  wis : Nat
  cha : Nat
  deriving DecidableEq, Repr

def AbilityScores.get (s : AbilityScores) : Ability → Nat
  | .str => s.str
  | .dex => s.dex
  | .con => s.con
  | .int => s.int
  | .wis => s.wis
  | .cha => s.cha

/-- SRD 5.2.1 ability modifier: (score − 10) / 2 rounded down. -/
def abilityMod (score : Nat) : Int := ((score : Int) - 10) / 2

/-- SRD 5.2.1 Proficiency Bonus by level (or CR). -/
def profBonus (level : Nat) : Nat := 2 + (level - 1) / 4

inductive RollMode
  | normal | advantage | disadvantage
  deriving DecidableEq, Repr

/-- Index into `State.roster`. -/
abbrev CreatureId := Nat

/-! ## Creatures -/

inductive DamageType
  | acid | bludgeoning | cold | fire | force | lightning | necrotic | piercing | poison
  | psychic | radiant | slashing | thunder
  deriving DecidableEq, Repr

/-- `dying` covers 0 HP without death, Stable included. See `Creature.stable`. -/
inductive Life
  | alive | dying | dead
  deriving DecidableEq, Repr

inductive Team
  | party | foes
  deriving DecidableEq, Repr

/-- SRD "Creature Type". -/
inductive CreatureType
  | aberration | beast | celestial | construct | dragon | elemental | fey | fiend | giant
  | humanoid | monstrosity | ooze | plant | undead
  deriving DecidableEq, Repr

inductive Size
  | tiny | small | medium | large | huge | gargantuan
  deriving DecidableEq, Repr

def Size.rank : Size → Nat
  | .tiny => 0 | .small => 1 | .medium => 2 | .large => 3 | .huge => 4 | .gargantuan => 5

/-- SRD "Conditions". What each one does is a table in `Dnd.Conditions`. -/
inductive ConditionTag
  | blinded | charmed | deafened
  /-- One level of it. -/
  | exhaustion
  | frightened | grappled | incapacitated | invisible | paralyzed | petrified | poisoned | prone
  | restrained | stunned | unconscious
  deriving DecidableEq, Repr

/-! ## Identifiers

Open sets: a feature picks fresh numbers. `RuleSet.WF` rejects a clash of action,
reaction or effect ids. -/

/-- Something written on a character sheet that a rule may ask for. -/
structure Feature where
  id : Nat
  deriving DecidableEq, Repr

/-- A per-rest resource: uses of a feature, or spell slots of one level. -/
structure Resource where
  id : Nat
  deriving DecidableEq, Repr

structure EffectId where
  id : Nat
  deriving DecidableEq, Repr

structure ActionId where
  id : Nat
  deriving DecidableEq, Repr

structure ReactionId where
  id : Nat
  deriving DecidableEq, Repr

namespace Feature
def secondWind : Feature := ⟨1⟩
def sacredFlame : Feature := ⟨2⟩
end Feature

namespace Resource
def secondWind : Resource := ⟨1⟩
/-- Spell slots of one level, 1 to 9, shared by every spell. -/
def spellSlot (level : Nat) : Resource := ⟨level + 1⟩
def spellSlot1 : Resource := spellSlot 1
def spellSlot2 : Resource := spellSlot 2
def spellSlot3 : Resource := spellSlot 3
def isSlot (r : Resource) : Bool := 2 ≤ r.id && r.id ≤ 10
/-- The level of a spell slot. -/
def slotLevel (r : Resource) : Option Nat := if r.isSlot then some (r.id - 1) else none
/-- What a use is worth when it is turned into something else: a slot its level, everything else 1. An exchange never
gains by it (`Op.diceWF`), so nobody gets more and more by trading. -/
def value (r : Resource) : Nat := r.slotLevel.getD 1
end Resource

/-! ## Marks: once per turn, once per round, until it recharges -/

inductive MarkScope
  /-- Until the current turn ends, whoever's turn it is. -/
  | turn
  /-- Until the next turn of its owner starts. -/
  | round
  /-- SRD "Recharge X–Y": until its owner rolls `min` or higher on a d6, which it does at the start
  of each of its turns. The interpreter asks for the die. -/
  | recharge (min : Nat)
  deriving DecidableEq, Repr

/-- Notes that its owner has used something up for a while. A price names the marks that it sets
(`Cost.marks`), and nobody can pay while one of them is set. -/
structure Mark where
  id : Nat
  scope : MarkScope := .turn
  deriving DecidableEq, Repr

/-- SRD "One Spell with a Spell Slot per Turn". The interpreter adds it to every price with a spell
slot in it, so no rule has to think of it. -/
def Mark.slot : Mark := { id := 0 }

/-- What has to be rolled to lose the mark, if it is lost by a roll. -/
def Mark.recharges (m : Mark) : Option Nat := match m.scope with | .recharge min => some min | _ => none

/-! ## Facts

The model has no positions. Whatever depends on place or sight is told by the caller, with the
input that starts a procedure. -/

/-- One thing that only the table knows about one creature, as it stands to the source of the
procedure. What is not said is not so. So by default a creature is within 5 feet, in range, without
cover, and everybody sees everybody. -/
inductive Fact
  /-- The source and this creature are more than 5 feet apart. -/
  | far
  /-- Beyond the range or reach: it cannot be chosen. -/
  | outOfRange
  /-- Beyond the normal range of a weapon, within the long one. -/
  | longRange
  | halfCover | threeQuartersCover
  /-- It cannot be chosen. -/
  | totalCover
  /-- The source cannot see it. -/
  | unseen
  /-- It cannot see the source. -/
  | blindToSource
  /-- An ally of the source that is not Incapacitated is within 5 feet of it. -/
  | allyNear
  /-- Said of the source for a ranged attack: an enemy that sees it is within 5 feet. -/
  | enemyNear
  /-- The source leaves its reach, in a way that provokes. -/
  | reachLeft
  /-- Said of the source: whatever it is afraid of is out of its sight. -/
  | fearOutOfSight
  /-- It sees the source in spite of the Invisible condition. -/
  | seesInvisibleSource
  /-- The source sees it in spite of the Invisible condition. -/
  | seenThoughInvisible
  /-- It is in the area that this effect marks, a zone or an aura, see `Dnd.Zones`. -/
  | inside (zone : EffectId)
  /-- It enters that area by what is announced. -/
  | enters (zone : EffectId)
  /-- Its choice, if a rule lets it choose how to make a test: way number `n`, the first being 0. -/
  | chooses (n : Nat)
  /-- The rule makes an exception for whoever has something that the sheets do not say, such as "it doesn't sleep" or
  "it perceives with Blindsight", and this is one. -/
  | exempt
  /-- Said of the source: it gives up the Advantage of its attack roll. -/
  | forgoes
  /-- The source has moved straight toward it, as far as the rule asks, and attacks right after that. -/
  | approached
  /-- Of several creatures whose effects could be meant, such as two that hold the same one, it is this one. -/
  | meant
  /-- It cannot use this reaction to what happens: out of its range, or out of sight. -/
  | cannotReact (reaction : ReactionId)
  deriving DecidableEq, Repr

/-- SRD "Speed", "Special Speeds". -/
inductive SpeedKind
  | walk | fly | swim | climb | burrow
  deriving DecidableEq, Repr

/-- Is it a spell, or magical at all? A rule has to say so, there is no default. -/
inductive Magic
  | mundane
  /-- SRD "Magical Effect", but nobody casts a spell: a spell that goes on, or a magic item. -/
  | effect
  | cantrip
  /-- At this level: that of the slot, if it is cast with one. -/
  | spell (level : Nat)
  deriving DecidableEq, Repr

def Magic.casts : Magic → Bool
  | .mundane | .effect => false
  | .cantrip | .spell _ => true

/-- The level of the spell, 0 for a cantrip. -/
def Magic.level : Magic → Option Nat
  | .mundane | .effect => none
  | .cantrip => some 0
  | .spell n => some n

/-- SRD "Magical Effect": "spells and other magical effects". -/
def Magic.magical (m : Magic) : Bool := m != .mundane

/-- SRD "Schools of Magic". -/
inductive School
  | abjuration | conjuration | divination | enchantment | evocation | illusion | necromancy | transmutation
  deriving DecidableEq, Repr

inductive Trigger
  | attackHit | attackMissed | damaged
  /-- Damage is about to be taken, whatever it is from. Nothing has happened yet, and it can still become less. -/
  | wouldTake
  /-- Damage is about to bring the target down to 0 Hit Points. Nothing has happened to it yet. -/
  | wouldDrop
  /-- Damage has brought it down. It has been `damaged`, too. Many creatures die of it. -/
  | dropped
  /-- An attack has hit and its damage is done, whatever got through. `Ctx.damage` is what did. -/
  | struck
  /-- The target failed a save that the source made it roll. Fires before anything comes of it. -/
  | saveFailed
  /-- The target failed an ability check. Fires before anything comes of it. -/
  | checkFailed
  /-- A spell that was cast with a spell slot has restored Hit Points to the target. -/
  | healed
  /-- Fired by `ActionSpec.announces`, e.g. leaving somebody's reach. -/
  | announced (tag : Nat)
  /-- The turn of a creature starts or ends. That creature is source and target. -/
  | turnStarts | turnEnds
  /-- A creature takes an action that casts a spell. It is source and target. -/
  | casts
  deriving DecidableEq, Repr

/-- What is at stake in the saves of a procedure: the conditions that a failure brings, and the effects that a success
ends. -/
structure Stake where
  brings : List ConditionTag := []
  ends : List EffectId := []
  deriving DecidableEq, Repr

inductive Targeting
  | self
  /-- Between 1 and `max` creatures, different ones unless `repeats`: then a creature gets the body once for each time that it is
  chosen. `dying` admits creatures at 0 Hit
  Points that are not dead, which is what the SRD does unless a rule says otherwise. `others` keeps the actor from choosing itself. -/
  | creatures (max : Nat) (dying : Bool := true) (others : Bool := false) (repeats : Bool := false)
  deriving DecidableEq, Repr


/-- What the caller says along with an input. -/
structure Facts where
  /-- Authored cast recipients, bound by the interpreter independently of procedure recipients. -/
  castTargeting : Option Targeting := none
  said : List (CreatureId × Fact) := []
  /-- The player's choice: which of the source's attacks a weapon attack is made with, see
  `Creature.attack`. -/
  attack : Nat := 0
  /-- The Speed that a move uses. -/
  speed : SpeedKind := .walk
  /-- What the procedure is. Not for the caller: the interpreter overwrites it with what the rule says. -/
  magic : Magic := .mundane
  /-- The same for the school of the spell that is cast. -/
  school : Option School := none
  /-- The level of the spell slot that it was cast with, if it was. Filled in by the interpreter. -/
  slot : Option Nat := none
  /-- The level of the spell that this is, or that it comes from: what a spell does later has the level of its effect. Filled in by
  the interpreter. -/
  level : Option Nat := none
  /-- What it answers, if it is an answer. Filled in by the interpreter. -/
  answers : Option Trigger := none
  /-- Read off the body. Filled in by the interpreter. -/
  stake : Stake := {}
  deriving DecidableEq, Repr

/-- Is `f` said about creature `id`? -/
def Facts.says (fs : Facts) (id : CreatureId) (f : Fact) : Bool := fs.said.contains (id, f)

/-- SRD "Cover": the bonus to Armor Class and Dexterity saves. Only the best cover counts. -/
def Facts.cover (fs : Facts) (id : CreatureId) : Int :=
  if fs.says id .threeQuartersCover then 5 else if fs.says id .halfCover then 2 else 0

/-- Can the source choose creature `id`? -/
def Facts.reaches (fs : Facts) (id : CreatureId) : Bool :=
  !fs.says id .outOfRange && !fs.says id .totalCover

/-! ## Collected modifiers -/

/-- How many circumstances grant Advantage and how many Disadvantage. -/
structure Modes where
  adv : Nat := 0
  dis : Nat := 0
  deriving DecidableEq, Repr

/-- The possible totals of some extra dice: `lo`, `lo + 1`, …, `lo + width`. Never
empty, so a roll with extra dice always has an answer. -/
structure Span where
  lo : Int := 0
  width : Nat := 0
  deriving DecidableEq, Repr

def Span.hi (e : Span) : Int := e.lo + e.width

/-- `+count d sides`, e.g. `Span.plus 1 4` for the 1d4 of Bless. -/
def Span.plus (count sides : Nat) : Span := { lo := count, width := count * (sides - 1) }

/-- `-count d sides`. -/
def Span.minus (count sides : Nat) : Span :=
  { lo := -(count * (sides - 1) + count : Nat), width := count * (sides - 1) }

structure PerAbility (α : Type) where
  str : α
  dex : α
  con : α
  int : α
  wis : α
  cha : α
  deriving DecidableEq, Repr

def PerAbility.get {α : Type} (p : PerAbility α) : Ability → α
  | .str => p.str
  | .dex => p.dex
  | .con => p.con
  | .int => p.int
  | .wis => p.wis
  | .cha => p.cha

def PerAbility.all {α : Type} (a : α) : PerAbility α := ⟨a, a, a, a, a, a⟩

/-! ## Damage

A blow is what one attack or effect deals at once: one or more packets, each with dice and a
damage type of its own. -/

inductive DiceCount
  | flat (n : Nat)
  /-- One, and one more at levels 5, 11 and 17 of the source. -/
  | cantrip
  /-- Half the source's level, rounded up. -/
  | halfLevel
  deriving DecidableEq, Repr

inductive DiceSource
  | weapon
  | dice (count : DiceCount) (sides : Nat)
  /-- `(5, 1, 8)` is 1d8 from level 5 of the source on. The steps go upwards, and the last one that the source has
  reached counts. Below the first it is none. -/
  | byLevel (steps : List (Nat × Nat × Nat))
  deriving DecidableEq, Repr

/-- Added to a dice total. Every part is read off the source. -/
inductive Bonus
  | flat (n : Int)
  | level
  /-- So many for each level. -/
  | levels (each : Nat)
  | ability (a : Ability)
  /-- The spellcasting ability modifier: of this ability, unless the sheet has a `casting`. -/
  | spell (a : Ability)
  /-- What the attack adds to its dice: the ability modifier, or as printed. -/
  | weaponAbility
  /-- The ability modifier of the attack alone, whatever is printed. -/
  | weaponModifier
  /-- The Proficiency Bonus. -/
  | proficiency
  /-- What it adds without the ability modifier, unless that is negative. -/
  | weaponRest
  /-- What the weapon adds if the attack is made with this spellcasting ability instead of its own. -/
  | weaponWith (a : Ability)
  deriving DecidableEq, Repr

inductive DamageKind
  | weapon
  | fixed (type : DamageType)
  deriving DecidableEq, Repr

/-- SRD "Weapon Properties", and what sort of attack it is, as far as rules ask for it. -/
inductive WeaponTag
  | ranged | finesse | light | heavy | twoHanded
  /-- SRD "Loading": one shot for an action, whatever number of attacks it has. -/
  | loading
  /-- An Unarmed Strike, which is an attack and no weapon. -/
  | unarmed
  /-- The mastery property of the weapon, by the id of its rule. -/
  | mastery (id : Nat)
  /-- SRD "Simple Weapons", as against Martial ones. For rules that ask for one. -/
  | simple
  deriving DecidableEq, Repr

/-- What an attack roll or its damage may have to be, for a modifier that is about some of them only. -/
inductive Filter
  /-- An attack of the stat block or with a weapon, not a spell attack. -/
  | weapon
  | spellAttack
  /-- With a weapon, an attack of the stat block or an Unarmed Strike. -/
  | strike
  | withTag (tag : WeaponTag)
  | withoutTag (tag : WeaponTag)
  /-- Made with this ability. -/
  | ability (a : Ability)
  /-- With attack number `n`. -/
  | attack (n : Nat)
  /-- The procedure is a cantrip, or any spell while it is being cast. What it does later is neither. -/
  | cantrip
  | cast
  | school (s : School)
  /-- The caller says that the target is in this area. -/
  | targetIn (zone : EffectId)
  deriving DecidableEq, Repr

/-- What can be asked of a creature alone, whoever's turn it is and whatever goes on. -/
inductive Like
  /-- At half its Hit Points or fewer. -/
  | bloodied
  /-- It is missing Hit Points. -/
  | hurt
  | has (tag : ConditionTag)
  | hasNot (tag : ConditionTag)
  | ofType (types : List CreatureType)
  | notOfType (types : List CreatureType)
  | bears (effect : EffectId)
  /-- It cannot have this condition. -/
  | immune (tag : ConditionTag)
  /-- At least so many of them, see `EffectKind.stacks`. -/
  | bearsTimes (effect : EffectId) (n : Nat)
  /-- It has so many Hit Points or fewer. -/
  | hpAtMost (n : Nat)
  | hpAbove (n : Nat)
  | dead
  | armored
  | unarmored
  /-- It wears no Heavy armor. -/
  | notHeavy
  /-- It uses no Shield. -/
  | unshielded
  | knows (f : Feature)
  /-- It bears an effect of this spell, whoever cast it and from what, see `EffectKind.sameAs`. -/
  | under (spell : EffectId)
  deriving DecidableEq, Repr

/-- What may be asked of an attack and of the two creatures in it, for what counts in some attacks only. -/
inductive Circumstance
  | target (is_ : Like)
  | notTarget (is_ : Like)
  | source (is_ : Like)
  | notSource (is_ : Like)
  /-- The target is of this size or smaller. -/
  | targetUpTo (size : Size)
  /-- The target has this condition from the source. -/
  | held (tag : ConditionTag)
  | notHeld (tag : ConditionTag)
  /-- The target bears this effect from the source: it hangs on it, for example. -/
  | mine (effect : EffectId)
  | notMine (effect : EffectId)
  /-- The caller has said so about the target. -/
  | told (fact : Fact)
  | untold (fact : Fact)
  /-- It is such an attack. -/
  | made (filter : Filter)
  deriving DecidableEq, Repr

/-- When a packet belongs to a blow. -/
inductive PacketWhen
  | always
  /-- Its attack roll had Advantage. -/
  | advantage
  /-- The attack is all of this. -/
  | of (filters : List Filter)
  /-- All of this holds. Two packets of which one asks for what the other rules out are "or 2d8 if …". -/
  | if_ (all : List Circumstance)
  deriving DecidableEq, Repr

/-- The damage of one type within a blow. -/
structure Packet where
  dice : DiceSource
  bonus : Bonus := .flat 0
  type : DamageKind
  needs : PacketWhen := .always
  /-- "The target's Hit Point maximum decreases by an amount equal to the damage taken" from it. Only
  `Op.damage` and attacks look at this, not a shared roll. -/
  drains : Bool := false
  /-- "This can't reduce a target's Hit Point maximum below 1." 0 is no limit: a maximum of 0 kills. -/
  drainsTo : Nat := 0
  deriving DecidableEq, Repr

/-- The dice, ability modifier and damage type of the weapon. -/
def Packet.weapon : Packet := { dice := .weapon, bonus := .weaponAbility, type := .weapon }

/-- Circumstances of an attack roll that some modifiers depend on. The facts decide them. -/
inductive Situation
  /-- Attacker and target are within 5 feet of each other. -/
  | near
  | far
  /-- The attacker sees what it is afraid of. -/
  | fearSeen
  /-- The other one does not see through the Invisible condition. -/
  | veiled
  /-- An ally of the attacker that is not Incapacitated is within 5 feet of the target. -/
  | allyNear
  deriving DecidableEq, Repr

structure PerSituation (α : Type) where
  near : α
  far : α
  fearSeen : α
  veiled : α
  allyNear : α
  deriving DecidableEq, Repr

def PerSituation.get {α : Type} (p : PerSituation α) : Situation → α
  | .near => p.near
  | .far => p.far
  | .fearSeen => p.fearSeen
  | .veiled => p.veiled
  | .allyNear => p.allyNear

def PerSituation.all {α : Type} (a : α) : PerSituation α := ⟨a, a, a, a, a⟩

/-- Extra damage of an attack that hits. -/
structure Strike where
  /-- By the ability the attack is made with. -/
  bonus : PerAbility Int := .all 0
  /-- Of the attack's own damage type. Doubled by a Critical Hit. -/
  dice : Span := {}
  deriving DecidableEq, Repr

/-- What one effect or one passive feature adds to the rolls around its bearer. Contributions add up (`Dnd.Modifiers`), so no rule asks which effects
are active. -/
structure Contribution where
  /-- On the bearer's attack rolls. -/
  attackModes : Modes := {}
  attackBonus : Int := 0
  attackDice : Span := {}
  /-- The same, in some circumstances only. -/
  attackWhen : PerSituation Modes := .all {}
  /-- On attack rolls against the bearer. -/
  defenseModes : Modes := {}
  defenseWhen : PerSituation Modes := .all {}
  /-- Above 0: a hit on the bearer from within 5 feet is a Critical Hit. -/
  critNear : Nat := 0
  /-- Above 0: a Critical Hit on the bearer is a normal hit. -/
  noCrit : Nat := 0
  acBonus : Int := 0
  /-- On the bearer's saving throws. -/
  saveModes : PerAbility Modes := .all {}
  /-- The same, only against spells and other magical effects. -/
  magicModes : PerAbility Modes := .all {}
  /-- Above 0: the bearer makes every save against spells and other magical effects, and the attack rolls of
  spells miss it. -/
  magicProof : Nat := 0
  saveBonus : PerAbility Int := .all 0
  saveDice : Span := {}
  /-- Above 0: the bearer fails these saves. -/
  saveFails : PerAbility Nat := .all 0
  /-- SRD "Evasion". Above 0: a save with this ability for half damage takes none after a success and half
  after a failure, unless the bearer has the Incapacitated condition. -/
  evades : PerAbility Nat := .all 0
  /-- SRD "Potent Cantrip". Above 0: the bearer's cantrips do half their damage after a miss or a successful
  save. -/
  potent : Nat := 0
  /-- Above 0: the bearer regains no Hit Points. -/
  noHeal : Nat := 0
  /-- Above 0: the bearer gains no Temporary Hit Points. -/
  noTempHp : Nat := 0
  /-- On the bearer's Death Saving Throws. -/
  deathModes : Modes := {}
  /-- Above 0: whoever heals the bearer counts each die as its highest number. -/
  healMost : Nat := 0
  /-- On the bearer's ability checks. -/
  checkModes : PerAbility Modes := .all {}
  /-- The same, while it sees what it is afraid of. -/
  checkFear : Modes := {}
  checkBonus : PerAbility Int := .all 0
  checkDice : Span := {}
  /-- On the damage of the bearer's attacks. -/
  strike : Strike := {}
  deriving DecidableEq, Repr

/-! ## Effects -/

/-- When an effect ends by itself. `n` counts the starts or ends of turns of the
creature that caused the effect, the next one being 1. The end of a turn that goes on when the effect comes does not count:
"until the end of your next turn" is `.endOfSource 1` whoever's turn it is, and "until the end of this turn" is `.endOfTurn`. -/
inductive Expiry
  | never
  | startOfSource (n : Nat)
  | endOfSource (n : Nat)
  /-- The same for the turns of the creature that bears the effect. -/
  | startOfBearer (n : Nat)
  | endOfBearer (n : Nat)
  /-- The end of the current turn, whoever's it is. -/
  | endOfTurn
  deriving DecidableEq, Repr

/-- Events that can end an effect early. The bearer is the subject. -/
inductive Moment
  /-- It made an attack roll. -/
  | attacks
  /-- An attack roll was made against it. -/
  | attacked
  | damaged
  /-- It dropped to 0 Hit Points. -/
  | downed
  /-- The source of the effect made an attack roll against it. For `endsOn`. -/
  | attackedBySource
  /-- This creature made one. For the interpreter: it ends effects of that creature with `attackedBySource`. -/
  | attackedBy (attacker : CreatureId)
  /-- It made an attack roll against an enemy or forced one to make a save. -/
  | engages
  /-- It got the Incapacitated condition. -/
  | incapacitated
  /-- It has cast a spell. For `EffectRef.endedBy`, and for the answers that see to it. -/
  | casts
  deriving DecidableEq, Repr

inductive Counter
  | action | bonusAction | reaction | attack | movement
  /-- No counter, but two sorts of things that a creature may be kept from, whatever they cost: casting a spell, and
  attacking. Nothing hands them out. -/
  | casting | striking
  /-- Two more: an Opportunity Attack, and regaining Hit Points. -/
  | chasing | healing
  /-- And one more: standing up. -/
  | standing
  deriving DecidableEq, Repr

/-! ## D20 Tests that are no attack -/

/-- SRD "Skills". -/
inductive Skill
  | acrobatics | animalHandling | arcana | athletics | deception | history | insight | intimidation
  | investigation | medicine | nature | perception | performance | persuasion | religion
  | sleightOfHand | stealth | survival
  deriving DecidableEq, Repr

/-- SRD "Skills" table: the ability that a skill usually goes with. -/
def Skill.ability : Skill → Ability
  | .athletics => .str
  | .acrobatics | .sleightOfHand | .stealth => .dex
  | .arcana | .history | .investigation | .nature | .religion => .int
  | .animalHandling | .insight | .medicine | .perception | .survival => .wis
  | .deception | .intimidation | .performance | .persuasion => .cha

/-- One way to make a D20 Test: a saving throw, or an ability check with a skill if one applies. -/
inductive Test
  | save (ability : Ability)
  | check (ability : Ability) (skill : Option Skill := none)
  deriving DecidableEq, Repr

inductive DcSource
  | flat (dc : Nat)
  /-- 8 + ability modifier + Proficiency Bonus of the source. -/
  | spell (ability : Ability)
  /-- The same for something that is no spell, as in Grappling. Never what the sheet prints for
  spells. -/
  | ability (ability : Ability)
  /-- SRD "Concentration": from the damage that triggered this procedure. -/
  | concentration
  /-- `n` plus the damage that triggered this procedure. -/
  | damagePlus (n : Nat)
  deriving DecidableEq, Repr

/-- How the bearer of an effect may end it with a test, see `Op.escape`. -/
structure Escape where
  ways : List Test
  /-- Read off the creature that caused the effect. -/
  dc : DcSource
  /-- "Ability checks made to escape this grapple have Disadvantage." -/
  modes : Modes := {}
  deriving DecidableEq, Repr

/-- A modifier of some attack rolls or some damage only: of those that pass all filters. What every attack roll
gets is a `Contribution`. The bonuses are read off the bearer. -/
structure Modifier where
  of : List Filter
  toHit : Bonus := .flat 0
  /-- Added once to a blow, and once to a roll that several targets share. -/
  damage : Bonus := .flat 0
  /-- `some t`: only if the blow has a packet of this type. -/
  deals : Option DamageType := none
  modes : Modes := {}
  /-- "Minimum bonus of +1", for the bonus to attack rolls. -/
  least : Option Int := none
  /-- A hit with this or a higher number on the d20 is a Critical Hit. -/
  critFrom : Nat := 20
  deriving DecidableEq, Repr

/-- Modes of the attack rolls of its bearer that are made in such circumstances. -/
structure Edge where
  whenever : List Circumstance
  /-- Only in the first round of the battle. -/
  firstRound : Bool := false
  modes : Modes := { adv := 1 }
  deriving DecidableEq, Repr

/-- A modifier of some ability checks only. -/
structure CheckShift where
  /-- Of checks with one of these skills. `[]`: of all checks. -/
  skills : List Skill := []
  /-- Only of a check to end this condition, see `Op.escape`. -/
  ends : Option ConditionTag := none
  /-- Only of a check with a skill that the creature has proficiency in. -/
  proficient : Bool := false
  modes : Modes := {}
  dice : Span := {}
  /-- A lower d20 roll counts as this one. -/
  least : Nat := 0
  deriving DecidableEq, Repr

/-- Modes of saves "to avoid or end" one of these conditions. -/
structure SaveShift where
  against : List ConditionTag
  /-- `[]`: whoever causes it. Else only to end one that lies on the bearer from a creature of such a type. -/
  from_ : List CreatureType := []
  modes : Modes := {}
  deriving DecidableEq, Repr

/-- Whom an aura or an area helps, among those of whom the caller says that they are inside. -/
inductive Members
  /-- The one whose aura it is, wherever it is, and its allies inside. -/
  | selfAndAllies
  /-- Itself and its allies, all of them only inside. -/
  | alliesInside
  /-- Itself, only inside. -/
  | selfInside
  /-- Whoever is said to be inside. If the one who made it chooses whom it helps, only those are said to be. -/
  | whoever
  deriving DecidableEq, Repr

/-- What being inside an Emanation or an area does all the time. Who is inside is said with each input
(`Fact.inside`). Two such auras of one kind do not add up, the better one counts. -/
structure Aura where
  /-- The area is that of this effect or feature, see `Fact.inside`. -/
  zone : EffectId
  members : Members := .selfAndAllies
  /-- It is gone while its bearer has the Incapacitated condition. -/
  awake : Bool := true
  attackModes : Modes := {}
  /-- On attack rolls against whom it helps. -/
  defenseModes : Modes := {}
  saveModes : PerAbility Modes := .all {}
  checkModes : PerAbility Modes := .all {}
  /-- Read off the bearer of the aura, at least `least`. -/
  saveBonus : Bonus := .flat 0
  least : Int := 0
  acBonus : Nat := 0
  /-- Whoever is inside takes no damage of these types. -/
  immunities : List DamageType := []
  /-- "Casting a spell that includes a Verbal component is impossible there." -/
  mute : Bool := false
  deriving DecidableEq, Repr

/-- What an effect does to the Speeds of its bearer, in steps of 5 feet. -/
structure SpeedShift where
  plus : Int := 0
  halved : Bool := false
  doubled : Bool := false
  /-- Speeds that the bearer has: so many steps, or as many as it walks. -/
  grants : List (SpeedKind × Option Nat) := []
  /-- "Its only method of movement is a Fly Speed of 10 feet." -/
  only : Option (SpeedKind × Nat) := none
  deriving DecidableEq, Repr

/-- A condition for an effect's own numerical contribution, not for its membership or conditions. -/
inductive ContributionRequirement
  | positiveSpeed (kind : SpeedKind)
  | withoutCondition (condition : ConditionTag)
  deriving DecidableEq, Repr

structure EffectKind where
  id : EffectId
  isCurse : Bool := false
  contribution : Contribution := {}
  /-- All must hold for its own contribution; its conditions still contribute independently. -/
  contributionRequires : List ContributionRequirement := []
  /-- SRD "Grappling", "Escape DC". `none`: no test ends it. -/
  escape : Option Escape := none
  expiry : Expiry
  endsOn : List Moment := []
  /-- On its source's turn these start the waiting time of `expiry` afresh. -/
  renewsOn : List Moment := []
  /-- The bearer has these conditions, if it is not immune to them. -/
  conditions : List ConditionTag := []
  /-- The bearer has Resistance to these. -/
  resistances : List DamageType := []
  immunities : List DamageType := []
  conditionImmunities : List ConditionTag := []
  /-- On the source's attack rolls against the bearer. -/
  markModes : Modes := {}
  /-- On the bearer's attack rolls against anybody but the source. -/
  othersModes : Modes := {}
  /-- On the damage of the source's attacks against the bearer. -/
  mark : Strike := {}
  /-- More packets for the bearer's attacks that hit. -/
  riders : List Packet := []
  /-- The same for the source's attacks against the bearer. -/
  markRiders : List Packet := []
  /-- On some of the bearer's attacks or spells. -/
  modifiers : List Modifier := []
  /-- On some of its ability checks. -/
  checks : List CheckShift := []
  saves : List SaveShift := []
  /-- Around the bearer, or in a place that it has made. -/
  auras : List Aura := []
  /-- `bars` and `conditions` count only while the bearer is not immune to this condition. -/
  barsWith : Option ConditionTag := none
  /-- They, and its numbers, count only as long as the bearer bears this effect too: "while Poisoned, the target has the Unconscious condition". -/
  during : Option EffectId := none
  /-- Another casting of the same spell whose effect has an id of its own, because it is of another level or comes from an item. -/
  sameAs : Option EffectId := none
  /-- The spell that puts several effects on one creature. They end together when the spell is dispelled. -/
  ofSpell : Option Nat := none
  /-- Of the castings of one spell the most potent counts, see `Creature.counting`. -/
  potency : Nat := 0
  /-- Modes of the bearer's attacks against the source. -/
  sourceModes : Modes := {}
  /-- Modes of the bearer's attacks against whoever is like this, and of attacks against the bearer by whoever is. -/
  versus : List (List Like × Modes) := []
  wary : List (List Like × Modes) := []
  /-- "Your Strength score is 21. It has no effect if your score is that or higher." 0 is nothing. Not for Dexterity and
  Constitution, whose Armor Class and Hit Points are on the sheet. -/
  scores : PerAbility Nat := .all 0
  /-- Added to the spell save DC of its bearer. -/
  spellDc : Nat := 0
  speed : SpeedShift := {}
  /-- The bearer is so many size categories larger, or smaller. -/
  size : Int := 0
  /-- The bearer cannot take another shape as long as the source of this bears one of those effects. -/
  pins : List EffectId := []
  /-- The bearer cannot pay with these. `incapacitated` is the usual list. -/
  bars : List Counter := []
  /-- Ends when its source loses Concentration. -/
  concentration : Bool := false
  /-- Ends when its source gets the Incapacitated condition or drops to 0 Hit Points. -/
  tethered : Bool := false
  /-- Ends when its source drops to 0 Hit Points, but not when it is Incapacitated: a stirge hangs on in its sleep. -/
  clinging : Bool := false
  /-- The bearer is not here, but in a demiplane or inside a stone. Nobody here reaches it, and it reaches nobody. -/
  away : Bool := false
  /-- "Its base Armor Class becomes 13 plus its Dexterity modifier": a number and abilities. What is better counts. -/
  armorBase : Option (Nat × List Ability) := none
  /-- "Its Armor Class is 17 if it is lower." -/
  armorFloor : Option Int := none
  /-- "Creatures of these types cannot give it these conditions." An effect that does nothing else does not come about. -/
  wards : List (List ConditionTag × List CreatureType) := []
  /-- The bearer regains Hit Points only while the caller says that it is in this place. -/
  dry : Option EffectId := none
  /-- One from each source can lie on a creature, as in "immune to this ghast's Stench". Else the newest one
  replaces all others. -/
  perSource : Bool := false
  /-- "Cumulative": another one adds to those that are there. -/
  stacks : Bool := false
  /-- It is no ongoing spell: what is left when a spell is over, such as being Prone, or what never was one. So nothing dispels it. -/
  lingers : Bool := false
  /-- For what keeps a creature here: whoever has brought it cannot send it away. -/
  stays : Bool := false
  deriving DecidableEq, Repr

/-- SRD "Incapacitated [Condition]", "Inactive": no action, Bonus Action or Reaction. An
attack left over from an Attack action is part of that action. -/
def Counter.incapacitated : List Counter := [.action, .bonusAction, .reaction, .attack]

structure EffectInstance where
  kind : EffectKind
  source : CreatureId
  /-- Turn boundaries of `clock` still to pass; see `Expiry`. -/
  turnsLeft : Nat
  /-- Whose turns count: the source's or the bearer's. -/
  clock : CreatureId := source
  /-- The level of the spell that it belongs to, if it is one. -/
  level : Option Nat := none
  deriving DecidableEq, Repr

/-- What all castings of one spell have in common. -/
def EffectKind.name (k : EffectKind) : EffectId := k.sameAs.getD k.id

/-- Do they come from one casting? -/
def EffectInstance.together (e f : EffectInstance) : Bool :=
  e.source == f.source && (e.kind.id == f.kind.id || e.kind.ofSpell.isSome && e.kind.ofSpell == f.kind.ofSpell)

/-- The most potent of the castings with this name. The newest comes first in the list, and it counts if several are equally
potent. -/
def strongest (n : EffectId) : List EffectInstance → Option EffectInstance
  | [] => none
  | e :: es =>
    let best := strongest n es
    if e.kind.name = n ∧ best.all (·.kind.potency ≤ e.kind.potency) = true then some e else best

/-- SRD "Grappling", "One Grapple per Hand", and what the like of it say: how an attack depends on whom its maker holds. -/
structure Grip where
  /-- Whoever bears this effect from it is held. -/
  by_ : EffectId
  /-- As soon as it holds so many, the attack cannot be aimed at anybody else. -/
  most : Option Nat := none
  /-- Can it be aimed at whoever is held? -/
  own : Bool := true
  deriving DecidableEq, Repr

/-- One attack of a stat block: a weapon, a claw or a bite. -/
structure Weapon where
  /-- 0 for an attack that only has a fixed part, `flat`. It rolls nothing, so a Critical Hit adds nothing. -/
  diceCount : Nat
  diceSides : Nat
  ability : Ability
  damageType : DamageType
  /-- The attack bonus as printed. `none`: ability modifier and Proficiency Bonus. -/
  toHit : Option Int := none
  /-- What is added to the dice, as printed. `none`: the ability modifier. -/
  flat : Option Int := none
  /-- More packets of every hit with it. -/
  riders : List Packet := []
  /-- What it has. Without `.ranged` it is a melee attack. -/
  tags : List WeaponTag := []
  /-- The parts of the body that it is made with and that can hold somebody. -/
  grips : List Grip := []
  /-- It costs something besides, such as Recharge or a use. Then only a rule that names it can make it
  (`ActionSpec.attack`), because that rule has the whole price. -/
  limited : Bool := false
  deriving DecidableEq, Repr

/-- The numbers of a stat block's "Spellcasting". They stand in for whatever ability a spell names,
so that one spell record serves every caster. -/
structure Casting where
  ability : Ability
  /-- The spell save DC as printed. `none`: 8 + ability modifier + Proficiency Bonus. -/
  saveDc : Option Nat := none
  /-- The spell attack bonus as printed. `none`: ability modifier + Proficiency Bonus. -/
  attackBonus : Option Int := none
  deriving DecidableEq, Repr

/-- What a turn refreshes. Also used as a price, see `Cost`. -/
structure TurnBudget where
  actions : Nat := 0
  bonusActions : Nat := 0
  reactions : Nat := 0
  /-- Attacks still owed by an Attack action already taken. -/
  attacksLeft : Nat := 0
  /-- As a price: steps of 5 feet. As a budget: how many more it could make at all in this turn. That is more than its
  Speeds allow, which is `Creature.stepsLeft`, because a Speed may rise in the middle of a turn. -/
  movement : Nat := 0
  /-- Movement spent this turn, and movement Dash has added, in steps of 5 feet.
  The spent amount includes surcharges; it is not physical distance traveled. -/
  moved : Nat := 0
  dashed : Nat := 0
  /-- SRD "Multiattack": each owed attack may have to be one of these attacks of the stat block.
  `[]`: any attack will do. In a price it names the attack that is made. -/
  owed : List (List Nat) := []
  /-- SRD "Legendary Actions": uses until the start of the creature's next turn. An action with such a
  price is offered at the end of another creature's turn and at no other time. -/
  legendary : Nat := 0
  /-- More than a creature can use: a feature that gives an attack or damage on top, and costs nothing but its
  "once per turn", takes one. So whatever such answers lead to has an end. -/
  extras : Nat := 0
  /-- So many of the actions must not be the Magic action. -/
  plain : Nat := 0
  /-- A Loading weapon was fired in the Attack action that goes on. -/
  fired : Bool := false
  /-- The attacks with Light weapons that Attack actions of this turn made, by number. -/
  light : List Nat := []
  deriving DecidableEq, Repr

/-- SRD "Actions", "Bonus Actions", "Reactions": one of each, and the Speed, in steps
of 5 feet. -/
def TurnBudget.fresh (speed : Nat := 6) (legendary : Nat := 0) : TurnBudget :=
  { actions := 1, bonusActions := 1, reactions := 1, movement := speed + 100, legendary, extras := 100 }

/-- SRD "Death Saving Throws": how many were made and how many failed. Three made is Stable. -/
structure DeathSaves where
  passed : Nat := 0
  failed : Nat := 0
  deriving DecidableEq, Repr

/-- The part of a stat block that another shape replaces. -/
structure Sheet where
  hp : Nat
  maxHp : Nat
  drained : Nat := 0
  abilities : AbilityScores
  armorClass : Nat
  weapon : Weapon
  moreAttacks : List Weapon := []
  saveProficiencies : List Ability := []
  printedSaves : List (Ability × Int) := []
  skills : List (Skill × Int) := []
  resistances : List DamageType := []
  vulnerabilities : List DamageType := []
  immunities : List DamageType := []
  conditionImmunities : List ConditionTag := []
  size : Size := .medium
  /-- In steps of 5 feet. -/
  speed : Nat := 6
  speeds : List (SpeedKind × Nat) := []
  hover : Bool := false
  deriving DecidableEq, Repr

structure Creature where
  team : Team
  type : CreatureType
  level : Nat
  abilities : AbilityScores
  /-- The maximum right now. It has lost `drained`. -/
  maxHp : Nat
  /-- What has been taken off the maximum until a Long Rest. -/
  drained : Nat := 0
  hp : Nat
  tempHp : Nat := 0
  life : Life := .alive
  /-- Only counts while `dying`. -/
  deathSaves : DeathSaves := {}
  armorClass : Nat
  /-- It wears armor, and `armorClass` counts that. -/
  armored : Bool := false
  /-- That armor is Heavy. -/
  heavy : Bool := false
  /-- It uses a Shield. -/
  shielded : Bool := false
  /-- Attack number 0. -/
  weapon : Weapon
  /-- Attacks number 1, 2, … -/
  moreAttacks : List Weapon := []
  saveProficiencies : List Ability := []
  /-- Save bonuses as printed. An ability that is not listed has its modifier, and the Proficiency
  Bonus if it is among `saveProficiencies`. -/
  printedSaves : List (Ability × Int) := []
  /-- The whole bonus of each skill, as printed: ability modifier, proficiency, Expertise. A skill that
  is not listed has the modifier of the ability that is tested. -/
  skills : List (Skill × Int) := []
  resistances : List DamageType := []
  vulnerabilities : List DamageType := []
  immunities : List DamageType := []
  conditionImmunities : List ConditionTag := []
  /-- Conditions that it always has: "The stalker has the Invisible condition." Only for those that bar nothing. -/
  innate : List ConditionTag := []
  size : Size := .medium
  /-- In steps of 5 feet. -/
  speed : Nat := 6
  /-- Special Speeds, in steps of 5 feet. One that is not listed the creature does not have. -/
  speeds : List (SpeedKind × Nat) := []
  /-- SRD "Hover": it does not fall. For the caller, no rule here looks at it. -/
  hover : Bool := false
  /-- SRD "Legendary Actions": how many it can take between two of its turns. -/
  legendaryActions : Nat := 0
  /-- "It can take one Reaction on every turn of combat." -/
  reactive : Bool := false
  features : List Feature := []
  /-- Printed numbers for spells. `none`: each spell names its ability (`.spell .wis`). -/
  casting : Option Casting := none
  /-- "+2 bonus to your spell save DC" and "to spell attack rolls", from what it wears or holds. -/
  dcBonus : Nat := 0
  spellAttackBonus : Int := 0
  /-- Remaining uses. A resource that is not listed has none. -/
  resources : List (Resource × Nat) := []
  /-- If true the creature dies at 0 HP (default monster rule). -/
  diesAtZero : Bool := false
  budget : TurnBudget := .fresh
  /-- What it has used up for this turn or round. -/
  marks : List Mark := []
  effects : List EffectInstance := []
  /-- A summoned creature: the effect that keeps it here. Its source is the summoner. -/
  bond : Option EffectId := none
  /-- In another shape: its own stat block, with the Hit Points it had. The fields above are
  then those of the shape, so whoever reads them does not have to know. -/
  natural : Option Sheet := none
  deriving DecidableEq, Repr

/-- Is what it hangs on still there? See `EffectKind.during`. -/
def EffectKind.hangs (k : EffectKind) (c : Creature) : Bool := k.during.all fun x => c.effects.any (·.kind.id == x)

/-- SRD "Combining Spell Effects": "the effects of the same spell cast multiple times don't combine. Instead, the most potent effect
from those castings applies while their durations overlap. The most recent effect applies if the castings are equally potent." All of them
lie on the creature. Does `e` count, with its numbers? What conditions do counts always (`EffectInstance.share`). Only what can lie there
once from each source competes: of anything else a second one takes the place of the first (`Creature.gainEffect`). -/
def Creature.leads (c : Creature) (e : EffectInstance) : Bool :=
  e.kind.stacks || !e.kind.perSource || strongest e.kind.name c.effects == some e

/-- And what it hangs on has to be there. -/
def Creature.heeds (c : Creature) (e : EffectInstance) : Bool := e.kind.hangs c && c.leads e

def Creature.counting (c : Creature) : List EffectInstance := c.effects.filter c.heeds

/-- Before anything changes it: from the sheet, or from an effect that grants it. The higher one counts. An effect that leaves one
Speed only leaves no other. -/
def Creature.plainSpeed (c : Creature) (k : SpeedKind) : Nat :=
  match c.effects.findSome? (·.kind.speed.only) with
  | some (k', n) => if k = k' then n else 0
  | none =>
  ((c.effects.flatMap (·.kind.speed.grants)).filterMap fun g => if g.1 = k then some (g.2.getD c.speed) else none).foldr max
    (if k = .walk then c.speed else (c.speeds.lookup k).getD 0)

/-- SRD "Speed": what changes the Speed changes each special one just the same, and gives none that is not there. -/
def Creature.speedOf (c : Creature) (k : SpeedKind) : Nat :=
  if c.plainSpeed k = 0 then 0 else
    ((c.plainSpeed k + (c.counting.map (·.kind.speed.plus)).sum).toNat *
      2 ^ (c.counting.filter (·.kind.speed.doubled)).length) / 2 ^ (c.counting.filter (·.kind.speed.halved)).length

/-- Its fastest Speed. -/
def Creature.topSpeed (c : Creature) : Nat :=
  ([SpeedKind.walk, .fly, .swim, .climb, .burrow].map c.speedOf).foldr max 0

/-- Its size category right now, as a number: Tiny is 0, Gargantuan 5. -/
def Creature.sizeRank (c : Creature) : Nat := min 5 (c.size.rank + (c.counting.map (·.kind.size)).sum).toNat

/-- Its budget when its turn starts. -/
def Creature.fresh (c : Creature) : TurnBudget := .fresh c.topSpeed c.legendaryActions

/-- SRD "Speed", "Using Different Speeds": whatever it has moved already counts against each Speed. The Speed is the one
that it has now, so what changes it counts at once. -/
def Creature.stepsLeft (c : Creature) (k : SpeedKind) : Nat :=
  if c.speedOf k = 0 then 0 else c.speedOf k + c.budget.dashed - c.budget.moved

/-- At 0 Hit Points, but safe for now. It has no turns. -/
def Creature.stable (c : Creature) : Bool := c.life == .dying && 3 ≤ c.deathSaves.passed

/-- It has turns of its own: to act, or to make a Death Saving Throw. -/
def Creature.acts (c : Creature) : Bool := c.life == .alive || (c.life == .dying && !c.stable)

/-! A resource map is an association list; the first entry of a key counts. -/

def usesOf (r : Resource) : List (Resource × Nat) → Nat
  | [] => 0
  | (k, n) :: l => if k = r then n else usesOf r l

def spendUses (r : Resource) (m : Nat) : List (Resource × Nat) → List (Resource × Nat)
  | [] => []
  | (k, n) :: l => if k = r then (k, n - m) :: l else (k, n) :: spendUses r m l

def grantUses (r : Resource) (m : Nat) : List (Resource × Nat) → List (Resource × Nat)
  | [] => if m = 0 then [] else [(r, m)]
  | (k, n) :: l => if k = r then (k, n + m) :: l else (k, n) :: grantUses r m l

/-- Remaining uses of `r`. -/
def Creature.uses (c : Creature) (r : Resource) : Nat := usesOf r c.resources

structure Sheet.WF (s : Sheet) : Prop where
  hp_pos : 0 < s.hp
  hp_le : s.hp ≤ s.maxHp
  weapon_dice : 1 ≤ s.weapon.diceSides

/-- Well-formed creature. Every rule must preserve this. -/
structure Creature.WF (c : Creature) : Prop where
  level_pos : 1 ≤ c.level
  maxHp_pos : 0 < c.maxHp
  hp_le : c.hp ≤ c.maxHp
  alive_iff : c.life = .alive ↔ 0 < c.hp
  weapon_dice : 1 ≤ c.weapon.diceSides
  natural_wf : ∀ o, c.natural = some o → o.WF

/-! ## The procedure language

An action or reaction is a price, a choice of targets and a body. The body is a
list of guarded operations that run in order against one target. An operation
that needs dice stops the battle at a Hole until the dice arrive.
-/

structure Cost where
  budget : TurnBudget := {}
  /-- The movement price is distance traveled, so Crawling can increase it.
  Fixed movement payments, such as standing or detaching a creature, are not travel. -/
  travels : Bool := false
  resource : Option (Resource × Nat) := none
  /-- `[{ id := 60 }]` is "only once on a turn", `[{ id := 60, scope := .recharge 5 }]` is
  "Recharge 5–6". -/
  marks : List Mark := []
  /-- The Speed that the movement in the price uses. The caller says it (`Facts.speed`). -/
  by_ : SpeedKind := .walk
  /-- Half the payer's Speed besides, rounded down to 5 feet and at least 5 feet. Without a Speed it
  cannot be paid. -/
  halfSpeed : Bool := false
  /-- The attack that the player has chosen, if there is one to choose. The interpreter fills it in. -/
  with_ : Option Nat := none
  /-- It is the Attack action, or one of its attacks. The interpreter fills it in. -/
  attacks : Bool := false
  /-- The chosen attack has to be a melee attack. -/
  melee : Bool := false
  /-- It casts a spell, it is an attack or has one in it, it is the Magic action. The interpreter fills them in. -/
  casting : Bool := false
  striking : Bool := false
  /-- It is an Opportunity Attack. The interpreter fills it in. -/
  chasing : Bool := false
  magicAction : Bool := false
  /-- SRD "Light": the attack has to be made with another Light weapon than one that the Attack action of this turn
  was made with. -/
  offHand : Bool := false
  deriving DecidableEq, Repr

inductive AttackVia
  /-- The source's weapon. -/
  | weapon
  /-- The same with this spellcasting ability instead of its own. -/
  | weaponWith (ability : Ability)
  /-- A spell attack with this spellcasting ability. -/
  | spell (ability : Ability) (melee : Bool := false)
  /-- An attack that is no weapon of the stat block, with its bonus as printed. -/
  | printed (ability : Ability) (bonus : Int)
  deriving DecidableEq, Repr

/-- What the total of a test has to reach. -/
inductive Against
  | dc (dc : DcSource)
  /-- The total of the test before it, in a contest. A tie goes to the one who rolls now. -/
  | lastTest
  deriving DecidableEq, Repr

/-- Who an automatic operation acts on. -/
inductive Subject
  | source | target
  deriving DecidableEq, Repr

/-- Which effects of a creature. -/
inductive EffectRef
  | kind (id : EffectId)
  /-- Those that impose this condition. -/
  | condition (tag : ConditionTag)
  /-- Those that this ends. A spell that is cast as an answer says so itself: it fires no `casts`. -/
  | endedBy (m : Moment)
  deriving DecidableEq, Repr

inductive Amount
  | flat (n : Nat)
  /-- The source's extra attacks, from its passive features. -/
  | extraAttacks
  /-- The attacks of the source's Multiattack. The attacks owed are then those that it names. -/
  | multiattack
  /-- So many, but not for the Magic action. -/
  | plain (n : Nat)
  /-- Half of one, rounded down. -/
  | halfSpeed (kind : SpeedKind)
  /-- One of the source's Speeds, in steps, for Dash. No more than 100, so that a turn has a bound. -/
  | speed (kind : SpeedKind)
  deriving DecidableEq, Repr

/-- What an answer with a die does. -/
inductive Adjust
  /-- To the attack roll or save. -/
  | raise | lower
  /-- To the damage of the attack that hit, before Resistance. -/
  | lessen
  /-- The same, but at least 1 damage is left. -/
  | shave
  /-- To damage that is about to be taken, whatever it is from: an answer to `wouldTake`. -/
  | soften
  deriving DecidableEq, Repr

/-- Something that is done at once, without dice. It takes the empty roll `.dice []`, so it can fire a trigger. -/
inductive Deed
  /-- The target dies. It takes no damage. -/
  | slay
  /-- The target's save is decided without a roll: "a Plant automatically fails the save". -/
  | settle (made : Bool)
  /-- SRD "Stable": the target, if it is dying, makes no more Death Saving Throws. -/
  | stabilize
  /-- Fires `.announced tag`. Whatever comes next can be about other creatures, or have a roll of its own for them. -/
  | announce (tag : Nat)
  /-- An answer to a hit: it is a miss after all. -/
  | divert
  /-- The target regains half of the damage that this procedure is about. -/
  | leech
  /-- The target regains all its Hit Points. -/
  | restore
  /-- The target regains its share of `ActionSpec.pool`, as the caller says (`Fact.chooses`), but not more than half its maximum in all. -/
  | share
  /-- An answer to `wouldTake`: "it halves the damage it takes (round down), and the target takes the same amount of damage". Whoever would
  take it takes half, rounded down, and the target of this body takes as much, or the rest of it if `rest`. No Resistance looks at it. -/
  | split (rest : Bool)
  /-- An answer to damage that somebody has taken: the target of this body takes the same amount. No Resistance looks at it. -/
  | suffer
  /-- The target loses these effects, as far as they come from the source: "the grappler can release the target at any time". -/
  | release (which : EffectRef)
  /-- The target loses these effects from the creatures that the caller names (`Fact.meant`), or all of them if it names none: something has moved it away from whoever holds it. -/
  | part (which : EffectRef)
  /-- Whatever hangs on the target by the first of these effects is taken off, with all of these that come from it. If several creatures
  hang on it, the caller says which one (`Fact.chooses`). -/
  | detach (effects : List EffectId)
  /-- SRD "Dispel Magic": spells on the target end. `none`: those of the level of this spell or lower. `some k`: number `k` of the others,
  counted from 0, for which `Op.unravel` has rolled. -/
  | dispel (k : Option Nat)
  deriving DecidableEq, Repr

inductive Op
  | deed (what : Deed)
  /-- The source attacks the target. Fires `attackHit` or `attackMissed`. -/
  | attackRoll (via : AttackVia)
  /-- The target saves. `cover := false`: "the target gains no benefit from Half Cover or Three-Quarters
  Cover for this save". -/
  | saveRoll (ability : Ability) (dc : DcSource) (cover : Bool := true)
  /-- A saving throw or an ability check, in one of these ways. Whoever rolls chooses
  (`Fact.chooses`), the first if it says nothing. The guards `saved` and `notSaved` are about it. -/
  | test (by_ : Subject) (ways : List Test) (against : Against)
  /-- The source tries to end an effect on itself that imposes this condition, in the ways and against
  the DC of that effect. `endEffect` with the guard `saved` then ends it. -/
  | escape (tag : ConditionTag)
  /-- SRD "Dispel Magic": the source makes a check with the ability that it casts with, DC 10 plus the level of number `k` of the spells on
  the target that are of a higher level than this spell. It is skipped if there are not so many. -/
  | unravel (ability : Ability) (k : Nat)
  /-- The target takes one blow of these packets. `half` halves each type after a successful
  save. Dice double after a Critical Hit, and riders join the first blow of an attack roll. Fires
  `damaged` once. -/
  | damage (packets : List Packet) (half : Bool := false)
  /-- The target saves against the roll that all targets share (`ActionSpec.shared`) and
  takes that damage: all of it on a failure, half or none on a success. Fires `damaged` once. -/
  | saveDamage (ability : Ability) (dc : DcSource) (half : Bool := true)
  /-- The target takes the damage of the shared roll. It takes the empty roll `.dice []`. The interpreter puts
  it behind a failed save that somebody could answer. A rule writes it for shared damage without a save. -/
  | land (half : Bool)
  /-- The attack of this body has hit and done its damage. Fires `struck`. If somebody has an answer to
  that it takes the empty roll `.dice []`, else it is skipped. It belongs to every weapon attack, so what a
  hit brings besides damage does not depend on how the attack came about. -/
  | aftermath
  /-- The rest of an operation whose damage waits for the answers to `wouldTake`. No rule writes this. -/
  | sink
  /-- The rest of an operation whose damage would have brought the target down, if somebody had an answer to that. It
  takes the empty roll: the damage lands, or as much of it as leaves 1 Hit Point. No rule writes this. -/
  | fall
  /-- An answer to `wouldDrop`: the creature has 1 Hit Point instead. Takes the empty roll. -/
  | survive
  /-- The target gains Temporary Hit Points: the dice and the bonuses, at least `least`. -/
  | gainTempHp (dice : DiceSource) (bonuses : List Bonus := []) (least : Nat := 0)
  /-- The target regains Hit Points. -/
  | heal (dice : DiceSource) (bonus : Bonus) (least : Nat := 0)
  /-- The source, who answers a roll, rolls these dice, adds the bonuses, and changes that roll or the damage of
  that attack. The procedure that is answered goes on with what it is now. -/
  | adjust (how : Adjust) (dice : DiceSource) (bonuses : List Bonus := [])
  /-- The source, who answers a roll, rolls one die of it again and has to use the new one. After a roll with
  Advantage or Disadvantage that is the lower die. The bonuses are added to the new roll. -/
  | reroll (bonuses : List Bonus := [])
  /-- The source, who answers a save, has the whole save made again, and "the new roll has Advantage". If the first one had
  Disadvantage neither counts. -/
  | recast
  /-- Automatic. Replaces an effect of the same kind on the same creature. -/
  | applyEffect (kind : EffectKind) (on : Subject)
  /-- Automatic. -/
  | endConcentration (of : Subject)
  /-- Automatic. These effects on that creature end, if the procedure is about the effect of one creature only those (`Ctx.about`). -/
  | endEffect (which : EffectRef) (on : Subject)
  /-- Automatic. The action that this reaction interrupts ends with all it still had to do,
  and so does this body. Only for reactions to `casts`. -/
  | cancel
  /-- Automatic. Notes something about that creature, see `Requirement.unmarked`. -/
  | mark (mark : Mark) (on : Subject)
  /-- The source turns `n` uses of one resource into `m` uses of another, no more than fit below `most`, and at least 1
  counts as `most`. `none`: there is no maximum. -/
  | exchange (from_ : Resource) (n : Nat) (into : Resource) (m : Nat) (most : Option Bonus)
  /-- A die is rolled, and the guards `rolled` look at it: "Roll 1d10 to determine what it does". -/
  | roll (sides : Nat)
  /-- The target regains what it absorbs of the damage that this body has just done. Takes the empty roll. The interpreter
  puts it behind that damage. No rule writes it. -/
  | drink
  /-- Automatic. The target loses this, if it has it: "it must use its Reaction". -/
  | forfeit (price : TurnBudget)
  /-- Automatic. The source gains some of a counter for this turn. -/
  | gain (counter : Counter) (amount : Amount)
  /-- The target, if it is dying and not Stable, makes a Death Saving Throw. The interpreter asks
  for it at the start of the turn. -/
  | deathSave
  /-- The target rolls a d6 to get rid of this mark, if it has it. The interpreter asks for it at
  the start of the turn. -/
  | recharge (mark : Mark)
  /-- Automatic. A creature like `sheet` joins the source's team, if the source is up. Its turn
  comes right after the current one. It bears `bond`, and it leaves when that ends with the
  source's Concentration. -/
  | summon (sheet : Creature) (bond : EffectKind)
  /-- Automatic. The target leaves the battle, if the source has summoned it. -/
  | dismiss
  /-- Automatic. The source takes this shape, if it is up. Its features and resources stay. -/
  | transform (shape : Sheet)
  /-- Automatic. It goes back to its own shape. -/
  | revert (on : Subject := .source)
  deriving DecidableEq, Repr

/-- Read from the rolls of the same procedure at the moment the operation is
reached. A later change of Armor Class therefore changes `hit`. -/
inductive Guard
  | always | hit | miss | saved | notSaved
  /-- A hit on a target of this size or smaller. -/
  | hitUpTo (size : Size)
  /-- The target is like all of this now, after what the body has done to it. -/
  | target (is_ : List Like)
  /-- All of this holds now. -/
  | if_ (all : List Circumstance)
  /-- The die of `Op.roll` shows a number from `least` to `most`. -/
  | rolled (least most : Nat)
  /-- The last save or test missed its DC by so much or more: "Failure by 5 or More". -/
  | failedBy (n : Nat)
  deriving DecidableEq, Repr

structure Instr where
  op : Op
  guard : Guard := .always
  deriving DecidableEq, Repr

inductive Requirement
  | hasFeature (f : Feature)
  | hasEffect (e : EffectId)
  | lacksEffect (e : EffectId)
  | concentrating
  /-- It has not moved in this turn. -/
  | unmoved
  /-- At 0 Hit Points and not dead. -/
  | dying
  | unarmored
  /-- It has the condition, also by another one that includes it. -/
  | has (tag : ConditionTag)
  | hasNot (tag : ConditionTag)
  | ofType (types : List CreatureType)
  | notOfType (types : List CreatureType)
  | sizeUpTo (size : Size)
  /-- At half its Hit Points or fewer. -/
  | bloodied
  | notBloodied
  /-- It is missing Hit Points. -/
  | hurt
  | levelAtLeast (n : Nat)
  /-- It has so many uses left. -/
  | hasUses (r : Resource) (n : Nat)
  /-- Some of the uses are expended: it has fewer than this, which counts as 1 if it is less. -/
  | expended (r : Resource) (most : Bonus)
  /-- It has not got this mark, from a price or from `Op.mark`. -/
  | unmarked (mark : Mark)
  | like (is_ : Like)
  | unlike (is_ : Like)
  /-- It bears an effect with this condition that a test can end. -/
  | escapable (tag : ConditionTag)
  /-- It bears this effect, and that ends by itself after so many more turn boundaries, from `least` to `most`. So it says how
  old the effect is. -/
  | turnsLeft (e : EffectId) (least most : Nat)
  /-- It is not its turn. Every legendary action requires this. -/
  | othersTurn
  | ownTurn
  deriving DecidableEq, Repr


structure ActionSpec where
  id : ActionId
  /-- Casting fires `casts` once, before anything else. The slot or other resource is spent only
  when the spell takes effect, so a countered spell costs its action and no slot. -/
  magic : Magic
  school : Option School := none
  /-- SRD "Magic [Action]", if it is no spell: a magic item or a feature that says so. -/
  magicAction : Bool := false
  /-- The spell has a Verbal component, and this way of casting it does without none. -/
  verbal : Bool := false
  /-- What the actor must have. -/
  requires : List Requirement := []
  cost : Cost
  targeting : Targeting
  /-- When a spell procedure selects different recipients from its authored attachment. -/
  castTargeting : Option Targeting := none
  /-- `(5, 2)` is "two from level 5 on": no more targets than that, whatever `targeting` allows. The steps go upwards. -/
  tiers : List (Nat × Nat) := []
  /-- "A number of creatures equal to your Charisma modifier", at least one. -/
  most : Option Bonus := none
  /-- Hit Points that the actor shares out among the targets, see `Deed.share`. No more than that in all. -/
  pool : Option Bonus := none
  /-- What each target must have. -/
  targetRequires : List Requirement := []
  /-- Each target is at most this many sizes larger than the actor. `none`: size does not matter. -/
  largerBy : Option Nat := none
  /-- Its weapon attack has to be a melee attack. -/
  melee : Bool := false
  /-- It is made with this attack of the stat block, whatever the input says. -/
  attack : Option Nat := none
  /-- Fires once per target after payment and before the first body, also for a target that is chosen several times. -/
  announces : Option Nat := none

  /-- SRD "Concentration": starting it ends the actor's previous one. -/
  concentration : Bool := false
  /-- One passive source effect, installed synchronously after successful casting payment. -/
  sourceEffect : Option EffectKind := none
  /-- SRD "Damage against Multiple Targets": rolled once, before the first body. -/
  shared : List Packet := []
  /-- Runs once per target. -/
  body : List Instr
  deriving DecidableEq, Repr

/-- Every authored operation of an action, for operation-preservation contracts. -/
def ActionSpec.instructions (spec : ActionSpec) : List Instr :=
  spec.sourceEffect.toList.map (fun k => { op := .applyEffect k .source }) ++ spec.body

theorem ActionSpec.mem_instructions_of_body {spec : ActionSpec} {i : Instr} (h : i ∈ spec.body) :
    i ∈ spec.instructions := List.mem_append_right _ h

/-- Who may react, relative to the procedure that fired the trigger. -/
inductive Role
  | target | source | allyOfTarget | enemyOfSource
  /-- Anybody but the source. -/
  | other
  | anyone
  /-- Whoever else the caller says this about. -/
  | told (fact : Fact)
  deriving DecidableEq, Repr

/-- Several creatures that a consequence is about. -/
inductive Others
  /-- Everybody else that the caller says this about, as in "each creature in a 5-foot Emanation". -/
  | told (fact : Fact)
  /-- The target of what has happened, and everybody else of whom the caller says this. -/
  | targetAnd (fact : Fact)
  /-- Whoever has this condition from the reactor, or has put it on the reactor. -/
  | tied (tag : ConditionTag)
  deriving DecidableEq, Repr

/-- Whom the reaction's body targets. Its source is the reactor. -/
inductive Aim
  | self | source | target
  /-- The body runs against each of them, either a forced consequence or a paid
  response whose targets the caller names. -/
  | each (who : Others)
  /-- Whoever bears this effect from the reactor, such as the creature that it hangs on. There is one at most (`Weapon.grips`). -/
  | bearer (effect : EffectId)
  deriving DecidableEq, Repr

/-- What an answer to a roll does to that roll, beside its own body. -/
inductive Alteration
  /-- More packets for the attack that hit. They join its blow, so a Critical Hit doubles them. -/
  | addPackets (packets : List Packet)
  /-- The attack that hit does half its damage. -/
  | halveBlow
  /-- The failed save succeeds. -/
  | succeed
  /-- The attack that missed hits, whatever its roll is. -/
  | hit
  /-- The attack that hit misses, whatever its roll is. -/
  | miss
  /-- The creature that would drop to 0 Hit Points has 1 instead. -/
  | spare
  /-- The weapon's own damage is of this type. -/
  | retype (type : DamageType)
  /-- The weapon has this mastery property for this attack instead of its own. -/
  | remaster (id : Nat)
  /-- What `Op.adjust`, `Op.reroll` and `Deed.split` come to. No rule writes these. -/
  | raise (n : Int)
  | lessen (n : Nat)
  | shave (n : Nat)
  | soften (n : Nat)
  /-- Half of damage that has not been taken yet, rounded down, see `Deed.split`. -/
  | halve
  | reface (die : D20) (bonus : Int)
  /-- See `Op.recast`: all dice of the save are new. -/
  | recast (first : D20) (second : Option D20)
  deriving DecidableEq, Repr

/-- What may be asked of the attack roll that is answered. -/
inductive Occasion
  | advantage
  /-- It would have had Advantage, and the attacker gave that up (`Fact.forgoes`). -/
  | forgone
  | noDisadvantage
  /-- It is a melee attack: with a weapon that is not a ranged one, or a spell that says so. -/
  | melee
  /-- It is an attack roll for a spell that is being cast. -/
  | spellAttack
  /-- With a weapon or an attack of the stat block, no spell attack and no Unarmed Strike. -/
  | weapon
  | withTag (tag : WeaponTag)
  | withoutTag (tag : WeaponTag)
  /-- With this attack of the stat block. -/
  | attack (n : Nat)
  /-- Made with this ability. -/
  | ability (a : Ability)
  /-- The d20 that counts, of the attack roll or the save, shows this. -/
  | face (n : Nat)
  /-- It is an attack of the stat block, and one of these is among its damage types. -/
  | deals (types : List DamageType)
  /-- The caller has said so about the target. -/
  | told (fact : Fact)
  /-- The caller has not. -/
  | untold (fact : Fact)
  /-- It is a spell cast with a slot of this level. -/
  | slot (level : Nat)
  /-- The target is another creature than the source. -/
  | another
  /-- The damage that has just been taken was of one of these types, at least in part. -/
  | dealt (types : List DamageType)
  /-- There was damage. -/
  | didDamage
  /-- No part of it was. -/
  | notDealt (types : List DamageType)
  /-- It is not the damage of a Critical Hit. -/
  | notCritical
  /-- SRD "Instant Death": it is too little to kill the creature outright. -/
  | notOutright
  deriving DecidableEq, Repr

/-- Targets chosen when an optional response is submitted. Spatial eligibility
is still a caller fact; these restrictions concern count and known identities. -/
structure ResponseTargeting where
  targeting : Targeting
  /-- Participants of the triggering procedure that cannot be chosen. -/
  except : List Subject := []
  deriving DecidableEq, Repr

/-- An answer to something that has just happened: a Reaction, a free consequence, or a choice of the
roller about its own roll. The price tells them apart. -/
structure ReactionSpec where
  id : ReactionId
  /-- A spell cast as a Reaction cannot be answered here, but it counts as one. -/
  magic : Magic
  /-- See `ActionSpec.verbal`. -/
  verbal : Bool := false
  trigger : Trigger
  role : Role
  requires : List Requirement := []
  /-- What the source of the triggering procedure must satisfy. -/
  sourceRequires : List Requirement := []
  /-- What the target of the triggering procedure must satisfy. -/
  targetRequires : List Requirement := []
  /-- Not if the target of the triggering procedure bears this effect from the reactor. -/
  unless_ : Option EffectId := none
  /-- Only if it does, as in "a creature marked by your Hunter's Mark". -/
  mine : Option EffectId := none
  /-- Only if the source of the triggering procedure is whoever has put this effect on its target, or an ally of that one,
  as in "until you or your allies damage the target". -/
  bySide : Option EffectId := none
  /-- `[[a, b], [c]]`: `a` and `b`, or `c`. `[]` asks for nothing. -/
  occasions : List (List Occasion) := []
  aim : Aim
  /-- Validate the selected set before paying, without requiring target facts
  to offer the optional response or to decline it. -/
  responseTargeting : Option ResponseTargeting := none
  /-- What each of them must satisfy, if it is about several. -/
  eachRequires : List Requirement := []
  /-- Rolled once for all of them, before the first body. -/
  shared : List Packet := []
  /-- The target is at most so many sizes larger than the one who answers. -/
  largerBy : Option Nat := none
  /-- Only about a save against an effect that brings one of these conditions, or against one that has. -/
  against : List ConditionTag := []
  /-- At most so many of them. -/
  most : Option Nat := none
  /-- The body's source is whoever caused this effect on the reactor, not the reactor. A
  repeated save needs it for its DC. -/
  onBehalf : Option EffectId := none
  /-- A forced consequence is not offered and costs nothing: its body just runs. -/
  forced : Bool := false
  /-- It is offered, but it cannot be declined: something that has to happen, with a price that keeps it from
  happening for ever, or with facts that the caller has to give. -/
  compulsory : Bool := false
  /-- This response applies only after the reactor is down or dead. Ordinary responses require it to be
  alive; forced consequences without this flag also apply while it is dying, but not dead. -/
  posthumous : Bool := false
  /-- The one that it happened to is an enemy of the reactor. -/
  foe : Bool := false
  cost : Cost := {}
  /-- Its weapon attack has to be a melee attack. -/
  melee : Bool := false
  /-- It is made with this attack of the stat block. The caller says it, and can say no other. -/
  attack : Option Nat := none
  /-- What happens to the roll that is answered, at once. -/
  alters : List Alteration := []
  body : List Instr
  deriving DecidableEq, Repr

/-- Whether this response can happen at the bearer's current life state. A forced consequence
is not an action by its bearer: being unconscious does not stop an ongoing effect. Explicit
posthumous responses keep their separate restriction to a bearer that is down or dead. -/
def ReactionSpec.allowsResponderLife (spec : ReactionSpec) (life : Life) : Bool :=
  if spec.posthumous then life != .alive
  else if spec.forced then life != .dead
  else life == .alive

/-- Permanent benefits of a feature. -/
structure Passive where
  feature : Feature
  /-- All that follows counts only while the bearer is like this, but not how many attacks it has. -/
  whilst : List Like := []
  contribution : Contribution := {}
  /-- More packets for every attack that hits. -/
  riders : List Packet := []
  modifiers : List Modifier := []
  checks : List CheckShift := []
  saves : List SaveShift := []
  auras : List Aura := []
  /-- Modes of attacks against its bearer that are made as an answer to this, such as Opportunity Attacks. -/
  guards : List (Trigger × Modes) := []
  /-- Modes of its bearer's attacks against whoever has this condition from it. -/
  holds : List (ConditionTag × Modes) := []
  /-- "Its movement provokes no Opportunity Attacks", if it moves by one of these Speeds. -/
  slips : List SpeedKind := []
  edges : List Edge := []
  /-- See `EffectKind.versus` and `EffectKind.wary`. -/
  versus : List (List Like × Modes) := []
  wary : List (List Like × Modes) := []
  /-- Its bearer has Vulnerability to this type of damage from a weapon in the hand of whoever is like this. -/
  weakTo : List (DamageType × List Like) := []
  /-- "Whenever it is subjected to this damage, it regains a number of Hit Points equal to the damage dealt." That it takes none is
  an immunity on the sheet. -/
  absorbs : List DamageType := []
  /-- "That creature regains additional Hit Points equal to `n` plus the slot's level", when a spell that its bearer casts
  with a spell slot heals somebody. -/
  mends : Option Nat := none
  /-- SRD "Extra Attack": features do not add up, the largest counts. -/
  extraAttacks : Nat := 0
  /-- SRD "Multiattack": for each attack of it, the attacks of the stat block that it may be. -/
  multiattack : List (List Nat) := []
  deriving DecidableEq, Repr

structure RuleSet where
  actions : List ActionSpec := []
  reactions : List ReactionSpec := []
  effects : List EffectKind := []
  passives : List Passive := []
  deriving DecidableEq, Repr

instance : Append RuleSet where
  append a b :=
    { actions := a.actions ++ b.actions, reactions := a.reactions ++ b.reactions
      effects := a.effects ++ b.effects, passives := a.passives ++ b.passives }

/-! ## Battle state

The battle is a total function `step : RuleSet → State → Input → Except Rejection
State` (`Dnd.Step`). `stack` is the whole continuation: its top frame is the Hole,
and the empty stack waits for a command. There is no hidden control state.
-/

/-- An attack roll on record. The outcome is not stored: it is read against the
target's current Armor Class. -/
structure AttackRecord where
  face : D20
  ability : Ability
  /-- Everything added to the face, extra dice included. -/
  bonus : Int
  mode : RollMode := .normal
  /-- The weapon it was made with, if any. -/
  weapon : Option Weapon := none
  melee : Bool := false
  /-- A hit with so much on the d20 is a Critical Hit. -/
  critFrom : Nat := 20
  /-- Its first blow has landed. A later one in the same body is no part of the attack: no extra
  damage, no Critical Hit. -/
  struck : Bool := false
  /-- Packets that somebody has added after the hit, see `Alteration`. -/
  added : List Packet := []
  halved : Bool := false
  /-- Taken off its damage by an answer. -/
  lessened : Nat := 0
  shaved : Nat := 0
  /-- See `Alteration.retype`. -/
  retyped : Option DamageType := none
  /-- It hits, whatever its roll is, see `Alteration.hit`. -/
  sure : Bool := false
  /-- It misses, see `Alteration.miss`. -/
  stray : Bool := false
  /-- Its Advantage was given up. -/
  forgone : Bool := false
  /-- The higher of two dice. -/
  high : Option D20 := none
  deriving DecidableEq, Repr

/-- A saving throw or an ability check on record, for whoever answers it. -/
structure Tested where
  /-- The ability of a saving throw. -/
  save : Option Ability
  dc : Int
  face : D20
  mode : RollMode := .normal
  high : Option D20 := none
  /-- Everything added to the face. -/
  bonus : Int
  /-- A condition or a trait has decided it, whatever is rolled. -/
  fixed : Option Bool := none
  /-- A lower face counts as this one, see `CheckShift.least`. -/
  least : Nat := 0
  deriving DecidableEq, Repr

def Tested.total (t : Tested) : Int := (max t.least t.face.val : Nat) + t.bonus

def Tested.made (t : Tested) : Bool := t.fixed.getD (decide (t.dc ≤ t.total))

/-- Damage that waits because somebody may still keep it from bringing the target down. -/
structure Blow where
  taken : Nat
  crit : Bool := false
  drain : Nat := 0
  /-- Whoever can take something off it has been asked. -/
  asked : Bool := false
  /-- Somebody has: it leaves 1 Hit Point. -/
  spared : Bool := false
  /-- It would kill the target outright, see `Creature.instantDeath`. -/
  outright : Bool := false
  deriving DecidableEq, Repr

/-- The registers of one running procedure. -/
structure Ctx where
  source : CreatureId
  target : CreatureId
  attack : Option AttackRecord := none
  /-- Whether the last save or test was a success. -/
  saved : Option Bool := none
  /-- That test, if it came after the last attack roll. In an answer to a failed check it is the test that is answered. -/
  tested : Option Tested := none
  /-- The total of the last `Op.test` or `Op.escape`. -/
  total : Int := 0
  /-- Damage dealt last, or the damage that triggered this procedure. -/
  damage : Nat := 0
  /-- The types of that damage, those that did nothing left out. -/
  types : List DamageType := []
  /-- So much of it, before anything was taken off, is of types that the target absorbs. -/
  soaked : Nat := 0
  pending : Option Blow := none
  /-- The shared roll, by type. -/
  pool : List (DamageType × Nat) := []
  /-- What the caller said when the procedure started. -/
  facts : Facts := {}
  /-- Whose effect this procedure is about, and which one if that is known: that of the caster whose spell asks for a save again, or the
  grapple that somebody tries to escape. `endEffect` then ends no other. -/
  about : Option (CreatureId × Option EffectId) := none
  deriving DecidableEq, Repr

inductive Frame
  /-- A procedure with the operations it still has to run. -/
  | proc (ctx : Ctx) (todo : List Instr)
  /-- `reactor` may use `spec` or decline. `ctx` is the interrupted procedure. -/
  | offer (reactor : CreatureId) (spec : ReactionSpec) (ctx : Ctx)
  /-- One roll of `packets` for all targets. Then `body` runs against each. -/
  | volley (source : CreatureId) (packets : List Packet) (targets : List CreatureId)
      (facts : Facts) (body : List Instr)
  /-- A spell that has been cast. When everybody who may answer has done so it is paid for and
  takes effect. -/
  | cast (caster : CreatureId) (spec : ActionSpec) (targets : List CreatureId) (facts : Facts)
  /-- Another creature's turn is ending, and this one may take a legendary action or decline. -/
  | window (creature : CreatureId)
  deriving DecidableEq, Repr

inductive Command
  | use (action : ActionId) (targets : List CreatureId) (facts : Facts)
  /-- The facts are for what happens at the end of the turn. -/
  | endTurn (facts : Facts := {})
  deriving DecidableEq, Repr

inductive Input
  | command (c : Command)
  | react (reaction : ReactionId) (facts : Facts := {})
  /-- A legendary action of the creature that is asked. -/
  | legend (action : ActionId) (targets : List CreatureId) (facts : Facts := {})
  | decline
  /-- `second` is given exactly when the roll has Advantage or Disadvantage.
  `extra` is the total of the extra dice, 0 if there are none. -/
  | d20 (first : D20) (second : Option D20 := none) (extra : Int := 0)
  /-- The sum of the rolled dice for each packet. `step` rejects totals outside the dice bounds. -/
  | dice (totals : List Nat)
  deriving DecidableEq, Repr

inductive Rejection
  /-- The input kind does not match the Hole. -/
  | unexpectedInput
  | battleFinished
  | unknownCreature
  | targetNotAlive
  | wrongTargets
  | unknownAction
  | noActionLeft
  | noBonusActionLeft
  | noReactionLeft
  | noAttackLeft
  | noMovementLeft
  | noLegendaryLeft
  /-- Only legendary actions are possible at the end of another creature's turn. -/
  | notLegendary
  | noResourceLeft
  /-- It is possible only once on a turn or in a round. -/
  | alreadyUsed
  /-- An effect keeps the creature from acting. -/
  | barred
  | featureUnavailable
  | diceOutOfBounds
  /-- A second d20 is missing or was not asked for. -/
  | wrongD20Count
  deriving DecidableEq, Repr

structure State where
  /-- Grows when somebody joins. Who leaves stays here as dead, so that ids stay valid. -/
  roster : List Creature
  /-- Initiative order, highest first. A permutation of the roster indices. -/
  order : List CreatureId
  /-- Index into `order` of the creature whose turn it is. -/
  turn : Nat
  round : Nat := 1
  stack : List Frame := []
  /-- The turn is over once the stack is empty: `endTurn` was given. -/
  ending : Bool := false
  /-- What the caller said with the end of the last turn. Nobody moves until the next turn starts, so it holds
  for what happens then, too. -/
  heard : Facts := {}
  /-- Set once one team has no living creature. Terminal. -/
  winner : Option Team := none
  deriving DecidableEq, Repr

def State.creature? (s : State) (id : CreatureId) : Option Creature := s.roster[id]?

def State.actorId? (s : State) : Option CreatureId := s.order[s.turn]?

def State.teamAlive (s : State) (t : Team) : Bool :=
  s.roster.any fun c => c.team == t && c.life == .alive

end Dnd
