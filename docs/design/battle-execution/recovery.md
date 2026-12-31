# Recovering the selected Battle Act

The first candidate for [roadmap item 5](ROADMAP.md#5-can-the-table-continue-after-a-restart) reopens the Battle Act first offered to the table. Replaying only the last pending question can repeat a paid cost, lose another creature's earlier answer, or resume the wrong hit. The smallest check holds two independent Concentration saves open, answers either first, then restores and tries a wrong answer before correcting the second one. The unresolved save should keep its identity while the selection advances.

## What to retain

| Fact                                           | Who owns it and what it distinguishes                                                                                                                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initial Battle Act and settled battle snapshot | Runtime connects the act to the battle and world it began in. A nested spell or unasked question cannot become another replay root.                                                                                                               |
| Invocation and branch                          | Runtime identifies one occurrence of a particular act. Two independent copies can take different branches. A reply bound to one branch cannot settle another, even if its text and participants match.                                            |
| Accepted input in order                        | Keep the answer, decline or observed event and the occurrence it belongs to. A visibility report belongs to the question that used it. A report of a fall can open a Reaction. Retain accepted operations, including events that are not answers. |
| Request and actor                              | Check the request occurrence and its owner before the value. If only one member of a group answers, the other request keeps its identity. Hold a reply for a future request outside Core until Runtime can accept it at that question.            |
| Live revision                                  | The store gives publication authority to one successor for a given revision. Restoring a snapshot gives an isolated attempt. Two copies can be compared privately.                                                                                |

The production archive already retains the initial session and ordered operations. The [operation type](../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L397) includes ordinary subject answers, interrupt decisions and a report of a fall. [Restore](../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L2208) replays from a settled root and rejects a replay whose resulting retained continuation differs. Its archive also includes checkpoint and frontier data for the current resolver. This gives the trial an existing replay seam. Replacing the saved frames with an input log alone still needs evidence.

## Acceptance and publication

- An invalid value, wrong actor or wrong request preserves the current public question and prior legal inputs. Check the live revision separately. The table can rediscover the current view and answer a sibling question that is still outstanding after another creature replies.
- A legal decline starts the decline branch. Legal cancellation applies the policy for costs and effects already incurred and returns to newly legal acts. A technical refusal before acceptance discards the private attempted changes.
- Validate and compute the successor privately before a revision-checked commit. Show the accepted successor after the commit. If delivery fails after acceptance, the table can reopen to the accepted state or pending question. Replay of the delivery cannot repeat gameplay. Confirm this by dropping an actual reply after commit, then reopening through each tool surface.
- The same accepted inputs must reconstruct the same observable request. An unexpected actor, set of options or request occurrence is a restore failure, before any new world change can publish. The interpreter uses retained visibility, range and spatial reports.
- Keep costs in their owning game procedure. Restore and reply admission bind the occurrence. Payment follows the owning cast even when a different creature raised the current Reaction.

## Current checks and their limits

On `bdb89531d4`, with Node 22.19.0, the transaction admission, unwind and SR04 files passed 39 tests. These include rejecting a transaction from a different session, restoring an accepted prefix after a rejected batched fill, and retrying nested damage without rerolling the outer attack. These checks exercise Runtime continuations in one process.

The recoverable MCP protocol run selected three tests for concurrent draft mutations, storage failure and canonical state reopening. All passed. The [draft race](../../../packages/mcp/src/recoverable-play-session-protocol.test.ts#L1826) demonstrates one accepted write and one stale rejection with an explicit draft revision. [The recoverable operation](../../../packages/mcp/src/recoverable-play-session-operation.ts#L222) commits before publishing its projection and reloads on a storage revision conflict. Test whether a Battle Act reply bound to a still-open sibling request also rejects a stale battle revision with two clients through the live public surfaces before cutover.

The [existing paid-hit test](../../../packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts#L1360) drives a readied cantrip interrupting paid Vampiric Touch across in-process restoration and actual End Turns. It covers Action, Seeking and Quickened routes and both Concentration results. The [independent plan](verification.md#restoration-and-refusal) records the remaining comparisons for early answers, visibility, cancellation and failed delivery. Compare fresh processes with uninterrupted play before removing any spell-specific recovery. Judge the generator interface separately from this storage question.

## Two saves in the current Orb route

The [Warding Bond regression](../../../packages/battle-runtime/src/chromatic-orb-chained-spell.test.ts#L1083) starts with the offered Acid Orb. Nine rolled Acid damage applies four to each creature. The runtime currently asks the beneficiary first and the bond caster second. Retaining and reopening at each question works. A contradictory reply to the resolved first save is refused, leaving the second save available. Correcting it leaves the creatures at 20 and 28 HP, drops only the beneficiary's Concentration, and lets the caster End Turn. All 57 tests across the Orb and Warding Bond files passed, and battle-runtime typechecking passed.

An [isolated probe](experiments/early-save/early-save.patch) used the caster's save reply from a control run and submitted it before the caster's question. The engine displayed the beneficiary's question again. Answering that question immediately settled the attack using the early caster answer. The premature answer survived without the table seeing the second question. This is evidence about the Runtime transaction boundary. The probe supplied a reply the normal table could not yet discover.

In a disposable checkout containing the regression, apply the probe with `git apply --unidiff-zero docs/design/battle-execution/experiments/early-save/early-save.patch` and run `pnpm --filter @dnd/battle-runtime exec vitest run src/chromatic-orb-chained-spell.test.ts -t 'restores both Warding Bond'`. The probe expects the recorded baseline divergence and belongs outside the normal regression suite. The candidate must ask for the save before accepting the reply, or expose both questions together with separate request identities. Both-answer ordering, cross-process restore and revision-aware battle publication are still open.

The [active Battle Act MCP check](../../../packages/mcp/src/recoverable-play-session-protocol.test.ts#L2194) also passed. It reopened SQLite-backed play, had two clients race to answer the same attack-roll question, observed one accepted fill and one hole-mismatch refusal, then finished the attack and executed `end_battle`. This is one regular MCP scenario with server reconstruction within a test process. The still-open sibling case and failed delivery after commit remain separate.

## What did two Rays prove about replay?

In the [cold public games](experiments/tactical-shift-return/public-mcp/two-rays-cold/README.md) both MCP surfaces reached this pause. The Fighter starts at 44 HP. Second Wind still owes healing.

```text
Second Wind → Tactical Shift
  5 feet through Spike Growth                 44 → 40
  Wizard A releases Ray                      40 → 37
    Fighter can Rebuke A                     waiting
    Wizard B releases Ray                    37 → 33
      Fighter can Rebuke B                   waiting here at process death
```

Both Wizards have spent their Reactions and ended their held spells. A new process opens the SQLite session with the selected implementation installed. A fresh selection would fail. Repeating B's damage answer at the offer fails at the public input guard. Saved operations and the continuation stay unchanged. Decline B and the table sees A's original offer at 33 HP. Decline A and Second Wind heals 6 once to 39. The Fighter keeps the Reaction and free Rebuke, spends the Bonus Action and a Second Wind use, and can end the turn and battle.

Accepting B would require resolving that response before returning to A. This run declined both. It also did not test an invalid answer admitted to Runtime, racing writers, power loss or recovery from answers alone. The first [public Ray](experiments/core-ray-ready/README.md) reopened SQLite in one process. This later game crosses a process boundary while retaining native frames. Neither selects a universal replay root.

A second failure explains why names cannot substitute for occurrences. On `5155aac409`, renaming Spark made a restored hit deal damage again (18 → 14 HP). A fresh Ray labelled Spark could instead be refused. The [fixture repair](https://github.com/dearlordylord/5e-quint/blob/78b76034a408084880d942201c8c9d165bb329a6/docs/design/battle-execution/experiments/admitted-step-boundary/spark-admission/README.md) gave the battle owner a number per admission. This distinguishes a new call from a replay even when labels collide. It leaves public request identity and exclusive publication to Runtime.

## Why did the order question come back?

In the [Brutal Strike retry comparison](../../../formal/lean-battle-core/oracle/reports/2026-12-30-wave16-continuation-retry.md), 12 + 3 still hit AC 10 + 5 after Shield. The Wizard had spent the slot and Reaction. The table put Brutal Strike before damage and appended an invalid Concentration answer using the order Hole. Inspect the first reply before a helper answers another order automatically.

| Request                         | Observation on E1 replay and retained execution at `6b376c872a`                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Order alone                     | The Barbarian can choose Hamstring Blow.                                                                                                  |
| Order and invalid tail together | Both retained the order and asked for it again. An empty reply on the returned transaction exposed Hamstring without repeating the order. |

Both routes finished at 191 of 200 HP with one speed reduction. Trying the preceding transaction instead worked on replay and failed with `foreignTransaction` on the retained path. The [stale question](https://github.com/dearlordylord/5e-quint/issues/1805) also appeared on the native baseline `fc97aeaefa`. The preceding-token difference belongs to the experiment. Neither route tested a restart here.

The owner was open to **atomic rejection of the latest request**. With that policy a mixed request would discard both new answers and legitimately ask for order again. Keeping the accepted prefix would instead require showing Hamstring immediately. If the order succeeded in a separate request, both policies keep it. Both keep Shield. No atomic policy was installed by this comparison. An SDK host could collect hit and damage dice together while still submitting each only when due. That convenience cannot authorize [recording unconsumed answers](migration.md#why-did-whispers-reject-the-spike-growth-roll).

## Can a repeated command answer the next question?

A request ID must name one asking. Answering an old offer again must fail even if a second offer has identical text. The answer-identity branch (through `9e6615fab1`) exercises replies using the latest question ID. An act that asks nothing has no such ID. A repeated command can therefore be meaningful again against a later state.

The [original act key proposal](https://github.com/dearlordylord/5e-quint/blob/ff0b1248f6b9cbb8d0ba1a1307d4a55f59bc44fc/docs/research/act-key/README.md) was parked over client compatibility. The owner subsequently allowed breaking the public API. Require `actKey` on regular MCP acts without a keyless fallback. The proposal commit contains documentation only. Verify that replaying a command from an older list cannot advance the game, even when the same act is offered again. Checking the latest list and publishing a single successor remain distinct obligations.
