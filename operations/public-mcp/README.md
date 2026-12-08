# Public MCP operations

Use separate staging and production host names, TLS state volumes and environment
files. [Configuration admission](verify-config.sh) owns environment suffixes,
required values and immutable image references.

## Deploy and smoke

Keep filled environment files outside Git, owned by `root:root` with mode `0600`.
Create each state directory independently with mode `0700`, writable by container
UID 1000. The host Caddy configuration must import `/etc/caddy/conf.d/*.caddy`;
[ingress deployment](deploy-ingress.sh) owns its required version and route checks.
Staging and production share only this ingress process.

[The image](Dockerfile), [Compose](compose.yaml), and
[image workflow](../../.github/workflows/public-mcp-image.yml) own build/runtime
configuration. [Deploy](deploy.sh), [configuration admission](verify-config.sh),
and [HTTPS smoke](smoke-origin.sh) own the digest, release, discovery, challenge,
publisher-page and transport checks. Use their usage and diagnostics rather than
copying their flags or request matrix here.

Use the same operator data-handling facts in deployment configuration, candidate
evidence and publication attestation. Changing them changes the reviewed privacy
page and requires a new candidate. Publication requires the verified publisher
identity; the development placeholder is not that identity. Local checks cannot
establish that declared hosting recipients or retention periods are true.

The [HTTP boundary](../../packages/mcp/src/public-http-routes.ts) and
[publisher site](../../packages/mcp/src/public-publisher-site.ts) own routes,
readiness, publisher responses and security headers. [Compose](compose.yaml)
owns the isolated application database mounts and same-process authorization
configuration. Keep authorization in the same Node process and persisted application state;
ingress and hosting adapters do not supply a separate identity provider.

For a development tunnel, use the ordinary HTTP entrypoint with the tunnel's
stable HTTPS origin and forward paths unchanged. The whole application,
including sibling authorization/discovery paths, must reach that same process.

## Glama evaluation

[`glama.json`](../../glama.json) identifies the directory maintainer; claiming
that record and deploying a server are separate actions. Claim it again after
changing the record. Select [the MCP Dockerfile](Dockerfile) with the repository
root as build context, rather than the root web-application Dockerfile or a stdio
proxy. Its Node version, native HTTP command, port and build argument are the
executable configuration. A bootable development fallback is not a traceable
production release: check `/version` and deployment evidence against the commit.

Use [`glama.env.example`](glama.env.example) for value shapes and database paths.
Enter values in Glama's encrypted environment editor, generate secrets outside
the repository, and keep filled configuration out of Git. Persist both SQLite
databases and the authorization secret; any host-bound volume must be writable
by the image's non-root user.

Keep the first deployment private. Start with anonymous catalog calls; exercise
synthetic Play Sessions only after same-origin application OAuth is reachable.
A Gateway connection-profile URL is not automatically the application's public
origin. The external origin must route `/mcp`, `/api/auth`, discovery documents,
saved-session pages and JWKS to the same application and persisted state. Do not
split the routes between the Glama volume and the existing Dokku application.

The [staging smoke](../../packages/mcp/src/staging-http-smoke.ts) supports a
private Gateway token through `DND_MCP_STAGING_GATEWAY_TOKEN`; supply it without
storing it in the repository. Gateway access is distinct from the application's
`play-sessions` credential. This smoke does not replace same-origin OAuth proof.

Public adoption remains conditional on all six live checks; none is established
by local health, rejection-log or ownership tests:

1. Glama reaches `/ping` and reports the deployment healthy.
2. One external origin reaches `/mcp`, protected-resource and authorization-server
   discovery, login/consent pages, token and registration endpoints, and JWKS.
3. Catalog calls remain anonymous; application OAuth challenges and bearer tokens
   reach the application correctly for stateful calls.
4. Restarts retain both SQLite databases and the authorization secret.
5. Glama disables or field-redacts JSON-RPC payload capture so gateway logs retain
   no bearer tokens, Play Session ids or private game state. If it cannot, keep
   the public service on its provider-neutral container ingress.
6. Two unrelated Glama accounts complete application OAuth and use independent
   Play Sessions concurrently; neither can read, resume, save, list or delete the
   other's session.

A public candidate also needs the anonymous-boundary and saved-session
authorization smokes. Keep it private until these conditions pass; this runbook
neither authorizes a deployment nor claims Glama meets them. [Historical provider
observations](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/docs/research/glama-mcp-hosting-and-session-model.md)
remain dated evidence.

## Current Dokku host

[The environment owner](dokku-environment.sh) maps the staging and production
applications, origins and isolated host mounts. Use staging for ordinary checks;
production remains subject to publication prerequisites. Dokku is a deployment
adapter for the same Node container, not an application dependency.

Repository-root entrypoints are:

```sh
pnpm deploy:mcp:dokku-staging
pnpm deploy:mcp:dokku-production
pnpm configure:mcp:dokku-memory
```

[Deployment](deploy-dokku.sh) owns clean/published-master admission, host resource
checks, off-host image delivery and smoke. [Memory setup](configure-dokku-memory-safety.sh)
changes host swap and the Oracle applications' deployment settings. The bounded
host deliberately accepts a brief maintenance gap instead of overlapping Oracle
web processes; this is not a zero-downtime deployment contract.

The operator needs GitHub CLI access for workflow artifacts, `dokku` SSH access
for application operations, and `root` SSH access for memory preflight and
immutable rollback image lookup, with an accepted SSH key and trusted host key.
Production may run with publication mode disabled while portal identity/domain
verification is prepared; that is not publication-readiness evidence.

Generate candidate evidence from the clean reviewed checkout before deployment.
Historical installed-ChatGPT evidence is not a candidate prerequisite. After
production deployment, use [publication verification](verify-dokku-publication.sh)
to create the non-secret attestation consumed by the package builder:

```sh
pnpm verify:mcp:dokku-publication \
  .artifacts/dnd-srd-oracle/deployment-attestation.json \
  .artifacts/dnd-srd-oracle/submission-candidate.json
```

The verifier owns candidate/live identity, discovery and publication checks.
Metrics and publication credentials remain server configuration, never Git data.

## Review connection check

Before resubmission, run the complete authorization/authenticated MCP witness
against the exact `/mcp` URL entered in the portal. The package entrypoint is
`pnpm --filter @dnd/mcp smoke:saved-session-authorization`, with that URL supplied
as `DND_MCP_SAVED_SESSION_URL`.

This explicit witness creates synthetic OAuth clients and two authorization
vaults on the target. It deletes its saved Play Session, but authorization records
remain subject to ordinary capacity and retention policy. Use it for publication
readiness rather than frequent uptime monitoring; routine production deployment
smoke avoids creating those records.

Then verify the actual portal connection after a fresh sign-in and tool scan.
The synthetic client does not prove the portal client has the same settings.
[Publication handoff](../../plugins/dnd-srd-oracle/publication/README.md) owns the
portal scope field and required attestation.

Correlate redacted ingress timestamps, route, status and requested scope names
with a rejection. Never publish raw OAuth URLs, authorization codes, state,
cookies, tokens or client identifiers. Health, token issuance and anonymous
catalog discovery can succeed while the client's user-info request fails.

The [September 8 incident](https://github.com/dearlordylord/5e-quint/blob/73d7acf98eec024d841f7f9f86c1e8f6a64f95b5/.artifacts/mcp-review-connection-2026-09-08.md)
records that scope mismatch and the successful refreshed authorization. Its
observations do not establish what an external reviewer experienced.

## External connectivity monitoring

[The workflow](../../.github/workflows/public-mcp-connectivity.yml),
[probe](check-connectivity.mjs) and [failure-detection tests](check-connectivity.test.mjs)
own scheduling, manual invocation, request validation and resource limits.
GitHub activates schedules on the default branch and may delay runs. Failures
use the operator's Actions notification preferences; there is no uptime guarantee
or staffed alert.

The read-only probe creates no clients, vaults or Play Sessions and does not sign
in or inspect portal configuration. Use the review witness for token exchange
and saved-session behavior, and redacted ingress observations for actual client
scopes.

## Rollback

[Deploy](deploy.sh) and [rollback](rollback.sh) own release-history promotion,
immutable images, monitor restoration, format admission and smoke. Roll back
application code without copying or relabeling Play Session state. Before
invocation, establish that the previous release can read the current stored
representation: matching format numbers alone do not establish compatibility.
Never replace a current database with an older backup merely to roll back code.

Before changing the stored representation, inventory the production database in
read-only mode. Delete a session only after verifying operator ownership and
obtaining the operator's authorization. Convert player or unattributed sessions
offline using the exact source release and a verified target replay. Preserve
original choices; refuse conversion when evidence is incomplete. Stop writers
and verify the converted database before reopening admission. The
[historical conversion kit](migrations/README.md) applies only to its original
source/target checkouts; other releases require release-specific manual conversion.

## Observe and respond

[Request observations and metrics](../../packages/mcp/src/public-service-operations.ts)
and their [tests](../../packages/mcp/src/public-service-operations.test.ts) own the
bounded application log fields, credential comparison and process metrics.
[Compose ingress](Caddyfile) and the live Dokku Nginx configuration are separate
hosting observation surfaces; verify their actual redaction during publication.
Collect host filesystem usage and ingress/egress counters alongside process
metrics. Do not copy session facts into telemetry or retain MCP arguments,
response bodies, bearer tokens, Play Session ids, principal ids or challenge
tokens in hosting logs.

For an incident, record `/version`, the failing trace id, health, restart count,
CPU/RSS, state-volume free space, SQLite size, ingress bandwidth and the bounded
error outcome. Roll back a release-related failure only if its prior image can
read current storage. Preserve the database and redacted logs; never paste session
bodies or credentials into the incident.

## Budget alert

[Deployment](deploy.sh), [rollback](rollback.sh), [monitor installation](install-budget-monitor.sh),
[timer](dnd-oracle-budget@.timer), [collector](collect-budget-measurement.mjs) and
[alert runner](budget-monitor.sh) own release transactions, locks, scheduling,
measurements and deduplicated delivery. If post-commit cleanup warns, correct the
directory permissions and remove only the warned retired path; the deployment
has already committed.

Policy thresholds are initial caps, not provider prices. Replace them with
measured capacity and the actual fixed-host invoice before production. Enable
publication only with the exact domain challenge and verified publisher name;
configuration presence alone is not live identity verification. Saved-session
authorization remains required in either mode. DNS/TLS deployment, live smokes,
storage snapshots, the recipient and alert delivery need operator access and
cannot be evidenced from this checkout.
