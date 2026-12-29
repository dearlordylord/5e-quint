# Six Runtime traces and four composition replays on `1060c7d88c`

All six Quint → TypeScript comparisons and the four existing composition
runners completed on `1060c7d88c958a893cdf0d9f97eb68177c01c4d5`. The ARM server
used Node 24.22.3 and pnpm 10.29.3. Rust used seed 1349 and one trace and
one allowed sample per scene. The six recorded action lists end in Fighter
End Turn and contain 70 actions after initialization.
[Runtime log](runtime-mbt.log) · [Reach](runtime-reach.jsonl) · [Versions](versions.txt)

| Runtime trace                                                               | Replayed actions after initialization |
| --------------------------------------------------------------------------- | ------------------------------------- |
| Ordinary hit                                                                | 17                                    |
| Buffered hit with Temporary HP and a healing cap                            | 17                                    |
| Natural-1 miss                                                              | 16                                    |
| Single Core caller waiting for Rebuke                                       | 5                                     |
| Second selected Core Ray misses after restore and refused damage            | 6                                     |
| Second selected Core Ray hits and both responses are declined after restore | 9                                     |

The two nested traces are additional Runtime comparisons. On the miss,
Wizard A waits until Wizard B's accepted miss, then Second Wind heals the
Fighter from 14 to 22 HP. This trace has no Fighter Rebuke. On the hit,
both callers wait across the stale reply and restoration. Declining B's
response returns A's original offer and runs B's caller once. Declining
A's offer runs A's caller once. The Fighter loses 4 HP to B and stays at
Speed 20, then heals from 10 to 18 HP. Both traces end into the Druid's
turn. The miss with A's Rebuke still available and Rebuke's eventual save
target have separate Runtime test coverage.

| Composition runner                            | Executions and configured sets                                                                                                               | Any failure                                                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Seed 1349, 512 draws plus 42 fixed executions | Ordered-hit 488/488, all checked variants pass in 32/32 sets. Fixture primitives 65/66, all checked variants pass in 5/6 sets.               | Zero ordered-hit sets. Spark admission is the one failing primitive set. [Log](rawlogs/composition-series.log)   |
| Pressure                                      | 11,160 Shortbow executions, 133 distinct dialogues, 24 used-behavior sets. Six legal melee orders pass at both registrations.                | Zero failed checks. The runner rejects five deliberately invalid orders. [Log](rawlogs/ordered-hit-pressure.log) |
| Curated boundaries                            | Nine variants and 32 weighted repeats with seed 1349. All 41 pass across four sets, two in shared ordered hit and two in fixture primitives. | Zero. [Log](rawlogs/diverse-pending-work.log)                                                                    |
| Authority                                     | Raw writes refused and lethal Flare applies once.                                                                                            | A new caller-chosen Spark ID still enables repeat damage. [Log](rawlogs/ordered-hit-authority.log)               |

The four composition logs match the [`f8d7ddb9e9` run](../README.md) byte for
byte. Their deltas are zero new sets, zero additional nesting depth, and
zero closed failures. Ordered-hit retains 45 verified offer/consequence
sets and 19 nested runs. The first fixture mismatch is still Spark
admission with zero answers. Restoration and an author-facing rename
leave 14 HP where the model expects 18. All runners exit zero because
this failure is recognized. There were no unexpected failures.
[Runner exits](exitcodes.txt) · [ARM dispatch](composition-dispatch.log)

The before and after source manifests matched byte for byte across 6,680
tracked source files. Both uncompressed files had SHA-256
`5c1ed5dd66b51acbd8c5816e6bebc0a3c4efeec3d212c3ae77773ad11e584740`.
One compressed copy preserves their contents.
[Manifest](source-manifest.json.gz) · [Before](status-before.txt) · [After](status-after.txt)

Reproduce on the recorded revision in a clean checkout. The second
invocation takes the broad lock inside its existing wrapper.

```sh
/workspace/.bedr-offload/offload --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-mbt-lock.sh env CI=1 NO_COLOR=1 \
    QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 \
    pnpm --dir packages/battle-runtime exec vitest run \
      src/tactical-shift-core-return.mbt.test.ts --bail 1
'
/workspace/.bedr-offload/offload --pull --node 24 bash \
  docs/design/battle-execution/experiments/unified-series-final/run.sh
```

This receipt covers the stated Runtime and fixture comparisons. The
production switch remains open.

## Full Runtime and MCP qualification

On exact `1060c7d88c958a893cdf0d9f97eb68177c01c4d5`, ARM passes full Runtime and MCP types, the codec, 253 Runtime cases in fourteen files and six public games in two files. Exit zero after 606 seconds includes setup and lock waiting. [Raw log](runtime-mcp-types-public-arm.log).

Runtime selects the previous thirteen-file 207-case receipt plus all 46 Cloudkill turn-boundary cases. MCP selects `tactical-shift-return-public.test.ts` (four games) and `two-core-rays-public.test.ts` (two). Both use one worker and the normal broad lock inside offload. These are case counts, not distinct mechanics. All six games reach End Battle; reconstruction remains in the same process. Cold two-wait recovery, regeneration and production qualification are separate gates.
