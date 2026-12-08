# Historical offline conversion

[Preparation CLI and source checks](prepare.mjs), [transaction and measurement
output](convert.mjs), [host adapter](stop-and-convert.sh), [MCP fixture
builder](test-support/build-mcp-fixture.mjs), and [historical 4→5 qualification
fixture](../../../packages/mcp/test-support/verify-play-session-migration.mjs).
Current-format conversion and recovery decisions belong to the
[production runbook](../README.md#rollback).

Preparation needs an isolated platform-local checkout with frozen dependencies;
see [shared-checkout guidance](../../../scripts/distribution/README.md#shared-hostcontainer-checkouts).
The state mount must be exclusive to the deployment. Stop independently managed
host writers; the Docker adapter cannot discover them.

Keep offline backups, reports and results in operator-only storage. The operator
owns their retention and manual removal, separately from active-session deletion,
expiry and the data-handling attestation. Offline copies have no automatic expiry.

`inTransactionObservedMax` reports sampled per-file maxima, which may occur at
different times; it is neither an OS peak nor a simultaneous total footprint.
