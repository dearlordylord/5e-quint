# Spark admission counterexample at e04b43de28

The smallest existing executable probe is
`docs/design/battle-execution/experiments/admitted-step-boundary/author-label-collision.ts`.
Its assertions preserve the current failures and the working control. The
composition-series regression already asserts that renamed Spark should leave
18 HP, but marks the failure as known.

From the isolated worktree `/tmp/battle-1349-spark-sol`, branch
`battle-1349-spark-sol`, revision `e04b43de28e2e031ece5e3f1a43280ca0b15a24b`:

```sh
. scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad \
    pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/author-label-collision.ts
```

The one local execution acquired the ordinary lock and exited zero:

```text
Repeated Spark, renamed after load: 14 HP (required 18)
Fresh run with identical damage proposal: Repeated damage: Spark
New Ray, same label as Spark: Repeated damage: Spark (required 14 HP)
New Ray, different label: hit 16 vs AC 15, 14 HP
```

The first Spark consumes no answer, deals 4 damage and notifies the observer
once. The first discrepancy is a second hit-point write and damage receipt on
a restored copy with the same source, target and amount, and a changed label.
The fresh same-label Ray reaches the attack and Cold damage questions before
failing. Both Ray branches start from the same saved 18 HP.

In `experiments/ordered-hit/core.ts`, line 282 reads the author id from the
proposal, lines 286–287 use it as the duplicate guard, and line 299 writes HP
loss under that id. Line 325 passes standalone damage proposals through.
Lines 393–403 set the same field to the attack label, which lines 389 and 412
also use for the dialogue. This couples permission to apply a consequence to
what the author calls it. The fixture serializes world state alone at probe
line 30, so the probe does not yet provide an owning admission to resume.

## Expected trace for the next executable regression

1. The owner admits non-hit Spark. Standalone 4 damage takes the target from
   22 to 18 and produces one receipt with source, target, amount 4, loss 4 and
   no Hit. Save the owner's execution state with the world.
2. Restore and revisit that application under the same admission, with a changed
   display label and no new answer. HP remains 18 and the settled observer
   work receives no second notification. An independent pause inside the
   response should retain that pending work when the damage write has settled.
3. Independently admit a shared ordered-hit Ray whose display label is also
   Spark and whose source, target, and damage amount match the first occurrence.
   Answer the offered attack and Cold rolls with [8] and [4]. Check the real
   hit at 16 against AC 15, then 14 HP and exactly one new receipt containing
   the Hit. An unchanged snapshot branch can keep the existing different-label
   control.

The pair distinguishes owner-issued application identity from identity derived
from labels or damage payloads. A transaction ID alone would also need to
distinguish independently admitted applications within one parent transaction.
A host must preserve the distinction between an already applied world change
and a procedure that still owes its response. Applying this at host admission
would let a new rule author change the name and supply damage facts without
inventing a replay key or reading past execution.

This execution covers the fixture damage interpreter and its use of shared
ordered-hit for Ray. Its fresh Ray call is a fixture invocation, with no actual
Ready admission, Runtime recovery, Quint MBT, or MCP evidence. There are zero
new mechanics or closed regressions. No shared interface, production route, or
tracked document was edited.
