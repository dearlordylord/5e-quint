# Unified #1349 Quint MBT qualification

Await the exact next commit after MCP's first positive result. Run all 54
trace/replay cases in a new detached, clean worktree at that single commit.
Prior receipts are a manifest and count check. They contribute no passes
to the new result. This plan creates no freeze or worktree.

## Manifest

| Phase                      | Runtime MBT files under packages/battle-runtime/src                                                                                                                                          | Cases |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----: |
| Historical movement, first | rule-core-movement.mbt.test.ts                                                                                                                                                               |     1 |
| Historical remainder       | cunning-strike-source-pools.mbt.test.ts (4), suspended-grease-shield.mbt.test.ts (6), touch-ray-touch.mbt.test.ts (24), trip-ray-rebuke.mbt.test.ts (3), rule-core-reactions.mbt.test.ts (1) |    38 |
| Current                    | tactical-shift-core-return.mbt.test.ts (8), touch-ready-ray-shield.mbt.test.ts (1)                                                                                                           |     9 |
| Movement                   | ordinary-move-spike-ray.mbt.test.ts (2), movement-return-order.mbt.test.ts (2), ready-movement-unopposed.mbt.test.ts (1)                                                                     |     5 |
| Scoped non-hit             | scoped-nonhit-move.mbt.test.ts (1)                                                                                                                                                           |     1 |

The 0eb reach files contain these 53 existing rows, 39 historical, 9 current,
5 movement. Their reached actions are nonempty valid subsets of their driver
declarations. The standalone model and its Runtime driver appear at b2ac.
The scoped non-hit case must reach init and all 16 semantic transitions in
order, from cast Spike to the mover's actual End Turn. It verifies that the
first Move offers Ready on 4 damage and zero ordinary HP loss, declining
retains Ready, the fresh Move consumes 4 ordinary HP, selected Core Ray
resolves, and End Turn hands control to the Druid. Restore and duplicate
refusal remain Runtime protocol assertions around the modeled decline.

[Baseline command script](/tmp/1349-0eb-mbt.remote.sh) ·
[Prior receipts](/workspace/typescript/dnd/docs/design/battle-execution/experiments/offload-qualification/0ebf0f4875/README.md)

## After the commit is supplied

1. Inspect the candidate diff for the 12 drivers and their Quint models, the
   shared MBT runner, and the lock wrapper. Confirm that the new model
   resolves from the new driver and check for edits that reduce replay
   depth or bypass production entry points. A changed manifest warrants
   a review decision before running.
2. From the main repository, create a new detached worktree for the supplied
   40-character commit under a unique /tmp/1349-next-unified-mbt-… path.
   Check exact HEAD, tree ID and clean status. Use the authorized offload
   host from that isolated worktree.
3. Dispatch the runner once with a unique run ID. Save client output and
   exit locally. The runner holds the normal MBT lock on the execution host.
   It uses Node 24, Rust, seed 1349, one sample and one trace per case,
   without an MBT step override. It preserves the prior command order and
   strict Vitest flags, then runs the new scoped case. It stops at the first
   failing phase.

[Prepared remote runner](/tmp/1349-next-unified-mbt.remote.sh)

```sh
# With frozen_sha, unique_run_id and local_evidence supplied, in the detached worktree.
mkdir -p "$local_evidence"
rc=0
/workspace/.bedr-offload/offload --node 24 bash -c \
  "$(cat /tmp/1349-next-unified-mbt.remote.sh)" runner "$frozen_sha" "$unique_run_id" \
  > "$local_evidence/offload-client.log" 2>&1 || rc=$?
printf '%s\n' "$rc" > "$local_evidence/offload-client.exit"
```

4. Retrieve the existing archive and dispatch exit immediately from
   /srv/logs/1349-next-unified-mbt-<SHA>-<run-id>.tar.gz and …dispatch.exit,
   using the same authorized offload SSH identity and pinned known-hosts
   file. If SSH exits 255, read the durable directory and logs instead
   of dispatching again. If it is still running, wait for the same job.
   Unrun phases remain unqualified.
5. Verify the extracted archive with `sha256sum -c SHA256SUMS`. Retain
   commit/tree/clean status before and after, metadata, exact command and
   process exit for each phase, Vitest's per-case status, and native MBT
   reach per replay. Exit codes belong to the Vitest processes. Each trace
   is supported by its reach receipt and the file's matching case count.
   Overall success requires exit 0 and all 54 validated rows on the same
   source. Report 54 replay cases. These counts describe the executed routes.

Preparation checks only. Shell syntax was checked with `bash -n`, historical
JSONL rows were inspected, and the installed Vitest CLI source confirms
per-reporter output syntax. The runner and test suites have not been executed.
