# Final quality batch on eb1351d274

The batch ran on exact `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`, tree `df708aa7badfe2e6c1c61d5ee66100bda201f9cd`, with Node 24.22.3 and pnpm 10.29.3 on aarch64. The integrated snapshot `c202ce02f3cd0c9144c575436653bd9daa169166` has identical `packages/`, `scripts/`, and complexity baseline content. The recorded checkout was clean before and after the batch. [ARM log](arm.log) · [Baseline and checker comparison](baseline-parents.txt)

| Check                 | Result                                                                                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cyclomatic complexity | Exit 0 against the exact baseline of 447 existing exceptions across 198 files. The classic complexity threshold is 8.                                                                           |
| Circular dependencies | Exit 0 with zero cycles in each of the 11 checked projects.                                                                                                                                     |
| Test table facts      | Exit 0 with zero new facts flagged and 10 existing refused-fact exceptions.                                                                                                                     |
| Authored ID dispatch  | Read-only check exited 0. It checked 1,420 source files, 291 decoded Surface spell records, 1,019 exercised collision exemptions, and certificates for 2,011 exact sites and 2,185 occurrences. |

Both merge parents carried 448 complexity exceptions across 199 files. The comparison verified that every surviving entry is equal to or lower than its value in each parent.

| Parent                     | Exact baseline differences in the candidate                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Upstream `822b65e5d7`      | `resumeInterruptedProcedure` reduces from 14 to 12 and the entry for `resolveInterruptLifecycleDecision` at 13 is removed. |
| Qualification `1535726f2a` | The entry for `applyBattleMovement` at 10 is removed and `resolveChainedSpellAttackDamageAct` reduces from 59 to 58.       |

Reproduce from a clean checkout of the candidate. Each check acquires the normal broad lock on the ARM host. The sequence ends on the first failed check.

```bash
set -o pipefail
test "$(git rev-parse HEAD)" = eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe && test -z "$(git status --short)" || exit $?
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -u
  git show -s --format="%H %P %T" HEAD &&
  node --version && pnpm --version && uname -m &&
  test -z "$(git status --short)" &&
  . scripts/resource-lock-owner.sh || exit $?
  run_quality_check() {
    quality_check=$1
    shift
    with_resource_lock_owner scripts/with-resource-lock.sh broad "$@"
    quality_exit=$?
    printf "\n%s exit=%s\n" "$quality_check" "$quality_exit"
    return "$quality_exit"
  }
  run_quality_check complexity pnpm check:complexity &&
  run_quality_check circular pnpm circular &&
  run_quality_check table_facts pnpm check:test-table-facts &&
  run_quality_check authored_id pnpm check:authored-id-dispatch &&
  test -z "$(git status --short)" &&
  printf "worktree clean before and after\n"
'
```
