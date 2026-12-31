# Four composition replays on `1535726f2a`

The unchanged four-series runner replayed `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82` on aarch64 with Node 24.22.3 and pnpm 10.29.3. All four processes exited zero under the normal broad lock. Their four raw logs match the [1060c7d88c replay](../1060c7d88c/README.md) byte for byte. [Versions](versions.txt) · [Exit codes](exitcodes.txt) · [ARM dispatch](composition-dispatch.log)

| Composition runner                            | Executed result                                                                                                                                                                                                                                                | First remaining failure                                                                                         |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Seed 1349, 512 draws plus 42 fixed executions | Shared ordered hit 488/488 across 32/32 fully passing configured sets. Fixture primitives 65/66 with 5/6 fully passing sets. Ordered hit retains 45 verified interaction sets and 19 nested runs. [Log](rawlogs/composition-series.log)                        | Spark admission, with zero answers. After restore and rename the fixture reports 14 HP against its expected 18. |
| Pressure                                      | 11,160 Shortbow executions yielded 133 distinct dialogues across 24 distinct used-behavior sets. Six legal melee orders ran under two registrations. Five deliberately invalid orders were rejected at their question. [Log](rawlogs/ordered-hit-pressure.log) | Zero failed checks.                                                                                             |
| Curated boundaries                            | Nine variants and 32 weighted repeats with seed 1349. All 41 trials passed across four sets, two in shared ordered hit and two in fixture primitives. [Log](rawlogs/diverse-pending-work.log)                                                                  | Zero failed checks.                                                                                             |
| Authority                                     | Raw writes refused and lethal synthetic Flare applied once. [Log](rawlogs/ordered-hit-authority.log)                                                                                                                                                           | A fresh caller-supplied Spark ID still applies duplicate damage.                                                |

This replay adds zero configured sets, zero additional nesting depth and zero resolved failures relative to the previous run. The Spark mismatch is recognized by the runner. The reported runs count variants and repetitions as shown above. They do not count new Runtime or public MCP games.

The before and after source manifests were byte-identical across 6,690 tracked source files. The uncompressed SHA-256 is `2264a58ca4731fde55d977e61ea0ed41da1dfb9aa64dbc8c2ba64968611e005f`. One compressed copy preserves the identical contents. Before and after snapshots list only the generated receipt directory. [Manifest](source-manifest.json.gz) · [Before](status-before.txt) · [After](status-after.txt)

Run in a clean checkout of the recorded revision. The existing runner acquires the broad lock on the offload host.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  git rev-parse HEAD &&
  bash docs/design/battle-execution/experiments/unified-series-final/run.sh
'
```
