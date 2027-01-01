<!-- Before editing any BEDR document, follow AGENTS.md in this directory and read the linked design rationale methodology. -->

# How does an action continue after a Reaction?

## Resume the design session

[Issue #1349](https://github.com/dearlordylord/5e-quint/issues/1349) began with Reactions. A creature could obey Command, finish moving and then have the engine reject its end-of-turn save. Nobody had closed the game. The procedure needed to know too much about where to resume.

**What must the author of the next rule know and change?** Define [what the rule supplies and what Core guarantees](procedures.md#who-writes-the-next-rule-and-who-makes-it-work-with-the-others). Core should call other procedures in play order without reconstructing payments or pauses. Runtime should return the result to the right caller without learning the rules of Reactions.

**Production currently runs native procedures.** The [universal rule language](procedures.md#why-stop-building-a-universal-rule-language) made some rules easy to execute but left many impossible to write. The first [shared damage ordering procedure](procedures.md#who-orders-damage-to-several-creatures) corrected three fights and failed two original criteria. Neither result decides how far shared attacks can go.

**Start with the rules.** Establish [what counts as the same battle state](#when-are-two-battle-states-the-same). Compare execution with production by default. Label comparisons between experiments explicitly.

**Next design question.** [How much of the engine should change?](ROADMAP.md#how-much-of-the-engine-should-change) A larger redesign remains a research priority. Compare it with the smallest correct native change on a call where a rule still has a decision to make after another procedure returns. Check [what changes for the next author](#what-makes-a-good-design) and whether [Shield can still open Bardic Inspiration](procedures.md#shield-and-bardic-inspiration). A [short experiment](ROADMAP.md#how-much-evidence-does-a-research-question-need) can answer a design question before anyone proposes shipping code.

**Where the comparison stopped.** [Command and Dissonant Whispers](migration.md#why-did-whispers-reject-the-spike-growth-roll) shared a return from movement. The prototype removed a special continuation. In a [synthetic pair of calls](migration.md#can-the-parent-immediately-call-again), both children now accept answers live and after restoration, but the parent's end-of-turn question repeats. [The native alternative](migration.md#what-would-a-fair-native-comparison-cost) already separates parent and child answers in storage. Can it finish Whispers by using that distinction during validation? Compare the cost on the same game before crediting either design. Scaling remains open.

Two related investigations constrain that comparison. [Lean's Bane example](verification.md#why-can-bane-return-after-concentration-ends) shows when the returning procedure has already lost a fact it needs. [Shield and Echo](authoring.md) ask which relationships a programmer can supply in content. Neither selects a replacement engine.

A separate open check concerns [two readied attacks](migration.md#can-a-second-readied-attack-start-while-the-first-waits). [Ray and a weapon](migration.md#what-can-a-readied-weapon-borrow-from-ray) shared the hit decision across Shield. Two attacks using the same weapon implementation also returned in order. Can a different implementation take the second attack without changing Runtime or bypassing a waiting caller? [Move](migration.md#can-a-selected-move-silently-change-implementation) shows why correct damage can hide that mistake. [Two Rays after restart](recovery.md#what-did-two-rays-prove-about-replay) show what nested calls already preserve.

Before continuing, read the [project architecture](../../../ARCHITECTURE.md) and use the [context map](../../../CONTEXT-MAP.md) to check which decisions already govern the examples below.

The [roadmap](ROADMAP.md) separates the current comparison from earlier experiments. [Queries, transitions and procedures](procedures.md#what-can-a-procedure-read-or-change) remain a candidate vocabulary for Core developers. The public interface can change without a compatibility path. [ADR 0011](../../adr/0011-battle-procedures-and-recovery.md) remains proposed.

### What we agreed to require

These constraints guide the design session. [ADR 0009](../../adr/0009-battle-continuation-checkpoints-and-frontiers.md) and [ADR 0010](../../adr/0010-battle-pending-procedures-derive-from-execution-requests.md) still govern the current engine.

- Core decides when to read facts, apply consequences and offer Reactions.
- Grow the vocabulary as we find rules that need it. A local query or combinator needs no central registration. Move a procedure into Core when the rules share a responsibility. Similar wording alone can hide [different lifetimes for a choice](procedures.md#is-surface-already-a-dag).
- For the first trials use [synchronous TypeScript generators](https://github.com/dearlordylord/5e-quint/issues/1693#issuecomment-8114729765). One reducer call runs to the next unanswered request or completion. Delegation with `yield*` can return without asking the table anything.
- Procedures compose at any depth the rules permit. A rule cannot inspect or rewrite another call's stack, position or recovery history.
- [The procedure that needs an external fact asks for it](#who-checks-visibility-for-hellish-rebuke-and-what-goes-in-the-log). The table chooses how creatures move and reports relevant events. Early answers stay invisible until requested and accepted.
- Each attempt works with a [private immutable world](#which-world-should-a-heal-use). Nested calls see earlier changes, including obligations of outstanding casts. Battle Runtime owns accepted answers, their order and committed costs.
- A [legal decision to decline or cancel](#what-happens-when-the-player-says-no) is a game fact and can have consequences. A [technical refusal](#is-a-countered-spell-a-rejected-input) ends the attempt without publishing changes. Reserve exceptions for a broken invariant (panic).
- We can rewrite mechanics when changing execution technology. Judge the resulting play and responsibilities. Restrict how developers write Core procedures when a restriction buys a specific guarantee.

Keep one owner through completion. [Correct HP can hide a turn that cannot end](#can-the-wizard-end-the-turn). Finish [responses to each hit](#what-can-change-before-the-orb-leaps) before asking for the next target. Reject premature answers, preserve [legal ways to pay](#who-can-still-cast-shield) and never ask for the same decision twice because [reporting it failed](#when-can-the-table-see-an-event).

### When are two battle states the same?

Start with the [SRD 5.2.1 rules](../../../ARCHITECTURE.md#reading-and-formalizing-rules). What mechanic is in play? Which facts, choices and obligations does the text establish? Identify any project ruling that fills a gap. Only then ask how an implementation represents them and whether continuing play preserves them.

We first asked whether matching future play would suffice. A list of available actions already misses a simpler test. [Current HP](../../../.references/srd-5.2.1/playing-the-game.md#hit-points) is itself a game fact. A creature at 1 HP and one at 5 HP can have the same actions and still be in different states. Storing the same facts in an object or a map makes no difference. Require agreement on the facts **now**, then check the choices, costs and consequences at each subsequent step under the same inputs.

A GM plans to have a goblin throw an axe next turn. Saying so aloud still creates no obligation under the rules in this example. Taking the Ready action would spend an action and could give the goblin a choice when the trigger occurs. Start from the rule that gives the declaration force. A plan may affect what the table chooses later without becoming a fact the engine has to restore.

**Can the choice to release a readied spell disappear with HP unchanged?** Under [Ready](../../../.references/srd-5.2.1/rules-glossary.md#ready-action), holding a spell and having the right to release it now are distinct facts. In the [Dissonant Whispers trial](https://github.com/dearlordylord/5e-quint/blob/4bc9a2e402/packages/battle-runtime/src/dissonant-whispers-owned-after-damage.test.ts#L87-L290), a Wizard readied Ray of Frost for damage. A third creature failed its save against the Bard's [Dissonant Whispers](../../../.references/srd-5.2.1/spells.md#dissonant-whispers) and took 12 damage. It spent its Reaction moving away. The Bard spent a Reaction on an Opportunity Attack and missed. That miss caused no new damage.

| After the miss                               | Target HP | Bard and target Reactions | Wizard's next choice                                                  |
| -------------------------------------------- | --------- | ------------------------- | --------------------------------------------------------------------- |
| Restored call                                | 18        | Both spent                | Release the Ray in response to the 12 damage from Whispers or decline |
| Original damage event deliberately discarded | 18        | Both spent                | None. The procedure finished early.                                   |

The comparison held the target's HP and two Reaction spends equal. The battle states differed. The [production BattleState](https://github.com/dearlordylord/5e-quint/blob/cba84c0018/packages/battle-runtime/src/battle-state-execution.ts#L6714-L6753) stores held spells in `readiedSpells` and open interrupts in `interruptStack`. The trial checked the damage event and the Wizard's actual offer, then declined it on the intact path. It did not test releasing the Ray. The engine's `afterDamage` label and stack are implementation choices.

For ordinary questions, read the [checkpoint and frontier together](../../../packages/battle-runtime/README.md#runtime-protocol). The checkpoint preserves committed facts. The frontier says what the table can answer now. [ADR 0010](../../adr/0010-battle-pending-procedures-derive-from-execution-requests.md) derives that question from the active request. A rule-defined choice matters even when the engine can derive it without storing another field.

### What a restart must preserve

For a procedure `P` starting in world `S`, let `A` be the answers up to a question and `B` the subsequent inputs, including rejected attempts and retries. Give both runs the same external observations.

```text
execute(P, S, A ++ B) ≡ resume(save(execute(P, S, A)), B)
```

At every step the table must see the same questions in the same order, available choices, chances to correct errors, battle state, resource use and future possibilities. Apply the law again at any later question. Execution must be deterministic given complete inputs. [Choosing a replay root](#where-should-replay-begin) matters only if the implementation replays.

### What the evidence supports

Our working hypothesis is that ordinary nested calls, typed game values, controlled world changes and questions to the table suffice. The [eight rule sketches](#what-did-the-eight-rules-require) found no counterexample. The [VM probe](#what-did-a-new-process-restore) restored a nested call. The [Orb trial](#when-does-a-spell-slot-become-unavailable) restored one cast in another Node process. Neither establishes that production can restore the full [three-ray scenario](#nested-counterspell) through MCP.

### What still needs a decision

The production interface and storage mechanism remain open. [Nested Counterspell](#nested-counterspell) tested calls within calls. We have less evidence about [several independent rules acting on one hit](procedures.md#who-orders-the-effects-of-one-hit). [Replay matched continuous play](#what-did-replay-reproduce) in a simplified world. See the [Effect findings](#effect-in-typescript-and-algebraic-effects) and [warning about direct reads](#what-would-restricting-direct-reads-of-battlestate-buy). Keep these questions from #1349 on the agenda.

- Which mistakes can types, language restrictions or lint prevent, especially reading a stale battle or accepting an answer for the wrong occurrence?
- What does a saved battle contain? Can MCP restore an open Reaction and reject a bad answer without losing progress?
- What should Quint model about pending calls and accepted answers? [The comparison in #1344](https://github.com/dearlordylord/5e-quint/pull/1344) remains useful under any architecture. Existing [replay projections](../../../packages/battle-runtime/battle-runtime-replay-equivalence.qnt) take target HP as an input, so they cannot independently establish that damage happened exactly once.
- What evidence would stop the experiment? If we proceed, how can we replace the old paths while other features change the same files, and when can we remove them?

## Find a worked example

A Reaction can change the conditions under which an action began. The engine has to remember what happened and use the new conditions for the steps ahead. In the historical example below, a turn went wrong even though the caster declined the Reaction and nobody closed the game.

| If you're looking for…                                         | Start here                                                                                                                                                                         |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Battle state, identical HP, missing Ready decision             | [What the rules distinguish from storage](#when-are-two-battle-states-the-same)                                                                                                    |
| Shield → Bardic Inspiration, width                             | [Who gets the next choice after a hit becomes a miss?](procedures.md#shield-and-bardic-inspiration)                                                                                |
| Locality, extensibility, production baseline                   | [How to compare interpreters](procedures.md#rule-locality-and-engine-extensibility) and [how much evidence to collect](ROADMAP.md#how-much-evidence-does-a-research-question-need) |
| Spike Growth roll rejected, second movement refused            | [Whose answer survived the return?](migration.md#why-did-whispers-reject-the-spike-growth-roll)                                                                                    |
| Stale order after Shield, invalid answer in a batch            | [What did Runtime accept?](recovery.md#why-did-the-order-question-come-back)                                                                                                       |
| Bane returns, Moonbeam reappears, Cloudkill damage disappears  | [What survives Concentration loss?](verification.md#why-can-bane-return-after-concentration-ends)                                                                                  |
| Glue, Dhall, Echo or two identical sources of dice             | [What can the author bind?](authoring.md)                                                                                                                                          |
| Command: Flee, `staleSubject`, or the save after fleeing       | [Why the answer is rejected](#why-does-the-engine-reject-an-answer-to-its-own-question) and [why restart matters](#why-restart-the-game)                                           |
| Hellish Rebuke missing after a new source of damage, #1338     | [Who checks visibility](#who-checks-visibility-for-hellish-rebuke-and-what-goes-in-the-log) and [where replay begins](#where-should-replay-begin)                                  |
| Readied actions, movement, or a held spell                     | [When the trigger finishes](#when-does-a-readied-action-run) and [what survives the Ready action](#what-remains-after-the-ready-action-ends)                                       |
| Counterspell against Counterspell and which slots are spent    | [Expected outcomes](#nested-counterspell) and [what dquickts restored](#what-did-a-new-process-restore)                                                                            |
| Vertical calls, horizontal rules, Find Familiar outside battle | [Which direction does a rule extend?](procedures.md#which-direction-does-a-rule-extend)                                                                                            |
| Required arguments, capabilities, a spell seeing the wrong hit | [What the caller supplies](procedures.md#how-does-a-procedure-require-its-arguments) and [the five observations](procedures.md#why-should-the-trace-be-a-null-b-null-a)            |
| Decline, cancellation, invalid input, missing events           | [What happens when the player says no?](#what-happens-when-the-player-says-no) and [when the table sees events](#when-can-the-table-see-an-event)                                  |
| Effect.ts, generators, invalid answers                         | [Live execution probes](procedures.md#what-did-effect-and-the-generator-actually-buy)                                                                                              |
| Applicative, selective and monadic composition, optics         | [When to read HP](procedures.md#which-branches-can-we-inspect-before-play)                                                                                                         |
| Chromatic Orb, DAG, Trace, shared hole names                   | [Which orb can leap?](procedures.md#which-orb-can-leap)                                                                                                                            |
| Slot use, Magic Initiate, Grease, #1702, #1716                 | [Who can still cast Shield?](#who-can-still-cast-shield) and [why a failed save matters](migration.md#which-cast-owns-the-slot)                                                    |
| Missing Elementals damage, delayed Rebuke, #1659, #1660        | [The leap to F](#what-survives-the-leap-to-f)                                                                                                                                      |
| Design criteria, Uncanny Dodge, stale choices                  | [Extension test](#what-did-adding-uncanny-dodge-cost) and [limits on authority](#which-mistakes-can-a-rule-make)                                                                   |
| Stale healing, State, Writer, lenses, commands or lists        | [Four implementations](#how-should-we-compare-ways-to-change-the-world) and [which world to use](#which-world-should-a-heal-use)                                                   |
| Topple before damage or a missing bonus after a leap           | [Ordering one hit](procedures.md#who-orders-the-effects-of-one-hit) and [what to index](#can-we-reuse-the-first-hits-bonus)                                                        |
| How to write Core procedures, Shield and stale values          | [Query, Transition and Procedure](procedures.md#what-can-a-procedure-read-or-change) and [compatible approaches](#which-ideas-work-together)                                       |
| Two sources, one pool, or an old effect ending a new one       | [Which effect did the call mean?](procedures.md#which-effect-did-the-call-mean)                                                                                                    |
| Damage to several targets, simultaneous effects                | [What happens together?](procedures.md#what-happens-together)                                                                                                                      |
| Fact, Window, or a response before movement                    | [When can a rule intervene?](procedures.md#when-can-a-rule-intervene)                                                                                                              |

This design rationale records the investigation in [#1349](https://github.com/dearlordylord/5e-quint/issues/1349). The examples describe the linked revisions. For the current protocol, see [Battle Runtime](../../../packages/battle-runtime/README.md), [ADR 0009](../../adr/0009-battle-continuation-checkpoints-and-frontiers.md) and [ADR 0010](../../adr/0010-battle-pending-procedures-derive-from-execution-requests.md).

## What makes a good design?

The [draft in #1661](https://github.com/dearlordylord/5e-quint/issues/1661) separates obligations from ways to test them. These questions guide comparison. [Phase 3](migration.md#phase-3-calibrate-the-design-checks) still needs to check for omissions against two migrations and historical failures. A single score would let an easy edit compensate for a lost Reaction.

**What must every candidate preserve?** Follow an attack through Shield. Keep the accepted roll, read current AC and charge the right creature once. Reject a stale answer without advancing the battle. After a restart, the same legal choices must remain. Ask who has the authority to change HP and what prevents a rule from spending another hit's payment. Keep the deterministic immutable reducer and [shared rule procedures](../../../ARCHITECTURE.md#authored-content). A rule should never need to know how its caller resumes.

**Whose code are we comparing?** For execution design, compare the production interpreter with the candidate interpreter. A short Dhall declaration shows what a content author supplies. It cannot tell us how much execution code a developer must change. Score [rule locality and engine extensibility](procedures.md#rule-locality-and-engine-extensibility) independently.

**What makes a correct design easier to change?** Compare readability, ease of writing, locality, composability and extensibility separately. Can a reader predict the next question after Shield? Can a new author write a bonus from the immediate contract? Which unrelated rules must they read or edit? Can the bonus coexist with an independently written response? Can a second source reuse it? A short rule that requires the author to reconstruct hidden registration order fails the locality test. A longer shared procedure may earn its cost by making that mistake impossible.

**How would we find a mistake?** Predict the first wrong question, cost or result independently of the implementation. Try a deliberate fault and a harmless internal change. A check should catch the fault and tolerate the other change. Can a maintainer locate the first wrong decision from the returned result without inspecting private control state? The [Move comparison](migration.md#can-a-selected-move-silently-change-implementation) shows why the right HP can hide the wrong execution path. Use [Quint against production](verification.md#quint-and-production-replay) to check behavior. [Play on both MCP surfaces](../../../CONTRIBUTING.md#when-a-capability-is-ready) checks that the table can finish. Transport details and the count of passing games do not rank Core designs.

**What would justify scaling?** Check what the next author can remove from the old path and what new adapters they need. Compare the effort of adding a second user of a mechanic with introducing a genuinely new interaction. Check [response time as history and nesting grow independently](#how-to-test-a-candidate-after-comparison). Count changed lines as an indirect signal. Preserve any limit fixed before an experiment when reporting its result. Explain which tradeoff mattered and what evidence would reverse the recommendation.

**Does the same bonus reach every eligible attack?** Try an ordinary attack, an [Opportunity Attack][rule-opportunity-attack], each [Scorching Ray][rule-scorching-ray] and each [Chromatic Orb][rule-orb] hit. An ineligible attack should ask no extra questions. Try this with all Reactions declined. The prototype exercised Orb. It did not establish coverage across all attack paths.

**Can a less capable agent write the next rule correctly?** Apply the [project criteria for authored content](../../../ARCHITECTURE.md#authored-content) to the extra damage example. If the mechanic is already supported, can the agent add the bonus in Dhall without editing any attack procedure? If the mechanic is new, check what another Unit using it would cost. A growing list of cases inside one function still counts as repeated work.

Give a fresh agent the rule text and the immediate contracts without the design discussion or a reference solution. Independently establish what the table should see. Keep the first attempt. Record which extra rules the agent needed to read, where behavior first diverged, and what it took to correct. Check both an eligible and an ineligible caller. For production changes, include independent MBT and actual play through both MCP surfaces.

Review readability separately. Can a human trace what triggered the decision, which costs survived it and what the table can do next? Prefer the design that prevents mistakes and leaves the rule easy to follow. Count a restriction on authority in its favor only if we can name the mistake it prevents. The [Uncanny Dodge trial](#what-did-adding-uncanny-dodge-cost) is evidence about local edits. The [Shield trial](#what-does-counterspell-interrupt) shows why a short procedure and passing ordinary attacks alone give too little evidence. A Ranger with Multiattack Defense exposed a mistake in when a hit became final.

| Change or mistake             | What to look for                                                                                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a new kind of interaction | Core may need a new decision point. Check which unrelated rules the developer had to understand or edit. [Uncanny Dodge](#what-did-adding-uncanny-dodge-cost) tested this independently.     |
| Call another procedure        | Pass the action down and return the game result the caller needs. Orb can make an attack and inspect its own dice. It needs no permission to subtract HP, end Concentration or cause a fall. |
| Pause inside that call        | The caller keeps its local values. Each rule reads changing facts when it needs them. No rule inspects a parent's stack, guesses which answers were accepted or knows how to restore itself. |

Core can ask for typed contributions to this hit at the point where it resolves damage. The execution mechanism only needs to run the calls. The Orb experiment below supplied a list of rules explicitly. Its setup already knew which caster had Elementals active. Whether to maintain a registry or derive applicable rules from the current world remains open.

### What survives the leap to F?

The scratch prototype used the published [Orb][rule-orb] and [Conjure Minor Elementals][rule-elementals] JSON with hand-written TypeScript interpreters, fixed combatants and scripted answers. A already concentrates on level 4 Elementals. B, E and F are 5, 10 and 15 feet from A. Each has AC 15. A spends a level 2 slot on Orb, allowing two leaps, and chooses Thunder once.

```text
A attacks B (12 + 5 = 17)
  B spends a Reaction on Shield
    C spends a Reaction and a level 3 slot on Counterspell
    B rolls 7 against DC 15 → Shield fails → B keeps the slot
  17 still hits. Orb [2,2,7,8] + Acid [1,6] → B takes 26
  Two 2s on Orb → A chooses E

A attacks E (15 + 5 = 20)
  Orb [3,3,4,6] + Cold [5,8] → E takes 29
  E sees A and spends a Reaction and a level 1 slot on Hellish Rebuke
    A fails the Dexterity save (6) → takes 15 fire damage [7,8]
    A makes a DC 10 Concentration save
  Two 3s on Orb → A chooses F

A attacks F (13 + 5 = 18)
  Save  5 → Elementals ended → Thunder [1,2,3,4] alone → 10
  Save 15 → Choose again → Thunder [1,2,3,4] + Lightning [2,2] → 14
```

Both endings ran. The first two hits stand in either branch. E can cast [Hellish Rebuke][rule-hellish-rebuke] because E still has a Reaction. B has spent theirs. If C declines Counterspell instead, B spends the Shield slot, AC rises to 20 and the first attack misses. The same miss occurred when C cast Counterspell and B saved with a 16. In that case C still spent the Reaction and slot. No damage or leap question follows.

**Who owns the dice?** With leaps still available, Orb rolled `[1,2,3,4]`. Neither an extra `[5,5]` nor an extra `[4,5]` allowed a leap. The first pair belongs entirely to Elementals. The second would match only across sources. Core applies the combined damage once and returns Orb's own faces.

**Who owns the choice?** The interpreter checked Orb's `same_choice_as` reference and kept Thunder outside the loop. It ran Elementals' `attack_hit` rule afresh on each hit, checking Concentration and range before asking. The existing data supported both readings. The interpreter supplied the timing. The [SRD entry](../../../.references/srd-5.2.1/spells.md#conjure-minor-elementals) ties the choice to making the attack. Asking on `attack_hit` in this probe does not settle the exact timing relative to the roll. [Deriving it once for Trace and execution](procedures.md#is-surface-already-a-dag) remains unproven.

Two findings from inspecting the engine at `825b369ca` explain why this case matters. [#1659](https://github.com/dearlordylord/5e-quint/issues/1659) describes damage events held until the chain ends, too late for Rebuke to change the attack on F. [#1660](https://github.com/dearlordylord/5e-quint/issues/1660) describes Orb collecting curse damage while missing Elementals. The trace above comes from the prototype. The [Elementals trial](#when-does-the-attacker-choose-cold) covers the choice on each hit. The [damage response trial](#what-can-change-before-the-orb-leaps) isolates Rebuke between hits from the longer trace above.

### Can we reuse the first hit's bonus?

The [shared damage query](https://github.com/dearlordylord/5e-quint/blob/825b369ca/packages/battle-runtime/src/battle-reducer/spell-emanation-target-damage.ts#L201-L218) already existed. [Orb bypassed it](https://github.com/dearlordylord/5e-quint/blob/825b369ca/packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts#L1062-L1087). Giving each spell the choice of which bonuses to collect lets the next spell repeat that mistake.

A separate probe used the two published Unit records at `825b369ca` and supplied two hits and area reports. We either scanned active effects or indexed the definitions once and matched them against current effects and area membership on each hit. Both gave the same extra d8 counts.

| Level 4 Elementals during a level 2 Orb | Scan or index | Reuse first hit's eligibility |
| --------------------------------------- | ------------- | ----------------------------- |
| Both targets inside                     | 2 → 2         | 2 → 2                         |
| Concentration ends between hits         | 2 → 0         | 2 → 2                         |
| Only the first target inside            | 2 → 0         | 2 → 2                         |
| Only the second target inside           | 0 → 2         | 0 → 0                         |

We can reuse the definition. Recheck eligibility for each new hit. The probe neither timed the lookups nor tested keeping a registry in sync.

### What did adding Uncanny Dodge cost?

An independent agent added [Uncanny Dodge][rule-uncanny-dodge] without editing the Orb or Elementals interpreters. Their source and the original eight scenarios' output stayed byte-for-byte identical. **Core did change.** It needed to ask the defender after confirming a hit and before rolling damage, spend the Reaction there and apply the chosen modification once the total was known. Giving Dodge control of the remaining attack would make it responsible for continuing exactly once and preserving later Reaction opportunities.

| Five additional scripted cases            | Observed result                                                     |
| ----------------------------------------- | ------------------------------------------------------------------- |
| E sees A and uses Dodge on a hit worth 17 | E takes 8. The spent Reaction rules out Rebuke. Orb can still leap. |
| Orb deals 13 and Elementals adds 5        | E takes 9. Rounding each half down separately would give 6 + 2 = 8. |
| E cannot see A                            | No Dodge question. E takes 17.                                      |
| E declines Dodge                          | E takes 17 and can then cast Rebuke.                                |
| A misses                                  | No damage or Reaction spent.                                        |

### Which mistakes can a rule make?

Narrow permissions are desirable when they prevent a specific mistake. The responsible procedure must still own the change and reject a grant for another hit. Prefer a construct that excludes the mistake, then a type that rejects it, then a shared runtime check. A separate guard in every rule or a convention developers have to remember needs a concrete justification. Judge restrictions by the mistakes they prevent.

Return expected outcomes as values. A countered spell is a game result. A malformed save answer leaves the question open. An invalid checkpoint stops restoration. Reserve an exception for a broken invariant and identify what guaranteed it. In the [Orb trial](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/cast.ts.fixture#L341-L349), only a leap could have no target, yet the first selection shared its nullable return type. Separate the required initial target from the optional leap so the caller need not throw for a missing initial target. That early trial still threw on several refused casts. The [later casting procedure](#read-the-procedures-in-play-order) reports failed declaration and settlement as typed refusals.

- **TypeScript** gave the extra damage rule no operation to change HP directly, see future answers, inspect Orb's dice or reenter the parent attack.
- **Runtime** rejected an expired choice operation, a reused question and a contribution from another hit. A type alone can't tell which hit is current.
- **Still possible** — a provider captured the plain value `cold` in a closure and used it on the next hit without asking. The old operation had expired but the string remained valid. Keep mutable state out of shared providers and test the actual questions across hits. This result alone doesn't justify adding linear types.

### What did replay reproduce?

A separate runner started from the initial world with a JSON copy of the accepted answers at each question. It compared that run with continuous play, then submitted the next valid answer to both. The five scripts covered both Concentration outcomes, a Shield miss and the two extra-dice cases above.

All **65 question positions and five completed runs** matched on the pending question or result, history, HP, Concentration, slots, Reactions and event order. At each question the runner rejected both a null answer and an answer addressed to the next occurrence without changing state, history or the question. The corrected answer still worked. These were fresh executions in one process. They shared the same simplified rules, so a wrong ruling could agree in both.

### Where should implementation start?

This section records the earlier choice of a first experiment. For the current comparison, see [Ray and a readied weapon](migration.md#what-can-a-readied-weapon-borrow-from-ray).

The first proposal started with [Brutal Strike and Shield](#why-does-the-attack-procedure-check-for-replay) in the shared weapon attack. That remains a test of whether the procedure can forget about recovery. We moved it later because a failure there could come from either the new execution mechanism or the many rules that share the attack.

The [paid Vampiric Touch test](https://github.com/dearlordylord/5e-quint/blob/825b369ca/packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts#L1324-L1487) isolates a smaller question. A Wizard has spent a slot and hit. A readied Ray interrupts. Even if the Wizard loses Concentration, the hit still deals damage and heals the Wizard. Concentration decides whether the Wizard can attack again next turn. Can we remove the [special record of payment](https://github.com/dearlordylord/5e-quint/blob/825b369ca/packages/battle-runtime/src/battle-reducer/spells-resolve.ts#L708-L724) without replacing it with another way for the spell to recognize its past?

### Why migrate one procedure at a time?

This Battle Execution Design Rationale (BEDR) records why the plan changed. The [migration plan](migration.md) tracks which paths have actually moved. [ADR 0011](../../adr/0011-battle-procedures-and-recovery.md) proposes the change to Runtime. Its status determines whether the proposal has been accepted.

A full rewrite would let the two engines drift as contributors add rules. Extending the interrupt stack in place would keep teaching individual rules how to recover. We chose gradual replacement at procedure boundaries (Strangler Fig). A candidate can run in parallel in isolated tests while contributors change the live implementation. Runtime remains the sole owner of the transaction. A single call has one live implementation. Remove the previous path at cutover.

The cost is a temporary boundary inside nested calls. A converted spell may wait for an existing Reaction that calls another converted procedure. If restoring the outer call requires guessing whether the child spent a slot or applying its damage again, stop and move the boundary. The first experiment uses TypeScript generators, typed returns and replay of accepted inputs. The [restoration law](#what-a-restart-must-preserve) still applies if we replace replay.

### Who can ask for damage after a Reaction?

The [first Runtime experiment](migration.md#phase-1-return-review) separated two questions. What does the waiting call need next? Does the saved transaction describe that call faithfully?

After the readied Ray breaks Concentration, the caster can no longer repeat Vampiric Touch. The original cast still needs its damage roll. Starting that cast again against the current world can fail because the caster already spent the action and slot. Asking the waiting call preserves the distinction between finishing a paid attack and admitting another one.

The waiting call also needs the right facts. Shield exposed the error in keeping a Boolean hit across the response. The roll stood, but the target's new AC made it miss. The attack procedure owns that calculation. The spell should receive the outcome without knowing whether anyone responded or how Runtime recovered the roll.

Runtime must still check that the saved question belongs to this invocation. Two Rays can ask for identical dice. Even matching damage and final HP would hide an answer delivered to the wrong Ray. The experiment reconstructed a plausible question by skipping independent checks on saved layers. Keep those checks when changing how Runtime obtains the expected question.

### Which world does a reconstructed call read?

A test procedure read AC, let the target cast Shield, then read AC again. Both live and restored execution initially returned 15 twice. Restarting the procedure with the latest state had changed the value a local variable held before the response. The ordinary attack still missed, so comparing the final outcome alone hid the error.

The [experiment](migration.md#phase-1-procedure-review) recovered 10 then 15 by reading the original attack state until the response returned and the current state afterward. That fix covers one window. More generally, a reconstructed read must see the world at the point in play when the procedure made it. A rule should be able to keep the first value and ask for the second without teaching Runtime which locals to save.

A [second experiment](migration.md#phase-1-transaction-review) found a mistake that even a live versus restored comparison missed. A readied Ray dealt 4 damage, leaving the original attacker at 14 HP. After the next die roll, both runs reopened the response window, refunded the Reaction and put the attacker back at 18 HP. They agreed because both restarted from the same wrong state.

A caller can keep the roll it made before the response and still need the child's changes afterward. In this experiment, starting the next request from the state the child returned preserved both. Check the expected world at each question independently of whether the two runs agree.

### What does a procedure need to yield?

In the [standalone Core comparison](https://github.com/dearlordylord/5e-quint/issues/1690), both candidates asked twice for the same dice. One procedure applied the sum once. Another applied the first hit, consumed a ward, read the new HP and then asked for the second roll. The same execution loop handled both orders. The [second call failed inside our spell adapter](migration.md#phase-1-procedure-review) before it even looked for another answer. That failure gave us no reason to reject gradual migration or replay.

Giving every procedure the whole mutable world made it easy to add a rule. It also let a child spend its parent's resources or ask a question as the parent. We kept the small generator loop and gave each procedure explicit operations instead. For example, a child can receive a die bound to its caller's chosen role and permission to damage the target. The parent alone can heal the caster.

```ts
function* echoChild(child: Strike): Core<number> {
  const first = yield* child.d6();
  const second = yield* child.d6();
  return child.damage(Math.min(first, second));
}
```

This synthetic procedure can apply damage synchronously because the fixture needs no more input to do so. A damage procedure that needs a save can itself ask the table and return damage dealt. The rule that knows when to ask owns that decision.

A separate test put a damage call in a `finally` block around the first roll. Throwing to signal a missing answer ran the block while the table still owed the roll. Both implementations finished at 29 HP. Only the generator preserved the initial 30 HP and the ward while waiting. That finding favors explicit suspension independently of how we limit authority.

The experiment used trusted deterministic rules and rebuilt an isolated world from accepted answers. It did not establish a production history format. The prototype question IDs exposed the answer prefix. The types still allowed repeated use of a granted operation and swapping two grants of the same shape.

**What follows damage?** The [transaction adapter](migration.md#phase-1-transaction-review) expects healing after damage. Five synthetic callers shared one damage procedure that could pause for a Concentration save. They healed immediately, stopped, checked HP before healing, healed from two hits together, or used damage dealt to calculate another hit. The execution loop stayed the same. When the authors exchanged implementations and added a two-attack cast, both had to move slot payment out of the attack. The cast paid once. Shield raised AC from 10 to 15, so the first total of 14 missed and the second total of 16 hit.

**When does permission to heal expire?** With both attacks hitting, a ward reduced the first 4 damage to 2. The second dealt 4. Healing half from both took the caster from 18 to 21 HP, using the cast's full allowance of 3 HP. When only the first attack could heal, keeping its healing function for the second still produced 21. The correct result was 19. Where possible, let the child see damage dealt and return a decision. The caller applies the healing. If the child needs a callable, bind it to that hit's damage and expire it on use or when the child returns, even if unused.

### Which procedure asks for the next save?

A target has base AC 13 and concentrates on Shield of Faith, which grants +2. The first ray deals 8 damage. At the Concentration question the target still has 50 HP and AC 15. After either answer it has 42 HP. If Concentration breaks, the second ray's total of 14 now hits and can prompt Shield. If Concentration holds, the attack misses and there is no Shield question.

The attack reads AC when it needs it. The damage procedure asks for any required save before it commits the hit. The spell that launches the rays needs neither the save result nor a list of effects that might change AC. The prototypes also tested a critical hit against both defenses. Losing Shield of Faith left Shield in place, so AC fell from 20 to 18.

### Can the same procedure run without replay?

We replaced the question interpreter in one prototype with a driver that kept the live generator in memory. The game files stayed byte-identical. That was useful for this comparison. We retired E7 in [#1661](https://github.com/dearlordylord/5e-quint/issues/1661) because changing execution technology may justify rewriting rules. The new rules must still be free of recovery logic and satisfy the [restoration law](#what-a-restart-must-preserve). Across 26 plays, including the three Counterspell endings, all 298 observations matched on questions, accepted and refused answers, costs, HP and results. The in-memory driver could only continue its current branch. It could neither fork a saved position nor resume after process exit.

A separate test forked at target selection. The same attack question appeared at the same position on both branches, once for B and once for E. An ordinal alone let the answer for B through on E's branch. Runtime must bind replies to the branch and occurrence they answer. The attack should never inspect a request ID.

Even identical HP, actor and question can follow different dice. Rolling `[2, 3]` or `[3, 2]` left the same next target choice. The ordinal version accepted a reply from the other history in all 18 directed tests. The revised driver checked the scenario, ordered inputs and pending request. It refused all 18 and accepted the corrections after restoring the rejected states. The test assumed stable JSON and a fixed initial world. A host still needs to distinguish separate sessions with identical histories.

### Does every operation need a command?

**Start with questions only.** In [#1693](https://github.com/dearlordylord/5e-quint/issues/1693) we tried sending every read and write through the interpreter as typed data. We also tried giving each caller ordinary functions bound to the relevant creatures. Both let us observe a caster spending a Reaction and keeping a slot, or a target taking a single hit with two distinct Force contributions. The second version recorded the changes where the domain operations applied them. Keep those writes behind a small interface. A direct write to the world could bypass the observation.

Here is the attack decision in the second version, with types omitted. A `yield*` delegates to another procedure. The driver sees a request only when some procedure actually needs an answer.

```ts
function* resolveAttack(total, natural, ac, respond) {
  const critical = natural === 20;
  const hits = (armor) => critical || (natural !== 1 && total >= armor);
  const before = ac();
  if (hits(before)) yield* respond();
  const after = ac();
  return { before, after, hit: hits(after), critical };
}
```

The attack owns both reads. Its caller supplies access to the target's current defense. A rule that changes AC gets no access to the attacker's dice through that operation.

#### How should we compare ways to change the world?

[The earlier comparison](#alternative-considered--typed-commands-for-reads-and-changes) gave us no reason to route every AC read through the interpreter. It left open how to express **writes**. A State computation returns a new world and a result. A lens can focus it on one part of the world. Writer can add ordered observations. Commands can expose a proposed change for inspection before it happens. These choices can coexist.

We gave four implementations the same synthetic rule. Strike and Drain each hit twice. Drain heals after each hit for half the HP actually lost, rounded down. Fresh agents then added two rules, one at a time, without seeing the next assignment.

1. A ward absorbs up to 3 from the first hit, even if that leaves no damage. A focused victim facing actual HP loss rolls a save before losing HP or the ward. A roll below 10 or reaching zero ends focus.
2. Crossing from above half HP to half or below lets the target spend a link to retaliate before the hit returns. At the caster's save, the target has already taken damage and spent the link. Healing must wait.

Neither extension changed the bodies of Strike and Drain in any implementation. The question driver stayed the same. The differences showed up inside the shared hit.

| Approach                                          | What the next author changed                                                                                                                                                                                                |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| State with lenses                                 | The hit compared the target before and after damage. Retaliation required the damage operation to accept a caster without a ward. The lens operations stayed unchanged.                                                     |
| State with optional ordered observations (Writer) | Both extensions stayed in the domain module. Spending the link produced a new observation. The state runner and observer needed no new cases.                                                                               |
| Typed commands for writes                         | Damage gained a flag to consume the ward. Spending the link added one command and one handler. Retaliation reused damage.                                                                                                   |
| Lists of changes returned to the caller           | The owner applied the first list before asking about the link. It applied the link change before calling damage again. Adding the ward also required generalizing the healing function's type to preserve unrelated fields. |

A local list worked because its owner applied it before the next dependent step. Waiting until the whole spell returned would hide the spent link at the caster's save. A closed command set grew with a new operation here. We have no evidence that it must grow with every Unit.

**What can a snapshot miss?** In a separate Drain run the target starts focused at 7 of 10 HP with a ward and a link. The caster starts unfocused at 2 of 12 HP. All four implementations showed these values at the questions and at completion.

| Answer just given                     | Next question or result           | Target HP | Caster HP |
| ------------------------------------- | --------------------------------- | --------- | --------- |
| First roll 5, ward absorbs 3          | Target's save, ward still present | 7         | 2         |
| Save 9, lose focus and ward           | Spend the link?                   | 5         | 2         |
| Yes, retaliate for 3, then heal for 1 | Second roll                       | 5         | 1         |
| Second roll 3, heal for 1             | Done                              | 2         | 2         |

The caster owed no save. Between questions the caster lost the last 2 HP and regained 1. Writer recorded that visit to zero. Applying those observations as commands would repeat the changes. Declining instead would preserve the link and leave the caster at 4 HP after both heals. With a focused caster, the expected next question after spending the link is the caster's save. At that pause the link is gone and healing has yet to happen.

**How much confidence does this buy?** An independent reference compared questions, immutable snapshots and results. Per design, 3,456 complete histories passed for the base rule, 6,264 with the ward and 21,876 with both extensions. We tried all pairs of d6 rolls, saves of 1, 9, 10 and 20, and both link answers where reachable across eight starting HP and focus combinations, varying the ward and link flags when available. Each design faced the same histories. Each branch started again from a JSON copy of the initial world and accepted answers. The shared driver handled invalid replies.

Seven of eight extension attempts passed their first strict check and smoke tests. The list implementation needed one TypeScript narrowing fix. Both versions passed the same behavior checks. A single author per step and only two new rules give us little basis to rank agent reliability. Only Writer had to produce an audit trail.

#### Which world should a heal use?

Keeping immutable versions of the target at 7 and 5 HP establishes that this hit crossed half HP. Only the current version can be the starting point for the next change.

In a separate Writer probe a procedure could install an entire world. Both paths reported a loss of 2 and a gain of 1.

```text
Caster at 2 HP      Retaliation for 3      Heal for 1
prepare 2 + 1       2 → 0                  install the prepared world → 3 HP
keep the amount     2 → 0                  apply to current HP        → 1 HP
```

[Keep installation private](https://github.com/dearlordylord/5e-quint/issues/1349#issuecomment-8129062843). The [Orb trial](#what-must-survive-a-change-while-damage-waits) tested intervening damage. The next experiment bound healing before a response.

**What HP did Vampiric Touch use?** A Wizard at 18 HP has paid for the initial hit. Another Wizard releases a readied Ray of Frost for 4 damage. The first Wizard now has 14 HP. The original hit deals 6, taking the Fighter from 30 to 24. Healing adds 3 to **14**, leaving 17. Using the old 18 would have produced 21. Failing the Concentration save removes next turn's repeat. It does not undo the paid hit or the Reaction.

The experimental parent ran these three steps. The response used the existing transaction. A private test adapter accepted its resulting battle. The parent could neither read nor install a battle.

```ts
yield * respond();
const dealt = ops.damage();
ops.heal(dealt);
```

Both save outcomes matched the production control with and without restoring the child transaction. The parent generator stayed live. This trial covered an Action cast. It did not test recovery of the whole procedure.

**What can the author get wrong?** The test adapter above let a caller pass the same 6 to `heal` twice, moving the Wizard from 14 to 17 to 20. It also accepted 4 from a different hit. This was a flaw in the experimental interface. The production call keeps both uses of the same calculation together.

A rival returned `recover()` from the successful hit, with the amount and caster already bound. After an intervening hit took the Wizard from 14 to 10, recovery added 3 to reach 13. Reuse returned a typed refusal. A separate hit for 4 could heal 2, reaching 15. The procedure could no longer invent the amount. This probe used only necrotic damage and computed adjustments twice in its adapter. Do not copy that cost or assume the total damage equals the linked part. Prefer the simpler local calculation while damage and recovery stay together.

**Still open.** A pure function can transform a private copy without listing every possible change. To inspect its effect we must run it. If another rule needs to inspect a proposal first, try typed commands, possibly with a separate set per domain. We have not tested inferring those sets through recursive calls. Persistent data structures could share unchanged parts of snapshots. No result here requires merging simultaneous worlds or keeping an audit log for every rule.

#### Can the Wizard end the turn?

We repeated the paid hit above at [7fc1b91ee8](https://github.com/dearlordylord/5e-quint/tree/7fc1b91ee8). Before each of eight answers the test discarded the parent and restored a detached checkpoint in the same process. It tried both outcomes of the Ray's Concentration save. Which battle should the parent return after the table rolls 1, 2 and 3 for the original hit?

| What the experimental parent did                                                                            | Wizard / Fighter | What the table could do next                                                                          |
| ----------------------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| Asked Runtime to settle for validation, then independently applied damage and healing to the pending battle | 17 / 24          | The battle still held the interrupted call. Full state comparison failed.                             |
| Also asked the existing subject completion helper to finish that second result                              | 17 / 24          | The table still could not choose End Turn.                                                            |
| Used the whole result of the existing transaction                                                           | 17 / 24          | End Turn was offered and succeeded. The next actor and full battle matched the uninterrupted control. |

The first experiment calculated the same hit in two private worlds. It did not damage the Fighter twice in play. The pending world belonged to a call that had yet to return. The third experiment recovered the parent, but delegated every rule to Runtime. It earns no credit for moving a rule.

**Keep one owner through the return.** Compare available acts and play the next one. Let a helper compute a consequence inside that call. Using settlement as an answer validator and discarding its result lost the return. [The production rehearsal](migration.md#production-rehearsal) tested the smaller change.

#### What must survive a change while damage waits?

A test called the Orb's damage procedure directly with a target at 40 HP. While the procedure waited for dice, the test applied a separate 2 damage. The original roll then supplied 6. The #1703 prototype had kept the target from before the question and wrote 34 HP. Both revised procedures read the current target and left it at 32. This was an injected interleaving inside Core. We did not reproduce it through two public replies.

**Keep the operation that writes the world private.** In the [State and Commands comparison](https://github.com/dearlordylord/5e-quint/tree/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/comparison), the first prototype gave the hit a bound damage operation. The second sent a typed damage command to a handler. Both could apply damage to the current world. When the hit had already asked for a Concentration save, the bound version also compared the actual save questions before applying the answers. A matching creature and question ID did not guarantee the same DC.

**What changed for the next author?** A fresh implementer added a consequence of reducing an enemy to zero HP. With [Death Ward](../../../.references/srd-5.2.1/spells.md#death-ward), 6 damage to a target at 6 HP leaves it at 1 and ends the ward. The original hit already handled this. Without the ward, the prototype ended the cast without asking whether the target was an enemy. The existing game asked because the attacker had [Dark One's Blessing](../../../.references/srd-5.2.1/classes.md#level-3-dark-ones-blessing).

The implementer reused the existing damage procedure that requests relationship facts. While it waits, the target still has 6 HP. Answering yes leaves the target at zero and grants the attacker 6 temporary HP. Answering no leaves the target at zero without the benefit. The change touched the shared hit and its damage operation. The spell, execution engine and authored content stayed unchanged. The hit still passes Runtime's input shapes through to the existing procedure. We have only checked the direct attacker here.

**Can a rule spend the same hit twice?** A trusted caller originally applied one operation twice, taking the target from 40 to 34 to 28 HP. It could also redirect the second application to a third creature. The revised operation binds attacker, target and critical status before it asks for damage. It stays usable across a request for more facts or a rejected save. Its first successful application consumes it. A separately bound hit still works.

The rule holding that operation cannot redirect it. The code that creates operations can still create two for the same attack. Restrict that responsibility if a real caller needs the guarantee. [Spell payment](procedures.md#can-the-procedure-spend-the-same-reaction-twice) exposed a similar risk.

#### What happens when the player says no?

Declaring Shield already gives a mage who can see the casting within range a chance to counter it. If a rule lets a player cancel, apply the consequences that rule specifies, including any costs already incurred. Discarding a failed computation grants no such option to the player.

A player who declines a legal offer has answered the question. The procedure records the choice as a game event and continues. If someone else tries to answer for the player, Runtime rejects the input and keeps the original question open. It adds no game event.

In the Orb trial, C can decline to counter A's Orb and still counter B's Shield. The decline records who passed and which spell they chose to let through. Referring only to C's Counterspell would make those two offers look alike. The first choice spends neither C's Reaction nor a slot. Countering the Shield uses both. If B fails the save, B has spent a Reaction and keeps the Shield slot. A's attack continues against B's unchanged AC. A declined offer and a countered spell are different events.

| What happened                                         | What the procedure sees                     | What Runtime does                                                |
| ----------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------- |
| C declines a legal offer                              | A choice about this particular spell        | Continues with the decision recorded                             |
| B's Shield is countered                               | A completed cast with the countered outcome | Keeps the consequences of the interruption                       |
| An answer is stale or belongs to another player       | No new game decision                        | Returns a typed refusal                                          |
| The payment operation refuses an attempted settlement | No completed settlement                     | Discards the attempted answer and restores the previous question |

The experiment kept ordered game events inside the attempt. Reconstructing a pending question recreated its events without publishing them again. Only the winning terminal reply from one live owner published the sequence. This tests one publication policy. A player can need to see a decision before the whole spell finishes. The game event and the timing of its delivery are separate design questions.

#### When can the table see an event?

C can pass on A's Orb, then face B's Shield. The current question already identified the caster and the public battle showed whether C could react. Two different choices of Orb target produced the same observation apart from the request token. That tells us what this view omits. It does not establish C's right to learn the target. A history of passes and a useful current question solve different problems.

We tried reporting newly accepted events before completion. One observer kept a private copy of the last accepted view. Each advance had to preserve the previous events in order. It emitted only the suffix, so two equal decisions at different positions both counted. Opening a new call could emit events before its first question. Reattaching to an existing call, inspecting a question and rejecting a reply emitted nothing. A test with Warding Bond accepted the two saves in either order without inventing an event for each answer.

**A reporting failure cannot turn a completed action into a refusal.** In the first version a caller could mutate an earlier view. The observer then reported rejection even though the target was already at 34 HP. The revised observer kept its own copy. If the histories genuinely differed, it reported the publication outcome and stopped accepting submissions through that observer. Explicit reattachment skipped missed output. This tested one live owner. It provides no guarantee of delivery after a crash. Keep the distinction between acceptance and observation. The prefix comparison, copying cost and recovery policy remain experimental.

#### Is a countered spell a rejected input?

A countered spell is a completed game action. The caster has spent the Action, Bonus Action or Reaction used to cast it. Counterspell spares a slot, but the [Magic Initiate example](#who-can-still-cast-shield) consumes a free use. An invalid answer must instead leave the pending question and committed resources alone.

We tested the distinction with a synthetic procedure. It took a valid answer, spent a Reaction in its private world and then reported a technical refusal. One adapter returned the refusal as its final value. Its driver published the spent Reaction because it treated every completed generator as a success. The other signalled refusal separately, discarded the attempt and offered the same question again with the Reaction available. Neither test involved a player bypassing the public rules.

Give Runtime an explicit way to distinguish refusal from completion. A separate yield worked here. A driver that checks a typed return value before publishing could enforce the same distinction. The choice is independent of whether writes use commands.

#### Alternative considered — typed commands for reads and changes

Neon initially favored representing operations as data so that an interpreter could inspect every change. After the comparison below, Neon recommended ordinary calls for trusted rules, with only questions going through the interpreter. The prototype routed three reads and five changes through a typed handler map. Here are three entries and the corresponding attack steps from that implementation. Each pair gives the command's input and return type.

```ts
type Commands = {
  armor: [Target, number];
  reaction: [Reactor, void];
  hit: [Hit, Outcome];
};
```

```ts
const before = yield * ac();
if (hits(before)) yield * respond();
const after = yield * ac();
```

Here `ac` delegates to `perform("armor", target)`. The driver looks up a single-use ticket for this run, executes the matching handler and returns a number. Reading AC still takes no input from the table. The appeal is that one observer can see a command's typed input and result without changing the rule that issued it. A consumed ticket prevents a second dispatch of that ticket. It cannot prevent a caller that still holds the operation from issuing another one.

**What decided the comparison?** The [independent check](https://github.com/dearlordylord/5e-quint/issues/1693#issuecomment-8114729765) compared the ordered changes after every answer in 504 complete histories per design. The observer needed the five changes. None of its checks needed the three reads. Ordinary operations could report those changes directly, at the cost of keeping every write inside an observed operation.

**When to reconsider.** Try typed commands for a specific operation if several independent handlers need to inspect or transform it before it runs. Require an example where handling it in the shared domain procedure would force unrelated callers to change. The experiment tested observation. It did not compare competing ways to transform an operation.

### Who validates a ritual answer?

A Wizard with both first-level slots spent starts Find Familiar from a spellbook. At 699 of 700 ticks the Wizard has no familiar. From that saved position a last tick and an unoccupied space 10 feet away produce one fey Cat. Breaking Concentration instead leaves none. Reporting 11 feet leaves the same question open for correction. Both experiments used the existing character sheet operations outside Battle, with the form and creature type fixed.

A guard that calls the sheet, checks the answer again on return and then calls the sheet to advance can run one operation three times. Instead, the question supplies a function that tries the answer against the current sheet. Runtime checks the request identity first. On success it resumes the procedure with the resulting sheet or progress. On refusal it keeps the question and world unchanged. A programming error must still surface as an error.

The last tick then took one start and two advances to rebuild the whole ritual. Each step ran once in that reconstruction. Only raw accepted inputs went into the prototype save. For production, [ADR 0011](../../adr/0011-battle-procedures-and-recovery.md) also accounts for operations initiated by the table.

### How much of a Unit did the trials interpret?

An uncatalogued Dhall copy of Scorching Ray with a different name and ID reached the first attack through the existing admission code. It offered three rays at slot level 2 and four at level 3. Changing the base count to four still decoded, but failed admission. This tested a known shape under a fresh identity. It stopped before resolving the attacks.

The same fixed-dice projection handled Hex and Hunter's Mark without changes to the attack. A test variant restricted the trigger to weapon attacks. The first experimental projection silently lost that condition. Another variant supplied a choice where the projection expected a single damage type. Production admission already rejected both. The corrected experiment rejects them too. A projection must either preserve the conditions that govern an effect or decline it.

### Which dice survive a hit?

A Wizard 1/Ranger 1 cast Hunter’s Mark on a Ranger who marked a Skeleton. On the next turn, Chromatic Orb hit the Ranger. Battle admitted the prepared characters and both casts. The [mark lookup](https://github.com/dearlordylord/5e-quint/blob/c9f612d2a5/packages/battle-runtime/src/battle-reducer/damage-helpers.ts) also recognized a renamed mark. Changing attacker or target or ending Concentration removed its 1d6 Force contribution.

Two production bugs at `c9f612d2a5` lost damage after eligibility had been established.

- [#1699](https://github.com/dearlordylord/5e-quint/issues/1699) skips the Force die. Orb rolls of `[1,2,3]` and `[2,2,2]` both led straight to a DC 10 Concentration save for 6 damage. The Ranger stayed at 24 HP until the answer, then fell to 18.
- [#1660](https://github.com/dearlordylord/5e-quint/issues/1660) skips Conjure Minor Elementals’ damage type choice and 2d8. Separate initial casts asked only for Orb’s 4d8 Thunder against both reported Emanation members and the creature outside.

Only the second 3d8 roll offered a leap. The Skeleton still needed a range ruling. Reporting 30 feet allowed the attack. Until that attack missed, the caster still had an Action and only the mark’s slot was spent. Without a leap, Orb consumed the Action and second slot immediately after the save.

The [#1694](https://github.com/dearlordylord/5e-quint/issues/1694) design keeps each effect’s reference alongside its damage until Core combines amounts by type. The caller receives damage dealt and Orb’s own faces. Only those faces can form a pair.

With an extra 3, both rolls left the Ranger at 15 HP after the save. Only the Ranger's own mark on the Skeleton ended on failure. The attacker's mark stayed active. Both 6 and 9 damage require DC 10, so checking that number alone would have missed the omission. A second example dealt 21 plus 2. This raised the DC from 10 to 11 before HP changed.

#### What moved into the existing engine?

The [first product branch](https://github.com/dearlordylord/5e-quint/commit/6f7ca5282c71936fd623ecdcadc59d62b08c6bcf) replaces the chained attack's curse-only lookup and separate damage total. Ordinary and chained attacks now share the [contributions to a hit](https://github.com/dearlordylord/5e-quint/blob/6f7ca5282c/packages/battle-runtime/src/battle-reducer/spell-emanation-target-damage.ts#L218-L233) and [calculation by damage type](https://github.com/dearlordylord/5e-quint/blob/6f7ca5282c/packages/battle-runtime/src/battle-reducer/spells-damage-fills.ts#L2648-L2697). The current transaction still asks the table and completes the action. No change to authored data or recovery was required.

The distinction between a hit and damage matters. A target immune to Poison took none of the orb's 6 Poison damage. The hit still qualified for 3 Force damage from the mark. A curse that requires damage must wait until we know whether the target takes any. The [leap decision](https://github.com/dearlordylord/5e-quint/blob/6f7ca5282c/packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts#L2138-L2144) uses the first roll group because this procedure has exactly one primary group. A second 3 in another group cannot make a pair. This ordering is local to chained attacks.

#### When does the attacker choose Cold?

Hunter’s Mark adds known dice. Conjure Minor Elementals asks the attacker to choose an element for each attack. In [#1660](https://github.com/dearlordylord/5e-quint/issues/1660), a Thunder orb dealt 19 Thunder plus 7 Acid to one target, then 16 Thunder plus 13 Cold to the next. The first target made one DC 13 Concentration save for 26. A third target outside the Emanation took only Thunder. Only pairs among the orb’s own dice allowed a leap.

The [chained attack](https://github.com/dearlordylord/5e-quint/blob/75f46eccca/packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts) delegates the decision to the same hit procedure as other spell attacks. It supplies the target and attack number. On an apparent hit, the procedure asks for any missing choices. The resulting damage types are available to reactions. If Shield turns the hit into a miss, the table never rolls damage.

The [sequential prototype](https://github.com/dearlordylord/5e-quint/tree/77afeea390/research/1349/choice-timing) originally offered Shield first. Checking only HP would have missed that difference. A fresh implementer moved the choice before the response, checked the original roll against current AC and passed the chosen contributions to damage. The interpreter stayed unchanged. Shield leaves the sources intact. This test cannot tell us what should happen if a reaction ends an effect.

**Who rejects an answer from the future?** The shared hit procedure looks up its own answers among all the spell’s answers. It skipped a genuine Cold answer for the second target when the first target was still waiting for Acid. Runtime could then retain Cold for later. Even a batch beginning with the correct Acid could carry Cold past a Shield offer.

The [transaction](https://github.com/dearlordylord/5e-quint/blob/75f46eccca/packages/battle-runtime/src/battle-runtime-transaction.ts) checks each new damage type against the questions open after the preceding answers. A misplaced answer is a technical refusal. Declining Shield is a game decision and advances play. The distinction also matters for [repeated saves](migration.md#can-the-table-correct-the-last-answer).

The separation is incomplete. The parent still filters out choices handled by the hit, and the transaction knows which kinds of answers need this check. A blanket check broke [the release of a readied attack](https://github.com/dearlordylord/5e-quint/tree/77afeea390/research/1349/choice-timing). Test that caller alongside the next new choice before generalizing admission.

#### What can change before the Orb leaps?

**The first hit stands. The next attack reads the battle after the response.** The caster chooses Thunder for the Orb. The first target takes 19 Thunder from the Orb and 7 Acid from Conjure Minor Elementals. The matching Orb dice allow a leap. The target casts Hellish Rebuke and the Wizard takes 8 Fire damage.

| What the Wizard does         | What happens on the next hit                                      |
| ---------------------------- | ----------------------------------------------------------------- |
| Fails the Concentration save | The Orb deals 18 Thunder. Nobody asks about a bonus.              |
| Keeps Concentration          | The attacker chooses Cold. The hit deals 18 Thunder plus 13 Cold. |

In the [sequential trial](https://github.com/dearlordylord/5e-quint/tree/37b826cc5a61db8bf130e4223176a6834ffa117d/research/1349/damage-response), the attack waits for responses before returning the hit. The spell keeps its original type and dice. The response can end an effect without erasing the hit. The same call gives the final target a chance to react even if no leap follows.

```text
const hit = yield* ops.damage(roll, extras);
yield* ops.afterDamage(hit);
return hit;
```

The [attack and Orb loop](https://github.com/dearlordylord/5e-quint/blob/37b826cc5a61db8bf130e4223176a6834ffa117d/research/1349/damage-response/cast.ts.fixture#L83-L132) show the division of work. Adding the response left the loop and interpreter untouched. Binding the response to the damaged creature, checking reported visibility and resolving the save still took work. The trial uses a placeholder continuation to discover eligible responses and cannot handle another damage Reaction to Rebuke itself. See the [production comparison](migration.md#damage-before-the-next-target) for the consequences of suspending a real cast.

### What did a new source of damage force us to change?

A second implementer tried a confirmed hit inside Conjure Minor Elementals. The mark prototype asked for Orb's dice first. It was already too late to ask which damage type the caster wanted for the extra dice.

The shared procedure had to move the decision ahead of the first roll and let it ask its own questions.

```ts
const extras = yield * ops.extras();
const own = yield * roll(attacker, primary, base);
```

The [existing decision](https://github.com/dearlordylord/5e-quint/blob/c9f612d2a5/packages/battle-runtime/src/battle-reducer/spell-emanation-target-damage.ts#L201-L218) already knew which marks, Emanations and curses applied. Its adapter collected the answers locally. The driver and the procedure that applied damage stayed unchanged.

The caster chose Acid and dealt 19 Thunder plus 7 Acid. We reused the resulting world for an assumed hit on a second member of the Emanation. The caster chose Cold and dealt 16 Thunder plus 13 Cold. Orb kept Thunder. Outside the area or after Concentration ended, the first hit dealt just 19. Choosing Acid for both sources in a separate cast still kept their dice separate. This did not test an uninterrupted chain of two successful attacks.

### Who still owns the spell?

The first comparison started with the state at the old damage question. The new caller applied the hit and spent the right resources, but the engine offered no End Turn. The old caller still owned a pending action. A second owner cannot safely take over just because the state contains the right HP.

Starting from the original world required another step. The existing resolver established a legal initial hit in a separate control. The initial state alone lost `attackRollMadeThisTurn`. The candidate recorded that attack using the existing helper. Every field then matched the control except which procedure was pending.

The shared hit procedure asked for the rolls and save and returned the spell's own faces. The outer cast alone could spend the slot and Action. With a pair, it rejected a target without the leap range fact, accepted the correction and continued through a miss. With or without a leap, both save outcomes allowed a discovered End Turn through the transaction API.

### Where does the first attack start?

In [#1701](https://github.com/dearlordylord/5e-quint/issues/1701), the table chose an offered cast before either implementation had started the spell. The new procedure asked for a target, an orb type and an attack roll. An opening miss and a hit turned into a miss by Shield both recorded the attack. Neither requested damage. When a stronger roll still hit through Shield, the attack used the original roll against current AC. The table could end the turn after the spell finished.

The spell kept its Acid choice through three successful attacks from one level 2 slot. Conjure Minor Elementals added Acid on the first target and Cold on the second. The third target stood outside the Emanation. It took only the orb's damage. Even a pair there could not earn a fourth attack. The spell knew its leap limit and its own faces. The hit procedure found the current damage sources afresh. Runtime counted neither attacks nor leaps.

The old implementation provided a useful comparison and a bad expected answer. Against a marked target at 24 HP, it asked for the orb's 6 damage and skipped the extra die. The new procedure also asked for the mark's 3 damage and left 15 HP. Rolling 1, 2, 3 or 2, 2, 2 gave that result. Only the second roll allowed a leap. See [#1699](https://github.com/dearlordylord/5e-quint/issues/1699).

### When does a spell slot become unavailable?

A Wizard targeted themself with Chromatic Orb and rolled a natural 20. The prototype waited until all damage resolved to pay for the spell. That left the Wizard apparently free to cast Shield with a slot on the same turn. The defense succeeded. Paying for the orb then failed.

Three decisions belong to different owners.

- **Can this cast proceed?** The casting procedure handles any interruption that could prevent the expenditure. A declaration alone cannot settle this question.
- **Can another spell use a slot now?** Even before payment, a slotted spell that still needs this turn’s use can rule out a second one. The defense procedure checks what the defender can spend in the current working state. Another defender has a separate allowance.
- **May this attempt update the game?** Runtime must check that the transaction still owns the current revision. Two copies restored at one attack could each produce a valid successor. Rejecting a second click on either copy did nothing to prevent the other from finishing.

In this trial, the outer cast spent the Action and slot in its private state after the target and type were chosen, before rolling the attack. The ordinary availability check then excluded a second slot-funded spell by that caster. No self-target exception was needed. In the [original engine](https://github.com/dearlordylord/5e-quint/issues/1702), the table received an offer and then a refusal when it selected Shield. The [production fix](migration.md#which-cast-owns-the-slot) kept the later payment.

The trial also gave two attempts the same pending attack under one Runtime owner. The first answer advanced the game. The second attempt saw the current state and could not change it. End Turn succeeded on the winning session. Independent simulations can instead take different branches from the same immutable starting state. Each sees only its own changes. Neither gains permission to publish to the original game. This test did not arbitrate between processes or between old and new implementations.

In a separate recovery check, one Node process saved the game at the damage roll for a second target. The first attack had hit through Shield. A new process read the trusted V8 checkpoint, recovered the same question, applied the second hit and ended the turn. Shield, the spent Reaction and the first hit survived. This tested reconstruction on the same Node version. The file did not grant permission to update a shared session.

### What does Counterspell interrupt?

The [#1703 trial](https://github.com/dearlordylord/5e-quint/issues/1703) separates **declaring a spell**, **spending its slot** and **applying its effect**. A Wizard can lose the Action or Reaction used to cast a spell and keep the slot. A creature that successfully casts Counterspell spends a Reaction and a slot even if the other creature succeeds on its save.

Start with [Chromatic Orb](../../../packages/surface/content/chromatic_orb.dhall), [Shield](../../../packages/surface/content/shield.dhall) and [Counterspell](../../../packages/surface/content/counterspell.dhall). Their authored rules describe what repeats, what changes AC and which casting can be interrupted. Core decides when to evaluate them. The table supplies current distance and sight when an eligible observer needs them.

```mermaid
flowchart LR
  D["Dhall Unit"] --> S["Surface record"]
  S --> A["Admitted spell procedure"]
  A --> C["Core calls and local values"]
  C -->|bound operations| W["Private working state"]
  C -->|question| R["Runtime"]
  R -->|accepted reply| C
  R <-->|ask and answer| T["Table"]
  W -->|result| R
  R -->|current revision only| G["Next session"]
```

In this example C sees A casting the orb and declines to interrupt. A rolls a provisional hit against B. The roll is high enough to hit B without Shield and low enough to miss if Shield takes effect.

```mermaid
sequenceDiagram
  participant A as A · Orb
  participant R as Attack
  participant B as B · Shield
  participant C as C · Counterspell
  A->>R: Orb spends its slot. Roll once.
  R->>B: This roll would hit. Respond?
  B->>C: B spends a Reaction. Interrupt Shield?
  C-->>B: C spends a Reaction and a slot. B makes a Constitution save.
  alt B fails
    B-->>R: Keep B's slot. No AC change.
    R-->>A: Same roll hits. Deal 6 damage.
  else B succeeds
    B-->>R: Spend B's slot. AC increases by 5.
    R-->>A: Same roll misses. No damage.
  end
```

The declaration already gave C a chance to react. Countering Shield leaves both Reactions spent. A rejected save answer leaves the same save pending. Runtime can discard that failed computation without undoing the declaration or refunding either Reaction. Passing the declaration to the responding procedure need not create a permanent entry in the battle.

C could instead have interrupted the orb. If A failed that save, A lost the Action and kept the slot. No attack roll, Shield decision or damage question followed.

#### Who can still cast Shield?

Under the [one-slot rule](../../../.references/srd-5.2.1/spells.md#one-spell-with-a-spell-slot-per-turn), **each caster** can expend at most one slot to cast spells on a turn. A Wizard starts with two first-level slots, a Reaction and no prior slot use this turn. [Magic Initiate](../../../.references/srd-5.2.1/feats.md#magic-initiate) can grant one casting without a slot per Long Rest. A spell granted by the feat can also be cast with a slot.

The Wizard targets themself with Chromatic Orb. A natural 20 hits even through Shield. Cast Shield whenever offered. The six d8s show 1 through 6. The Wizard falls from 40 to 19 HP, spends the Action and expends one slot **in every row** of the [live and restored Runtime examples](https://github.com/dearlordylord/5e-quint/blob/79da675e7ea71e2210e8d83c9a7ea65cddb8ea9d/packages/battle-runtime/src/chromatic-orb-reactions.test.ts#L478-L622).

| Payment for Orb              | Possible sources for Shield | What the table sees    | Reaction or free use left     |
| ---------------------------- | --------------------------- | ---------------------- | ----------------------------- |
| Slot                         | Slotted only                | Go straight to damage  | Reaction                      |
| Free Orb from Magic Initiate | Slotted only                | Offer slotted Shield   | Neither Reaction nor free use |
| Slot                         | Free or slotted Shield      | Offer only free Shield | Neither Reaction nor free use |

Check the offered payment itself. Even checking HP, slots and Reaction together cannot distinguish the last two rows. Choosing a slot for Orb **despite having a free Orb** also goes straight to damage when Shield requires a slot. In that [laboratory control](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/slot-use.test.ts.fixture) the free Orb remains available.

**Why reverse the payments?** The [first laboratory change](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/action-only/battle.ts.fixture) let a free Orb lead to slotted Shield. Reversing those payments sent the Wizard straight to damage. The offer query discarded Shield without a slot. The defense also took the spell level from the slot. The [revised defense](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/defense.ts.fixture) takes the level from the chosen casting and shows its payment source. Both payments lead to the same AC increase. The attack loop and interpreter stayed unchanged.

**What if another mage counters the Orb?** On a failed Constitution save the Wizard loses the Action and makes no attack. [Counterspell](../../../.references/srd-5.2.1/spells.md#counterspell) expressly spares the slot. The [engine’s interpretation](https://github.com/dearlordylord/5e-quint/blob/79da675e7ea71e2210e8d83c9a7ea65cddb8ea9d/packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/spell-cast-interruption-reaction.ts#L1147-L1158) consumes the free use if the Wizard chose to cast through the feat without a slot. The laboratory produced a `castCountered` event and charged the other mage a Reaction and a slot. By contrast, an invalid Shield answer in the uncountered case published nothing and left the same choice open.

**Whose obligation is it?** The suspended casting owns it, whatever prompted the response. In [Grease and the readied Orb](migration.md#which-cast-owns-the-slot), the caster’s slot use must stay reserved for Grease even while another Wizard makes the attack. The [child asks which payments are available](procedures.md#which-facts-belong-to-a-casting). It need not know why the parent is waiting.

#### Read the procedures in play order

The [laboratory casting procedure](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/damage-response/casting.ts.fixture#L41-L67) calls a [declaration operation](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/battle.ts.fixture#L51-L155) that spends the Action or Reaction and reserves the turn’s slot use only for a slotted spell. On success the operation returns a function that settles the selected payment. That function reads the world **after** any response. Using the world from before the call would erase the opposing mage’s expenditure. Here `bound` lets the interrupter call the same casting procedure.

```ts
function* cast(casting: Casting): Rule<Outcome, InterruptionQuestion> {
  const started = declare(casting);
  if (started.tag === "refused") return yield* refuse(started.reason);
  const countered = yield* interrupted(read, started.casting, bound);
  const outcome = started.settle(countered);
  if (outcome.tag === "refused") return yield* refuse(outcome.reason);
  if (outcome.tag === "countered")
    events.push({
      tag: "castCountered",
      casterId: casting.casterId,
      procedureRef: casting.invocation.sourceProcedureRef,
    });
  return outcome;
}
```

The [attack in the same experiment](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/cast.ts.fixture#L77-L98) records that an attack was made even if Shield later makes it miss. It obtains the bonus damage choices before the response and finishes the hit’s damage responses before returning. Only a confirmed hit can trigger Multiattack Defense against the same attacker.

```ts
function* spellAttack<Roll, Extras>(ops: {
  roll(): Rule<Roll, Question>;
  hits(roll: Roll): boolean;
  record(): void;
  confirm(): void;
  extras(): Rule<Extras, Question>;
  respond(): Rule<void, Question>;
  damage(roll: Roll, extras: Extras): Rule<Hit, Question>;
  afterDamage(hit: Hit): Rule<void, Question>;
}): Rule<Hit | null, Question> {
  const roll = yield* ops.roll();
  const provisional = ops.hits(roll);
  ops.record();
  if (!provisional) return null;
  const extras = yield* ops.extras();
  yield* ops.respond();
  if (!ops.hits(roll)) return null;
  ops.confirm();
  const hit = yield* ops.damage(roll, extras);
  yield* ops.afterDamage(hit);
  return hit;
}
```

This distinction caught a mistake in the previous prototype. A Ranger had already gained protection against another attack while the table was still deciding whether to cast Shield. The protection persisted after Shield turned the hit into a miss. Separating the two operations kept the attack on record and removed the unearned protection.

#### What does a developer change?

| Change                                  | Owner                                           | Check                                                                                                                                                                  |
| --------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Handle a new way to interrupt a casting | Core developer working on the casting procedure | Try it against both an Action and a Reaction. The interrupted caller uses the same result.                                                                             |
| Change how pending calls are stored     | Runtime developer                               | Resume at the save, reject a stale reply and finish the turn from the only winning session. A rewrite is acceptable if the spell still needs no knowledge of recovery. |

Adding Counterspell in #1703 left the [#1701](https://github.com/dearlordylord/5e-quint/issues/1701) execution engine unchanged. It stored accepted answers, rebuilt calls on a private copy and checked the current revision before accepting a competing reply. The rules supplied the questions. The engine never chose a defender, a spell or a save result.

A fourth Wizard tested the same procedure one level deeper. D interrupted C's Counterspell. Restoring at C's save gave two branches. When C failed, C lost the Reaction and kept the slot. Shield took effect and B kept 40 HP. When C succeeded and B then failed, Shield dissipated and B finished at 34 HP. Both branches reached End Turn.

#### What does a restart reconstruct?

```mermaid
flowchart TD
  O["Original session and offered action"] --> P["Run the same Core procedures privately"]
  H["Accepted answers in order"] --> P
  P --> V{"Same actor, question and choices?"}
  V -->|no| X["Stop before changing the session"]
  V -->|yes| Q["Resume at B's save"]
  Q -->|wrong owner or stale answer| Q
  Q -->|valid answer| N["Resolve Shield and reuse A's roll"]
```

The trial retained the opening and accepted answers. It reconstructed the attack roll and the function returned by declaration. It did not serialize a JavaScript closure. Reconstructing an attempt gave it no authority to overwrite a newer game revision.

#### What still needs work?

An internal test passed B's Shield to another caster who also knew Shield. The first version accepted it. The revised binding looks up the offered procedure on the actor and checks the available resource and Reaction before changing anything. The caller still has to establish a valid trigger.

The #1703 prototype also granted some operations permission to replace the entire battle state. [Later trials](#what-must-survive-a-change-while-damage-waits) moved this power behind the damage operation. Target admission and damage choices still reconstruct existing fills, and Shield eligibility repeats some checks because the production query expects a continuation. Retire each workaround against a concrete case. Try to change an unrelated creature's HP, swap two damage sources or offer a second Reaction. Keep the checks that reject those mistakes when the adapter goes away.

### Which answers can travel together?

Distinguish a [legal group consumed by one call](migration.md#why-did-whispers-reject-the-spike-growth-roll) from [a mixed request with an invalid tail](recovery.md#why-did-the-order-question-come-back). The latter raises a separate question about how much to reject.

Two casts using the same battle ID, creatures, dice and previous answers accepted one another's replies in the prototype. A renamed mark even produced the same retained mechanics. The corrected driver took identifiers for the invocation and immutable starting snapshot from the caller. It rejected a foreign reply and accepted the correction. Independent production code still has to own that binding.

A separate synthetic test let two creatures answer independent saves in either order. One bad answer left the other creature's accepted answer intact. A group of three identical questions to one owner still needed three distinct request identities. The driver had to remember which member each answer satisfied. Only the procedure knew whether the combined outcome required another question. The synthetic test did not exercise production damage sharing.

The next comparison used Warding Bond. One hit dealt 9 Acid damage before resistance. The protected creature and the caster each took 4. Both were concentrating on separate spells. Damage handling asked for two saves together. Either creature could answer first. The remaining question kept its identity across a partial answer and recovery. HP stayed at 24 and 32 until both answered, then fell to 20 and 28. Each failed save ended only that creature's Concentration.

This is why a question ID cannot serve as the transaction revision. The second question stays valid while the game records the first answer. The revision must advance even though the second ID stays the same. Group requests only when answering one cannot change what the other creature must decide.

## Why does the engine reject an answer to its own question?

A creature fails its [Wisdom saving throw][rule-saving-throw] against [Command: Flee][rule-command]. It must spend its next turn moving away from the caster by the fastest available means. The table decides how the creature flees and moves it.

The target is also under an effect the test calls [weakening][weakening-setup]. It imposes [Disadvantage][rule-disadvantage] on [D20 Tests][rule-d20-test] that use Strength. At the end of its turn, the target can end the effect with a successful [DC][rule-difficulty-class] 12 [Constitution saving throw][rule-saving-throw].

[Ray of Enfeeblement][rule-ray-of-enfeeblement] is one example of such an effect. The test sets up part of the effect directly. The spell also subtracts 1d8 from damage rolls, for instance. All we need here is the separate save at the end of the turn.

```text
Caster's turn
  Command: Flee → The target fails its Wisdom save.
                  It must flee on its next turn.

Target's turn
  Engine → Table   The target must flee. Play out the escape.
  Table → Engine   The target runs 30 feet, leaving the caster's
                   reach along the way.
  Engine → Table   Does the caster attack the fleeing target?
  Table → Engine   No.
  Engine           Counts 30 feet of movement and clears the command.

  End of turn
   └─ Weakening is still in effect.
       └─ DC 12 Constitution save against weakening
           ├─ Success → Remove weakening.
           └─ Failure → Weakening remains.
```

When the caster declines the [Opportunity Attack][rule-opportunity-attack], the target still has to flee. By the time the save comes due, the target has obeyed the command. The save determines only whether weakening persists.

**Where the turn goes wrong.** The engine [chose Flee for replay][flee-replay] (`replaySubject: fleeAct.subject`). When the save arrives, the engine starts Flee again in a battle where it has already cleared the command.

```text
The table reports a successful save against weakening.
 ├─ Expected   Continue the end of the turn → Remove weakening.
 └─ Observed   Restart Flee → Check whether the command still applies.
                                Command gone → Reject answer (staleSubject).
```

The engine never gets to evaluate the save.

This pseudocode shows where execution needs to continue. Each `yield*` waits for a nested procedure to return. The sketch omits the details of the Opportunity Attack.

```ts
function* flee(command) {
  yield* askTable("The target must flee. Play out the escape.", command.target);
  yield* completeCommand(command);
  yield* endTurn(command.target);
}

function* endTurn(target) {
  if (hasWeakening(target)) {
    const saved = yield* askForConstitutionSave(target, 12); // Wait here.
    if (saved) removeWeakening(target);
  }
  // Resolve the remaining end-of-turn effects.
}
```

In this uninterrupted run, both calls are still on the stack when the table answers. The outer call is waiting for the inner one to finish.

```text
flee          Command fulfilled, waiting for endTurn to return
 └─ endTurn   Waiting for the save against weakening ← Answer goes here
```

On a success, `endTurn` removes weakening, resolves the other end-of-turn effects, and returns to `flee`.

The historical test for [#1335](https://github.com/dearlordylord/5e-quint/issues/1335) reproduces the rejection. Follow the [setup for weakening][weakening-setup], [association of the question with Flee][flee-replay], [rejected save][flee-refusal], and [removal of weakening on success][weakening-success].

[The fix for #1335](https://github.com/dearlordylord/5e-quint/commit/5133603f4) kept Flee replay. It preserved the command and the pre-movement state while waiting for the save, so the engine could accept the answer and finish the turn. Replaying Flee failed here because the earlier implementation had already cleared the command.

## What do we want to change?

[Issue #1349](https://github.com/dearlordylord/5e-quint/issues/1349) describes the common cause. After a Reaction, the engine checks earlier steps against a battle that has since changed. In the Command example, the command itself is gone. Developers add special checks to individual rules so the engine can recognize steps it already completed.

**We want rules to call one another without making each procedure reconstruct its own progress.** Flee calls the end-of-turn procedure. It needn't know which effects require saves. The procedure for weakening needn't know why the creature ended its turn.

The engine should deliver each answer to the procedure waiting for it. Can the same mechanism handle Reactions, including a Reaction to a Reaction? D&D rules still determine who can react, when, and what they spend.

### Why restart the game?

A restart tests whether the engine remembers enough about an unfinished action. Compare two runs of the same turn with identical answers.

```text
Uninterrupted   Ask about weakening → Success → Remove weakening
With restart    Ask about weakening → Save battle and exit
                                    → Load battle → Success → Remove weakening
```

The players and GM should see the same questions in the same order, have the same choices, and get the same chance to correct mistakes. Battle state and resource use should match. This should hold at every question, however often the game is saved. The historical rejection in #1335 needed no save or restart.

## Why does the attack procedure check for replay?

Under [ADR 0006](https://github.com/dearlordylord/5e-quint/blob/60e756bed/docs/adr/0006-battle-runtime-holes-do-not-expose-partial-state.md), the client supplied the answers so far, including Reaction decisions. The engine could run the action again from the beginning with those answers. This is **replay**.

[ADR 0009](https://github.com/dearlordylord/5e-quint/blob/5c8c0e37c/docs/adr/0009-battle-continuation-checkpoints-and-frontiers.md) gave Battle Runtime control over how to continue. Ordinary questions still used replay with accumulated answers. After a Reaction, replay began in a state that already included its consequences.

A level 9 Barbarian uses [Reckless Attack][rule-reckless-attack] and attacks with an axe using Strength. The Barbarian has [Advantage][rule-advantage] and no [Disadvantage][rule-disadvantage]. Before rolling, the player chooses [Brutal Strike][rule-brutal-strike], gives up Advantage on this attack, and rolls one d20 instead of two. A hit deals an extra 1d10 damage and allows the player to choose one Brutal Strike effect.

With bonuses, the attack totals 16 against [Armor Class (AC)][rule-armor-class] 15. The game pauses for the target to decide whether to cast [Shield][rule-shield].

```text
Settled    The Barbarian chose Brutal Strike. The attack total is 16.
Pending    Does the target cast Shield?
            ├─ No  → AC 15 → Hit  → Extra 1d10 and a choice of effect
            └─ Yes → AC 20 → Miss → No damage or effect
```

In both branches the Barbarian has already given up Advantage and the attack total stays 16. On a hit, the Barbarian could push the target 15 feet away with [Forceful Blow][rule-brutal-strike].

When the engine reenters the attack procedure, it reaches the roll conditions again. The [attack code](https://github.com/dearlordylord/5e-quint/blob/a910b6815a/packages/battle-runtime/src/battle-reducer/attack-main.ts#L2265-L2365) has two checks for this.

| Check                                      | Why the attack procedure needs it                                       |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| `replayingChosenBrutalStrikeRoll`          | Recognize an accepted roll for which the player chose Brutal Strike.    |
| `attackRollModeWasEstablishedBeforeReplay` | Skip validating the roll mode again if it was settled before the pause. |

The general attack procedure could wait for the Shield decision and compare the same 16 with the new AC. If the engine restores the Brutal Strike choice and the roll, the next feature won't need another check for whether it already happened before the pause.

### Where should replay begin?

If someone checked visibility before the pause, replay might need [a record of that check](https://github.com/dearlordylord/5e-quint/blob/a910b6815a/packages/battle-runtime/src/battle-reducer/subject-continuation-phase.ts#L37-L110) (`acceptedSubjectReplayEvidence`).

Who owns the history and how the engine restores execution are separate decisions.

| Restoration method                        | Caller owns the history | Battle Runtime owns the history  |
| ----------------------------------------- | ----------------------- | -------------------------------- |
| Replay from a root                        | Original ADR 0006       | Action journal proposed in #1349 |
| Resume an explicit interrupt continuation | Unexplored here         | ADR 0009                         |

Battle Runtime can keep control of accepted answers, Reaction order and resource use even if it reconstructs a call by replay. A replay implementation needs the battle at a starting point and the inputs accepted since then. Which starting point should it use?

| Starting point              | Consequence                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| Start of battle             | The work grows with every turn.                                                                |
| Start of turn               | End-of-turn effects can carry into the next turn.                                              |
| A D&D [Action][rule-action] | Movement and turn transitions fall outside an Action.                                          |
| The selected Battle Act     | Replay includes every Reaction the act provoked. This is a candidate for the root of a replay. |
| A nested procedure          | The engine must also restore the waiting callers, such as `endTurn` and `flee`.                |

Replay from a root gives us a reference for what the table should observe. **Only an implementation that replays needs to choose a root.** Rule authors should see the same behavior whichever boundary the engine picks. An engine that saves the computation where it paused can resume without a replay root at all.

## What does the engine need from the table?

### Who checks visibility for Hellish Rebuke and what goes in the log?

Rolls, player decisions, and GM observations come from outside the engine. Even if the engine always produces the same result for the same inputs, visibility can go missing in two ways.

| Where visibility was lost                                       | What happens                                                                                                                | Where to look                            |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| The session had the fact, but the log omitted it.               | Replay lacks an input. This caused a test of the log prototype to fail.                                                     | Check which inputs the engine records.   |
| Nobody asked whether the damaged creature could see the source. | The option to cast [Hellish Rebuke][rule-hellish-rebuke] disappears on the first run. Exact replay reproduces the omission. | Check which procedure asks the question. |

An independent review by Neon 4 identified the second failure in [#1338](https://github.com/dearlordylord/5e-quint/commit/605d5512bd9eaecf94523656a234f79efad6c338). Only some attacks checked visibility in advance.

**The procedure that needs a fact should ask for it.** Here, the procedure that checks whether Hellish Rebuke is available needs to know whether the damaged creature can see the creature that hurt it within 60 feet. A developer adding a source of damage shouldn't have to remember every feature that depends on visibility.

### When does an early answer become part of the battle?

In two attacks against AC 15, the table reports the same attack total. In the first run it volunteers damage too.

| First reply     | Engine asks                 | Target answers | Accepted history                 |
| --------------- | --------------------------- | -------------- | -------------------------------- |
| 17 and 8 damage | Cast [Shield][rule-shield]? | Yes            | 17 and the choice to cast Shield |
| 17 only         | Cast Shield?                | Yes            | 17 and the choice to cast Shield |

In both runs Shield raises AC to 20. The 17 misses.

The engine never asked for a [damage roll][rule-damage-roll]. The 8 stays out of the history and cannot carry over to the next attack. The prototype distinguished repeated Reaction questions by their order. How to match an answer to its question when the order changes remains open.

### Who plays out the escape?

An early sketch had the table supply a route for the engine to follow. If an opponent grappled the fleeing creature during an Opportunity Attack, how would the engine cancel the rest of the route?

That sketch gave the engine the wrong job. **The table chooses the route and moves the creature.** For Flee, the engine tells the table that the target must flee. The table needn't plan the entire route in advance or send it to the engine.

Consider another branch of the opening example. An opponent takes an [Opportunity Attack][rule-opportunity-attack] and chooses the [Grapple][rule-grappling] option of an [Unarmed Strike][rule-unarmed-strike]. The attack happens just before the target leaves [reach][rule-reach]. If the target becomes [Grappled][rule-grappled], its [Speed][rule-speed] becomes 0.

```text
Engine → Table   The target must flee. Decide how it does so.
Table            Plays out the escape up to the possible attack.
Table → Engine   The target is about to leave the opponent's reach.
                 The opponent attacks and tries to grapple it.
Engine           Resolves the Reaction using the rules and the table's answers.
 ├─ Grapple succeeds → Tell the table the target's Speed is now 0.
 └─ Grapple fails    → The table decides how the target continues to flee.
```

Neon 4 proposed letting a Reaction cancel the procedure that triggered it. In this example, the engine has no remaining route to cancel. It can apply the grapple and report the result. How to handle other events during movement remains open.

## What does each layer need to know?

The attack procedure decides when to offer a choice. Battle Runtime has to preserve the question and deliver the answer to the waiting call. For example, when the player forgoes Advantage for Brutal Strike, the choice belongs to the attack that prompted it.

The hypothesis is that ordinary calls, changes to battle state, and questions to the table can express every Reaction. D&D rules would determine when to offer a Reaction. The execution mechanism could handle the answer just as it handles a target choice.

### What changes during one call?

In this sketch, an [attack roll][rule-attack-roll] totals 16 against [AC][rule-armor-class] 15. The target casts [Shield][rule-shield]. The engine already accepted the roll. To find out whether the attack still hits, the procedure has to read the target's AC again.

```text
Attack    16 ≥ 15 → Hit
           │
           ├─ Reaction → Cast Shield → AC rises to 20
           │
Attack    16 < 20 → Miss
```

| What the engine keeps     | While waiting for the decision            | After the call returns     |
| ------------------------- | ----------------------------------------- | -------------------------- |
| World state               | Target has AC 15                          | Shield is active, AC is 20 |
| Value local to the attack | Roll totals 16                            | Still 16                   |
| Position in the procedure | Waiting for an answer inside the Reaction | Back at the hit check      |

```ts
function* resolveAttack(attacker, target) {
  const roll = yield* attackRoll(attacker, target);
  if (roll >= armorClass(target)) {
    yield* offerHitReactions(target);
    if (roll >= armorClass(target)) yield* dealDamage(target);
  }
}
```

The two AC reads and the single roll are deliberate. If the procedure reads AC once and keeps 15, even perfect restoration gives the wrong result. **The rule determines when to read a value. The execution mechanism keeps the values the rule needs across the pause.**

What must survive depends on the rule.

| Case                                | Settle now                                                                                                                                                                                     | Resolve later                                                                                                                                                                                                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Cutting Words][rule-cutting-words] | Identify the roll to change.                                                                                                                                                                   | Return the adjusted result of that roll.                                                                                                                                                                                                                                |
| [Uncanny Dodge][rule-uncanny-dodge] | On a hit, choose to halve the damage.                                                                                                                                                          | Once the damage is known, halve it and [round down][rule-round-down].                                                                                                                                                                                                   |
| [Brutal Strike][rule-brutal-strike] | Give up Advantage before rolling.                                                                                                                                                              | At level 9, a hit adds 1d10 damage and allows a choice of effect.                                                                                                                                                                                                       |
| [Holy Aura][rule-holy-aura]         | When a [Fiend][rule-creature-type] hits a protected target with a [melee attack][rule-holy-aura], it must make a [Constitution save][rule-saving-throw] against being [Blinded][rule-blinded]. | Under [project ruling A102](https://github.com/dearlordylord/5e-quint/blob/a910b6815a/docs/assumptions/rolls-hits-and-reactions.md#L406-L419), the attacker must save even if damage from that hit has already broken [Concentration][rule-concentration] on Holy Aura. |

A player can choose [Uncanny Dodge][rule-uncanny-dodge] before learning the damage. Until the damage roll, the procedure only needs to remember the choice to halve it.

```ts
function* resolveHitDamage() {
  // The attack hit. Nobody has asked for damage yet.
  const adjustment = yield* chooseOnHit(); // For example, "halve".
  const damage = yield* rollDamage();
  return applyAdjustment(damage, adjustment);
}
```

### How deep can calls go?

A Wizard is concentrating on [Fly][rule-fly]. An ally is [flying][rule-flying] 100 feet above the ground thanks to that spell. The Wizard ends a turn inside [Moonbeam][rule-moonbeam]. What happens to the ally if the Wizard loses [Concentration][rule-concentration]?

Place the rescuer within 60 feet of the falling ally with a clear view of them, for example on a nearby ledge. The enemy must see the rescuer casting within 60 feet. In this branch the rescuer tries to save the falling ally with [Feather Fall][rule-feather-fall]. An enemy responds with [Counterspell][rule-counterspell].

```text
End the Wizard's turn
 └─ Moonbeam
     └─ Wizard's Constitution save
         └─ Damage to the Wizard
             └─ Save to maintain Concentration
                 └─ Concentration lost
                     └─ Fly ends
                         └─ Ally falls from 100 feet
                             └─ Another caster casts Feather Fall
                                 └─ Enemy casts Counterspell
                                     └─ Constitution save ← Pause
```

The **caster of Feather Fall** makes the last save. That answer determines whether Feather Fall takes effect. Then the engine can resolve the ally's fall and eventually finish the Wizard's turn.

This is the nesting we want rules to support. The developer writing Moonbeam damage needn't anticipate Counterspell. The end-of-turn procedure can wait while someone rescues a different character.

The study checked individual steps against SRD 5.2.1. Whether the engine supports the whole scene remains unverified.

### When does a Readied Action run?

Suppose a guard uses [Ready](../../../.references/srd-5.2.1/rules-glossary.md#ready-action) to pull a lever when a scout steps onto a platform. The guard has chosen a perceivable trigger and a response. Ready also allows the guard to choose movement up to their Speed instead of an action. The opportunity to act expires at the start of the guard's next turn.

The table reports that the scout stepped onto the platform. That step completes the trigger, even if the scout plans to keep walking. The table may still be deciding the rest of the route.

```text
Scout finishes the triggering step
  Guard has a Reaction available and perceives the trigger
    Ignore it  → return to movement without spending a Reaction
    Act        → spend the Reaction and resolve the lever action
                 return to movement in the changed world
  Check whether the scout can keep moving
```

Ready puts the choice immediately **after the trigger finishes**. An Opportunity Attack has different timing, before the creature leaves reach. Core must know which point to use. The execution mechanism can run a nested call there and wait for its result. A rule requiring intervention outside any such point would challenge this proposal. The spell case adds a separate question about how long a value must survive.

### What remains after the Ready action ends?

The strongest objection in Neon 4's review concerned [Ready][rule-ready]. Where does a spell go if a Wizard readies it now and releases it on someone else's turn? The delay might suggest that the engine needs an asynchronous interrupt to resume Ready.

The SRD distinguishes casting from release. The Wizard chooses a perceivable trigger and casts a spell with a casting time of an action. The Wizard spends the casting resources then. Holding the magic requires Concentration and lasts at most until the start of the Wizard's next turn. When the trigger finishes, the Wizard can take a Reaction immediately or ignore it.

```text
Wizard's turn
  Ready → Cast Scorching Ray ← Counterspell can interrupt casting here
        → Spend casting resources and hold the spell
  Ready returns

While the spell is held
  The battle records the held spell.
  Concentration breaks now → The spell dissipates. Nothing remains to release.

Someone else's turn
  Trigger finishes → Wizard chooses to release and spends a Reaction
                   → A new call resolves the effects of Scorching Ray
  Concentration breaks after release begins → Release continues
```

**Project ruling.** [A190](https://github.com/dearlordylord/5e-quint/blob/9438820f7/docs/assumptions/rolls-hits-and-reactions.md#L497-L505) distinguishes losing [Concentration][rule-concentration] while holding the spell from losing it once release has begun. The caster doesn't cast the spell again at release, so release offers no second opportunity to Counterspell the casting. The [implementation examined](https://github.com/dearlordylord/5e-quint/blob/9438820f7/packages/battle-runtime/src/battle-reducer/damage-apply.ts#L347-L368) inspected `interruptStack` to tell whether release had begun.

Under A190, even a caster dropping to 0 Hit Points during release doesn't stop the remaining rays aimed at their chosen targets. Broken Concentration stays broken. For a spell that itself requires Concentration, its immediate effects resolve and its lasting effect ends. The ruling doesn't grant the caster another action or attack they have yet to begin.

**Proposed execution model.** Ready has completed. What remains pending is a fact about the battle. Record the held spell, its owner, its trigger, and its expiry in the world. When a procedure resolves the triggering event, it can offer the Reaction at the point the rules specify. If the Wizard accepts, pass the spell to a separate release call. That call can itself ask questions and return to the procedure handling the trigger.

An alternative would store a closure such as `world.ready(trigger, () => resolveSpellEffects(spell))`. That leaves a function to serialize even after its caller has returned. Under the proposal, the held spell becomes a local `ReleasedSpell` value when release begins. Losing Concentration can remove a spell still held in the world. It cannot erase the value the release call already received.

No Ready call needs to remain suspended across turns. No asynchronous interrupt needs to jump into an arbitrary point in another procedure or revive an old call. The delay is in game time. The rules tell us when to check for the Reaction. The representation of the held spell remains open.

## How can three rays test restoration?

In the main example for #1349, caster A aims all three rays of [Scorching Ray][rule-scorching-ray] at B, who has AC 15. This example works whether A chooses B three times or names all targets together. [When must the caster choose each target?](procedures.md#must-the-caster-choose-every-scorching-ray-target-up-front)

| Ray | Attack total | B's decision               | Expected result |
| --- | ------------ | -------------------------- | --------------- |
| 1   | 17           | Decline Shield             | 8 damage        |
| 2   | 18           | Decline Shield             | 6 more damage   |
| 3   | 16           | Cast [Shield][rule-shield] | AC 20, miss     |

Save the battle while B is casting Shield on the third ray. After loading and resolving the spell, B should have lost 14 [Hit Points][rule-hit-points] in total. Each “Cast Shield?” question belongs to a different ray. The first two refusals are settled. Neither can answer the third question.

**Separate proposed check.** Before A casts, an ally uses [Help](../../../.references/srd-5.2.1/rules-glossary.md#help-action) to distract B within 5 feet. A makes the next attack against B before the helper's next turn. Only ray one gains Advantage from Help. Restoring at ray two must neither restore the benefit nor carry the first Shield refusal forward. The numeric runs below give no evidence about Help.

### Nested Counterspell

Add two castings of [Counterspell][rule-counterspell]. C must see B casting within 60 feet, and D must see C casting within 60 feet. B, C, and D each spend a [Reaction][rule-reaction]. All three cast with spell slots. When Counterspell stops a spell, the caster keeps the slot for the stopped spell. Save at the first saving throw and load that same save in a fresh process for each branch.

```text
Calls on the third ray
A  Scorching Ray, attack total 16
 └─ B  Shield
     └─ C  Counterspell against B's Shield
         └─ D  Counterspell against C's Counterspell
             └─ C makes a Constitution save against D ← Pause
```

The caster whose spell is under threat makes the save. C answers first after loading.

```text
C's save against D
 ├─ Failure → C is stopped → B makes no save → Shield takes effect
 └─ Success → C proceeds → B's save against C
                            ├─ Failure → Shield is stopped → Ask for damage
                            └─ Success → Shield takes effect → Miss
```

Follow the returns when C fails.

```text
D  Counters C's Counterspell
C  Receives Countered → Returns NoChange for B's Shield
B  Applies Shield → AC rises to 20
A  Compares the original 16 with 20 → Miss
```

C spent a Reaction on the attempt even though Shield was unaffected. D only has to return the spell's outcome. D never needs to find B's call on the stack or rewrite the next step of A's attack.

| Saves                     | What the table sees                                          | B's Shield slot | C's Counterspell slot | D's Counterspell slot |
| ------------------------- | ------------------------------------------------------------ | --------------- | --------------------- | --------------------- |
| C fails. B makes no save. | D stops C's spell. Shield takes effect and the ray misses.   | Spent           | Kept                  | Spent                 |
| C succeeds. B fails.      | C stops Shield. The engine asks for damage on the third ray. | Kept            | Spent                 | Spent                 |
| C and B succeed.          | Shield takes effect and the ray misses.                      | Spent           | Spent                 | Spent                 |

In every branch the first two rays have already dealt 14 damage. Both refusals of Shield stand. If the table gives an invalid answer to either save, the engine should keep that same question open. Resource use should stay exactly as it was before the invalid answer.

Both standalone designs reproduced all three branches from a JSON save at C's question. An independent check compared each design against expected questions, costs and outcomes across 1,890 complete histories. Six admitted Surface profiles supplied Scorching Ray at slot levels 2 and 3 and Eldritch Blast at character levels 1, 5, 11 and 17. The scene fixed who could counter whom. [Production execution and fresh-process recovery](https://github.com/dearlordylord/5e-quint/issues/1664) remain unverified.

### What did the eight rules require?

We sketched Shield, Counterspell, Cutting Words, Uncanny Dodge, Ready, Holy Aura, Brutal Strike and Scorching Ray against SRD 5.2.1, project rulings and the code at `9438820f7`. Five capabilities sufficed for the rule authors in these sketches.

1. Compute a value from known inputs.
2. Read a fact from the current battle.
3. Apply a consequence to the battle.
4. Ask the table for an external input.
5. Call another procedure and receive a typed game value. The call can finish without asking the table anything.

| Did the sketches need this?                                     | Finding                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------ |
| Nested calls and local values that survive a pause              | Yes. The attack still has its roll when Shield returns.      |
| Access to another call's stack or control over where it resumes | No. Counterspell returns an outcome to its caller.           |
| A special interrupt operation in the execution mechanism        | No. Core calls the procedure at the point the rules specify. |
| A rule that checks whether execution is replaying               | No. Brutal Strike uses the choice made before the roll.      |
| Arbitrary closures stored in the battle                         | No. Ready leaves a held spell in the world.                  |

This is evidence from sketches. A rule that requires a sixth capability would force us to revisit the hypothesis.

## How do we know what to save?

Return to the Shield question without Counterspell. Consider only the hit decision. After the answer, the attack procedure passes its result back to the procedure resolving ray three.

```text
Before pause   roll = 16, target = B
Question       Cast Shield?
After answer   Compare 16 with B's current AC
Next           Return the outcome to the caller of the attack procedure
```

Continuation-passing style (CPS) makes the work after the answer explicit. Here `done` stands for the continuation of the outer call, the work it still has to do.

```ts
ask(question, (answer) => {
  applyReaction(target, answer);
  const hit = roll >= armorClass(target);
  return done(hit); // Continue resolving the ray with the hit result.
});
```

The closure keeps `roll`, `target`, and `done` in process memory. Ordinary JavaScript can't write that closure to JSON and read it back in a new process. One option is to replace the function with data and let an interpreter execute the indicated step. This technique is called **defunctionalization**.

```text
Attack frame
  step    = Apply the answer and check the hit again
  roll    = 16
  target  = B
  return  → Scorching Ray frame
               step = Receive the attack result for ray three
```

Writing a frame by hand for every feature would put restoration back in the hands of each rule author. A compiler can use **liveness analysis** to identify the values needed after a pause. An interpreter can save its own stack. With replay, the engine starts with the battle state at the beginning of the chosen interval and recomputes those values using the logged answers.

### What does the execution mechanism see?

```text
One step
 ├─ Done → Return the result
 └─ Question → Wait for an answer
     ├─ Answer rejected → Stay on the same question
     └─ Answer accepted → Take the next step
```

This describes the interaction with the table independently of how the engine stores state. From outside, the engine still takes state and input and returns state and a result. Inside, a question can arise at any depth. We can compare two executions by their questions and answers even when one recomputes earlier steps.

## What did a new process restore?

In a simplified Counterspell experiment, the program paused inside a nested call. The same save produced both outcomes. In one run the original spell was countered. In the other it proceeded.

The [probe script](experiments/dquickts/probe.sh) builds dquickts at `6a051e88d97c0c9fdeb8c204b97d14d641ccf557` and a `probe.c` that uses helpers from `tests/snapshot/test_snapshot_api.c`. The calls `cast('A')` and `counter('B')` each increment a shared counter once. Inside the second call, `pause()` suspends execution through `JS_SuspendCall`. The first process writes a snapshot to `save.bin` and exits. Two fresh processes then read the same snapshot and pass different answers through `JS_ResumeWith`.

The [reproduction instructions](experiments/dquickts/README.md) describe the build requirements. The [recorded output](experiments/dquickts/observed) shows that the call arguments and counter survived restoration. `./probe 0` returned `A/countered/2` and `./probe 1` returned `A/proceeds/2`. In both runs the nested call returned a result to its caller. The probe didn't test the rules of Counterspell, external side effects, or the three-ray scene.

[Issue #1349](https://github.com/dearlordylord/5e-quint/issues/1349) also reports six failed MCP tests with an outdated codec in the journal prototype. The VM experiment leaves recovery of a live Reaction through MCP unverified.

The study also examined [Racket Stateless Servlets](https://docs.racket-lang.org/web-server/stateless.html) for saved continuations and ran an [inkjs](https://github.com/y-lohse/inkjs) example with a choice inside two nested calls. [Board Game Toolkit](https://drock07.github.io/board-game-toolkit/guides/reactions/) supplied an example of nested Reactions. [Game on, Yasuki!](https://game-on-yasuki.readthedocs.io/en/latest/design/systems/triggers-and-the-cascade.html) supplied an example of changing effects before they take effect.

## Which decisions remain?

How should a developer write a rule, and how can the engine continue it in a new process? These choices can vary independently. For example, a TypeScript generator can express the order of calls. After a restart, the engine could run the generator again with an answer log.

| Approach                        | How execution resumes                                                 | What to check                                                                  |
| ------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| TypeScript generators and a log | Run the code again with accepted answers.                             | Does the log include every external fact? Can a resource be spent twice?       |
| Runtime snapshot                | Load the stack and local values.                                      | Which values and external resources survive a restart?                         |
| Build-time transformation       | Compile ordinary TypeScript into explicit frames the engine can save. | How will developers debug the source and maintain diagnostics and source maps? |
| Interpreter                     | Save the position and stack of the interpreted program.               | What restrictions does this place on rule authors?                             |
| Checkpoints and a log           | Restore a snapshot and replay only the steps since then.              | Where can replay be shortened without losing the callers' context?             |

Neon 4 made two proposals with different aims.

- **For storage**, save the stack explicitly and use the log to verify the result.
- **For a first experiment**, write procedures as TypeScript generators and restore them by replaying the log. This tests how well sequential code suits the rules without building a compiler.

A TypeScript transformation would have to recover the loop position, locals and return point. If a callback pauses inside an untransformed native `map`, transforming the callback alone leaves the caller on the native stack. We deferred this option pending a reason to restrict such calls and maintain compiler diagnostics and source maps.

### Which ideas work together?

- **Interaction Trees** let us compare what the table sees when internal steps differ. The question-or-result model is enough for this discussion.
- A **Free Monad** can represent a program as operations and continuations. **Tagless Final** describes it through an interface of operations with different implementations. Both leave continuation storage open. Having a language for individual Units in Surface doesn't by itself require another language in Core.
- **Delimited continuations** give access to part of the remaining computation. For Counterspell, returning `Countered` was enough. No example so far requires exposing delimited continuations to rule authors. The engine could still use them internally.

### How to test a candidate after comparison

When [production migration resumes](migration.md#current-frontier), follow the [paid cast](#where-should-implementation-start) with the same [three-ray scenario](#how-can-three-rays-test-restoration) for each candidate.

1. Play every Scorching Ray branch without restarting. Check hits, damage, Reactions, and slots against the tables. Two identical runs can share a mistake, as the rejected save in #1335 illustrates.
2. Repeat each branch with the same answers. Restart the process at each question in turn. Check the outcomes against the tables. Report the first difference in questions, battle state, or resource use compared with uninterrupted play.
3. If those checks pass, measure response time. First increase history length at a fixed call depth. Then increase depth at a fixed history length.

[#1349](https://github.com/dearlordylord/5e-quint/issues/1349) reports 20 ms before the journal and 72–79 ms with it for the slowest response in a five-headed Hydra scenario. The measurement conditions could not be reconstructed. Those figures can't tell us how history length or call depth affects latency.

We still need to define acceptable latency. If replay costs too much, compare a full execution snapshot with intermediate checkpoints.

## What the study left open

### Effect in TypeScript and algebraic effects

The [live probes](procedures.md#what-did-effect-and-the-generator-actually-buy) now show how each interpreter handles a bad Shield answer. The [hit isolation test](procedures.md#why-should-the-trace-be-a-null-b-null-a) shows why a typed service alone is insufficient.

An earlier sketch used `ReadFact`, `RequestInput` and `ApplyConsequence`. The [current candidate](procedures.md#what-can-a-procedure-read-or-change) separates reading state from asking the table and leaves the vocabulary open. For the third Shield decision a live handler waits for the table. A replay handler would consume the third accepted decision at the matching occurrence, leaving the earlier refusals attached to their own rays. That replay path remains a design requirement for a log implementation. The live probes did not exercise it. The [later replay experiment](#what-did-replay-reproduce) checked occurrence matching on Orb. The [standalone trials](#nested-counterspell) later covered the three rays.

### What would restricting direct reads of BattleState buy?

WARNING · Direct BattleState reads. The [hit experiment](#which-mistakes-can-a-rule-make) limited what an extra damage rule could do. It did not compare read interfaces for all of Core. The initial proposal barred procedures from reading battle state directly. A later version allowed controlled reads of the current immutable state without letting procedures replace it at will. The [AC example](#what-changes-during-one-call) shows when to read a value again. To resolve this, show a mistake a complete ban prevents that controlled reads still allow. Compare the extra operations required to prevent it.

Rules examples draw on [SRD 5.2.1 by Wizards of the Coast LLC](../../../.references/srd-5.2.1/attribution.md), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The examples and diagrams adapt the rules to illustrate the design questions.

[rule-orb]: ../../../packages/surface/content/chromatic_orb.dhall
[rule-elementals]: ../../../packages/surface/content/conjure_minor_elementals.dhall
[rule-brutal-strike]: https://5e.tools/classes.html#barbarian_xphb,state:feature=s8-0
[rule-command]: https://5e.tools/spells.html#command_xphb
[rule-counterspell]: https://5e.tools/spells.html#counterspell_xphb
[rule-cutting-words]: https://5e.tools/classes.html#bard_xphb,state:sub_lore_xphb=b1~feature=s2-0
[rule-feather-fall]: https://5e.tools/spells.html#feather%20fall_xphb
[rule-fly]: https://5e.tools/spells.html#fly_xphb
[rule-hellish-rebuke]: https://5e.tools/spells.html#hellish%20rebuke_xphb
[rule-holy-aura]: https://5e.tools/spells.html#holy%20aura_xphb
[rule-moonbeam]: https://5e.tools/spells.html#moonbeam_xphb
[rule-opportunity-attack]: https://5e.tools/actions.html#opportunity%20attack_xphb
[rule-ready]: https://5e.tools/actions.html#ready_xphb
[rule-scorching-ray]: https://5e.tools/spells.html#scorching%20ray_xphb
[rule-shield]: https://5e.tools/spells.html#shield_xphb
[rule-unarmed-strike]: https://5e.tools/variantrules.html#unarmed%20strike_xphb
[rule-uncanny-dodge]: https://5e.tools/classes.html#rogue_xphb,state:feature=s4-1
[weakening-setup]: https://github.com/dearlordylord/5e-quint/blob/a910b6815a/packages/battle-runtime/src/command-delegated-end-turn.test-support.ts#L19-L46
[flee-replay]: https://github.com/dearlordylord/5e-quint/blob/a910b6815a/packages/battle-runtime/src/unit-profile-admission-command-movement-options.test.ts#L931-L969
[flee-refusal]: https://github.com/dearlordylord/5e-quint/blob/a910b6815a/packages/battle-runtime/src/unit-profile-admission-command-movement-options.test.ts#L999-L1016
[weakening-success]: https://github.com/dearlordylord/5e-quint/blob/a910b6815a/packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts#L3341-L3350
[rule-action]: https://5e.tools/variantrules.html#action_xphb
[rule-advantage]: https://5e.tools/variantrules.html#advantage_xphb
[rule-armor-class]: https://5e.tools/variantrules.html#armor%20class_xphb
[rule-attack-roll]: https://5e.tools/variantrules.html#attack%20roll_xphb
[rule-blinded]: https://5e.tools/conditionsdiseases.html#blinded_xphb
[rule-concentration]: https://5e.tools/conditionsdiseases.html#concentration_xphb
[rule-creature-type]: https://5e.tools/variantrules.html#creature%20type_xphb
[rule-d20-test]: https://5e.tools/variantrules.html#d20%20test_xphb
[rule-damage-roll]: https://5e.tools/variantrules.html#damage%20roll_xphb
[rule-difficulty-class]: https://5e.tools/variantrules.html#difficulty%20class_xphb
[rule-disadvantage]: https://5e.tools/variantrules.html#disadvantage_xphb
[rule-flying]: https://5e.tools/variantrules.html#flying_xphb
[rule-grappled]: https://5e.tools/conditionsdiseases.html#grappled_xphb
[rule-grappling]: https://5e.tools/variantrules.html#grappling_xphb
[rule-hit-points]: https://5e.tools/variantrules.html#hit%20points_xphb
[rule-reach]: https://5e.tools/variantrules.html#reach_xphb
[rule-reaction]: https://5e.tools/variantrules.html#reaction_xphb
[rule-round-down]: https://5e.tools/variantrules.html#round%20down_xphb
[rule-saving-throw]: https://5e.tools/variantrules.html#saving%20throw_xphb
[rule-speed]: https://5e.tools/variantrules.html#speed_xphb
[rule-ray-of-enfeeblement]: https://5e.tools/spells.html#ray%20of%20enfeeblement_xphb
[rule-reckless-attack]: https://5e.tools/classes.html#barbarian_xphb,state:feature=s1-1
