# Stable regeneration on the repaired model source

The first full regeneration passes on `3be48e97026a238354890e0de29fb355a39c3d24`, tree `9a912220afafe93b2064ebfdfce61892e3bfe47f`. [The log](first.log) reaches all generators completed and [the result](first-result.txt) records exit 0. [The fourteen stages](first-stages.txt), [metadata](first-metadata.txt), empty working and staged patches, and empty status file are retained. The source revision and tracked bytes are unchanged. This ran under `pnpm regenerate`'s own normal local resource lock, Linux aarch64, Node 24.20.0 and pnpm 10.29.3. No outer lock, offload or budget change was used.

[The runner](run-two.sh) starts the second complete run only if the first passes with a clean checkout on the same SHA. The second run is in progress. One completed byte-stable run does not complete the two-run gate, nor the separate public MCP qualification.
