# #1349. Tracked-artifact regeneration after fixture classification

Clean isolated checkout `/workspace/typescript/dnd-1349-regenerate-1060`, branch `exp/1349-regenerate-1060`, fast-forwarded to `2a6f44f473e2762cdbed454a0472c3e35c85edf0` from `1060c7d88c958a893cdf0d9f97eb68177c01c4d5`. The base failure and fixture classification are recorded in `1349-regenerate-1060c7d88c-evidence.md` and `1349-srd-alias-fixture-role-sol-1060.md` alongside this file.

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm check:authored-id-dispatch && pnpm regenerate'
```

The targeted check takes the existing broad lock on ARM. Its successful exit is required before the full regeneration command takes its own broad lock. The ARM host reports aarch64, Node v24.22.3 and pnpm 10.29.3. Combined log `1349-regenerate-2a6f44f473-arm.log`.

## First complete run

Exit `0` after 573 seconds of ARM execution, with `--pull` completed. The targeted guard passed, then all 14 tracked writers completed, including the authored-id certificate writer. Both invocations reported 2,009 reviewed execution collision sites and 2,183 occurrences, 1,416 checked source files and eight allowlisted files. The portable Surface cases passed with their existing independent pins.

The worktree stayed clean after pull. `git diff --check`, `git diff --stat`, and `git diff --name-status` were empty. The frozen input and pulled output have the identical Git tree `621715c25501abe6edd0b337d547607ae1581015`. The pulled output commit is `fb4dd1b46727b27569e01699f3029bc587880741` on `refs/offload-out/_workspace_typescript_dnd_1349_regenerate_1060`. No generated delta or certificate edit requires a commit. This is one complete run, pending independent adjudication before the second byte-stability run.

## Independent review and second run

The read-only reviewer confirmed the clean pull, all 14 stages, exit 0 and identical input/output tree. See `1349-regenerate-2a6-zero-diff-independent.md` alongside these receipts. The first offload snapshot was preserved before the second offload could update its shared output ref.

```bash
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && node --version && pnpm --version && uname -m && pnpm regenerate'
```

The second run used the same frozen `2a6f44f473e2762cdbed454a0472c3e35c85edf0`. All 14 tracked writers completed and pull finished, exit `0` after 514 seconds of ARM execution. Log `1349-regenerate-2a6f44f473-second-arm.log`.

| Snapshot          | Commit                                     | Preserved local ref          |
| ----------------- | ------------------------------------------ | ---------------------------- |
| Input             | `2a6f44f473e2762cdbed454a0472c3e35c85edf0` | `exp/1349-regenerate-1060`   |
| First ARM output  | `fb4dd1b46727b27569e01699f3029bc587880741` | `refs/1349/regen-2a6-first`  |
| Second ARM output | `191164fdfb55ae30aa169bc40cd858529b6644d9` | `refs/1349/regen-2a6-second` |

All three resolve to Git tree `621715c25501abe6edd0b337d547607ae1581015` with 11,754 tracked paths. `git diff --exit-code` between the first and second output and between the input and second output both passed, and the checkout stayed clean. This establishes byte stability for the tracked output at `2a6f44f473`, prior to the later cold-two-wait qualification changes.

## Full MCP typecheck

```bash
/workspace/.bedr-offload/offload --node 24 bash -c 'git rev-parse HEAD && node --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/mcp typecheck'
```

Full MCP typecheck exited `0` after 122 seconds on ARM at `2a6f44f473`. The package command checked the continuation codec (13,752 descriptors, 65 refinements), followed by `tsc --noEmit --singleThreaded`. The project's `**/*.ts` include covers the renamed `.test-support.ts` template. Log `1349-regenerate-2a6f44f473-mcp-types-arm.log`. The checkout stayed clean. No generated or source edits were committed in this worktree.
