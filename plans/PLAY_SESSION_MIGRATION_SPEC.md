# Play Session migration acceptance

[Old saves](../CONTRIBUTING.md#old-saves) never block a product change or
require compatibility or migration code in a PR. The acceptance below concerns
release-specific offline conversion under the [production runbook](../operations/public-mcp/README.md#rollback).
That runbook governs deployed player data and authorization to delete saves.

Accepted contract for [#610](https://github.com/dearlordylord/5e-quint/issues/610).
Current-format offline conversion remains unqualified. Existing persistence is
owned by [MCP](../packages/mcp/README.md); operational repair/rollback decisions
belong to the [production runbook](../operations/public-mcp/README.md#rollback).
The [historical fixture](../packages/mcp/test-support/verify-play-session-migration.mjs)
qualifies only its original 4→5 conversion, not the current format-1 target.

Remaining release-specific acceptance:

- Through the existing MCP/SQLite recovery seam, save with the exact source
  release, stop the application, invoke the real offline converter, reopen the
  target and continue. Preserve characters, spent resources, active battle point,
  accepted inputs, reactions/interrupts, ownership, random-source state and
  cancellation protections, including continuation through damage frontiers.
  Procedure requests remain derived. Replay available
  histories with original recorded rolls; missing historical truth remains an
  investigation, not a promise of recovery.
- Close admission, finish in-flight work, stop every writer, convert and validate
  all saves, then reopen the latest runtime. A deployment lock alone does not
  stop writers. No request-time migration, old-behavior battle completion,
  historical serving/command-admission branches, zero-downtime expand-contract
  deployment, dual writes or compatibility readers. Removing compatibility-only tests does not authorize deleting saves
  or current safeguards. Materialize initial continuations with the proven source
  implementation before retiring command reconstruction; keep that tooling
  outside serving code. Conversion failure must leave readiness closed.
- Measure complete restorable encoding and deployment disk usage, including
  history, temporary files, SQLite WAL/SHM/journal, backups and bundles, before
  choosing a storage budget. Keep one current continuation and shared catalog
  references; avoid unbounded copies. A format number, successful replay or
  sampled projection is not a universal semantic or storage-budget proof.
- Stop on missing information or ambiguous semantics. AI may propose concrete
  repairs; the operator approves them. Recovery and rollback remain ad hoc;
  do not automatically restore an older database over subsequent player progress.
  No generic
  migration service, player migration-choice workflow, semantic-diff framework
  or new broad verification program is requested.

SRD5.2.1 remains the rules authority. Existing acceptance gates and the accepted
continuation/derived-request ownership contracts remain in force. Separately
deferred [dice recovery #612](https://github.com/dearlordylord/5e-quint/issues/612)
remains open. This contract authorizes neither publication, Skill/listing changes,
npm release, deployment nor rules outside that authority.
