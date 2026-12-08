---
status: accepted
---

# Public MCP uses a provider-neutral Node container

The initial public Oracle hosting decision chose the canonical MCP application
in a Node OCI container. HTTP and local stdio share the application and session
owners. Hosting providers supply supervision, TLS, rollout, and storage rather
than separate tool catalogs or session semantics.

Cloudflare Workers and Pages Functions were considered. The complete-catalog
prototype fit the compressed bundle limit and ran a representative stateless
flow, but its measured startup and observed process memory failed the deployment
confidence gate. Process RSS was not isolate heap accounting, and local CPU was
not production CPU. This was a reason to decline that initial deployment, not
proof that Workers could never host the application.

The accepted cost was conventional server operations and fixed capacity. It
avoided splitting the application to fit one provider. Another host can run the
same container; reconsidering an edge runtime requires evidence for the complete
application and its session ownership boundary.

The [prototype commit](https://github.com/dearlordylord/5e-quint/commit/6063c9514)
preserves the historical measurements. The
[operations runbook](../../operations/public-mcp/README.md) owns current deployment.
