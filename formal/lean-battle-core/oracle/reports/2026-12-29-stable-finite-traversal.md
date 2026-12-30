# Stable traversal public regression

Wave 8 updates the existing oracle regression for the repaired scheduler. `grantPre` is the existing four-creature grant scene before ending the living foe’s turn, with `ending = false`. Its WF, actual `State.Ready`, and all four original `endTurn_passes` premises are proved. Actual public `settle(endTurn ...)` equals the existing `grantRun.state`; the actual `.command .endTurn` returns that same state, including actor 0’s retained 1d4 start question. This is a concrete public-command regression, not a general scheduler theorem.

`historicalLiteralAdvance` explicitly computes the old `nextTurn(unwindTurn(endTurn ...))` branch. Its old outcome/empty-stack/ending guards hold, but it skips to actor 2 instead. The nested `ThreeActor` block also preserves the exact Wave 7 counterexample’s feature 701, reaction 702, three-creature roster and four premises. Its actual public command reaches actor 0’s 1d4 question; the historical literal formula selects living actor 1. Neither case weakens `RuleSet` or assumes equality to a computed output.

The unchanged file failed ordinary Lean against the repaired core at the old `public_advance_bridge_false` proof: its claimed public turn 2 is false. The updated historical negatives and actual positives pass together with every existing theorem in this file, using ordinary Lean 4.37.1 with warnings as errors. Printed dependencies contain only `propext`, `Classical.choice`, and `Quot.sound`. One intermediate updated attempt failed because `decide` could not synthesize equality on `Except`; the final command proof instead composes definitional command admission with the checked state equality.

Focused replay used a private copy of the 13-module `Dnd.Run` import closure, with all six repaired module sources and outputs checked against the fresh normal candidate build receipt. It recompiles unchanged `StablePhaseRelation` before this file. No old `Invariant` is mixed with new `Step`; `Dnd.Rules` is not imported. Evidence, exact hashes, commands and retained failures: `/tmp/lean-day29/wave8/traversal/receipt.json`. Replay of that pinned snapshot:

```sh
bash /tmp/lean-day29/wave8/traversal/check.sh
```

After integration with the repaired core, the unchanged repository checker remains `formal/lean-battle-core/oracle/check-stable-finite-traversal.sh`, preserving its `StablePhaseRelation`/`Dnd.Run` imports. This focused check does not claim the full gate, native replay, production or Quint MBT qualification; those remain separately owned. No checker or `Dnd` source changed in this batch.

# Historical finite Stable phase traversal

The oracle-only executable proof now derives a finite initiative itinerary and follows actual start/end work through consecutive quiet slots. It is not installed in the public scheduler; the original 18-input Stable/Heroism failure remains open and was not rerun.

`quiet_transfer` derives WF, fixed order, consumed-slot down state and no activation from actual interpreter `SameBody`/`Shifts`/`Fades` facts. `exhausted_spec` composes them: exhausting every position while undecided contradicts a living participant's existence. `finite_frontier_kind` excludes invalid indices and exhaustion; order change remains an explicit unsupported stop. `finite_count` bounds attempted indices by initiative length and proves no duplicates. Attempts form a queue prefix, not callback counts. The scan consumes that list structurally, without added fuel.

Operational entry `advance` requires a completed current end procedure (ending, empty stack, no winner), ticks that current end boundary once, then scans. `advance_ready_or_changed` proves existing `State.Ready` or changed-order for WF rules/state with an initially undecided battle. This is not arbitrary pending-context scheduling. Generic terminal classification does not assert readiness when both teams are down. Actual Death Save selection filters existing save frames by `Frame.need`; Stable has no save, genuinely unstable creatures do. Dead slots get existing boundary bookkeeping without callbacks.

The same driver checks two consecutive quiet Stable slots, each start/end mark once, start-duration 2→1, one round wrap and a living successor. Shared end construction on slot 1 opens actual 1d4 damage: public `step` rejects 5, accepts 1, kills the last foe and yields `Ready.finished`. Remaining end work is cleared and actor 2 gets no start mark; deliberately dispatching after terminal supplies the adverse mark. An old-current end timer becomes 1 through `advance`, whereas raw scan omitting that boundary leaves 2; independent design review found and corrected that first-wrapper gap.

A real start-grant question rejects 5 and accepts 3. Internal retained-phase `answer`/`unwind` preserves one prefix/suffix mark and one start tick, then shared end work plus the computed remaining queue reaches a living successor. This nonterminal cursor resumption is internal, not old public `step`. Restarting its boundary expires the timer early and reopens Recharge; replaying callbacks separately duplicates the prefix mark. These are distinct reached controls, following direct inspection of a false combined-control premise. Genuine Death Save/Nat20 and dead-slot controls check one start sequence after regaining 1 HP and no callbacks for dead participants.

```sh
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-broad-workspace-lock.sh formal/lean-battle-core/oracle/check-stable-finite-traversal.sh
```

Author and independent exact-script runs passed, exit 0: warm `Dnd.Run` validation (27 jobs), Wave 4 relation recompilation, ordinary Lean `v4.37.1` with warnings as errors. Printed proof dependencies are only `propext`, `Classical.choice`, `Quot.sound`. Source SHA `34355e2332cb68aad4346e3243c5734919946b5b9bf600a60633a59dd7f9fe8c`; runner SHA `e4bdc844b1f796b08f0089e8eb83bf29dd5d64426daf081fe7618fb0776e6274`. Receipts `final-check.log` and `independent-rules-check.log`, commands, failures and raw premise inspection are in `/tmp/lean-day29/wave5/proof/`. Independent source/evidence audit also passed.

The exact public bridge is checked false on the same grant case: `public_advance_bridge_false` compares old `settle(endTurn ...)` with the driver. Old scheduling reaches actor 2; the driver reaches actor 0's grant question. Replacing the old settle/nextTurn branch still needs retained nonterminal phase/queue mapping and a new frame/fuel induction that admits real end effects and genuine turn progress. Existing `nextTurn_same`, `settle_cases`, `step_fuel` and stack bounds remain unchanged; isolated readiness supplies neither that bridge nor global fuel monotonicity.

No `Dnd` source, old theorem, native binary, production code or Quint bridge changes. No public integration credit: old failure/new pass, six controls, gate, scenarios, full fixed collection and explained deltas were not run. The six Stable histories remain historical. `pnpm --silent plan:verification --base 7eb0a37a6d` flags these formal paths unowned and proposes workspace fallback; only focused proof checks ran, with no workspace-test credit.
