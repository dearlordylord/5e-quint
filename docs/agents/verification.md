# Focused verification

Before changing rules with a spec, a proof, spec, MBT driver or verification
lane, or assessing or speeding up checks, read
[executable owners](../../ARCHITECTURE.md#executable-owners). Preserve the
Quint-to-production MBT bridge. Lean, unit tests and MCP play do not replace it;
repair or move stale or fake drivers rather than cut the bridge for speed.

Use the owning pnpm scripts for the changed boundary. `pnpm typecheck:affected
--base REVISION` selects affected packages; proof and model-based lanes have
separate scripts and resource locks. A changed rules obligation needs its owning
semantic witness, not only an import or coverage receipt.

Before choosing focused checks, run `pnpm --silent plan:verification --base REVISION`,
where REVISION is the base before the proposed changes, including on a clean
integration branch. This reads the same package dependency graph as the affected
typecheck. The JSON names changed files, owning packages and downstream consumers,
then lists early `lints`, public typechecks and full-package test commands. Run
the planned type-aware lint and types before tests and expensive generation or
API qualification. Package types do not cover the lint policy: a value used only
as a type can typecheck and still fail `dnd/type-only-unused`. A passing test does
not establish that its fixture typechecks. Each command records the owning package
directory. Execute checks through the normal resource locks and isolated runner.
A lint row’s `argv` uses the public entrypoint, which acquires its own broad lock.
When a runner already owns that lock, select `underBroadArgv` instead; never wrap
the public lint entrypoint in a second broad lock. The lint still applies the
repository’s type-aware and semantic policy, even when file paths are selected.
Changes to shared lint rules, including their JSON policy inputs, select full root
lint rather than limiting lint to the changed policy file.
Early checks with old generated inputs are diagnostic. After regeneration,
qualify the inputs that changed; an unchanged test file alone cannot carry the
earlier result.

An input outside the current package inventory selects the whole workspace;
`unownedPaths` explains why. Packages without a test script are named with
`hasTests: false`. The plan executes no checks and is not a passing receipt.
It does not select other root-script checks, proof/model lanes, MCP play or semantic
mutation witnesses, and package dependencies cannot reveal every data consumer.
Review those boundaries explicitly rather than treating the plan as complete
qualification or replacing full-package tests with a few matching filenames.

`pnpm typecheck` checks the Node packages as one program, defined by
[tsconfig.workspace.json](../../tsconfig.workspace.json), so shared sources are
checked once. A package outside that file is checked alone. Each package's own
`typecheck` script still works for focused checks, but the shared program
rejects unused locals and the scripts of battle-runtime,
character-battle-runtime, mcp and opaque-oracle do not, so a focused check can
pass where `pnpm typecheck` fails.

To avoid checking shared Node sources again for each affected package, select
`pnpm --silent plan:verification --base REVISION --typechecks workspace`.
The default is `--typechecks packages`. Both keep the same affected `packages`
and per-package `typechecks` inventory. Run `typecheckExecution.commands` for the
selected strategy, rather than also running the inventory. With no affected
packages that command list is empty. Planning never executes a check.

Workspace execution names `pnpm typecheck` from the repository root (`cwd: "."`).
Under an existing broad lock use its `underBroadArgv`,
`pnpm run typecheck:turbo`, to avoid taking a second lock. The planner rejects a
missing or changed public route instead of inventing a command. This selection
checks the whole workspace, including unrelated packages: Node packages share a
program, while browser and prototype packages outside its include list run their
own checks. The existing runner validates package compiler options, include
shapes and typecheck scripts, and runs the MCP continuation-codec check. Its
stricter unused-local checks remain enabled. This changes execution coverage,
not the affected inventory, lint selection or test selection. It does not change
`pnpm typecheck:affected` execution.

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

- `MBT_TRACES`: the traces to replay, 4 by default. A test can ask for more.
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

`reducer-algebras` still calls quint-connect directly. It replays 1 trace by
default and reads only some of these variables.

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
A red run also prints a shorter line that repeats only the red files.

A red test that waits for an issue stands in
[mbt-known-red.json](../../scripts/mbt-known-red.json), with the issue number.
`pnpm mbt` still runs and names it. The run fails on any other red test, and on
an entry whose test passes, is skipped, is renamed or is deleted, so a repair also
removes its entry. The run ignores a passing entry if `MBT_STEPS` is set, because a
short trace may end before the mismatch. `onlySomeSeeds` marks a test that passes at
some seeds; only a run with 32 or more traces, such as the nightly one, fails when it
passes. Do not add an entry for a failure that your change causes.

A new seed can find an old mismatch on your pull request. To see whether a red test
is yours, run the printed line on the base commit too. If the test is red there, it
is not yours. Add it to the issue that it belongs to, or to the known list with an
issue number. Don't just run CI again, because a new seed hides the mismatch. If
your change touches the spec, one seed gives other traces on the base, so try
several seeds there before you call the failure yours.

The run also names each skipped test, each test that Vitest expects to fail
(`fails`) and each file without a test, because they prove less than a green run
suggests. One skip is normal: the test of `runMbt` skips a case that only its
child processes run.

The nightly run also prints a table of the actions that no trace took, in the
summary of the run. A gap is an action that no trace took in 8 seeds of the nightly
runs. The table never fails the night, because a rare action comes and goes with the
seed. [mbt-known-unreached.json](../../scripts/mbt-known-unreached.json) lists the
gaps. Close a gap with an init or a step action that leads to it, then remove its
entry. To see the unreached actions of one file, replay full and short traces, as the
nightly run does, because only a short trace takes some actions:

```sh
export MBT_REACH_FILE=/tmp/reach.jsonl MBT_TRACES=32 MBT_MAX_SAMPLES=2000
pnpm mbt FILE
for steps in 1 2 3; do MBT_STEPS=$steps pnpm mbt FILE; done
node scripts/mbt-reach.mjs "$MBT_REACH_FILE"
```

Runs add to `MBT_REACH_FILE`, so start with a new file. An action that is not listed
is rare or a new gap: repeat the runs for 8 seeds before you list it. With `--list`,
the script prints a new list from the records of all seeds.

The report leaves out calls that fail and tests that call `run` from
quint-connect. It counts the calls of a file together, so it misses an action that
only one of several specs with that action name reaches.

A test that replays a fixed walk, for example because it checks that every action
ran, sets `needsAllSteps`. `MBT_STEPS` then does not shorten the walk, and a trace
that stops before `maxSteps` fails the test. Set `maxSteps` to the exact length of
the walk. The run samples only as many traces as it replays, whatever
`MBT_MAX_SAMPLES` says: with more samples Quint keeps the longest traces, which
would hide a start that stops early. A rare one still shows only when it is sampled.
Where the walk ends, a bound below its length passes and leaves the end unseen, so
raise it by one once: the test must fail. A walk that goes on in a circle, as the
Death Saving Throw one does after the target's death, passes that too. Its bound has
to cover what the test asserts.

A result qualifies the inputs and scope it actually exercised. Before reusing it,
compare source, generated artifacts, configuration, dependencies, and any external
or session state. An unchanged source file alone does not establish that all those
inputs match. Keep accepted qualification separate from a diagnostic experiment.

[Verification commands](../../package.json), [resource locks](../../scripts/with-resource-lock.sh),
and the [Linux verification adapter](../../scripts/linux-verification/README.md)
own execution details. The [review tooling](../../scripts/semantic-review/README.md)
describes what report validation cannot establish.

## Campaign and lint guides

[Raw Swarm](../../scripts/raw-swarm/README.md) owns campaign authoring, execution
and review routes. [Lint policy parity](../lint-migration/policy-parity.md) and
[complexity policy](../lint-migration/complexity.md) explain their checks and
retain the historical comparisons.
