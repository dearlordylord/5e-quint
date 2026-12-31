# Final movement regression on the frozen Runtime

All 53 Rust Quint-to-Runtime replays passed across 11 test files on
`e04b43de28e2e031ece5e3f1a43280ca0b15a24b`, tree
`b2463575679eca9f573af5e4ab6ab10ddd6df86b`. Full Battle Runtime
package types passed on that revision before this run. The ARM
checkout started clean and reported the same HEAD and tree after
testing. The only files it added were the run receipts.
[Run metadata](metadata.txt) · [Full ARM dispatch log](dispatch-arm.log)

| Series                                                                                             | Passed replays | Evidence after initialization                                | Receipts                                                                                |
| -------------------------------------------------------------------------------------------------- | -------------: | ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Historical movement, Cunning Strike, Grease Shield, Touch-Ray-Touch, Trip-Ray-Rebuke and reactions |             39 | 502 distinct reached action labels summed per replay         | [Log](historical.log) · [Reach](historical-reach.jsonl) · [Exit](historical-result.txt) |
| Tactical Shift and Vampiric Touch with selected Ready Ray and Shield                               |              9 | 95 fixed transitions                                         | [Log](current.log) · [Reach](current-reach.jsonl) · [Exit](current-result.txt)          |
| Ordinary Move, Tactical Shift, and Ready movement return order                                     |              5 | 116 fixed transitions across walks of 17, 24, 27, 25, and 23 | [Log](movement.log) · [Reach](movement-reach.jsonl) · [Exit](movement-result.txt)       |

The historical reach receipts record each action label once per
replay. The two fixed series check every transition at their declared
depth, and all 14 fixed replays reached their offered End Turn.
All three series exited zero. Their reached action sequences matched
the earlier receipts, including all five movement scenarios. This
run covers the selected scenarios with one sample each.

A separate static check on the same revision rejected the fifth
model's import of the stateful ordinary Move model.
[Quint inventory and closure checks](quint-guards.md)

## Reproduce

From a clean checkout of the tested revision, run the
[runner](run-locked.sh) after full Runtime package types pass.
It calls the [archived historical suite script][historical] first
with its original order and commands, then runs the two fixed
series. Each series uses the normal server MBT resource lock,
one Vitest worker and bail on its first failing test. The runner
collects three separate receipts and returns the first nonzero
series exit if a series fails.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash docs/design/battle-execution/experiments/offload-qualification/movement-final-mbt/run-locked.sh
```

The ARM server used Node 24.22.3, pnpm 10.29.3, Quint 0.35.1 and
Vitest 4.1.11. The Rust runs used seed 1349, one trace and one
allowed sample per case. See the [metadata](metadata.txt) for the
checked-out revision and status before and after all three series.

[historical]: ../1060c7d88c-broader-mbt/run-locked.sh
