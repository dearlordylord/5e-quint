# What must a Core procedure know?

[Return to the design session](README.md#resume-the-design-session)

Read the [project architecture](../../../ARCHITECTURE.md) before comparing the proposals below.

Suppose Core gains a new way to deal damage. The developer implementing it should be able to call the shared damage procedure without anticipating every defender's need for a visibility check. Conversely, a rule that needs an attack hit must have a way to require one. A fall can deal damage without any attack.

The goal of [#1349](https://github.com/dearlordylord/5e-quint/issues/1349) is to isolate those responsibilities even in uninterrupted play. A restart is a demanding [test of that separation](README.md#what-a-restart-must-preserve). Choosing a save format first left us without a way to judge the code a developer would have to write.

## Who writes the next rule, and who makes it work with the others?

Remove Shield. An attack still needs a roll, a chance to intervene and a comparison with current AC. Remove the attack. Shield still describes a benefit with a duration. This is the [project's placement test](../../../ARCHITECTURE.md#authored-content). Apply it twice, first to the rule and then to its interaction with other rules.

| Who                          | Work that belongs here                                                                                                                                                        | Mistake the boundary should prevent                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Unit author, through Surface | Supply the trigger, eligible recipient, benefit, price and lifetime that distinguish this rule. Use existing data when the mechanic exists.                                   | Adding another source of the same bonus requires editing every kind of attack.                 |
| Core procedure author        | Interpret those terms. Decide when a hit is provisional, which effects apply, who chooses an order and when to read the world again. Route consequences through shared rules. | A responder subtracts HP itself and skips death, or the caller knows every possible responder. |
| Battle Runtime               | Keep the accepted roll and payments with this invocation, bind the pending question to its owner, and publish one successor.                                                  | A second hit consumes the first hit's answer, or restoring the call charges twice.             |
| Table                        | Choose when entitled and report external facts such as sight when asked.                                                                                                      | The engine silently uses list order as a player's choice or invents visibility.                |

These are responsibilities. Native TypeScript still performs much of the interpretation inside Battle Runtime. The open design question is how little a new author needs to know to use it correctly. A missing relationship in Surface may require a shared interpretation in Core. Moving the same special case behind a data field leaves the next author with the same work.

A second author also needs a way to publish the rule. [Trip's new source of dice](experiments/surface-second-author/README.md) survived Dhall publication but a Unit decoder expected provenance on every member. The collection declared it once. A fixture overlay can supply the missing record without proving a character can earn that pool. [Installing the collection](experiments/surface-second-author/coinstall-c70/README.md) tests coexistence and collision refusal. At play time, make two pools eligible and check which one pays. A plausible damage total cannot identify the source.

### Rule locality and engine extensibility

Compare the **execution code** in [production at cba84c0018](https://github.com/dearlordylord/5e-quint/tree/cba84c0018/packages/battle-runtime/src/battle-reducer) with the proposed interpreter on the same interaction. A declaration in Surface answers a separate question about writing content.

- **Rule locality.** To add or change one rule, which other rules must the developer understand or edit? A shared decision point can let two rules combine without either naming the other.
- **Engine extensibility.** When the existing decision point cannot express an outcome, which shared procedures, callers and ways of resuming play must change? Check the cost again on a second caller.

[Uncanny Dodge](../../../.references/srd-5.2.1/classes.md#level-5-uncanny-dodge) illustrates the distinction. [Production](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/reaction-modifiers.ts#L569-L593) checks sight and offers a reduction. [Accepting the Reaction](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts#L1324-L1347) records it on the interrupted attack. The [production weapon attack](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/attack-main.ts#L2633-L2647) already applies accepted reductions to a whole damage event. The [shared calculation](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/attack-damage-events.ts#L149-L194) halves the total, rounding down, or subtracts a rolled amount. Its name describes reductions only. It neither gathers extra damage nor runs a subsequent player choice. The absence of a Rogue check here was already a property of production.

The [production Orb path](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts#L1165-L1185) could omit that step. The [spell experiment](https://github.com/dearlordylord/5e-quint/blob/b738838cf4/packages/battle-runtime/src/battle-reducer/spell-attack-damage.ts#L36-L60) matches accepted reductions to the target **and the roll within the current call**. In a [three-ray control](https://github.com/dearlordylord/5e-quint/blob/6a3e44bd60/packages/battle-runtime/src/repeated-ray-dodge.mbt.test.ts), the first two rays hit the same Rogue for 9 each before reductions. The third missed. The Rogue used Uncanny Dodge on the first hit. The Resistance cantrip reduced that hit by another 3. Matching only the target let that Dodge halve the second hit from 9 to 4. Correct matching left it at 9. That control tests which hit owns the reduction. It does not establish that every future attack will call this procedure.

Now try [Deflect Energy](../../../.references/srd-5.2.1/classes.md#level-13-deflect-energy). In this case the Monk has no other defense. [Deflect Attacks](../../../.references/srd-5.2.1/classes.md#level-3-deflect-attacks) reduces the hit to zero, so the Monk can spend a Focus Point to redirect it. This example leaves open what happens when a second defense removes the last point. In [the Fire Bolt comparison](https://github.com/dearlordylord/5e-quint/issues/1809), production spent the Reaction and dealt all 9 damage. The experiment spent it and dealt 0, but still closed the attack without offering the Monk a choice. The [weapon procedure](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/attack-damage-redirect.ts#L566-L576) already handles that decision. Supporting it on spells requires carrying the offer and accepting the reply. That is a cost of extending execution even if no neighboring Unit needs an edit.

A readable explicit call is acceptable when enforcing its use everywhere would cost more than the mistakes it prevents. Revisit enforcement if another caller omits the step, applies it twice or has to reconstruct which hit owns it. Compare the code the author can delete with the obligations added to Runtime.

### Why did independent rules break a working attack?

The [ordered attack](experiments/ordered-hit/README.md) could ask a child and continue. But a retaliation that writes HP itself can leave a dead attacker choosing Topple. And a procedure combining Sneak Attack and Trip by hand demonstrates only the combination its author anticipated. Can two authors install their contributions independently?

[Three fixture series](ROADMAP.md#cheap-composition-series) fixed expectations before running 17 mastery and miss sets, 17 healing and duration sets and 16 movement and control sets on `5155aac409`. A set groups mechanics. Changing registration order can exercise a set many times. The failures pointed in different directions.

- A miss needs its own opportunity to act. A hit-only interface cannot express it. The [attack trial](experiments/attack-lifecycle/README.md) gave rules places to return decisions and contributions.
- Healing a fallen grappler can change what happens next. Observing damage alone misses the heal. The [change trial](experiments/change-lifecycle/README.md) attached rules to their bearer for a lifetime.
- Both need an owner for order. If changing registration changes who gets to respond, deriving expected play from that same list will approve both outcomes. See [how to challenge the comparison](verification.md#could-the-wrong-implementation-pass).

**How much composition did more runs buy?** Damage with Topple and damage with Holy Aura each worked. Together they hit a two-item limit. [The repair](experiments/ordered-pressure/README.md) ran all six orders of the three consequences at two registrations. Ignoring the chosen order asked for damage instead of Topple at question three. In a separate shortbow series, 93 configurations times 120 registrations produced 11,160 executions but only 133 distinct dialogues and 24 sets of behaviors actually used. Maximum attack depth was two. The [attack prototype](experiments/attack-lifecycle/README.md) later played all 17 mastery sets with eight steps. These results distinguish more permutations, more mechanics and deeper calls. None tells us how easily another author can add a fourth independent consequence.

### Why stop building a universal rule language?

The [joint contract](experiments/rule-contract/README.md) tried to keep the author out of the event loop altogether. A bearer has a rule for a time. It grants a fact (`give`), intervenes in a proposal (`before`), modifies a value (`change`), follows a fact (`after`) or expires (`end`). Core finds the chooser, asks, pays and applies the result. This was a research choice. The later [fourth consultation](experiments/rule-contract/consilium-4/README.md) stopped that line of implementation.

**Could a new author say the rule?** The [second author](experiments/rule-contract/second-author/README.md) got two of ten difficult rules to play as specified. The [random draw](experiments/rule-contract/third-author/README.md) admitted one complete rule in twelve, Shield of Faith. Two others decoded while losing essential behavior. A small grammar concealed a growing vocabulary of predicates and operations. Successful execution of what decoded says little about what was lost.

**Did five forms suffice?** A player can initiate Dash as a Bonus Action. Treating that permission as a fact kept five forms, but hid who initiates the action. The [third consultation](experiments/rule-contract/consilium-3/README.md) chose a sixth, `can`. That **failed the original stop condition**. The first examples had all been reactive. Reviewers continued under a different question for subsequent trials. Would an addition require a new moment, ordering law or way to identify a question? The distinction between a fact and a permission survived the failed prediction.

**Could the existing catalog supply the vocabulary?** [Reading Surface](experiments/rule-contract/from-surface/README.md) recovered 19 of 31 descriptions without a second definition. A proposed shortcut let the host interpret effects while the kernel read eligibility, timing, cost and duration. The [opaque effect trial](experiments/rule-contract/opaque-host/README.md) reduced the hand estimate of 91 immediately usable Units to 75. Even with additions it reached 92 of 231. One false declaration escaped and produced an unnecessary question. The host still had to implement the effects. This also limits native readers when [the published description omits a distinction](experiments/counterexamples/surface-ambiguity/README.md).

**Could a small kernel earn its place?** The prototype already had its own battle. Extracting [a stateless kernel](experiments/rule-contract/kernel/README.md) avoided competing owners for HP and costs. All 37 scenes passed against a simulated host. Four also passed with a silent kernel. The host knew all distances and active rules. Counting interface members gave 13 operations. Counting the different conditions and prices they interpret gave 25 and failed the stricter reading. Both halves came from the implementation that already played these scenes.

In the [readied Ray trial](experiments/rule-contract/kernel-shield/README.md), Runtime supplied a real hit window. The file supplied Shield's match against a hit on its bearer and the +5 benefit. Runtime checked payment, handled Counterspell and kept the effect. If Shield stands, **17 still hits AC 15** (formerly 10). A later native attack sees the bonus too. The trial could not recognize Magic Missile from the retained spell information. Neither a tie between responders nor a new kernel question was needed. Passing the old games showed preservation where they looked. It gave little reason to add this interpreter to solve ordering errors.

**What survived?** Keep native rules. Give each demonstrated shared decision a named procedure. Retain the idea of finding ties without changing the world. Set aside the compiler, parallel vocabulary and proposed Uncanny Dodge port through this kernel. The [earlier Dodge experiment](README.md#what-did-adding-uncanny-dodge-cost) still tests a different question about local edits. Reconsider a common interpreter if independent native procedures duplicate the same law and drift, and a second author can remove that duplication without describing effects twice. A native procedure can still bypass its shared owner. [Damage across creatures](#who-orders-damage-to-several-creatures) tests that risk.

### Who orders damage to several creatures?

[Damage Event Order (DEO)](experiments/damage-event-order/README.md) was the first trial of a named native owner. Burning Hands uses one damage roll. That does not imply every consequence sees the same world. The [simultaneous effects rule](../../../.references/srd-5.2.1/rules-glossary.md#L1297) gives the person whose turn it is the choice. The SRD leaves open how one target's loss of protection affects the next. The experiment extends the Dimension Door precedent (A172) in [branch ruling A216](https://github.com/dearlordylord/5e-quint/blob/0be7c8e7dcd704c39285afa16798ebb6dad264db/docs/assumptions/rolls-hits-and-reactions.md#L800-L829). Each creature's consequences use what the previous damage left. Asking only when the result can differ is part of that interpretation.

A Cleric concentrates on Bless. An ally benefiting from Bless concentrates on another spell. Both take damage and stay up. Hold the damage and the Cleric's failed Concentration save fixed.

| First damage resolved | What the ally can use | Why order matters                                                                            |
| --------------------- | --------------------- | -------------------------------------------------------------------------------------------- |
| Cleric                | No Bless die          | The failure ended Bless before the ally's save.                                              |
| Ally                  | Add 1d4               | Bless still applies when the ally saves. The Cleric's later failure cannot change that roll. |

On `31a9d12a48` listing targets silently chose the branch. The candidate asks when order can matter, then applies each damage in the chosen order. If damage drops a concentrating creature and Incapacitated ends Concentration, skip that save. See the [rule texts, test rows and doubtful cases](experiments/damage-event-order/README.md). Whether a creature can stay up, an unrecorded protection bonus, a longer chain of lost protections or a response after the damage can change the analysis. The simple pair does not settle [Fireball with linked defenses and Reactions](#can-fireball-end-a-defense-before-it-protects-the-next-target). First establish the rule sequence independently, including who may react and when.

**Did the change work?** The [frozen fights](experiments/counterexamples/frozen-fights/README.md) began with 24 of 36 judged correct by the driver author. DEO corrected 5, 27 and 28 while preserving those 24. The separate inside-hit repairs corrected 9, 10 and 12 on another branch. Both results read “27”. Neither run exercised the union. Some other disagreements concern open readings. The [controls](verification.md#could-the-wrong-implementation-pass) explain which errors these fights miss.

**Did it meet the agreed limits? No.** Compare `31a9d12a48..eab13f2b9d` on the DEO branch. Count additions plus deletions, excluding the experiment report.

| Scope                            | Forecast | Observed |
| -------------------------------- | -------: | -------: |
| Production, rulings and registry |    1,135 |    1,474 |
| Tests and models                 |      780 |    1,925 |
| Together                         |    1,915 |    3,399 |

The total exceeded the 1.5× ceiling. Several models expected the obsolete save. The second failure was a red composed-caller test outside the allowed edit area. It answered a save after Ray had dropped the grapple holder. Diagnostic `556b4cca11` removed that stale answer and checked the return. It repairs the test in isolation. It cannot change either historical verdict. A separate Moonbeam comparison at seed `0x2e160e6593af` also expected a save after the drop. Check that model against the rule and rerun its production bridge before relying on it.

**Would the next procedure be cheaper?** Direct Concentration-save call sites fell from 17 to 14. Production TypeScript shrank by 98 lines net. Neither measures the effort of the next author. In frozen fights 16 and 17, Hold Person and Flaming Sphere can both be due on **one** creature. A list of creature IDs cannot identify those two occurrences. Even the branch with the right final HP missed the choice. A test for whether order matters might transfer. The question, answer identity and return path need separate evidence. Existing turn traversal also deserves credit for work it already does. Defer that extension.

A search for another caller on `556b4cca11` also found no straightforward reuse. Blocked Dimension Door always requests an order under A172. DEO ordinarily refuses an order answer when order cannot matter. Keeping both questions would duplicate ownership. Glyph had its own answer arrays and no place to return the new choice. Showing that two existing callers depend on DEO would establish reuse there. Compare an independent second implementation with its native alternative before claiming savings.

The separate [level 3 authoring trial](authoring.md#could-a-programmer-publish-echo) holds the interpreter fixed and varies the author's language. The failed universal interpreter and the ability to combine supported operations at publication answer different questions.

## What can a procedure read or change?

**Leading candidate.** The [ordered-hit trial](experiments/ordered-hit/README.md) exercises the proposed composition in a small world. A developer can write a local query or combine operations without adding a case to an interpreter. The [comparison of ordinary calls and commands](README.md#does-every-operation-need-a-command) found no need for a command per read. Whether some proposed changes need to be inspectable as data remains open.

| Sketch                            | What it can do                                                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Query<S, A>` ≈ `S → A`           | Compute a value from the supplied state. Compose queries with `read(q)`.                                                                          |
| `Transition<S, A>` ≈ `S → [S, A]` | Compute the next state and a result without interaction. Use `read(q)` and `apply(t)`. Each step sees the state left by the previous one.         |
| `Procedure<A>`                    | Return a game value from a synchronous generator. Use `yield* read(q)`, `yield* apply(t)` and `yield* p()`. A nested procedure can ask the table. |

Only a request for input needs to pause play. The notation sketches composition. It leaves open how the calls run. In this example, the [third ray](README.md#how-can-three-rays-test-restoration) has a noncritical total of 16 against B's AC 15.

```ts
function* checkHit(targetId, roll) {
  const hits = wouldHit(targetId, roll);
  if (!(yield* read(hits))) return miss;
  yield* offerHitReactions(targetId, roll);
  return (yield* read(hits)) ? hit : miss;
}
```

If B declines, 16 still hits and the caller needs damage. If [Shield](../../../.references/srd-5.2.1/spells.md#shield) takes effect, B spends a Reaction and a slot in this example, AC rises to 20 and the attack misses. The first `true` is historical. The query can run again because it keeps B's identity and the roll. Passing B's old record into it would freeze AC at 15. Pass identities across calls for things that can change. Keep snapshots for questions about the past.

The [TypeScript lifetime probe](../../../.artifacts/bedr-hapsland/README.md#callback-ac-и-история) showed that a scoped reader can reject a late callback while a copied AC still reaches hit resolution. Verify the post-Shield hit separately from recording its history.

A **witness** can carry the local evidence that a check succeeded, such as which hit qualified for a choice. It cannot guarantee that the hit still qualifies after another call or tell Runtime how to continue. [Reusing a payment after another declaration](#can-the-procedure-spend-the-same-reaction-twice) illustrates why the operation must check which use it is settling.

### Why compose reads and changes?

Giving every procedure the whole immutable `World` makes local questions easy to write but also makes it easy to keep B's old record. A central interface with a method for every question would grow with every new rule. Composable queries let a developer ask a new question locally and run it again. [How much to restrict direct reads](README.md#what-would-restricting-direct-reads-of-battlestate-buy) still needs evidence.

An explicit Reader/Writer context can pass in access to current values and collect observations. A generator with a restricted set of effects can express the same steps in play order. A pure transition can express a change and return the value the next step needs. We can combine these choices. Collecting changes to apply only on return would [hide an obligation from nested calls](migration.md#which-cast-owns-the-slot).

Neon first proposed reading a `Slice` and applying a `Patch` to avoid exposing a half-finished change. Neon withdrew that argument for two successive `yield*` calls with no observer between them. Delegation alone exposes nothing. Ask which read, nested call or question could actually see the intermediate state. A patch `S → S` is the special case of `Transition<S, void>` with no useful return value.

**Who can install the change?** In this candidate Core keeps transitions over the whole `World` private. Core can spend a charge with a pure transition on the effect's own typed state, for example `update(effectId, spendCharge)`. If the effect vanished, there may be nothing to update. The owning rule decides what remains due. [Optics](#would-optics-solve-the-hp-question) or a partial `zoom` might implement that lookup. There is no case yet for building an optics framework.

## Which effect did the call mean?

We considered one `RuntimeUnit` for everything that outlives a call. But if two sources grant the same option, which use, resource or effect must survive when one source goes away?

Start with the [spell vocabulary](../../../UBIQUITOUS_LANGUAGE.md#spell-ownership-terms). A **Spell Definition** describes the rule. **Spell Access** gives a creature a way to use it. A **Spell Invocation** is this attempt to cast it. It may spend a **resource** and leave a **Spell Effect** after the call returns. The effect can in turn have a **binding to a target**. Each distinction earns its place only where the rule needs it.

**Hypothetical design checks, separate from SRD rulings.** Suppose two grants draw on one pool with one use left. Spending through either exhausts both options. Suppose the resulting effect can outlast the grant. Removing the grant then prevents another use through it while leaving the effect in play. The source of a rule, who owns the changing state and when it ends are separate questions.

| Before a nested response                                                | During the response                                | What the waiting caller must distinguish on return                                                                                           |
| ----------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| The caster concentrates on effect E1. A call still owes cleanup for E1. | E1 ends. The caster starts an identical effect E2. | Clear the Concentration link only if it still points to E1. Clearing it by caster or spell would end E2.                                     |
| Effect E applies to A. A call waits to remove that application.         | E moves to B and back to A.                        | If returning to A creates a new binding, even the pair (E, A) would remove the replacement. Without a change the old removal should succeed. |
| E has one target.                                                       | The target leaves.                                 | A rule that allows a later target can keep E alive with none. A rule that ends E on losing its last target must end it here.                 |

Use one authoritative [Concentration](../../../.references/srd-5.2.1/rules-glossary.md#concentration) relationship. A transfer need not recreate the effect. Give occurrences distinct identities wherever the rule must tell them apart, including a repeated application within one effect. These cases constrain behavior without fixing classes or storage.

### Why did Shield block a different spell with the same mechanics?

[Shield](../../../.references/srd-5.2.1/spells.md#L4909-L4915) names Magic Missile twice. Being targeted by Magic Missile can open a Reaction. Once Shield is active, the target takes no damage from that spell until the start of its next turn. Both decisions need to know which **Spell Definition** the [author referenced](../../../packages/surface/content/shield.dhall#L29).

The [production investigation](https://github.com/dearlordylord/5e-quint/issues/1810) on `7fc59f8a472d` gave two casters Magic Missile (A) and a synthetic spell (B) with identical mechanics. Treating B as a distinct definition was a test premise. Shield named A. Each row starts with a fresh target at 30 HP and AC 10. Each cast sends three darts at that target, rolling three ones for 6 damage.

| Casts before the target's next turn                     | Production reducer                                           | In-memory trial preserving the reference    |
| ------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------- |
| B alone                                                 | Shield offered. Accepting spent the Reaction and left 30 HP. | No Shield offer. Reaction available, 24 HP. |
| Accept Shield against A, then the second caster casts B | 30 HP, AC 15                                                 | 24 HP, AC 15                                |
| Accept Shield against A, then the second caster casts A | 30 HP, AC 15                                                 | 30 HP, AC 15                                |

The [profile](../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/triggered-armor-defense.ts#L776) reduces the named protection to a flag. Both spells use the same damage procedure. Comparing their full mechanics would also merge them. The trial carried a definition key into the [Reaction offer](../../../packages/battle-runtime/src/battle-reducer/triggered-armor-defense-reaction.ts#L23) and [damage check](../../../packages/battle-runtime/src/battle-reducer/spells-damage-fills.ts#L2820). Removing either comparison independently reproduced the corresponding failure. Redirecting both authored references to B reversed which spell qualified.

This evidence concerns what survives admission. It leaves open when to resolve the reference and whether other rules need the same representation. The trial used battle fixtures and patched modules in memory. Restoring an active Shield between casts would test whether the distinction survives persistence. Neither restoration nor Quint MBT or MCP was exercised here.

The [admission controls](authoring.md#what-does-shield-need-from-admission) distinguish missing, renamed and wrong-role sources. Compare [Cunning Strike](authoring.md#when-does-search-stop-helping), where a particular contribution pays, with [Bane](verification.md#why-can-bane-return-after-concentration-ends), where the lifetime of one casting matters.

## When can a rule intervene?

A **Fact** records what happened. A **Window** supplies the explicit context for a possible response. An [Opportunity Attack](../../../.references/srd-5.2.1/rules-glossary.md#opportunity-attacks) occurs just before the creature leaves reach. Waiting for a fact that it left would already be too late. By contrast, the [readied lever](README.md#when-does-a-readied-action-run) waits for the scout to finish the triggering step.

A damage transition can return the loss once. The procedure can use that result both to record the loss and to calculate healing. Neither use applies the damage again. [When the table learns of the loss](README.md#when-can-the-table-see-an-event) is a separate choice. Nothing here requires a global event bus or access to the whole history.

## What happens together?

Let the domain operation express multiplicity. For example, `applyDamage` could take several recipients in one call. A loop of single-target calls would silently choose an order if the first target's response could change the second target's protection.

Suppose A protects B while concentrating. Both face damage. A fails a save that ends the protection. These are possible semantics for a synthetic rule.

| Decision                                             | Consequence                                                                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Finish A's damage and responses before considering B | B has lost protection when its damage is calculated.                                                              |
| Read defenses for both at the start                  | B's calculation keeps the protection even if A resolves first.                                                    |
| Apply both losses as a group                         | Neither target can respond between the two losses. Which defenses were used still depends on when they were read. |

A single atomic commit can publish any of these outcomes. It cannot establish simultaneity. Specify separately when to read, which changes belong together and when consequences run. Who goes first, or who chooses, remains a question for the applicable rules. [Ordering the effects of one hit](#who-orders-the-effects-of-one-hit) answers a narrower question.

### Can Fireball end a defense before it protects the next target?

[Fireball](../../../.references/srd-5.2.1/spells.md#L2431-L2441) calls for a Dexterity save from each creature. [Roll damage once](../../../.references/srd-5.2.1/playing-the-game.md#L1170) for the blast. The [Simultaneous Effects rule](../../../.references/srd-5.2.1/rules-glossary.md#L1297) lets the person whose turn it is order events that happen together. It leaves a prior question open. Does each target's damage include a fresh check of its defenses? Choosing an order during play and choosing a reading of the rules are different decisions.

**Worked predictions, not play results.** A protects B from Fire with [Protection from Energy](../../../.references/srd-5.2.1/spells.md#L4425-L4434). A third creature casts Fireball on its turn. Both targets fail their saves and survive. The roll is 28. A takes 28 and fails the [Concentration save](../../../.references/srd-5.2.1/rules-glossary.md#L457) against DC 14. B has no other defense. [Resistance](../../../.references/srd-5.2.1/rules-glossary.md#L1212) halves 28 to 14.

| When does Core check B's Resistance? | A takes damage first                  | B takes damage first                     |
| ------------------------------------ | ------------------------------------- | ---------------------------------------- |
| When each target takes damage        | B takes 28. A has lost Concentration. | B takes 14. A loses Concentration later. |
| Before either target takes damage    | B takes 14. The earlier check stands. | B takes 14. The earlier check stands.    |

Resolving A first distinguishes the readings. Resolving B first checks that both preserve an active defense. Two further choices survive either reading.

- **When does B's damage also hurt A?** Replace the protection with [Warding Bond](../../../.references/srd-5.2.1/spells.md#L5871-L5882). A has 20 HP and stays within 60 feet of B. Both still fail. If B goes first, B takes 14. A takes 14 through the bond and has 6 HP left before the blast hits A. If A goes first, A drops to 0 and the bond ends. A fresh check gives B 28. An earlier check gives B 14, but did it also commit A to taking 14? Look for a second damage event on A. Final HP would be 0 either way.
- **Does this depend on an area?** [Magic Missile](../../../.references/srd-5.2.1/spells.md#L3655) makes the same question possible outside an area. Its darts explicitly strike together. Give A 4 HP, aim one dart at A and two at B, each dealing 4. If A takes damage first, B takes 8 on fresh checks or 4 with the earlier protection. This comparison leaves open whether to order individual darts or recipients.
- **When can C interrupt?** Return to Protection from Energy. This time A casts Fireball from outside the blast. B and enemy C fail. C takes damage first, survives, sees A within 60 feet and can spend a Reaction and slot on [Hellish Rebuke](../../../.references/srd-5.2.1/spells.md#L3129-L3134). A takes damage and loses Concentration. With fresh checks, B takes 28 if C responds before B takes damage, or 14 if C responds after both losses. [Reactions follow their trigger immediately](../../../.references/srd-5.2.1/playing-the-game.md#L697). The disputed point is when the trigger completes. The [trial's spell path](https://github.com/dearlordylord/5e-quint/blob/0be7c8e7dcd704c39285afa16798ebb6dad264db/packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts#L2009-L2112) collects the damage results before opening responses.

**Design consequence.** Keep the rule's timing visible in the [shared procedure](#who-orders-damage-to-several-creatures). Runtime must preserve accepted answers and apply each consequence once to current HP. Remembering a defense never licenses restoring an old creature record. The [Bless comparison](#who-orders-damage-to-several-creatures) tests sequential saves. It does not establish either Rebuke timing or the alternative defense reading.

A table setting with a default remains a proposal. First ask whether a second reading can change only the relevant rule without changing unrelated callers. Compare the same rolls and both orders in Quint against Runtime. Save at A's Concentration question and reload before answering. If B went first, its damage must occur only once. If A went first, the same failed save must lead to the predicted damage for B. Check the next question, each damage source and the Reaction cost. Separately, always asking for order avoids missing a dependency the engine cannot see, at the cost of more questions. Neither experiment requires a general settings system.

### Must the caster choose every Scorching Ray target up front?

[Scorching Ray](../../../.references/srd-5.2.1/spells.md#L4711-L4720) calls for an attack per ray. [Each attack starts with target choice](../../../.references/srd-5.2.1/playing-the-game.md#L1021-L1025). The [Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sae/sage-advice-compendium#SpellAttacks) explicitly allows choosing the next target after resolving the previous attack. Declaring all targets first is optional. The project uses [SRD 5.2.1 as its authority](../../../ARCHITECTURE.md#reading-and-formalizing-rules). Sage Advice is evidence for reconsidering the local choice. Instantaneous duration alone cannot group attacks like simultaneous darts.

[Project ruling A180](../../assumptions/spells-items-weapons-and-classes.md#a180-a-ray-aimed-at-a-familiar-that-is-gone-is-lost) and the [target prompt](../../../packages/battle-runtime/src/battle-reducer/spells-resolve-attack-sequence.ts#L581-L590) require all targets first. If the first ray makes a familiar disappear, a later ray already aimed at it is lost. Could the caster instead leave that ray unassigned and then choose a surviving enemy? Check that question after a restore as well. Review [A190](../../assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points) for an interrupted caster and [A193](../../assumptions/spells-items-weapons-and-classes.md#a193-repelling-blast-pushes-at-the-hit-before-the-beams-damage) for a displaced target before revising A180. Track the production discrepancy in [#1790](https://github.com/dearlordylord/5e-quint/issues/1790). This comparison of text and code changes no ruling.

## Can the trial run with published data?

A new relationship can itself be a new mechanic. Suppose a Unit lets you forgo Advantage now, then forces a save only on a hit and knocks the target Prone only on failure. Having constructs for Advantage, saves and Prone does not establish that Surface can bind that earlier choice to this attack. Check the whole sequence with the published record.

The Brutal Strike probes illustrate both limits. Both interpreters could push a target 10 feet after changing a parameter. The [Surface decoder](../../../packages/surface/src/surface/schema-nonspell.ts) required 15. The synthetic test bypassed that rejection. It showed what the interpreters could vary, without establishing that an author could publish the variation.

We set aside a TypeScript Content Mapper for Dhall. Editor support for a typed import could help authors, but publication already evaluates Dhall functions and imports. We would still have to interpret data loaded after the application was built. Revisit a mapper for an editing problem.

## Which direction does a rule extend?

| Question                                                        | Test                                                                        | What would fail?                                                                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Vertical — can one procedure call another?                      | [Ray → Shield → Counterspell → Counterspell](README.md#nested-counterspell) | A caller needs to know where a nested call paused or how to resume it.                        |
| Horizontal — how do independent rules affect one event?         | Brutal Strike, Topple and a Reaction on the same attack                     | Adding Topple requires editing Brutal Strike, or each contribution applies damage separately. |
| Surface expressiveness — can the author describe the variation? | Change the push distance                                                    | The interpreter can execute it but the language refuses it.                                   |

Battle is one context. A character can [perform the Find Familiar ritual](../../../packages/character-sheet-runtime/src/find-familiar-ritual.ts) before [entering battle with a companion](../../../packages/battle-runtime/src/companion-lifecycle.ts). [Find Familiar](../../../packages/surface/content/find_familiar.dhall) supplies a way to deliver a touch spell when the familiar is within 100 feet of the caster and can spend its Reaction. A healing spell should need no knowledge of familiars.

How does casting find that option? We considered querying current state, registering active rules when their sources appear, and assembling a character's rules in advance. A separate registry can drift from the world. A fixed list can miss another creature's ability or a change during the call. One hypothesis is to use a query to find the rules that apply now and let Core order and combine them. An event bus alone leaves ordering, conflicts and return values unspecified. Which contributions survive a change of state matters too. [Holy Aura](README.md#what-changes-during-one-call) can leave a save due after the aura ends.

One tentative distinction in Core calls a pure input to a calculation a `Contribution` and a procedure that can run in a [Window](#when-can-a-rule-intervene) an `Intervention`. We still need to test whether the distinction helps and whether ordinary actions and interventions can share a representation.

### Shield and Bardic Inspiration

Use this as a **width benchmark** for any proposed attack procedure. Two independently defined rules affect one roll. Can the second rule become eligible because the first changed the world?

The [attack rule](../../../.references/srd-5.2.1/playing-the-game.md#attack-rolls) compares the total with AC. [Shield](../../../.references/srd-5.2.1/spells.md#shield) adds 5 AC against the triggering attack. [Bardic Inspiration](../../../.references/srd-5.2.1/classes.md#level-1-bardic-inspiration) lets the roller add a die on failure. The SRD leaves their relative timing open. [Project ruling A70](../../assumptions/rolls-hits-and-reactions.md#a70-a-die-added-to-a-missed-attack-roll-or-failed-ability-check-answers-the-result-as-it-stands) evaluates failure after the Reaction.

In the [production case](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/action-after-reaction.test.ts#L738-L762), the attacker has an unused Inspiration die and the defender can cast Shield with a slot. Use an ordinary longsword roll totaling 14 against AC 10. Keep the same d20 throughout. The following branches give the expected decisions.

| Defender's choice                                    | Current result  | Attacker's next choice and cost                                          |
| ---------------------------------------------------- | --------------- | ------------------------------------------------------------------------ |
| Decline Shield                                       | 14 hits AC 10   | Roll damage. Keep Inspiration. The defender keeps the slot and Reaction. |
| Cast Shield, spending slot and Reaction              | 14 misses AC 15 | Decline Inspiration and keep the die. The attack misses.                 |
| Same Shield, attacker rolls 1 on the Inspiration die | 15 hits AC 15   | Spend the die and roll damage. Shield remains active.                    |

As a control, start at 15. Shield raises AC to 15 and the roll still hits. Offering Inspiration here is an error. [Production settlement](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/attack-main.ts#L1510-L1556) passes a current miss test to the [after-roll procedure](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-reducer/attack-roll-after-roll-decisions.ts#L74-L94). Neither rule has to name the other. A procedure that simply returns “miss” after Shield loses a legal choice. The [experimental assertion](https://github.com/dearlordylord/5e-quint/blob/5509772864/packages/battle-runtime/src/action-after-reaction.test.ts#L1147-L1173) checks the new offer before damage and consumption of the die. It does not establish every branch in the table.

The BEDR investigators reported a production control with [Barkskin](../../../.references/srd-5.2.1/spells.md#barkskin). It kept effective AC at 17 despite the new +5 effect. The slot and Reaction were spent. Total 18 still hit and Runtime asked for damage without offering Inspiration. [A66](../../assumptions/space-sight-movement-and-areas.md#a66-cover-adds-after-an-ac-floor) places the creature's bonuses before the floor. Compare the [Lean controls without Shield](verification.md#can-an-attack-work-without-shield).

## Who orders the effects of one hit?

Consider a weapon hit with Topple and extra damage from Brutal Strike. Under [project ruling A88](../../assumptions/rolls-hits-and-reactions.md#a88-the-turns-creature-orders-the-uses-at-an-attacks-outcome-point-and-each-is-decided-when-its-turn-comes) the Outcome Point fixes the offers. The creature whose turn it is orders simultaneous items. Each owner decides when their item comes up, using the current state. Brutal Strike's extra die belongs to the damage step.

[Project ruling A90](../../assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step) gives two expected paths when the relevant Reactions are available.

- **Topple first.** Resolve the save. On failure, resolve any Reaction to that failure before rolling the combined damage.
- **Damage first.** Resolve any Reaction to the combined damage before deciding on Topple. Skip Topple if its owner or target has died.

The early probes supported only one feature. [Finding eligible contributions](README.md#can-we-reuse-the-first-hits-bonus) alone cannot decide the order.

### Which choices belong to this hit?

Start with the published data. Sketch the shared Core calls for each attack and list the questions in play order. The [ordered traces](attack-traces.md) work through both examples and the Holy Aura contrast. The declarations alone cannot establish how production resolves either attack.

1. **Brutal Strike and Topple.** Use [Brutal Strike](../../../packages/surface/content/barbarian_brutal_strike.dhall) on an eligible attack with [Topple](../../../packages/surface/content/mastery_topple.dhall). Keep the choice to forgo Advantage with that roll. Try both orders above, including a Reaction to the first step. Count the extra d10 once in the combined damage. If Shield turns the hit into a miss, neither hit effect applies.
2. **Sneak Attack and Cunning Strike.** [Cunning Strike](../../../packages/surface/content/rogue_cunning_strike.dhall) names [Sneak Attack](../../../packages/surface/content/rogue_sneak_attack.dhall) as its damage source. On a qualifying hit against a Medium creature, have the Rogue choose Trip. Remove one Sneak Attack die before the damage roll. After dealing the attack's damage, ask for the [Dexterity save](../../../.references/srd-5.2.1/classes.md#level-5-cunning-strike). Declining Sneak Attack must leave no Trip choice. A later hit must never inherit the earlier choice.

For each step, distinguish the offers fixed at the hit, the choices still open and the consequences already due. Test the difference against [Holy Aura under A102](../../assumptions/rolls-hits-and-reactions.md#a102-holy-auras-blinding-save-happens-whatever-the-hits-damage-does-to-the-spell). A qualifying melee hit obliges the attacker to save even if that hit ends the aura. Running every offer unconditionally would keep a dead target's Topple. Rebuilding everything from active effects would lose the save.

Compare the edits each example requires. Can Core interpret the second example without teaching the first feature about it? If data cannot express when the cost binds or the consequence runs, identify that gap. A generic `Rule<Context, Answer>` could help Core find candidates. It supplies no ordering or lifetime by itself.

## What did the SRD survey add?

An independent reading of [SRD 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf) recorded a review of all 364 pages and examined 39 selected combinations on paper. The page count includes the contents and license. The survey neither enumerated every combination nor ran battles.

It grouped interactions by what the rules do. They can allow or forbid an attempt, bind a choice and cost, change a calculation, replace an outcome or recipient, interrupt or end an action, cause a further effect, defer execution, or maintain and suppress effects over time. One rule can do several of these. The groups give us questions to test without prescribing eight Core operations.

- **Whose values survive?** A [Ring of Spell Storing](../../../.references/srd-5.2.1/magic-items.md#ring-of-spell-storing) lets the wearer cast with the original caster's slot level, DC, attack bonus and spellcasting ability. Keep those values separate from the identity of the person casting now. [Antimagic Field](../../../.references/srd-5.2.1/spells.md#antimagic-field) can suppress an effect while its duration runs down. Existence and current applicability can differ. Neither case requires a new ID for every value. Use the [replacement test](#which-effect-did-the-call-mean) where identity matters.
- **Who takes the damage?** [Bound](../../../.references/srd-5.2.1/monsters-A-Z.md#shield-guardian) transfers half the wearer's damage, rounded up, to the guardian in range. [Warding Bond](../../../.references/srd-5.2.1/spells.md#warding-bond) causes the caster to take damage as well. Neither creates a new attack roll. The survey left open how to combine the transfer with the second recipient's defenses. Do not let iteration order decide the ruling.
- **What did the player learn?** For a spell with no effect on a successful save, an [invalid target](../../../.references/srd-5.2.1/spells.md#targets) can appear to have saved without attempting a save. Preserve what the caster perceives without inventing a save that could trigger another rule.
- **How did the creature get there?** [Spike Growth](../../../packages/surface/content/spike_growth.dhall) specifies damage per 5 feet. Pushing a creature 15 feet through the spikes gives three increments of 2d4 even if the push provokes no Opportunity Attack. Creating the area under a stationary creature gives none. Final positions alone cannot distinguish those paths.

**Design priorities for #1349.** By project request, exclude Wish and combinations that depend on it for now. Weight new behavior by the character level at which it first appears, linearly from 100% at level 1 to 30% at level 20. Score an upgrade separately if it changes how the rule executes. No scale was set for CR or items without an access level. This ranks design work only. Before complicating Core for a rare high-level exception, identify who needs it, how often and whether a later special case would suffice.

## How does a procedure require its arguments?

A single context full of optional fields lets a programmer forget that a hit is indispensable. The alternative under study separates four questions.

| Question                   | Working answer                                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Which occurrence?          | Pass the specific hit to `resolveHit(hit)` or bind it in a restricted scope. Preserve the roll that produced it.                         |
| What can the procedure do? | Require capabilities such as reading HP or asking about visibility. A capability is a way to obtain a value.                             |
| When is a value needed?    | Call the operation or use `yield*` at the point of use. Capture HP at the hit if that is what the rule means. Read again for current HP. |
| Who waits and retries?     | The interpreter keeps the question open. Only an accepted answer returns to the procedure.                                               |

A caller can supply a required argument through a handler. That still leaves a contract to check. In a synthetic test, `ready` needed a resource check, while `dodge` needed an attack hit and sight of the attacker. Both TypeScript encodings rejected placing `both(ready, dodge)` on generic damage.

```ts
// Same combined requirement, two sketches
type WithEffect = Effect.Effect<boolean, never, Battle | CurrentAttackHit>;
type Predicate<Needs> = (needs: Needs) => boolean;
declare function both<A, B>(a: Predicate<A>, b: Predicate<B>): Predicate<A & B>;
```

Effect lists required services in a union. The explicit function takes an object satisfying both requirements. Neither signature identifies **which** hit the caller supplied. With loaded data, TypeScript cannot even see the combination in advance. Both probes checked placement at runtime. Falling damage admitted `ready` alone. Missing or mismatched hits failed before a question or mutation. A matching hit with an unseen attacker was valid input and made the option unavailable.

### Why should the trace be [A, null, B, null, A]?

Read down the rows. Each records the hit visible to the currently running procedure. The spell is unrelated to the outer hit.

```text
Attack A                         A       roll 17
  Spell                          null    can still read the world
    Attack B                     B       roll 19
  Spell continues                null    no access to either hit
Attack A continues               A       roll 17, current HP 7 (was 10)
```

The rolls and HP come from a separate nested-call probe. Effect, generators and combinators all restored 17 after 19. All three initially let an unrelated spell see 17 too. **Inferring minimum requirements does not limit what a child can see.** Even an optional lookup could find A.

In the five-position probe, the explicit version passed only permitted arguments. The Effect version used `Effect.setContext` to give the spell just the world service. Both produced the trace above. Replacing the context protects scope. Checking event identity separately caught passing B where A was expected. A global `currentRoll` or a type named `Hit` alone cannot do both jobs.

### Can the procedure spend the same Reaction twice?

This is a third question. Linear types track exactly one use and affine types at most one. Neither requirement follows from the list of capabilities. A TypeScript probe rejected passing a spent value back to the spending function, yet accepted two aliases of the original ready value. The naive implementation spent both. A runtime check spent a Reaction, rejected a second attempt through an alias, refreshed the resource next turn, then rejected the old handle and accepted a new one. A boolean “available” would have accepted the old handle after refresh. The probe supports checking the current grant at use. It establishes no general static guarantee for TypeScript.

The same mistake surfaced in a [spell payment experiment](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/comparison/original/variants/Commands/payment-reuse.test.ts.fixture). A countered Orb freed its slot. The same caster then declared Shield. A function retained from the Orb could settle the newer reservation as either spent or released because the check only asked whether that caster had a pending spell. Checking immediately after the Orb had missed the bug. The test needed to run the old function **after another declaration**.

The payment operation now closes over a flag that it sets on the first successful settlement. A failed attempt leaves it usable. This protects that function within one execution. A host that can replace a pending claim through another route still needs to check which declaration owns it. In both prototypes the caller owns the check that a particular event permits Shield.

The [TypeScript payment probe](../../../.artifacts/bedr-hapsland/README.md#payment-и-reaction) also checked the two obligations at return: completion settles the reservation, and a technical Retry leaves it open for the corrected answer.

### Which facts belong to a casting?

The cast owns its caster, the spell as chosen and the source of payment. The attack owns the roll. The defender needs the ways they can cast Shield **now**. Passing the attack’s caster to the payment check happens to work on a self-hit. It fails when [the spell that owes a slot is Grease](migration.md#which-cast-owns-the-slot) and someone else made the attack.

In the [working example](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/defense.ts.fixture), the defense question lists the level and payment of each eligible casting. An answer selects an offered procedure. The [declaration](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/battle.ts.fixture#L51-L96) verifies that binding on the actor, checks resources and spends the Action or Reaction. Only the slotted path reserves the turn’s allowance. The same settlement operation must then use the chosen payment against the world the child returned. Giving the caller another choice of caster or payment at settlement would let it change the declaration.

**How much can types prevent?** The [Commands probe](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/comparison/original/variants/Commands/payment.types.ts.fixture) rejected a creature ID in place of a procedure reference and a technical refusal in place of a game outcome. TypeScript still accepted a variable carrying a different caster and extra fields, and two settlements through the same handle. The operation must check the caster and prevent reuse. A lens can focus a state change on a resource pool. It cannot establish who owns an outstanding cast.

The [State and Commands implementations](https://github.com/dearlordylord/5e-quint/tree/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/comparison) both used generators for questions. A bound operation can read the current immutable state and install its successor privately. A handler can do that too, with the proposed change available as typed data before execution. Keep that option open if another rule needs to inspect a proposal. Recording what happened afterward cannot let that rule intervene. The [comparison of four ways to change state](README.md#how-should-we-compare-ways-to-change-the-world) gives the costs of each choice.

### Can several rules share a visibility answer?

Three rules might ask whether the defender sees the attacker. Asking three times exposes traversal order to the table. Caching by creature pair forever can reuse a stale answer after a Reaction. Neon proposed sharing observations within an event. We still need to specify when an observation expires and when the table must supply a new one. Compare two consumers with and without a visibility change between them.

## What did Effect and the generator actually buy?

Effect.ts (the Effect library for TypeScript) entered the discussion as an example of **interpreting yields**. The following sketches show where the same request goes.

```ts
// Effect.gen — the supplied service returns an Effect
const input = yield * Input;
const answer = yield * input.ask(question);

// Generator — the driver interprets a typed request
const answer = yield * ask(question);
```

In the live three-ray probes both approaches reached the third Shield question with 8 + 6 damage committed. In the Effect adapter, submitting `123` failed for the submitter and kept the fiber waiting. Accepting Shield then raised AC to 20 and left damage at 14. Sending failure into the fiber instead would end the computation. The custom ray driver reported a handler error for a bad answer and kept the generator waiting. A replacement handler then answered the same question. The later Brutal Strike driver distinguished waiting, invalid and done. Declining Shield is a valid game choice in either design.

The Brutal Strike probes also isolated the feature. The shared attack checked AC again after Shield and combined base and extra damage into one event on a hit. In both, 17 hit AC 15 and missed AC 20 after Shield. Declining Shield produced one damage event for 10 from rolls of 6 and 4. Two events would have left the same HP but given responders two separate triggers. Correcting an invalid effect choice did not repeat the damage. Both had room for only one feature hook. The generator used one extra damage amount of the same type, while the Effect probe had a list of typed contributions. These were implementation choices. Neither probe established ordering with Topple or recovery in a new process.

The study identified tinyeffect as a precedent for typed requests and nested handlers, and typed-redux-saga for typed results through `yield*`. Neither was tested as a replacement.

The preference after the probes was to borrow Effect's typed operations and try small helpers first. Effect remains a candidate if service management, failure handling or cancellation earns its cost. Effect Workflow's durable steps address a separate persistence question. A suspended fiber or generator in memory supplies no restart evidence. The analogy with algebraic effects is useful for separating a request from its handler. Whether handlers need control beyond ordinary calls remains open.

## Which branches can we inspect before play?

A first loaded-rule interpreter walked the data twice, once to compute `requiresHit` and again to execute it. The two definitions could disagree. A second probe prepared each leaf once. Its selector requested capabilities and returned exactly what the test could use. For example, `hpBelow(10)` selected a hit and an HP reader, then deferred calling the reader on the hit's target.

```text
Synthetic rule
  if critical then (target HP < 10 and target visible) else false
```

| Stage or input                                | External reads | Result                                  |
| --------------------------------------------- | -------------- | --------------------------------------- |
| Prepare all branches                          | None           | Require hit, HP reader and sight reader |
| Missing sight reader, even on an ordinary hit | None           | Reject placement                        |
| Ordinary hit with all capabilities            | None           | False                                   |
| Critical hit, 14 HP                           | HP             | False                                   |
| Same prepared test, now 6 HP and visible      | HP, then sight | True                                    |

Unknown visibility is ordinary during play. Missing the means to learn it is a placement error in this design. An earlier projection accepted a widened key type and crashed when it called an absent reader. Returning the actual selected values caught the missing field in the narrower test. A selector can still call a service too early or capture one from outside.

- **Applicative** composition can combine independently described requirements before execution. It does not by itself specify short-circuiting.
- **Selective applicative** composition can describe both branches up front and execute only the branch the condition selects. The probe illustrates that behavior with ordinary conditionals.
- **Monadic** sequencing lets a result determine the next computation. The next target of a leaping orb depends on the previous attack. An arbitrary TypeScript continuation need not expose every future request for inspection.

Use static inspection where placement needs it. The study found no need yet for a complete catalog of possible reads or a universal execution tree.

### Would optics solve the HP question?

A getter can project HP from a supplied record. An affine fold can select zero or one matching record. A lens also supports replacement, a prism focuses on a variant, and a traversal can visit several values. These optics may simplify pure projections. They assume the data is available. None decides whether to read HP on an ordinary hit, obtains a table observation, or grants authority to change HP. Giving every procedure a lens into a common battle root would also assume that every fact lives there.

## Is Surface already a DAG?

[Chromatic Orb](../../../packages/surface/content/chromatic_orb.dhall) puts the damage-type choice under `onHit`. The caster chooses **before** the attack. A leap uses `same_choice_as` to refer to that choice. Moving it to a preliminary phase would run into the [single-phase admission check](../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/chained-spell-attack-damage.ts).

| Construct                                                                                                    | When to choose                     | How long the choice lasts     |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------- | ----------------------------- |
| Chromatic Orb, `hole(choice)`                                                                                | Before the first attack            | This casting, including leaps |
| [Conjure Minor Elementals](../../../packages/surface/content/conjure_minor_elementals.dhall), `hole(choice)` | When making each qualifying attack | That attack                   |

Dhall can share expressions. Published JSON is a tree with named references. The Trace interpreter makes a directed graph for inspection and inventory. Its relations can include cycles. It [renders the reference as a label](../../../packages/surface/src/interpreter/tracer-rule-labels.ts) where an analysis of dependencies would want an edge.

Recovering the reference as an edge would improve Trace without changing the Dhall. The probe rejected references to a missing choice, a target instead of a damage type, or the wrong event before asking the table anything.

Requiring the producer to be an ancestor would exclude Orb. Its hit and repeat descriptions are siblings. A directed acyclic graph (DAG) could connect a consumer to its producer. An edge alone cannot say whether the producer ran on this branch, which version of the world to read or which invocation owns the value. Repeated attacks can instantiate the same description several times. Trace and execution have different purposes. We found no recorded reason they must independently decode the same relationship.

### Which orb can leap?

A scripted probe used the published level-one Orb description from `baca2197f` twice. Both invocations had the same authored hole names. The outer chose fire, the inner chose cold. With doubles in both rolls and eligible targets the damage types were **fire → cold → cold → fire**. A shared lookup by hole name gave the outer leap cold.

| Outer d8s | Inner d8s | Expected and observed leap |
| --------- | --------- | -------------------------- |
| 1, 2, 3   | 4, 4, 5   | Inner only, cold           |
| 2, 2, 3   | 4, 5, 6   | Outer only, fire           |

A scripted Shield miss retained the choice and produced neither damage nor a leap question. This checked local binding with scripted attacks. It did not execute Shield or restore a battle.

Neon suggested returning attack-stage results. A fixed record risks teaching the attack procedure every spell's needs. Try a **polymorphic result** instead.

```ts
declare function resolveAttack<T>(
  attack: Attack,
  onHit: (hit: Hit) => Program<T>,
): Program<Miss | HitResult<T>>;
```

The shared procedure decides whether the hit stands. On a hit it calls the supplied consequence and returns its value. For Orb the caller keeps its chosen type locally and receives its own damage dice as `T`. It checks for doubles, remaining leaps and eligible new targets. The attack never has to recognize Orb. This signature is a proposal.

### Where should we resume?

The [linked experiment](README.md#what-survives-the-leap-to-f) kept the Orb choice in the casting and asked for Elementals on each qualifying hit. The interpreters supplied those scopes explicitly. A common representation for Trace and execution remains an option if both need to recover the same relationship.

For the earlier Surface comparison, use the [two attacks](#which-choices-belong-to-this-hit). The [survey cases](#what-did-the-srd-survey-add) provide independent checks on what has to survive a call. [Production migration](migration.md#current-frontier) remains paused. For the current execution comparison, start with [Ray and a readied weapon](migration.md#what-can-a-readied-weapon-borrow-from-ray). The scratch probes described here ran outside the repository. Their results cover the examples shown here.

## What can the attack author publish today?

The prediction was that the four published records identify the participants and mechanics, while runtime still owns part of how they connect. A second record with an alternate identity tests whether admission recognizes mechanics. A changed source reference tests whether Surface can express the same relationship for that second Unit. A wrong caller tests whether merely being decoded lets the mechanic enter an unrelated procedure.

| Relationship                                  | Declaration and current interpretation                                                                                                                                                                                                                                                                                                                                                                                   | Publication or reuse boundary                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Forgo Advantage and reward this hit           | [Brutal Strike](../../../packages/surface/content/barbarian_brutal_strike.dhall) names its Reckless prerequisite, attack filter, extra die and effect options. [The attack-roll procedure](../../../packages/battle-runtime/src/battle-reducer/brutal-strike-attack-roll.ts) offers the choice before the roll and checks the actor, attack and once-per-turn use. The choice must remain with the attack across Shield. | The fixed [Brutal Strike schema](../../../packages/surface/src/surface/schema-nonspell.ts#L1988) rejects another prerequisite or push distance even with the same phase relationship.                                                                                                                                                                        |
| Attack hit offers a save with this weapon     | [Topple](../../../packages/surface/content/mastery_topple.dhall) uses the on-hit record with save and Prone effect. [Mastery admission](../../../packages/battle-runtime/src/procedure-admission/weapon-mastery.ts#L188) selects the shape and projects its trigger. A88 and A90 supply the order and Reaction timing.                                                                                                   | A second Unit with a synthetic identity passes decoding and admits the same mechanic. An invalid save DC is refused at admission. The [attack tests](../../../packages/battle-runtime/src/battle-runtime-weapon-mastery.test.ts#L1740) also exercise missing ownership, wrong weapon and misses.                                                             |
| Hit offers a contribution with its own budget | [Sneak Attack](../../../packages/surface/content/rogue_sneak_attack.dhall) publishes weapon and qualifying-roll conditions, same-as-attack damage, and scaling. The [Cunning Strike procedure](../../../packages/battle-runtime/src/battle-reducer/cunning-strike.ts#L353) identifies the selected contribution by procedure reference when checking payment.                                                            | A hit alone cannot give the choice to an ineligible attack. A second source record cannot be named in the published Cunning Strike trigger under the current schema.                                                                                                                                                                                         |
| Buy a consequence from that contribution      | [Cunning Strike](../../../packages/surface/content/rogue_cunning_strike.dhall) names the Sneak Attack source, option costs and effects. The [before-roll payment](../../../packages/battle-runtime/src/battle-reducer/cunning-strike.ts#L526) removes dice only from that source. The [after-damage procedure](../../../packages/battle-runtime/src/battle-reducer/cunning-strike.ts#L445) applies the choice.           | The [decoder](../../../packages/surface/src/surface/schema-nonspell.ts#L1882) fixes the source, options and costs. The before-roll cost and after-damage consequence are interpreted as a family, without a reusable declaration connecting arbitrary contributions and consequences. Follow-up Cleave and Horde Breaker attacks explicitly omit this offer. |

[Chromatic Orb](../../../packages/surface/content/chromatic_orb.dhall) and [Conjure Minor Elementals](../../../packages/surface/content/conjure_minor_elementals.dhall) both use the Surface damage-type choice. Orb's single cast-bound choice must be offered before the first attack. Its leap refers back to that choice and uses Orb's own dice. Elementals asks separately for each qualifying attack. A reference to the same choice only carries the desired scope if its interpreter knows where the choice lives. The [chained spell profile](../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/chained-spell-attack-damage.ts) admits Orb's specific phase and reference shape. A graph by itself would give neither this scope nor Cunning Strike's payment timing.

On `8cfa1732f9`, 198 Surface assertions passed across [the published nonspell schema check](../../../packages/surface/src/surface/nonspell-schema-type-owner.test.ts) and [catalog checks](../../../packages/surface/src/surface/unit-catalog.test.ts). The 37 [mastery admission checks](../../../packages/battle-runtime/src/procedure-admission/weapon-mastery.test.ts) passed, including decoded renamed Topple and rejected malformed Topple. The 349 focused runtime tests selected for [item 1](attack-traces.md) passed, including the ineligible Topple cases. These checks use the published catalog and its decoder. They do not republish a changed Dhall file or establish that a new cost relationship can be authored.

For the Core trial, use the shared interpretation where it exists and label any relationship supplied by the trial. A successful synthetic variation would test Core alone. Fix the missing publication relationship only if an executable comparison shows that the current one blocks a useful extension.
