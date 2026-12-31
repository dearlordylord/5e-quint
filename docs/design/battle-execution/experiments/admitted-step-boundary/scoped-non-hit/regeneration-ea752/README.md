# First full regeneration on EA

The one remote run used clean EA source `ea752a66a032222a7a936dbad6a57d1a1997d6a2`, tree `5e5992d0dd14e3eac893c5b91766d28e6c23392a`. The exact executed runner is [preserved here](raw/remote-runner.sh). `pnpm regenerate` exited 0; its log ends with all generators completed. The automatic postflight, result and remote dispatch exits were also 0.

The server before and after receipts report the same source SHA and tree. Both statuses are clean, the tracked source hash manifests are byte-identical, and the tracked and staged diffs are empty. This run produced no tracked generated changes. The [server archive](raw/first-regeneration.tar.gz), [generator exit](raw/generator.exit), [postflight exit](raw/postflight.exit), [result exit](raw/result.exit), and [remote dispatch exit](raw/remote-dispatch.exit) are preserved. The archive SHA-256 is `52c386c48755dc9294e95a193ef9b5e3e5502bd17e052396a6700281ab991a63`; its internal checksums passed. The executed [runner](raw/remote-runner.sh) has SHA-256 `dc8dcfaaea78a568b64b55ce8fd54a44332874fce3837b49a96ec51b456bb79e`.

## The client pulled an older result

The local offload client [exited 255](raw/offload-client.exit) with `client_loop: send disconnect: Broken pipe`, then reported that it brought files back. The saved proof identifies the applied output as `983c08457a1797e3b7c78e488cb985abfb6be188`, with a parent from b2ac dated 19:39 UTC, before EA's 20:37 UTC commit. The [pulled status](pull/status.txt) shows five handwritten MCP files modified, the public test file deleted, and two generated files changed. The full patch is gzip-compressed without changing its bytes. The [independent review](raw/independent-review.md) allows the byte-stable server result and distinguishes this stale local pull; the evidence identifies the old output but does not establish the general reason the shared helper selected it.

The server manifests show that the handwritten files stayed unchanged during `pnpm regenerate`. The first observed loss was after `--pull` applied the stale output. The EA checkout has since been restored clean at the same SHA and tree; [the recorded status](pull/restored-source-status.txt) shows that state. The saved pull proof preserves the exact patch and status without applying it again.

No second regeneration, offload or resync was run. `SHA256SUMS` covers every other file in this folder.
