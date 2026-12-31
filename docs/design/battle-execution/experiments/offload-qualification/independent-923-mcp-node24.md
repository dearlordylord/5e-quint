# Independent MCP server receipt

Source: detached clean `/tmp/dnd-1349-trip-ray-mcp-independent`, HEAD `923679023b9628290918b7a2cf984828f6f07fb4`; clean after execution. Offload submitted a source snapshot; the remote command printed that same HEAD and an empty `git status --short`. No separate snapshot hash was recorded.

Server: `bedr-offload-1`, `aarch64`, Node `v24.22.3`, pnpm `10.29.3`; `pnpm exec node --version` also reported `v24.22.3`. The lock was acquired inside the remote command. Exact invocation from the checkout:

```sh
/workspace/.bedr-offload/offload --node 24 bash -c 'hostname; uname -m; node --version; pnpm --version; pnpm exec node --version; git rev-parse HEAD; git status --short; . scripts/resource-lock-owner.sh; with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --filter @dnd/mcp exec vitest run src/selected-ray-public-admission.test.ts src/suspended-grease-shield-play.test.ts src/trip-ray-rebuke-public.test.ts --maxWorkers=1 --bail=1 --reporter=verbose' > /tmp/1349-923-server-mcp.log 2>&1
```

Exit 0; 3 files passed, 22 tests passed, 0 skipped. Ready Ray: 10, including both cold cases. Trip/Ray/Rebuke: 4, including regular and ChatGPT ordinary and regular temporary HP 10 and 18. Suspended Grease/Shield: 8, four per surface, including free Grease. No test deadline was raised, and no retry was run.

Cold evidence: regular producer PID 54816 received SIGKILL, consumer PID 58636 retained revision 10; ChatGPT producer PID 63211 received SIGKILL, consumer PID 66925 retained revision 11. These tests exercise reopening the persisted SQLite state in a new process.

Raw log: `/tmp/1349-923-server-mcp.log`. Prior local cold timeouts remain unexplained; this passing server run does not establish their cause or authorize a production cutover.
