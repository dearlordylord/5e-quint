# Measured check costs by revision

## Current public lint comparison

The result is **inconclusive**. All six commands passed. The wall-time ranges
overlap, and adjacent-pair differences change sign. These three pairs do not
establish a speedup or regression.

The measured revisions are master `73d7acf98` and candidate `770bbf257`.
Both use the same lockfile and native dependency bytes. The baseline directory
still has its historical `master9a` name; its recorded commit is `73d7acf98`.

| Pair | Master seconds | Candidate seconds | Candidate minus master |
| ---- | -------------: | ----------------: | ---------------------: |
| 1    |        117.991 |           101.259 |                -16.732 |
| 2    |        121.544 |           121.928 |                 +0.384 |
| 3    |         88.888 |            97.250 |                 +8.362 |

Per-condition wall medians are **117.991 and 101.259 seconds**.
Master spans 88.888 to 121.544 seconds; candidate spans
97.250 to 121.928 seconds. The median paired difference is
+0.384 seconds. Child CPU medians are 181.088 and 168.978 seconds.

Each sample runs ordinary uncached `pnpm lint`, including ESLint and both
Prettier checks. Order is master then candidate, candidate then master, and master then candidate. All outputs
and exit codes are retained in [the raw samples](check-cost-master73-770/samples.json)
and [the measurement review](check-cost-master73-770/review.json).

The public lint command explicitly sets a 4096 MiB Node heap on both sides.
The outer 3072 MiB setting does not override that argument. `GOMEMLIMIT=3GiB`
is a soft target, not an RSS cap. No aggregate memory peak was measured.
The host exposes 12 logical CPUs. Load averages change from
20.225, 19.558, 16.571 to 8.306, 8.883, 12.219. Cache and host load remain
uncontrolled. No separate limiter profile was run. Three pairs bound resource
use; no statistical significance or causal interpretation is claimed.

This comparison excludes the interrupted earlier9a/e7 attempt. Later guide
removal, generated SDK snapshots and this report are not a new timed revision.
The measurement does not cover builds, coverage, proof lanes, queue time or
whole-CI critical paths.

## Compiler qualification cost

One affected typecheck on `0a975e539` passed 14 packages in **1216.643 seconds**
with stable inputs. That is an observed cost, not a paired before/after result.
The later master integration used targeted strict declaration emission.
An invalid type import failed after 185.960 seconds. After correction, emission
completed in 261.402 seconds wall time, and manifest inspection passed in
4.741 seconds without another compile. The resulting bundle has 425 files and
10,288,459 bytes. Existing compiler checks caught the import error.

No reliable whole-CI speed change is established. The older measurements below
retain their original revisions and workload limits.

## Earlier rule self-test measurement

The earlier rule self-test measurement compares original base
`825f142319b5972375807c3b5f3657555c2f3432` with candidate
`76781f2cd` in three alternating pairs. All six public commands passed;
both worktrees were clean after measurement. Passing tests grew **20 → 122**.

| Rule self-test measurement |      Original |     Candidate |
| -------------------------- | ------------: | ------------: |
| Wall median                |       7.603 s |       8.470 s |
| Wall range                 | 7.363–7.716 s | 8.351–9.287 s |
| Child CPU median           |      11.774 s |      24.062 s |

The expanded gate adds **0.867 s median wall time (+11.4%)** in this sample.
Child CPU rises **104.4%**. These compare different test workloads deliberately:
they measure the cost of gate expansion, not equal-work algorithm performance.
Three pairs were announced before launching the batch. Node v24.20.0,
Linux arm64, the frozen lockfile, the existing native dependency setup,
`CI=true` and the broad-lock method match the earlier measurements. Order is
before/after, after/before, before/after; lock admission is outside timing.
Warm caches and external host load remain uncontrolled. Load changes from
[5.092, 4.916, 4.967] to [6.170, 5.299, 5.098].
[Raw six-command samples](check-cost-eslint122-samples.json) record revisions,
commands, work counts, exits, wall time, child CPU, load and output hashes.

This refresh covers only the rule self-test gate. The full-lint and inventory
numbers below belong to older candidates; their input files have since changed.
They are historical measurements, not final-head performance qualification.
No full milestone, coverage, aggregate-memory or CI critical-path delta is proved.

## Conditional SRD CI entry

The new same-job SRD entry took **11.551 s median wall time** when it executed
its existing verifier (range 11.497–11.756 s), and **0.032 s** when inputs were
unchanged (range 0.030–0.053 s), in three alternating pairs. All six commands
passed; the executed branch completed eight assertions against the pinned
364-page PDF. Child CPU medians were 11.985 s and 0.030 s, respectively.

This is the added conditional workload, not an equal-work speedup or whole-CI
delta. The actual workflow shell was measured with unchanged input selection
versus its manual-invocation branch that forces verification. Relevant changes
across the whole PR select the same verifier branch. Measurements include lock
admission and setup; external host load and warm caches were uncontrolled.
The workflow was an uncommitted input identified by its SHA-256. No hosted-runner,
cold Poppler installation, aggregate memory or final candidate timing is proved.
[Raw six-command samples](check-cost-srd-ci-samples.json) retain exit codes,
work counts, CPU/wall samples and output hashes. This adds no benchmark stage.

The SRD samples above predate the HTML layout checks and belong to the
recorded workflow/verifier inputs. They are not final-head timing after that
change. Final combined-candidate cost qualification remains open.

## Earlier full-lint measurement

Full public `pnpm lint` took a median **80.349 → 79.273 s** in three
alternating pairs, about 1.3% less elapsed time. All six commands completed both
ESLint and formatting successfully. Before ranges were 80.162–81.559 s; after
78.501–79.719 s. Child CPU medians were 134.791 → 133.301 s. This small sample
shows no lint regression in this environment, not a general speedup guarantee
or proof that pruning prose caused it.

The baseline is `825f142319b5972375807c3b5f3657555c2f3432`; the candidate is
`82bf2b1d0` (full revision in the samples). Normal lint is uncached. Native
package bytes, frozen lockfile, Node, pnpm, platform and `CI=true` are shared;
commands run sequentially under the broad lock. External host load and warm
filesystem caches remain uncontrolled. This is full lint/formatting, not full
milestone, coverage, QNT, aggregate RAM or CI critical-path timing.
[Three-pair samples](check-cost-full-lint-samples.json) include CPU, load,
exits and output hashes. An earlier [one-pair pilot](check-cost-full-lint-pilot.json)
(82.178 → 80.170 s) determined feasible measurement cost; it is excluded from
the confirmation medians. The registered confirmation size was three pairs
before that batch ran. Use `--scope full-lint --repetitions 3` with the existing
runner; default `--scope all` still measures only its original two cheap gates.

The earlier expanded ESLint self-test gate (83 tests) took a median **0.635 s
longer** than the original gate (20 tests), about 7.9%, in five alternating
pairs. This measures the public self-test commands, not full lint or CI.

| Earlier self-test measurement | Original                                   | Earlier candidate                          |
| ----------------------------- | ------------------------------------------ | ------------------------------------------ |
| Revision                      | `825f142319b5972375807c3b5f3657555c2f3432` | `cea24c2cd9d51d6ec398518b17ec6986680b9d02` |
| Passing tests per sample      | 20                                         | 83                                         |
| Wall median                   | 7.999 s                                    | 8.634 s                                    |
| Wall range                    | 7.666–8.047 s                              | 8.187–8.766 s                              |
| Child CPU median              | 12.415 s                                   | 21.291 s                                   |

All ten samples passed. Sampled wall ranges are separated; child CPU rose
71.5%. The extra CPU covers the entire expanded fixture set, not just the newest
fixed-values rule. Node v24.20.0, pnpm 10.29.3, Linux arm64, native dependency
bytes and the frozen lockfile stayed the same. Commands ran sequentially under
the existing broad lock with `CI=true`; warm filesystem caches and external
host load were not controlled. Lock admission is excluded from command timing.
This self-test batch measures no aggregate memory, per-rule profile or whole-CI
critical path; full lint is measured separately above. [Raw samples](check-cost-eslint83-samples.json) include work
counts, exits, child CPU, load and output hashes. The existing runner now accepts
`--scope eslint-self-tests` to avoid repeating an unaffected inventory benchmark.

The inventory was remeasured after adding root-glossary admission. Three
alternating pairs compared frozen base `825f142319b5972375807c3b5f3657555c2f3432`
with clean candidate `0b3fda4ceed90a35d12cf3360266931eb3970c17`. All six public
commands passed: **8.438 → 9.502 s median**, +1.064 s (12.6%). Sampled ranges
were 8.284–8.689 and 9.475–9.700 s. Passing child tests increased **28 → 43**,
plus the existing inventory/policy assertions. Child CPU medians were
3.400 → 4.970 s (+46.2%). Same native dependencies, alternating sequential
execution, `CI=true` and broad-lock method apply; load changed from
[5.143, 5.049, 5.042] to [5.464, 5.140, 5.071].
[Current inventory samples](check-cost-inventory43-samples.json) supersede the
older 41-test inventory timing below. This is whole-PR inventory overhead,
not an isolated cost for the new two tests. Full-lint samples above precede
the new documentation-policy files; focused ESLint passed those files, but
that is not a fresh full-lint benchmark. Different command medians are not
summed into a whole-CI estimate.

## Earlier measurement with 68 rule tests

The inventory command took longer in these samples. ESLint self-test wall time has no clear difference; its CPU cost increased. This measures two changed public commands, not the full CI path.

Before is `825f142319b5972375807c3b5f3657555c2f3432`; after is `cef8d53c44237f897203c745804014d666257769`. Both use Node v24.20.0, Linux arm64, pnpm 10.29.3 and the same Effect 4.1.4 native package bytes and frozen lockfile. Five alternating samples per side ran sequentially under the broad verification lock with `CI=true`. No failed command is counted as a fast sample.

| Command scope       | Before median and range | After median and range | Work performed                                                                 |
| ------------------- | ----------------------- | ---------------------- | ------------------------------------------------------------------------------ |
| eslint-self-tests   | 7.754 s (7.640–9.097)   | 8.256 s (7.834–9.118)  | 20 → 68 passing tests                                                          |
| workspace-inventory | 8.577 s (8.457–8.801)   | 9.519 s (9.347–11.058) | 28 → 41 passing child tests plus the inventory, deadline and policy assertions |

The baseline ESLint command is `pnpm check:explicit-call-results:self-test`; the expanded current stage is `pnpm check:eslint-rules:self-test`. Inventory uses `pnpm check:workspace-quality-inventory` on both revisions.

eslint-self-tests: child CPU median 11.922 → 20.278 s (+70.1%). CPU seconds include waited-for child processes. They are distinct from elapsed time; parallel test-file work can increase CPU while wall time barely changes.
workspace-inventory: child CPU median 3.378 → 5.164 s (+52.9%). CPU seconds include waited-for child processes. They are distinct from elapsed time; parallel test-file work can increase CPU while wall time barely changes.

The host has 12 logical CPUs. Load averages changed from [6.20947265625, 7.35546875, 15.69287109375] to [5.6962890625, 6.44140625, 13.89013671875]. Other host users were not controlled. Native package contents were hardlinked into independent workspace link graphs. Filesystem caches were warm and were not flushed. Aggregate memory was not measured.

The inventory median increase is 0.943 seconds, about 11.0%; its sampled ranges do not overlap. ESLint elapsed medians differ by 0.502 seconds, with overlapping ranges. These observations do not establish a reliable ESLint wall-time regression or any whole-CI speedup. The additional CPU work is measurable and expected from the expanded control set. No CPU profile attributes that increase to a particular rule.

Together, the two elapsed median differences are about 1.45 seconds. That is a small portion of the historical 1,097-second Quality job, but it is not an upper bound on PR overhead. Production coverage and the new creation tests were not isolated by this measurement; full lint is measured separately above. A serious end-to-end regression is not demonstrated; its absence is not proved either.

This run adds no mandatory CI stage. Existing production coverage runs the five new creation tests, and the existing QNT owner runs the new deterministic assertion. The MBT keeps its existing trace budget and now prints an explicit replayable seed.

Raw work counts, command exit codes, child CPU and elapsed samples are in [check-cost-current-samples.json](check-cost-current-samples.json). The rerunnable measurement script is [benchmark-check-cost.py](benchmark-check-cost.py). Early harness preflights are recorded separately and were not performance samples.

The generated-report migration separately measured only exact output comparison
for 32 cached reports (13.47 MB), using five alternating pairs. Median wall time
was 52.13 ms for reading/comparing Markdown and 39.81 ms for computing/checking
receipts; ranges overlap (28.41–59.40 and 30.52–48.43 ms). Median process CPU was
36.83 and 34.13 ms. This excludes rendering, source scans, self-tests and lock
waits; it establishes no whole-check speedup. [Samples](generated-report-comparison-cost.json)
and the [comparison script](benchmark-generated-reports.cjs) retain the method.

The report CLI adds six cases to the existing instruction-audit self-test stage,
with no new CI stage. Its final 53-case Node run took 0.958 s; this is an unpaired
diagnostic excluding pnpm and lock overhead, not a measured incremental cost.
All CI link tests use a local HTTP fixture. Live GitHub link checking runs only
when the manual report command is invoked. The standalone controller's existing
12-test check took 12.780 s of Node test time after the output-handoff change; it
is not a newly added root CI stage or a whole-workspace performance result.

The mining-report family pass reuses existing profile-checker assertions and
adds no test or CI stage. Three temporary negative controls each failed an
existing assertion; the production file and test module were restored exactly.
Their child durations are diagnostic receipts, not a paired performance result.
The migration-table renderer change runs only when regenerating audit evidence.

The disposition family adds one in-memory fixture subcase to the existing
profile-checker self-test, after the exact faulty percentage substitution
survived the old test. No new CI stage is added. Ten report outputs shrink
892,772 → 865,555 UTF-8 bytes; these are artifact sizes, not runtime or context
savings. Final label-only edits reuse the successful source/metadata check and
a direct drive of all ten public renderer exports instead of repeating the
unaffected inventory scan. No paired whole-check timing claim is made.

The remaining projection pass adds two in-memory wrapper cases within the
existing profile self-test, with no additional CI stage. Kernel and profile
source checks passed once each under the public broad lock. Five temporary
negative controls are diagnostic runs, not recurring checks. No paired timing
measurement establishes incremental or whole-CI cost for this batch.

The metadata follow-up removes report fields and renderer text without adding
tests or stages. Existing source checks were rerun because their generated
inputs changed; no paired timing or whole-CI claim is inferred.

The frontier-decision cleanup adds ten small in-memory rejection cases to an
existing profile self-test function. Fixture setup no longer lists a Markdown
directory. No new test command or CI stage is added. The public source checker
passed with all 19 Markdown files removed. No paired timing measurement isolates
this small change, and historical full-lint samples do not qualify final CI cost.

## Local citation bounds continuation

The existing Markdown-links checker body measured **85.76→204.04 ms** median
wall, **+118.28 ms (~138%)**, after literal local line/range bounds validation.
Child CPU medians were **95.14→197.41 ms**. Five preregistered alternating pairs
and one warmup per condition used the same repaired 146-file tree; all ten
measured runs and both warmups passed. This is a small absolute increase in a
subsecond checker, not a final whole-CI result. The old function accepts 13
actual broken citations that the new one rejects.

[Samples, hashes, ranges and scope](local-citation-bounds-enforcement.json)
record the standalone body only: pnpm startup and the public script’s separate
self-test process are excluded. Shared host load and filesystem caches were not
controlled. Do not combine this delta with older medians or infer total CI
critical-path or memory impact. No new mandatory stage or dependency was added.

The citation-check wall ranges overlap (before 71.22–251.04 ms; after
120.79–264.62 ms). The median difference is descriptive; this small shared-host
sample does not establish a stable 138% regression or its cause.

The Wayfinder frontier adds five cases to the existing Node audit/passage suite
(55→60 tests), with no new stage or dependency. A [committed preregistration](wayfinder-check-cost-contract.json)
fixes one warmup per condition and five alternating pairs on the same tree.
All ten samples and both warmups pass their expected work counts. The batch
finished in 29.97 s under the existing broad lock; no remote API calls occurred.

Wall medians were 2.046→1.795 s, but the median paired delta was **+155.32ms**
(pairs ranged −250.76 to +334.46 ms). These disagree in sign and ranges overlap;
there is no reliable speedup or slowdown conclusion. Child CPU had a median
paired increase of **127.04ms**, positive in all five pairs (59.19–482.38ms).
CPU aggregate medians were 4.655→4.715 s. This isolates added work for the five
cases, including a synthetic paginated CLI probe; it does not measure pnpm
startup, the whole PR, CI critical-path time or peak memory. Shared host load
and filesystem caches remain uncontrolled. Do not sum these values with older
medians. [Raw samples/method](wayfinder-check-cost-samples.json) and the
[exact measurement runner](measure-wayfinder-cost.py) retain the evidence.

## Declaration-cache integration repair: diagnostic durations only

Performance comparison remains **inconclusive**. These are single validation
runs under uncontrolled shared-host load, not alternating matched samples.
Failures are reported rather than counted as faster checks.

| Run                                              | Completed work | Result                                                   | Test time | Lock queue |
| ------------------------------------------------ | -------------- | -------------------------------------------------------- | --------- | ---------- |
| First cache qualification                        | 31 cases       | 30 pass; existing concurrent-winner case times out at30s | 231.67s   | 2934.93s   |
| Corrected input scope, default fixture libraries | 32 cases       | 31 pass; existing hit-admission ABA case times out at30s | 236.07s   | 0.33s      |
| Same input scope, generic fixture explicitly ES5 | 32 cases       | 32 pass; existing30s limits retained                     | 160.24s   | 0.18s      |

The exact production discovery test still uses the production ES2022/DOM config.
Its tiny admitted artifact checks capture/reuse and invalidation; it does not
perform strict production compilation. Normal generic fixtures retain real
native strict emission and `skipLibCheck:false`. No speedup percentage follows
from these unpaired runs.

One subsequent public `pnpm declarations:diagnose` invocation completed strict
emission and admission of421 declaration files,10,269,680 bytes:804.18s inside
the diagnostic and811.36s public-command wall time,77ms lock queue. Its exit1
reported a mismatch with the old reviewed manifest, not a compile/admission
failure; the completed report supplied the new manifest verbatim. This used
CI's `GOMEMLIMIT=8GiB`, `GOGC=75`; the interrupted earlier invocation used a
different environment and never completed qualification. Neither it nor the
cache timeout failures is a valid speedup baseline. Compiler-invocation count,
aggregate RSS, repeated cost and final whole-CI effects remain unmeasured here.
See the [bounded receipt](master923-integration-repair.json) for actual hashes,
negative controls, scope and integration limits.

Latest merged9a7 declaration diagnostic (native8958) completed strict emission
and admission:422 files/10,274,065 bytes,231.520s diagnostic/237.924s wall,41ms
queue,cache miss. Exit1 was the old421-file review mismatch; the manifest was
reconciled from the completed report without recompilation. This single run is
not a matched performance comparison or proof of a speedup. The focused crank
and tracer setup pair took8.90s command/87ms tests with23ms queue; no whole-suite
overhead percentage is inferred.

## Rule-core file declaration boundary

The existing public QNT closure command now parses156 reusable-core source
closures with the pinned compiler AST and runs seven boundary fixtures. No new
CI stage, dependency, closure budget or TypeScript compiler scope was added.

| Command                      | Before median | After median | Observed difference |
| ---------------------------- | ------------: | -----------: | ------------------: |
| pnpm check:qnt-proof-closure |        0.583s |       3.057s |             +2.474s |

Three fresh command processes per sequential batch ran under the shared broad
lock on the same corpus. Queue time is excluded; pnpm and self-tests are included.
The initial implementation's separate after batch had median3.172s; the table
uses the corrected compiler-path implementation. This variation is not evidence
that the path correction improved performance. CPU/memory were not measured.

The command executes in all six matching QNT matrix jobs and in the quality
milestone. That repetition matters for aggregate work, but these local timings
do not measure hosted latency, total CI wall time or final whole-candidate cost.
[Samples, actual negative control and limits](rule-core-readme-reconciliation.json)
keep this observation separate from the still-open paired integration comparison.

### Research contract qualification

On revision 334a15561, four selected existing HTTP and Play Session cases passed.
The filter skipped twenty-one cases across two files. The public broad lock
reported 32 milliseconds of queue time. Vitest reported 23.70 seconds total,
21.31 seconds of imports, and 2.19 seconds of tests. The command and log digest
are in [the Glama receipt](glama-research-reconciliation.json). This is one focused
run, with no paired control or inferred speedup. No new test or CI stage was added.

### Scenario turn and attack qualification

The existing scheduled setup test file gained two initial-state cases and one
turn/attack case. Seven selected cases passed after formatting and restoration
of the controlled runtime mutation. Vitest reported 16.32 seconds total,
16.01 seconds of imports, and 0.200 seconds of tests. The receipt records three
failed harness attempts, a successful pre-mutation run, and the expected
negative-control failure. These different, unpaired process runs do not measure
marginal CI cost. No stage, dependency, timeout, or source task was added.

The scenario successor API migration adds four compiler-negative call sites and
uses existing SDK/compiler and deterministic test gates. The 41-case owner run
was 22.32 s; the later affected fixture case was 8.85 s (40 skipped). These are
single diagnostics, not paired estimates of CI change. Declaration emission
was 278.144 s; reviewing the changed exact manifest reused that artifact rather
than emitting again. A final compiler receipt was lost during context recovery;
only that compiler check was repeated, with its exit code persisted explicitly.

The dice schema annotation prune reused existing negative and protocol tests:
13 passed, 18 skipped across five files in 35.59 s (9.16 s import, 26.35 s tests).
Four catalog snapshots were deliberately refreshed and reviewed; only roll_dice
changed, with 329 bytes fewer per catalog. This is delivered-byte accounting,
not measured token savings or a runtime speedup. No additional recurring check
was introduced. A one-off schema comparison first failed on the content-derived
output identifier; excluding only that root digest and descriptions passed.

The Character/Battle README prune reused three selected existing negative
settlement tests: 7.20 s total, 7.08 s import, 60 ms tests, 215 skipped.
This is a single diagnostic, not a paired performance comparison. No recurring
check or changed executable behavior was added.

The Tactical Space README pass reused the whole existing package test file:
53 passed in 0.800 s (0.563 s import, 0.171 s tests). A configured-ESLint negative
import probe also passed. No new recurring check or behavior was introduced;
this diagnostic is not a paired speed comparison or a browser/network benchmark.

The MCP guidance batch reused existing gates. Four real catalog cases passed
in 27.54 s (8.83 s import, 18.65 s tests); two new report regressions passed in
1.316 s including startup. The unchanged 422-file declaration closure was a
cache hit, with 6.530 s wrapper time; no fresh emission occurred. Catalogs lost
980 bytes per ChatGPT variant and 1,051 bytes per regular variant. These are
serialized payload deltas, not token, latency or model-quality measurements.
Two small regressions extend the existing accounting node-test file; no new
recurring stage or timeout was added. Final paired whole-candidate costs remain
open, and these single diagnostics must not be added as an overall CI estimate.

Workflow-example batch: existing test file gains18 table-driven cases, with no
new recurring command or CI stage. Initial production-source control:6failures,
13passes,5.98seconds wall/1.20seconds tests. Qualified example/live-target batch:
20passes/13skips,9.02seconds wall/2.12seconds tests; broader workflow continuation:
21passes/174skips,10.76seconds wall/2.07seconds tests. These are different scopes,
not a paired speed comparison. Existing MCP typecheck passes; no new SDK
emission or full milestone. Actual content-tool results grow1,384bytes regular
and1,328bytes ChatGPT; no model-quality, token or latency benefit is claimed.

Awesome-list readiness research retirement changes documentation only. It adds
no command, external health probe, CI stage, dependency, recurring test or
runtime work. Existing local distribution/hosting acceptance contracts remain;
no registry, Docker or provider qualification ran for deleting this snapshot.

Packed-attribution child: existing `check:distribution` passed15 self-tests
(8.801seconds for that observed self-test batch), then real builds, packs and
isolated SDK/MCP consumers. One added self-test took1.683milliseconds in that
batch; a separate focused invocation took173.207milliseconds process wall and
1.096milliseconds in its test. These single observations are not speed deltas.
Recurring production work adds two `tar` NOTICE-extraction subprocesses and two
small legal-source reads per two-package qualification. Frequency is unchanged:
the existing Quality packed-consumer step and existing release qualifier own it.
No new CI stage, external probe or full-milestone restart was introduced. Final
paired whole-candidate timing remains open.

Workflow-churn report retirement adds no recurring work. Existing Quality and
Surface coverage results are reused for named byte-identical source owners;
there is no new whole-input fingerprint or complete current-candidate acceptance.
The source's49-stage totals,75-minute jobs,21-minute opportunity estimate and
failed137 profiler are historical observations, not this audit's measured costs
or savings. No old diagnostic driver or expensive test was repeated for prose.

The [Linux emergency-check samples](linux-emergency-check-cost-samples.json) are inconclusive about timing: three alternating pairs of the public verification-workflow command expand21to22passing tests. Before wall median0.565s (range0.543–0.653); after0.548s (0.541–0.563), with overlapping ranges. Child CPU medians are0.758s and0.799s. All six commands pass and the new regression executes in all three after runs. This is below the five-run checklist threshold, without profiler attribution; no speedup, regression, full-CI or memory conclusion follows.

## Live submission gate import diagnostic

The existing ten-case live gate file passed before and after switching three
imports to their canonical `submission-candidate-static.ts` owner. The facade
previously also loaded MCP runtime and battle representative fixtures.
One unpaired Vitest run observed 30.10 s total / 29.86 s import / 14 ms tests
before; one observed 0.807 s total / 0.547 s import / 19 ms tests after. Both ran
ten passing cases. These are diagnostic observations, not a controlled benchmark:
cache warmth and shared-host load were not controlled, there are no paired
medians/ranges or profiler attribution, and no stable speedup or whole-CI impact
is established. No benchmark stage or additional recurring check was added.

## Recent diagnostic cost and decisions

These observations account for bounded investigations, not before/after speed
measurements or total audit expenditure. Recorded process and test durations
have different boundaries and must not be summed into a CI critical path.

| Investigation                                 |                                                Recorded duration | Result and subsequent action                                                                                                                         |
| --------------------------------------------- | ---------------------------------------------------------------: | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production damage-call mutation               | 73.664 s rejected mutation; 93.400 s restored production command | Existing parity comparison detects bypassing the actual production reducer. Reuse this receipt for the same unchanged driver; no new permanent test. |
| Intrinsic damage assertion: primitive probes  |                              4.926 s baseline; 5.370 s candidate | Three valid inputs preserve results; three out-of-domain inputs now assert. This alone does not qualify composed callers.                            |
| Intrinsic damage assertion: composed caller   |                              8.163 s baseline; 7.271 s candidate | Existing zero-HP feature caller returns a rejection before the change and asserts after it. Reject the change and restore original source.           |
| Intrinsic damage assertion: focused induction |                                          74.68 s Vitest duration | Passes under its guarded input domain, but does not establish caller equivalence. The cheaper composed counterexample is decisive.                   |

The [production-call receipt](production-damage-driver-qualification.json) and
[rejected assertion receipt](damage-precondition-rejected-candidate.json) retain
scope, commands and limitations. The assertion study also ran 24 existing
examples and encountered a Java-version failure; complete wall/CPU timing for
those operations was not retained. Consequently this table is a partial cost
account, not a total. No full milestone was run for either investigation.

The induction run did not resolve the relevant caller-contract risk. Inspecting
and executing the composed caller first would have rejected the candidate
without that proof run. Subsequent work reuses the rejected candidate evidence
rather than revisiting the assertion or repeating unaffected proofs.

The Character Sheet/Battle documentation batch removes a stale whole-Build
preservation statement after inspecting existing equipment settlement and its
save/restore assertions. Only the existing migration-ledger test ran after the
prose correction (1.934 s observed Node duration); runtime tests and QNT proofs
were not repeated. Changes remain grouped for publication rather than launching
CI for each sentence. Whole-candidate timing and integration qualification
remain outstanding.

Unit-profile README reconciliation inventories 88 original source groups and
removes 3,299 current UTF-8 bytes of grammar/vocabulary caches and preferred
work sequencing. Semantic admission, replay production-binding and promoted
battle-path acceptance requirements remain open. The existing migration-ledger
check adds one source receipt to its byte-coverage input list; its observed
post-review duration was 0.809 s. No generator, QNT, MBT, runtime suite, permanent
command or CI stage was added or rerun for this prose-only batch. This is a
single execution observation, not an incremental-cost benchmark.

The following rules-kernel README/PRD batch removes 4,968 current UTF-8 bytes:
3,772 bytes of checker/vocabulary representation caches and 1,196 bytes of
requirements duplicated in the same lane's owning README. The new README
receipt inventories 63 original groups. The existing migration-ledger test
passes in 0.862 s observed process duration after the combined edits. Semantic
source-readiness, oracle-selection, witness-scope and production-parity contracts
remain open. No runtime checker, generator, proof or MBT was repeated; no
permanent stage was introduced. This is not a paired timing measurement.

The scenario-source inventory batch qualifies 23 existing task inputs, 48,657
original bytes and 406 claim/syntax spans using the existing source validator.
It repairs missing byte spans and containing-line hashes in the crank receipt;
all other 22 existing claim/span hashes matched their original sources. The
expanded existing migration-ledger test passed in 3.142 s observed process
duration, including its corruption controls for each source. No scenario,
authority record, setup, runtime behavior or standing instruction was changed.
No gameplay replay, proof or MBT was run. This establishes complete inventory
coverage for those inputs, not compliance with their execution requirements or
an instruction-efficacy result. Timing is unpaired diagnostic data.

The Unit Profile Matrix plan/selected-identity PRD batch removes 14,140 current
UTF-8 bytes. The plan drops an obsolete illustrative TypeScript sketch and
motivational phase stories; its eight build sections, eight acceptance sections
and final verification contract remain byte-identical. The PRD retires dated
QMBT counters/queue history to an immutable source link and removes preferred
work sequencing/stories; implementation, testing and scope exclusions remain
byte-identical. Two new source receipts classify 121 original groups. Existing
migration-ledger validation passes in 1.657 s observed process duration after
the combined edits. No runtime test, generator, proof or MBT was repeated, and
no permanent stage added. No phase completion or new enforcement is inferred.

Cleanroom subgraph research retirement removes 36,657 current UTF-8 bytes of
dated branch/tracker/count and scheduling narrative. Its immutable original and
118 classified source groups remain reviewable; a 2,044-byte residual retains
unqualified Slice calibration, role separation, exact distribution, publication
and Source Readiness acceptance contracts. Existing migration-ledger validation
passes in 0.986 s observed process duration. No issue state, Cleanroom execution,
Oracle test, replay, runtime, proof or milestone was touched. No new permanent
command or CI stage was introduced; this is not a paired performance result.

Restricted Stat Block invocation research reconciliation removes 29,847 current
UTF-8 bytes. Existing typed restriction/schema and delta admission owners replace
the obsolete opaque-prose/no-typed-projection narrative and row/family cache;
all six shared acceptance clauses remain byte-identical. The existing public
evidence self-test passed once at revision47cefdd0d under the broad lock:
6.297 s observed command wall,24 ms lock admission. The combined original-byte
ledger test then passed in2.490 s process duration. No runtime code, MBT, proof,
full suite or permanent check was added. Finite structural inventory evidence
does not qualify all restricted invocation execution or RAW semantics. These
unpaired observations do not establish a performance delta.

The level-5 historical progression audit shrinks21,887→1,307 current UTF-8
bytes, with51 original source groups classified. No new gameplay gate or task
closure is inferred. Existing ledger validation passes in1.015 s observed
process duration.

A subsequent hosted-CI audit found four superseded Quality runs still active:
47884155434,47883672367,47883043244 and47882178848. All four were confirmed
cancelled. Quality lacked the same cancellation policy already present in QNT
and Raw Swarm; it now cancels superseded runs per PR/ref. The new lightweight
regression rejects the old configuration; all17 workflow tests pass in1.160 s.
No required job or stage is removed. Frequent publication had incurred hosted
work despite cheap local checks; this correction addresses that actual cost.

The latest completed failure inspected was cleanroom-provenance:212 missing or
unresolved evidence errors after the earlier HTML fix shifted source lines.
Preserving blank source lines restores locators without changing any nonblank
SRD text. The complete985-record provenance check and pinned-PDF verification
pass, including336 ability tables and559 rectangular tables. Their complete
wall timing was not retained; no speed or total-CI claim follows. Seven layout
tests pass in0.050 s. Canonical SRD files are excluded from style formatting,
with PDF/layout/provenance gates retaining authority over those source bytes.
[Failure, repair and resource receipts](ci-resource-and-srd-provenance-repair.json)
record limits; replacement hosted CI remains unqualified until it completes.

The creation-to-battle admission plan cleanup replaces historical failure counts,
implementation instructions and repeated verification notes with existing test
owners and explicit open requirements. It adds no runtime check or CI stage.
The existing migration-ledger test validates all29 original source groups in
0.957 s total Node-test wall time; this is one unpaired diagnostic, not an
incremental performance measurement. Gameplay tests are not repeated for this
prose-only change. The change is held locally for a combined publication batch.

The public-MCP operations partial cleanup removes1140 bytes of deployment and
connectivity implementation repetition without changing executables or adding
a check. Four original source groups have owner/disposition receipts; the
remaining operations claims stay open. The combined migration-ledger check
passed in0.931 s after regenerating its stale summary. No deployment, network
smoke or gameplay suite was run for this text-only delta.

Strict immutable-image admission repairs an actual accepted-invalid input:
`@sha256:` passed the former substring guard. Four malformed digest cases join
the existing deployment operations test; no new test file or CI stage is added.
The unchanged focused public command fails against the old guard (1.07 s Vitest
wall) and passes all4 tests with the corrected guard (1.05 s). These are
regression controls with different outcomes, not a speedup comparison. Focused
ESLint passes; migration ledger passes in0.911 s. Registry/digest authenticity
and live deployment are outside this local configuration check.

The required public affected typecheck for the digest repair passed with stable
inputs in533.888 s (8 min54 s), selecting14 packages. This is a single observed
run, not a comparative benchmark. `affectedPackages` currently selects every
package when any changed path is outside a workspace package; operations and
audit metadata trigger that fallback. Its conservative scope is materially more
expensive than the1.05 s focused regression. The passed production/type inputs
will be reused across subsequent unrelated prose changes; another typecheck is
reserved for changes that invalidate them. No planner change or additional
benchmark was added in this batch.

The SDK RAW integration plan cleanup removes22865 bytes of historical inventory
and per-seed status repetition. Its scope/decisions prefix and all task,
acceptance and verification sections are byte-identical to the preceding
candidate. Full original47624-byte inventory has305 groups. Existing ledger
validation passes in0.902 s; no SDK suite, generated-inventory reproduction,
typecheck, QNT proof or CI stage is added or repeated for this prose delta.
The earlier passing typecheck inputs relevant to code/types remain unchanged.

The Cleanroom context pass inventories120 original groups across17170 bytes,
separating vocabulary decisions from embedded mechanical acceptance candidates.
The glossary is unchanged and its unresolved admission/conformance contracts
remain open. Existing source-byte/migration validation passes in0.960 s. No
Oracle, target, connector, typecheck or new gate is run for this inventory-only
delta; prior passing production/type inputs are unchanged.

Battle requirements now have236 original-byte disposition groups. A stale
single-creature state sketch and proposed extra caster/link-registry copy are
replaced by existing active-effect source/type links and immutable history;
the cross-creature cleanup contract remains active and unqualified. The
original-byte validator passes in0.947 s before the final disposition wording
clarification; unchanged source spans and generated metadata are reused. No
RAW rule, runtime, QNT, MBT or typecheck is rerun for this prose-only change.

Cleanroom readiness-ledger cleanup removes22120 bytes of completed historical
receipt-table repetition. Full40882-byte original inventory contains92 groups;
paused resume/checkpoint prefix and active execution suffix remain byte-identical.
Existing ledger validation passes in1.026 s. No Cleanroom continuation, issue
mutation, milestone, Oracle or typecheck is run for this prose-only change;
historical successes remain historical and all active contracts retain scope.

The distribution changelog source-role pass inventories44 groups/27010 original
bytes while leaving release notes unchanged as human-facing migration/history
data. Existing byte/disposition validation passes in0.975 s. No package content,
version, packed consumer, publication, runtime or type input changes; no
additional distribution or gameplay gate is launched for this metadata pass.

The ubiquitous-language pass inventories511 overlapping naming/mechanical groups
across99856 original bytes. It removes4249 current bytes of trigger-contract
repetition, teaching dialogue and a non-SRD identity taxonomy row while retaining
the local source index. Existing byte/disposition validation passes in1.345 s;
no fresh RAW claim, gameplay check, typecheck or CI stage is introduced. All
pending authored source paths now have a receipt, but receipt presence does not
prove complete classification, enforcement or final retention for each path.

Two authoring launcher prompt passes classify12 delivered instruction strings
and remove3 duplicate compiler/evaluation command requests. Launchers retain
actual immutable-source compiler/evaluator calls. Existing five setup-authoring
tests pass in0.530 s Vitest wall; bypassing the actual neutral typecheck fails
the existing phase-order assertion, then production bytes are restored exactly.
Focused ESLint and ledger validation (1.229 s) pass. No live model, new test file
or CI stage is added. Required affected typecheck is deferred to the combined
inline-source batch; these prompt edits are not yet declared integration-ready.

## Parallel documentation and inline-source batch

Five independent owners made the [combined edits](parallel-batch-reconciliation.json) without running checks. The single focused three-file Vitest command selected13 tests and skipped75: 15.985s process wall,14.85s Vitest,1.80s test bodies. Imports dominated this observation (12.78s reported, overlapping transform time is not additive). The actual weak digest-helper negative control failed its existing history assertion in1.963s process wall. These are unpaired diagnostics, not before/after benchmarks. No new gate was added; one affected typecheck is reserved for the combined candidate.

The clean published07250e842 combined `pnpm typecheck:affected --base c3ba3fd48` passed14 packages with stable inputs and reported2,112,831ms (35m12.831s); lock admission was23ms. The reported interval includes the package subprocess and final source fingerprint, excludes initial fingerprint/setup, and is not pure compiler time. The earlier533,888ms observation is a different revision and uncontrolled host sample; no causal slowdown is established. This absolute cost rules out per-document/per-string repetition. [Revision-scoped result](parallel-batch-reconciliation.json#affectedTypecheck) is reused only for unaffected inputs; final whole-candidate timing remains open.

The next four-control assumption probe waited1,409,026ms for the public lock, then was cancelled143 during host resource coordination. All four temporary production mutations were restored byte-for-byte to07250e842 and the known children were gone. This partial run qualifies no assertion and is not a performance sample; it is not repeated here. New assumption assertions and MCP guidance changes remain pending their affected/mandatory CI qualification. Current small-editor Btrfs D-state observations demonstrate contemporaneous disk contention, not a causal explanation of the earlier35minute interval.

Exact reviewer-citation follow-up reuses the existing `review-output-validation.test.ts` owner: 21 tests passed (18 new table cases), Vitest 15.21 s with 18 ms in test bodies; import time dominates. Historical helper accepted an abbreviated `SDK sequence 1, 2` reference alongside a header, while the changed helper rejects it in an isolated Node probe without production mutation. No CI stage was added, and no whole-suite overhead or paired runtime effect is inferred.

The57f9dc078 CI typecheck passed; Surface and runtimes/libraries coverage shards passed. MCP/Oracle failed five tests (four stale context snapshots and one removed classPath semantic description), while all reported MCP coverage percentages exceeded thresholds. One filtered four-file repair run passed five cases (162 skipped) and updated four snapshots in36.88s Vitest; no full local coverage/typecheck repeat. The refreshed captured inventory is3,145bytes smaller for each regular transport and5,484bytes smaller for each ChatGPT transport than the pre-pruning committed snapshot expectations. Those stale expectations were not successful57f9dc078 captures. This is artifact size accounting, not latency, tokens or model efficacy.

## Final resource admission qualification

The final class/count admission batch used one strict declaration emission. It
compiled successfully in318.915 s wall and586.894 s child CPU, producing425 files
and10,288,384 bytes. The CLI rejected the old manifest; reviewing the two changed
declarations and inspecting the retained output passed in3.413 s without another
compiler. Maximum observed child RSS was10,096,968 KiB (about9.63 GiB), not an
aggregate peak. GOMEMLIMIT=3GiB is a soft target, not an RSS cap.

[Source identity, budgets and logs](resource-declaration-cost.json) qualify the
source before the final private boolean branch simplification. Public signatures
and imports stayed unchanged. Two focused cases passed afterwards in9.43 s; the
combined class/count suite previously passed28 cases in9.17 s. The actual old
implementation failed all three selected regression cases in10.845 s wall, with
production files unchanged and temporary files removed. See the
[negative control](resource-admission-negative-control.json). These observations
measure qualification cost, not a before/after performance effect. Final CI
qualification of the complete published candidate remains pending.

## Later hosted CI observations

[Final CI observations](final-ci-cost-observations.json) record the subsequent `e48f102ef` and `ab336700d` runs. Both Quality jobs exceeded the 90-minute limit and ended cancelled, with 95-minute start-to-terminal timestamps including cancellation handling. The baseline job completed in 18:07. The cancelled workloads did not complete, so these values do not establish a completed-work speed ratio. Neither candidate job log was available; the second diagnostics upload remained pending. The internal stage and cause remain unknown.

Typecheck completed 14/14 tasks with zero Turbo cache hits in both candidate runs. Job durations were 22:15 and 22:22 against the baseline 13:54. On `ab336700d`, coverage jobs took 13:39 (MCP/Oracle), 12:19 (runtimes/libraries) and 18:34 (Surface), against 17:37, 12:49 and 20:33 respectively. These are observations on different hosted runners, with one baseline run and uncontrolled host and other cache state. They establish neither causal attribution nor a sustained regression estimate. The earlier paired lint result remains inconclusive.

A follow-up gives the main GitHub step a 75-minute deadline and the diagnostics upload five minutes inside the unchanged 90-minute job limit. This reserves recovery time if the inner wrapper fails to return. It does not identify the prior cause or guarantee artifact upload after runner loss. Qualification of that follow-up is pending.

## Bounded final-stage isolation

The third hosted Quality run on `be13d65b6` also timed out without retained
job logs or an uploaded diagnostic artifact. Its completed Typecheck job took
22:44 with 14/14 successful tasks and zero Turbo cache hits. Coverage jobs took
19:29 (Surface), 11:50 (MCP/Oracle), and 7:09 (runtimes/libraries). These remain
uncontrolled observations, not causal performance estimates.

Local isolation on that source passed the instruction self-test (90 tests,
7.432 s wall), the remaining 17 pre-build checks in one batch (119.891 s), and
the full public lint command (109.171 s). The lint sampler observed at most
3,965,036 KiB summed process-tree RSS. Summed RSS can double-count shared pages;
250 ms sampling can miss spikes. No observed child remained after completion.
These are qualification costs, not paired before/after measurements.

A native publication typecheck reached its 180 s budget under a 3 GiB Go soft
memory target without a TypeScript diagnostic. At the CI 8 GiB soft target,
compiler diagnostics reported completion in158.966 s and7,760,788 KiB memory;
the temporary sampler then lost the shell exit status to a `/proc` race. The
compiler report is retained evidence of completion, not a qualified shell pass
or peak-memory estimate. Neither Go soft target is an RSS cap.

The next batched post-build pass stopped on three real publication CLI failures
after188.660 s total. Nine preceding stages passed; later stages were blocked,
not passed. A single failing CLI case reproduced in16.77 s after replacing
whole-base64 diff output with exact equality and bounded diagnostics. Its log
was1,274 bytes. Investigation found stale publication excerpts and a one-line
RAW source shift that truncated the Illusory Script heading. No relationship
between these local failures and the hosted timeout has yet been established.

After repairing the RAW line span and refreshing the publication and its portable
fixture inputs, all71 publication tests passed. Portable tests separately passed
112/112 in23.47 s; all41 independent expected outcomes remained unchanged.
The full publication synchronization command passed for969 canonical Dhall/JSON
peers. The final repair batch passed13 stages, including required dependencies,
in442.203 s wall including11.107 s lock admission. Its source fingerprint was
stable. The sampler observed a maximum summed process-tree RSS of2,224,764 KiB
and no remaining observed children. These are bounded qualification costs on a
working-tree repair to `be13d65b6`, not a paired performance result. See the
machine-readable bounded repair qualification in
[the CI cost observations](final-ci-cost-observations.json).

The repaired heading regression failed before the one-line restoration and
passed afterward. Generated provenance changes were independently checked as
line offsets, RAW citation offsets and verified source digests only. Hosted
qualification of the repaired candidate remains pending; its relationship to
the previous hosted timeouts remains unproven.
