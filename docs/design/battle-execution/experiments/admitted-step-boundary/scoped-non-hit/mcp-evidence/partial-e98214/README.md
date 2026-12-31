# Partial public MCP run on e98214

This archive records one public SQLite run at clean source `e982149d4dc219180d16dfa4ff57f4034a3e29ad`, tree `3640a95885b14408975e16abd6edb40cac0faa63`. The before and after receipts retain the same commit and tree. It is a partial run that stops at the first declined response; it does not demonstrate a completed Move, Ray, or turn.

## Checks before the scenario

The continuation codec comparison passed, and `pnpm --filter @dnd/mcp typecheck` exited 0. The metadata records Node `v24.22.3`, pnpm `10.29.3`, and Linux `aarch64`. The archived command, raw log, and exit are under [checks](checks/inner/).

## First public decline stopped

The scenario applied the crossing's four Spike damage: the target spent four Temporary HP and stayed at 22 HP. The Core receipt was four damage and zero HP loss without Hit. SQLite retained the selected implementation ID. Reopening without its dependency refused; reopening with fresh matching services ran the real callee and preserved the stored record and public frontier.

The first response tried a decline without a valid subject. The public fill decoder returned `INVALID_ARGUMENTS` at the subject. The scenario therefore did not reach a second crossing, B, Ray, End Turn, or End Battle. The SQLite test command and result are retained in the [raw run log](checks/inner/regular-sqlite.log), with the compact source [archive](checks/archive.tar.gz), [remote wrapper](checks/remote.sh), [dispatch log](checks/dispatch.log), and [client exit](checks/client.exit).

The original receipt includes a later static suggestion for using public data to submit the decline. That suggestion has no executable result here; this archive does not claim a subject fix or completed path.

The unmodified original [receipt](original-receipt.md), expanded metadata, commands, phase exits, and raw codec/type and SQLite logs are kept with the archive. The SQLite log is preserved as produced, including its long diagnostic line; no separate descriptor artifact is included. `SHA256SUMS` covers every other file in this folder.
