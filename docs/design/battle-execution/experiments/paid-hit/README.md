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
