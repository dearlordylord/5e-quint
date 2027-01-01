---
status: proposed
---

# Battle Runtime resumes Core procedure calls

We propose that Core procedures call one another in play order and return
typed game results. Battle Runtime would restore unfinished calls wherever
play pauses. The same rule code would run during uninterrupted play and
after a restart.

The proposal separates two choices. A child should return to the caller
that still has work. Generators and replay are one way to implement that
contract. A [native callback trial](../design/battle-execution/migration.md#why-did-whispers-reject-the-spike-growth-roll)
removed one special continuation while retaining parent reconstruction.
In [two consecutive calls](../design/battle-execution/migration.md#can-the-parent-immediately-call-again),
both children accepted their answers, but the parent asked for its save
again. Compare the cost of a correct native repair before choosing
how far to migrate. ADRs [0009](0009-battle-continuation-checkpoints-and-frontiers.md)
and [0010](0010-battle-pending-procedures-derive-from-execution-requests.md)
remain in force.

## What happens to a hit when the caster loses Concentration?

A Wizard spends a level 3 slot on Vampiric Touch and hits a Fighter. Before
the Wizard rolls damage, a second Wizard uses a Reaction to release a readied
Ray of Frost. The ray deals 4 damage to the first Wizard, who must make a
DC 10 Constitution save to maintain Concentration.

In the [existing battle test][touch-test], the next question after either
answer is the damage roll for Vampiric Touch. With a roll of 6, the Fighter
loses 6 HP and the caster regains 3 HP. The save determines whether the
caster can repeat the attack next turn. The hit stands either way.

The [spell resolver][paid-cast] checks a special record to recognize that
the caster already paid for the spell before the Reaction. Every procedure
that needs such a check has to know where execution can restart and which
parts of its work survive. That knowledge can go stale even during a single
turn. In [Command: Flee][flee], the engine rejected a valid end-of-turn save
because it tried to start a command the creature had already obeyed.

## How calls would work

Under the [project architecture](../../ARCHITECTURE.md), Core decides when
to offer a Reaction. Runtime records the cost when the creature pays it.
The execution mechanism handles a Reaction like any other call.

Let the vocabulary grow with the rules. A developer can add a local query
or combine existing operations without registering each new expression
centrally. Share a procedure when the rules need the same behavior.
Two similar choices can [last for different parts of a spell](../design/battle-execution/procedures.md#is-surface-already-a-dag).

Consider Chromatic Orb. To decide whether the orb can leap, the spell needs
the faces rolled on its own dice. A pair rolled on bonus dice from Conjure
Minor Elementals doesn't count. Core collects the contributions for this hit,
applies the combined damage once and returns the orb's dice to the caller.
Neither spell needs direct access to the target's HP.

In the [Orb trial](../design/battle-execution/README.md#what-survives-the-leap-to-f),
the shared hit procedure asked which effects applied before rolling damage.
The caster kept the orb's damage type across hits and chose a fresh type
for Conjure Minor Elementals on each eligible hit. The trial illustrates
how long choices last. Core still has to determine exactly when to ask
for each choice under the rule.

A procedure keeps settled choices and rolls in local variables. It reads
changeable facts when the rules require them. After Shield resolves, the
attack compares its original roll with the target's current Armor Class.
A call that needs a current value carries the identity it needs to look
up again. If a response ends an effect and creates an identical one,
finishing the first must leave the replacement intact.

### Which identity must survive?

An authored defense can refer to a particular spell regardless of who
casts it. Comparing mechanics alone let [Shield block a second definition](../design/battle-execution/authoring.md#what-does-shield-need-from-admission).
Conversely, two invocations of the same definition can have different
rights to install an effect. In the [Lean Bane comparison](../design/battle-execution/verification.md#why-can-bane-return-after-concentration-ends),
a check after cleanup came too late to tell whether Concentration had
ever been established. Core must decide what ends when the loss occurs.
Runtime must preserve the work that decision leaves. These examples
constrain the result without prescribing a universal key or a new field.

### Who sees a cost before the call returns?

A spell can tie up its caster’s use of a slot this turn before it expends
the slot. A nested call needs to see that obligation in the private working
state. In the [self-hit trial](../design/battle-execution/README.md#who-can-still-cast-shield),
a Wizard who spent a slot on the attack could still cast Shield with a
free use. In the [failed-save case](../design/battle-execution/migration.md#which-cast-owns-the-slot),
another creature made the attack. The obligation belongs to the suspended
casting, independent of the response that exposed it.

Declaration, payment and applying the effect can happen at different
times. In the [Counterspell trial](../design/battle-execution/README.md#what-does-counterspell-interrupt),
the same procedure handled both a spell cast as an Action and Shield cast
as a Reaction. A countered cast cost the Action or Reaction and spared
the slot. In the later Magic Initiate trial, a countered free spell
consumed its free use. Core decides the consequences of a legal declaration,
decline or cancellation. These are facts of play. A chance to intervene
can come [before the event](../design/battle-execution/procedures.md#when-can-a-rule-intervene).
Recording a fact and publishing it to the table are separate steps.

A typed technical refusal ends the attempt without publishing any of its
changes. A rejected answer leaves the pending choice open for correction.
Reserve exceptions for broken invariants.

### Which calls reach the interpreter?

For the first implementation, only a request for table input needs to
suspend execution. A procedure can delegate to another with `yield*`.
The child can ask its own questions before returning a game result.
Reading current AC and spending a Reaction can be ordinary calls bound
to the relevant creature. Keep the operation that installs a new state
private. Each domain operation computes its result against the current
immutable state when it applies the change. In the [healing probe](../design/battle-execution/README.md#which-world-should-a-heal-use),
installing a result prepared before retaliation restored two lost HP by
mistake. The [query and transition sketch](../design/battle-execution/procedures.md#what-can-a-procedure-read-or-change)
is one candidate. The interface and representation of changes remain open.

Prefer returning a decision to handing a child permission to change the
world. If the first hit alone can heal, a child can decide whether to heal
from that hit. The caller knows the damage dealt and applies the healing.
A cast-wide healing allowance alone would still let the second hit heal.

### Alternative considered — typed commands

The [Core trials](../design/battle-execution/README.md#alternative-considered--typed-commands-for-reads-and-changes)
also tried sending reads and writes through the interpreter. A shared
handler could observe the input and result of each operation. Even a
local AC read then required a command and a return through the driver.
Both designs could show exactly when a caster spent a Reaction but
kept a spell slot.
We would add a new kind of request if an operation needs handling across
procedures that its domain owner cannot provide.

## What any recovery method must preserve

At any question, save and restore the game, then give the same inputs as in
uninterrupted play. The table must see the same questions, actors, choices,
corrections, costs and world changes in the same order. The same future
actions must remain possible. This holds after any number of restores.

Runtime owns the accepted history. A rule can call another procedure and
use its result. It cannot inspect its caller's progress, reconstruct earlier
payments or choose where execution resumes. Moving to another execution model
may require rewriting procedures. The new implementation must preserve observable play
and keep recovery decisions out of the game rules.

## How Runtime would restore a call

For the first implementation, use synchronous TypeScript generators and a
small typed interpreter. One reducer call runs to the next unanswered
request or completion. A generator lets Core developers write steps in play order.
Its live call stack disappears when the process exits.

The procedure that needs input yields a typed execution request. Runtime
derives the question the table sees (the Hole) from that request. It keeps
any answer (fill) supplied in advance out of reach until the procedure asks
for it and Runtime accepts it. A rejected fill leaves the same question open.

Runtime binds each request to the particular call and its immutable
starting state. Two casts in one battle can have the same participants,
rolls and next question. Those facts cannot identify which cast may use
the answer. Check the call, branch and request before validating the
value. If a save belongs to a different call, fail restoration without
replacing the current game. If an answer belongs to a different call,
keep the current question open.

A procedure can ask for a set of independent facts together. For example,
two creatures may each owe a save. The table can answer either first.
Runtime retains which answer belongs to which request. A rejected second
submission leaves an earlier successful submission intact. For two
answers in one submission, [atomic refusal and retaining a valid prefix](../design/battle-execution/recovery.md#why-did-the-order-question-come-back)
remain alternatives. Derive the next prompt from what was accepted. Resume the procedure when all required
answers arrive. If one result determines whether to ask the next question,
use two successive calls.

A pending question can keep its identity while another answer advances
the transaction. Check the current revision separately. If two attempts
restore the same revision, at most one may advance it. The other must
observe the current state before trying again.

Within one attempt, use the result of a successful check directly.
For example, if advancing a ritual returns the updated character sheet,
the procedure uses that sheet without advancing the ritual a second
time. The prepared result stays local to this attempt.

For replay, Runtime would keep the initial transaction snapshot and an
ordered record of accepted operations. The record must identify the chosen
act and preserve decisions and external observations when play uses them.
For example, [today's transaction replay][operations] can include a report
that a creature falls. A list of answers alone can lose the operation that
caused a question. First check which inputs the existing record preserves.

Runtime would replay on a private copy of the snapshot. Each answer belongs
to one occurrence of a request. Declining Shield on the first ray of
Scorching Ray says nothing about the second. If the reconstructed request
disagrees with the recorded occurrence, fail restoration before publishing
changes. Never try the answer on another request.

Replay reconstructs the effects of accepted choices on the copy.
Independent simulations can take different branches without changing one
another. Only the current owner can publish a successor to the live game.
A Wizard who spent a Reaction before saving the game cannot spend it again
after loading, even if the table submits an invalid answer. Replay must use
the recorded visibility answer without asking the table again.

This requires deterministic procedures and puts all contact with the table
under Runtime's control. Longer histories take more work to replay. If that
cost becomes excessive, Runtime could save intermediate checkpoints or store
the call stack explicitly.

## Relationship to the accepted decisions

[ADR 0009](0009-battle-continuation-checkpoints-and-frontiers.md) governs
interrupts today. If accepted, this proposal would amend it for migrated
procedures. The transaction snapshot and log would replace dedicated
interrupt frames for those calls. Runtime would retain control of sequencing
and committed costs. The saved state, the current request and the question
shown to the table would remain distinct.

[ADR 0010](0010-battle-pending-procedures-derive-from-execution-requests.md)
would continue to apply. The active request identifies whose input is due
and when. For example, a nested save at the end of a turn must return to
the sequence for the creature ending its turn. Runtime must recover that
sequence without a separate cursor for display.

## How would we test the decision?

Move one procedure at a time so that existing battles can exercise the new
code. While contributors change the live procedure, run its replacement
on isolated copies with the same inputs. Compare both with independent
expected outcomes. Only one implementation can ask the table or commit
changes for a given call. Switch at the procedure boundary and remove
the replaced path.

Runtime owns the transaction across old and new calls. Assign one owner
before a procedure starts. When a [test caller](../design/battle-execution/README.md#who-still-owns-the-spell)
took over an old damage question, the hit and payment succeeded but the
old pending action prevented End Turn. Include the next legal action in
each comparison.

An unfinished old procedure keeps its existing checkpoint. When it
returns, the caller needs its result and the world it left behind.
The [mixed-call trials](../design/battle-execution/migration.md#phase-1-transaction-review)
exposed a return that erased the child's damage. Require evidence that
production recovery preserves each change exactly once. Test both
call directions and a second crossing while the outer call waits. Stop if
two paths can commit the same consequence.

Compare the candidate with a pinned production interpreter on the same
inputs. Separate [the cost to change one rule from the cost to extend the engine](../design/battle-execution/procedures.md#rule-locality-and-engine-extensibility).
Test [Shield opening Bardic Inspiration](../design/battle-execution/procedures.md#shield-and-bardic-inspiration)
and [a catalog without Shield](../design/battle-execution/verification.md#can-an-attack-work-without-shield).
An author should be able to supply a supported bonus without teaching
the attack procedure the Unit's name.

- **Resume a paid hit.** Run the Vampiric Touch case through the new procedure
  and the existing readied spell. Restore both save outcomes. If the interpreter
  needs a special case for a paid Vampiric Touch, reconsider the design before
  migrating more procedures.
- **Restore nested calls.** In [the three-ray battle][rays], restart through
  MCP at every question, including Counterspell against Counterspell. Compare
  each branch with the expected outcomes and uninterrupted play. Check the
  next question, corrections after bad answers, HP, Reactions and spell slots.
- **Extend the rules.** Add a source of extra damage that Surface already
  supports. Aim for zero edits to attack procedures. Any necessary
  shared edits must stay bounded as the number of Units grows. A genuinely
  new interaction may require a change to Core.
  In the [Uncanny Dodge experiment][dodge], Core gained a decision before the
  damage roll. The Orb and Elementals interpreters stayed unchanged.

The [migration plan](../design/battle-execution/migration.md#current-frontier) separates
the decision to try this boundary from the later decision to migrate whole
families. If replay costs too much, compare recovery methods using the same
play scenarios before expanding the migration.

The [Battle Execution Design Rationale (BEDR)][bedr] records the worked
examples, alternatives and experiments behind this proposal. The [Orb trial](../design/battle-execution/README.md#when-does-a-spell-slot-become-unavailable)
recovered one unfinished cast in a second Node process. Later [MCP trials](../design/battle-execution/recovery.md#what-did-two-rays-prove-about-replay)
recovered nested offers with native frames. They leave the full three-ray
test, concurrent publication on this route and general replacement of
interrupt frames open.

[operations]: https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-runtime-transaction.ts#L397-L414
[touch-test]: https://github.com/dearlordylord/5e-quint/blob/825b369ca/packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts#L1324-L1487
[paid-cast]: https://github.com/dearlordylord/5e-quint/blob/825b369ca/packages/battle-runtime/src/battle-reducer/spells-resolve.ts#L708-L724
[bedr]: ../design/battle-execution/README.md
[flee]: ../design/battle-execution/README.md#why-does-the-engine-reject-an-answer-to-its-own-question
[rays]: ../design/battle-execution/README.md#nested-counterspell
[dodge]: ../design/battle-execution/README.md#what-did-adding-uncanny-dodge-cost
