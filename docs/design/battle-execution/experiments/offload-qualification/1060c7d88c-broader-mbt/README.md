# Broader Rust MBT on `1060c7d88c`

All 39 existing comparisons passed on
`1060c7d88c958a893cdf0d9f97eb68177c01c4d5`. Movement ran first and passed.
The remaining five files then passed with no skips. The ARM server used
Node 24.22.3 and pnpm 10.29.3. Rust used seed 1349 with one trace and one
allowed sample per test. The log contains 39 simulation and replay
receipts. The reach file contains 39 rows with reached actions, grouped
below. [ARM log](arm.log) · [Reach](reach.jsonl) · [Exit](result.txt)

| Quint → TypeScript comparison                            | Completed traces |
| -------------------------------------------------------- | ---------------- |
| Movement, Grapple and declining an Opportunity Attack    | 1                |
| Cunning Strike source pools                              | 4                |
| Shield while Grease is suspended                         | 6                |
| Vampiric Touch → Ray → Vampiric Touch                    | 24               |
| Cunning Strike Trip → restored Core Ray → Hellish Rebuke | 3                |
| Reactions, readied movement and Concentration            | 1                |

The six driver files match the earlier `7580abf05d` comparisons. Paired
with the separately recorded six Tactical Shift replays on
`1060c7d88c` (evidence commit `e897748afb`), the combined result is 45
trace replays across seven files. That total counts successful model
replays across both runs. The six Tactical Shift traces were not
repeated in this batch.

The locked command runs Movement first and stops on the first failing
test. The other five files use the same worker limit and bail setting.
Reproduce with the [suite commands](run-locked.sh) available alongside
the source.

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-mbt-lock.sh     env CI=1 NO_COLOR=1 QUINT_SEED=1349 MBT_BACKEND=rust     MBT_TRACES=1 MBT_MAX_SAMPLES=1     bash docs/design/battle-execution/experiments/offload-qualification/1060c7d88c-broader-mbt/run-locked.sh
'
```

These fixed traces check the recorded questions and state comparisons.
Wider sampling and a production switch remain outside this run.
