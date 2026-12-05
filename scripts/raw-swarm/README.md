# Raw Swarm

Raw Swarm is an evidence-producing external-consumer workflow for finding
gaps in the public D&D adjudicator SDK. Raw Swarm does not turn catalogue
membership into a RAW-coverage or player-correctness claim.

## Testing methods

Use direct SDK or MCP agents for consumer exploration, or use
[ChatGPT prompt testing](CHATGPT_PROMPT_TESTING.md) to test the installed plugin
through real conversations with different stories. These are two testing methods,
separate from the execution lanes below. Local agent evidence does not certify
installed ChatGPT behavior.

## Execution lanes

Raw Swarm has three operational lanes. Choose the lane before running a
command; a successful command in one lane is not evidence for another lane.

| Lane                                  | Purpose                                                                                                                                                                                                                                                                                                                                                    | Public command                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Deterministic repository verification | Unit, property, schema, protocol, projection, replay, report, and boundary tests. Boundary fixtures run in a narrowly enumerated supervisor-only phase; all other repository-owned Node sources run under native and JavaScript capability guards. No live model, provider API, coding-agent, or network capability is admitted through the guarded phase. | `pnpm check:raw-swarm-deterministic`               |
| Bounded manual trial                  | One explicitly selected model-backed authoring, player, review, or benchmark operation.                                                                                                                                                                                                                                                                    | `pnpm raw-swarm:model:trial -- <operation> ...`    |
| Durable campaign                      | One operation within an operator-owned, deadline-bound campaign such as #332. The campaign protocol still owns unique identities, serialized catalogue/index writes, replay, review, and export.                                                                                                                                                           | `pnpm raw-swarm:model:campaign -- <operation> ...` |

Both model commands require a clean worktree and
`RAW_SWARM_EXPECTED_GIT_SHA` equal to its full current revision. The campaign
command also requires a lowercase `RAW_SWARM_OPERATION_ID` and a future
`RAW_SWARM_OPERATION_DEADLINE_UTC`. They fail before the selected operation if
the Codex CLI is not authenticated. Model work uses one of three repository
model-lane locks; catalogue-writing operations additionally use the canonical
one-at-a-time authoring protocol. Each durable campaign's operator assigns
distinct worktrees and Evidence Sets to its configured lanes.
Use the public model commands above; direct model scripts require their handoff.
The [model operation inventory](lane-classification.cjs) owns operation names and
execution budgets; these are not quality gate defaults. Deterministic catalogue
rendering, replay, report, assembly, and comparison remain direct commands.

The workspace quality gate runs `check:raw-swarm-lane-hygiene` without running
the expensive deterministic suite. The full suite follows the same ownership
pattern as QNT proofs: `.github/workflows/raw-swarm-deterministic.yml` runs it
for relevant pull-request and `master` changes, and `workflow_dispatch` admits
an explicit milestone run. Run `pnpm check:raw-swarm-deterministic` locally
after the integration revision is stable and before merging a change covered
by that workflow's path filters. After a local failure, rerun affected scopes
and retain successful scopes whose inputs are unchanged.
A new commit alone does not invalidate their evidence.

Executable boundary ownership lives in the [lane inventory](lane-classification.cjs),
[lane-hygiene check](check-lane-hygiene.cjs), [deterministic runner](deterministic-runner.cjs),
[native process supervisor](process-supervisor.c), [JavaScript capability guard](deterministic-capability-guard.cjs),
and [trusted toolchain bootstrap](deterministic-toolchain.cjs).
[Boundary and lifecycle tests](runner-boundaries.test.ts) and
[guarded-phase capability tests](deterministic-capability.test.ts) exercise these contracts.

The compiler is a trusted host-toolchain prerequisite, not something this lane
claims to isolate with its own filter. This is a deterministic-lane contract,
not a hostile-root or untrusted-toolchain claim. Semantic identity of an
arbitrary coding-agent alias is outside the trusted-source threat model;
aliases reached by admitted source still inherit kernel communication denial.
External `SIGKILL` of the supervisor or wrapper remains outside the cleanup
guarantee.

The deterministic command is Linux-only and fails explicitly on unsupported
platforms or toolchains. A process started outside the helper is not covered;
ordinary deterministic evidence must therefore use the public command, which
owns compilation and boundary installation before any verification phase.

## Declaration diagnostics

Declaration compiler subprocesses default to a 6 GiB Go runtime memory target
within the verification runner's 8 GiB container cap. An explicit `GOMEMLIMIT`
overrides that target.

Prepare the public declaration graph and compare it with the
[reviewed manifest](sdk-player/public-declaration-manifest.json):

```sh
pnpm declarations:diagnose --out .audit/declarations/run-1
```

Use a fresh output directory beneath `.audit/`. The command acquires the shared broad lock.
On macOS it uses the Linux verification runner; artifacts are exported beneath
that runner's printed evidence directory, at `outputs/.audit/declarations/run-1/`.
The output contains `declarations/` and `declaration-review.json`, with the actual
and reviewed measures, path/content ledgers, cache hit/miss, and core execution time.
The launcher prints total wall time to stderr, including lock admission and
environment startup.
A review mismatch exits with status 1 and retains the declarations and report.
Structural admission failures still reject the artifact.

Inspect retained declarations without invoking the compiler or acquiring the
broad lock:

```sh
pnpm declarations:diagnose --inspect <retained-declarations-directory>
```

This mode measures the saved tree and compares it with the reviewed manifest;
it does not qualify source freshness. It writes its report to stdout and
returns status 1 for a mismatch. Invalid arguments return status 64.

Review changes to the emitted API before editing the manifest. Reviewed values
are separate from compiler policy, so changing those values alone does not
invalidate a compiled artifact in the same cache. Source, toolchain, and
structural-admission changes still invalidate it. Linux verification jobs keep
private temporary caches; use the inspection mode for exported artifacts
between jobs.

## Vocabulary

These terms have one package-wide meaning:

- A **Scenario Campaign** (or **Campaign**) is the bounded authoring process
  that generates, compares, revises, reviews, and either admits or rejects
  Candidates. Its planned Scenario identity is a reservation until admission.
- A **Scenario Candidate** (or **Candidate**) is authored prose and typed
  planning facts under Campaign review. A rejected Candidate never becomes a
  Scenario.
- A **Scenario** is one immutable, admitted authored input with a semantic
  identity, title, purpose, retained review, and retained stage authorities.
- A **Contained Scenario authority** is an immutable admitted Scenario retained
  for historical relationship validation but excluded from future authoring
  and live catalogue comparison.
- An **Execution** is one externally identified attempt to exercise exactly
  one admitted Scenario through the public SDK, whether it reaches the first
  SDK call or is obstructed during character or setup authoring.
- A **Benchmark** is one controlled comparison whose target Execution or
  Execution Profile identities and context authorities are explicit.
- An **Evidence Set** is the immutable authority collection produced by one
  Campaign, Execution, or Benchmark. Its identifier is not a Scenario,
  Execution, Campaign, Candidate, or Benchmark identity; its filesystem path
  is only storage projection.
- **Run** is not a Raw Swarm domain term. Do not use unqualified `Run` to
  identify any of these objects. A database-local `runId` is only a row key;
  qualify any operational run by its owning protocol or use the domain term
  above.

Start with the role protocol for the work you are doing:

- [Scenario authoring](SCENARIO_AUTHORING.md) — operator-owned campaign
  workflow, complete catalogue comparison, bounded revision, and admission.
- [Scenario execution](SCENARIO_EXECUTION.md) — player/DM and setup workflow
  through the ordinary public SDK.
- [Evidence review](EVIDENCE_REVIEW.md) — independent review, retained
  authorities, exact reads, and finding disposition.
- [MCP feedback and fix campaign](MCP_FEEDBACK_CAMPAIGN.md) — manual
  exploratory players, a GitHub ledger, prioritized tasks, and reviewed fixes
  followed by fresh MCP attempts.

The [Raw Swarm operations reference](OPERATIONS.md) contains the detailed
prototype commands and existing MCP/direct-SDK evidence procedures. Read the
role protocol first; it owns the procedure for that role. Role protocols link
back here for vocabulary and must not redefine these terms.

Render the live, one-entry-per-admitted-Scenario catalogue before authoring:

```sh
mise exec -- pnpm raw-swarm:catalogue -- --json
```

The command emits the live admitted Scenario projection from direct
`.scenario.json` records. Contained Scenario authorities (see the vocabulary
above) remain available for historical relationship validation but are excluded
from the authoring projection and live catalogue comparison. It fails on
unreadable, mismatched, dangling, or incomplete evidence; do not replace a
failed read with a sample or a hand-maintained list.

Scenario generation is instructions-first. Do not add a novelty score,
embedding index, retrieval service, Campaign mode, scenario DSL, or automated
admission gate. Runtime behavior continues to dispatch on typed procedure
facts and state, never Scenario identity or catalogue labels. Public authored
records and examples also follow
[`docs/mushroom-playbook/AUTHORING.md`](../../docs/mushroom-playbook/AUTHORING.md).
