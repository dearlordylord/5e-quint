# Public MCP operations

Staging and production must use different Compose project names, host names,
absolute state directories, TLS state volumes, environment files, and image
release records. `verify-config.sh` enforces the named environment suffixes and
immutable image digest before Compose reads the deployment.

## Deploy and smoke

Copy the matching `.env.example` outside Git, replace every placeholder, and
restrict it to the operator (`root:root`, mode `0600`). Create the selected
state directory independently, mode `0700`, and make it writable by container
UID 1000. Configure one host Caddy 2.10.2 with
`import /etc/caddy/conf.d/*.caddy`; staging and production then use distinct
loopback ports while sharing only this TLS ingress process. Build and publish
the image from the repository root, recording the
digest rather than a mutable tag:

```sh
docker build --build-arg DND_MCP_RELEASE=COMMIT \
  -f operations/public-mcp/Dockerfile -t registry.example/dnd-oracle:COMMIT .
docker push registry.example/dnd-oracle:COMMIT
operations/public-mcp/deploy.sh /etc/dnd-oracle/production.env
```

The release is baked into the image and `/version`; Compose cannot replace it,
so the smoke detects an image/release mismatch. The deploy verifies
configuration, installs and reloads the environment-specific Caddy route, pulls
the exact digest, waits for container health, checks the release, same-origin
OAuth discovery/JWKS, optional exact OpenAI challenge token, anonymous catalog
discovery, and the hosted stateful OAuth challenge through HTTPS `/mcp`. In staging it also executes
credential-free vault creation, DCR, S256 PKCE, consent, token exchange,
isolated principals, and authenticated save/list/delete against that deployed
process. Production smoke does not create durable synthetic vaults or OAuth
clients. The official OpenAI
submission contract requires the challenge response to contain only the token
([OpenAI submission documentation](https://developers.openai.com/plugins/deploy/submission#domain-verification));
the application exposes it at `/.well-known/openai-apps-challenge` only when
`DND_OPENAI_APPS_CHALLENGE` is configured.

The same origin serves the provider-neutral publisher site at `/`, `/support`,
`/privacy`, and `/terms`, plus the OpenAI review recording at
`/plugin-demo.mp4`. Keeping those assets beside `/mcp` makes the verified
publisher origin, public policy, and runtime release one deployment. The smoke
checks all four pages and the recording, and requires `/version` to report the exact
`DND_MCP_PUBLISHER_NAME` configured for those pages. In publication mode that
name must be the verified publisher identity, not the development placeholder.
Their response Content Security Policy permits no script, style, image, font,
frame, form, or network source.

The privacy page renders the deployed operator facts from
`DND_MCP_HOSTING_RECIPIENTS`, `DND_MCP_STDERR_RETENTION`,
`DND_MCP_INGRESS_ACCESS_LOG_RETENTION`, `DND_MCP_BUDGET_MONITORING`, and (when enabled)
`DND_MCP_BUDGET_ALERT_RECIPIENT`. Use the same values when generating candidate
evidence and in the publication attestation; changing one changes the reviewed
privacy-page hash and requires a new candidate.

The readiness response is available at both `/health` and `/ping`. They return
the same bounded service status; `/ping` supports hosting providers whose health
probe path is fixed.

The same Node process also serves the saved-session authorization server at
`/api/auth`. `DND_MCP_PUBLIC_ORIGIN` is derived from `DND_MCP_DOMAIN`; it is the
single source for the OAuth issuer, MCP audience, protected-resource metadata,
and JWKS URL. Each environment persists Play Sessions and authorization state
in separate SQLite files within its isolated state mount and requires its own
`DND_SAVED_SESSION_AUTHORIZATION_SECRET`. There is no Auth0 account, external
identity provider, Cloudflare runtime, proxy process, or second MCP process in
the deployment contract.

For development through a tunnel, run the normal HTTP entrypoint locally and
set `DND_MCP_PUBLIC_ORIGIN` to the tunnel's stable HTTPS origin. Forward that
origin to the configured local port without rewriting paths. This exercises the
same `/mcp`, `/api/auth`, discovery, JWKS, and publisher routes as Dokku; only
the ingress transport differs.

## Glama evaluation

The repository-level [`glama.json`](../../glama.json) associates the Glama
directory record with its maintainer. It does not select an executable or define
the hosted session boundary. Claim the repository record again after changing
`glama.json`; claiming and deploying are separate Glama actions. In the Glama
server Admin Dockerfile configuration, select
`operations/public-mcp/Dockerfile` with the repository root as its build
context. Do not select the repository-root `Dockerfile`: that image serves the
web application, not MCP. Expose port `8787` and run the image's existing
command (`node --import tsx src/public-index.ts`).

Production builds pass the exact 40-character Git commit as the
`DND_MCP_RELEASE` build argument. The image defaults that argument to
`development` so Glama's GitHub/Docker build path still starts if its Admin form
does not expose build arguments; for a traceable private evaluation, set
`DND_MCP_RELEASE` to the same commit as a runtime environment variable as well.
That Glama image is not a production release until its `/version` value and
deployment evidence have been checked against the commit.

Glama's Admin form can either consume the Dockerfile or infer a build. If it
asks for explicit values, use Node `22.19.0`, the repository root as context,
port `8787`, and this command (as a JSON argument array):

```json
["node", "--import", "tsx", "src/public-index.ts"]
```

Do not select a stdio wrapper or `mcp-proxy`: this service's native HTTP entry
point owns `/mcp`, `/api/auth`, the discovery documents, and the publisher
pages required by the application's OAuth flow.

Keep the first deployment private. Use anonymous catalog calls first; exercise
synthetic Play Sessions only after the application's OAuth flow is reachable
through the same external origin. Mount Glama's persistent volume and configure
both application databases within it:

```text
DND_PLAY_SESSION_DATABASE_PATH=/data/play-sessions.sqlite
DND_SAVED_SESSION_AUTHORIZATION_DATABASE_PATH=/data/saved-session-authorization.sqlite
```

Configure `DND_MCP_ENVIRONMENT=staging`, the publisher and operator-data fields
(`DND_MCP_HOSTING_RECIPIENTS`, `DND_MCP_STDERR_RETENTION`,
`DND_MCP_INGRESS_ACCESS_LOG_RETENTION`, and `DND_MCP_BUDGET_MONITORING`), a
stable `DND_SAVED_SESSION_AUTHORIZATION_SECRET`, a metrics token, and the
canonical `DND_MCP_PUBLIC_ORIGIN`. That origin is usable only when it exposes `/mcp`,
`/api/auth`, `/.well-known/*`, the saved-session pages, and JWKS as one external
application. The fixed Glama readiness probe may use `/ping`.

The complete non-secret/value-shape template is
[`glama.env.example`](glama.env.example). Enter its values in Glama's encrypted
environment editor rather than uploading the file; generate the authorization
secret and metrics token outside the repository. The image creates `/data` for
the non-root `node` user; if the Glama volume is configured as a host bind,
ensure that mount is writable by UID 1000.

Keep the deployment private while validating it. The Gateway URL is a
connection-profile URL, not automatically the application's public origin;
set `DND_MCP_PUBLIC_ORIGIN` only to an HTTPS origin that really routes all of
the sibling OAuth and discovery paths above. A Gateway that forwards only
`/mcp` can support neither the application's OAuth flow nor a ChatGPT-equivalent
stateful Play Session. Do not point it at the existing Dokku origin unless the
same origin is deliberately routing `/mcp` and `/api/auth` to this Glama
volume; splitting those routes would split authorization from the SQLite state.

For a private Gateway smoke, pass the connection-profile token without storing
it in the repository:

```sh
DND_MCP_STAGING_URL=https://glama.ai/endpoints/PROFILE/mcp \
DND_MCP_STAGING_GATEWAY_TOKEN=replace-with-profile-token \
  pnpm --filter @dnd/mcp verify:staging
```

The smoke intentionally verifies that a Glama access token is not accepted as
the application's `play-sessions` bearer. It does not replace the separate
same-origin OAuth test required before stateful use.

Public adoption is conditional on all six checks below. They remain unqualified
for Glama; local health, rejection-log and ownership tests do not certify the
Gateway. Keep the deployment private until the actual deployment meets them.

1. Glama reaches the application's `/ping` health alias and reports the
   deployment healthy.
2. The external origin reaches `/mcp`, protected-resource discovery,
   authorization-server discovery, login/consent pages, token and registration
   endpoints, and JWKS on one canonical origin.
3. Anonymous catalog calls remain anonymous while the application's OAuth
   challenges and bearer tokens reach the application correctly for stateful
   calls.
4. Restarts retain both SQLite databases and the authorization secret.
5. Glama disables or field-redacts JSON-RPC payload capture so bearer tokens,
   Play Session ids, and private game state are not stored in gateway logs. If
   it cannot, the public D&D service should stay on the existing
   provider-neutral container ingress rather than use Glama's Gateway.
6. Two unrelated Glama accounts complete the application's OAuth flow and
   operate independent Play Sessions concurrently; neither account can read,
   resume, save, list, or delete the other's session.

A public candidate also requires the existing anonymous-boundary and saved-session
authorization smokes, in addition to all six conditions above.

The [dated research](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/docs/research/glama-mcp-hosting-and-session-model.md)
retains historical provider observations. These conditions do not authorize a
new deployment or claim that Glama currently meets them.

## Current Dokku host

The current host uses two isolated Dokku applications. `dnd-oracle-staging`
serves <https://dnd-oracle-staging.apps.loskutoff.com> for ordinary deployment
and development checks. `dnd-oracle` serves the production origin at
<https://dnd-oracle.apps.loskutoff.com> only after its publication prerequisites
pass. Each application has its own host storage directory mounted at the
container's canonical `/var/lib/dnd-oracle` path. Both use the same Node
container boundary through `operations/public-mcp/Dockerfile`; Dokku is a
deployment adapter, not an application dependency.

Deploy a checked-out `master` release from the repository root with:

```sh
pnpm deploy:mcp:dokku-staging
pnpm deploy:mcp:dokku-production
```

Prepare or repair the current memory-constrained Dokku host once with:

```sh
pnpm configure:mcp:dokku-memory
```

This idempotently provisions a 2 GiB `/swapfile` with low swappiness, disables
zero-downtime overlap only for the staging and production Oracle web processes,
and clears legacy application-Dockerfile overrides so Dokku can release the
already-built image. It does not stop unrelated applications.

The commands trigger `.github/workflows/public-mcp-image.yml` for the exact
release, wait for its production-only OCI image artifact, and stream that
already-built image into the dedicated Dokku application. Hetzner never runs
dependency resolution, TypeScript checks, or the workspace Docker build. The
commands refuse to deploy unless the host has at least 512 MiB available RAM,
1 GiB free swap, and Dokku is configured to stop the old Oracle web process
before starting the replacement. This intentionally trades a brief maintenance
gap for bounded memory on the current 4 GiB host; zero-downtime overlap is not a
supported deployment mode there.

After release, the commands require live HTTPS health, release and publisher
pages, anonymous catalog discovery, and hosted stateful denial to pass. They ignore untracked
files but refuse uncommitted tracked changes or a branch other than `master`.
Production may deploy with publication mode disabled so the portal can scan and
connect to the real origin before identity and domain verification are complete.
When publication mode is enabled, deployment additionally refuses to proceed
until the publisher is no longer the development placeholder and the OpenAI
domain challenge is configured. The operator needs GitHub CLI access to trigger and download workflow artifacts,
`dokku` SSH access for application operations, and `root` SSH access only for
the memory preflight and immutable rollback image lookup.

After a production deployment, create the non-secret live-deployment evidence
consumed by the plugin package builder:

```sh
pnpm verify:mcp:dokku-publication \
  .artifacts/dnd-srd-oracle/deployment-attestation.json \
  .artifacts/dnd-srd-oracle/submission-candidate.json
```

Generate candidate evidence from the clean reviewed checkout before deployment.
Historical installed-ChatGPT evidence is not a candidate prerequisite. The
verifier checks that candidate fingerprint, the exact challenge response,
protected-resource metadata,
authorization-server discovery, PKCE S256 and client registration support,
JWKS, release/publisher identity, public pages, and anonymous boundary before writing
the attestation. It never writes the challenge, tokens, or OAuth credentials.
The operator needs an SSH key accepted by `dokku@49.13.172.86` and a trusted
host key. Metrics and publication credentials remain server configuration and
must not be copied into Git.

## Review connection check

Use the exact `/mcp` URL entered in the portal. Before resubmission, run the
complete authorization and authenticated MCP witness against that origin:

```sh
DND_MCP_SAVED_SESSION_URL=https://dnd-oracle.apps.loskutoff.com/mcp \
  pnpm --filter @dnd/mcp smoke:saved-session-authorization
```

This explicit review check creates synthetic OAuth clients and two synthetic
authorization vaults on the target; it deletes its saved Play Session, but authorization
records remain subject to the ordinary capacity and retention policy. Run it
for publication readiness, not as a frequent production uptime probe. Routine
production deployment smoke continues to avoid creating those records.

The witness tests both rejection of resource-only scope at user-info and
successful client sign-in, signed ID token, user-info, and authenticated MCP
operations using the canonical ChatGPT scopes. Then verify the actual portal
connection after a fresh sign-in and scan tools: the witness's synthetic client
does not prove the portal client has the same settings. The
[publication handoff](../../plugins/dnd-srd-oracle/publication/README.md) owns
the portal scope field and its required attestation.

During investigation, correlate redacted ingress timestamps, route, status,
and requested scope names with the rejection time. Do not publish raw OAuth
URLs, authorization codes, state, cookies, tokens, or client identifiers.
Health, token issuance, and anonymous catalog discovery can all succeed while a
client's user-info request fails.

## External connectivity monitoring

`.github/workflows/public-mcp-connectivity.yml` runs the dependency-free Node
probe every 15 minutes from a GitHub-hosted runner and supports manual dispatch.
GitHub activates scheduled runs once the workflow is on the default branch;
schedules may be delayed. Failed runs appear in Actions and use the operator's
GitHub Actions notification preferences. No separate email credentials are
required. It is not an uptime guarantee or an automatically staffed alert.

```sh
node operations/public-mcp/check-connectivity.mjs https://dnd-oracle.apps.loskutoff.com
node --test operations/public-mcp/check-connectivity.test.mjs
```

The probe verifies HTTPS health/release, protected-resource metadata, both
authorization and OIDC discovery including required identity scopes, JWKS,
MCP initialization, tool discovery, and one read-only catalog call. It rejects
redirects, non-JSON responses, JSON-RPC and tool errors inside HTTP 200, and
responses over 2 MB. Requests time out after 15 seconds. Evidence contains
only the public origin, release, check names, and time; failures never print
response bodies. It creates no clients, vaults, or Play Sessions.

The scheduled probe does not sign in or inspect portal configuration. Use the
review connection witness above for token exchange and saved-session behavior,
and use redacted ingress observations to confirm the actual client's scopes.

## Rollback

`deploy.sh` atomically promotes one release-history file only after the
candidate and its monitoring schedule pass smoke, and retains the preceding
immutable image, release, and storage format in that history. Roll back application code without
copying or relabeling Play Session state:

```sh
operations/public-mcp/rollback.sh /etc/dnd-oracle/production.env
```

Automatic rollback refuses a different storage format and runs a health
check and the deployment smoke. Confirm the previous release can read the
current representation before invoking rollback. Format 1 alone cannot
establish compatibility between releases. Never replace a current database
with an older backup merely to roll back application code.

The serving code uses Play Session format 1. Before releasing a change to the
stored representation, inventory the production database in read-only mode.
Delete a session only when its ownership is verified as the operator's and
the operator has authorized removal. Convert player or unattributed sessions
offline using the exact source release and a verified target replay. Preserve
the original choices and refuse conversion when evidence is incomplete. Stop
writers and verify the converted database before reopening admission. The
[historical format-five kit](migrations/README.md) applies only when both
checkouts match its original conversion. A format-1 target requires the
release-specific manual conversion described above.

## Observe and respond

The process emits one redacted JSON span per request with a generated trace and
span id, bounded route, canonical tool name when known, HTTP status, outcome,
duration, release, and environment. It never records request arguments,
response content, bearer tokens, Play Session ids, principal ids,
or challenge tokens. The Compose adapter uses Caddy JSON access logs; the
production Dokku adapter uses Nginx access logs verified during publication.
`/metrics` requires the
constant-time-compared bearer token and exposes bounded request/outcome/tool
counters plus duration, process CPU, RSS, and uptime. Collect host filesystem
usage and ingress/egress byte counters beside these process metrics; do not copy
application session facts into the telemetry system.

For an incident, first record `/version`, the failing trace id, health, container
restart count, CPU/RSS, state-volume free space, SQLite size, ingress bandwidth,
and the bounded error outcome. Roll back when the failure follows a release and
the prior image can read the current storage format. Preserve the database and
redacted logs; never paste session bodies or credentials into an incident.

## Budget alert

After a candidate passes smoke, `deploy.sh` installs the versioned budget
scripts and environment file beneath a deployment-unique, environment-specific
release path,
atomically advances only that environment's operations symlink, installs the
checked-in environment-specific systemd unit/timer, reloads systemd, and enables
that timer. If installation fails, deployment restores both the serving image and
the environment's monitor symlink to the recorded last-known-good release. The
timer runs `collect-budget-measurement.mjs` every five minutes. It
accumulates process request/CPU counters across restarts, peak container memory,
state-directory bytes, container ingress+egress bytes, and the configured fixed
monthly host cost into a calendar-month record. `budget-monitor.sh` validates
that record against the policy and delivers a redacted JSON email through the
host's standard `sendmail` interface. The deployment contract test exercises
the idempotent installation paths without requiring a live systemd host.
Deploy and rollback hold the same environment-scoped operation lock for their
complete transaction, so two operators cannot race the history or monitor
pointer. After history promotion, deploy removes the exact operations snapshot
that fell outside the current-and-previous rollback window, including its stale
credential copy. A post-commit cleanup failure emits an explicit warning without
misreporting the already-committed deployment as failed; correct the directory
permissions and remove only the warned retired path.

The checked-in thresholds are initial caps, not provider prices. Replace them
with measured capacity and the actual fixed-host invoice before production.
Set `DND_MCP_PUBLICATION_MODE=enabled` only with the exact challenge and
verified publisher name; validation then fails closed if either publication
boundary is missing. Saved-session authorization is required in both modes.
DNS/TLS deployment, live
smokes, storage snapshots, the recipient, and alert delivery require operator
access and cannot be evidenced from this checkout.
