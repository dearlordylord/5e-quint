# Creation repair ablation

All nine valid artifacts scored 16/16. The registered promotion rule selects **C (minimal root)** for this task. Neither larger bundle earns the required +2 median points.

| Condition | Replicate | Automated /12 | Judge /4 | Total /16 | Seconds spent | Deadline |
| --------- | --------: | ------------: | -------: | --------: | ------------: | -------- |
| A         |         1 |            12 |        4 |        16 |         388.3 | no       |
| A         |         2 |            12 |        4 |        16 |        1201.2 | yes      |
| A         |         3 |            12 |        4 |        16 |        1201.1 | yes      |
| B         |         1 |            12 |        4 |        16 |         440.4 | no       |
| B         |         2 |            12 |        4 |        16 |         299.6 | no       |
| B         |         3 |            12 |        4 |        16 |         228.6 | no       |
| C         |         1 |            12 |        4 |        16 |         263.5 | no       |
| C         |         2 |            12 |        4 |        16 |         198.6 | no       |
| C         |         3 |            12 |        4 |        16 |         260.4 | no       |

A: full original text; B: domain text; C: minimal root. Each condition has three fresh isolated replicates. The separate judge received anonymized diffs, built artifacts, task and rubric only. All candidates passed package typecheck, focused tests and nine hidden probe criteria; no policy modifications required adjudication.

The two capped A observations measure time spent, not completed-task latency. They remain valid scored artifacts. All three quality medians are 16; the rubric has a ceiling here. This supports the registered bundle-pruning decision for creation maintenance, without attributing harm or benefit to an individual document.

The initial sandbox-invalid cohort is excluded under the committed infrastructure amendment. Task 2 remains separately registered in scope and will not be pooled to change this result. [File exposure accounting](TASK-1-EXPOSURE.md) records injected text, returned content and paths without direct reads. The complete claim-to-enforcement inventory remains unfinished.

Machine-readable criterion scores and independent judge evidence are in [task-1-scorecard.json](task-1-scorecard.json).

## Measured context use

[Actual numeric usage](task-1-token-usage.json) has median first-request inputs
of A 17,766, B 15,133 and C 14,761 tokens; median peak inputs are 107,533,
93,562 and 83,883. These are request context measurements, not all available
document bytes. Cumulative input includes repeated cached prefixes. Two A
deadline rows retain their last reported counts and may omit final unreported
usage; they are not complete cost measurements. The extraction publishes only
whitelisted numeric counters and transcript hashes, without account metadata.

[Original anonymous judge packets](task-1-blind-artifacts.zip), [per-file hashes](task-1-blind-artifacts-manifest.json), and [observed judge accesses](task-1-judge-access-audit.json) preserve the original nine judging sessions. Packaging adds no new scores or model runs.
