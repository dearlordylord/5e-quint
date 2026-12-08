# Platform verification adapter

Owning pnpm scripts call `verification-platform.sh`. On Linux it runs the command;
on macOS it requires Docker and verifies an isolated Linux snapshot. Container
outputs are evidence, not a replacement for generated files in the host checkout.

Each macOS job reports its `.audit/linux-verification/<job>/` directory with
logs and any available outputs and receipts. Startup failures or exit 137 can
leave only partial evidence. Inspect the result for the exact
snapshot and command before reusing it. The [adapter](run.mjs) and
[tests](runner.test.mjs) own current budgets and signal handling.

Cross-revision lock aliases keep older worktrees in the same admission queue.
Removing an alias can let an older checkout run a second broad job. The
[resource wrapper](../with-resource-lock.sh) owns that coordination.
