# Broader Rust MBT on the unified Ready defense candidate

All 39 model comparisons passed on exact source `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82`. Movement ran first and passed. The remaining five files passed all 38 cases without skips. The six TypeScript drivers match the blobs used at `1060c7d88c958a893cdf0d9f97eb68177c01c4d5`. This batch is separate from the Tactical Shift and Touch Shield traces. [ARM log](arm.log) · [Reached operations](reach.jsonl) · [Exit](result.txt)

| Quint to TypeScript comparison                           | Completed traces |
| -------------------------------------------------------- | ---------------- |
| Movement, Grapple and declining an Opportunity Attack    | 1                |
| Cunning Strike source pools                              | 4                |
| Shield while Grease is suspended                         | 6                |
| Vampiric Touch → Ray → Vampiric Touch                    | 24               |
| Cunning Strike Trip → restored Core Ray → Hellish Rebuke | 3                |
| Reactions, readied movement and Concentration            | 1                |

The run used ARM Node 24.22.3 and pnpm 10.29.3, Rust seed 1349, one trace and one allowed sample per case. The archived command ran under the normal MBT lock with one worker and stopped on the first failing test if one occurred. [Reproduction script](../1060c7d88c-broader-mbt/run-locked.sh)

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-mbt-lock.sh env CI=1 NO_COLOR=1 \
    QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 \
    bash docs/design/battle-execution/experiments/offload-qualification/1060c7d88c-broader-mbt/run-locked.sh
'
```
