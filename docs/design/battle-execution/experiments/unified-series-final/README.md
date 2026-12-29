# Final composition replay

All four runners execute on `f8d7ddb9e9ef01cd0615c5aa35cfa74624bd8e3a`, containing the integrated common observer, Tactical return, generated certificate, public reply fix and lawful Fighter fixture. The dedicated ARM server uses Node 24.22.3 for both Node and pnpm execution. [Commands](run.sh), [versions](f8d7ddb9e9/versions.txt), [revision](f8d7ddb9e9/revision.txt), [exit codes](f8d7ddb9e9/exitcodes.txt) and raw logs are preserved. Source snapshots before and after are identical; the tracked worktree diff is empty.

| Runner                                                            | Result                                                            | Scope                                                                                                                               |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [Seed 1349, 512 draws](f8d7ddb9e9/rawlogs/composition-series.log) | Ordered-hit 488/488; primitives 65/66 with one recognized failure | 32/32 ordered-hit configured sets and 5/6 primitive sets pass every checked variant. The fixed deck adds 42 executions.             |
| [Pressure](f8d7ddb9e9/rawlogs/ordered-hit-pressure.log)           | 11,160 executions, 133 dialogues, 24 used-behavior sets           | All six lawful melee orders at two registrations; five invalid orders rejected. Includes 720 Ray/Rebuke executions.                 |
| [Curated boundaries](f8d7ddb9e9/rawlogs/diverse-pending-work.log) | 41/41                                                             | Nine explicit variants plus 32 weighted repeats across four curated scenes; two use shared ordered-hit, two use fixture primitives. |
| [Authority](f8d7ddb9e9/rawlogs/ordered-hit-authority.log)         | Existing guard checks complete                                    | The renamed Spark still harms the target twice. This is an open fixture failure, not a native Runtime exploit.                      |

Compared with the last qualified `82295074d7` series, there are zero new mechanic sets, zero additional nesting depth and no additional closed fixture failures. Ordered-hit retains 45 verified offer/consequence sets and 19 nested runs; depth remains two. Primitive verification retains five sets. Do not add these incompatible figures to pressure's 24 sets or the four curated scenes. The value of this repeat is the single integrated revision after the Runtime, descriptor, certificate and public-fact repairs, under the pinned Node 24 toolchain.

The only recognized failure is the zero-answer Spark admission case: JSON restore and author-facing renaming produce 14 HP instead of 18. The runner recognizes it and exits zero; that does not make all 554 executions green. Runtime admission and broader publication coverage are separate gates. Two earlier shell setup attempts on `cde0317b47` executed zero runners and are recorded separately. No production default or family migration changes.

Reproduce from a clean isolated checkout on the dedicated server:

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash docs/design/battle-execution/experiments/unified-series-final/run.sh
```

The equal source hash maps are archived as explicit `sha256`/`path` records. This representation preserves every original value while avoiding a false secret-scan match between source filenames and their checksums. The producer received the same output-format adjustment after the qualified run; runner commands and business source remain unchanged.
