# Four composition replays on catch-up source eb1351d274

The unchanged runner executed all four composition series on exact `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`. On aarch64 with Node 24.22.3 and pnpm 10.29.3, all four exited zero under the normal broad lock. Every raw log matched both the [1060 replay](../1060c7d88c/README.md) and the 153 replay archived at `1a22f2ed674d5cfccf7cb616715000fdeda51652` byte for byte. [Comparison](comparison.txt) · [Exit codes](exitcodes.txt) · [ARM dispatch](composition-dispatch.log)

| Runner                                                              | Observed result                                                                                                                                                                                                                                                                                    | First remaining failure                                                                                                  |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Composition, seed 1349, 512 weighted draws plus 42 fixed executions | Shared ordered hit passed 488/488, including all checked variants in 32/32 configured sets. Fixture primitives passed 65/66, with all checked variants passing in 5/6 configured sets. Ordered hit recorded 45 verified interaction sets and 19 nested runs. [Log](rawlogs/composition-series.log) | Spark admission reproduced with zero answers. After restore and rename the fixture reports 14 HP against an expected 18. |
| Pressure                                                            | 11,160 Shortbow executions yielded 133 distinct dialogues across 24 used-behavior sets. All six legal melee orders passed under both registrations. Five deliberately invalid orders were rejected at the question. [Log](rawlogs/ordered-hit-pressure.log)                                        | Zero failed checks.                                                                                                      |
| Curated boundaries                                                  | Nine variants and 32 weighted repeats with seed 1349 gave 41 passing trials across four configured sets. [Log](rawlogs/diverse-pending-work.log)                                                                                                                                                   | Zero failed checks.                                                                                                      |
| Authority                                                           | Raw writes were refused and lethal synthetic Flare applied once. [Log](rawlogs/ordered-hit-authority.log)                                                                                                                                                                                          | A fresh caller-supplied Spark ID still applies duplicate damage.                                                         |

The series add zero sets, zero nesting depth and zero closed failures relative to both earlier runs. The 32 ordered-hit configured sets and 24 pressure used-behavior sets are separate measurements. The fixture runner recognizes the Spark failure, so the process exit records successful execution of the expected comparisons.

Before and after manifests were byte-identical across 6,706 tracked source files. The uncompressed manifest SHA-256 is `4d1df647f5fc1dce0efa3d64525547072b2b0493295434d5f835529b96c32c98`. The single compressed copy contains the shared bytes. The recorded statuses show only the generated receipt directory. [Manifest](source-manifest.json.gz) · [Before](status-before.txt) · [After](status-after.txt)

Run in a clean checkout of the recorded revision. The existing runner acquires the broad lock on ARM.

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  git rev-parse HEAD &&
  bash docs/design/battle-execution/experiments/unified-series-final/run.sh
'
```
