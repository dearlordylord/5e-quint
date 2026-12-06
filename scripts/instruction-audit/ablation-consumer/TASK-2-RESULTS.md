# MCP consumer ablation

The fixed promotion rule selects **C, minimal root** for this task. Task 1 also
selected C; the task scores were not pooled. This is a retention decision on two
registered tasks, not proof that documentation never helps.

| Condition             | Replicate scores / 16 | Median | Promotion                               |
| --------------------- | --------------------- | ------ | --------------------------------------- |
| A: full original text | 16, 16, 15            | 16     | Needs 17 to beat selected C by 2; fails |
| B: domain-only text   | 15, 15, 15            | 15     | Needs 17 to beat C by 2; fails          |
| C: minimal root       | 16, 15, 15            | 15     | Selected baseline                       |

All nine submissions passed their export compiler, existing lint, real MCP
focused tests, and anonymous build. All passed core production submission,
normal/critical variation, stale-request recovery, session routing, supplied-face
preservation, missing-input handling and observed-response checks. All nine
independent blind judges awarded 4/4. The
[complete scorecard](task-2-scorecard.json) includes every probe and gate result,
packet hashes, deadlines and judge evidence.

The six lost points all come from the frozen `bounded-refusal` probe demanding
**exactly two writes** during persistent refusal. Each affected consumer made
one write, refreshed state and returned refusal. The prompt permits retrying
_at most once_. These are not observed unbounded loops, invented faces or false
successes. The primary scores remain unchanged; this strict point does not
establish a product-quality advantage for A. Near-ceiling scores and three
replicates limit what the medians can establish.

## Grading environment correction

At first unblinding, five probe runs failed because the anonymous artifact was
linked to workspace-root dependencies, which do not expose the MCP package's
declared `ajv` dependency. One unchanged import failed with that layout and
passed with MCP's package layout. The
[repair was committed before rescoring](grading-environment-repair.json).
Unchanged probes then ran on all nine byte-identical artifacts using the MCP
package dependencies. Original invalid diagnostic hashes are retained. No
worker, judge, compiler, lint, focused test or build was rerun. Corrected scores
measure execution with the MCP package's declared dependencies.

The [common fixture limitation](baseline-typecheck-limitation.json) is separate:
two decoder callback errors existed in every frozen code baseline. The declared
consumer-only gates remained reachable by a strictly typed positive control.
The parent fixed its integration fixture without editing any trial. Returned
TS2345 diagnostics occurred in two A transcripts. Checker command requests,
returned diagnostics and parent cancellation are recorded separately; no
exposure-adjusted scores or retrospective exclusions were applied.

## What entered context

A had 278 treatment paths totaling 17,016,641 bytes; B had five totaling 166,638
bytes; C had the minimal root and its symlink alias totaling 72 bytes. Local RAW
and legal inputs stayed common. Three skill metadata YAML files, one semantic
classifier JSONC and a synthetic TXT fixture also stayed common: C means zero
discovered skills and no extra Markdown treatment documents, not absence of
every natural-language configuration string.

[Actual initial messages](task-2-actual-injection-audit.json) establish identical
common developer instructions and tools, assigned task/root visibility, and a
repository skill catalog only in A. Every worker had one fresh session and no
compactions. Injected root content need not have been opened through a tool.

The [per-file CSV](task-2-exposure.csv) and
[exposure summary](task-2-exposure-summary.json) separate injection, explicit
read requests, returned body witnesses and search-path hits. A explicitly
opened nine distinct treatment paths across its replicates: the Traits skill,
three traits, review rules, root, verification guidance, semantic-review README,
and the product Oracle skill. A's
[269 paths without a detected explicit open](task-2-never-directly-opened.txt)
are not proof that no snippet influenced a worker: the parser is conservative,
and one matching returned source line proves partial content, not full reading.
The AGENTS symlink and its CLAUDE owner are one body.

[Worker access review](task-2-worker-access-audit.json) records one ancestor
AGENTS discovery attempt and its returned output; no external instruction body,
other condition or harness content was observed. The
[judge access audit](task-2-judge-access-audit.json) includes manual inspection
of every actual judge call: only packet task, contract, rubric, diff and built
artifact were accessed. Judges saw no worker notes, automatic scores, branch
names or commit SHAs. [Exact blind packets](task-2-blind-artifacts.zip) contain
those inputs, with per-file hashes in the scorecard.

## Measured context use

[Numeric usage extracted from persisted events](task-2-token-usage.json) shows
median first-request inputs of A 17,999, B 15,218 and C 14,855 tokens. A starts
with 3,144 more input tokens than C; B starts with 363 more. These startup
measurements include the assigned root/catalog and common system/tool/task
context; they do not charge all available repository files to the prompt.
Median peak request inputs are A 87,295, B 79,442 and C 78,532 tokens.

Cumulative input medians are A 2,722,128, B 2,056,117 and C 2,696,016 tokens;
most are cached repeated conversation prefixes. Median uncached inputs are
80,720, 62,559 and 61,023 respectively. Cumulative counts are not simultaneous
context occupancy or dollar costs. Tool output and number of turns vary, so
these totals do not identify a causal per-file cost.

## Timing and retention scope

Worker elapsed medians were A 579.8 s, B 342.0 s, C 363.3 s, with no deadlines.
A includes the 1112.0 s run affected by a broad checker under host contention.
These observations mix instruction choices, common fixture defects and shared
resources; they do not establish a causal context-length slowdown. Public check
cost is measured separately in [the paired command benchmark](../CHECK-COST-CURRENT.md).

The larger bundles failed the registered promotion threshold on both tasks.
Their remaining judgment text therefore lacks retention evidence under this
rule. Full source-claim reconciliation and enforcement-before-deletion remain
open: a bundle result does not identify a particular file as causal, and byte
reduction does not close every source claim. Any live instruction text different
from tested C must be identified as untested until that reconciliation finishes.
