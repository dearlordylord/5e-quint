# Catch-up candidate and overlap tests

Candidate `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`, tree `df708aa7badfe2e6c1c61d5ee66100bda201f9cd`. Parents `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82` and `822b65e5d7f3d407da07ce1b04589af0aa1dac74`. The [audit](../README.md) records the four conflicts on these frozen inputs and the shared rules touched by automatic merges.

The source resolution retained both import groups in `spells-resolve-release.ts`. Its diff from that file in the provisional merge tree removes only the conflict marker lines and yields blob `bc33b337a1ac9e84af84cb58873158eb009803e6`. Source and generated outputs were independently identifiable in the candidate.

## Writers

The temporary writer input tree was `6985b696219e0d9cf166a02bcbd4c276a3948e2b`. The three conflicted generated files used byte-identical 822 blobs as temporary, parseable working inputs while their index stages stayed unmerged. Under the normal ARM broad lock, the existing writers ran in order:

1. `pnpm --filter @dnd/mcp generate:continuation-codec`
2. `pnpm generate:opaque-oracle-schemas`
3. `pnpm check:authored-id-dispatch --write`

The run exited zero on aarch64 with Node 24.22.3 and pnpm 10.29.3. The writers changed exactly the three conflicted artifacts relative to their temporary inputs. The continuation graph has 13,778 descriptors and 65 refinements. In the Oracle trace schema the generated `BattleFill` matches the upstream input and `BattleMechanicalOrdinaryHole` differs from both parents. The authored certificate writer reports 2,011 sites and 2,185 occurrences. Compared to 822, it emitted 15 added and 12 removed exact records. [Writer log](targeted-writers-arm.log) · [Writer file delta](writer-diff.txt)

The four resolved paths pass `git diff --check`. The first-parent whole-merge check reports 139 trailing-tab lines in the imported `formal/lean-battle-core/tools/port/census.tsv`, whose content is byte-for-byte the upstream blob. The upstream-parent whole-merge check reports patch context spaces in the prior Ready Shield witness archive.

## Executed overlap

On the exact candidate SHA, ARM passed 143 cases across seven Runtime files, with `--maxWorkers=1 --bail 1` under the normal broad lock. [Runtime log](overlap-runtime-arm.log)

| Test file                                  | Passed |
| ------------------------------------------ | -----: |
| `tactical-shift-core-return.test.ts`       |     23 |
| `ready-defense-two-responders.test.ts`     |      1 |
| `battle-runtime-deflect-attacks.test.ts`   |     12 |
| `total-cover-refusals.test.ts`             |     11 |
| `dragonborn-breath-weapon-runtime.test.ts` |     13 |
| `unit-profile-admission-blink.test.ts`     |     55 |
| `unit-profile-admission-levitate.test.ts`  |     28 |

The agreed expanded Runtime selection has the previous 24 files and five upstream focused files. Its [29 unique file paths](runtime-union-files.txt) include the native Touch handoff, ordinary Deflect redirect, the Ready pre-spend refusal, Cloudkill movement, Total Cover, ranged close combat, Dragonborn damage, Blink and Levitate. The seven-file run above and the targeted writers qualify only the stated evidence. Full regeneration stability, independent review, and the same-SHA external gates have distinct receipts.

## Combined focused Runtime qualification

A single ARM run on exact `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe` passed 466 Vitest cases in 29 unique files and exited zero. Five upstream files account for 118 of those cases: ranged close combat 11, Dragonborn damage 13, Total Cover 11, Blink 55 and Levitate 28. The remaining 348 cases are the focused selection already run on 153. Node 24.22.3 and pnpm 10.29.3 ran on aarch64. [Complete raw log](runtime-union-arm.log) · [Exact file list](runtime-union-files.txt)

Use a copy of the recorded file list as `runtime_fixture_list` in a clean checkout of the candidate:

```sh
mapfile -t ready_suite_files < "$runtime_fixture_list"
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  git show -s --format="%H %P %T" HEAD &&
  node --version && pnpm --version && uname -m &&
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad \
    pnpm --dir packages/battle-runtime exec vitest run --maxWorkers=1 --bail 1 "$@"
' bash "${ready_suite_files[@]}"
```
