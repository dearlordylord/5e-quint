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

## Memory Budget And Queue

Heavy commands go through [the resource lock](../../scripts/with-resource-lock.sh).
It starts a command when the machine's memory budget has room for it:

- The budget is three quarters of the machine's memory, or of the memory limit
  in a container. One command for each 6 cores can run, and at least one. CI runs
  one at a time. `DND_VERIFICATION_BUDGET_GIB` and `DND_VERIFICATION_COMMANDS`
  set other numbers, which every session on the machine should share.
- [verification-budget.mjs](../../scripts/verification-budget.mjs) lists what
  known commands need. A test run that names no test file counts as a full
  suite, and a shell chain needs as much as its largest known step. Anything else
  counts as 6 GiB. The table can't see into a script file, so state a larger
  need, for example `DND_VERIFICATION_NEED_GIB=15`.
- `DND_VERIFICATION_NEED_GIB=all` makes a command run alone, for example to
  measure time. Work that doesn't take the lock still runs beside it.
- Commands start in order of arrival. One that doesn't fit yet holds up the later
  ones, even if they would fit. A waiting command prints its position, and one
  that dies loses it. Ctrl-Z doesn't stop a waiting command.
- A worktree runs one heavy command at a time, because two can write the same
  generated files. A second one joins the machine's queue when the first ends.

The `broad` and `mbt` locks share the budget and the queues. The two names only
stop a `:body` script from running under the wrong wrapper.

A worktree whose script is older than the queue still works. Its command runs
alone. Commands that joined the queue after it started let it go first, but each
for at most 15 minutes at the head of the queue. Time beside a running command
that has a share doesn't count, because no older command could start then. A
stopped older command is passed over. Commands that joined the queue before it
started go first. Two older commands still win against each other at random.
On macOS each command runs in its own container, where older commands can't be
seen: if several commands may run, a steady flow of them can keep older ones out.

Tests with a time limit can fail when other commands run. Before you call such a
failure a defect or raise a limit, repeat the test with the whole budget. The
limit for suites that are known to be slow on a shared host is in
[shared-host-test-policy.mjs](../../scripts/shared-host-test-policy.mjs).

## Model-Based Tests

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

CI runs only the model-based files that run in
[hit-order-mbt.yml](../../.github/workflows/hit-order-mbt.yml). Whoever changes a
model, its driver or the runtime behavior it checks runs that model's file and
says in the PR which files ran. Some files already fail on master
([#1443](https://github.com/dearlordylord/5e-quint/issues/1443)): compare a failure
with the base before you change a driver or an expectation.

A result qualifies the inputs and scope it actually exercised. Before reusing it,
compare source, generated artifacts, configuration, dependencies, and any external
or session state. An unchanged source file alone does not establish that all those
inputs match. Keep accepted qualification separate from a diagnostic experiment.

[Verification commands](../../package.json), [resource locks](../../scripts/with-resource-lock.sh),
and the [Linux verification adapter](../../scripts/linux-verification/README.md)
own execution details. The [review tooling](../../scripts/semantic-review/README.md)
describes what report validation cannot establish.
