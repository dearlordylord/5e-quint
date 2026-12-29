# First regular MCP scenario at e982149d4dc219180d16dfa4ff57f4034a3e29ad

The clean reviewed source ran on Node 24 through the server broad lock. Codec comparison and full MCP TypeScript both passed (phase exit 0).

The only scenario ran and stopped at the first response on a fresh regular MCP client (phase and script exit 1). Before that response, the public crossing consumed 4 Temporary HP while leaving 22 HP, the actual Core receipt was 4 damage and 0 HP loss without Hit, SQLite retained the selected ID, opening without that dependency refused, and reopening with fresh matching services ran the real callee, preserving the stored record and public frontier.

The fresh Table had no cached regular Move subject. The exposed interrupt frontier had no replaySubject and matched the saved one. The decline used no valid subject and the public fill decoder returned INVALID_ARGUMENTS at subject. The test sent no second crossing, Ray, End Turn or End Battle after the refusal.

A fixture can retain the Move subject from the public discovery before taking the action and reuse it with the restored offered decision hole. No product change or new public input is required by that proposal.

Server archive /srv/logs/1349-scoped-nonhit-mcp-e98214-checks.tar.gz, local e98214.checks.tar.gz, SHA-256 57e3595e82fc3f0f5ef38b8e3c3883f2bbffae48d15f78bc55d6093ef320c0f5.

Frozen tree 3640a95885b14408975e16abd6edb40cac0faa63. Server Node v24.22.3, pnpm 10.29.3, Linux 6.1.0-59-arm64 aarch64. Raw phase exits mcp-typecheck=0, regular-sqlite=1, script=1.

Static follow-up found a narrower fresh-client path using public data alone. The restored decision exposes the offered nested Ray subject. The regular fill API compares that valid subject to the retained pending subject before checking the decision fill and returns BATTLE_FILL_SUBJECT_MISMATCH with pendingSubject. The proposed fixture uses that returned Move subject and the restored hole to submit the actual decline. No previous client state is used. This follow-up requires an executable run to demonstrate the boundary.
