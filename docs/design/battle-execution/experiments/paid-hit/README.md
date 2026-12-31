# Paid hit baseline for phase 0

[Issue #1671](https://github.com/dearlordylord/5e-quint/issues/1671) · [Raw samples](samples.json) · [Phase review](../../migration.md#phase-0-review)

These are calls to the existing Battle Runtime at `cca073788`. Each row has five warmups and 25 timed calls. One Vitest worker alternated forward and reverse case order. Node 24.22.3, pnpm 10.29.3 and Vitest 4.1.11 ran on a shared host with 12 reported CPUs and a one-minute load average of 16.49 at launch.

| Case                         | Accepted operations | Interrupt frames | Median (ms) | Min (ms) | Max (ms) |
| ---------------------------- | ------------------: | ---------------: | ----------: | -------: | -------: |
| restore offer                |                   2 |                1 |      15.359 |   12.628 |   19.286 |
| restore save                 |                   6 |                1 |      50.355 |   44.351 |   91.464 |
| restore Touch damage         |                   7 |                1 |      47.207 |   39.014 |   74.308 |
| save pass                    |                   6 |                1 |       5.791 |    4.212 |   12.144 |
| damage after pass            |                   7 |                1 |       4.801 |    4.004 |   12.578 |
| save fail                    |                   6 |                1 |       5.532 |    3.978 |   18.722 |
| damage after fail            |                   7 |                1 |       3.942 |    2.671 |    7.025 |
| restore offer Seeking        |                   3 |                1 |      19.319 |   15.218 |   57.524 |
| restore save Seeking         |                   7 |                1 |      60.010 |   51.265 |  125.878 |
| restore Touch damage Seeking |                   8 |                1 |      53.904 |   44.099 |  250.671 |

Restore rows time `restoreBattleRuntimeContinuation` on a retained, cloned archive. The Touch damage restores follow successful saves. Other rows time `settleBattleRuntimeTransaction` on a captured session, transaction and input. Each call checked state outside the timer. Restores checked that the transaction existed but did not inspect the next request. Save submissions also checked the next question. Setup, archive cloning, encoding, storage and MCP transport are excluded.

Seeking changes both the caster and the work performed. Later questions require different calculations. Each case has one interrupt frame. These measurements cannot isolate the cost of one more operation or deeper nesting. Keep the outliers in comparisons. This run sets no budget.

## Repeat in a disposable checkout

Use the pinned revision with dependencies installed. Copy this experiment directory into the checkout if needed. The generator copies the original test with timing hooks. If the fixture has changed, check the insertion points before comparing. Run from the repository root with Bash inside Linux. The macOS verification wrapper does not forward the sample path into its Linux container. The output directory is fresh for each run.

```bash
set -eu
out=$(mktemp -d)
export PAID_HIT_SAMPLES="$out/samples.json"
echo "$PAID_HIT_SAMPLES"
testfile=packages/battle-runtime/src/phase-0-1671-timing.test.ts
test ! -e "$testfile"
trap 'rm -f -- "$testfile"' EXIT
python3 docs/design/battle-execution/experiments/paid-hit/fixture.py > "$testfile"
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism phase-0-1671-timing.test.ts -t "phase 0 timing"
```

The archived fixture changes the original probe's output destination to `PAID_HIT_SAMPLES`. The measurements used a fixed scratch file.

## Current-master comparison and stop condition

These checks use `04c77f646c`, Node 22.19.0 and a frozen pnpm install. The unmodified resolver passed 39 tests across the readied attack transaction, weapon change and admission suites. The local branch `research/1349-paid-touch-current` passed the same tests with a stronger Action case.

After the Ray save fails, the table attempts to answer it again at Touch's damage question. Runtime refuses it as a stale subject. Restoring the **returned retry** still reaches Touch's damage. Dice 1, 2 and 3 leave the Wizard at 17 HP and the Fighter at 24, with one slot and the other caster's Reaction spent. End Turn advances initiative. The Wizard has no repeat attack on the following turn.

| Isolated comparison                                                                                 | First observed difference                                                                                                                                                |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Native delegation control from the historical kit                                                   | Both Concentration outcomes pass. The original Runtime still owns the settlement and retains the payment checkpoint.                                                     |
| Completed-parent overlay from the historical kit                                                    | Both outcomes reach 17 and 24 HP with the expected slot. Neither can discover End Turn.                                                                                  |
| [Omit checkpoint emission](omit-record.patch)                                                       | All seven paid-hit rows fail when restoring the attack-hit offer. The archive expects a paid siphoning checkpoint.                                                       |
| [Ignore the retained payment record](ignore-record.patch)                                           | All seven rows reach the accepted Ray save. Action and Seeking then report unavailable spell resources. Quickened reports a spell already cast this turn.                |
| [Return the closed child's world](child-world.patch) with the [observer](child-world-observe.patch) | The Ray closes with Wizard 14 HP, Fighter 30 HP, Concentration gone and the Ray caster's Reaction spent. Runtime presents a settled act without asking for Touch damage. |

Rebuild the historical comparisons using `git show research/1349-core-evaluation:research/1349/<section>/<name>.fixture` into a temporary `packages/battle-runtime/src/lab1349-paid` directory, removing the `.fixture` suffix. From `common`, take `engine.ts`, `battle.ts`, `parent-fixture.ts`, `casting.ts`, `native-delegated-parent.ts` and `native-delegated-parent.test.ts`. From `red-overlay`, take `completed-touch-parent.ts` and `completion-owner-parent.test.ts`. Run `pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism src/lab1349-paid`.

Run each patch row on a separate disposable copy of the current comparison branch. Apply with `git apply --unidiff-zero` using the linked paths. Apply the observer only with the closed-child variant. Each row deliberately fails the baseline test. For the closed-child row select `-t 'Action.*maintained false, stale save false'`.

```sh
pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism \
  src/battle-runtime-readied-attack-transaction.test.ts -t 'the paid Vampiric Touch hit resumes'
```

The [Reaction close](../../../../../packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts) removes the window and immediately resumes its saved parent through the old continuation. The closed child state shows what a private return could deliver. To use that return, Runtime has to select the composed caller when it admits the Battle Act and retain its identity through the child. The parent must see the child's resulting world, emit the damage request, and settle through the same authoritative transaction. Returning the child as a top-level result loses the rest of the parent. Replaying the old parent needs the checkpoint again.
