---
status: accepted
---

# Hosted Play Sessions belong to authenticated principals

Catalog browsing is anonymous. Hosted stateful calls use standard MCP OAuth,
and a Saved Play Session belongs to one authenticated principal from creation.
Its handle identifies a workflow; OAuth authenticates the principal. The
application authorizes that principal against its owned record on each operation
and lets the owner explicitly choose a session
to resume. One application-owned recoverable record survives reconnects and
restarts. Local stdio sessions remain in their server process.

The earlier guest-grant design put bearer secrets in model-visible tool results
and arguments, which conflicted with public review. A private authorization vault
provisioned through OAuth preserves low-friction access without exposing those
credentials in tool exchanges. Conversation IDs, transport IDs, and session
handles cannot replace authentication.

The application returns one unavailable outcome for an absent session rather
than maintaining a tombstone registry to distinguish every disappearance. The
[session policy](../../packages/mcp/src/public-play-session-policy.json) owns
current retention limits. The [publisher disclosure](../../packages/mcp/src/public-publisher-site.ts)
distinguishes deletion from active storage and operator-held offline backups.
