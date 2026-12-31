# Log of blocked questions, kept while writing

Each entry is a question I could not answer from README.md, the exported types and
three example rules. "Read" says what I opened to answer it. "Guess" means I
wrote on without an answer and let the run decide.

Examples chosen. Attack: Shield, Hellish Rebuke, Hunter's Mark.
Change: Relentless Endurance, Stone's Endurance, Acid Arrow (Chill Touch was in view).

A discipline slip to discount: I printed the first ten lines after each exported
signature in change-lifecycle/core.ts, so I saw the openings of `damage`,
`cast`, `startTurn`, `endTurn` and `saves`, which are interpreter bodies. My copy of
attack.ts ended inside `canTake`, so I saw how a use is judged affordable.

## Before the first rule

- **A0.** What facts does a creature have? `World` is exported from attack.ts, but
  it is the ordered-hit fixture's type, and rules cast to `Fighter`. Read:
  attack-lifecycle/expectations.ts, ordered-hit/core.ts and
  composition-series/mastery-and-miss/mechanics.ts, types only. Four files for one
  type, and a rule author adds a fact by editing the third or the first.

## Attack side, before the first run

- **A1 Uncanny Dodge.** What answer halves "the attack's damage"? `DamageUse` only
  adds, retypes or rerolls dice. `Defense` halves, and it cannot be a choice. The
  README confirms there is none. Not a guess: the rule cannot be written.
- **A2 Uncanny Dodge.** If I take the Reaction at `hit`, where do I put "this
  attack is halved" until the damage falls? No answer carries it, and the world has
  no place for it. I put it in a variable of my own module, which compiles.
- **A3 Slow.** Which step is "hit and deal damage to it"? `hit` is before the
  damage and `then` runs after a choice made before it. I chose `damaged` with
  `hit`. Guess: that a rule in `attack.rules` is asked at `damaged` too.
- **A4 Slow.** Does Slow come before or after the target's Reaction to the damage?
  My text does not say. A90 does, and I cannot say it here if Core disagrees.
- **A5 Slow.** Who removes it at "the start of your next turn"? The world has a turn
  number and no turn. I can only write the reduction down.
- **A6 Protection.** The SRD has no Protection fighting style. Its feats are Archery,
  Defense, Great Weapon Fighting and Two-Weapon Fighting. I took the Shield Guardian's
  Protection instead, where a third creature also spends the Reaction.
- **A7 Divine Smite.** What is Radiant? The damage types are a closed list of five in
  attack.ts and Radiant is not one. I left `type` out. Guess: that an extra die
  without a type still counts, and I do not know as what.
- **A8 Divine Smite.** Is this a Melee weapon, and is the target a Fiend? Neither
  `Attack` nor `Fighter` says. The first can be left to whoever attaches the rule.
- **A9 Bardic Inspiration.** What does the number that `contest` returns mean: the
  new total, a bonus to the roll, or a bonus to AC? The type is `number | void`.
  Guess: added to the roll.
- **A10 Blur, Mirror Image.** Where do I keep three duplicates? `set` refuses an unknown
  field in a literal. A variable of a wider type gets through, and
  mechanics.ts says that is how it is done.
- **A11 Mirror Image.** How do I say that a duplicate is hit instead? There is no answer
  for it. A large negative number is the nearest thing. Does a natural 20 ignore it?
- **A12 Mirror Image.** Is a mandatory `contest` answer asked again when another rule
  changes the roll, so that I roll the d6s twice for one hit?
- **A13 Parry.** "Adds 2 to its AC against that attack" is not a change of AC that
  lasts. I return -2 for the roll, and that relies on the guess in A9.

## Change side, before the first run

- **C1 Fire Shield.** What happened when "a creature hits you with a melee attack
  roll"? The list of happenings has no hit. `damage` has a source and no trace of a
  roll. A spell, a hit for 0 damage and an arrow cannot be told apart.
- **C2 Fire Shield.** What is within 5 feet here? The world has places. The rule
  exists elsewhere as `feetBetween` in rules.ts, not in Core. Left out.
- **C3 Holy Aura.** Same missing hit as C1. Also no Advantage or Disadvantage in
  `gives`, no creature types, and `condition` has three names, none Blinded. I
  made Blinded an effect that says nothing, so no attack will notice it.
- **C4 Holy Aura.** If the damage ends the spell, does my save still come? The README
  answers no. I would not have learned it from the types.
- **C5 Sanctuary.** "Makes an attack roll" is not a happening. Two of three endings.
- **C6 Sanctuary.** Is `ends` asked with the damage that a spell cast as a Reaction
  deals before that spell counts as `cast`? It makes no difference to my rule. Not read.
- **C7 Spirit Guardians.** On whom is an aura? `on` is one creature, or several with a
  copy each. I put it on the caster and used `watching`.
- **C8 Spirit Guardians.** `moved` names who moved. From where? "Enters" needs the
  place before. I must remember who was inside.
- **C9 Spirit Guardians.** Where does a rule remember? `facts` are read-only and
  `become` takes a rule, not facts. I build a new rule object from a closure.
  The README says rule objects will become references to published content. This one
  could not.
- **C10 Spirit Guardians.** After `become`, is my running task still mine, or is it
  dropped as an ended effect's work? Guess: it goes on.
- **C11 Spirit Guardians.** Halved Speed has no home in `gives`.
- **C12 Death Ward.** "Would drop" comes before "are reduced", so Relentless
  Endurance has nothing to answer. Can I say which of two `instead` comes first?
  I found no way. Guess: the table is asked.
- **C13 Protection from Energy.** None. Five lines and a type for the choice.
- **C14 Bane.** None to write it. The README says that the Concentration save never
  asks for its die.
- **C15 Uncanny Dodge as `reduces`.** Do I return what to take off or what is left?
  The table says "takes something off", and Stone's Endurance returns the
  die plus a modifier. So 15 needs 8, and the author must turn "halve, round
  down" inside out. `roundDown(all / 2)` on its own compiles and is wrong for odd damage.

## After the first run (predictions committed at 1a62fb863b)

- **A14 Cleave.** Rebuke dropped the attacker and Cleave was not offered, as the SRD
  wants. Why? Cleave's text in rules.ts does not check it, and `canTake` lets a use
  without a cost through at 0 Hit Points. Read: `resolveAttack` in attack.ts. I needed
  this because the next attack in the same scene, made by the caller, was rolled by
  a creature at 0.
- **A15 Topple.** I predicted an order question and was asked "damage first?". The
  README says Core asks for an order, and not in which form. Learned by running.
- **A16 Graze.** I predicted 3 damage without a question. Graze says "you can". My
  misreading of its text, not an obstacle.
- **A2, answered.** "damage first?" came before "Uncanny Dodge?". Answering
  yes puts my Dodge after the damage it should halve. The question goes to the
  creature whose turn it is, the attacker.
- **A3, answered.** A rule in `attack.rules` is asked at `damaged`.
- **A9 and A13, answered.** The number is added to the roll. Known from the run only.
- **C10, answered.** My task goes on after `become`.
- **C16 Sanctuary.** Hellish Rebuke was never offered. Why? No message. Read:
  the rule in rules.ts and its slot test. My world had left out `slot`, which is optional
  in `Creature`, and a missing fact is a silent no.
- **C17 Spirit Guardians.** At a turn's start the table was asked to order Burning and
  "Spirit Guardians", which only clears a list. My memory of who has saved is
  visible to the table as an event. I found no quiet way to do it.
- **A12, answered while reading for A14.** Core asks each rule once per outcome. If
  a duplicate turns the hit into a miss and another die turns it back into a hit, my
  d6s are rolled again. The types do not say so.
- **C16, more than I needed.** To rule out an ended effect I also read `settle`, `candidate`,
  `begin` and `isOver` in core.ts. The cause was in my scene, not there.
- **A17 Divine Smite.** A scene in which Shield made the attack miss passed and
  proved nothing, because removing Divine Smite changed nothing. The control in run.ts
  caught it. Replaced by a Shield that is too weak.

## After the first full typecheck

- **A18 Protection fighting style, had it been there.** Can a Reaction of another
  creature impose Disadvantage before the roll? I expected the compiler to refuse `may` and
  `cost` on a modifier. It accepts them, and Core gives the Disadvantage without asking
  the ally or spending the Reaction.
- **A19 Error messages.** A wrong word deep in an answer is reported at the step's
  name, as a page of type text. I had to find the word myself.
- **X1 Both contracts.** I expected `yield* change.damage(...)` inside an attack rule to be
  refused. It compiles, because the attack side's step type includes an empty class
  (`TableRules` in attack.ts, read now). The play stops with a TypeError after the weapon's
  damage. The other direction is refused.
