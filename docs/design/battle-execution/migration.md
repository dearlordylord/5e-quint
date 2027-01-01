# Migrating Core procedures one at a time

[Issue #1349](https://github.com/dearlordylord/5e-quint/issues/1349) · [Why this approach](README.md#why-migrate-one-procedure-at-a-time) · [Draft criteria and phase 3 triage](https://github.com/dearlordylord/5e-quint/issues/1661)

## Current frontier

Production stays native. Use the following comparison to inform [phase 4](#phase-4-extend-a-shared-attack). Its original exit conditions still apply. The decision to scale in [phase 5](#phase-5-decide-whether-to-scale) remains open.

### Why did Whispers reject the Spike Growth roll?

Production at [8e90dd4eef](https://github.com/dearlordylord/5e-quint/blob/8e90dd4eef/packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts) could return to the original damage event after movement. The question was whether the author could write what follows movement without assembling the Opportunity Attack replay. A callback in the Command prototype did that. Dissonant Whispers initially needed one rule file and no changes to the eight frozen files shared with Command. That comparison ended too early.

The Bard casts [Dissonant Whispers](../../../.references/srd-5.2.1/spells.md#dissonant-whispers). A Druid fails the Wisdom save. The Druid knows the [Spike Growth](../../../.references/srd-5.2.1/spells.md#spike-growth) they cast and has no safer route away. Whispers requires the safest available route. The spikes deal 2d4 per 5 feet travelled even when a spell compels the move. A Wizard has readied a response to damage.

```text
Whispers deals 12. Druid keeps Concentration.           30 → 18 HP
  Druid spends Reaction to move. Bard attacks and misses, spending Reaction.
  Move crosses 15 feet of spikes.                      waiting for 6d4
    Six ones deal 6. Druid saves again.               18 → 12 HP
  Move returns. Its save is complete.
Whispers offers the Wizard Ready for the original 12. Wizard declines.
```

The native Whispers paths in the comparison skipped the spikes. Preserving that result would preserve a rules error. The first shared version asked for 6d4, then Whispers read the reply as a second parent damage roll and returned `staleSubject`. Routing the reply to Move fixed the clean run. Restoring at the dice question exposed another failure.

| Input at the restored question                           | What the trial retained                                                      | Next observable difference                                                           |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Try to change the original 12 to 13                      | The first routing fix kept 12 HP damage but copied 13 into the child history | A valid later save failed. The Wizard never got the offer.                           |
| Same attempt, record only fills Move confirmed consuming | Parent damage stayed 12. The child accepted nothing from that attempt.       | The same dice question remained. Six ones and the second save led to Ready at 12 HP. |

Both Concentration saves had the same Hole ID. Runtime needed the particular call as well. Returning a question again did not by itself prove that the attempt was harmless. The second version ignored the extra answer. [Whether to reject a whole submission](recovery.md#why-did-the-order-question-come-back) is a separate decision.

**Did Topple erase the original offer?** In a separate production control at `3aed203daf`, the Bard hit for 4 and the target failed the Topple save. The Wizard declined Ready on those 4 and received a fresh offer on the original 12. The first observer searched for a condition string and reported that Topple failed. The snapshot's `prone` boolean was true at both windows and after completion. Inspection of the movement code explains why the declared 30-foot walk stops. The public trace alone did not show the distance.

**Would accepting only one answer work?** In the Command: Approach control, the creature crossed 10 feet of spikes after a missed Opportunity Attack. An independent restored run exposed a d8 penalty on the damage roll. The original restored call accepted four ones on 4d4 and a 1 on that d8 together. Three damage left 27 HP. One Concentration save and one parent save followed. Movement cost 20 feet. Rejecting every extra fill would lose a legal group. The fixture supplies the penalty and the later Constitution save through a separate weakening effect. Spike Growth itself grants neither.

**What actually disappeared?** In the local ER trial, `movement-procedures.ts` reported consumed answers to `owned-movement-return.ts`. The FG copy removed `movementThenAfterDamageSequence` and its handlers. Relative to ER this removed 34 lines and added three across six files. Relative to production the full trial still added 663 and removed 135 across 13 product files, including a new 257-line helper. Runtime binds the call and reconstructs its parent. Whispers still selects the route, accounts for the Reaction and reconstructs the original damage event. A correct native repair would also have to carry that event through mandatory area damage.

Runtime typechecking and eight tests in five files passed on the deletion copy. The generated MCP descriptor still named the old variant. These local checks did not rerun MBT or qualify publication. The container artifacts were `1349-codex-fg-delete-special-continuation` under `/tmp`, especially `es-command-batched-child.test.ts` and `es-whispers-unaccepted-parent.test.ts`, and the sibling `1349-codex-fh-tests.log`. The later Command fixture used a level-three Wizard. An earlier fixture gave a level-one Wizard second-level slots. Treat the earlier run as a diagnostic.

### Can the parent immediately call again?

The synthetic FJ test in `/tmp/1349-codex-fj-sequential-calls` makes the parent start call 1 as soon as call 0 completes. The reply still names call 0. The FK control in `/tmp/1349-codex-fk-sequential-restore` reproduced this live and after restoration. Probing the second call separately exposed a real question of the same kind. The owner rejects entry with `invalidFill` and “The reply belongs to another waiting child call.” The first observer expected one entry and saw two. The corrected test checks the binding on repeated entries. Its pass reproduces the refusal. This is a constructed caller, with no claim that a published spell takes that path.

**Would clearing the reply suffice?** The FL copy deleted `frame.reply` immediately before returning control to the parent. In both runs the second entry no longer carried the old reply and its isolated probe produced a dice question. The transaction still returned `invalidFill` where the test expected `needsHoles`. It now reported a repeated roll followed by an answer to no open question. The two failures in `/tmp/1349-codex-fl-tests.log` rule out that change alone. In that copy, `sendsAnswerAheadOfRoll` compares the new Hole IDs with kept and submitted fills for the same subject. The second call asks for the same dice as the first. A retained roll looks open again and the first call's later answer looks premature. Keep the guard against genuinely premature answers. The missing distinction is which call owns each occurrence.

**The second answer now works. Does the parent finish?** The FY trial in `/tmp/1349-codex-fy-call-context` changed the transaction check. It compares the retained root, subject, admitted calls and accepted answers. Only when the first call has returned, all submitted answers belong to it and a later call owns the displayed question does the guard stop comparing rolls across calls. No new saved field or change to a game rule was needed for this step.

| Synthetic Command caller                   | First failure or next question                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------- |
| Reply still bound to call 0                | Refusal before call 1 can ask                                                     |
| Clear the reply only                       | The repeated-roll guard rejects the transition                                    |
| Use the existing history to separate calls | Call 1 accepts its own damage roll. The d8 penalty and Concentration save follow. |
| Answer the parent's end-of-turn save       | The same save appears again instead of settlement.                                |

The FZ observations in `/tmp/1349-codex-fz-observed-{live,restore}.json` agree. Five existing controls passed. Both new completion tests failed and the package typecheck reported errors in the earlier experimental tests. This moves the first observed failure. It establishes neither the cause of the repeated save nor a published rule that needs two consecutive calls.

A call index alone did not retire the old reply. [Compare a repair with native execution](ROADMAP.md#how-much-of-the-engine-should-change) before extending the mechanism. Misty Step would give weak evidence because its interruption precedes teleportation and no parent decision follows. [Shield followed by Bardic Inspiration](procedures.md#shield-and-bardic-inspiration) already has a native owner. Rewrapping it would remove no obligation from the Bardic Inspiration author.

### What would a fair native comparison cost?

The initial native trial at `8e90dd4eef` stopped before implementation. Its special continuation can retain the original damage event. A pause in Move does not by itself say which submitted answers Move consumed. The shared trial had already changed that contract. Requiring native code to make do without the same information would charge only one side for the problem.

The comparison then allowed **both** candidates to report confirmed consumption. The native FU version in `/tmp/1349-codex-fu-native-phase-projection` passed typechecking. In the FV runs the restored 6d4 answer failed the repeated-roll guard even on the clean path. The run that also tried 13 stopped at the same point. Neither reached the original Ready choice. The earlier shared version did reach it. Comparing code size now would reward an incomplete path.

The native phase already stores parent and child answers separately. The guard reads them together. Test whether restricting that comparison to the active phase preserves the first 12, admits the 6d4 and rejects answers ahead of an open roll. Keep the grouped Command control. If this works, one Whispers pause needs no general history to distinguish those answers. A completed first call and a waiting second call pose a different problem. Price the shared consumption check separately from that extra history and from reconstructing the parent's damage event.

### What can a readied weapon borrow from Ray?

[Ready Ray](experiments/core-ray-ready/README.md) established that a selected shared attack could affect public play. [Shield against Ray](experiments/admitted-step-boundary/ready-shield/README.md) tests the important split. Keep the accepted roll. After the defense, compare it with current AC. In [the focused runs](experiments/admitted-step-boundary/ready-shield/README.md#qualified-defense-components-and-combined-replay), total 14 hits AC 10 if Shield is declined and misses AC 15 if accepted. Total 15 still hits after Shield. [Reusing AC 10](experiments/admitted-step-boundary/ready-shield/900-stale-ac-arm.log) made selected Ray ask for damage at 14 while native Ready still passed. An implementation that always cancels the hit on Shield would fail at 15.

A second spell could pass through the same entrance. A weapon exposed the assumption that a pending attack had to come from `releaseReadiedSpell`. Removing only that restriction changed the result at `011d17572f`. The replacement at `0f225efba7` matched the attack to its waiting caller. A generic success would lose the adjusted roll or damage reductions. The first shared run at `427a4a3c46` stopped on two local declarations of `hit` before any test ran. Only after `11821ce99b` could the comparison test behavior.

The laboratory weapon adapter (`candidate-readied-weapon.ts` at `73a6445b7e`) supplies preparation, defense and settlement to the same `resolveOrderedHit`. The weapon still applies damage. Delegating the entire attack would leave native code deciding the hit, so the selected tests fail if that resolver runs. Counting calls was misleading because the engine also explores offers the table discards.

| Same readied longsword total of 14 against B at 30 HP | Observed live and after restoration                                        |
| ----------------------------------------------------- | -------------------------------------------------------------------------- |
| A tries to answer for B, then B casts Shield          | Refuse A without changing the battle. B spends a slot and keeps 30 HP.     |
| B declines Shield                                     | Reject 9 on a d8. Accept 4 for 7 damage. B keeps 23 HP and spends no slot. |

Both branches took one attack roll and let B continue moving and end the turn. Removing Core’s second hit check made the attack ask for damage where Quint expected it to finish after Shield. Declining still worked. Both MCP surfaces also played the two branches. This establishes reuse of the hit decision for one weapon contribution. Ordinary attacks and ordering between independent contributions remain open.

### Why does Hellish Rebuke finish before the attack can return?

The first return check required a readied spell. Matching the pending hit let a weapon receive the adjusted roll and reductions too. But recognizing a list of native continuation shapes failed again at `8ae8f37e45`. Given the requested distance and sight, 8 longsword damage took B from 30 to 22 and offered Hellish Rebuke in native play. The selected attack rejected that damage answer and left B at 30. At `f45c449604` Core specified when it needed the defense result and Runtime checked which call owned the return. Both accepting and declining Rebuke worked without adding a Rebuke case.

Now give A a club with Slow. Under [A90](../../assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step), B’s damage Reaction precedes A’s optional mastery. At `5e08e4092f` closing the Reaction window required the native call to be finished. Its next question made Runtime reject the last damage answer as stale.

```text
B moves. A releases the readied club attack.
  A deals 5 to B (30 → 25).
  B casts Hellish Rebuke. A fails the save and takes 11 (30 → 19).
  Rebuke is finished. B spent one slot. The attack still owes A “Use Slow?”
  Use → one speed reduction on B. Decline → none. HP stay 19 and 25.
Only now does the attack return. B can end the turn.
```

We expected to need another record of the unfinished work. Native `primaryAttackFollowUp` already kept it. Runtime retained the waiting caller until its own checkpoint was back on top. Fresh processes restored the same Slow question and completed both branches (`315ee71bb5`). At `73a6445b7e` the caller stayed suspended through an invalid answer, resumed once on correction and could not resume again on reuse of the completed transaction.

### Can a second readied attack start while the first waits?

Keep the club attack. Each creature starts at 30 HP. C has readied a longsword for when A damages B. The table reports that trigger while B can still respond. After C attacks, B decides whether to respond. Only after B has answered and A has resolved Slow can A’s attack return to B’s interrupted movement.

```text
A deals 5 to B (25 left). B’s response waits.
  C attacks A for 7 (23 left). C’s attack finishes.
B gets the original response back. Rebuke deals 11 to A (12 left).
A chooses Slow. Both Ready responses clear. B can end the turn.
```

With A selected and C native, this worked live and restored (`6402fa8844`). Runtime refused a copied return binding and even A’s real binding while C still owned the top checkpoint. The returned battle stayed unchanged and allowed a retry.

At the wave B checkpoint, selecting the same shared weapon procedure for both refused C (`ac62587cea`). C’s offered attack had a later checkpoint. Dropping checkpoint equality alone still failed because two suspended steps of A’s **one attack** counted as a caller and its parent. Simply finding A somewhere on the stack could skip another selected caller.

At `eb6a5315c6`, `selectedCoreChildCanBegin` checks the current checkpoint and `coreActivationsMatch` checks retained calls. Steps of one route share an outer checkpoint. Across routes, the nearest selected caller below C must match A. The same implementation completed the trace live and restored, with all three Reactions and one slot spent, one Slow effect and C still at 30 HP. A stale Ready record in the all-native research control also occurred without C. The separate master probe (`a5e374b964`) cleared A’s Ready without C, so the research observation cannot establish a production defect.

**Open question.** Does the relationship survive a different selected implementation? This experiment still requires the same implementation. Keep the fight fixed, vary only C’s implementation and require the same return to B. As a separate control, try to return past an intervening selected caller. Require refusal with a usable retry. The Quint comparison at `edb3aabe63` specifies the same-implementation case. Its separate negative test inserts a synthetic caller. That test cannot establish that a third creature can reach the same position in play. A passing trace alone cannot show that the next author can do this without changing Runtime or that migration gets cheaper.

### Can a selected Move silently change implementation?

[Yes on 5155](experiments/admitted-step-boundary/scoped-non-hit/opportunity-attack-fallback/README.md). Start at 22 HP. Move 5 feet through Spike Growth with dice 2 and 2. Select a callee that always refuses. Without an Opportunity Attack the step refuses at 22. Decline an offered attack and the step instead leaves 18 HP and offers Ray. The selected callee never ran. Saving only the pending decision lost who must finish the step.

Bind selection for the life of that step. If the implementation is unavailable, refuse instead of substituting another. The scoped repair entered research integration `d59cf9c8e3`. Later `ff4915f0d6` checks the returned checkpoint and `e1225f2bc9` registers the comparison. Corrupting only the returned value distinguishes this check from observing a private intermediate result. This evidence covers the selected path. It gives no blanket guarantee for every movement source.

### What if a creature disappears while a hit waits?

[Fire Bolt had already hit](experiments/counterexamples/leaving-battle/README.md). A Reaction dropped the attacker's familiar. Removing it immediately erased the pending damage and restored the action. Delaying removal preserved the hit but left some readers treating the absent familiar as present. The two obligations differ. Exclude it from new choices immediately and preserve everyone else's unfinished work. Earlier models dropped creatures only between steps, so only a comparison that removes one inside a step can expose that error. The recorded Ice Knife and Cleave limits remain separate.

### How to read the earlier migration trials

**Keep the current transaction in charge.** [The production rehearsal](#production-rehearsal) found that a reconstructed parent could return the right HP and still leave the Wizard unable to end the turn. Delegating the entire settlement passed but moved no rules. Keep the new execution path isolated.

The latest [mixed Quint comparison](#metamagic-mixed-quint-bridge) covers Action, Quickened and Seeking in both call directions. It preserves one owner and corrected returned retries in process. At that checkpoint, fresh-process recovery and exclusive publication were next. The later results below qualify the previous resolver; the shared-Core checks are linked above. The production route remains unchanged.

The [first production branch](#first-shared-calculation) moved one real calculation inside that transaction. The [second branch](#a-choice-on-each-hit) delegates a fresh choice on each hit. The [third](#damage-before-the-next-target) lets the first target respond before the next attack. The [fourth branch](#which-cast-owns-the-slot) accounts for a slot owed during hit and damage responses. A failed save exposed a different way to suspend the same obligation. When migration resumes, test which caster owes a slot across responses before extending the approach.

Keep the admission question open for answers submitted alongside a readied attack’s spatial facts. Require [a correction on the returned transaction](#can-the-table-correct-the-last-answer) before judging a route.

A spell in the [laboratory](README.md#what-can-change-before-the-orb-leaps) can delegate damage without managing recovery. The production procedure still knows where to resume. Check SRD coverage and interactions separately. An inventory of individual rules can miss combinations such as Shield suppressing an apparent hit. An [earlier proposed check](#which-cast-owns-the-slot) holds back combinations of roles, payment and nesting from the implementer. How to sample the wider SRD remains open.

In [#1703](https://github.com/dearlordylord/5e-quint/issues/1703), [the same casting procedure](README.md#what-does-counterspell-interrupt) handled the original spell, a defense and the spell interrupting it. The execution engine stayed unchanged. Revisit shared defense eligibility when a second production caller needs it. Replace the old target and damage-choice fill scans with operations on one target and one hit. Retain the spatial checks and the identity of each source. Require one transaction owner across all entry points. A restored attempt must lose the right to publish when another reply advances the same game, even if a sibling question stays open.

**Defer [#1691](https://github.com/dearlordylord/5e-quint/issues/1691).** The [Wizard demo](../../../packages/app/src/battle-scene/wizard-battle-demo.ts) sends the save, then resends it with the damage roll. The caller maintains the history. Runtime may need an internal execution primitive without needing a second public continuation protocol. When migration resumes, decide whether to move those callers to transactions or give the direct route an owner for the waiting call. Until then, keep the [payment checkpoint](#phase-1-transaction-review). Track [the Peerless Aim failure](https://github.com/dearlordylord/5e-quint/issues/1692) before [#1677](https://github.com/dearlordylord/5e-quint/issues/1677) assesses readiness.

Both initial cast entries and the readied release still use the existing implementation in production. Only the isolated prototype crosses between implementations. Remove each adapter when both sides use the same call protocol. Compare against current master and record the decision in [#1349](https://github.com/dearlordylord/5e-quint/issues/1349) before switching. [ADR 0011](../../adr/0011-battle-procedures-and-recovery.md) remains proposed. [ADR 0009](../../adr/0009-battle-continuation-checkpoints-and-frontiers.md) and [ADR 0010](../../adr/0010-battle-pending-procedures-derive-from-execution-requests.md) govern the current engine.

## How two implementations can coexist

1. **Keep one live route per procedure.** Contributors keep shipping on the active route. Build the candidate alongside it behind the same entry contract. Share the world model, Surface interpretation and rule calculations wherever possible. Select the route at admission and keep it for the call. A nested call may use the other route.
2. **Compare in isolation.** Give the candidate a private copy of the same starting state and recorded table observations. Only the live route may ask the table, publish effects or commit costs. Compare requests, choices, corrections, state and costs after each input. Stop at the first mismatched request. Never feed a later answer into it. Check both runs against expected outcomes since they can share a bug.
3. **Keep one transaction owner.** Runtime owns the active request, accepted answers and committed costs. While a legacy child runs, its checkpoint belongs to that invocation. The parent waits for the result. Prove that reconstruction preserves the child's changes exactly once. Keep adapters out of game rules. Never switch implementations halfway through a call.
4. **Catch up with contributors.** The migration owner records the compared master revision. Before switching, inspect intervening changes to the procedure and shared dependencies, bring across new behavior and regression cases, then repeat the comparison on current master. Classify differences as regressions, intended fixes with independent evidence, or unresolved. Unresolved differences block the switch.
5. **Switch and remove.** Route all covered entries to the candidate and delete the replaced path and dedicated recovery data together. If a switch fails, revert that change and revisit the boundary. Each temporary adapter needs an owner and a removal condition.

## Review after every step

A phase can span several PRs. Review each independently testable step. Follow the [project checks](../../../CONTRIBUTING.md) and preserve the Quint to production MBT comparison.

- What prediction could have failed? Which observable result or counterexample changed our confidence?
- What can a rule now do without help? Which knowledge, branches or stored facts disappeared? Where did the remaining complexity go?
- Which independent procedures had to change? What happened when a fresh agent tried a similar change with only the rule and its immediate contracts? Which defects survived until independent tests or play?
- Which criteria did we weaken? For each problem, record a fix and regression case, a deliberate tradeoff with a reason to revisit it, or a blocker.
- Can we leave the product here safely? What would we choose today if the work already spent were free to discard?

To judge whether migration is shrinking the old path, consider tracking remaining legacy families, special continuation forms, crossings between implementations and rules that forced interpreter edits. Crossings can rise while the first procedures move. If they keep rising as families leave, reconsider the boundary.

Append a review below with the revision and evidence. Choose **continue**, **adjust**, **reconsider** or **stop**. Name the next experiment and what would change the decision. Update the frontier above. Put lasting reasons and reversals in the BEDR and link formal decisions in the [ADR index](../../adr/README.md).

## Phases

Phases 0–3 define the initial work. Reorder or resize phases 4–7 as the evidence changes.

### [Phase 0](https://github.com/dearlordylord/5e-quint/issues/1662). Map the first boundary

**Hypothesis.** We can replace how a procedure continues while keeping its game calculations.

Map callers, nested calls, continuation variants and their owners. Trace one accepted answer through Runtime, MCP, save and restore, Quint and the production MBT driver. Consult the draft criteria now. Record expected questions, costs and outcomes for the first scenarios, current exceptions, response times and the conditions measured.

**Exit** when the first cut names every entry point, the code to remove and the tests that would catch a lost or repeated step. **Stop** if two owners can commit the same outcome.

### [Phase 1](https://github.com/dearlordylord/5e-quint/issues/1663). Resume a paid cast across the boundary

**Hypothesis.** A new procedure can call an existing one and resume after a save without recognizing its own past.

Switch the ordinary Action and Quickened Bonus Action entries for the initial Vampiric Touch cast together. Reuse the [readied Ray test](../../../packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts). Restore at the Concentration save and again at the parent damage roll. Retry a rejected answer. Include a separate case where Seeking spent the last Sorcery Points. Whether Concentration holds or breaks, finish the hit, heal once and charge one slot. Only maintained Concentration permits another attack next turn. Exercise the reverse call direction with an existing parent and a converted child.

**Exit** when both directions agree with uninterrupted play and all initial cast routes can shed `paidSiphoningSpellCastForReplay` and `siphoningSpellCastCommitCheckpoint`, including their save plumbing. **Stop** if the adapter needs an equivalent spell-specific record or publishes a child's effects twice.

### [Phase 2](https://github.com/dearlordylord/5e-quint/issues/1664). Try a different procedure and deeper calls

**Hypothesis.** The same interpreter handles ordered hit effects and nested spells.

Move both `attackHitOrderReplay` sites together. Preserve earlier pushes and relocations through failed saves and spells triggered by hits. Run [three rays and nested Counterspell](README.md#nested-counterspell) on both MCP surfaces. Restart in a fresh process at each question. Compare all three branches with the expected costs and uninterrupted play, including invalid answers and retries. Use Quint and MBT to check production transitions against independently derived outcomes.

**Exit** when `attackHitOrderReplay` and `attackHitOrderResumedAfter` disappear and the first two rays still deal exactly 14 damage before the third resolves. **Stop** if the interpreter needs to recognize these rules.

### [Phase 3](https://github.com/dearlordylord/5e-quint/issues/1661). Calibrate the design checks

**Hypothesis.** Checks can distinguish a rule that owns a decision from one that reconstructs past execution.

After the phase 2 review, bring [#1661](https://github.com/dearlordylord/5e-quint/issues/1661) onto the implementation frontier. Have a fresh agent derive a list of criteria from the design decisions, both production migrations and historical failures before seeing the draft. Compare the lists. Ask the agent to review its own conclusions against counterexamples and flag omissions, contradictions and preferences mistaken for requirements. Reconcile the differences in the issue. Classify obligation separately from verification method. Design deterministic checks and Hapsland reviews with positive and negative examples. Plan implementation in separate issues. Record misses, false alarms and which findings need a human decision.

Two checks from the TypeScript probes still need production verification.

- **Payment and Reaction.** Battle Runtime must reject duplicate settlement, another caster's reservation and a closed reservation. Check slot and Reaction costs separately. After a Retry, the corrected answer must settle the original cast once. [Payment probe](procedures.md#can-the-procedure-spend-the-same-reaction-twice).
- **Current AC after Shield.** In production MBT, compare Quint traces with the same roll. Declining Shield gives a hit. Accepting Shield raises AC enough to give a miss. Reusing the old AC must fail this comparison. [Lifetime probe](procedures.md#what-can-a-procedure-read-or-change).

**Exit** with a prioritized implementation backlog and the minimum checks required before phase 6. **Stop** promotion of any check that rewards a particular syntax while missing the underlying mistake.

### [Phase 4](https://github.com/dearlordylord/5e-quint/issues/1665). Extend a shared attack

**Hypothesis.** Independent rules can share an attack without learning about one another.

Move [Brutal Strike through Shield](README.md#why-does-the-attack-procedure-check-for-replay) and the [Orb and Elementals scene](README.md#what-survives-the-leap-to-f) into production tests. Keep the original roll, read current AC and resolve damage Reactions before the next leap. Have another implementer add [Uncanny Dodge](README.md#what-did-adding-uncanny-dodge-cost).

**Exit** when `replayingChosenBrutalStrikeRoll` and `attackRollModeWasEstablishedBeforeReplay` disappear, only Orb's dice trigger leaps and Dodge halves combined damage once without changing either spell. **Stop** if a new damage source must anticipate its responders.

### [Phase 5](https://github.com/dearlordylord/5e-quint/issues/1666). Decide whether to scale

**Hypothesis.** The next family will cost less to move as shared procedures mature.

Compare actual effort, removed special cases, adapter growth, review findings and MCP and MBT results. Set a latency budget before [varying history length and call depth independently](README.md#how-to-test-a-candidate-after-comparison).

**Exit** with a recorded decision and evidence. **Stop** expansion if costs exceed the budget or crossings keep multiplying. Consider changing recovery alone, moving the boundary or ending the migration.

### [Phase 6](https://github.com/dearlordylord/5e-quint/issues/1667). Move one family at a time

**Hypothesis.** Each move shrinks the remaining dependency on legacy execution.

Put the minimum checks into use first. Order the remaining attacks, spells, saves, damage, Concentration, Ready, movement and turn boundaries by the phase 0 dependency map. Reassess after each family.

**Exit each family** with one active implementation, passing behavior checks and its obsolete recovery paths removed. **Stop** if the next move requires another permanent adapter.

### [Phase 7](https://github.com/dearlordylord/5e-quint/issues/1668). Retire the old execution path

**Hypothesis.** No live caller still needs legacy recovery.

Remove remaining adapters, continuation variants and special replay evidence. Simplify serialization and reconcile ADRs and formal models. Follow the [old saves policy](../../../CONTRIBUTING.md#old-saves).

**Exit** when a caller audit finds one execution path and production MBT and MCP scenarios still pass after removal. **Stop** if any supported call loses its pending question or committed cost.

## Review history

- **Planning baseline at [cca073788](https://github.com/dearlordylord/5e-quint/commit/cca073788). Adjust.** [Prototype results](README.md#what-did-replay-reproduce) support testing sequential procedures. They leave mixed calls and production recovery unverified. Start with one paid cast before changing the shared weapon attack. Phase 0 remains open.

### Mixed-call review

**Phase 0, [#1670](https://github.com/dearlordylord/5e-quint/issues/1670), cca073788. Adjust.** A legacy interrupt already resumes its parent. Wrapping the entire interrupt as a returning child would give the parent two ways to continue. In the simulation, the readied Ray had already reached the Vampiric Touch damage question when the second return was attempted. This is a migration risk. No production double spend was observed.

Test a single choice of recipient inside [closeInterruptCheckpoint](https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts#L948-L979). After closing the frame and recording the handled occurrence, route the result either to the existing continuation or to the waiting converted caller. Preserve object outcomes and enclosing interrupt completion. Check that [transaction completion](https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-runtime-transaction.ts#L4014-L4053) cannot resume the same caller again.

The probe simulated both crossing orders with both Concentration outcomes. Swapping the owner of two dice requests could leave final HP unchanged. Compare the owning call and request occurrence before consuming each answer, including retries. In production, restore inside the Ray, reject an invalid save and verify a single return to the paid hit. Use a separate legacy parent for the reverse test. At this review the ownership map and baseline were still outstanding.

### Paid cast review

**Phase 0, [#1669](https://github.com/dearlordylord/5e-quint/issues/1669), cca073788. Adjust.** Source inspection found that [Action](https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-reducer/spells-resolve.ts#L2481) and [Bonus Action](https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-reducer/spells-resolve.ts#L4676) both consult the paid cast record. The first hit owns its settled roll and cost. Losing Concentration removes the next turn's repeat but cannot undo that hit. Preserve the live effect for the repeat separately.

The [existing test restores at the Reaction offer](https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts#L1373-L1484), before the Ray begins. At the two later restore points verify that the Ray takes the Wizard from 18 to 14 HP once, the Fighter goes from 30 to 24 and the Wizard heals to 17 on either save outcome. Check the slot, action cost, Metamagic and Reaction separately. When both routes switch, replace the missing-checkpoint assertion with a mismatched payment or request test, retain the refund check and regenerate the MCP continuation descriptor.

### Phase 0 review

**[Phase 0](https://github.com/dearlordylord/5e-quint/issues/1662), cca073788. Adjust.** Try one replacement alongside the current implementation. The [existing transaction log](https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-runtime-transaction.ts#L2232-L2284) can rebuild the legacy checkpoint. It has yet to show that a waiting caller can recover without that checkpoint. The experiment earns a switch only if the special payment record disappears, the child returns once and the existing transaction remains the sole owner of committed effects. If the adapter recreates the record, reconsider the boundary.

All three [production Runtime cases](https://github.com/dearlordylord/5e-quint/blob/cca073788/packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts#L1324-L1484) passed. The paid hit completed on both save outcomes. After the Seeking reroll and successful save the caster still had zero Sorcery Points. The tests restored at the offer and checked next-turn availability. The timing fixture also restored state inside the Ray and at the parent damage request, without continuing play from those copies.

Still missing are a failed save with Seeking, the Quickened route in this scene, rejection followed by correction on restored calls, a fresh process through both MCP surfaces and a Quint driver comparing this sequence against production. The [related MBT work](https://github.com/dearlordylord/5e-quint/issues/1585) needs the actual transaction, including the answer after the save. An independent expectation must catch a repeated spend even if both executions agree.

[Timing baseline and reproduction](experiments/paid-hit/README.md). At the nested save, restoring the existing transaction took a median 50.4 ms without Seeking. Submitting the failed save to an already live transaction took 5.5 ms. These operations serve different purposes. Measure ordinary answers separately from restoration before deciding whether to reconstruct on each answer.

### Phase 1 return review

**[Single return experiment](https://github.com/dearlordylord/5e-quint/issues/1676), `0fb3e19da3` with the [paid hit fixtures](https://github.com/dearlordylord/5e-quint/pull/1680). Adjust.** In [#1674](https://github.com/dearlordylord/5e-quint/issues/1674) a foreign answer ID entered history while the real save still appeared open. Runtime then rejected the correct answer. The [retry fix](https://github.com/dearlordylord/5e-quint/pull/1678) checked foreign IDs before treating an answer set as incomplete. Only the Runtime regression exercised that exact correction with Seeking and a failed save. All seven paid hit cases reached damage on the original cast. A failed save removed only the next turn's repeat. Shield, declining the Reaction and having no offer covered three more paths.

The candidate ran Touch through the existing readied release into converted damage. The eleventh case began with an existing Ray caller. It rejected the other Ray's answer despite identical dice. Counting returns exposed an earlier version where the converted child never ran. Forcing a second delivery failed the guard. These crossings used one interrupt.

The candidate rebuilt the entire transaction prefix for every live answer. It kept one history and omitted the initial cast's dedicated payment record, but the rule still branched on interruption. It bypassed independent layer checks to restore the paid parent's question. [Separate deriving the question from validating it](README.md#who-can-ask-for-damage-after-a-reaction). Repeat the failed save with a corrupt inner layer and a valid outer session. Stop if accepting the correct save requires weakening validation. Live cost, fresh-process recovery and production parity remain open.

### Phase 1 procedure review

**[Integrated experiment](https://github.com/dearlordylord/5e-quint/issues/1682), `79820ff94c`. Adjust.** A synchronous generator took over after the roll and payment. The existing cast, Seeking and readied release stayed in place. Ray, Shield, declining and having no offer all used the new procedure. The first integration matched ten recorded scenarios, but its driver repeated the rule's sequence and looked up callbacks in module state.

The next experiment dispatched the operations the procedure requested. The waiting call carried its own binding. Saving removed the callbacks and retained the chosen route. Restoration rebuilt the binding from accepted operations. A missing binding rejected the reply. Two branches from one paid hit could independently accept Shield and decline it.

A [test with two defense reads](README.md#which-world-does-a-reconstructed-call-read) exposed a lost local value.

In a different test we initially blamed the old fill format for refusing a second roll. The procedure actually called `dealNecroticDamage` twice. The first call prepared 6 damage. The adapter allowed only one pending result to combine with healing, so it rejected the second call **before looking for a fill**. Neither creature's HP changed. This showed a spell-specific assumption in the adapter.

A synthetic `driveTouch` probe removed the legacy Runtime. A target started at 30 HP with one use of a defense that absorbed 2. Rolling 6 left 26 HP and no defense. Restoration, a stale first reply and an invalid 7 on the second d6 all left that position intact. A fresh 3 left 23 HP, or a fresh 6 left 20. Replaying each branch on a private copy from 30 HP reproduced both results. The [transaction test](#phase-1-transaction-review) then checked question identity at the real boundary.

### Phase 1 Core comparison

**[Standalone experiments](https://github.com/dearlordylord/5e-quint/issues/1690), based on `79820ff94c`. Continue with a narrow integration test.** Each author added the same previously unseen procedure to the other design. Both passed. The generator variant reused the existing operations. The other needed a new combination of grants because healing was available only after a particular spell's response.

The [combined design](README.md#what-does-a-procedure-need-to-yield) preserved the generator loop and bound grants outside the procedure. Four finite scenarios covered 214 pending prefixes and 2,795 completed paths. These include a simplified paid hit and synthetic procedures. This led to the [transaction experiment](#phase-1-transaction-review). Could Runtime reject an answer for the wrong occurrence after restoration without making the rule count earlier answers?

### Phase 1 transaction review

**[Boundary experiment](https://github.com/dearlordylord/5e-quint/issues/1682), `79820ff94c`. Adjust.** On `314b8d829c` with [the retry fix](https://github.com/dearlordylord/5e-quint/pull/1678) and [the regression tests](https://github.com/dearlordylord/5e-quint/pull/1680), the candidate matched all ten recorded scenarios. Two identical d6 questions could pause separately on a real transaction. An answer to the first could not satisfy the second. Retrying from the rejected result and branching from a detached save both worked. A synthetic child could also change HP before asking again. These scenarios used test grants and accepted one answer at a time.

The same synchronous loop handled damage from a readied Ray under an existing caller. On the return path to the original cast, restarting from the wrong state [undid the Ray](README.md#which-world-does-a-reconstructed-call-read). The corrected adapter starts the waiting request after the response. A separate case targeted a concentrating creature. While the table owed its save, the target and caster still had 12 and 18 HP. After either answer they had 6 and 21. The original caller healed only after the damage procedure returned.

Deleting the code that writes `siphoningSpellCastCommitCheckpoint` left the tested transaction routes green. A direct call to `resolveBattleRuntimeSubject` followed by `resolveBattleRuntimeInterrupt` then rejected a declined Shield because the slot had already been spent. This blocks removing the checkpoint while the direct protocol remains live. The adapter also still expects a particular damage and healing sequence. A common generator loop alone cannot establish that a new rule needs no changes to the adapter.

A replacement that turns a miss into a hit differs from a reroll. Peerless Aim changed the result of a roll that still missed on its own. On unmodified `314b8d829c`, declining Shield made the engine [ask whether the spent ability was available again](https://github.com/dearlordylord/5e-quint/issues/1692). When [#1691](https://github.com/dearlordylord/5e-quint/issues/1691) resumes, preserve the accepted decision while allowing the attack to consult defenses that can still change. The [standalone comparison](README.md#what-does-a-procedure-need-to-yield) later tried a caller that stopped after damage. That leaves the production adapter untested for this case.

### Production rehearsal

**Adjust.** Keep the existing [linked damage calculation](https://github.com/dearlordylord/5e-quint/blob/7fc1b91ee8/packages/battle-runtime/src/battle-reducer/spells-resolve.ts#L3860-L3876) and [settlement](https://github.com/dearlordylord/5e-quint/blob/7fc1b91ee8/packages/battle-runtime/src/battle-reducer/spells-resolve.ts#L3995-L4049) together. At this point [the waiting call has already been removed](https://github.com/dearlordylord/5e-quint/blob/7fc1b91ee8/packages/battle-runtime/src/battle-reducer/replay-continuation.ts#L191-L219). An experimental parent starting from the pending battle [lost that transition](README.md#can-the-wizard-end-the-turn). A helper inside settlement preserved it.

We tried a helper that takes the caster, a hit and a function to apply damage. Its caller can accidentally supply a different hit from the one that function applies. The inline version uses one local value for the application and the healing amount. Removing just the healing left the Wizard at 14 instead of 17 in all seven rows. Removing the entire extraction restored the passing original. The tests establish the need for healing and give no reason to ship the helper.

| Check at 7fc1b91ee8                                                                                       | What we observed                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Action, Quickened and Seeking with both save outcomes, plus Seeking with a failed save and a stale answer | Each row ran live and restored. Both implementations matched at the parent damage question, settlement and three successive End Turns. Only a maintained save allowed the repeat.                                                                                                                                                         |
| Instrumented accepted parent damage replies                                                               | Each of 14 attempts per implementation calculated linked damage, finished HP application and healed once. Restoring the pending damage question recomputed the Ray. These are calls during evaluation, not counts of external writes.                                                                                                     |
| Separate Shield eligibility extraction                                                                    | Both callers agreed on available slots, no Reaction, a slot already used this turn, exhausted slots and a defender without Shield. Only one caller was in production. On this baseline the original caster could still get [an unusable Shield offer](https://github.com/dearlordylord/5e-quint/issues/1702) before the slot is reserved. |

The experiments ran in disposable worktrees. The prepared MCP scenes exercised adjacent behavior. [#1677](https://github.com/dearlordylord/5e-quint/issues/1677) still owns the exact paid hit through both tool surfaces and production MBT. The tests here do not authorize switching routes.

#### Can the table correct the last answer?

In [#1708](https://github.com/dearlordylord/5e-quint/issues/1708) we changed only [the existing Runtime test](https://github.com/dearlordylord/5e-quint/blob/7fc1b91ee8/packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts#L1535-L1560). After the Ray save, restore at the original Touch damage question. A roll of 1, 2 and 3 settles. From the same starting point, repeat the exact accepted Ray save against the current Touch subject. The battle and question look unchanged. Send that same damage roll using the returned session and transaction. The engine rejects it because the Concentration answer is for the wrong target. Both Action rows failed, regardless of the save outcome.

Then we checked [the retained answers](https://github.com/dearlordylord/5e-quint/issues/1708#issuecomment-8130574940). The completed Ray save was absent from the original Touch answers and present in the returned ones. We repeated the check across all seven rows above. All seven rejected the correct damage roll, both immediately and after restoring the returned transaction. The clean live and restored controls settled in every row.

The seven-row comparison above previewed that repeated save but then continued from the earlier transaction. It therefore missed this defect shared by the compared routes. [#1674](https://github.com/dearlordylord/5e-quint/issues/1674) concerned a stale answer while the Ray save itself was pending. Exercise the next legal input from every returned retry, including an apparently unchanged question. Require the complete outcome of the clean branch and keep legitimate partial answers to grouped saves.

### First shared calculation

**Continue inside the transaction.** The [#1699 implementation](README.md#what-moved-into-the-existing-engine) replaces the chained attack's separate damage total and shares its hit contributions with ordinary attacks. It keeps the original owner for interruption, cost and completion. No Surface record, stored answer or interpreter branch changed. The [experimental implementations](https://github.com/dearlordylord/5e-quint/tree/8920415fa3/research/1349) remain separate.

On `dd4d46a7c9` the MCP tools omitted the marked target's extra damage. The same [four cases on each of two tool surfaces](https://github.com/dearlordylord/5e-quint/blob/04c0334aa7/packages/mcp/src/chromatic-orb-hunters-mark.test.ts) reached `end_battle` with the [candidate](https://github.com/dearlordylord/5e-quint/commit/6f7ca5282c71936fd623ecdcadc59d62b08c6bcf). Two covered the target keeping or losing Concentration after one hit for 9. A third leapt to another target and checked whose mark qualified. The critical hit requested 6d8 and 2d6. Runtime tests also corrected missing and malformed dice on the returned transaction. The existing chained attack MBT passed but does not put the mark and the orb together. That comparison with Quint remains open.

A mark adds known dice. An Emanation can ask the attacker to choose the type of its extra damage. Hold the orb's type fixed, let two targets inside the Emanation receive different extra types, then attack a third outside it. The last hit must ask no extra question. Check whether adding that choice leaves the leap rule and transaction machinery untouched.

### A choice on each hit

**Keep the shared decision. Adjust admission.** The [#1660 branch](https://github.com/dearlordylord/5e-quint/commit/52d32eb2f6) uses the [same hit procedure](README.md#when-does-the-attacker-choose-cold) for a spell that leaps. Adding a choice left the leap rule, Surface and saved data unchanged. The parent still separates hit answers from cast answers. The transaction gained a check for damage type choices. Requiring another such check for every new kind of answer would move the problem into Runtime.

The [Runtime cases](https://github.com/dearlordylord/5e-quint/blob/52d32eb2f6/packages/battle-runtime/src/chromatic-orb-chained-spell.test.ts) reject the second target’s answer on the first hit, alone and before the correct answer in a batch. A valid batch reaches the damage roll. A Shield offer blocks further choices until the defender responds. The [tool scenarios](https://github.com/dearlordylord/5e-quint/blob/52d32eb2f6/packages/mcp/src/chromatic-orb-elementals-play.test.ts) play ten scenarios through each of the two interfaces. Against two creatures immune to Fire, both hits still dealt their Thunder damage. Fourteen of the twenty plays failed on the preceding branch because the extra contribution or choice was missing. Six controls passed there. All twenty reached `end_battle` on the candidate. The chained attack Quint model still lacks Emanation membership and the bonus choice.

Before changing admission again, require a readied attack to accept its spatial facts, a rejected batch to leave a usable retry and a pending Reaction to block future choices. [PR #1710](https://github.com/dearlordylord/5e-quint/pull/1710) changes the same function. A [combined check](https://github.com/dearlordylord/5e-quint/blob/77afeea390/research/1349/choice-timing/combined-admission.patch) for these two kinds of answers passed 137 focused cases in a separate checkout. The two branches still conflict. No interpreter switch follows from this trial.

### Damage before the next target

**Adjust the production route. Keep one transaction responsible for the cast.** In [#1659](https://github.com/dearlordylord/5e-quint/issues/1659), the old resolver collected damage events and offered Reactions at the end. With three defenders it could make all six expected offers and still get the order wrong. The [candidate](https://github.com/dearlordylord/5e-quint/blob/b1525e59859bc713afc8b9530f95040fbf6ab310/packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts) finishes each hit’s damage Reactions before asking where the spell leaps. Completed hits establish who was hit and which dice earned the leap. They must never trigger a second offer.

Moving the offer earlier exposed three mistakes.

- A batch could include the next target before the defender had decided. After a decline the game went straight to an attack roll. Reject the premature answer. A decline itself is a legal decision.
- A readied Orb released inside another spell lost its place after the first hit. Resume the release that earned the leap, even though the caster has already stopped holding the spell.
- The Wizard could be offered a second slotted spell against Rebuke because the Orb pays at completion. Reserve the slot use during the response. Another mage can still Counterspell. A release that the caster paid for on an earlier turn needs no new reservation.

The [tool games](https://github.com/dearlordylord/5e-quint/blob/b1525e59859bc713afc8b9530f95040fbf6ab310/packages/mcp/src/chromatic-orb-rebuke-play.test.ts) start from character creation. The first target takes 12. After a failed Concentration save the next target takes 10 Thunder. With Concentration intact or Rebuke declined, that target takes 10 Thunder and 4 Cold. The [Quint comparison](https://github.com/dearlordylord/5e-quint/blob/b1525e59859bc713afc8b9530f95040fbf6ab310/packages/battle-runtime/src/chained-attack-sequence.mbt.test.ts) covers the order through a decline and a cast. The tool games supply the Concentration and reopening cases. [Runtime tests](https://github.com/dearlordylord/5e-quint/blob/b1525e59859bc713afc8b9530f95040fbf6ab310/packages/battle-runtime/src/chromatic-orb-reactions.test.ts) also cover an unconscious caster whose next attack has Disadvantage under A190.

The [sequential trial](README.md#what-can-change-before-the-orb-leaps) expresses the order in the attack. The production change also touches release, interruption, slot accounting and saved progress. Keep those costs visible when comparing the two. A procedure that omits any of the three checks above has not replaced the production path. [Stored Orb in a Glyph](https://github.com/dearlordylord/5e-quint/issues/1711) fails before the first attack and provides no evidence about responses.

**What survived the next change?** A third mage let the Orb through and tried to counter Rebuke. The [new laboratory cases](https://github.com/dearlordylord/5e-quint/tree/37b826cc5a61db8bf130e4223176a6834ffa117d/research/1349/damage-response#can-someone-else-counter-the-response) needed only fixtures and tests. The production branch also passed both outcomes live and restored. A failed Constitution save costs the defender a Reaction but preserves the slot. The Orb still leaps. Giving the wrong creature’s answer to the prototype instead yields a technical refusal, with no published event.

**Check the offer itself.** A table helper could answer Rebuke without supplying visibility, hiding the illegal Counterspell offer. On the earlier candidate, supplying the requested sight fact made the Orb caster an eligible responder. The [tool test](https://github.com/dearlordylord/5e-quint/blob/b1525e59859bc713afc8b9530f95040fbf6ab310/packages/mcp/src/chromatic-orb-rebuke-play.test.ts#L292-L309) checks which facts are requested and verifies that the Wizard has Counterspell available in the spell list. The returned sheet must still show all three level 3 slots.

**Integration check.** [The combined admission patch](https://github.com/dearlordylord/5e-quint/blob/77afeea390/research/1349/choice-timing/combined-admission.patch) also applied to `b1525e5985`. With the two test changes from [PR #1710](https://github.com/dearlordylord/5e-quint/pull/1710) at `8905bf9070`, type checking and 181 cases in six Runtime files passed. They cover readied releases, retries, Warding Bond, Orb choices and Reactions. The two branches still conflict in the transaction code. The check ran in a separate checkout and changed neither branch.

**What remained exposed?** Reserving slot use for a damage response left the earlier hit uncovered. In [#1702](https://github.com/dearlordylord/5e-quint/issues/1702) the caster could still be offered Shield against their own Orb.

### Which cast owns the slot?

**Adjust.** Keep the existing transaction. Test payment as a responsibility of the interrupted casting, regardless of the event that interrupted it. The [self-hit examples](README.md#who-can-still-cast-shield) show why a count of remaining slots cannot decide this.

**Laboratory.** In the [four Magic Initiate cases](https://github.com/dearlordylord/5e-quint/tree/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use), the original procedure failed three. Allowing a free Orb left one failure. The Wizard still could not choose free Shield after a slotted Orb. Preserving the payment source through defense and settlement passed all four. The strict TypeScript check and 137 examples in 37 files passed, including inherited cases. The laboratory pays for an uninterrupted Orb before the attack. Declaration, interruption and payment still distinguish free uses from slots. A third payment source could force edits in all three places.

**Production comparison.** On the [regression revision](https://github.com/dearlordylord/5e-quint/commit/cf4b375d26bae4f6cc55f5d6cdb74ccad123a581) eight of 48 Runtime examples failed. The engine even asked whether the Orb caster could see Shield for Counterspell when the caster could not spend another slot. Two alternatives passed those same 48 examples. Both temporarily claimed the turn’s allowance during a response and kept actual expenditure at settlement.

- [Capture the obligation](https://github.com/dearlordylord/5e-quint/blob/251eb22ddbafbdb186916a7cbd493261ac5788aa/research/1349/slot-use/captured.patch) when opening a response. Closing it requires no further lookup. This duplicates information from the casting in saved data and the opening lookup assumes the spell can still be started.
- [Derive it from the retained casting](https://github.com/dearlordylord/5e-quint/blob/67db56ef835ab148d83e7e1e214b7e9e6fd459fc/packages/battle-runtime/src/battle-reducer/spell-turn-resources.ts#L218-L274). This branch removed the extra payment field on damage responses. It can find a spell the caster could no longer start, but it needs the original binding to survive until the response closes. It also has to recognize where a spell can pause.

The selected branch also preserved [a third mage’s chance to counter Shield](https://github.com/dearlordylord/5e-quint/blob/79da675e7ea71e2210e8d83c9a7ea65cddb8ea9d/packages/battle-runtime/src/chromatic-orb-reactions.test.ts#L378-L476). Only this alternative went through [two Quint walks](https://github.com/dearlordylord/5e-quint/blob/79da675e7ea71e2210e8d83c9a7ea65cddb8ea9d/packages/battle-runtime/src/chained-attack-sequence.mbt.test.ts#L431-L448) and [play on both MCP surfaces](https://github.com/dearlordylord/5e-quint/blob/79da675e7ea71e2210e8d83c9a7ea65cddb8ea9d/packages/mcp/src/chromatic-orb-self-shield.test.ts). The walks used an attack total of 13. The caster took 6 damage on a self-hit. A different defender could cast Shield and avoid the hit. The tool games used a critical hit, so the target lost 21 HP in either case. They checked the actual offer, the spent Reaction, reopening play and the returned sheets. Neither check covers the failed save below.

**Change who made the attack.** In [#1716](https://github.com/dearlordylord/5e-quint/issues/1716), A has two first-level slots and C has one. Both know Shield and have a Reaction. On an earlier turn B paid a slot for a [readied spell](../../../.references/srd-5.2.1/rules-glossary.md#ready-action). B chose a failed save as the trigger. Compare two targets. The same roll would hit either Wizard without Shield and miss either with Shield.

```text
A casts Grease using a slot. Its effect is still pending.
  B fails the Dexterity save against Grease on a 2.
    B spends a Reaction to release Chromatic Orb. No new slot is due.
      Roll 9 plus B’s attack bonus.
      Target A → no slotted Shield. Rolls 1, 2, 3 deal 6.
      Target C → C spends a Reaction and a slot on Shield. The roll misses.
    The Orb finishes.
Grease creates the area. A has spent one Action and one slot, keeping the Reaction.
```

These are expected branches. In the original diagnostic, a natural 20 produced an illegal offer to A. Selecting it committed a slot use before Grease returned. That does not establish two completed expenditures. A readied Ray of Frost skipped the offer for **both** targets under [#1569](https://github.com/dearlordylord/5e-quint/issues/1569). Without the eligible defender, skipping the entire response would look correct.

The paired test with a 9 failed for A on the #1702 branch. The third Wizard’s defense worked. A local experiment derived the payer from the suspended casting even at a failed save. Both branches then finished as shown after reopening each decision. This is evidence from a working copy. The paired case still needs its own Quint comparison and tool play.

**Separate regression.** A wider run found [two failures in Guardian of Faith](https://github.com/dearlordylord/5e-quint/issues/1717). The damage question includes the same Bestow Curse die twice. Both failures reproduced on `b1525e5985`, before the slot changes. Check that caller as well as the mixed damage sources on Orb before relying on the shared calculation.

**Removal test.** Keep the lookup in the existing transaction only while it must reconstruct a cast’s obligations. Remove it when the casting procedure can carry them through the same interruptions, including a release paid on an earlier turn. Require identical offers, retries, costs and next legal action after restoration. Reconsider the boundary if each new trigger still needs a payment rule.

**Next proposed experiment.** Repeat the failed-save case with A and C as alternate targets, giving A a free Shield. Only the free defense should remain for A. C should still have the slotted defense. Restore before the choice, reject a stale answer and compare declining with accepting from separate copies. If A accepts, the attack should miss and A should spend the free use and Reaction. If A declines, the hit should deal 6 and A should keep both. Grease should finish once either way. Stop expansion if playing one branch changes the other or both can publish to the same game revision. For an independent test, ask a fresh reader to vary roles, payment and nesting again. Establish the expected choices before inspecting the code and withhold that combination from the implementer. [Phase 3](#phase-3-calibrate-the-design-checks) still owns the independent criteria review.

### Grease payment on the current checkout

**Adjust.** At `bdb89531d4`, the battle runtime offered A a second slotted cast on A's turn. This happened while A's slot-funded Grease was waiting for B's previously paid readied Orb to finish. The first difference was the Shield choice itself, with expended first-level slots still A 0, B 1, C 0. A had two slotted Shield bindings from separate grants and both appeared. The free binding appeared only when its use remained. Accepting one of the slotted bindings led to a stale-subject response carrying “This turn has already expended a Spell Slot.” C's single slotted choice was legal.

The isolated comparison checks the suspended spell in the existing interrupt ancestry in the turn resource predicate shared by Shield offering and resolution. The retained spell binding identifies A as the payer. A declares the Grease slot, still owes it during the failed-save response, and pays when the area becomes active. B paid the Orb slot on the earlier Ready turn, then spends a Reaction to release it. Shield settles with the defending creature’s selected free use or slot.

| Case              | Shield offered | Expended A / B / C slots | A free uses left | Reactions spent | A / C HP |
| ----------------- | -------------- | ------------------------ | ---------------- | --------------- | -------- |
| A accepts         | Free           | 1 / 1 / 0                | 0                | A, B            | 24 / 24  |
| A declines        | Free           | 1 / 1 / 0                | 1                | B               | 18 / 24  |
| A has no free use | None           | 1 / 1 / 0                | 0                | B               | 18 / 24  |
| C accepts         | Slotted        | 1 / 1 / 1                | 1                | B, C            | 24 / 24  |
| C declines        | Slotted        | 1 / 1 / 0                | 1                | B               | 24 / 18  |

B paid a Magic Action and slot on an earlier turn through the offered Ready act. Grease's initial save offered B the Orb release and the release spent B's Reaction. Both defenders started at AC 15. Orb totaled 16, and a hit rolled Acid dice 1, 2 and 3 without a leap. The accepted Shield branches retained one Shield effect. Each case spent A's Action, left B Prone and had one Grease area. The real End Turn advanced from A to B. On each free branch, submitting A's retained slotted binding first returned an invalid response with identical battle state, question and transaction, and the legal answer still worked.

The exact baseline ended with three A failures and two C passes. The isolated comparison passed all five cases and 37 nearby runtime tests. The existing chained-attack Quint MBT passed three tests. The existing Counterspell suite passed 23 tests, including stopping slotted Shield and using up a stopped free cast in separate fixtures. The composed Counterspell observer, fresh-process restore and an independent Quint walk of the exact five-row matrix remain open. The trial establishes the relevant debt at this Shield boundary. Earlier Counterspell visibility queries and other triggers still need checking against one source of outstanding payment. A replacement procedure has to retain the obligation through restoration without looking at those frames.

Reproduce on the local branch `research/1349-suspended-shield-payment`. At `0f49c151b8` the test exercises the baseline resolver. At `66a54e335c` or the branch tip it exercises the isolated repair. Use Node 22.19.0, a frozen pnpm install and `pnpm --filter @dnd/battle-runtime exec vitest run src/payment-trial.test.ts`.

### Decision on starting the paid-hit trial

**Adjust.** Begin the paid Vampiric Touch comparison in an isolated worktree pinned to `04c77f646c`. The independent Astra review agreed with starting this bounded trial before the Grease and restoration issues are closed. Touch has already paid, so it can test whether nested damage and Concentration produce one return and a playable next turn, independently of the unpaid Grease obligation. The strongest reason to wait is that a Touch pass cannot establish either unpaid-cast eligibility or exclusive publication. Both remain cutover conditions.

Start with the Action branch and failed Concentration save. Restore at Touch's damage question, resubmit the completed Ray save, then restore the **returned retry** and roll 1, 2 and 3. Verify 17 Wizard HP and 24 target HP, one slot and one Reaction spent, End Turn, and no repeat Touch on the next turn. The existing [paid-hit test](../../../packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts#L1360) rejects a wrong answer while the save is still pending. The later stale reply checks whether a completed child's question can be used a second time. If the isolated boundary passes, exercise both call directions, both save outcomes, Quickened and Seeking. Reconsider if the candidate needs an equivalent spell-specific record, bypasses answer validation or returns twice.

### Paid-hit trial on pinned master

**Reconsider the return boundary.** The [current-master trial](experiments/paid-hit/README.md#current-master-comparison-and-stop-condition) verified the failed-Action retry with the old owner. The isolated replacement reached correct HP and left End Turn unavailable in both Concentration outcomes. Removing the checkpoint stopped restoration earlier, and returning the child result directly ended the cast before damage. This meets the phase 1 stop condition for the current replacement. The repair cannot be an equivalent receipt specialized to Vampiric Touch.

The smallest alternative is owner selection at the initial cast. Exercise the native Ray through its own closing Reaction, privately return its resulting world to the same composed caller, then ask for Touch damage and actually End Turn. Restore once at the Ray save and again at Touch damage. The experiment should be able to delete the two paid-siphoning recovery paths from its migrated route. If the parent is still readmitted, the stored receipt has only moved. If the Ray's result is published as act completion, the Fighter remains at 30 HP. Require those two counterexamples before trying the reverse crossing.

On `04c77f646c`, we also reproduced the three Grease failures and two legal C cases, then reran all five with the isolated Shield repair. The local branch `research/1349-suspended-shield-current` records that contrast. On the same pin six existing Vampiric Touch-related MCP tests across the two surfaces passed. These cover source-ending behavior. Exact paid-hit fresh-process play through `end_battle`, the two call directions and independent Quint MBT remain open for cutover.

### Supervised retry witness

Replayed the failed-Concentration Action witness on local branch `research/1349-paid-touch-current`, revision `6a20caaa02`, based on master `04c77f646c`. The focused command selected one case and skipped 18. It passed under Node 22.19.0. The case rejects the completed Ray save at Touch damage, restores the returned retry, rolls 1, 2 and 3, checks Wizard 17 HP and Fighter 24 HP, verifies the paid resources, executes three End Turns and checks that the failed Concentration leaves no repeat Touch. The restored envelope is compared with the pending damage envelope. This establishes the positive control through the current transaction. The candidate return boundary still has the stop condition above.

```sh
pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism \
  src/battle-runtime-readied-attack-transaction.test.ts -t 'Action.*maintained false, stale save false'
```

### Admission-owned caller enters the native child

**Adjust at the entry boundary.** A new executable candidate on local branch `research/1349-admission-caller-trial`, revision `16d70a1cc9`, selects the Touch caller from the offered act and uses shared target, attack and resource procedures to open the paid hit. It supplies a resolved continuation marker and attempts to invoke the native Ray through `settleBattleRuntimeTransaction`. The first observable failure is the Ray release choice. Runtime reports `unsettledInterruptStack`, depth 1, because the new caller opened the window without a registered pending transaction. The Ray has not run, and the intended private return interception is not reached. This is a new candidate result, earlier than the old completed-parent overlay's End Turn failure.

The candidate test fails both with differential checks enabled and with `LAB_SKIP_NATIVE_PARENT=1`. A separate validator control passes with the comparator absent. It verifies that well-shaped damage dice with an attack-hole ID are rejected. That control refuted a proposed review finding about missing hole identity checks. The existing validator derives the expected damage-hole ID before checking dice.

Reproduce from the experiment branch with `LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts`. The new full run has one failing candidate and one passing control. The files and limitations are documented beside that branch's test. The main production route remains governed by the existing transaction.

The laboratory also fails package typecheck with seven diagnostics: its inferred invocation is broader than the shared damage helpers accept and loses the repeat-duration refinement. Vitest executes the refusal witness without that static check. This is a preserved negative experiment, not a typechecked replacement or evidence for the requested restored-damage tail.

The next change to test is registration of a pending candidate invocation with Runtime before the native child window opens. That entry must preserve one owner and privately return to the candidate after child closure. Reuse the failed Ray release as the first gate, then require the restored retry, Touch damage and End Turn checks already specified. Removing the unsettled-stack check or introducing another Touch-specific payment record does not meet the migration conditions.

### Registered native child return

**Continue the isolated phase 1 trial.** Local branch `research/1349-registered-ray-return`, revision `c0c962143f`, builds on `16d70a1cc9` and registers the computed opening through existing `settleBoundBattleRuntimeResolution`. A laboratory-only export exposes that operation. It validates against the initial settled session and creates Runtime's native pending token before the first Ray answer. Subsequent replies use `settleBattleRuntimeTransaction` with that token. No settled-stack guard is removed. Omitting the supplied token with `LAB_SKIP_ENTRY_REGISTRATION=1` reproduces the original release refusal.

The failed-Concentration Action candidate now completes Ray and returns to the same suspended caller. Its test interception of `resumeContinuation` captures the child's world once on the live save answer, before native parent continuation. Native Touch resolver reentry is poisoned. The next question is Touch damage at Wizard 14 HP and Fighter 30 HP. The test restores before eight accepted replies, rejects the completed Ray save and malformed Touch dice, restores each returned retry, then rolls 1, 2 and 3. Final HP are 17 and 24, with one slot and Reaction spent. Repeating the completed damage reply is refused without another effect. Three real End Turns return initiative to the Wizard, with no repeat Touch after failed Concentration. The final candidate and separate damage-hole control pass with the old parent comparator disabled; a prior comparison-enabled run also passed.

The candidate's child states and saved accepted-input record contain no `siphoningSpellCastCommitCheckpoint`. This is narrower than independence from all native checkpoints: entry still projects the native interrupt checkpoint to recover the parent subject. Independent expectations were supplied before the run. Read-only review confirmed Runtime token registration and identified the first-choice responder assumption as a counterexample for a broader reaction frontier. The caller's manual phase changes, repeat-effect installation, damage and healing, and the thrown private return remain laboratory mechanisms.

Nearby native checks passed 19 readied-transaction tests and 39 transaction admission, unwind and SR04 tests. Final battle-runtime typecheck passed, including the laboratory; the earlier seven laboratory diagnostics are repaired. Existing spell-attack ordering MBT passed one test, replaying four Quint traces with seed `0xfebe503d8ddb`. Those traces check ordinary target/attack/damage order, not interrupted Touch, healing or End Turn. The exact mixed-call Quint walk remains required. The experiment is pinned to `04c77f646c`, not current master. Fresh-process recovery, exclusive publication and both MCP surfaces remain unqualified.

Reproduce under Node 22.19.0 on that branch:

```sh
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
LAB_SKIP_NATIVE_PARENT=1 LAB_SKIP_ENTRY_REGISTRATION=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
pnpm --filter @dnd/battle-runtime typecheck
```

The first command passes two tests; the second deliberately exits 1 at Ray release and retains the passing validator control.

Next replace the test interception with an explicit invocation return operation under the same Runtime owner. Require the existing failed-save witness unchanged, then test maintained Concentration and the reverse call direction before Quickened and Seeking. Preserve the production route until the full migration conditions pass; this result does not authorize cutover.

### Explicit return after native resolution

**Adjust before completion projection.** Local branch `research/1349-explicit-invocation-return`, revision `ba03a5d710`, removes the lifecycle spy, callback interception and private return exception from the candidate test. The caller directly opens and steps a Runtime-owned invocation. Its handle stores the selected subject and exact current session/token identities, not spell payment. The existing public transaction method retains its result type and follows the old route.

The new step follows shared native validation, operation admission, answer checks and resolution. It may emit `returnedToInvocation` before parent replay only if the native result is resolved, its interrupt stack is empty and its phase names the same unfinished caller. The new first failure is the completed Ray save: release, target, attack and damage work, but the failed Concentration answer resolves to an empty stack with `subjectResolutionPhase: { kind: "subjectSelection" }`. The return operation refuses with `unsettledSubjectContinuation`. The test reaches neither restored Touch damage nor End Turn. Its tail assertions remain, and it does not repair the phase artificially.

Independent source review confirmed the projection in `battleResolutionWithExecutionSnapshot`: it chooses a reported-Ready resume phase or falls back to subject selection before this Runtime boundary. The attack-hit checkpoint is outside that exception. This identifies an overwrite, not the mechanical result's exact phase immediately before projection. An empty stack and resolved operation cannot alone establish return to an unfinished Touch. Review also found that opening accepts a computed resolution and cannot prove its origin in the offered Action. This remains a trusted laboratory entry, not verified production admission.

Run under Node 22.19.0 on that branch:

```sh
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts src/battle-runtime-readied-attack-transaction.test.ts
pnpm --filter @dnd/battle-runtime typecheck
```

The first command deliberately exits 1: one full candidate fails, two laboratory controls and all 19 native readied-transaction tests pass. The owner control rejects a foreign owner, foreign token and consumed step token from two identical scenes; correct pairs still advance after refusal. Retirement after successful return is unverified because no return occurs. Another 39 native admission, unwind and SR04 tests pass. Final package typecheck passes, including the laboratory tests. No Quint spec or MBT bridge changed; no new mixed-call MBT result is claimed.

Next carry a typed invocation return before whole-action completion projection, retaining the registered owner through native resolution. Do not reinterpret `subjectSelection` or `settled` as successful return, recreate the parent phase or move the test exception into Runtime. First reproduce the same failed-save witness without interception, then require the unchanged rejected-answer, restored retry, once-only damage/healing and actual End Turn tail. Maintained Concentration, reverse calls, Quickened, Seeking, fresh-process publication, current-master comparison, exact Quint MBT and both MCP surfaces remain open. Keep the production route unchanged.

### Typed return before completion projection

**Continue the isolated phase 1 comparison.** Local branch `research/1349-typed-child-return`, revision `3c57a3dca6`, builds on `ba03a5d710`. The native continuation explicitly requests `returnToInvocation`. On closure, `resumeInterruptedProcedure` produces a typed completion naming its caller while that caller's phase is still unfinished. The snapshot layer validates this existing phase and runs shared cleanup without projecting whole-action completion. Runtime requires the typed marker, matching subject/phase, empty stack and exact invocation owner/session/token before returning `returnedToInvocation` and retiring the owner. It neither preserves arbitrary resolved phases nor reconstructs one from subject selection. Ordinary results without the marker keep the old path. No lifecycle spy, private exception or test callback performs the return.

The failed-Concentration Action witness now passes with the old parent comparator disabled and enabled. After Ray, the same pending caller has Wizard 14 HP and Fighter 30 HP and asks for Touch's 3d6. It rejects the completed Ray save and malformed dice, restores each returned retry and accepts 1, 2 and 3. Final HP are 17 and 24 with one slot and Reaction spent. Repeating damage is refused with unchanged state. A premature actual End Turn is refused while damage waits. Three subsequent real End Turns return initiative to the Wizard, without repeat Touch after failed Concentration. Eight accepted replies are each preceded by in-process reconstruction from general opening/accepted inputs, without a saved paid-siphoning record.

Independent expectations preceded this candidate. Source review confirmed the typed signal originates before completion projection and ordinary resolved results retain their route. It found a concrete child-cleanup omission in the first version. A separate Ray case starts the grappler at 4 HP; Ray takes it to 0 before returning to the unfinished Touch. Temporarily returning the raw result leaves one grapple, failing the test. Calling the existing `completeBattleResolution` removes it while retaining the pending caller. The final source review confirmed that shared cleanup runs. The reviewer independently ran the three full-return, retirement and cleanup cases with the comparator disabled: three passed, two skipped, exit 0.

The focused run passed 72 tests across six files: five laboratory cases, 19 existing readied transactions, nine existing lifecycle boundaries and 39 existing admission/unwind/SR04 checks. Final package typecheck passed, including the laboratory tests; the four-HP fixture narrows its conscious creature variant before changing HP. Omitting the typed marker reproduces the earlier phase-loss refusal: three candidate failures, two controls pass, exit 1. Ordinary spell-attack ordering MBT passed one test, replaying four Quint traces with seed `0x60be2d9c7b65`; it still does not cover interrupted Touch, healing or End Turn. No Quint bridge was removed or weakened.

Reproduce on the experiment branch under Node 22.19.0:

```sh
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
LAB_SKIP_NATIVE_PARENT=1 LAB_SKIP_TYPED_RETURN=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
pnpm --filter @dnd/battle-runtime typecheck
```

The first command passes five cases; the second is the negative control. The branch README records the cleanup counterexample and independent execution. The earlier `ba03a5d710` refusal remains the no-interception, no-marker baseline.

Next test maintained Concentration and the reverse direction under this owner before Quickened and Seeking. This remains a laboratory contract on `04c77f646c`, not an accepted production protocol. Opening still trusts a computed resolution, the driver assumes one responder, and parent damage/completion remain manually composed. Exact mixed-call Quint MBT, fresh-process and exclusive publication, current-master replay, obsolete-recovery removal and both MCP surfaces remain required before cutover. Preserve the live route.

### Maintained Concentration and reverse admission

**Adjust the reverse entry.** Local branch `research/1349-held-touch-and-reverse`, revision `11f70f03cc`, adds laboratory tests only. The maintained-Concentration Action branch now repeats the same restored questions and rejected replies as the failed branch. The original Touch ends at Wizard 17/Fighter 24 HP with one Action, one third-level slot and one Ray Reaction spent. The original Concentration object survives Ray and initial Touch completion.

After three actual End Turns, the Wizard is offered `repeatSiphon` despite spending the only eligible slot. The test executes it through the existing public transaction: choose the same target, hit and roll 1, 2 and 3. The repeat ends at Wizard 20/Fighter 18 HP, spends the new turn's Action and leaves the slot expended once. Its Concentration object is unchanged. A second repeat is not offered after spending that Action, and End Turn settles. This verifies the native repeat after the candidate's initial cast, not a migrated repeat implementation. The failed-save branch still has no repeat. Independent expectations came from SRD `spells.md:5753–5755` and `rules-glossary.md:451–459` before observing the candidate.

The next reverse-direction gate stops at a genuine admission difference. Native Touch reaches the offered readied-Ray release. Sending that exact `interruptDecision` with the existing parent session/token to `openBattleRuntimeInvocation` yields `foreignTransaction`: the candidate entry only admits an ordinary subject with a null token. Sending the same release to the native transaction opens Ray's target question. The candidate refusal changes no parent state. No later child answer was sent to this candidate, and no route was switched after native child admission.

The test uses neither a child `ordinarySubject` at an interrupt frontier nor a fabricated child result. Its resolution argument is the existing pending parent frontier; the candidate refuses before consuming it. This is an invocation-entry capability check, not evidence that candidate Ray ran or returned. Simply dropping the guard would not establish child ownership or native parent resumption. Independent source review identified this exact legitimate entry, then independently executed the maintained and reverse cases: one pass, one failure, five skipped, exit 1. It confirmed that the native control accepted the genuine release.

Reproduce under Node 22.19.0 on the experiment branch:

```sh
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts -t 'maintained true|reverse admission'
pnpm --filter @dnd/battle-runtime typecheck
```

The full laboratory run has six passes and one deliberate reverse-gate failure. Final package typecheck passes. No production implementation or Quint bridge changed; the 67 native checks and ordinary-order MBT remain the preceding `3c57a3dca6` evidence, not newly claimed mixed-call verification.

Next select the candidate child at the legitimate release decision under the current Runtime parent owner and token, before any native child resolution. Require the real candidate Ray questions, once-only child effects, and the native Touch's next unfinished question with its retained payment and parent token. Then require restored correction, Touch damage and real End Turn. Do not create another root owner, weaken admission or use successful standalone child completion as the return proof. Keep the first gate failure, forward controls and the production route. Quickened, Seeking, exact Quint MBT, fresh-process publication, current-master replay and MCP qualification remain open.

### Reverse Ray and first recovery refusal

**Adjust recovery; keep production unchanged.** Local branch `research/1349-reverse-candidate-entry`, revision `71b659c56d`, builds on `11f70f03cc`. Native Touch now selects the candidate at its actual offered Ready release, before native child admission. Native lifecycle validates the choice, spends the Reaction and closes the child under the existing parent transaction. A resolver dependency is bound to that checkpoint and subject and carried by pending tokens. There is no second root invocation, test interception or replacement of a child after it started.

Both live Concentration outcomes pass. Candidate Ray asks target, attack, damage and DC 10 save. Its callback is checked on every child answer, including ordinary public transaction replies. Four damage leaves Wizard 14/Fighter 30 HP; child closure yields the original native Touch damage question. Dice 1, 2 and 3 finish at 17/24 HP. Final resources show one third-level slot expended, the Touch Action used and the Ray caster's Reaction spent. A real End Turn settles and changes the actor. These resource states do not independently count emitted events. The native parent retains its existing payment checkpoint; the child adds no equivalent Touch payment record.

The next case first fails while restoring the pending Ray Concentration save. Retaining and cloning the continuation succeeds, but `restoreBattleRuntimeContinuation` returns `The saved transaction no longer has a derivable input frontier; deployment investigation is required.` The assertion stops before the save answer, Touch damage or End Turn. Do not treat the live result as recovered play. The resolver lives in a WeakMap keyed by an in-memory transaction token; restore derives the frontier without supplying that dependency. The selected-route guard refuses an unavailable route. Independent read-only execution reproduced two reverse passes and this same refusal, and confirmed no later answer was submitted to the failed case.

Reproduce under Node 22 in the isolated checkout:

```sh
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts -t 'reverse candidate'
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts src/battle-runtime-readied-attack-transaction.test.ts
pnpm --filter @dnd/battle-runtime exec vitest run src/battle-reducer/interrupt-lifecycle.test.ts
pnpm --filter @dnd/battle-runtime typecheck
```

The selected reverse run deliberately exits 1 with two passes, one failure and six skipped. The full laboratory has eight passes and that failure. The 19 native readied-attack and 14 lifecycle cases pass separately. Final package typecheck passes, including the experiment tests. Complexity remains a separate gate; `pnpm check:complexity` fails on new route/lifecycle/settlement branches and inherited experiment baselines; no baseline was raised. No Quint spec or production MBT driver changed. The previous ordinary ordering walk is not evidence for this mixed call.

This is a throwaway boundary experiment, not general converted Ray support. Its roughly 600-line child implementation still refuses interactions including Sanctuary's target ward, damage riders and pushes. Sharing calculations did not make those interactions free; do not expand or switch the live route on this result.

Next test an explicit execution dependency that recovery can select before reconstructing the child, with the existing parent as sole owner. Compare retained native continuation with accepted-input replay without serializing a function or substituting native Ray. Require rejection and correction on the returned retry, recovery at Ray save and Touch damage, no duplicate child effects, once-only Touch damage/healing, actual turn advancement and next-turn repeat only when Concentration survives. An independently proposed discriminator disables the candidate only for the corrected reply after recovery: normal public Runtime must stop there rather than succeed through native fallback. Preserve the failed branch. Quickened, Seeking, missing target interactions, exact mixed-call Quint MBT, fresh-process exclusive publication, current-master replay and both MCP surfaces remain open.

### Recovered reverse call and closed-answer admission

**Continue the isolated phase 1 comparison; keep production unchanged.** Branch `research/1349-recovered-ray-dependency` at `a5cf5cc49b` preserves the next first failure after `71b659c56d`. It retains the selected implementation and invocation identifiers with the accepted release operation. Restore receives a deployment resolver registry, binds the selected child before frontier derivation and selects it again before replaying release admission. Missing selection or dependency refuses before deriving the selected child's frontier. The save contains identifiers and inputs, never a function or a second owner.

Both save outcomes then restore Ray save, refuse a wrong hole, restore the returned retry and accept the corrected save through candidate Ray. They restore Touch damage at Wizard 14/Fighter 30 HP with one slow effect and the expected resources. The next assertion first fails: a new submission of the closed Ray save yields `needsHoles` instead of `invalid`. Both stopped before later Touch answers. An independent native-entry control reproduces the same gap. Independent Sol contract review preserved rejection: internally replaying retained inputs does not authorize submitting a new answer to a closed question. The existing `unaskedFactRefusal` skips answers without table facts and therefore does not enforce this criterion.

Branch `research/1349-closed-answer-admission` at `2a9d3c86c2` tests the shared correction. Runtime checks the existing per-answer question projection for fact-free answers as well. If no open question has the answer's hole, it returns a retry rather than silently ignoring the answer. Existing table-fact exceptions remain with their original procedure. Internally replaying accepted inputs is still distinct from receiving new answers. No spell identity dispatch or new payment receipt was added.

Both restored variants now reach the complete tail: refuse the closed save, restore its returned retry, refuse malformed Touch dice, restore again, then roll 1, 2 and 3. Wizard ends at 17/Fighter 24 HP. Four Ray damage, one slow effect and one Touch healing are visible in the final world; slot, Action and Reaction are asserted as final resource states rather than event counts. Repeated completed damage is refused without changing the world. Three actual End Turns check the successive actors; only maintained Concentration offers the next-turn repeat. No native parent completion interception is used.

The poison control disables the selected candidate only for the corrected save after restoring the returned retry. Public Runtime returns the candidate's exact refusal and preserves the world and question. Together with the missing-registry refusal and callback checks, this distinguishes the selected implementation from silent native fallback. Independent execution reproduces five selected passes and six skipped. Read-only review confirms the recovery dependency, returned retries and turn tail. It corrected an earlier overstatement: an undefined dependency alone did not establish native fallback because the dispatcher already checked the route marker; explicit failure now occurs before derivation.

Reproduce with Node 22:

```sh
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts -t 'reverse candidate'
pnpm --filter @dnd/battle-runtime typecheck
```

The full lab passes 11 cases. A nine-file focused run passes 125 cases, including those 11 and 114 native/table-fact cases covering admission, unwind, SR04, readied attacks, lifecycle completion and Opportunity Attack boundaries. Final package typecheck passes. Type-aware lint passes the three changed TypeScript files. The existing Blur file passes five tests, including one MBT case replaying four Quint traces at seed `0x45c4d2e8148f`. It checks the existing Blur recovery/attack slice, not this mixed call. No Quint spec or production driver changed. The companion native-entry control patch selects the native child before admission; it passes four reverse cases with seven skipped on the corrected branch and reproduces the two reply failures on its predecessor.

This is still in-process recovery with an explicitly supplied registry and the native parent's payment checkpoint. It proves neither fresh-process restart nor exclusive publication. Candidate Ray still omits interactions such as Sanctuary; the roughly 600-line child is not a general replacement. Complexity fails on inherited laboratory code and new route/restore/settlement branches. No baseline was raised. These are blockers for promotion, not passing checks.

Next cover Quickened Bonus Action and Seeking initial Touch entries in the candidate parent, including the last Sorcery Points spent before the interrupted hit. Require the same save outcomes, restored wrong-answer correction, one payment, damage/healing and actual turn exit. All initial cast entries must pass together before removing the old Touch recovery hooks. Current-master replay, exact mixed-call Quint MBT, nested additional responses, fresh-process publication and play through both MCP surfaces remain open. Preserve both negative recovery revisions and the production route.

### Quickened initial Touch

**Continue to Seeking; keep production unchanged.** Branch `research/1349-quickened-touch` at `b4e8416701` uses the same candidate caller for an offered initial Action or Quickened Bonus Action cast. Shared Metamagic admission provides applications and the casting-time override to `spendSpellCastResources`. No second owner, Touch-specific payment field or parent-completion interception was added. Native child checkpoints still belong to the child invocation.

Before results, independent expectations required Quickened's two-SP cost, Bonus Action rather than Action, one slot, the level-1+ turn restriction and the same restored Ray/Touch tail. Sources are SRD `classes.md:7761–7765`, `rules-glossary.md:451–459,1199–1207`, `spells.md:5744–5755` and A190. The caster begins with three SP and two third-level slots so an unavailable second cast cannot be explained by no remaining slot.

Both Concentration outcomes pass. At the hit, SP is 1, Bonus Action spent, Action free and one slot expended. Ray asks its save after four damage. Restore there, refuse a wrong hole, restore the returned retry and accept the save. Restore the original Touch damage question, refuse the completed Ray save and malformed dice, restore each returned retry and finish on 1, 2 and 3 at Wizard 17/Fighter 24 HP. Duplicate completion changes nothing. Dodge is offered, while another level-1+ cast is absent despite the remaining slot. Actual End Turn changes actor; two more return to the caster. The native repeat is offered only if Concentration survives and executes to 20/18 HP with no additional slot or SP, using the new Action.

The native comparator checks selected payment/world fields after each accepted input; it does not choose a candidate answer or world. Disabling it still passes both Quickened cases. Independent Terra execution reproduces two passes and eleven skipped and confirms the resource boundary, returned retries and turn tail. The full lab passes 13 cases; a three-file run passes those 13 plus 19 native readied-transaction and 14 lifecycle cases, totaling 46. Package typecheck and type-aware lint of the four changed TypeScript files pass. Complexity remains a failing gate on experiment/integration code, without a raised baseline.

```sh
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts -t Quickened
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts -t Quickened
pnpm --filter @dnd/battle-runtime typecheck
```

This is a successful-hit, in-process laboratory path, with parent recovery from opening and accepted inputs and a native child checkpoint. It does not establish generic Quickened casting, miss/no-reaction behavior or full world parity. No new Quint or production MBT result is claimed: the existing Metamagic route observation is not the missing interrupted Touch arithmetic/recovery walk. No spec or driver was replaced. Current-master replay, fresh-process recovery/publication and both MCP surfaces remain open.

Next test Seeking's original miss, the existing combined choice/replacement answer, and the last SP spent before Ray. Require the replacement roll for hit/critical, no new Seeking after a replacement miss, one slot and Action, both restored Concentration outcomes and real End Turn. Keep the native question contract; do not create a new intermediate choice protocol merely to make an assertion easier. Preserve this Quickened comparison before adding the next route.

### Seeking with the last point

**Replay on current master before expanding; keep production unchanged.** Branch `research/1349-seeking-touch` at `f1b7478fcf` extends the same candidate parent with shared spell-attack after-roll decisions and shared Metamagic resource spending. No new owner or Touch payment record was added.

Independent review corrected the cost criterion before implementation: the existing question combines choosing Seeking and supplying the replacement. Offering it leaves the last SP available; accepting its use spends that point. The executable witness restores the offered question, rejects a replacement with changed modifiers, restores the returned retry and checks SP remains 1. A valid replacement then spends it once. This preserves the native question contract.

Both Concentration outcomes pass the restored Ray and Touch tail, including corrected answers from returned retries, one slot and Action, final Wizard 17/Fighter 24 HP and actual End Turn. With maintained Concentration, the next-turn native repeat spends neither another slot nor SP. Two additional cases cover a replacement miss and declining Seeking: neither invokes Ray or applies hit damage/healing; the miss spends the point, decline retains it, and both finish the turn and offer the Concentration-dependent repeat next turn.

Independent Terra execution reproduces four selected passes with thirteen skipped. The two successful replacement cases also pass with the native comparator disabled. The full focused run passes 17 laboratory cases plus 19 native readied-transaction and 14 lifecycle cases: 50 total. Package typecheck and type-aware lint of the three changed TypeScript files pass. Complexity remains failing; no baseline was raised. No Quint spec or production driver changed, and no new mixed-call MBT evidence is claimed.

Reproduce on the research branch with Node 22:

```sh
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts -t Seeking
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts -t 'admitted.*Seeking'
pnpm --filter @dnd/battle-runtime typecheck
```

This qualifies normal single-d20 attacks only; the candidate supplies no required roll mode. Advantage, Disadvantage and combined Quickened/Seeking are unqualified. Recovery remains in-process accepted-input replay, the native child retains its checkpoint, and comparison observes selected state fields rather than complete world parity. These limits prevent production promotion.

Next replay Action, Quickened, Seeking and reverse witnesses on then-current master. Observed `origin/master` is `2b0e317c55`; shared spell resources, spell resolution and codecs changed since source pin `04c77f646c`. Stop at the first behavioral divergence and preserve it. Exact mixed-call Quint-to-production MBT, fresh-process recovery/exclusive publication and both MCP surfaces remain required. Preserve all prior negative witnesses and the active production route.

### Current-master replay

**Continue with the mixed Quint witness; keep production unchanged.** Isolated branch `research/1349-current-master-replay` merges experiment `f1b7478fcf` with fetched `origin/master` `2b0e317c5503b5f53083f917fbfb813408480b3e` at `8ad179ded5`. There are no textual conflicts. Lab, selected-route and transaction/recovery sources retain the preceding candidate. Shared resources, spell resolution, codecs and dispatcher include current-master changes.

All 17 laboratory cases pass: Action, Quickened and Seeking's two Concentration outcomes, Seeking miss/decline, reverse recovery and dependency controls. Independent Terra execution after regeneration stops reproduces 17 passes with none skipped, and source review confirms no weakened criteria or route substitution. The comparison shows no behavioral divergence within these witnesses. It does not qualify other interactions.

The preliminary run adds 19 native readied-transaction passes. A mistaken nonexistent lifecycle filename is excluded by Vitest, so it supplies no lifecycle evidence. A separate run on four actual files adds 48 passes covering interrupt continuation, admission, unwind and SR04. Thus 84 distinct focused cases pass; the independent 17-case reproduction is not added again. Package typecheck passes.

Frozen installation succeeds with Node 22.22.2 and pnpm 10.29.3. Required `pnpm regenerate` updates the MCP continuation descriptor for selected procedure metadata, then fails at Opaque Oracle corpus generation: AJV reports `RangeError: Maximum call stack size exceeded`. This is the first observed generation failure, not a mismatched gameplay request. Later generators and whole-pass byte stability are unqualified. An earlier attempt started before installation completed and failed dependency resolution; no behavioral conclusion comes from it. Independent source review finds no Opaque Oracle changes versus the compared master. A separate clean checkout at exactly `2b0e317c5503b5f53083f917fbfb813408480b3e`, with frozen installation and no experiment, reproduces `pnpm --filter @dnd/opaque-oracle write:corpus` exit 1 and the same AJV stack overflow. Its tracked files remain unchanged. The failure therefore also exists on the baseline; the precise recursive schema/value cause remains unresolved. The regenerated MCP continuation descriptor separately passes `check:continuation-codec`. The failed generation gate remains a promotion blocker.

Next implement the exact mixed Touch/Ray Quint-to-TypeScript walk. One independent RAW model must drive a native production adapter and separately labeled forward/reverse experimental adapters. Compare pending Ray damage/DC, committed damage and one slow effect after save, same unfinished Touch, once-only costs/healing and actual initiative transitions. Both save outcomes must reach the next Touch turn; rejected answers must restore their returned retry. Preserve the existing dependency poison control, all prior negative witnesses and existing MBT bridges. Fresh-process recovery/exclusive publication and both MCP surfaces remain open.

### Mixed Action Touch and Ray Quint bridge

**Continue to the Metamagic mixed walks; do not switch production.** Model and driver `7e76c7483165` are integrated as `a9871772cf10` on `research/1349-current-master-replay`. One independent Quint model imports the owning damage, Concentration DC and siphoning procedures. Its input dice drive expected state. Separate adapters execute native Runtime on this experiment revision, candidate Touch with native Ray, and native Touch with selected candidate Ray. Each compares against Quint rather than another TypeScript route. This closes the missing Action mixed-call MBT witness only.

At seed 1349, six cases pass 16 traces each: two save outcomes times three routes, 96 trace replays with 14 transitions each. This is sampling, not enumeration of the 1,728 possible dice tuples per outcome or a claim of 96 distinct inputs. Odd damage occurs and exercises healing rounded down; the sample does not reach the maximum-HP clamp. Quint safety and the terminal witness pass both starts. Independent Terra execution reproduces all six cases with four traces each. Package typecheck, type-aware lint of the new driver, QNT inventory and MBT closure pass. Complexity remains failing on inherited integration/lab branches; no allowance was added.

The driver restores a returned retry after a malformed Ray save and malformed Touch damage. It compares pending damage/DC, exact original Touch identity, HP, resources, Concentration, a single slow effect and actor changes after actual End Turns. On next Touch turn it checks the repeat offer, not repeat execution. Existing contract tests separately check repeat payment and selected dependency poison/missing cases. With `LAB_SKIP_TYPED_RETURN=1`, the failed-save candidate-Touch witness stops at the corrected save before the parent damage question. No later answer is sent. This shows that the new walk catches loss of the return boundary even if the fixed damage example alone looked plausible.

The first MBT attempt caught an adapter projection error: native release subjects retain the parent actor, while their readied-caster field identifies the responder. The adapter now uses that field; the responder criterion and model were not weakened. This was not a new gameplay divergence on current master.

Reproduce with Node 22 on the research branch:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=16 MBT_MAX_SAMPLES=16 pnpm --filter @dnd/battle-runtime exec vitest run src/touch-ray-touch.mbt.test.ts
```

The 211-line model and 681-line driver establish this narrow Action scene, not a general procedure API. It is a fixed hit, normal d20, in-process restoration. Settled phase is inferred from observed actor/resources; open questions and original Touch identity are checked directly. The native adapter runs production TypeScript at the experimental revision, not deployed production. Native-parent controls retain the old payment checkpoint. No production path or existing Quint bridge was removed. The witness does not prove fresh-process recovery, exclusive publication or every offered interaction.

Next add Quickened and Seeking to this exact mixed walk, preserving their independent cost/question criteria and both save outcomes. All initial routes must qualify together before deleting old Touch recovery hooks. The clean-master corpus failure, full regeneration/byte stability, inherited complexity, fresh-process publication and both MCP surfaces remain blockers or open gates.

### Metamagic mixed Quint bridge

**Continue to fresh-process recovery and publication; keep production unchanged.** Extension `5e75e020d3f0` and selected-route checks `0e1bdd9c1d74` are integrated at `4c3e30a688ed` on `research/1349-current-master-replay`. One model retains the six Action controls and adds Quickened, Seeking ordinary replacement and Seeking natural-20 replacement. Each profile has both Concentration outcomes and all three adapters. No Runtime or laboratory procedure changed. The existing Seeking rule is reused after removing only its unused large-model import; its existing Metamagic regression passes. Existing Quint-to-TypeScript bridges remain intact.

At seed 1349, 24 cases pass four traces each: 96 replays of 32 sampled formal walks across three routes, not 96 distinct inputs or exhaustive dice coverage. Action and Quickened take 14 transitions; Seeking takes 15. Independent Terra execution reproduces all 24 with two traces each. All eight formal starts pass safety and terminal reachability with four traces each. Package typecheck, selected type-aware lint, inventory, closure and commit hooks pass. The earlier 84-case current-master replay remains separate; neither full regeneration nor inherited complexity is made green by these tests.

Quickened spends two SP, Bonus Action and one of two slots, leaving Action free. Dodge is offered after settlement and another slot cast is absent. The latter also follows from the general one-slot-per-turn rule, so this fixture does not isolate Quickened's broader level-1+ restriction. Seeking's original miss leaves SP 1, Action and slot unchanged. The driver restores that question, rejects a replacement that changes the modifier, restores the returned retry and corrects it. Accepting the combined answer spends the last SP, Action and slot before Ray. The replacement determines the actual 3d6 or 6d6 question. Critical profiles use three varying d6 and three fixed ones, keeping the target alive. Ray/Touch rejected-answer recovery, one damage/heal/resource application and real End Turns remain checked.

The first matrix stopped after native Quickened with held Concentration: Runtime offered repeat immediately, while the inherited Action model required a later turn. Independent review from SRD `spells.md:5753–5755` and `siphoningRepeatAdmitted` corrected the model before replay. “On each of your turns as a Magic action” includes the casting turn; Quickened leaves that Action available, and repeat is not another casting. Only settled Quickened with held Concentration offers repeat now. Plain Action spent its action, and failed Concentration preserves only the begun hit under A190. No later answer entered the stopped invocation. This was a model under-specification, not a production behavior change. An earlier damage-label parser error was also corrected to the existing `3d6-necrotic` request format without changing expectations.

A further driver check observes selected Ray execution per operation: release must invoke its resolver, and each valid new child fill must reach it, including the corrected save after restoring a returned retry. Old accepted-prefix reconstruction cannot satisfy that new-fill check. All eight selected-Ray cases pass four traces each, independently reproduced with two each. A temporary native-substitution control fails at release before a target answer, even though native Ray would provide the same game question. The reproducible script is retained in the research branch at `packages/battle-runtime/src/lab1349-paid-owner/selected-ray-native-control.sh`; it creates and removes a separate test copy and leaves the original unchanged.

Reproduce the positive matrix on the research branch with Node 22:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-mbt-lock.sh env QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=4 MBT_MAX_SAMPLES=4 pnpm --filter @dnd/battle-runtime exec vitest run src/touch-ray-touch.mbt.test.ts
```

For the native-substitution control use the same lock with one trace and `bash packages/battle-runtime/src/lab1349-paid-owner/selected-ray-native-control.sh`. Expected exit is 1 at `selected Ray resolver at release`; no target answer follows.

Recovery remains in-process. Dice count is read from the question label, settled phase is inferred, and repeat offers are checked without executing the repeat in this MBT. Critical draws are bounded; misses/declines and dependency poison tests remain separate. Quickened and Seeking together are not qualified. Correct world state does not establish exclusive external publication. Next restore these selected implementations in a new process, correct an answer there and finish the same Touch and turn without repeating consequences. Then test exclusive publication under retry/crash. Preserve the current route, prior negative witnesses and the separate clean-master regeneration failure. Broader Ray interactions and both MCP surfaces remain open before promotion.

### Fresh-process Action and MCP reopening

**Continue with publication checks; keep production unchanged.** Research `34600ae23f` plus asynchronous harness correction `b4d3d2417f60` on `research/1349-cold-ray-recovery` adds `packages/battle-runtime/src/lab1349-paid-owner/cold-ray-recovery.test.ts` and its support and worker files. The cold Action witness starts a producer process, saves the continuation returned by a rejected Ray save, and waits for that process to exit successfully. Each consumer starts separately and checks the same file digest. The file uses Node V8 serialization on the same Node version. It is not an MCP wire-format witness.

Four checks cover held and failed Concentration, an absent implementation, and a selected implementation that refuses the new corrected save. Both successful branches reach the original Touch damage question, apply six damage and three healing once, and actually advance initiative through three End Turns. Wizard and Fighter finish at 17 and 24 HP. The next-turn repeat is offered only with maintained Concentration. The poison callback is armed after restoration, so replaying an old answer cannot satisfy it. Missing dependencies refuse restoration before another answer.

Independent execution passes all four checks with unchanged source. Independent source review finds no blocking issue for this narrow claim. An author repeat passes all four game checks but fails its cleanup hook timeout; the independent run does not reproduce that timeout. Research `b4d3d2417f60` awaits `execFile` and asynchronous file operations, preserving successful producer exit before consumer launch. Author and independent runs on the corrected harness both pass four checks with exit 0. Battle Runtime types and selected lint pass. Repetitions confirm the same four cases rather than adding coverage. These checks do not qualify cold Metamagic, the forward call direction, execution of the repeat, concurrent publication or either public MCP surface. The existing Quint bridge is unchanged.

The first real MCP boundary fails. Research commit `69da5262fce1` on `research/1349-mcp-selected-ray-restore` adds `packages/mcp/src/selected-ray-play-session-restore.test.ts`. A legitimate three-combatant MCP root reopens while settled. The offered release selects the candidate Ray, which asks for its target. The session store owns the pending selection, `encodeOpenablePlaySessionContinuation` accepts it, and SQLite commits and reloads revision 1. Decoding that committed Play Session then refuses with `The selected procedure dependency is unavailable.` The failing invocation stops there. The preserved regression expects this refusal; its passing result establishes the barrier, not successful MCP recovery.

After architectural review, research `abf15d9ca2e7` copies an optional deployment registry into MCP application services, defaults it to empty and passes it to both Runtime restore calls. Clearing the caller's original map does not change the services' copy. Fresh configured services reopen committed Ray bytes at the returned save retry. The selected callback receives the new corrected answer and returns to the same Touch with its 3d6 question. A poison callback refuses that answer without changing the world or frontier. Bind each ID to the same implementation across processes. Changed semantics require another ID; matching the saved question cannot prove semantic compatibility. No function enters the saved graph, and no new payment record or publication owner is added.

Research `1901c2aa77f4` on `research/1349-mcp-selected-ray-precommit` adds a separate guard. For a changed active pending graph, decode an isolated copy, check its canonical shape and call existing Runtime restoration before commit. Restoring the retained live state could change checkpoint identities belonging to its token. No MCP journal rules are duplicated. A real recoverable registry call selecting an unavailable implementation now returns `gameWouldNotReopen`. SQLite retains the exact revision-0 record and the original Ready decision reopens unchanged.

The final selected-Ray and existing storage files pass seven tests. Independent execution reproduces seven with a working-diff hash equal to committed `1901c2aa77f4`. The full existing recoverable protocol passes 17 tests. MCP typecheck, continuation-descriptor check and selected lint pass. Independent source review finds no blockers after the native protocol regression passes. Replay now runs before every changed pending commit; replay purity and the unmeasured cost remain limitations. These configured and poison controls use the real codec, store and Runtime, but do not yet drive a corrected answer through either public tool surface.

Reproduce the focused checks on their research revisions with Node 22 and the repository resource lock:

```sh
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/cold-ray-recovery.test.ts
pnpm --filter @dnd/mcp exec vitest run src/selected-ray-play-session-restore.test.ts src/play-session-storage-boundary.test.ts
pnpm --filter @dnd/mcp exec vitest run src/recoverable-play-session-protocol.test.ts
```

Then test the actual revision-checked SQLite commit and loss of an actual MCP response frame through regular and ChatGPT. A failure before commit must preserve the stored bytes. A lost response after commit must reopen the accepted Touch question without repeating Ray, costs or healing. Two contenders that loaded the same revision must not both commit. Server reconstruction within one test process must not be reported as another cold-process result. The publication contract here is the authoritative world snapshot followed by client reply delivery; no new external event ledger is required. Full regeneration, complexity and the remaining migration gates stay open.

### Action publication, lost replies and retries

**Continue with a real process crash; keep production unchanged.** Research `61f0df10b191` and `c3987cc73b94` add four regular/ChatGPT by held/failed Concentration scenarios and one opposing-answer race. Public play starts at a legitimate selected Ray's returned save retry after Action Touch setup.

Each scenario aborts the real SQLite UPDATE with a temporary trigger. The entire row, revision and command archive remain unchanged. Removing the trigger and retrying the same arguments accepts once. A transparent repository observer returns the original result. The test suppresses the actual successful SDK response by request ID after observing the committed successor. New services, server and repository reopen the original Touch 3d6 question. Public resends of old Ray and completed Touch damage refuse without changing the entire record.

Wizard goes from 18 to 14 after Ray and 17 after Touch; Ogre loses six HP from its recorded starting value. After Touch settles, stored state again shows one spent slot, Action and Reaction, and one 10-foot Speed reduction. This catches the independent review's counterexample of correct HP with a second slot charged at settlement. Three actual End Turns return to Wizard, with repeat offered only for held Concentration. Repeat execution is not checked here.

The race uses two public clients, two hosts and two SQLite connections in one process. Both real commit calls receive the same revision. One commits, one conflicts, the losing public answer refuses, and exactly R+1 retains the winner's world and pending Touch.

Five publication cases pass. Publication plus selected-restore files pass eight independently on exact clean `c3987cc73b94`, with unchanged hashes. Types, descriptor, selected lint and commit checks pass. Independent source review finds no blockers for this scope. The unchanged mixed Quint bridge passed integration at `ca5304ba87` with 24 one-trace adapter replays, adding no roll coverage. Merge `cec91d8a57` integrates publication with cold Runtime recovery; its publication, selected-restore and existing storage files pass 12 cases.

```sh
pnpm --filter @dnd/mcp exec vitest run src/selected-ray-publication.test.ts src/selected-ray-play-session-restore.test.ts
```

These hosts still run in one test process and close normally before reopening. Next kill the owning MCP process after commit but before delivery, wait for its exit and reopen the same session in a fresh process. Start regular/failed, then both surfaces and outcomes. Power loss, fsync behavior, cold Metamagic, the converted parent direction, `end_battle` and broader readiness remain unqualified. Production and prior negative witnesses remain intact.

### Cold MCP process termination

Research `6ac325a452ef` adds `selected-ray-cold-crash.test.ts` and its process worker. The parent prepares only the initial stored retry. A producer runs the actual MCP host, accepts the corrected Ray save, observes R+1 through a separate SQLite connection and suppresses the matching successful response. It records a receipt and kills itself with SIGKILL before cleanup. The parent waits for signal exit before starting a distinct consumer process.

The consumer receives the database path, session identifier and surface, with a static deployment registry. It compares the logical row digest before public reads and recovers the same original Touch 3d6 question. It completes Touch once, checks Wizard 18 to 14 to 17 and six damage to Ogre from its recorded starting HP, one slot, Action, Reaction and 10-foot Speed reduction, then performs three actual End Turns. Only held Concentration offers the next-turn repeat. Four cases pass independently on unchanged committed source, covering regular/ChatGPT and held/failed. Earlier stale-answer and duplicate-publication checks remain separate; this cold matrix does not repeat them.

```sh
pnpm --filter @dnd/mcp exec vitest run src/selected-ray-cold-crash.test.ts
```

This qualifies process termination after the observed commit, not power loss, fsync behavior, cold Metamagic or repeat execution. Public play still begins from a prepared stored retry. Next admit the candidate through the offered public Ready choice, retain the original native Touch owner, finish the battle publicly and verify returned sheets. Validate the exact reaction command before consulting deployment selection. Missing selected implementations must refuse without spending or publishing; restoration must use the saved selection without consulting the selector again. No production switch follows from the cold result.

### Oracle regeneration and the next certificate

On clean master `2b0e317c5503`, the normal corpus command overflows AJV's generated validator stack. Research `cb0aee1dabb4` moves the 152 ordinary-hole alternatives behind local schema references without changing validation options or corpus input. Expanding those references reproduces the original schema. `2443e16449b4` makes Trace parity validate the actual published schema rather than a transformed proxy, including a rejected negative movement budget. Independent execution passes 25 tests and the normal corpus command; its 2,207,113 output bytes equal the tracked corpus. An inline probe's baseline success does not reproduce the normal CLI failure.

Integration `9dc1eab97f` passes the Oracle stage during full `pnpm regenerate`. The first later failure is the authored-id site certificate, reporting three authored identities in `lab1349-paid-owner/parent-fixture.ts`. Its consumers are test and MBT support. Rename that fixture as test support and update imports, preserving the certificate and executable Quint bridge. The failed run leaves no generated diff. Full regeneration and the second byte-stability run remain open.

Evidence correction: the publication and cold tests assert Ogre's recorded starting HP minus six, not a hardcoded 59-to-53 pair. The published Ogre record has 68 HP. The earlier numerical narration was wrong; the relative six-damage assertions and test results are unchanged. Public admission play must record its actual starting checkpoint before asserting the final total.

The mechanical fixture move is committed at `3c95417e3e`: identical contents, three test/MBT consumers and no production import. Independent execution passes 45 checks across three files, including 24 one-sample Quint adapter cases and 21 focused tests, with unchanged source hashes. The subsequent authored-id check reports no remaining authored execution identities; it stops on three stale certificate fingerprints for generic `command`, `commandIssue` and `reactionCommand` declarations. Review those sites and regenerate the certificate through the normal runner after integrating the public-admission change, which touches the same lifecycle. Do not add exemptions. Full regeneration and its second stability run are still pending.

### First shared-Core public attack

The project owner prioritizes a real shared-Core attack over further variations of the earlier resolver. Public admission `889b341b99` and follow-up `d3842a50ee09` provide the offered Ready entry. Independent source review of `889b341b99` finds no blocker within that bounded admission witness. Author execution passes its six admission and five publication checks, 30 existing MCP checks, 19 native readied tests, and one cold regular/failed regression. The follow-up six admission cases pass with returned sheets and retained-refusal assertions; its final review is separate. These counts do not establish that the attack runs through shared Core.

#### Plan before the Core demonstration

Before the Core demonstration, `candidate-ray.ts` was a hand-sequenced, fill-aware Runtime resolver. It did not call the ordered-hit generator. The planned next experiment shared the actual ordered-hit function between its existing trial and a selected Ray adapter on real BattleState. Enter after legal target admission, before the attack-roll question. Runtime alone supplies accepted answers, saves and publishes. Core owns the question, current-world hit decision and lawful consequence without inspecting replay history. Load while waiting, submit a new answer, return to the same Touch and show the next legal action. A refusal inside Core must change the outcome, and substitution of the previous resolver must fail the check even if HP match.

Use one regular held-Concentration route first, then a miss; no artificial order or contribution question is granted to Ray. Further old-route matrix work and repeat-execution expansion are deferred. That planned Core implementation belonged to `research/1349-core-ray-ready`; production and the current migration stop conditions remain unchanged. No owner design review is requested before this playable demonstration exists.

The full run on integration `ec1af31a8d` passes Oracle and reaches the last generator, then stops on `interrupt-lifecycle.ts:278`: the new indexed type access `reactionCommand` is classified as authored Command. This is a type annotation, not a rule dispatch. Use the existing shared `BattleReactionCommand | undefined` as the return-field type rather than adding an exemption. No generated file changes in that failed run. The repair belongs with the Core candidate; do not delay the first playable demonstration with another old-source matrix or claim regeneration/stability passed.

### Shared-Core demonstration result

[Code, SDK sequence and controls](experiments/core-ray-ready/README.md) are preserved together. Final research `09160043a4` integrates on `research/1349-current-master-replay` at `d3a2a538a2`, not on production master. Independent execution on `e7fe715fe0` passes two regular public cases: held-Concentration hit and natural miss after SQLite reconstruction. The hit returns the same Touch and settles Wizard/Ogre at 17/62; miss skips Ray damage/save/slow, returns Touch and settles at 21/62. Actual End Turns advance initiative. The hit branch checks next-turn repeat availability and `end_battle` sheets.

The common-source hit-to-miss mutation changes both fixture and MCP. Literal old-resolver substitution fails at the first damage question, Ray Cold 2d8 instead of Touch Necrotic 3d6, without another answer. Mutating only old `rollAttack` leaves Core hitting. The control runner exits zero after recognizing that deliberate failure, and independently recorded source hashes match before and after. One existing candidate-Ray Action/held Quint case passes one sampled Rust trace at seed 1349, with 23 cases skipped. No matrix was removed or expanded.

Source review confirms the erased type-only fix `0c6e267b72` preserves that execution; `09160043a4` changes only a scope comment afterward. Final MCP typecheck/descriptor, fixture strict types and selected lint pass in the author run. The generic Core is replay-free, while its legacy post-damage adapter still receives replay options. The new server shares the same process and SQLite repository; this is not cold Core. An empty defense does not qualify an AC-changing interruption. Production stays native.

Continue without owner review into damage authority, independently composed Sneak Attack/Trip/Fire's Burn and reusable Surface publication. Their initial witnesses are recorded in the roadmap, not duplicated as new discoveries. The authority candidate constrains fixture HP writes and handles lethal Rebuke; event-cause authorization remains separate. The independent Trip candidate checks exact admitted pool identity and one aggregate settlement; publication and recovery remain separate. Family migration stays paused until these contract checks and remaining production gates are addressed.

### What stopped the combined regeneration?

The native pinned compiler run on `9dc2a643d0` completed Surface peers, schemas, Oracle corpus and coverage reports, then failed the final Authored-id certificate check. Its only violation was `interrupt-lifecycle.ts:24`, the imported `BattleReactionCommand` declaration. The earlier indexed `reactionCommand` type had failed the same lexical distinction. Replacing annotation syntax did not resolve the collision with the authored spell Command.

The existing type confirms a controller's Reaction command through `controllerId` and `sourceProcedureRef`. The checker already treats that control meaning separately at its declaration and nearby Reaction functions. The bounded repair is to recognize the imported type in the same exact-path semantic group, with a reviewed AST site certificate. Actual Command spell dispatch and a copy into an unrelated file must still fail. The exact-path fix and self-tests pass in `d2ddada7e8`, and its full certificate writer passes. Independent source review found no blocker; the four added and three removed certificate rows have also been independently matched to the TypeScript AST. At that earlier checkpoint, source refactors still required another full regeneration and byte-stability run; the later combined result is recorded below. An earlier attempt using the emulated compiler was intentionally stopped when the pinned native compiler was found; that cancellation is not a product failure.

The next combined candidate also includes an actual named-pool Quint-to-production bridge and cold Core checks from public Ready. Grease's slot-owner repair stays a bounded query on the existing replay checkpoint. It creates no new payment owner or saved field and must disappear when the owning cast carries payment authority across nested calls. Its exact mixed-call Quint walk now covers six cases in `2100766495`, including the free-parent control, and eight public games pass on the two MCP surfaces. [Independent execution and both payment mutations](experiments/grease-shield-owner/README.md) now confirm that bounded result on the exact revision. Combined-checkout checks are pending. No family migration or production switch follows these intermediate results.

### First combined regeneration after the refactors

The [full run on `ea29fa23bc`](experiments/integration-checks/README.md) now passes. Independent review confirms the two generated diffs: the exact-pool Quint owner in the Unit matrix and the two generic command certificate rows for the refactored function. They are committed at `048fedd50a`; no new exemption was added. The normal complexity prune only lowers or removes the two improved allowances. The second full generation on clean `dff94402e8` passes with no tracked or index changes. Combined play passes 34 Quint traces with production replay and eight Grease public games. The first Ray command passes eight cases before a 90-second SDK timeout in regular cold Core, with ChatGPT cold unrun. Its bounded cold-only repeat passes both surfaces under the original deadline; keep the first failure, whose cause is not established. These checks qualify that frozen combined source, not the later consequence changes. No production switch follows.
