# Runtime types and Quint replays after catching up with upstream

The exact tested tree was `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`, which merges `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82` with frozen upstream `822b65e5d7f3d407da07ce1b04589af0aa1dac74`. The worktree was clean at launch. The eight test drivers and the two Shield models match their blobs from the earlier unified run.

Battle Runtime package typecheck ran first and passed. Both Rust series then completed on the same source without skips. [Raw types](runtime-types.log) · [Types exit](runtime-types-result.txt)

| Series                                                                                             | Completed traces |                  Replay evidence after initialization | Receipt                                                                                     |
| -------------------------------------------------------------------------------------------------- | ---------------: | ----------------------------------------------------: | ------------------------------------------------------------------------------------------- |
| Historical movement, Cunning Strike, Grease Shield, Touch-Ray-Touch, Trip-Ray-Rebuke and reactions |               39 | 502 distinct reached action labels, summed per replay | [ARM log](historical.log) · [Reach](historical-reach.jsonl) · [Exit](historical-result.txt) |
| Tactical Shift and Vampiric Touch with Ready Ray and Shield                                        |                9 |                                  95 fixed transitions | [ARM log](current.log) · [Reach](current-reach.jsonl) · [Exit](current-result.txt)          |

The nine current traces include six earlier Tactical Shift cases (70 operations), two Tactical Shift Shield choices (12), and one Touch Shield case (13). All nine reached End Turn. The Touch trace restored the free Shield decision, rejected an obsolete Ray roll, then used Shield to turn the same roll into a miss and returned to the original Touch. The subsequent damage and healing completed before initiative passed to the Bandit. The historical set ran movement first, then the five remaining drivers.

ARM used Node 24.22.3 and pnpm 10.29.3. The Rust runs used seed 1349, one trace and one allowed sample per case, one test worker and bail on first mismatch within each series. The script ran under the normal server locks. [Exact script](run-locked.sh)

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c   "$(cat docs/design/battle-execution/experiments/offload-qualification/eb1351d274-runtime-quint/run-locked.sh)"
```

## Reach-count correction

The shared runner records reached action names in a `Set` (`packages/shared/src/mbt-runner.test-support.ts:166`, then serializes it at line 225). Repeated action names appear once per replay receipt. The historical total 502 is the sum of reached non-initialization labels across the 39 rows; it does not count every replayed transition. The earlier description as 502 operations was incorrect. An exact historical transition total was not retained. The selected traces and their pass results are unchanged. The fixed current walks have mandatory depth and no repeated actions, so their 95 transitions remain a separate count. Do not add the two metrics.
