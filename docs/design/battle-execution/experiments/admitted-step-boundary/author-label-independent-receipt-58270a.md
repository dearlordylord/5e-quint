# Independent author-label collision diagnostic

Frozen revision: `58270a493f7a5532a1b56dc94aeedc9720652b04` (`research/1349-core-admission-minimal`), detached worktree `/tmp/1349-author-label-independent`. Business code unchanged. One run, no MCP or MBT run.

Server `bedr-offload-1`, `aarch64`, Node `v24.22.3`, pnpm `10.29.3`; remote command acquired the normal broad resource lock. Command from that worktree:

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'set -e; hostname; uname -m; node --version; pnpm --version; pnpm exec node --version; git rev-parse HEAD; git status --short; . scripts/resource-lock-owner.sh; with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/admitted-step-boundary/author-label-collision.ts'
```

Exit 0 means all diagnostic assertions observed their expected failures; it does not mean a fix. First divergence: after initial Spark reduces 22 to 18 HP, serializing its world and applying renamed Spark to that restored world reduces HP again to 14, rather than preserving 18 for a repeated effect. A fresh run with the original Spark label throws `Repeated damage: Spark`. The existing fixture API does not distinguish a repeat from a new invocation; this exposes a missing contract, not a demonstrated Runtime security defect.

The separate `resolveAttack` fixture for Ray reaches both questions (`Spark attack`, `Spark damage Cold`) but applying damage with the reused label throws `Repeated damage: Spark`. With a distinct label Ray hits (16 vs AC 15) and reduces 18 to 14 HP. These are Core fixture observations; this does not establish a legally admitted Ready/Action Runtime step, a Runtime restore, or MCP behavior. The JSON reload here restores a fixture World, not a Runtime session. The log is `/tmp/1349-author-label-independent-run.log`.
