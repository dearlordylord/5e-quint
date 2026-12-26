# Platform verification adapter

Owning pnpm scripts call `verification-platform.sh`. On Linux it runs the command;
on macOS it requires Docker and verifies an isolated Linux snapshot. Container
outputs are evidence, not a replacement for generated files in the host checkout.

Each macOS job reports its `.audit/linux-verification/<job>/` directory with
logs and any available outputs and receipts. Startup failures or exit 137 can
leave only partial evidence. Inspect the result for the exact
snapshot and command before reusing it. The [adapter](run.mjs) and
[tests](runner.test.mjs) own current budgets and signal handling.

The containers share the queue and the memory budget of the
[resource wrapper](../with-resource-lock.sh) through the Git common directory.
The budget is three quarters of the container's memory limit, not of the
machine's memory. As in CI, one container runs at a time by default. The
variables that change this are passed on. Each container has a private worktree
queue, because it works on its own snapshot.

The older lock names keep worktrees on older revisions apart from commands with
a queue. Removing one can let an older checkout run beside them.
