# Historical verification cost measurements

These measurements predate the recovered native installation and the 68-test lint controls. Use [the current five-pair comparison](CHECK-COST-CURRENT.md) for the latest focused measurements. The CI tables below remain historical observations.

The observed Quality job became shorter; individual checks moved in both
directions. These measurements do not establish a causal end-to-end speedup. The newly added audit self-test costs about one
second locally and 1.545 seconds in the successful CI run. The full Quality job
was 2 minutes 20 seconds shorter in the observed after run, but runner variation
and concurrent jobs prevent attribution of that improvement to this PR.

## Successful CI runs

Before is [Quality on master 825f142](https://github.com/dearlordylord/5e-quint/actions/runs/47465372014).
After is [Quality on PR head f79694ce7](https://github.com/dearlordylord/5e-quint/actions/runs/47537581919).
Each is one successful run. Failed or skipped stages are not used as fast results.
Job durations include setup and later steps; named stage times come from the
milestone's own execution receipts. Queue time is not included.

| Check                                                | Before    | After     | Observed change                                    |
| ---------------------------------------------------- | --------- | --------- | -------------------------------------------------- |
| Workspace quality job                                | 20:37     | 18:17     | 140 s shorter, 11.3%                               |
| Sum of named milestone stages                        | 908.608 s | 804.907 s | 103.701 s shorter, 11.4%                           |
| Full lint stage                                      | 124.721 s | 113.655 s | 11.066 s shorter, 8.9%                             |
| Existing ESLint self-test, expanded in the PR        | 13.804 s  | 12.156 s  | 1.648 s shorter; not evidence extra tests are free |
| New audit/SRD self-test                              | absent    | 1.545 s   | added stage                                        |
| Workspace inventory, now including private manifests | 9.820 s   | 10.116 s  | 0.296 s longer, 3.0%                               |
| Surface publication typecheck                        | 181.968 s | 154.039 s | 27.929 s shorter, 15.3%                            |
| Surface publication self-test                        | 56.729 s  | 47.055 s  | 9.674 s shorter, 17.1%                             |
| Surface content publication                          | 53.572 s  | 46.699 s  | 6.873 s shorter, 12.8%                             |
| Typecheck job                                        | 12:34     | 13:56     | 82 s longer, 10.9%                                 |
| Coverage, MCP/oracle job                             | 13:40     | 12:15     | 85 s shorter, 10.4%                                |
| Coverage, Surface job                                | 16:48     | 15:02     | 106 s shorter, 10.5%                               |
| Coverage, runtimes/libraries job                     | 9:26      | 9:32      | 6 s longer, 1.1%                                   |

[All named stage measurements](check-cost-ci.json) retain the revisions and run
identifiers. Many unchanged stages also moved, and the typecheck job moved in
the opposite direction. No matched runner, cache state, workload, or hardware
profile establishes why those times differ. Do not treat this table as a causal
benchmark or add overlapping job durations to estimate the PR critical path.
QNT and Raw Swarm are not included in this before/after timing comparison.

## Repeated local self-test comparison

Five repetitions per condition ran sequentially under the shared broad lock.
Condition order reversed on alternate repetitions. Every command exited zero.
The source was fixed at f79694ce7; Node was v24.20.0 on Linux arm64 with 12 logical
CPUs. Starting host load averages were 5.29, 5.66, and 7.80. External host load was
not controlled. Existing native dependencies were reused; both sides used the
same installation. This measures self-test command cost, not two clean builds.

| Command scope                                  | Median   | Minimum–maximum |
| ---------------------------------------------- | -------- | --------------- |
| Before: existing 20 explicit-call-result tests | 11.617 s | 10.385–12.278 s |
| After: all 49 ESLint rule/scope tests          | 10.835 s | 9.194–17.287 s  |
| Added 44 inventory, evaluator, and SRD tests   | 0.834 s  | 0.753–0.956 s   |
| Added 2 private-manifest tests                 | 0.074 s  | 0.067–0.090 s   |

[Raw samples and exact commands](check-cost-samples.json) include exit codes.
Node's test runner can execute test files concurrently. The after condition adds
files, so a similar wall time does not establish similar CPU consumption.
The before/after ranges overlap; the 0.783-second median reduction is not a
reliable speedup. CPU time, aggregate memory, and peak RSS were not measured.

## Scale and remaining uncertainty

The new audit stage's 1.545 seconds is 0.14% of the observed 1,097-second Quality
job. That specific added stage is a small cost. The private-manifest predicate
reads the finite workspace manifest set inside an existing gate. No extra full
build, typecheck, production coverage run, or proof lane was added by this PR.
The existing ESLint self-test stage was expanded rather than duplicated.

The new rule also executes during full lint; the local self-test experiment does
not isolate that traversal overhead. The Surface implementation change and the
removed duplicate Raw Swarm handoff test likewise lack matched performance
benchmarks. Their individual speedups are unproved. The observed runs rule out
claiming an obvious slowdown in these particular samples, but do not bound the
worst-case overhead or guarantee unchanged total resource use.

A serious regression in the full verification path is not demonstrated by these
data. Neither is a general acceleration. No full milestone, coverage, or proof
run was launched solely for this timing report; existing CI evidence was reused.
