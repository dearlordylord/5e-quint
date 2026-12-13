# `@dnd/opaque-oracle`

[Cleanroom role and discrepancy ownership](../../docs/cleanroom/CONTEXT.md)

[Case/Trace types](src/oracle-case-trace-schema.ts) ·
[Publication schemas](publication/) · [Executable](src/oracle-bootstrap.ts) ·
[Corpus CLI](scripts/oracle-evaluation-cli.ts) · [Commands](package.json)

The published Draft 2020-12 schemas describe parsed document shapes. Duplicate
member detection runs on raw JSON before parsing; semantic admission checks
ownership and checkpoint/frontier correlations. Independent consumers need those
stages to reproduce the full intake boundary, because schema validation alone
cannot observe duplicate raw member names.
