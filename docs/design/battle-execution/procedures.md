# What must a Core procedure know?

[Return to the design session](README.md#resume-the-design-session)

Suppose we add a source of damage. Whoever implements it should be able to call the shared damage procedure without anticipating every defender's need for a visibility check. Conversely, a rule that needs an attack hit must have a way to require one. A fall can deal damage without any attack.

The goal of [#1349](https://github.com/dearlordylord/5e-quint/issues/1349) is to isolate those responsibilities even in uninterrupted play. A restart is a demanding [test of that separation](README.md#what-a-restart-must-preserve). Choosing a save format first left us without a way to judge the code a developer would have to write.

## Who authors content?

**Content authorship means writing a Unit in Dhall.** We had used “author” for three different jobs. Ask which edit a new Unit requires.

| Edit                       | Who needs to know what?                                                                                                                                                                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Author content          | The author describes this Unit using existing Surface constructs. A shared [Dhall function](../../../packages/surface/content/_potion_of_healing.dhall) computes the mechanics for a [Greater potion](../../../packages/surface/content/magic_item_potion_of_healing_greater.dhall) from parameters at publication. |
| B. Extend Surface          | A developer defines what new data means and where it is valid. A choice that requires an attack hit should be impossible to place on arbitrary damage through that construct.                                                                                                                                       |
| C. Interpret the construct | A developer gives it behavior using shared procedures. Core determines attack order. The interpreter supplies the consequences described by the Unit.                                                                                                                                                               |

**The design target is A alone when B and C already cover the rule.** The project can study purchased material while designing Surface. Users should be able to supply their own copies without the source code naming those licensed Units. This motivates reuse even for content the designers have already seen. A new mechanic can still require a PR. An expressive language also has to exclude combinations the runtime cannot honor.

A new relationship can itself be a new mechanic. Suppose a Unit lets you forgo Advantage now, then forces a save only on a hit and knocks the target Prone only on failure. Having constructs for Advantage, saves and Prone does not establish that Surface can bind that earlier choice to this attack. Check the whole sequence before promising a Dhall-only edit.

The Brutal Strike probes illustrate both limits. Both interpreters could push a target 10 feet after changing a parameter. The [Surface decoder](../../../packages/surface/src/surface/schema-nonspell.ts) required 15. The synthetic test bypassed that rejection. It showed what the interpreters could vary, without establishing that an author could publish the variation.

We set aside a TypeScript Content Mapper for Dhall. Editor support for a typed import could help authors, but publication already evaluates Dhall functions and imports. We would still have to interpret data loaded after the application was built. Revisit a mapper for an editing problem.

## Which direction does a rule extend?

| Question                                                        | Test                                                                        | What would fail?                                                                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Vertical — can one procedure call another?                      | [Ray → Shield → Counterspell → Counterspell](README.md#nested-counterspell) | A caller needs to know where a nested call paused or how to resume it.                        |
| Horizontal — how do independent rules affect one event?         | Brutal Strike, Topple and a Reaction on the same attack                     | Adding Topple requires editing Brutal Strike, or each contribution applies damage separately. |
| Surface expressiveness — can the author describe the variation? | Change the push distance                                                    | The interpreter can execute it but the language refuses it.                                   |

Battle is one context. A character can [perform the Find Familiar ritual](../../../packages/character-sheet-runtime/src/find-familiar-ritual.ts) before [entering battle with a companion](../../../packages/battle-runtime/src/companion-lifecycle.ts). [Find Familiar](../../../packages/surface/content/find_familiar.dhall) supplies a way to deliver a touch spell when the familiar is within 100 feet of the caster and can spend its Reaction. A healing spell should need no knowledge of familiars.

How does casting find that option? We considered querying current state, registering active rules when their sources appear, and assembling a character's rules in advance. A separate registry can drift from the world. A fixed list can miss another creature's ability or a change during the call. The working proposal is to query active contributions by kind and let Core order and combine them. An event bus alone leaves ordering, conflicts and return values unspecified. Which contributions survive a change of state matters too. [Holy Aura](README.md#what-changes-during-one-call) can leave a save due after the aura ends.

## Who orders the effects of one hit?

Consider a weapon hit with Topple and extra damage from Brutal Strike. Under [project ruling A88](../../assumptions/rolls-hits-and-reactions.md#a88-the-turns-creature-orders-the-uses-at-an-attacks-outcome-point-and-each-is-decided-when-its-turn-comes) the Outcome Point fixes the offers. The creature whose turn it is orders simultaneous items. Each owner decides when their item comes up, using the current state. Brutal Strike's extra die belongs to the damage step.

[Project ruling A90](../../assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step) gives two expected paths when the relevant Reactions are available.

- **Topple first.** Resolve the save. On failure, resolve any Reaction to that failure before rolling the combined damage.
- **Damage first.** Resolve any Reaction to the combined damage before deciding on Topple. Skip Topple if its owner or target has died.

The early probes supported only one feature. A useful test of the next design is whether these orders work without either feature knowing about the other. [Finding eligible contributions](README.md#can-we-reuse-the-first-hits-bonus) alone cannot decide the order.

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

The [current Core review](README.md#which-world-should-a-heal-use) asks how a procedure changes the world before returning. [Production migration](migration.md#current-frontier) remains paused. The scratch probes described here ran outside the repository. Their results cover the examples shown here.
