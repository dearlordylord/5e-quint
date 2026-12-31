# Twice byte-stable full regeneration on eb1351d274

Both runs used the dedicated 16-core ARM server, Node 24.22.3 and pnpm 10.29.3. Each started from clean source `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`, tree `df708aa7badfe2e6c1c61d5ee66100bda201f9cd`, in the isolated checkout `/tmp/dnd-1349-regen-eb135-luna`.

Run one completed all fourteen writers with exit 0 in 547 seconds. Run two completed all fourteen with exit 0 in 519 seconds. The fifteen `[regenerate]` log entries include fourteen writers and the completion message. Neither run changed tracked or untracked files; the before/after status and diff commands print no paths. The raw commands print HEAD and tree only before regeneration, then status and diff after it. The operator checked local HEAD/tree and status immediately after the second pull, but did not check locally after the first pull. That immediate local output was not separately archived. A [later post-pull check](later-postpull-check.txt) confirms the unchanged clean checkout at 14:37:45 UTC; it is not a reconstructed first-run check. No independent after-run byte manifest was retained. These durations describe complete offload commands, not generator-only benchmarks.

Exact command, repeated sequentially from that checkout:

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'set -u; git rev-parse HEAD; git rev-parse HEAD^{tree}; git status --porcelain; node --version; pnpm --version; uname -m; run_status=0; pnpm regenerate || run_status=$?; git status --porcelain; git diff --name-only; exit "$run_status"' .
```

`pnpm regenerate` acquires its own normal broad workspace lock on the server. No outer lock or budget override was used. The final dot supplies bash's command name. The logs preserve both complete writer runs and returned exit codes. The [independent receipt check](independent-receipt-check.md) distinguishes raw-log evidence from the operator’s recorded provenance.

This qualifies regeneration of the fresh-master research baseline. It does not qualify the later ordinary Move candidate or authorize a production switch. The earlier a874 certificate-changing run retains its own separate provenance.
