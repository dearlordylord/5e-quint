import Dnd.Damage
import Dnd.Modifiers
import Dnd.Turn

/-!
# The interpreter

`step rs s i` runs the rules in `rs`. It is total and names no rule: everything a
rule does is written in the procedure language of `Dnd.Core`.

An input is resolved in three moves.
1. The top frame says what it needs (`need`), and the input is checked against it.
2. `resolve` applies the input. It may fire one trigger, and `spawn` puts the
   reactions to it on top of the interrupted procedure.
3. `settle` ends the battle if it is decided. Otherwise `unwind` runs automatic
   operations and pops finished frames until a Hole is on top.
-/

namespace Dnd

/-! ## Changes to creatures -/

/-- How many turn boundaries an effect waits for. `own`: it comes in a turn of the creature whose turns count. The end of
that turn is not the end of its next turn, so it does not count. -/
def Expiry.turns (e : Expiry) (own : Bool := false) : Nat := match e with
  | .never => 0
  | .startOfSource n | .startOfBearer n => n
  | .endOfSource n | .endOfBearer n => if own then n + 1 else n
  | .endOfTurn => 1

/-- Whose turns an effect counts. -/
def Expiry.clock (source bearer : CreatureId) : Expiry → CreatureId
  | .startOfBearer _ | .endOfBearer _ => bearer
  | _ => source

def State.lifeOf (s : State) (id : CreatureId) : Life := ((s.creature? id).map (·.life)).getD .dead

/-- Changes the active effects of every creature. -/
def State.mapEffects (s : State) (f : List EffectInstance → List EffectInstance) : State :=
  { s with roster := s.roster.map fun c => { c with effects := f c.effects } }

/-- Effects without those that `id` concentrates on. -/
def unfocus (id : CreatureId) (es : List EffectInstance) : List EffectInstance :=
  es.filter fun e => !(e.kind.concentration && e.source == id)

/-- Leaves the battle. The model has no way back, so it is the same as dead. -/
def Creature.vanish (c : Creature) : Creature :=
  { c.wear c.own with hp := 0, tempHp := 0, life := .dead, natural := none }

/-- Is `c` here only by an effect from `id` that satisfies `p`? -/
def Creature.boundTo (c : Creature) (id : CreatureId) (p : EffectKind → Bool) : Bool :=
  c.bond.any fun k => c.effects.any fun e => e.kind.id == k && e.source == id && p e.kind

/-- Creature `j` leaves with the Concentration of `id`. -/
def State.leaves (s : State) (id j : CreatureId) (c : Creature) : Bool :=
  j != id && c.boundTo id (·.concentration) && (s.creature? id).any (·.team == c.team)

/-- Those who leave with the Concentration of `id`. -/
def State.leavers (s : State) (id : CreatureId) : List CreatureId :=
  (List.range s.roster.length).filter fun j => (s.creature? j).any (s.leaves id j)

/-- Effects without those that `id` or anybody who leaves with it concentrates on. -/
def State.release (s : State) (id : CreatureId) (es : List EffectInstance) : List EffectInstance :=
  (id :: s.leavers id).foldl (fun es x => unfocus x es) es

/-- Ends whatever `id` concentrates on. Creatures that this kept here leave, and with them what
they concentrate on. SRD "Concentration". -/
def State.dropConcentration (s : State) (id : CreatureId) : State :=
  { s with roster := s.roster.mapIdx fun j c =>
      let d := { c with effects := s.release id c.effects }
      if s.leaves id j c then d.vanish else d }

/-- The same as an automatic operation. A creature that is down lost its Concentration, and
with it whom it had summoned, when it went down. -/
def State.lapse (s : State) (id : CreatureId) : State :=
  if s.lifeOf id = .alive then s.dropConcentration id else s.mapEffects (unfocus id)

/-- What `sheet` is like when it has just joined: it has no budget before its first turn. -/
def Creature.arrive (sheet : Creature) (team : Team) (id : CreatureId) (bond : EffectKind) : Creature :=
  { sheet with team, budget := {}, bond := some bond.id
               effects := [{ kind := bond, source := id, turnsLeft := bond.expiry.turns }] }

/-- `c` joins, and acts right after the current turn. -/
def State.join (s : State) (c : Creature) : State :=
  { s with roster := s.roster ++ [c]
           order := s.order.take (s.turn + 1) ++ s.roster.length :: s.order.drop (s.turn + 1) }

def State.summon (s : State) (id : CreatureId) (sheet : Creature) (bond : EffectKind) : State :=
  match s.creature? id with
  | some c => if c.life = .alive then s.join (sheet.arrive c.team id bond) else s
  | none => s

def State.dismiss (s : State) (id t : CreatureId) : State :=
  match s.creature? id, s.creature? t with
  | some c, some d =>
    if c.life = .alive ∧ c.team = d.team ∧ t ≠ id ∧ d.boundTo id (fun _ => true) = true then
      (s.updateCreature t Creature.vanish).mapEffects (unfocus t)
    else s
  | _, _ => s

def State.concentrates (s : State) (id : CreatureId) : Bool :=
  s.roster.any (·.effects.any fun e => e.kind.concentration && e.source == id)

/-- The newest effect comes first. It takes the place of an older one from the same source, or from anybody unless they can lie side
by side (`EffectKind.perSource`). Which one counts then says `Creature.counting`. -/
def Creature.gainEffect (kind : EffectKind) (source clock : CreatureId) (c : Creature) (own : Bool := false)
    (level : Option Nat := none) : Creature :=
  { c with effects := { kind, source, turnsLeft := kind.expiry.turns own, clock, level } ::
      c.effects.filter fun e => e.kind.id != kind.id || kind.stacks || (kind.perSource && e.source != source) }

/-- Ends the effects that this event ends. -/
def Creature.endOn (m : Moment) (c : Creature) : Creature :=
  { c with effects := c.effects.filter fun e => !(e.kind.endsOn.contains m || match m with
      | .attackedBy x => e.source == x && e.kind.endsOn.contains .attackedBySource
      | _ => false) }

/-- Restarts the effects that this event renews. `actor` is whose turn it is. -/
def Creature.renewOn (m : Moment) (actor : Option CreatureId) (c : Creature) : Creature :=
  { c with effects := c.effects.map fun e =>
      if e.kind.renewsOn.contains m ∧ actor = some e.source then
        { e with turnsLeft := e.kind.expiry.turns (actor == some e.clock) } else e }

/-- `c` attacks `d` or makes it save. -/
def Creature.engage (c : Creature) (actor : Option CreatureId) (d : Creature) : Creature :=
  { c with effects := if c.team = d.team then c.effects else (c.renewOn .engages actor).effects }

/-- Is it the effect that a procedure is about, or is that about none? See `Ctx.about`. -/
def EffectInstance.isOf (e : EffectInstance) (about : Option (CreatureId × Option EffectId)) : Bool :=
  about.all fun (x, k) => e.source == x && k.all (· == e.kind.id)

def Creature.loseEffect (r : EffectRef) (c : Creature) (about : Option (CreatureId × Option EffectId) := none) : Creature :=
  { c with effects := c.effects.filter fun e => !(r.picks e.kind && e.isOf about) }

/-- The same with a look at who has caused them. -/
def Creature.shed (p : EffectInstance → Bool) (c : Creature) : Creature :=
  { c with effects := c.effects.filter (!p ·) }

/-- Does it keep `c` from acting? -/
def EffectKind.incapacitates (k : EffectKind) (c : Creature) : Bool :=
  Counter.incapacitated.all (k.barsOn c).contains

def TurnBudget.gain (b : TurnBudget) (n : Nat) : Counter → TurnBudget
  | .action => { b with actions := b.actions + n }
  | .bonusAction => { b with bonusActions := b.bonusActions + n }
  | .reaction => { b with reactions := b.reactions + n }
  | .attack => { b with attacksLeft := b.attacksLeft + n }
  | .movement => { b with movement := b.movement + n, dashed := b.dashed + n }
  | .casting | .striking | .chasing | .healing | .standing => b

def Creature.gain (counter : Counter) (n : Nat) (c : Creature) : Creature :=
  { c with budget := c.budget.gain n counter }

/-- Owed attacks that Multiattack names: `names` is what it names, if it is a Multiattack. `plain`: how many of the actions that
it has got must not be the Magic action. -/
def Creature.owe (names : Option (List (List Nat))) (c : Creature) (plain : Nat := 0) : Creature :=
  { c with budget := { c.budget with owed := names.getD c.budget.owed, plain := c.budget.plain + plain } }

/-- Pays for attack number `n` with one of the owed attacks that may be that one. -/
def settleOwed (owed : List (List Nat)) (n : Nat) : List (List Nat) :=
  owed.eraseP (·.contains n)

def TurnBudget.minus (b p : TurnBudget) : TurnBudget where
  actions := b.actions - p.actions
  bonusActions := b.bonusActions - p.bonusActions
  reactions := b.reactions - p.reactions
  attacksLeft := b.attacksLeft - p.attacksLeft
  movement := b.movement - p.movement
  moved := b.moved
  plain := b.plain
  dashed := b.dashed
  owed := p.owed.flatten.foldl settleOwed b.owed
  legendary := b.legendary - p.legendary
  extras := b.extras - p.extras

/-- Is there an owed attack that may be the attack named in the price? -/
def TurnBudget.owes (b p : TurnBudget) : Bool :=
  (p.owed.flatten.all fun n => b.owed.any (·.contains n)) || b.owed.isEmpty

/-- SRD "Legendary Actions": one that cannot take actions cannot take these either. -/
def Cost.takes (p : Cost) : Counter → Bool
  | .action => 0 < p.budget.actions + p.budget.legendary
  | .bonusAction => 0 < p.budget.bonusActions
  | .reaction => 0 < p.budget.reactions
  | .attack => 0 < p.budget.attacksLeft
  | .movement => p.halfSpeed || 0 < p.budget.movement
  | .casting => p.casting
  | .striking => p.striking
  | .chasing => p.chasing
  -- SRD "Prone": nothing else costs half of a Speed.
  | .standing => p.halfSpeed
  -- No price has healing in it. `Creature.unhealing` asks for it.
  | .healing => false

/-- SRD "Crawling": each foot costs one extra foot on ordinary terrain.
Distances and prices here are in steps of 5 feet. Difficult Terrain needs its own supplied facts. -/
def Crawling.cost (distance : Nat) : Nat := distance + distance

/-- The movement spent on `p`, with Crawling applied only to traveled distance.
Standing remains a separate fixed payment even while the creature is Prone. -/
def Creature.stepsDue (c : Creature) (p : Cost) : Nat :=
  (if p.travels && c.has .prone then Crawling.cost p.budget.movement else p.budget.movement) +
    if p.halfSpeed then max 1 (c.speedOf .walk / 2) else 0

/-- Attack number `n` of the stat block. A number that there is not is the first one. -/
def Creature.attack (c : Creature) (n : Nat) : Weapon := (c.weapon :: c.moreAttacks).getD n c.weapon

/-- Has it chosen an attack that it cannot make in this way? -/
def Creature.misuses (c : Creature) (p : Cost) : Bool :=
  p.with_.any fun n => (c.attack n).limited || (p.melee && (c.attack n).tags.contains .ranged) ||
    -- SRD "Loading": one shot in an action.
    (0 < p.budget.attacksLeft && c.budget.fired && (c.attack n).tags.contains .loading) ||
    (p.offHand && !((c.attack n).tags.contains .light && c.budget.light.any (· != n)))

/-- Does the attack in the price, which is one of an Attack action, use a weapon with this? -/
def Creature.strikesWith (c : Creature) (p : Cost) (t : WeaponTag) : Bool :=
  p.attacks && p.with_.any fun n => (c.attack n).tags.contains t

/-- Why `c` cannot pay `p`, if it cannot. -/
def Creature.lacks (c : Creature) (p : Cost) : Option Rejection :=
  if c.effects.any fun e => (e.kind.barsOn c).any p.takes then some .barred
  else if c.misuses p then some .featureUnavailable
  else if c.budget.actions < p.budget.actions ∨ (p.magicAction = true ∧ c.budget.actions < p.budget.actions + c.budget.plain) then
    some .noActionLeft
  else if c.budget.bonusActions < p.budget.bonusActions then some .noBonusActionLeft
  else if c.budget.reactions < p.budget.reactions then some .noReactionLeft
  else if c.budget.attacksLeft < p.budget.attacksLeft ∨ c.budget.owes p.budget = false then
    some .noAttackLeft
  else if (0 < c.stepsDue p ∧ c.stepsLeft p.by_ < c.stepsDue p) ∨ c.budget.movement < c.stepsDue p then
    some .noMovementLeft
  else if c.budget.legendary < p.budget.legendary then some .noLegendaryLeft
  else if c.budget.extras < p.budget.extras then some .alreadyUsed
  else if p.marks.any c.marks.contains then some .alreadyUsed
  else match p.resource with
    | none => none
    | some (r, n) => if c.uses r < n then some .noResourceLeft else none

def Creature.pay (p : Cost) (c : Creature) : Creature :=
  { c with
    budget := { c.budget.minus p.budget with
      movement := c.budget.movement - c.stepsDue p
      moved := c.budget.moved + c.stepsDue p
      -- What is not the Magic action takes one of those that cannot be, if there is one.
      plain := if p.magicAction then c.budget.plain else c.budget.plain - p.budget.actions
      -- A new action may fire again.
      fired := c.strikesWith p .loading || c.budget.fired && p.budget.actions == 0
      light := if c.strikesWith p .light then p.with_.toList ++ c.budget.light else c.budget.light }
    marks := p.marks ++ c.marks
    resources := match p.resource with
      | none => c.resources
      | some (r, n) => spendUses r n c.resources }

/-- A d6 for a spent ability. High enough, and the mark goes. -/
def Creature.recover (m : Mark) (roll : Nat) (c : Creature) : Creature :=
  if m.recharges.any (· ≤ roll) then { c with marks := c.marks.filter (· != m) } else c

/-! ## Turn boundaries -/

inductive Boundary
  | starts | ends
  deriving DecidableEq, Repr

/-- `x` starts or ends a turn. An effect that has waited long enough goes. -/
def tick (x : CreatureId) (b : Boundary) (es : List EffectInstance) : List EffectInstance :=
  es.filterMap fun e =>
    let counts := match e.kind.expiry, b with
      | .startOfSource _, .starts | .endOfSource _, .ends
      | .startOfBearer _, .starts | .endOfBearer _, .ends => e.clock == x
      | .endOfTurn, .ends => true
      | _, _ => false
    if counts then
      if e.turnsLeft ≤ 1 then none else some { e with turnsLeft := e.turnsLeft - 1 }
    else some e

/-- The creatures passed over when the one at position `p` acts next. They have no use for
their turns, but these still go by. -/
def State.skipped (s : State) (p : Nat) : List CreatureId :=
  (if s.turn < p then List.range' (s.turn + 1) (p - (s.turn + 1))
    else List.range' (s.turn + 1) (s.order.length - (s.turn + 1)) ++ List.range p).filterMap
      (s.order[·]?)

/-- The turn boundaries passed when the creature at position `p` acts next. -/
def State.boundaries (s : State) (p : Nat) : List (CreatureId × Boundary) :=
  (s.actorId?.toList.map (·, .ends)) ++
    (s.skipped p).flatMap (fun x => [(x, .starts), (x, .ends)]) ++
    (s.order[p]?).toList.map (·, .starts)

def tickAll (bs : List (CreatureId × Boundary)) (es : List EffectInstance) : List EffectInstance :=
  bs.foldl (fun es b => tick b.1 b.2 es) es

/-- SRD "Reactions", "Your Turn": the budget is back at the start of a turn, also of a turn
that a creature at 0 Hit Points cannot use. -/
def State.refresh (s : State) (ids : List CreatureId) : State :=
  { s with roster := s.roster.mapIdx fun i c => if i ∈ ids then c.refreshBudget else c }

/-- Does a mark outlast the start of a new turn? `own`: it is a turn of the mark's owner. -/
def MarkScope.outlasts (own : Bool) : MarkScope → Bool
  | .turn => false
  | .round => !own
  | .recharge _ => true

/-- A new turn: marks for one turn go, those for a round go with a turn of their owner. Whoever has a Reaction on every turn has it
again. -/
def Creature.renewed (c : Creature) : TurnBudget :=
  if c.reactive then { c.budget with reactions := 1 } else c.budget

def State.wipe (s : State) (ids : List CreatureId) : State :=
  { s with roster := s.roster.mapIdx fun i c =>
      { c with marks := c.marks.filter (·.scope.outlasts (i ∈ ids)), budget := c.renewed } }

/-- `advanceTurn` with the effects that the passing of turns ends, the budgets that
skipped turns restore, and the marks that go. -/
def State.passTurn (s : State) : State :=
  match s.nextTurn? with
  | none => s
  | some p => advanceTurn (((s.mapEffects (tickAll (s.boundaries p))).refresh (s.skipped p)).wipe
      (s.skipped p ++ (s.order[p]?).toList))

/-! ## Reading the numbers of an operation -/

/-- SRD "Cantrip Upgrade": one more die at levels 5, 11 and 17. -/
def cantripDice (level : Nat) : Nat :=
  if level < 5 then 1 else if level < 11 then 2 else if level < 17 then 3 else 4

def DiceCount.eval (c : Creature) : DiceCount → Nat
  | .flat n => n
  | .cantrip => cantripDice c.level
  | .halfLevel => (c.level + 1) / 2

/-- Number of dice and their sides. -/
def DiceSource.eval (c : Creature) : DiceSource → Nat × Nat
  | .weapon => (c.weapon.diceCount, c.weapon.diceSides)
  | .dice count sides => (count.eval c, sides)
  | .byLevel steps => (((steps.filter (·.1 ≤ c.level)).getLast?).map (·.2)).getD (0, 1)

/-- The ability that `c` casts a spell with whose record names `a`. -/
def Creature.castWith (c : Creature) (a : Ability) : Ability := (c.casting.map (·.ability)).getD a

/-- SRD "Spell Save DC", or as printed. -/
def Creature.spellDC (c : Creature) (a : Ability) : Nat :=
  ((c.casting.bind (·.saveDc)).map fun n => (n + c.lift (c.castWith a)).toNat).getD (spellSaveDC c (c.castWith a)) + c.dcBonus +
    (c.counting.map (·.kind.spellDc)).sum

/-- SRD "Spell Attack Bonus", or as printed. -/
def Creature.spellAttack (c : Creature) (a : Ability) : Int :=
  ((c.casting.bind (·.attackBonus)).map (· + c.lift (c.castWith a))).getD
    (c.mod (c.castWith a) + (profBonus c.level : Int)) + c.spellAttackBonus

/-- What changes if the weapon is used with spellcasting ability `a` instead of its own. -/
def Creature.swap (c : Creature) (a : Ability) : Int :=
  c.mod (c.castWith a) - c.mod c.weapon.ability

/-- What the weapon adds to its dice: the ability modifier, or as printed. -/
def Creature.weaponFlat (c : Creature) : Int :=
  (c.weapon.flat.map (· + c.lift c.weapon.ability)).getD (c.mod c.weapon.ability)

def Bonus.eval (c : Creature) : Bonus → Int
  | .flat n => n
  | .level => c.level
  | .levels k => (k * c.level : Nat)
  | .ability a => c.mod a
  | .spell a => c.mod (c.castWith a)
  | .weaponAbility => c.weaponFlat
  | .weaponModifier => c.mod c.weapon.ability
  | .weaponWith a => c.weaponFlat + c.swap a
  | .proficiency => profBonus c.level
  | .weaponRest => c.weaponFlat - max 0 (c.mod c.weapon.ability)

def DamageKind.eval (c : Creature) : DamageKind → DamageType
  | .weapon => c.weapon.damageType
  | .fixed t => t

/-- SRD "Making an Attack", "Spell Attacks". -/
def AttackVia.eval (c : Creature) : AttackVia → Int
  | .weapon => attackBonus c
  | .weaponWith a => attackBonus c + c.swap a
  | .spell a _ => c.spellAttack a
  | .printed _ n => n

def AttackVia.ability (c : Creature) : AttackVia → Ability
  | .weapon => c.weapon.ability
  | .weaponWith a => c.castWith a
  | .spell a _ => c.castWith a
  | .printed a _ => a

def AttackVia.used (c : Creature) : AttackVia → Option Weapon
  | .weapon => some c.weapon
  | .weaponWith a => some { c.weapon with ability := c.castWith a }
  | .spell .. | .printed .. => none

def AttackVia.melee (c : Creature) : AttackVia → Bool
  | .weapon | .weaponWith _ => !c.weapon.tags.contains .ranged
  | .spell _ m => m
  | .printed .. => false

/-- SRD "Concentration": 10 or half the damage, at most 30. -/
def DcSource.eval (c : Creature) (damage : Nat) : DcSource → Nat
  | .flat n => n
  | .spell a => c.spellDC a
  | .ability a => spellSaveDC c a
  | .concentration => min 30 (max 10 (damage / 2))
  | .damagePlus n => n + damage

/-- See `Op.exchange`. -/
def Creature.exchange (r : Resource) (n : Nat) (r' : Resource) (m : Nat) (most : Option Bonus) (c : Creature) : Creature :=
  if n ≤ c.uses r then
    let room := (most.map fun (b : Bonus) => ((max 1 (b.eval c)) - c.uses r').toNat).getD m
    { c with resources := grantUses r' (min m room) (spendUses r n c.resources) }
  else c

/-- SRD "Extra Attack" (Multiclassing): the largest number counts. -/
def RuleSet.extraAttacks (rs : RuleSet) (c : Creature) : Nat :=
  ((rs.passives.filter (·.feature ∈ c.features)).map (·.extraAttacks)).foldr max 0

/-- SRD "Multiattack". A creature has one at most. -/
def RuleSet.multiattack (rs : RuleSet) (c : Creature) : List (List Nat) :=
  (((rs.passives.filter (·.feature ∈ c.features)).map (·.multiattack)).find? (· ≠ [])).getD []

def Amount.eval (rs : RuleSet) (c : Creature) : Amount → Nat
  | .flat n => n
  | .plain n => n
  | .extraAttacks => rs.extraAttacks c
  | .multiattack => (rs.multiattack c).length
  | .speed k => min 100 (c.effectiveSpeed k)
  | .halfSpeed k => min 100 (c.speedOf k / 2)

/-- How many of them must not be the Magic action. -/
def Amount.mundane : Amount → Nat
  | .plain n => n
  | _ => 0

/-- The names of the attacks that are handed out. -/
def Amount.names (rs : RuleSet) (c : Creature) : Amount → Option (List (List Nat))
  | .multiattack => some (rs.multiattack c)
  | _ => none

/-- `c` with that attack in hand: all numbers of the procedure `ctx` are read off this. -/
def Creature.wield (c : Creature) (ctx : Ctx) : Creature :=
  let w := c.attack ctx.facts.attack
  { c with weapon := { w with damageType := (ctx.attack.bind (·.retyped)).getD w.damageType } }

/-- Does `x` hold for this attack roll? `own`: for a modifier on the attacker, not on the target. -/
def Situation.holds (ctx : Ctx) (own : Bool) : Situation → Bool
  | .near => !ctx.facts.says ctx.target .far
  | .far => ctx.facts.says ctx.target .far
  | .fearSeen => !ctx.facts.says ctx.source .fearOutOfSight
  | .allyNear => ctx.facts.says ctx.target .allyNear
  | .veiled => !ctx.facts.says ctx.target (if own then .seesInvisibleSource else .seenThoughInvisible)

/-- The modes that count in this attack roll. -/
def PerSituation.now (ctx : Ctx) (own : Bool) (p : PerSituation Modes) : Modes :=
  [Situation.near, .far, .fearSeen, .veiled, .allyNear].foldr
    (fun x m => (if x.holds ctx own then p.get x else {}) + m) {}

/-- SRD "Unseen Attackers and Targets", "Range": what the facts add to an attack roll. -/
def Ctx.modes (ctx : Ctx) : Modes where
  adv := (ctx.facts.says ctx.target .blindToSource).toNat
  dis := (ctx.facts.says ctx.target .unseen).toNat + (ctx.facts.says ctx.target .longRange).toNat +
    (ctx.facts.says ctx.source .enemyNear).toNat

/-- What `k`, put on somebody by `source`, adds to the bearer's attack rolls against `target`. -/
def EffectInstance.towards (c : Creature) (target : CreatureId) (e : EffectInstance) : Modes :=
  if e.source = target then {}
  else e.kind.othersModes + ((e.kind.tagsOn c).map (·.othersModes)).foldr (· + ·) {}

/-- Is one of the conditions `t` of `d` from `c`, creature number `a`? -/
def Creature.holds (a : CreatureId) (t : ConditionTag) (d : Creature) : Bool :=
  d.effects.any fun e => e.source == a && (e.kind.tagsOn d).contains t

/-- What depends on what sort of creature the other one is: of the attacker `c` against `d`, and of `d` against `c`. -/
def RuleSet.pairing (rs : RuleSet) (c d : Creature) : List Modes :=
  ((((rs.passivesOf c).flatMap (·.versus) ++ c.effects.flatMap (·.kind.versus)).filter (·.1.all d.like)) ++
    (((rs.passivesOf d).flatMap (·.wary) ++ d.effects.flatMap (·.kind.wary)).filter (·.1.all c.like))).map (·.2)

/-- What the attacker has against whoever it holds, the target against such an answer, and an effect against attacks
on its source. -/
def RuleSet.between (rs : RuleSet) (ctx : Ctx) (c d : Creature) : Modes :=
  let mine := ((rs.passivesOf c).flatMap (·.holds)).filter (d.holds ctx.source ·.1)
  let its := ((rs.passivesOf d).flatMap (·.guards)).filter (ctx.facts.answers == some ·.1)
  let bound := (c.effects.filter (·.source == ctx.target)).map (·.kind.sourceModes)
  ((mine.map (·.2)) ++ (its.map (·.2)) ++ bound ++ rs.pairing c d).foldr (· + ·) {}

/-- All that adds to an attack roll of `c` against `d` besides what each of them has against
everybody: facts, circumstances, and effects between the two. -/
def RuleSet.circumstances (rs : RuleSet) (ctx : Ctx) (c d : Creature) : Modes :=
  ctx.modes + rs.between ctx c d + ((rs.contribution c).attackWhen.now ctx true + (rs.contribution d).defenseWhen.now ctx false) +
    ((c.effects.map (·.towards c ctx.target)).foldr (· + ·) {} +
      ((d.effects.filter (·.source == ctx.source)).map (·.kind.markModes)).foldr (· + ·) {})

/-- SRD "Cover": what the facts add to a save of the target. -/
def Ctx.saveCover (ctx : Ctx) (a : Ability) : Int := if a = .dex then ctx.facts.cover ctx.target else 0

/-! ### Auras -/

/-- Is `x` one of those whom this aura of `o`, creature number `b`, helps right now? -/
def Aura.reaches (s : State) (fs : Facts) (x b : CreatureId) (o : Creature) (u : Aura) : Bool :=
  !(u.awake && (o.life != .alive || o.has .incapacitated)) &&
    match u.members with
    | .selfAndAllies => x == b || (fs.says x (.inside u.zone) && (s.creature? x).any (·.team == o.team))
    | .alliesInside => fs.says x (.inside u.zone) && (s.creature? x).any (·.team == o.team)
    | .selfInside => x == b && fs.says x (.inside u.zone)
    | .whoever => fs.says x (.inside u.zone)

/-- The auras that a creature has. -/
def RuleSet.aurasOf (rs : RuleSet) (o : Creature) : List Aura :=
  (rs.passivesOf o).flatMap (·.auras) ++ o.effects.flatMap (·.kind.auras)

/-- The auras that help `x`, each with its bearer. -/
def RuleSet.auras (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) : List (Aura × Creature) :=
  (List.range s.roster.length).flatMap fun b => match s.creature? b with
    | some o => ((rs.aurasOf o).filter (·.reaches s fs x b o)).map (·, o)
    | none => []

/-- The best of the auras of each kind, added up. -/
def bestOfEach (f : Aura × Creature → Int) (l : List (Aura × Creature)) : Int :=
  ((l.map (·.1.zone)).eraseDups.map fun z => ((l.filter (·.1.zone == z)).map f).foldr max 0).sum

def RuleSet.auraSave (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) : Int :=
  bestOfEach (fun (u, o) => max u.least (u.saveBonus.eval o)) (rs.auras s fs x)

def RuleSet.auraAc (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) : Int :=
  bestOfEach (fun (u, _) => u.acBonus) (rs.auras s fs x)

/-- What a body puts at stake. Every rule says it by what it does, so nobody has to say it a second time. -/
def stakes (body : List Instr) : Stake where
  brings := body.flatMap fun i => match i.guard, i.op with | .notSaved, .applyEffect k _ => k.conditions | _, _ => []
  ends := body.filterMap fun i => match i.guard, i.op with | .saved, .endEffect (.kind k) _ => some k | _, _ => none

/-- Is a save of `d` about this condition? -/
def Stake.about (k : Stake) (d : Creature) (t : ConditionTag) : Bool :=
  k.brings.contains t || d.effects.any fun e => k.ends.contains e.kind.id && e.kind.conditions.contains t

/-- What `x` has on saves to avoid or end some condition, if this is one. -/
def RuleSet.stakeModes (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) : Modes :=
  match s.creature? x with
  | some d => ((((rs.passivesOf d).flatMap (·.saves) ++ d.effects.flatMap (·.kind.saves)).filter fun m =>
      m.against.any fun t => if m.from_ = [] then fs.stake.about d t else
        -- What lies on it already, from such a creature.
        d.effects.any fun e => fs.stake.ends.contains e.kind.id && e.kind.conditions.contains t &&
          (s.creature? e.source).any (·.type ∈ m.from_)).map (·.modes)).foldr (· + ·) {}
  | none => {}

/-- From auras, and because of what is at stake. -/
def RuleSet.auraSaveModes (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) (a : Ability) : Modes :=
  ((rs.auras s fs x).map (·.1.saveModes.get a)).foldr (· + ·) {} + rs.stakeModes s fs x

def RuleSet.auraCheckModes (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) (a : Ability) : Modes :=
  ((rs.auras s fs x).map (·.1.checkModes.get a)).foldr (· + ·) {}

def RuleSet.auraAttack (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) : Modes :=
  ((rs.auras s fs x).map (·.1.attackModes)).foldr (· + ·) {}

def RuleSet.auraDefense (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) : Modes :=
  ((rs.auras s fs x).map (·.1.defenseModes)).foldr (· + ·) {}

/-- What is on a creature that makes a place around it, or somewhere else, that keeps spells with a Verbal component from being cast. -/
def State.hushed (s : State) (fs : Facts) (x : CreatureId) : Bool :=
  (List.range s.roster.length).any fun b => (s.creature? b).any fun o =>
    o.effects.any (·.kind.auras.any fun u => u.mute && u.reaches s fs x b o)

/-- `d`, creature number `x`, with what the places that it is in keep off it. -/
def RuleSet.placed (rs : RuleSet) (s : State) (fs : Facts) (x : CreatureId) (d : Creature) : Creature :=
  { d with immunities := (rs.auras s fs x).flatMap (·.1.immunities) ++ d.immunities }

/-- What auras do to an attack roll: those that help the attacker, and those that guard the target. -/
def RuleSet.auraFight (rs : RuleSet) (s : State) (ctx : Ctx) : Modes :=
  rs.auraAttack s ctx.facts ctx.source + rs.auraDefense s ctx.facts ctx.target

/-! ### Saving throws and ability checks in general -/

/-- A test that is due: who makes it, in which ways, and what the total has to reach. -/
structure Trial where
  who : CreatureId
  ways : List Test
  dc : Int
  /-- The condition that it is to end. -/
  ends : Option ConditionTag := none
  /-- What the thing that it is to end adds. -/
  modes : Modes := {}
  deriving DecidableEq, Repr

/-- The spells of a higher level than `n` that lie on it, each by one of its effects. -/
def Creature.spellsAbove (d : Creature) (n : Nat) : List EffectInstance :=
  d.effects.filter fun e => e.level.any (n < ·) && d.effects.find? e.together == some e

/-- The way that the caller has said `id` chooses, or the first. -/
def Trial.way (t : Trial) (facts : Facts) : Option Test :=
  (facts.said.findSome? fun
    | (id, .chooses n) => if id = t.who then t.ways[n]? else none
    | _ => none).or t.ways.head?

def Against.value (c : Creature) (ctx : Ctx) : Against → Int
  | .dc d => d.eval c ctx.damage
  | .lastTest => ctx.total

/-- The effect on `d` that imposes `tag` and that a test can end. Of several it is that of the creature that the caller names, or the
newest. -/
def Creature.holding (d : Creature) (tag : ConditionTag) (facts : Facts := {}) : Option EffectInstance :=
  let ends (e : EffectInstance) := e.kind.conditions.contains tag && e.kind.escape.isSome
  (d.effects.find? fun e => ends e && facts.says e.source .meant).or (d.effects.find? ends)

/-- The test that an operation is about. -/
def State.trial (s : State) (ctx : Ctx) : Op → Option Trial
  | .test by_ ways against => (s.creature? ctx.source).map fun c =>
      { who := match by_ with | .source => ctx.source | .target => ctx.target
        ways, dc := against.value c ctx }
  | .escape tag => do
      let e ← (← s.creature? ctx.source).holding tag ctx.facts
      let x ← e.kind.escape
      let holder ← s.creature? e.source
      pure { who := ctx.source, ways := x.ways, dc := x.dc.eval holder 0, ends := some tag, modes := x.modes }
  | .unravel a k => do
      let c ← s.creature? ctx.source
      let e ← ((← s.creature? ctx.target).spellsAbove (ctx.facts.level.getD 0))[k]?
      pure { who := ctx.source, ways := [.check (c.castWith a)], dc := 10 + (e.level.getD 0 : Nat) }
  | _ => none

/-- Does its proficiency count in checks with this skill? The sheet has the whole bonus. -/
def Creature.proficient (d : Creature) (k : Skill) : Bool :=
  (d.skills.lookup k).any (· != abilityMod (d.abilities.get k.ability))

/-- Is it about a check of `d` with this skill, to end that condition? -/
def CheckShift.fits (d : Creature) (k : Option Skill) (ends : Option ConditionTag) (m : CheckShift) : Bool :=
  (m.skills.isEmpty || k.any m.skills.contains) && (m.ends.isNone || m.ends == ends) && (!m.proficient || k.any d.proficient)

/-- What `d` has that is about some checks only, and is about this one. -/
def RuleSet.checks (rs : RuleSet) (d : Creature) (k : Option Skill) (ends : Option ConditionTag) : List CheckShift :=
  ((rs.passivesOf d).flatMap (·.checks) ++ d.counting.flatMap (·.kind.checks)).filter (·.fits d k ends)

/-- The lowest number that the d20 counts as. -/
def RuleSet.testLeast (rs : RuleSet) (d : Creature) (ends : Option ConditionTag) : Test → Nat
  | .save _ => 0
  | .check _ k => ((rs.checks d k ends).map (·.least)).foldr max 0

/-- Advantage or Disadvantage of `d`, creature number `x`, on a test. `more`: from the test itself. -/
def RuleSet.testMode (rs : RuleSet) (s : State) (ctx : Ctx) (x : CreatureId) (d : Creature) (ends : Option ConditionTag := none)
    (more : Modes := {}) : Test → RollMode
  | .save a => rs.saveMode d a ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts x a + more)
  | .check a k => rs.checkMode d a (!ctx.facts.says x .fearOutOfSight)
      (rs.auraCheckModes s ctx.facts x a + ((rs.checks d k ends).map (·.modes)).foldr (· + ·) more)

def RuleSet.testDice (rs : RuleSet) (d : Creature) (ends : Option ConditionTag := none) : Test → Span
  | .save _ => (rs.contribution d).saveDice
  | .check _ k => (rs.contribution d).checkDice + ((rs.checks d k ends).map (·.dice)).foldr (· + ·) {}

/-- What goes on the d20, without extra dice. -/
def RuleSet.testBonus (rs : RuleSet) (s : State) (ctx : Ctx) (x : CreatureId) (d : Creature) : Test → Int
  | .save a => saveBonus d a + (rs.contribution d).saveBonus.get a + rs.auraSave s ctx.facts x +
      if x = ctx.target then ctx.saveCover a else 0
  | .check a k => checkBonus d a k + (rs.contribution d).checkBonus.get a

/-- Does a condition make it fail whatever it rolls? -/
def RuleSet.testFails (rs : RuleSet) (d : Creature) : Test → Bool
  | .save a => 0 < (rs.contribution d).saveFails.get a
  | .check .. => false

/-- Does it succeed whatever it rolls? -/
def RuleSet.testSucceeds (rs : RuleSet) (ctx : Ctx) (d : Creature) : Test → Bool
  | .save _ => ctx.facts.magic.magical && 0 < (rs.contribution d).magicProof
  | .check .. => false

def Test.isSave : Test → Bool
  | .save _ => true
  | .check .. => false

/-- SRD "Paralyzed", "Unconscious": a hit is a Critical Hit if `near`. -/
def AttackOutcome.sharpen (near : Bool) : AttackOutcome → AttackOutcome
  | .hit => if near then .critical else .hit
  | o => o

/-- "Any Critical Hit against you becomes a normal hit." -/
def AttackOutcome.blunt (guarded : Bool) : AttackOutcome → AttackOutcome
  | .critical => if guarded then .hit else .critical
  | o => o

/-- Does the magic of this procedure do nothing to `d`, in a save or a spell attack? -/
def RuleSet.spellproof (rs : RuleSet) (ctx : Ctx) (d : Creature) : Bool :=
  ctx.facts.magic.magical && 0 < (rs.contribution d).magicProof

/-- The outcome on record against the target's Armor Class right now. -/
def RuleSet.outcomeOf (rs : RuleSet) (s : State) (ctx : Ctx) : Option AttackOutcome :=
  match ctx.attack, s.creature? ctx.target with
  | some r, some d =>
    some (if r.stray || r.weapon.isNone && rs.spellproof ctx d then .miss else
      ((if r.sure && r.face.val != 20 then .hit else attackOutcome r.face r.bonus (rs.ac d + ctx.facts.cover ctx.target + rs.auraAc s ctx.facts ctx.target)).sharpen
        (r.critFrom ≤ r.face.val || 0 < (rs.contribution d).critNear && !ctx.facts.says ctx.target .far)).blunt (0 < (rs.contribution d).noCrit))
  | _, _ => none

/-- Is it such an attack? `made`: with which weapon and by which ability, if it is an attack at all. -/
def Filter.holds (ctx : Ctx) (made : Option (Option Weapon × Ability)) : Filter → Bool
  | .weapon => made.any (·.1.any (!·.tags.contains .unarmed))
  | .spellAttack => made.any (·.1.isNone) && ctx.facts.magic.magical
  | .strike => made.any (·.1.isSome)
  | .withTag t => made.any (·.1.any (·.tags.contains t))
  | .withoutTag t => made.any (·.1.any (!·.tags.contains t))
  | .ability a => made.any (·.2 == a)
  | .attack n => made.any (·.1.isSome) && ctx.facts.attack == n
  | .cantrip => ctx.facts.magic == .cantrip
  | .cast => ctx.facts.magic.casts
  | .school s => ctx.facts.school == some s
  | .targetIn z => ctx.facts.says ctx.target (.inside z)

/-- Does it hold for an attack of `c`, the source, against `d`? -/
def Circumstance.holds (ctx : Ctx) (made : Option (Option Weapon × Ability)) (c d : Creature) : Circumstance → Bool
  | .target l => d.like l
  | .notTarget l => !d.like l
  | .source l => c.like l
  | .notSource l => !c.like l
  | .targetUpTo z => d.sizeRank ≤ z.rank
  | .held t => d.holds ctx.source t
  | .notHeld t => !d.holds ctx.source t
  | .mine k => d.effects.any fun e => e.kind.id == k && e.source == ctx.source
  | .notMine k => !d.effects.any fun e => e.kind.id == k && e.source == ctx.source
  | .told f => ctx.facts.says ctx.target f
  | .untold f => !ctx.facts.says ctx.target f
  | .made f => f.holds ctx made

def RuleSet.holds (rs : RuleSet) (s : State) (ctx : Ctx) : Guard → Bool
  | .always => true
  | .hit => rs.outcomeOf s ctx == some .hit || rs.outcomeOf s ctx == some .critical
  | .hitUpTo z => (rs.outcomeOf s ctx == some .hit || rs.outcomeOf s ctx == some .critical) &&
      (s.creature? ctx.target).any (·.sizeRank ≤ z.rank)
  | .miss => rs.outcomeOf s ctx == some .miss
  | .target l => (s.creature? ctx.target).any (l.all ·.like)
  | .if_ l => (s.creature? ctx.source).any fun c => (s.creature? ctx.target).any fun d =>
      l.all (·.holds ctx (ctx.attack.map fun r => (r.weapon, r.ability)) c d)
  | .rolled lo hi => lo ≤ ctx.total && ctx.total ≤ hi
  | .failedBy n => ctx.saved == some false && ctx.tested.any fun t => decide (t.total + (n : Int) ≤ t.dc)
  | .saved => ctx.saved == some true
  | .notSaved => ctx.saved == some false

/-- SRD "Critical Hits": roll the attack's damage dice twice. -/
def RuleSet.critFactor (rs : RuleSet) (s : State) (ctx : Ctx) : Nat :=
  if rs.outcomeOf s ctx = some .critical ∧ ctx.attack.all (!·.struck) = true then 2 else 1

/-- `k` times the dice. -/
def Span.times (k : Nat) (e : Span) : Span := { lo := k * e.lo, width := k * e.width }

/-- What effects add to an attack of `c`, creature number `x`, that hits `d`. It goes to the first
packet. -/
def RuleSet.strike (rs : RuleSet) (x : CreatureId) (c d : Creature) : Strike :=
  ((d.effects.filter (·.source == x)).map (·.kind.mark)).foldr (· + ·) (rs.contribution c).strike

/-- The attack roll of this procedure, until its first blow has landed. -/
def Ctx.strikes (ctx : Ctx) : Option AttackRecord := ctx.attack.filter (!·.struck)

/-- Extra damage of this procedure: a fixed part and dice. Nothing without an
attack roll. -/
def RuleSet.extraDamage (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) : Int × Span :=
  match ctx.strikes with
  | none => (0, {})
  | some r =>
    ((rs.strike ctx.source c d).bonus.get r.ability,
      (rs.strike ctx.source c d).dice.times (rs.critFactor s ctx))

/-- Packets that join an attack of `c`, creature number `x`, that hits `d`: from the weapon, from
passives and effects of `c`, and from effects of `x` on `d`. -/
def RuleSet.riders (rs : RuleSet) (x : CreatureId) (r : AttackRecord) (c d : Creature) : List Packet :=
  r.added ++ (r.weapon.map (·.riders)).getD [] ++
    (rs.passivesOf c).flatMap (·.riders) ++
    c.counting.flatMap (·.kind.riders) ++
    (d.effects.filter (·.source == x)).flatMap (·.kind.markRiders)

def PacketWhen.holds (ctx : Ctx) (c d : Creature) : PacketWhen → Bool
  | .always => true
  | .if_ l => l.all (·.holds ctx (ctx.attack.map fun r => (r.weapon, r.ability)) c d)
  | .advantage => ctx.attack.any (·.mode == .advantage)
  | .of fs => fs.all (·.holds ctx (ctx.attack.map fun r => (r.weapon, r.ability)))

/-- What `c` has that is about some attacks or spells only, and is about this one. -/
def RuleSet.modifiers (rs : RuleSet) (ctx : Ctx) (c : Creature) (made : Option (Option Weapon × Ability)) :
    List Modifier :=
  ((rs.passivesOf c).flatMap (·.modifiers) ++ c.counting.flatMap (·.kind.modifiers)).filter
    fun m => m.of.all (·.holds ctx made)

def Modifier.hitBonus (c : Creature) (m : Modifier) : Int := (m.least.map (max · (m.toHit.eval c))).getD (m.toHit.eval c)

/-- What they add to an attack roll. -/
def RuleSet.modHit (rs : RuleSet) (ctx : Ctx) (c : Creature) (via : AttackVia) : Int :=
  ((rs.modifiers ctx c (some (via.used c, via.ability c))).map (·.hitBonus c)).sum

def RuleSet.modModes (rs : RuleSet) (ctx : Ctx) (c : Creature) (via : AttackVia) : Modes :=
  ((rs.modifiers ctx c (some (via.used c, via.ability c))).map (·.modes)).foldr (· + ·) {}

/-- What `c` has on an attack roll in such circumstances. -/
def RuleSet.edge (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (via : AttackVia) : Modes :=
  ((((rs.passivesOf c).flatMap (·.edges)).filter fun e => (!e.firstRound || s.round == 1) &&
    e.whenever.all (·.holds ctx (some (via.used (c.wield ctx), via.ability (c.wield ctx))) c d)).map (·.modes)).foldr (· + ·) {}

/-- All that adds to an attack roll besides what the two creatures have in every attack. -/
def RuleSet.fight (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (via : AttackVia) : Modes :=
  rs.circumstances ctx c d + rs.modModes ctx (c.wield ctx) via + rs.auraFight s ctx + rs.edge s ctx c d via

/-- Would it have Advantage, and does the attacker give that up? -/
def RuleSet.forgoes (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (via : AttackVia) : Bool :=
  ctx.facts.says ctx.source .forgoes && rs.attackMode c d (rs.fight s ctx c d via) == .advantage

/-- The mode of the attack roll of `ctx`. -/
def RuleSet.hitMode (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (via : AttackVia) : RollMode :=
  if rs.forgoes s ctx c d via then .normal else rs.attackMode c d (rs.fight s ctx c d via)

/-- The lowest number on the d20 with which a hit is a Critical Hit. -/
def RuleSet.critFrom (rs : RuleSet) (ctx : Ctx) (c : Creature) (via : AttackVia) : Nat :=
  ((rs.modifiers ctx c (some (via.used c, via.ability c))).map (·.critFrom)).foldr min 20

/-- What they add to a damage roll of these packets. An attack gets it with its first blow only. -/
def RuleSet.modDamage (rs : RuleSet) (ctx : Ctx) (c : Creature) (ps : List Packet) : Int :=
  if ctx.attack.isSome && ctx.strikes.isNone then 0 else
  (((rs.modifiers ctx c (ctx.strikes.map fun r => (r.weapon, r.ability))).filter
    fun m => m.deals.all fun t => ps.any (·.type.eval c == t)).map (·.damage.eval c)).sum

/-- The packets of a blow: its own and the riders of the attack. -/
def RuleSet.packets (rs : RuleSet) (ctx : Ctx) (c d : Creature) (ps : List Packet) : List Packet :=
  (ps ++ (ctx.strikes.map (rs.riders ctx.source · c d)).getD []).filter (·.needs.holds ctx c d)

/-- Some dice that are rolled together: `count` dice with `sides` sides, and extra dice. -/
structure DiceGroup where
  count : Nat
  sides : Nat
  extra : Span := {}
  deriving DecidableEq, Repr

/-- Is there only one possible sum? -/
def DiceGroup.fixed (g : DiceGroup) : Bool := g.count == 0 && g.extra.width == 0

/-- The only sum of a group that is fixed. -/
def DiceGroup.least (g : DiceGroup) : Nat := (g.count + g.extra.lo).toNat

/-- For whoever drives `step`: sums for the dice that are rolled, and the only possible one for groups that roll
nothing. So nobody has to say `0` for an attack that does 1 damage. -/
def DiceGroup.fill : List DiceGroup → List Nat → List Nat
  | [], ns => ns
  | g :: gs, ns =>
    if g.fixed then g.least :: DiceGroup.fill gs ns else
    match ns with
    | [] => []
    | n :: ns => n :: DiceGroup.fill gs ns

/-- A die has a side, so there is always a possible sum. -/
def DiceSource.group (c : Creature) (k : Nat) (d : DiceSource) : DiceGroup :=
  { count := k * (d.eval c).1, sides := max 1 (d.eval c).2 }

/-- The dice of a blow, one group for each packet. Extra dice go with the first. -/
def RuleSet.groups (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (ps : List Packet) :
    List DiceGroup :=
  match (rs.packets ctx c d ps).map (·.dice.group (c.wield ctx) (rs.critFactor s ctx)) with
  | [] => []
  | g :: gs => { g with extra := (rs.extraDamage s ctx c d).2 } :: gs

/-- The damage of each packet, given the sums of its dice. `extra` goes with the first. -/
def amounts (c : Creature) (extra : Int) : List Packet → List Nat → List (DamageType × Nat)
  | p :: ps, n :: ns => (p.type.eval c, ((n : Int) + p.bonus.eval c + extra).toNat) :: amounts c 0 ps ns
  | _, _ => []

/-- SRD "Uncanny Dodge": what is left of a blow. Half, if somebody has answered the hit so. -/
def Ctx.soften (ctx : Ctx) (n : Nat) : Nat := if ctx.strikes.any (·.halved) then n / 2 else n

/-- Takes `k` off the whole of a blow, from its first packet on. -/
def lessen : Nat → List (DamageType × Nat) → List (DamageType × Nat)
  | _, [] => []
  | k, (t, n) :: xs => (t, n - k) :: lessen (k - n) xs

/-- What answers take off the damage of an attack. -/
def trim (r : Option AttackRecord) (xs : List (DamageType × Nat)) : List (DamageType × Nat) :=
  let off := (r.map (·.lessened)).getD 0
  lessen (off + min ((r.map (·.shaved)).getD 0) ((xs.map (·.2)).sum - off - 1)) xs

/-- What a damage operation deals: each packet with its type. SRD "Order of Application": a reduction comes
before Resistance. -/
def RuleSet.blow (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (ps : List Packet)
    (totals : List Nat) : List (DamageType × Nat) :=
  trim ctx.strikes
    (amounts (c.wield ctx) ((rs.extraDamage s ctx c d).1 + rs.modDamage ctx (c.wield ctx) (rs.packets ctx c d ps))
      (rs.packets ctx c d ps) totals)

/-- `d` as a blow of `c` finds it: where it is, and with the Vulnerability that it has only to a weapon in such hands. -/
def RuleSet.exposed (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) : Creature :=
  if ctx.strikes.any (·.weapon.any (!·.tags.contains .unarmed)) then
    { rs.placed s ctx.facts ctx.target d with vulnerabilities :=
        (((rs.passivesOf d).flatMap (·.weakTo)).filter (·.2.all c.like)).map (·.1) ++ d.vulnerabilities }
  else rs.placed s ctx.facts ctx.target d

/-- What the packets that drain take off the target's maximum: the damage taken from them. -/
def RuleSet.drainOf (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (ps : List Packet)
    (half : Bool) (totals : List Nat) : Nat :=
  let hits := (rs.packets ctx c d ps).zip (rs.blow s ctx c d ps totals)
  let n := ctx.soften (blowDamage (rs.exposed s ctx c d) ((hits.filter (·.1.drains)).map (·.2)) half)
  match (hits.filter (·.1.drains)).map (·.1.drainsTo) with
  | [] => n
  | k :: ks => if ks.foldr max k = 0 then n else min n (d.maxHp - ks.foldr max k)

/-- SRD "Evasion": does `d` take less because the save on record was one that it evades? -/
def RuleSet.evades (rs : RuleSet) (ctx : Ctx) (d : Creature) : Bool :=
  (ctx.tested.bind (·.save)).any (fun a => 0 < (rs.contribution d).evades.get a) && !d.has .incapacitated

/-- Is damage that a save can halve halved? -/
def RuleSet.halves (rs : RuleSet) (ctx : Ctx) (d : Creature) (half : Bool) : Bool :=
  half && ctx.saved == some !rs.evades ctx d

/-- Is there none of it? -/
def RuleSet.spares (rs : RuleSet) (ctx : Ctx) (d : Creature) (half : Bool) : Bool :=
  half && ctx.saved == some true && rs.evades ctx d

/-- Is it a cantrip of somebody whose cantrips do not miss altogether? -/
def RuleSet.potent (rs : RuleSet) (ctx : Ctx) (c : Creature) : Bool :=
  ctx.facts.magic == .cantrip && 0 < (rs.contribution c).potent &&
    (match ctx.facts.castTargeting with | some (.creatures ..) => true | _ => false)

/-- SRD "Potent Cantrip": damage that the guard keeps from happening, but half of it does. -/
def RuleSet.grazes (rs : RuleSet) (s : State) (ctx : Ctx) (c : Creature) (i : Instr) : Bool :=
  rs.potent ctx c && !rs.holds s ctx i.guard && (match i.op with | .damage .. => true | _ => false) &&
    (i.guard == .hit && rs.outcomeOf s ctx == some .miss || i.guard == .notSaved && ctx.saved == some true)

/-- The registers for a damage operation. After a miss it is no part of the attack, so nothing joins it, and it
counts as if a save had been made: `half` halves it. -/
def RuleSet.struckBy (rs : RuleSet) (s : State) (ctx : Ctx) (c : Creature) (i : Instr) : Ctx :=
  if i.guard = .miss ∨ rs.grazes s ctx c i = true then { ctx with attack := none, saved := some true } else ctx

/-! ## Reactions -/

def State.meets (s : State) (id : CreatureId) (c : Creature) : Requirement → Bool
  | .hasFeature f => f ∈ c.features
  | .hasEffect e => c.effects.any (·.kind.id == e)
  | .lacksEffect e => !c.effects.any (·.kind.id == e)
  | .concentrating => s.concentrates id
  | .has t => c.has t
  | .hasNot t => !c.has t
  | .ofType l => c.type ∈ l
  | .notOfType l => c.type ∉ l
  | .sizeUpTo z => c.sizeRank ≤ z.rank
  | .bloodied => 2 * c.hp ≤ c.maxHp
  | .notBloodied => c.maxHp < 2 * c.hp
  | .hurt => c.hp < c.maxHp
  | .levelAtLeast n => n ≤ c.level
  | .hasUses r n => n ≤ c.uses r
  | .expended r most => (c.uses r : Int) < max 1 (most.eval c)
  | .unmarked m => m ∉ c.marks
  | .unmoved => c.budget.moved == 0
  | .like l => c.like l
  | .unlike l => !c.like l
  | .dying => c.life == .dying
  | .unarmored => !c.armored
  | .escapable t => (c.holding t).isSome
  | .turnsLeft k lo hi => c.effects.any fun e => e.kind.id == k && lo ≤ e.turnsLeft && e.turnsLeft ≤ hi
  | .othersTurn => s.actorId? != some id
  | .ownTurn => s.actorId? == some id

/-- SRD "Charmed": is `t` a charmer of `a`? -/
def State.charmedBy (s : State) (a t : CreatureId) : Bool :=
  (s.creature? a).any fun c =>
    c.effects.any fun e => e.source == t && (e.kind.tagsOn c).contains .charmed

/-- It attacks or damages its target. -/
def Op.harms : Op → Bool
  | .attackRoll _ | .damage .. | .saveDamage .. | .land _ | .deed .slay => true
  | _ => false

/-- Is it in a demiplane, or in a stone? -/
def Creature.away (c : Creature) : Bool := c.effects.any (·.kind.away)

/-- Can they do anything to each other? Whoever is away has only itself. -/
def State.together (s : State) (a t : CreatureId) : Bool :=
  a == t || !((s.creature? a).any (·.away) || (s.creature? t).any (·.away))

/-- May `a` do these operations to `t`? A charmed creature does not harm the charmer. -/
def State.willing (s : State) (a t : CreatureId) (body : List Instr) : Bool :=
  !(body.any (·.op.harms) && s.charmedBy a t) && s.together a t

/-- Does the trigger still describe what happened? A hit can become a miss while
other reactions resolve. -/
def RuleSet.stands (rs : RuleSet) (s : State) (ctx : Ctx) : Trigger → Bool
  | .attackHit => rs.holds s ctx .hit
  | .attackMissed => rs.holds s ctx .miss
  | .struck => rs.holds s ctx .hit
  | .saveFailed | .checkFailed => rs.holds s ctx .notSaved
  | .damaged | .wouldTake | .wouldDrop | .dropped | .announced _ | .turnStarts | .turnEnds | .casts | .healed => true

def State.inRole (s : State) (r : CreatureId) (c : Creature) (ctx : Ctx) : Role → Bool
  | .target => r == ctx.target
  | .source => r == ctx.source
  | .allyOfTarget => r != ctx.target && r != ctx.source &&
      ((s.creature? ctx.target).map (·.team)) == some c.team
  | .enemyOfSource => ((s.creature? ctx.source).map (·.team)).any (· != c.team)
  | .other => r != ctx.source
  | .anyone => true
  | .told f => r != ctx.source && ctx.facts.says r f

/-- Does `y` have the condition from `x`? -/
def State.holds (s : State) (x y : CreatureId) (tag : ConditionTag) : Bool :=
  (s.creature? y).any fun d => d.effects.any fun e => e.source == x && (e.kind.tagsOn d).contains tag

/-- Known eligibility shared by offered target selection and its response. -/
def State.eachCandidate (s : State) (r : CreatureId) (spec : ReactionSpec) (t : CreatureId) : Bool :=
  t != r && (spec.forced || s.together r t) && (s.creature? t).any fun d =>
    d.life != .dead && spec.eachRequires.all (s.meets t d)

/-- The creatures that a consequence of `r` is about. The dead are nobody. -/
def State.everybody (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (who : Others) : List CreatureId :=
  let all := (List.range s.roster.length).filter fun t => s.eachCandidate r spec t && match who with
      | .told f => ctx.facts.says t f
      | .targetAnd f => t == ctx.target || ctx.facts.says t f
      | .tied tag => s.holds r t tag || s.holds t r tag
  match spec.most with | some n => all.take n | none => all

/-- Whom `a` holds by effect `k`. A dead creature is nobody to hold on to. -/
def State.gripped (s : State) (a : CreatureId) (k : EffectId) : List CreatureId :=
  (List.range s.roster.length).filter fun t => (s.creature? t).any fun d =>
    d.life != .dead && d.effects.any fun e => e.kind.id == k && e.source == a

/-- May an attack with such a part of the body be aimed at `t`? -/
def Grip.frees (s : State) (a t : CreatureId) (g : Grip) : Bool :=
  if t ∈ s.gripped a g.by_ then g.own else g.most.all ((s.gripped a g.by_).length < ·)

/-- May attack number `n` of `a` be aimed at `t`, as far as it depends on whom `a` holds? -/
def State.aims (s : State) (a : CreatureId) (n : Nat) (t : CreatureId) : Bool :=
  (s.creature? a).all fun c => (c.attack n).grips.all (·.frees s a t)

/-- Whoever bears effect `k` from `r`, see `Aim.bearer`. -/
def State.bearer (s : State) (r : CreatureId) (k : EffectId) : Option CreatureId := (s.gripped r k).find? (· != r)

/-- Is there still somebody for the reaction to act on? The creature that provoked it has to
be up, the one it happened to only has to be not dead, so that it can be helped. -/
def State.standing (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) : Bool :=
  match spec.aim with
  | .self => true
  | .source => s.lifeOf ctx.source == .alive
  | .target => s.lifeOf ctx.target != .dead
  -- Who takes an answer says then whom it is about.
  | .each who => !spec.forced || !(s.everybody ctx r spec who).isEmpty
  | .bearer k => (s.bearer r k).isSome

/-- What a price with a spell slot in it also takes. -/
def Cost.slotMarks (p : Cost) : List Mark := if p.resource.any (·.1.isSlot) then [.slot] else []

/-- Is it an attack? -/
def Op.strikes : Op → Bool
  | .attackRoll _ => true
  | _ => false

/-- Is it an Opportunity Attack, or whatever else answers that somebody leaves a reach? -/
def ReactionSpec.chases (spec : ReactionSpec) : Bool := spec.role == .told .reachLeft

/-- Does `d`, who moves, leave a reach in a way that provokes nothing? -/
def RuleSet.slips (rs : RuleSet) (ctx : Ctx) (d : Creature) : Bool := (rs.passivesOf d).any (·.slips.contains ctx.facts.speed)

/-- The price of a reaction. -/
def ReactionSpec.price (spec : ReactionSpec) : Cost :=
  { spec.cost with
      marks := spec.cost.marks ++ spec.cost.slotMarks, casting := spec.magic.casts
      striking := spec.body.any (·.op.strikes), chasing := spec.chases }

def Ctx.is (ctx : Ctx) : Occasion → Bool
  | .advantage => ctx.attack.any (·.mode == .advantage)
  | .forgone => ctx.attack.any (·.forgone)
  | .noDisadvantage => ctx.attack.any (·.mode != .disadvantage)
  | .melee => ctx.attack.any (·.melee)
  | .spellAttack => ctx.attack.any (·.weapon.isNone) && ctx.facts.magic.casts
  | .weapon => ctx.attack.any (·.weapon.any (!·.tags.contains .unarmed))
  | .withTag t => ctx.attack.any (·.weapon.any (·.tags.contains t))
  | .face n => ((ctx.tested.map (·.face)).or (ctx.attack.map (·.face))).any (·.val == n)
  | .deals ts => ctx.attack.any fun r => r.weapon.any fun w =>
      (DamageKind.weapon :: (w.riders ++ r.added).map (·.type)).any fun k =>
        ts.contains (match k with | .weapon => w.damageType | .fixed t => t)
  | .attack n => ctx.attack.any (·.weapon.isSome) && ctx.facts.attack == n
  | .ability a => ctx.attack.any (·.ability == a)
  | .withoutTag t => ctx.attack.any (·.weapon.any (!·.tags.contains t))
  | .told f => ctx.facts.says ctx.target f
  | .untold f => !ctx.facts.says ctx.target f
  | .slot n => ctx.facts.slot == some n
  | .another => ctx.target != ctx.source
  | .dealt ts => ctx.types.any ts.contains
  | .didDamage => 0 < ctx.damage
  | .notDealt ts => !ctx.types.any ts.contains
  | .notCritical => !ctx.pending.any (·.crit)
  | .notOutright => ctx.pending.any (!·.outright)

/-- Is it one of the occasions for `spec`? -/
def ReactionSpec.suits (spec : ReactionSpec) (ctx : Ctx) : Bool :=
  spec.occasions.isEmpty || spec.occasions.any (·.all ctx.is)

/-- Can the attack of a body be chosen? -/
def Op.wields : Op → Bool
  | .attackRoll .weapon | .attackRoll (.weaponWith _) => true
  | _ => false

/-- The attacks that `c` can answer with: any number if the answer is no weapon attack. -/
def Creature.choices (c : Creature) (spec : ReactionSpec) : Option (List Nat) :=
  if spec.body.any (·.op.wields) then
    some ((List.range (c.moreAttacks.length + 1)).filter fun n =>
      !(c.attack n).limited && !(spec.melee && (c.attack n).tags.contains .ranged) && spec.attack.all (· == n))
  else none

/-- Those of them that it can aim at whom the answer is about. -/
def State.choices (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (c : Creature) : Option (List Nat) :=
  (c.choices spec).map (·.filter fun n => match spec.aim with
    | .source => s.aims r n ctx.source
    | .target => s.aims r n ctx.target
    -- Whom it is about the caller says with the answer.
    | _ => true)

/-- Can `r` answer with the attack that `facts` choose? -/
def State.wields (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (facts : Facts) : Bool :=
  ((s.creature? r).bind (s.choices ctx r spec)).all (·.contains facts.attack)

/-- Is `x` whoever has put effect `k` on `r`, or an ally of that one? -/
def State.sideOf (s : State) (r : CreatureId) (k : EffectId) (x : CreatureId) : Bool :=
  (s.creature? r).any (·.effects.any fun e => e.kind.id == k && (e.source == x ||
    (s.creature? e.source).any fun a => (s.creature? x).any (·.team == a.team)))

/-- Does the target of what happened bear from `r` what it must, and not what it must not? -/
def State.unspoiled (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) : Bool :=
  let bears (k : EffectId) := (s.creature? ctx.target).any (·.effects.any fun e => e.kind.id == k && e.source == r)
  spec.unless_.all (!bears ·) && spec.mine.all bears && spec.bySide.all (s.sideOf ctx.target · ctx.source) && (spec.largerBy.all fun n =>
    (s.creature? r).any fun c => (s.creature? ctx.target).any fun d => d.sizeRank ≤ c.sizeRank + n) &&
    (spec.against.isEmpty || (s.creature? ctx.target).any fun d => spec.against.any (ctx.facts.stake.about d))

/-- May `r` react with `spec` to its trigger, fired by the procedure `ctx`? -/
def eligible (rs : RuleSet) (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) :
    Bool :=
  match s.creature? r, s.creature? ctx.source with
  | some c, some d =>
    spec.allowsResponderLife c.life && (spec.forced || s.together r ctx.source) && s.inRole r c ctx spec.role && rs.stands s ctx spec.trigger &&
      s.standing ctx r spec && (spec.forced || !ctx.facts.says r (.cannotReact spec.id)) &&
      spec.requires.all (s.meets r c) && spec.sourceRequires.all (s.meets ctx.source d) &&
      (spec.targetRequires.isEmpty ||
        (s.creature? ctx.target).any fun e => spec.targetRequires.all (s.meets ctx.target e)) &&
      spec.suits ctx && s.unspoiled ctx r spec && !(spec.chases && rs.slips ctx d) &&
      (!spec.foe || (s.creature? ctx.target).any (·.team != c.team)) && (s.choices ctx r spec c != some []) && (spec.aim != .source || s.willing r ctx.source spec.body) &&
      (spec.forced || c.lacks spec.price == none &&
        (spec.price.budget.bonusActions == 0 || s.actorId? == some r) && !(spec.verbal && s.hushed ctx.facts r))
  | _, _ => false

/-- The source of a reaction's body, see `ReactionSpec.onBehalf`. -/
def State.causer (s : State) (r : CreatureId) : Option EffectId → CreatureId
  | none => r
  | some k =>
    match (s.creature? r).bind (·.effects.find? (·.kind.id == k)) with
    | some e => if e.source < s.roster.length then e.source else r
    | none => r

def Requirement.effect? : Requirement → Option EffectId
  | .hasEffect k => some k
  | _ => none

/-- The level of the spell that an answer of `r` is or comes from: that of the effect on `r` that it speaks for or needs. -/
def State.sprung (s : State) (r : CreatureId) (spec : ReactionSpec) : Option Nat :=
  spec.magic.level.or ((spec.onBehalf.toList ++ spec.requires.filterMap (·.effect?)).findSome? fun k =>
    ((s.creature? r).bind (·.effects.find? (·.kind.id == k))).bind (·.level))

/-- Who is in which area does not depend on who does something, so it holds for the consequences as well. -/
def Facts.places (fs : Facts) : Facts :=
  { said := fs.said.filter fun x => match x.2 with | .inside _ => true | _ => false }

/-- The attack that an answer is made with or is about: the one that is chosen for it, or that of the attack roll
that it answers. -/
def ReactionSpec.wielded (spec : ReactionSpec) (ctx : Ctx) (facts : Facts) : Nat :=
  if spec.role = .source ∧ spec.body.any (·.op.wields) = false then ctx.facts.attack else facts.attack

/-- The procedure of a reaction. It has facts of its own: they are about another source. -/
def reaction (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (facts : Facts := {}) :
    Frame :=
  -- Of damage that others have made less it is what is left.
  .proc { source := s.causer r spec.onBehalf, damage := (ctx.pending.map (·.taken)).getD ctx.damage
          tested := if spec.trigger = .checkFailed ∨ spec.trigger = .saveFailed then ctx.tested else none
          facts := { facts with castTargeting := none, magic := spec.magic, school := none, level := s.sprung r spec, answers := some spec.trigger, stake := stakes spec.body, slot := if spec.magic.casts then spec.cost.resource.bind (·.1.slotLevel) else none,
                                attack := spec.wielded ctx facts }
          target := match spec.aim with
            | .self | .each _ => r | .source => ctx.source | .target => ctx.target | .bearer k => (s.bearer r k).getD r } spec.body

/-- What a forced answer puts on the stack: its procedure, or a body for each creature that it is about. -/
def consequence (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) : Frame :=
  match spec.aim with
  | .each who => .volley (s.causer r spec.onBehalf) spec.shared (s.everybody ctx r spec who) { ctx.facts.places with magic := spec.magic, level := s.sprung r spec, attack := ctx.facts.attack, answers := some spec.trigger, stake := stakes spec.body } spec.body
  | _ => reaction s ctx r spec ctx.facts.places

/-- Those whose effect `k` lies on `r`. -/
def State.causers (s : State) (r : CreatureId) (k : EffectId) : List CreatureId :=
  (List.range s.roster.length).filter fun x => (s.creature? r).any (·.effects.any fun e => e.kind.id == k && e.source == x)

/-- Would it add up if it came from two castings of one spell? A condition does not. -/
def Op.adds : Op → Bool
  | .damage .. | .saveDamage .. | .land _ | .heal .. | .gainTempHp .. => true
  | .applyEffect k _ => k.stacks
  | _ => false

/-- The answer for the effect `k` that `x` has put on `r`. SRD "Combining Spell Effects": of several castings of one spell only one hurts
or heals the creature (`Creature.leads`), but it saves against each of them, and with one the others are not gone. -/
def plea (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (k : EffectId) (x : CreatureId) : Frame :=
  match reaction s ctx r spec ctx.facts.places with
  | .proc y body =>
    let e := (s.creature? r).bind (·.effects.find? fun e => e.kind.id == k && e.source == x)
    let idle := e.any fun e => (s.creature? r).any (!·.leads e)
    .proc { y with source := x, about := some (x, none), facts := { y.facts with level := spec.magic.level.or (e.bind (·.level)) } }
      (if idle then body.filter (!·.op.adds) else body)
  | f => f

/-- What a forced answer puts on the stack: one frame, or one for each creature whose effect it speaks for. -/
def consequences (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) : List Frame :=
  match spec.aim, spec.onBehalf with
  | .each _, _ | _, none => [consequence s ctx r spec]
  | _, some k => if s.causers r k = [] then [consequence s ctx r spec] else (s.causers r k).map (plea s ctx r spec k)

/-- The targets a body runs against. -/
def Targeting.resolve (a : CreatureId) (targets : List CreatureId) :
    Targeting → Except Rejection (List CreatureId)
  | .self => if targets = [] then .ok [a] else .error .wrongTargets
  | .creatures max _ others repeats =>
    if targets ≠ [] ∧ targets.length ≤ max ∧ (repeats = true ∨ targets.Nodup) ∧ (others = true → a ∉ targets) then .ok targets
    else .error .wrongTargets

def Targeting.admits : Targeting → Life → Bool
  | .self, _ => true
  | .creatures _ dying .., life => life == .alive || (dying && life == .dying)

/-- Where the target is matters for everybody but the actor itself. -/
def Targeting.places : Targeting → Facts → CreatureId → Bool
  | .self, _, _ => true
  | .creatures .., facts, id => facts.reaches id

/-- The selected set of a response. These are all asserted IDs, before roster
filtering or the response's maximum is applied. Repeated facts are idempotent. -/
structure ResponseSelection where
  fact : Fact
  actor : CreatureId
  targeting : Targeting
  allowed : List CreatureId
  most : Option Nat
  deriving DecidableEq, Repr

def ResponseSelection.targets (selection : ResponseSelection) (facts : Facts) : List CreatureId :=
  ((facts.said.filter (·.2 == selection.fact)).map (·.1)).eraseDups

/-- A checked selected set, never filtered or truncated. -/
def ResponseSelection.checked (selection : ResponseSelection) (facts : Facts) : Option (List CreatureId) :=
  match selection.targeting.resolve selection.actor (selection.targets facts) with
  | .error _ => none
  | .ok _ => if (selection.targets facts).all selection.allowed.contains &&
      selection.most.all (fun n => decide ((selection.targets facts).length ≤ n)) &&
      (selection.targets facts).all (selection.targeting.places facts)
      then some (selection.targets facts) else none

def ResponseSelection.accepts (selection : ResponseSelection) (facts : Facts) : Bool :=
  (selection.checked facts).isSome

/-- The current model-known candidates. The fact supplied with the response
still owns geometry and any history that the model does not record. Compulsory
or other unsupported shapes have no optional selected-response contract. -/
def State.responseSelection (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) : Option ResponseSelection :=
  if spec.compulsory then none else
  match spec.responseTargeting, spec.aim with
  | some chosen, .each (.told fact) => some {
      fact, actor := r, targeting := chosen.targeting, most := spec.most
      allowed := (List.range s.roster.length).filter fun t =>
        s.eachCandidate r spec t &&
        (s.creature? t).any (fun c => chosen.targeting.admits c.life) &&
        chosen.except.all (fun participant => t != match participant with
          | .source => ctx.source | .target => ctx.target) }
  | _, _ => none


theorem State.responseSelection_each {s : State} {ctx : Ctx} {r : CreatureId}
    {spec : ReactionSpec} {selection : ResponseSelection}
    (hs : s.responseSelection ctx r spec = some selection) : ∃ fact, spec.aim = .each (.told fact) := by
  unfold State.responseSelection at hs
  split at hs
  · cases hs
  · split at hs
    · exact ⟨_, by assumption⟩
    · cases hs

private theorem selected_nodup (xs : List CreatureId) : xs.eraseDups.Nodup := by
  match xs with
  | [] => simp
  | a :: rest =>
    rw [List.eraseDups_cons, List.nodup_cons]
    exact ⟨by simp, selected_nodup (rest.filter fun b => !b == a)⟩
termination_by xs.length
decreasing_by exact Nat.lt_succ_of_le (List.length_filter_le ..)

/-- Checked selection preserves every asserted ID; only validity is tested. -/
theorem ResponseSelection.checked_spec {selection : ResponseSelection} {facts : Facts}
    {targets : List CreatureId} (h : selection.checked facts = some targets) :
    targets = selection.targets facts ∧ targets.Nodup ∧
      (∀ t ∈ targets, t ∈ selection.allowed) ∧
      ∀ n, selection.most = some n → targets.length ≤ n := by
  unfold ResponseSelection.checked at h
  split at h
  · cases h
  · split at h
    · rename_i valid
      cases h
      simp only [Bool.and_eq_true, List.all_eq_true, List.contains_iff_mem] at valid
      refine ⟨rfl, selected_nodup _, valid.1.1, ?_⟩
      intro n hn
      have := valid.1.2
      simpa [hn] using this
    · cases h

/-- Every checked response target exists, before payment or filtering. -/
theorem State.responseSelection_sub {s : State} {ctx : Ctx} {r : CreatureId}
    {spec : ReactionSpec} {selection : ResponseSelection} {facts : Facts} {targets : List CreatureId}
    (hs : s.responseSelection ctx r spec = some selection)
    (ht : selection.checked facts = some targets) :
    targets.length ≤ s.roster.length ∧ ∀ t ∈ targets, t < s.roster.length := by
  have hc := (ResponseSelection.checked_spec ht).2.2.1
  unfold State.responseSelection at hs
  split at hs
  · cases hs
  · split at hs
    · cases hs
      have sub : targets ⊆ List.range s.roster.length := fun t ht =>
        (List.mem_filter.mp (hc t ht)).1
      exact ⟨by simpa using (ResponseSelection.checked_spec ht).2.1.length_le_of_subset sub,
        fun t ht => List.mem_range.mp (sub ht)⟩
    · cases hs

/-- What an answer that is taken puts on the stack. If it is about several creatures the caller says which with it. -/
def response (s : State) (ctx : Ctx) (r : CreatureId) (spec : ReactionSpec) (facts : Facts) : Frame :=
  match s.responseSelection ctx r spec with
  | some selection => match selection.checked facts with
    | some targets => .volley r spec.shared targets
        { facts with castTargeting := none, magic := spec.magic, school := none, level := s.sprung r spec, attack := ctx.facts.attack, stake := stakes spec.body } spec.body
    | none => .proc { source := r, target := r } []
  | none => match spec.aim with
    | .each who => .volley r spec.shared (s.everybody { ctx with facts } r spec who)
        { facts with castTargeting := none, magic := spec.magic, school := none, level := s.sprung r spec, attack := ctx.facts.attack, stake := stakes spec.body } spec.body
    | _ => reaction s ctx r spec facts

/-- In roster order, but the source of what has happened comes last. So it decides about its own roll
when the others have answered it, and a Smite is not wasted on a hit that a Shield stops. -/
def State.responders (s : State) (source : CreatureId) : List CreatureId :=
  (List.range s.roster.length).filter (· != source) ++ (List.range s.roster.length).filter (· == source)

/-- Reactions to a trigger. -/
def spawn (rs : RuleSet) (s : State) (ctx : Ctx) (t : Trigger) : List Frame :=
  (s.responders ctx.source).flatMap fun r =>
    (rs.reactions.filter fun spec => spec.trigger = t ∧ eligible rs s ctx r spec).flatMap fun spec =>
      if spec.forced then consequences s ctx r spec else [.offer r spec ctx]

def spawn? (rs : RuleSet) (s : State) (ctx : Ctx) (t : Option Trigger) : List Frame :=
  t.elim [] fun t => (if t = .dropped then spawn rs s ctx .damaged else []) ++ spawn rs s ctx t

/-- SRD "Interactions with Rerolls": one die is rolled again, and the higher one stays. -/
def rejoin (mode : RollMode) (high : Option D20) (die : D20) : D20 :=
  match high with | some h => resolveRoll mode h die | none => die

def WeaponTag.isMastery : WeaponTag → Bool
  | .mastery _ => true
  | _ => false

def Weapon.remaster (w : Weapon) (m : Nat) : Weapon := { w with tags := .mastery m :: w.tags.filter (!·.isMastery) }

def Ctx.alter (ctx : Ctx) : Alteration → Ctx
  | .addPackets ps => { ctx with attack := ctx.attack.map fun r => { r with added := r.added ++ ps } }
  | .halveBlow => { ctx with attack := ctx.attack.map fun r => { r with halved := true } }
  | .succeed => { ctx with saved := some true }
  | .hit => { ctx with attack := ctx.attack.map fun r => { r with sure := true } }
  | .miss => { ctx with attack := ctx.attack.map fun r => { r with stray := true } }
  | .retype t => { ctx with attack := ctx.attack.map fun r => { r with retyped := some t } }
  | .remaster m => { ctx with attack := ctx.attack.map fun r => { r with weapon := r.weapon.map (·.remaster m) } }
  | .spare => { ctx with pending := ctx.pending.map fun p => { p with spared := true } }
  | .raise n => match ctx.tested with
    | some t =>
      let t := { t with bonus := t.bonus + n }
      { ctx with tested := some t, total := t.total, saved := some t.made }
    | none => { ctx with attack := ctx.attack.map fun r => { r with bonus := r.bonus + n } }
  | .lessen n => { ctx with attack := ctx.attack.map fun r => { r with lessened := r.lessened + n } }
  | .soften n => { ctx with pending := ctx.pending.map fun p => { p with taken := p.taken - n } }
  | .halve => { ctx with pending := ctx.pending.map fun p => { p with taken := p.taken / 2 } }
  | .shave n => { ctx with attack := ctx.attack.map fun r => { r with shaved := r.shaved + n } }
  | .reface die n => match ctx.tested with
    | some t =>
      let t := { t with face := rejoin t.mode t.high die, bonus := t.bonus + n }
      { ctx with tested := some t, total := t.total, saved := some t.made }
    | none => { ctx with attack := ctx.attack.map fun r =>
        { r with face := rejoin r.mode r.high die, bonus := r.bonus + n } }
  | .recast a b => match ctx.tested with
    | some t =>
      let mode : RollMode := if b.isSome then .advantage else .normal
      let t := { t with mode, face := resolveRoll mode a (b.getD a), high := b.map (resolveRoll .advantage a) }
      { ctx with tested := some t, total := t.total, saved := some t.made }
    | none => ctx

/-- Is there something on record that can be answered? -/
def Ctx.isRolled (x : Ctx) : Bool := x.attack.isSome || x.saved.isSome || x.pending.isSome

/-- Has this procedure made the roll that `ctx` is about? -/
def Ctx.rolled (ctx x : Ctx) : Bool :=
  x.source == ctx.source && x.target == ctx.target && x.isRolled

/-- Changes the roll of the interrupted procedure `ctx`, and what the others see who may still answer
it. Between the offer and the procedure lie only other answers to the same roll. -/
def alterRoll (ctx : Ctx) (as : List Alteration) : List Frame → List Frame
  | .offer r spec x :: rest => .offer r spec (as.foldl Ctx.alter x) :: alterRoll ctx as rest
  | .proc x todo :: rest =>
    if ctx.rolled x then .proc (as.foldl Ctx.alter x) todo :: rest else .proc x todo :: alterRoll ctx as rest
  | fs => fs

/-- The procedure that an answer is about: the first one below it with a roll on record. Other answers to
the same roll have not made any yet. -/
def interrupted : List Frame → Option Ctx
  | .proc x _ :: rest => if x.isRolled then some x else interrupted rest
  | _ :: rest => interrupted rest
  | [] => none

/-- What the dice of `c`, who answers, do to the roll that it answers. -/
def Op.alterations (c : Creature) : Op → Input → List Alteration
  | .adjust how _ bonuses, .dice [n] =>
    let k : Int := n + (bonuses.map (·.eval c)).sum
    match how with
      | .raise => [.raise k]
      | .lower => [.raise (-k)]
      | .lessen => [.lessen k.toNat]
      | .shave => [.shave k.toNat]
      | .soften => [.soften k.toNat]
  | .survive, .dice [] => [.spare]
  | .deed .divert, .dice [] => [.miss]
  | .deed (.split _), .dice [] => [.halve]
  | .recast, .d20 a b _ => [.recast a b]
  | .reroll bonuses, .d20 die _ _ => [.reface die (bonuses.map (·.eval c)).sum]
  | _, _ => []

/-- The frames below, after the operation of an answer. -/
def sway (s : State) (ctx : Ctx) (op : Op) (input : Input) (rest : List Frame) : List Frame :=
  match s.creature? ctx.source, interrupted rest with
  | some c, some x => alterRoll x (op.alterations c input) rest
  | _, _ => rest

/-- Reactions to the turn of the current actor. -/
def turnFrames (rs : RuleSet) (s : State) (t : Trigger) (facts : Facts := {}) : List Frame :=
  s.actorId?.elim [] fun a => spawn rs s { source := a, target := a, facts } t

/-! ## What the top frame needs -/


inductive Need
  | d20 (mode : RollMode) (extra : Span)
  /-- The answer is one sum for each group. -/
  | dice (groups : List DiceGroup)
  /-- `attacks`: the attacks that it can be made with, if it is a weapon attack. -/
  | choice (reaction : ReactionId) (attacks : Option (List Nat) := none) (must : Bool := false)
      (selection : Option ResponseSelection := none)
  /-- A legendary action, or `.decline`. -/
  | window
  deriving DecidableEq, Repr

/-- Is it about what has happened, whether the target has survived it or not? -/
def Op.outlives : Op → Bool
  | .aftermath | .deed (.announce _) => true
  | _ => false

/-- `none`: the operation is automatic, or it is skipped because its guard fails,
its target is dead or its attacker is down. -/
def need (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) : Option Need :=
  match s.creature? ctx.source, s.creature? ctx.target with
  | some c, some d =>
    if rs.holds s ctx i.guard = false ∧ rs.grazes s ctx c i = false ∨ d.life = .dead ∧ i.op.outlives = false then none else
    match i.op with
    | .attackRoll via =>
      if c.life = .alive then
        some (.d20 (rs.hitMode s ctx c d via) (rs.contribution c).attackDice)
      else none
    | .aftermath => if (spawn rs s ctx .struck).isEmpty then none else some (.dice [])
    | .saveRoll a .. => some (.d20 (rs.saveMode d a ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)) (rs.contribution d).saveDice)
    | .test .. | .escape _ | .unravel .. => (s.trial ctx i.op).bind fun t =>
      match s.creature? t.who, t.way ctx.facts with
      | some x, some w => if x.life = .dead then none else some (.d20 (rs.testMode s ctx t.who x t.ends t.modes w) (rs.testDice x t.ends w))
      | _, _ => none
    | .saveDamage a .. => some (.d20 (rs.saveMode d a ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)) (rs.contribution d).saveDice)
    | .damage packets _ => some (.dice (rs.groups s (rs.struckBy s ctx c i) c d packets))
    | .adjust _ dice _ => some (.dice [dice.group c 1])
    | .roll sides => some (.dice [{ count := 1, sides := max 1 sides }])
    | .drink | .deed _ => some (.dice [])
    | .sink | .fall => if ctx.pending.isSome then some (.dice []) else none
    | .survive => some (.dice [])
    | .gainTempHp dice .. => some (.dice [dice.group c 1])
    | .reroll _ => some (.d20 .normal {})
    | .recast => some (.d20 (if ctx.tested.any (·.mode == .disadvantage) then .normal else .advantage) {})
    | .land _ => some (.dice [])
    | .heal dice .. => some (.dice [dice.group c 1])
    | .applyEffect .. | .endConcentration _ | .endEffect .. | .cancel | .mark .. | .exchange .. | .gain .. | .forfeit _
    | .summon .. | .dismiss | .transform _ | .revert _ => none
    | .deathSave =>
      if d.life = .dying ∧ d.stable = false then some (.d20 (rs.contribution d).deathModes.resolve (rs.contribution d).saveDice) else none
    | .recharge m => if m ∈ d.marks then some (.dice [{ count := 1, sides := 6 }]) else none
  | _, _ => none

/-- `total` is a possible sum of `count` dice with `sides` sides and the extra dice.
A sum below 0 counts as 0. -/
def DiceTotal (count sides : Nat) (extra : Span) (total : Nat) : Prop :=
  (count + extra.lo).toNat ≤ total ∧ total ≤ ((count * sides : Nat) + extra.hi).toNat

instance (count sides : Nat) (extra : Span) (total : Nat) :
    Decidable (DiceTotal count sides extra total) :=
  inferInstanceAs (Decidable (_ ∧ _))

/-- One possible sum for each group. -/
def DiceTotals : List DiceGroup → List Nat → Prop
  | [], [] => True
  | g :: gs, n :: ns => DiceTotal g.count g.sides g.extra n ∧ DiceTotals gs ns
  | _, _ => False

instance instDecidableDiceTotals : ∀ (gs : List DiceGroup) (ns : List Nat), Decidable (DiceTotals gs ns)
  | [], [] => isTrue trivial
  | _ :: gs, _ :: ns =>
    have := instDecidableDiceTotals gs ns
    inferInstanceAs (Decidable (_ ∧ _))
  | [], _ :: _ | _ :: _, [] => isFalse id

/-- Why an input is not what the Hole asks for. -/
def Need.reject : Need → Input → Option Rejection
  | .d20 mode extra, .d20 _ second n =>
    if (mode = .normal) ≠ (second = none) then some .wrongD20Count
    else if extra.lo ≤ n ∧ n ≤ extra.hi then none else some .diceOutOfBounds
  | .dice groups, .dice ns => if DiceTotals groups ns then none else some .diceOutOfBounds
  | .choice id attacks _ selection, .react id' facts =>
    if id ≠ id' then some .unexpectedInput
    else if attacks.all (·.contains facts.attack) then
      if selection.all (·.accepts facts) then none else some .wrongTargets
    else some .featureUnavailable
  | .choice _ _ must _, .decline => if must then some .unexpectedInput else none
  | .window, .decline => none
  | _, _ => some .unexpectedInput

/-! ## Applying an input -/

def d20Total (mode : RollMode) (first : D20) (second : Option D20) : D20 :=
  resolveRoll mode first (second.getD first)

/-- The higher one, if there were two. -/
def highDie (mode : RollMode) (first : D20) (second : Option D20) : Option D20 :=
  if mode = .normal then none else second.map (resolveRoll .advantage first)

/-- Ends what damage ends. No damage is no event. -/
def Creature.jolt (n : Nat) (c : Creature) : Creature := if n = 0 then c else c.endOn .damaged

/-- SRD "Falling Unconscious": a creature that drops to 0 Hit Points and does not die falls
Prone, and stays so when it gets up. -/
def Creature.fall (id : CreatureId) (c : Creature) : Creature :=
  if c.life = .dying then c.gainEffect prone id id else c

/-- Ends what lasts only as long as `id` is up. `down`: it is not only Incapacitated. -/
def State.untether (s : State) (id : CreatureId) (down : Bool := false) : State :=
  s.mapEffects (·.filter fun e => !((e.kind.tethered || down && e.kind.clinging) && e.source == id))

/-- `n` is the damage taken, after Resistance and the like. -/
def State.dealDamage (s : State) (t : CreatureId) (n : Nat) (crit : Bool := false) (drain : Nat := 0) :
    State :=
  let s := (s.updateCreature t (·.wound n crit drain)).updateCreature t (Creature.jolt n)
  if s.lifeOf t = .alive then s
  -- Whom it has summoned leaves first, so that nobody stays because what bound it here is gone.
  else (((s.updateCreature t (Creature.endOn .downed)).updateCreature t (Creature.fall t)).dropConcentration t).untether t true

/-- SRD "Saving Throws": does `d` make the save? A condition may make it fail whatever it rolls. -/
def RuleSet.saves (rs : RuleSet) (d : Creature) (a : Ability) (dc : Nat) (first : D20)
    (second : Option D20) (extra : Int) (magic : Bool := false) (more : Modes := {}) : Bool :=
  (rs.contribution d).saveFails.get a == 0 && ((magic && 0 < (rs.contribution d).magicProof) ||
    saveSucceeds (d20Total (rs.saveMode d a magic more) first second)
      (saveBonus d a + (rs.contribution d).saveBonus.get a + extra) dc)

/-- "Creatures of those types can't give it these conditions": is all that `kind` would do such a condition? -/
def State.warded (s : State) (t : CreatureId) (kind : EffectKind) (source : CreatureId) : Bool :=
  kind.conditions != [] && kind.conditions.all fun k => (s.creature? t).any (·.effects.any fun e => e.kind.wards.any fun w =>
    w.1.contains k && (s.creature? source).any (·.type ∈ w.2))

/-- Is it a turn of the creature whose turns such an effect from `source` on `t` counts? -/
def State.owns (s : State) (kind : EffectKind) (source t : CreatureId) : Bool := s.actorId? == some (kind.expiry.clock source t)

/-- SRD "Incapacitated [Condition]", "No Concentration": such an effect also ends the
bearer's Concentration. -/
def State.giveEffect (s : State) (t : CreatureId) (kind : EffectKind) (source : CreatureId) (level : Option Nat := none) :
    State :=
  if s.warded t kind source then s else
  let s := s.updateCreature t (·.gainEffect kind source (kind.expiry.clock source t) (s.owns kind source t) level)
  if (s.creature? t).any kind.incapacitates then
    ((s.updateCreature t (Creature.endOn .incapacitated)).lapse t).untether t
  else s

/-- A test is made: its total and whether it reached the DC are on record. Only the target's failed save
can be answered. `c` is the source and `d` the target. -/
def RuleSet.attempt (rs : RuleSet) (s : State) (ctx : Ctx) (d : Creature) (op : Op) (first : D20)
    (second : Option D20) (extra : Int) : State × Ctx × Option Trigger :=
  match (s.trial ctx op).bind fun t => (t.way ctx.facts).bind fun w => (s.creature? t.who).map (t, w, ·) with
  | some (t, w, x) =>
    let total : Int :=
      (max (rs.testLeast x t.ends w) (d20Total (rs.testMode s ctx t.who x t.ends t.modes w) first second).val : Nat) + (rs.testBonus s ctx t.who x w + extra)
    let made := !rs.testFails x w && (rs.testSucceeds ctx x w || decide (t.dc ≤ total))
    let tested : Tested :=
      { save := match w with | .save a => some a | .check .. => none
        dc := t.dc, face := d20Total (rs.testMode s ctx t.who x t.ends t.modes w) first second, mode := rs.testMode s ctx t.who x t.ends t.modes w
        high := highDie (rs.testMode s ctx t.who x t.ends t.modes w) first second, least := rs.testLeast x t.ends w
        bonus := rs.testBonus s ctx t.who x w + extra
        fixed := if rs.testFails x w then some false else if rs.testSucceeds ctx x w then some true else none }
    (if w.isSave then s.updateCreature ctx.source (·.engage s.actorId? d) else s,
      { ctx with total, saved := some made, tested := some tested },
      if !made && t.who == ctx.target then some (if w.isSave then .saveFailed else .checkFailed) else none)
  | none => (s, ctx, none)

/-- An answer that has added `k` to a test knows whether the test is a success now: `saved` in what is left of its body. -/
def Ctx.redo (ctx : Ctx) (k : Int) : Ctx :=
  { ctx with saved := (ctx.tested.map fun t => ({ t with bonus := t.bonus + k } : Tested).made).or ctx.saved }

/-- What the shared roll does to `d` after its save. -/
def RuleSet.poured (rs : RuleSet) (s : State) (ctx : Ctx) (d : Creature) (half : Bool) : Nat :=
  if ctx.saved = some true ∧ half = false ∨ rs.spares ctx d half = true then 0
  else blowDamage (rs.placed s ctx.facts ctx.target d) ctx.pool (rs.halves ctx d half)

/-- The save of `d` as it is put on record, see `RuleSet.saves`. -/
def RuleSet.record (rs : RuleSet) (d : Creature) (a : Ability) (dc : Nat) (first : D20)
    (second : Option D20) (extra : Int) (magic : Bool) (more : Modes := {}) : Tested where
  save := some a
  dc := dc
  face := d20Total (rs.saveMode d a magic more) first second
  mode := rs.saveMode d a magic more
  high := highDie (rs.saveMode d a magic more) first second
  bonus := saveBonus d a + (rs.contribution d).saveBonus.get a + extra
  fixed := if 0 < (rs.contribution d).saveFails.get a then some false
    else if magic ∧ 0 < (rs.contribution d).magicProof then some true else none

/-- What a damage operation with these dice takes from its target. -/
def RuleSet.taken (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (ps : List Packet)
    (half : Bool) (ns : List Nat) : Nat :=
  if rs.spares ctx d half then 0 else ctx.soften (blowDamage (rs.exposed s ctx c d) (rs.blow s ctx c d ps ns) (rs.halves ctx d half))

/-- What it takes off the maximum. -/
def RuleSet.drained (rs : RuleSet) (s : State) (ctx : Ctx) (c d : Creature) (ps : List Packet)
    (half : Bool) (ns : List Nat) : Nat :=
  if rs.spares ctx d half then 0 else rs.drainOf s ctx c d ps (rs.halves ctx d half) ns

/-- The types of a blow that `d` takes something of. -/
def felt (d : Creature) (xs : List (DamageType × Nat)) (half : Bool) : List DamageType :=
  (xs.map (·.1)).eraseDups.filter fun t => 0 < adjustDamage d (if half then amountOf t xs / 2 else amountOf t xs) t

/-- What `d` absorbs of a blow, before anything is taken off but the half that a save takes. -/
def RuleSet.soak (rs : RuleSet) (d : Creature) (xs : List (DamageType × Nat)) (half : Bool) : Nat :=
  (((rs.passivesOf d).flatMap (·.absorbs)).eraseDups.map fun t => if half then amountOf t xs / 2 else amountOf t xs).sum

/-- The registers when `d` faces its share of the shared roll. -/
def RuleSet.facing (rs : RuleSet) (s : State) (ctx : Ctx) (d : Creature) (half : Bool) : Ctx :=
  { ctx with
    types := felt (rs.placed s ctx.facts ctx.target d) ctx.pool (rs.halves ctx d half)
    soaked := if ctx.saved = some true ∧ half = false ∨ rs.spares ctx d half = true then 0 else rs.soak d ctx.pool (rs.halves ctx d half) }

/-- The target takes this damage now. -/
def State.takes (s : State) (ctx : Ctx) (p : Blow) : State × Ctx × Option Trigger :=
  let t := s.dealDamage ctx.target p.taken p.crit p.drain
  (t, { ctx with damage := p.taken, pending := none },
    if p.taken = 0 then none
    else some (if s.lifeOf ctx.target = .alive ∧ t.lifeOf ctx.target ≠ .alive then .dropped else .damaged))

/-- Would this bring the target down, and does somebody have an answer to that? -/
def RuleSet.brink (rs : RuleSet) (s : State) (ctx : Ctx) (p : Blow) : Bool :=
  s.lifeOf ctx.target == .alive && (s.dealDamage ctx.target p.taken p.crit p.drain).lifeOf ctx.target != .alive &&
    !(spawn rs s { ctx with damage := p.taken, pending := some p } .wouldDrop).isEmpty

/-- Is there damage that somebody can still take something off? -/
def RuleSet.softens (rs : RuleSet) (s : State) (ctx : Ctx) (p : Blow) : Bool :=
  !p.asked && 0 < p.taken && !(spawn rs s { ctx with damage := p.taken, pending := some p } .wouldTake).isEmpty

/-- Whose answers damage has to wait for: first of those who can make it less, then of those who can keep it from bringing the
target down. -/
def RuleSet.awaits (rs : RuleSet) (s : State) (ctx : Ctx) (p : Blow) : Option Trigger :=
  if rs.softens s ctx p then some .wouldTake else if rs.brink s ctx p then some .wouldDrop else none

/-- Damage lands at once, or it waits for answers. -/
def RuleSet.deal (rs : RuleSet) (s : State) (ctx : Ctx) (p : Blow) : State × Ctx × Option Trigger :=
  if (rs.awaits s ctx p).isSome then
    (s, { ctx with damage := p.taken, pending := some { p with asked := true } }, rs.awaits s ctx p)
  else s.takes ctx p

/-- SRD "Instant Death": more damage than its Hit Points and its maximum together. -/
def Creature.outright (c : Creature) (n : Nat) : Bool := c.maxHp + c.hp + c.tempHp ≤ n

/-- Damage that has waited. If it is to leave 1 Hit Point, only so much of it lands. -/
def Blow.landed (p : Blow) (s : State) (t : CreatureId) (d : Creature) : Blow :=
  if p.spared then
    let q := { p with taken := min p.taken (d.pool - 1) }
    if (s.dealDamage t q.taken q.crit q.drain).lifeOf t = .alive then q else { q with drain := 0 }
  else p

/-- What healing with a spell slot brings besides. -/
def RuleSet.mending (rs : RuleSet) (ctx : Ctx) (c : Creature) : Nat :=
  match ctx.facts.slot with
  | some l => (((rs.passivesOf c).filterMap (·.mends)).map (· + l)).sum
  | none => 0

/-- Does something keep `d` from regaining Hit Points? Without the condition that it goes with it does not. -/
def Creature.unhealing (d : Creature) : Bool := d.effects.any fun e => (e.kind.barsOn d).contains .healing

/-- What the target gets of healing that comes to `n` with these dice, of which the caller has said the sum. -/
def RuleSet.healing (rs : RuleSet) (ctx : Ctx) (c d : Creature) (dice : DiceSource) (bonus : Bonus) (total : Nat) (least : Nat := 0) : Nat :=
  if 0 < (rs.contribution d).noHeal || d.unhealing || d.effects.any (fun e => e.kind.dry.any fun z => !ctx.facts.says ctx.target (.inside z)) then 0 else
    max least (((if 0 < (rs.contribution d).healMost then (dice.eval c).1 * (dice.eval c).2 else total : Nat) : Int) + bonus.eval c +
      rs.mending ctx c).toNat

/-- Does nothing keep `d` from regaining Hit Points here? -/
def RuleSet.heals (rs : RuleSet) (ctx : Ctx) (d : Creature) : Bool :=
  !(0 < (rs.contribution d).noHeal || d.unhealing || d.effects.any (fun e => e.kind.dry.any fun z => !ctx.facts.says ctx.target (.inside z)))

/-- What the caller says that `id` chooses. -/
def Facts.choice (fs : Facts) (id : CreatureId) : Nat :=
  (fs.said.findSome? fun | (i, .chooses n) => if i = id then some n else none | _ => none).getD 0

/-- What a deed heals. -/
def Deed.heals (ctx : Ctx) (d : Creature) : Deed → Nat
  | .leech => ctx.damage / 2
  | .restore => d.maxHp
  | .share => min (ctx.facts.choice ctx.target) (d.maxHp / 2 - d.hp)
  | _ => 0

/-- SRD "Stable". -/
def Creature.stabilize (c : Creature) : Creature :=
  if c.life = .dying then { c with deathSaves := { passed := 3 } } else c

/-- What a deed takes off the target. -/
def Deed.sheds (ctx : Ctx) (d : Creature) (x : Deed) (e : EffectInstance) : Bool :=
  match x with
  | .release which => e.source == ctx.source && which.picks e.kind
  | .part which => which.picks e.kind && (ctx.facts.says e.source .meant || !ctx.facts.said.any (·.2 == .meant))
  | .detach ks => ((d.effects.filter fun f => ks.head?.any (f.kind.id == ·))[ctx.facts.choice ctx.target]?).any fun f =>
      f.source == e.source && ks.contains e.kind.id
  | .dispel none => !e.kind.lingers && e.level.any (· ≤ ctx.facts.level.getD 0)
  | .dispel (some k) => !e.kind.lingers && ((d.spellsAbove (ctx.facts.level.getD 0))[k]?).any e.together
  | _ => false

/-- A deed is done to `d`, the target. -/
def RuleSet.does (rs : RuleSet) (s : State) (ctx : Ctx) (d : Creature) (x : Deed) : State × Ctx × Option Trigger :=
  match x with
  -- What takes the whole maximum kills, in whatever shape it is (`Creature.drain`).
  | .slay => (s.dealDamage ctx.target 0 false d.maxHp, ctx, some .dropped)
  | .settle made => (s, { ctx with saved := some made, tested := none }, none)
  | .stabilize => (s.updateCreature ctx.target Creature.stabilize, ctx, none)
  | .announce tag => (s, ctx, some (.announced tag))
  | .divert => (s, ctx, none)
  | .split rest =>
    let n := if rest then (ctx.damage + 1) / 2 else ctx.damage / 2
    let t := s.dealDamage ctx.target n
    (t, { ctx with damage := n }, if n = 0 then none
      else some (if s.lifeOf ctx.target = .alive ∧ t.lifeOf ctx.target ≠ .alive then .dropped else .damaged))
  | .suffer =>
    let t := s.dealDamage ctx.target ctx.damage
    (t, ctx, if ctx.damage = 0 then none
      else some (if s.lifeOf ctx.target = .alive ∧ t.lifeOf ctx.target ≠ .alive then .dropped else .damaged))
  | .release _ | .part _ | .detach _ | .dispel _ => (s.updateCreature ctx.target (·.shed (x.sheds ctx d)), ctx, none)
  | .leech | .restore | .share => (s.updateCreature ctx.target (heal · (if rs.heals ctx d then x.heals ctx d else 0)), ctx, none)

/-- The state and registers after an operation got its dice, and what it fires. `held` says that
somebody could answer a failed save against damage, so the damage has to wait (`Op.land`). -/
def resolve (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) (input : Input) (held : Bool := false) :
    State × Ctx × Option Trigger :=
  match s.creature? ctx.source, s.creature? ctx.target, i.op, input with
  | some c, some d, .attackRoll via, .d20 first second extra =>
    let roll : AttackRecord :=
      { face := d20Total (rs.hitMode s ctx c d via) first second
        ability := via.ability (c.wield ctx)
        bonus := via.eval (c.wield ctx) + (rs.contribution c).attackBonus + rs.modHit ctx (c.wield ctx) via + extra
        mode := rs.hitMode s ctx c d via
        forgone := rs.forgoes s ctx c d via
        weapon := via.used (c.wield ctx), melee := via.melee (c.wield ctx)
        critFrom := rs.critFrom ctx (c.wield ctx) via
        high := highDie (rs.hitMode s ctx c d via) first second }
    let ctx' := { ctx with attack := some roll, tested := none }
    let s' := (s.updateCreature ctx.source
      fun c => (c.engage s.actorId? d).endOn .attacks).updateCreature ctx.target
      fun d => (d.endOn .attacked).endOn (.attackedBy ctx.source)
    (s', ctx', some (if rs.outcomeOf s' ctx' = some .miss then .attackMissed else .attackHit))
  | some c, some d, .saveRoll a dc cover, .d20 first second extra =>
    let saved := rs.saves d a (dc.eval c ctx.damage) first second (extra + rs.auraSave s ctx.facts ctx.target +
      if cover then ctx.saveCover a else 0) ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)
    let tested := rs.record d a (dc.eval c ctx.damage) first second (extra + rs.auraSave s ctx.facts ctx.target +
      if cover then ctx.saveCover a else 0) ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)
    (s.updateCreature ctx.source (·.engage s.actorId? d), { ctx with saved := some saved, tested := some tested },
      if saved then none else some .saveFailed)
  | some _, some d, .test by_ ways against, .d20 first second extra =>
    rs.attempt s ctx d (.test by_ ways against) first second extra
  | some c, some d, .escape tag, .d20 first second extra =>
    let r := rs.attempt s ctx d (.escape tag) first second extra
    -- What it does after that is about this grapple and no other.
    (r.1, { r.2.1 with about := (c.holding tag ctx.facts).map fun e => (e.source, some e.kind.id) }, r.2.2)
  | some _, some d, .unravel a k, .d20 first second extra => rs.attempt s ctx d (.unravel a k) first second extra
  | some c, some d, .saveDamage a dc half, .d20 first second extra =>
    let saved := rs.saves d a (dc.eval c ctx.damage) first second (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
      ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)
    let tested := rs.record d a (dc.eval c ctx.damage) first second (extra + rs.auraSave s ctx.facts ctx.target + ctx.saveCover a)
      ctx.facts.magic.magical (rs.auraSaveModes s ctx.facts ctx.target a)
    let ctx := { ctx with saved := some saved, tested := some tested, soaked := 0 }
    if held && !saved then (s.updateCreature ctx.source (·.engage s.actorId? d), ctx, some .saveFailed)
    else
      let taken := rs.poured s ctx d (half || rs.potent ctx c)
      let r := rs.deal s (rs.facing s ctx d (half || rs.potent ctx c))
        { taken, outright := d.outright taken }
      (r.1.updateCreature ctx.source (·.engage s.actorId? d), r.2)
  | some c, some d, .land half, .dice [] =>
    let taken := rs.poured s ctx d (half || rs.potent ctx c)
    rs.deal s (rs.facing s ctx d (half || rs.potent ctx c))
      { taken, outright := d.outright taken }
  | some c, some d, .damage packets half, .dice totals =>
    let x := rs.struckBy s ctx c i
    let half := half || rs.grazes s ctx c i
    let taken := rs.taken s x c d packets half totals
    rs.deal s { ctx with types := felt (rs.placed s ctx.facts ctx.target d) (rs.blow s x c d packets totals) (rs.halves x d half)
                         soaked := if rs.spares x d half then 0 else rs.soak d (rs.blow s x c d packets totals) (rs.halves x d half)
                         attack := ctx.attack.map ({ · with struck := true }) }
      { taken, crit := rs.critFactor s x = 2, drain := rs.drained s x c d packets half totals, outright := d.outright taken }
  | some c, some d, .heal dice bonus least, .dice [total] =>
    let amount := rs.healing ctx c d dice bonus total least
    let healed := heal d amount
    (s.updateCreature ctx.target (heal · amount), ctx,
      if ctx.facts.slot.isSome && d.hp < healed.hp then some .healed else none)
  | some _, some d, .deathSave, .d20 first second extra =>
    (s.updateCreature ctx.target (·.deathSave (d20Total (rs.contribution d).deathModes.resolve first second) extra), ctx, some .turnStarts)
  | some _, some _, .recharge m, .dice [n] => (s.updateCreature ctx.target (Creature.recover m n), ctx, none)
  | some _, some _, .aftermath, .dice [] => (s, ctx, some .struck)
  | some _, some _, .sink, .dice [] => match ctx.pending with
    | some p => rs.deal s ctx { p with asked := true }
    | none => (s, ctx, none)
  | some _, some d, .fall, .dice [] => match ctx.pending with
    | some p => s.takes ctx (p.landed s ctx.target d)
    | none => (s, ctx, none)
  | some c, some d, .gainTempHp _ bonuses least, .dice [total] =>
    (s.updateCreature ctx.target (gainTempHp · (if 0 < (rs.contribution d).noTempHp then 0 else
      max least ((total : Int) + (bonuses.map (·.eval c)).sum).toNat)), ctx, none)
  | some _, some _, .roll _, .dice [n] => (s, { ctx with total := n }, none)
  | some _, some _, .drink, .dice [] => (s.updateCreature ctx.target (heal · ctx.soaked), { ctx with soaked := 0 }, none)
  | some _, some d, .deed x, .dice [] => rs.does s ctx d x
  | some c, some _, .adjust .raise _ bonuses, .dice [n] => (s, ctx.redo (n + (bonuses.map (·.eval c)).sum), none)
  | _, _, _, _ => (s, ctx, none)

/-- Does something keep `id` in its shape? -/
def State.pinned (s : State) (id : CreatureId) : Bool :=
  (s.creature? id).any (·.effects.any fun e => e.kind.pins.any fun k =>
    (s.creature? e.source).any (·.effects.any (·.kind.id == k)))

def State.reshape (s : State) (id : CreatureId) (shape : Sheet) : State :=
  if s.pinned id then s else s.updateCreature id (Creature.transform shape)

/-- Automatic operations. -/
def exec (rs : RuleSet) (s : State) (ctx : Ctx) (i : Instr) : State :=
  if rs.holds s ctx i.guard = false then s else
  let id : Subject → CreatureId | .source => ctx.source | .target => ctx.target
  match i.op with
  | .applyEffect kind on => s.giveEffect (id on) kind ctx.source (if kind.lingers then none else ctx.facts.level)
  | .endConcentration of => s.lapse (id of)
  | .endEffect k on => s.updateCreature (id on) (Creature.loseEffect k · ctx.about)
  | .mark m on => s.updateCreature (id on) (Creature.pay { marks := [m] })
  | .forfeit p => s.updateCreature ctx.target (Creature.pay { budget := p })
  | .exchange r n r' m most => s.updateCreature ctx.source (Creature.exchange r n r' m most)
  | .gain counter amount =>
    s.updateCreature ctx.source fun c => (c.gain counter (amount.eval rs c)).owe (amount.names rs c) amount.mundane
  | .summon sheet bond => s.summon ctx.source sheet bond
  | .dismiss => s.dismiss ctx.source ctx.target
  | .transform shape => s.reshape ctx.source shape
  | .revert on => s.updateCreature (id on) Creature.revert
  | .attackRoll .. | .saveRoll .. | .saveDamage .. | .damage .. | .heal .. | .cancel | .deathSave
  | .recharge _ | .land _ | .test .. | .escape _ | .unravel .. | .aftermath | .adjust .. | .reroll _ | .recast
  | .sink | .fall | .survive | .gainTempHp .. | .roll _ | .drink | .deed _ => s

/-! ## Back to a Hole -/

/-- The registers after an operation was passed over. A roll that is not made leaves no
result, so nothing later in the body can take an older roll for it. -/
def Ctx.skip (ctx : Ctx) (i : Instr) : Ctx :=
  match i.op with
  | .attackRoll _ => { ctx with attack := none }
  | .saveRoll .. | .saveDamage .. | .land _ | .test .. | .escape _ | .unravel .. => { ctx with saved := none }
  | .roll _ => { ctx with total := 0 }
  | _ => ctx

/-- Runs automatic operations up to the first one that needs dice or cancels. -/
def runAuto (rs : RuleSet) (ctx : Ctx) : List Instr → State → State × Ctx × List Instr
  | [], s => (s, ctx, [])
  | i :: is, s =>
    if (need rs s ctx i).isSome ∨ (i.op = .cancel ∧ rs.holds s ctx i.guard) then (s, ctx, i :: is)
    else runAuto rs (ctx.skip i) is (exec rs s ctx i)

/-- SRD "Extra Attack": that is what the Attack action has and no other. -/
def Op.extends : Op → Bool
  | .gain .attack .extraAttacks => true
  | _ => false

/-- What the player says, with the attack that the action itself prescribes, and what sort of thing it is. -/
def ActionSpec.told (spec : ActionSpec) (facts : Facts) : Facts :=
  { facts with castTargeting := if spec.magic.casts then some (spec.castTargeting.getD spec.targeting) else none,
               attack := spec.attack.getD facts.attack, magic := spec.magic, school := spec.school, level := spec.magic.level, answers := none, stake := stakes spec.body,
               slot := if spec.magic.casts then spec.cost.resource.bind (·.1.slotLevel) else none }

/-- The whole price of an action. An owed attack is paid with one that may be this attack. -/
def ActionSpec.price (spec : ActionSpec) (facts : Facts) : Cost :=
  { spec.cost with
      budget := { spec.cost.budget with
        owed := if 0 < spec.cost.budget.attacksLeft then [[(spec.told facts).attack]] else [] }
      marks := spec.cost.marks ++ spec.cost.slotMarks
      by_ := facts.speed
      melee := spec.melee
      with_ := if spec.attack.isNone && spec.body.any (·.op.wields) then some facts.attack else none
      attacks := 0 < spec.cost.budget.attacksLeft || spec.body.any (·.op.extends)
      casting := spec.magic.casts
      striking := 0 < spec.cost.budget.attacksLeft || spec.body.any fun i => i.op.extends || i.op.strikes
      magicAction := 0 < spec.cost.budget.actions && (spec.magic.casts || spec.magicAction) }

/-- What casting a spell costs even if it is countered. -/
def ActionSpec.upfront (spec : ActionSpec) (facts : Facts) : Cost :=
  if spec.magic.casts then { spec.price facts with resource := none, marks := spec.cost.marks }
  else spec.price facts

/-- What a spell costs when it takes effect. -/
def ActionSpec.later (spec : ActionSpec) : Cost :=
  { resource := spec.cost.resource, marks := spec.cost.slotMarks }

/-- What an action has to do for its targets. -/
def actionFrames (rs : RuleSet) (s : State) (a : CreatureId) (spec : ActionSpec)
    (targets : List CreatureId) (facts : Facts) : List Frame :=
  let announce (t : CreatureId) : List Frame :=
    spawn? rs s { source := a, target := t, facts } (spec.announces.map .announced)
  targets.eraseDups.flatMap announce ++ match spec.shared with
  | [] => targets.map fun t => .proc { source := a, target := t, facts } spec.body
  -- Nobody rolls damage for a spell that affects nobody.
  | ps => if targets = [] then [] else [.volley a ps targets facts spec.body]

/-- Install one passive source effect without a procedure, response or further payment.
A source that cannot currently maintain Concentration still owes the initial target work. -/
def State.installSourceEffect (s : State) (a : CreatureId) (spec : ActionSpec) (facts : Facts) : State :=
  match spec.sourceEffect with
  | none => s
  | some kind =>
    if kind.concentration && !(s.creature? a).any (fun c => c.life == .alive && !c.has .incapacitated) then s
    else s.updateCreature a (·.gainEffect kind a (kind.expiry.clock a a) (s.owns kind a a) facts.level)

/-- A spell takes effect, if its caster can still pay for it. -/
def perform (rs : RuleSet) (s : State) (a : CreatureId) (spec : ActionSpec)
    (targets : List CreatureId) (facts : Facts) : State :=
  if (s.creature? a).any (·.lacks spec.later == none) then
    let s := s.updateCreature a (Creature.pay spec.later)
    let s := s.installSourceEffect a spec facts
    { s with stack := actionFrames rs s a spec targets facts }
  else { s with stack := [] }

/-- Does the action cost a legendary use? -/
def ActionSpec.legendary (spec : ActionSpec) : Bool := 0 < spec.cost.budget.legendary

/-- Is there a legendary action that creature `r` could take now? -/
def State.mayLegend (rs : RuleSet) (s : State) (r : CreatureId) : Bool :=
  (s.creature? r).any fun c => c.life == .alive && rs.actions.any fun a =>
    a.legendary && a.requires.all (s.meets r c) && c.lacks (a.price {}) == none

/-- The top frame, seen as the thing to answer. -/
def Frame.need (rs : RuleSet) (s : State) : Frame → Option Need
  | .offer r spec ctx =>
    if eligible rs s ctx r spec then some (.choice spec.id ((s.creature? r).bind (s.choices ctx r spec)) spec.compulsory
      (s.responseSelection ctx r spec)) else none
  | .proc _ [] => none
  | .proc ctx (i :: _) => Dnd.need rs s ctx i
  | .volley a packets .. => (s.creature? a).map fun c => .dice (packets.map (·.dice.group c 1))
  | .cast .. => none
  | .window r => if s.mayLegend rs r then some .window else none

def Frame.isCast : Frame → Bool
  | .cast .. => true
  | _ => false

/-- What lies below a spell that has been cancelled: nothing, if it was cast with a command. Below a
legendary action wait the others who may take one. -/
def belowCast (rs : RuleSet) (s : State) (rest : List Frame) : List Frame :=
  ((rest.dropWhile (!·.isCast)).drop 1).dropWhile fun f => (f.need rs s).isNone

/-- Pops finished procedures and offers that no longer apply. `inner` finds the next Hole in the
frames of a spell that takes effect now. -/
def unwindWith (rs : RuleSet) (inner : State → State) : List Frame → State → State
  | [], s => { s with stack := [] }
  | .offer r spec ctx :: rest, s =>
    if eligible rs s ctx r spec then { s with stack := .offer r spec ctx :: rest }
    else unwindWith rs inner rest s
  | .proc ctx todo :: rest, s =>
    match runAuto rs ctx todo s with
    | (s, _, []) => unwindWith rs inner rest s
    | (s, ctx, i :: is) =>
      if i.op = .cancel then { s with stack := belowCast rs s rest }
      else { s with stack := .proc ctx (i :: is) :: rest }
  | .volley a packets ts facts body :: rest, s =>
    if (s.creature? a).isSome then { s with stack := .volley a packets ts facts body :: rest }
    else unwindWith rs inner rest s
  | .cast a spec ts facts :: rest, s =>
    let s := inner (perform rs s a spec ts facts)
    if s.stack = [] then unwindWith rs inner rest s else { s with stack := s.stack ++ rest }
  | .window r :: rest, s =>
    if s.mayLegend rs r then { s with stack := .window r :: rest } else unwindWith rs inner rest s

/-- The frames of one action contain no other spell to be cast. -/
def unwindBody (rs : RuleSet) (s : State) : State :=
  unwindWith rs (fun s => { s with stack := [] }) s.stack s

def unwind (rs : RuleSet) : List Frame → State → State := unwindWith rs (unwindBody rs)

/-- SRD "Death Saving Throws": due when a creature starts its turn with 0 Hit Points. -/
def State.saveDue (s : State) : List Frame :=
  s.actorId?.elim [] fun a =>
    if s.lifeOf a = .dying then [.proc { source := a, target := a, facts := s.heard } [{ op := .deathSave }]] else []

/-- SRD "Recharge X–Y": "At the start of each of the monster's turns, roll 1d6". One die for each
ability that is spent. -/
def State.rechargeDue (s : State) : List Frame :=
  s.actorId?.elim [] fun a => (((s.creature? a).map (·.marks)).getD []).filterMap fun m =>
    if m.recharges.isSome then some (.proc { source := a, target := a } [{ op := .recharge m }]) else none

/-- What has to happen when the turn of the current actor starts. A Death Saving Throw comes first
and fires `turnStarts` itself, so whoever gets up with a 20 has its own triggers too. -/
def startFrames (rs : RuleSet) (s : State) : List Frame :=
  s.saveDue ++ (s.rechargeDue ++ if s.saveDue = [] then turnFrames rs s .turnStarts s.heard else [])

/-- The next creature's turn starts, up to its first Hole. The turn of one that is still down
after its Death Saving Throw passes by itself (`settle`). -/
def nextTurn (rs : RuleSet) (s : State) : State := unwind rs (startFrames rs s.passTurn) s.passTurn

/-- SRD "Legendary Actions": "immediately after another creature's turn". Whoever has a use left is
asked, in roster order, when everything else at the end of the turn is done. -/
def State.windows (s : State) : List Frame :=
  ((List.range s.roster.length).filter fun r => s.actorId? != some r &&
    (s.creature? r).any (0 < ·.budget.legendary)).map .window

/-- The turn is over, and what happens at its end is due. -/
def endTurn (rs : RuleSet) (s : State) (facts : Facts := {}) : State :=
  { s with stack := turnFrames rs s .turnEnds facts ++ s.windows, ending := true, heard := facts }

/-- Finish the current procedures before ending a down actor's turn. Scheduling the shared
end frames sets `ending` once; later answers resume those frames without scheduling them again. -/
def unwindTurn (rs : RuleSet) (s : State) : State :=
  let s := unwind rs s.stack s
  if s.stack = [] ∧ s.ending = false ∧ s.aliveAt s.turn = false then
    let s := endTurn rs s s.heard
    unwind rs s.stack s
  else s



namespace StablePublic

def itinerary (s : State) : List Nat :=
  (List.range s.order.length).drop (s.turn + 1) ++ (List.range s.order.length).take (s.turn + 1)

def select (s : State) (p : Nat) : State :=
  { s with turn := p, round := if p ≤ s.turn then s.round + 1 else s.round, ending := false }

def begin (s : State) : State :=
  let ids := s.actorId?.toList
  (((s.mapEffects (tickAll (ids.map (·, .starts)))).refresh ids).wipe ids)

def phaseFrames (rs : RuleSet) (s : State) : List Frame :=
  let saves := s.saveDue.filter (fun f => (f.need rs s).isSome)
  saves ++ (s.rechargeDue ++ if saves = [] then turnFrames rs s .turnStarts s.heard else [])

def enter (rs : RuleSet) (s : State) : State :=
  let s := begin s
  unwind rs (phaseFrames rs s) s

def endEffects (rs : RuleSet) (s : State) : State :=
  let e := endTurn rs s s.heard
  unwind rs e.stack e

def endBoundary (s : State) : State :=
  s.mapEffects (tickAll (s.actorId?.toList.map (·, .ends)))

inductive Stop | terminal | living | startPending | endPending | changedOrder | invalid | exhausted
  deriving DecidableEq, Repr

inductive Visit where
  | quiet (state : State)
  | stopped (why : Stop) (state : State)

def terminal (s : State) (w : Team) : State := { s with stack := [], winner := some w }

def visit (rs : RuleSet) (s : State) (p : Nat) : Visit :=
  match s.outcome? with
  | some w => .stopped .terminal (terminal s w)
  | none =>
    if p < s.order.length then
      let b := select s p
      if b.lifeOf (b.actorId?.getD 0) = .dead then .quiet (endBoundary (begin b)) else
      let m := enter rs b
      if m.order != s.order then .stopped .changedOrder m else
      match m.outcome? with
      | some w => .stopped .terminal (terminal m w)
      | none =>
        if m.stack != [] then .stopped .startPending m else
        if m.aliveAt m.turn then .stopped .living m else
        let e := endEffects rs m
        if e.order != s.order then .stopped .changedOrder e else
        match e.outcome? with
        | some w => .stopped .terminal (terminal e w)
        | none =>
          if e.stack != [] then .stopped .endPending e else .quiet (endBoundary e)
    else .stopped .invalid s

structure Result where
  state : State
  why : Stop
  attempted : List Nat

def scan (rs : RuleSet) : List Nat → State → Result
  | [], s =>
    match s.outcome? with
    | some w => ⟨terminal s w, .terminal, []⟩
    | none => ⟨s, .exhausted, []⟩
  | p :: ps, s =>
    match visit rs s p with
    | .stopped why t => ⟨t, why, [p]⟩
    | .quiet t =>
      let r := scan rs ps t
      { r with attempted := p :: r.attempted }

def advance (rs : RuleSet) (s : State) : Result :=
  if s.stack = [] ∧ s.ending = true ∧ s.winner = none then scan rs (itinerary s) (endBoundary s)
  else ⟨s,.invalid,[]⟩

end StablePublic

/-- Stops a decided battle. Otherwise finds the next Hole, and passes the turn if it
was ended or if the creature whose turn it is cannot use it. -/
def settle (rs : RuleSet) (s : State) : State :=
  match s.outcome? with
  | some w => { s with stack := [], winner := some w }
  | none =>
    let s := unwindTurn rs s
    if s.stack = [] ∧ (s.ending = true ∨ s.aliveAt s.turn = false) then (StablePublic.advance rs s).state else s

/-! ## Commands -/

def RuleSet.action? (rs : RuleSet) (id : ActionId) : Option ActionSpec :=
  rs.actions.find? (·.id = id)

/-- The first target that is not allowed. -/
def State.badTarget (s : State) (t : Targeting) (facts : Facts) : List CreatureId → Option Rejection
  | [] => none
  | id :: ids =>
    match s.creature? id with
    | none => some .unknownCreature
    | some c =>
      if t.admits c.life = false then some .targetNotAlive
      else if t.places facts id = false then some .wrongTargets
      else s.badTarget t facts ids

/-- Does `t` have what the action asks of a target? Only a creature that `a` has summoned can be
sent away, and with a claw that holds somebody `a` strikes at nobody else. -/
def State.suits (s : State) (a : CreatureId) (spec : ActionSpec) (facts : Facts) (t : CreatureId) : Bool :=
  (s.creature? t).any (fun d => spec.targetRequires.all (s.meets t d) &&
    spec.largerBy.all (fun n => (s.creature? a).any fun c => d.sizeRank ≤ c.sizeRank + n) &&
    (!spec.body.any (·.op == .dismiss) || d.boundTo a (!·.stays)) &&
    (!spec.body.any (·.op.wields) || s.aims a (spec.told facts).attack t) &&
    !(spec.verbal && s.hushed facts a)) && s.willing a t spec.body

/-- Can what the action does affect `t` at all? -/
def State.affects (s : State) (a : CreatureId) (spec : ActionSpec) (t : CreatureId) : Bool :=
  (s.creature? t).any fun d => spec.targeting.admits d.life && spec.targetRequires.all (s.meets t d) &&
    spec.largerBy.all (fun n => (s.creature? a).any fun c => d.sizeRank ≤ c.sizeRank + n) &&
    (!spec.body.any (·.op == .dismiss) || d.boundTo a (!·.stays))

/-- SRD "Targets", "Invalid Targets": "If you cast a spell on someone or something that can't be affected by it, nothing
happens to that target, but if you used a spell slot to cast the spell, the slot is still expended." What keeps the caster from
targeting it in the first place is no such thing: the range, Total Cover ("a caster must have a clear path to it"), and the
charmer of a Charmed caster. -/
def State.invalid (s : State) (a : CreatureId) (spec : ActionSpec) (facts : Facts) (t : CreatureId) : Bool :=
  spec.magic.casts && (s.creature? t).isSome && spec.targeting.places facts t && s.willing a t spec.body && !(spec.verbal && s.hushed facts a) && !s.affects a spec t

/-- The chosen targets without those to whom nothing happens. -/
def State.aimed (s : State) (a : CreatureId) (spec : ActionSpec) (facts : Facts) (ts : List CreatureId) : List CreatureId :=
  ts.filter (!s.invalid a spec facts ·)

/-- Is there nothing after this but what a failed save brings? -/
def restsOnSave (body : List Instr) : Bool :=
  body.all fun i => match i.guard with | .notSaved | .failedBy _ => true | _ => false

/-- "If the spell normally has no effect on a target that succeeds on a saving throw": all that it does hangs on that save. -/
def ActionSpec.sparing (spec : ActionSpec) : Bool :=
  match spec.body with
  | { op := .saveRoll .., guard := .always } :: rest => restsOnSave rest
  | { op := .saveDamage _ _ false, guard := .always } :: rest => restsOnSave rest
  | _ => false

/-- What the caster sees of an invalid target. -/
inductive Glimpse
  /-- "The invalid target appears to have succeeded on its saving throw, even though it didn't attempt one." -/
  | saved
  /-- "Otherwise, you perceive that the spell did nothing to the target." -/
  | nothing
  deriving DecidableEq, Repr

/-- SRD "Invalid Targets", second paragraph. For whoever tells the players what happens: that `t` was no valid target is not said. -/
def State.glimpse (s : State) (a : CreatureId) (spec : ActionSpec) (facts : Facts) (t : CreatureId) : Option Glimpse :=
  if s.invalid a spec facts t then some (if spec.sparing then .saved else .nothing) else none

/-- "You create three darts": as many targets as there are darts, one creature as often as it is chosen. How many it is may depend on the
level of `c`. -/
def ActionSpec.exact (spec : ActionSpec) (c : Creature) (ts : List CreatureId) : Bool :=
  match spec.targeting with
  | .creatures n _ _ true => ts.length == (((spec.tiers.filter (·.1 ≤ c.level)).getLast?).map (·.2)).getD n
  | _ => true

/-- Are there no more targets than the level of `c` allows, and does it share out no more Hit Points than it has to share? -/
def ActionSpec.allows (spec : ActionSpec) (c : Creature) (facts : Facts) (ts : List CreatureId) : Bool :=
  spec.exact c ts && (((spec.tiers.filter (·.1 ≤ c.level)).getLast?).all (ts.length ≤ ·.2)) &&
    (spec.most.all fun p => (ts.length : Int) ≤ max 1 (p.eval c)) &&
    spec.pool.all fun p => ((ts.map facts.choice).sum : Int) ≤ p.eval c

/-- The state in which the bodies are about to run, or the answers to a spell. -/
def launch (rs : RuleSet) (s : State) (a : CreatureId) (spec : ActionSpec)
    (targets : List CreatureId) (facts : Facts) : State :=
  let s := s.updateCreature a (Creature.pay (spec.upfront facts))
  let facts := spec.told facts
  let s := if spec.concentration then s.dropConcentration a else s
  { s with stack :=
      if spec.magic.casts then
        spawn rs s { source := a, target := a, facts } .casts ++ [.cast a spec targets facts]
      else actionFrames rs s a spec targets facts }

def useAction (rs : RuleSet) (s : State) (a : CreatureId) (actor : Creature) (id : ActionId)
    (targets : List CreatureId) (facts : Facts) : Except Rejection State :=
  match rs.action? id with
  | none => .error .unknownAction
  | some spec =>
    if spec.requires.all (s.meets a actor) = false then .error .featureUnavailable else
    match actor.lacks (spec.price facts), spec.targeting.resolve a targets with
    | some e, _ | none, .error e => .error e
    | none, .ok targets =>
      match s.badTarget spec.targeting facts (s.aimed a spec facts targets) with
      | some e => .error e
      | none =>
        if (s.aimed a spec facts targets).all (s.suits a spec facts) = true ∧ spec.allows actor facts targets = true then
          .ok (settle rs (launch rs s a spec (s.aimed a spec facts targets) facts))
        else .error .wrongTargets

/-- A legendary action of `r`, on top of what is left of the end of the turn. -/
def useLegendary (rs : RuleSet) (s : State) (r : CreatureId) (rest : List Frame) (id : ActionId)
    (targets : List CreatureId) (facts : Facts) : Except Rejection State :=
  match s.creature? r, rs.action? id with
  | none, _ => .error .unknownCreature
  | _, none => .error .unknownAction
  | some c, some spec =>
    if spec.legendary = false then .error .notLegendary else
    if spec.requires.all (s.meets r c) = false then .error .featureUnavailable else
    match c.lacks (spec.price facts), spec.targeting.resolve r targets with
    | some e, _ | none, .error e => .error e
    | none, .ok targets =>
      match s.badTarget spec.targeting facts (s.aimed r spec facts targets) with
      | some e => .error e
      | none =>
        if (s.aimed r spec facts targets).all (s.suits r spec facts) = true ∧ spec.allows c facts targets = true then
          let t := launch rs s r spec (s.aimed r spec facts targets) facts
          .ok (settle rs { t with stack := t.stack ++ rest })
        else .error .wrongTargets

/-! ## One input -/

/-- Could somebody answer a failed save of this procedure? -/
def answerable (rs : RuleSet) (s : State) (ctx : Ctx) : Bool :=
  !(spawn rs s { ctx with saved := some false } .saveFailed).isEmpty

/-- Damage that waits for answers. -/
def Instr.wait (i : Instr) (fired : Option Trigger) : List Instr :=
  match i.op, fired with
  | .saveDamage _ _ half, some .saveFailed => [{ op := .land half }]
  | .damage .., some .wouldTake | .saveDamage .., some .wouldTake | .land _, some .wouldTake => [{ op := .sink }]
  | .damage .., some .wouldDrop | .saveDamage .., some .wouldDrop | .land _, some .wouldDrop | .sink, some .wouldDrop => [{ op := .fall }]
  | _, _ => []

/-- What an operation leaves to do when it has got its dice: damage that waits, and what the target absorbs of it. -/
def Instr.later (i : Instr) (fired : Option Trigger) (soaks : Bool := false) : List Instr :=
  i.wait fired ++ match i.op with
    | .damage .. | .saveDamage .. | .land _ => if soaks then [{ op := .drink }] else []
    | _ => []

/-- The state after the top frame `f` got the input it asked for. -/
def answer (rs : RuleSet) (s : State) (f : Frame) (rest : List Frame) (input : Input) : State :=
  match f, input with
  | .offer r spec ctx, .react _ facts =>
    { s.updateCreature r (Creature.pay spec.price) with
      stack := response s ctx r spec facts :: alterRoll ctx spec.alters rest }
  | .proc ctx (i :: todo), _ =>
    let (t, ctx', fired) := resolve rs s ctx i input (answerable rs s ctx)
    { t with stack := spawn? rs t ctx' fired ++ .proc ctx' (i.later fired (0 < ctx'.soaked) ++ todo) :: sway s ctx i.op input rest }
  | .volley a packets ts facts body, .dice ns =>
    let pool := ((s.creature? a).map fun c => amounts c (rs.modDamage { source := a, target := a, facts } c packets) packets ns).getD []
    { s with stack := (ts.map fun t => .proc { source := a, target := t, pool, facts } body) ++ rest }
  | _, _ => { s with stack := rest }

/-- One input. Every rejection leaves the caller with its old state. -/
def step (rs : RuleSet) (s : State) (i : Input) : Except Rejection State :=
  if s.winner.isSome then .error .battleFinished else
  match s.stack with
  | [] =>
    match i with
    | .command (.endTurn facts) => .ok (settle rs (endTurn rs s facts))
    | .command (.use id targets facts) =>
      match s.actorId? with
      | none => .error .unknownCreature
      | some a =>
        match s.creature? a with
        | none => .error .unknownCreature
        | some actor => useAction rs s a actor id targets facts
    | _ => .error .unexpectedInput
  | f :: rest =>
    match f.need rs s with
    | none => .error .unexpectedInput
    | some n =>
      match f, i with
      | .window r, .legend id targets facts => useLegendary rs s r rest id targets facts
      | _, _ =>
        match n.reject i with
        | some e => .error e
        | none => .ok (settle rs (answer rs s f rest i))

/-- Fold of `step`; stops at the first rejection. -/
def run (rs : RuleSet) (s : State) : List Input → Except Rejection State
  | [] => .ok s
  | i :: is => step rs s i >>= fun s' => run rs s' is

end Dnd
