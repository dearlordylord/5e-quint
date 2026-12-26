# Focused verification

Use the owning pnpm scripts for the changed boundary. `pnpm typecheck:affected
--base REVISION` selects affected packages; proof and model-based lanes have
separate scripts and resource locks. A changed rules obligation needs its owning
semantic witness, not only an import or coverage receipt.

`pnpm typecheck` checks the Node packages as one program, defined by
[tsconfig.workspace.json](../../tsconfig.workspace.json), so shared sources are
checked once. A package outside that file is checked alone. Each package's own
`typecheck` script still works for focused checks, but the shared program
rejects unused locals and the scripts of battle-runtime,
character-battle-runtime, mcp and opaque-oracle do not, so a focused check can
pass where `pnpm typecheck` fails.

Type checking uses TypeScript 7.1. The alias `@typescript/native-7.0` keeps 7.0
for declaration emit, the npm distribution build and MCP operation accounting,
whose launcher internals and compiler APIs changed in 7.1; it can go once those
run on 7.1.

Direct Quint or filtered MBT work uses [the MBT lock](../../scripts/with-mbt-lock.sh).
After exit 137, inspect the named process and memory pressure before retrying;
another broad run can repeat or worsen the same resource failure.

Call `runMbt` from `@dnd/shared/mbt-runner` in a model-based test. It replays
traces from Quint's Rust evaluator and keeps compiled specs in `.quint-cache/`,
one cache for each worktree. `pnpm mbt:warm-cache` compiles the specs before the
tests need them. These variables set what a run explores:

- `MBT_TRACES`: the traces to replay, 4 by default.
- `MBT_MAX_SAMPLES`: the runs to simulate, of which the longest become traces. By
  default 4 for each trace and at least 200.
- `MBT_STEPS`: a lower limit on the steps of a trace than the test sets.
- `QUINT_SEED`: the seed, new for each run by default.
- `MBT_BACKEND=typescript`: Quint's TypeScript simulator, without the cache.

When a run fails, `runMbt` prints a line that repeats it with the same traces.
The line does not take the MBT lock. Run it from the repository root, after this
prefix:

```sh
. scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-mbt-lock.sh env PRINTED_LINE
```

Files that still call `run` from quint-connect replay 1 trace by default, except
`feat-grant-occurrences` (5) and `find-familiar-ritual` (12). They read only some
of these variables.

`pnpm mbt` takes the MBT lock, fills the cache and runs every `*.mbt.test.ts`
file of the packages. It passes its arguments to Vitest, for example `--shard=1/4`
or a file name. If a spec doesn't compile, it stops before any test.
`MBT_WORKERS` sets the number of workers, 2 by default. The files of a worker
share their imported modules
([vitest.mbt.config.ts](../../vitest.mbt.config.ts)), so a file must restore the
globals and the shared state that it changes. To see whether a failure depends on
other files, compare the run with one that has `--isolate` and the same
`QUINT_SEED`.

In a driver for `runMbt`, add a `step` action only if it replays something.
`runMbt` fails on a step that Quint did not name, unless the driver handles it.
The `run` of quint-connect skips such a step and its state check instead, so an
empty `step` handler in those drivers stays until the file moves to `runMbt`.

CI runs the whole suite on every pull request
([mbt.yml](../../.github/workflows/mbt.yml)). The
[nightly run](../../.github/workflows/mbt-nightly.yml) replays 32 traces for each
test. It then repeats the suite with `MBT_STEPS` 1, 2 and 3, because Quint keeps
the longest traces and so hides a mismatch on a path that ends early. Every run
draws a new seed. It starts and, if it fails, ends with the line that repeats it.

A red test that waits for an issue stands in
[mbt-known-red.json](../../scripts/mbt-known-red.json), with the issue number.
`pnpm mbt` still runs and names it. The run fails on any other red test, and on
an entry whose test passes, is renamed or is deleted, so a repair also removes
its entry. The run ignores a passing entry if `MBT_STEPS` is set, because a short
trace may end before the mismatch. `onlySomeSeeds` marks a test that passes at some seeds; only a run with
32 or more traces, such as the nightly one, fails when it passes. Do not add an
entry for a failure that your change causes.

The nightly run also names the actions of a driver that no trace took.
[mbt-known-unreached.json](../../scripts/mbt-known-unreached.json) lists the known
gaps, and a new one fails the run. Close a gap with an init or a step action that
leads to it, then remove its entry. To see the gaps of one file:

```sh
MBT_REACH_FILE=/tmp/reach.jsonl MBT_TRACES=32 pnpm mbt FILE
node scripts/mbt-reach.mjs /tmp/reach.jsonl
```

The report leaves out calls that fail and tests that call `run` from
quint-connect. It counts the calls of a file together, so it misses an action that
only one of several specs with that action name reaches.

A test that needs the end of its trace, for example because it checks that every
action ran, sets `needsAllSteps`. `MBT_STEPS` then does not shorten it.

A result qualifies the inputs and scope it actually exercised. Before reusing it,
compare source, generated artifacts, configuration, dependencies, and any external
or session state. An unchanged source file alone does not establish that all those
inputs match. Keep accepted qualification separate from a diagnostic experiment.

[Verification commands](../../package.json), [resource locks](../../scripts/with-resource-lock.sh),
and the [Linux verification adapter](../../scripts/linux-verification/README.md)
own execution details. The [review tooling](../../scripts/semantic-review/README.md)
describes what report validation cannot establish.
