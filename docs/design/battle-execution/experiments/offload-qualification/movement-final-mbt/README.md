# Final movement regression on the frozen Runtime

The planned check has 53 Rust Quint-to-Runtime replays across eleven
test files. Run it on the final frozen revision after full Battle Runtime
package types pass on that revision. The [runner](run-locked.sh) executes
the following three series.

| Series | Expected replays | Evidence after initialization |
| --- | ---: | --- |
| Historical movement, Cunning Strike, Grease Shield, Touch-Ray-Touch, Trip-Ray-Rebuke and reactions | 39 | The earlier run recorded 502 distinct action labels, summed per replay. Repeated actions appear once per receipt. |
| Tactical Shift and Vampiric Touch with selected Ready Ray and Shield | 9 | 95 transitions in fixed walks. |
| Ordinary Move, Tactical Shift, and Ready movement return order | 5 | 116 transitions in fixed walks of 17, 24, 27, 25, and 23 operations. |

The historical series calls the [archived suite script][historical]
with its original order and commands. The fixed walks depend on
their existing strict model checks. Trace counts apply to all
three series. Transition counts apply to the two fixed series.

On the dedicated ARM server the runner uses Node 24, seed 1349, one
Rust trace and one allowed sample per case. Each series uses the
normal MBT resource lock, one Vitest worker and bail on its first
failing test. A failed series still leaves its evidence and the
runner returns the first nonzero series exit after collecting all
three receipts.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash docs/design/battle-execution/experiments/offload-qualification/movement-final-mbt/run-locked.sh
```

The runner records the tested HEAD, tree, Git status, platform and
tool versions before and after the series in `metadata.txt`. Each
series writes its own log, reach JSONL, and exit receipt using the
prefixes `historical`, `current`, and `movement`. The final Git status
includes the generated evidence files. Compare the two metadata
sections and the three receipts before reporting a result.

[historical]: ../1060c7d88c-broader-mbt/run-locked.sh
