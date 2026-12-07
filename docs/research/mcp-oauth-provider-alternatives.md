# OAuth provider alternatives for the public D&D SRD Oracle

Historical research date: 2026-08-25

Superseded provider survey; not deployment instructions. Current contracts: [MCP](../../packages/mcp/README.md), [authorization service](../../packages/mcp/src/saved-session-authorization/service.ts), and [operations](../../operations/public-mcp/README.md). Provider features, prices and protocol observations below are historical and have not been refreshed.

## Comparison

Scores are project-relative: **strong**, **workable**, **weak**, or **unknown**.
“Portable” means users and the MCP resource contract can move without redesign;
it does not mean a live migration is automatic.

| Candidate                               | MCP registration and discovery                                                                                                                                                             | TypeScript / Effect fit                                                  | Dokku / Hetzner fit                                                       | Portability                                                            | Operations                                                 | Current maturity / cost signal                                                  | Project fit                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------ |
| **Better Auth 1.7**                     | Strong: OAuth 2.1 provider, MCP resource helpers, CIMD, optional DCR, PKCE, JWT/JWKS                                                                                                       | Strong TypeScript; no Effect-native package                              | Strong: same Node container and SQLite                                    | Strong: MIT, local DB, standards boundary                              | Medium/high: we own UI, keys, email/social login, upgrades | Active OSS; current stable 1.7; built-in rate limits and security controls      | **Best spike**                             |
| **Clerk**                               | Strong: direct MCP guide, CIMD and DCR, PKCE/JWKS                                                                                                                                          | Workable SDK/HTTP boundary; not Effect-native                            | Strong managed service; no extra Dokku process                            | Medium/weak: standard tokens and full export, but hosted control plane | Low                                                        | 50,000 monthly retained users on free tier; current MCP support                 | **Best managed fallback**                  |
| **Auth0**                               | Strong: MCP guides, DCR, manual CIMD, OAuth 2.1-oriented third-party controls                                                                                                              | Workable generic JWT boundary; not Effect-native                         | Strong managed service                                                    | Medium/weak: standards and export, hosted control plane                | Low/medium: mature but broad dashboard/config model        | Free to 25,000 MAU; paid plans start at $35/month                               | **Safe baseline, not simplest**            |
| **Logto**                               | Promising: current CIMD “dynamic apps,” PKCE, OIDC; DCR was not established from current first-party docs                                                                                  | TypeScript service, but external HTTP boundary and no Effect integration | Managed or a separate self-hosted service                                 | Strong/medium: MPL-2.0 self-hosted option                              | Low managed; medium/high self-hosted                       | Active TypeScript OSS project; 12k+ GitHub stars and regular releases           | **Good follow-up if CIMD-only works**      |
| **ZITADEL**                             | Workable: OAuth/OIDC discovery and open DCR with mandatory PKCE for public clients; CIMD not established                                                                                   | Generic HTTP/JWT boundary; not Effect-native                             | Separate Go service plus PostgreSQL, or managed cloud                     | Strong: cloud and self-hosted product                                  | Medium managed; high self-hosted                           | Free cloud is 100 DAU; Pro starts at $100/month; mature IAM surface             | **Capable but too heavy here**             |
| **Supabase Auth**                       | Promising but beta: OAuth 2.1, PKCE, OIDC, DCR and JWKS                                                                                                                                    | Good TypeScript SDK, no Effect-native integration                        | Managed project or a large self-hosted stack                              | Medium: open stack, but product-shaped integration                     | Medium: custom authorization/consent UI still required     | OAuth server is beta and free during beta; free project pauses after inactivity | **Too much unrelated platform/beta risk**  |
| **Keycloak**                            | Workable OIDC/DCR, but its documented registration normally uses an initial-access or bearer token                                                                                         | Java service; generic JWT boundary only                                  | Separate JVM service and database                                         | Strong OSS standard boundary                                           | High                                                       | Long-established IAM project                                                    | **Operationally disproportionate**         |
| **Ory Hydra**                           | Workable OAuth/OIDC and DCR                                                                                                                                                                | Generic HTTP/JWT boundary only                                           | Separate Hydra/database plus a separately built login/consent application | Strong OSS protocol boundary                                           | Very high for this scope                                   | Actively released OAuth server                                                  | **Wrong abstraction level for a solo app** |
| **WorkOS AuthKit / Agent Registration** | Unknown for this exact flow: its new agent registration is gated through an account team and introduces a distinct agent-claim protocol; ordinary Connect apps are registered integrations | Generic SDK/HTTP                                                         | Managed only                                                              | Weak/medium                                                            | Low after enablement                                       | Commercial and feature-gated                                                    | **Do not use for first release**           |

### 1. Better Auth

Better Auth is framework-agnostic TypeScript under MIT, exposes standard
`Request`/`Response` handlers, and supports SQLite including Node's built-in
driver
([project repository](https://github.com/better-auth/better-auth),
[installation](https://better-auth.com/docs/installation),
[SQLite adapter](https://better-auth.com/docs/adapters/sqlite)). This matches
the existing Node process and avoids adding PostgreSQL or a second runtime.

Its stable OAuth Provider is an OAuth 2.1/OIDC authorization server with JWT
access tokens, discovery, resource identifiers/audiences, scopes, PKCE, DCR,
and CIMD. The MCP plugin builds on it with RFC 9728 metadata and MCP defaults;
DCR is opt-in, not silently enabled
([OAuth Provider](https://better-auth.com/docs/plugins/oauth-provider),
[1.7 upgrade guide](https://better-auth.com/docs/guides/1-7-upgrade-guide)).
The stable `better-auth`, `@better-auth/oauth-provider`, `@better-auth/mcp`, and
`@better-auth/cimd` packages were all published at 1.7.1 on 2026-08-18
([1.7.1 changelog](https://github.com/better-auth/better-auth/blob/main/packages/better-auth/CHANGELOG.md)).

Security posture is credible but still application-operated. First-party docs
describe scrypt password hashing, non-destructive secret rotation, HttpOnly
cookies, built-in route rate limiting, email-enumeration mitigations, trusted
proxy configuration, and refusal to follow redirects on server-side OAuth
requests
([security](https://better-auth.com/docs/reference/security),
[rate limits](https://better-auth.com/docs/concepts/rate-limit)). These controls
reduce implementation work; they do not transfer operational accountability.

The smallest reasonable login choice is probably one social provider initially
(for example GitHub), because email/password needs verified-email and password
reset delivery for a responsible public launch. Better Auth supports both, but
GitHub requires a client ID/secret and email permission, while email flows
require a transactional email provider
([GitHub provider](https://better-auth.com/docs/authentication/github),
[email](https://better-auth.com/docs/concepts/email)). This is a product decision
the spike must expose rather than bury.

### 2. Clerk

Clerk now documents an MCP resource integration directly. Its authorization
server supports PKCE, JWT/JWKS, DCR and CIMD; it recommends CIMD where possible
because open DCR creates an unauthenticated write surface. It can configure
default scopes for clients such as ChatGPT that omit `scope`
([MCP guide](https://clerk.com/docs/guides/ai/mcp/build-mcp-server),
[OAuth behavior](https://clerk.com/docs/guides/configure/auth-strategies/oauth/how-clerk-implements-oauth)).

This is the fastest path to hosted login and consent without operating auth.
The tradeoff is that account lifecycle and issuer availability remain in
Clerk's control plane. Clerk says its free Hobby tier includes 50,000 monthly
retained users, full data export, community support, and three dashboard seats
([pricing](https://clerk.com/pricing)). Pricing is unusually generous for a
small public experiment, but the unit is retained users rather than conventional
MAU and should be rechecked before launch.

### 3. Auth0 baseline

Auth0 supports open DCR for third-party/MCP applications, mandatory PKCE and
explicit API grants/scopes, plus manual CIMD registration; Auth0 recommends
manual CIMD for production MCP deployments
([MCP client registration](https://auth0.com/ai/docs/mcp/guides/registering-your-mcp-client-application),
[DCR](https://auth0.com/docs/get-started/applications/dynamic-client-registration),
[third-party applications](https://auth0.com/docs/get-started/applications/third-party-applications)).
It is a safe compatibility baseline and removes auth hosting, but offers no
special fit for this Effect/SQLite service and has a broad configuration model.

Auth0's published free tier includes 25,000 MAU and one custom domain; paid
Essentials starts at $35/month for the displayed 500-MAU tier
([pricing](https://auth0.com/pricing)). Its standards boundary and user export
reduce, but do not eliminate, migration cost.

### 4. Logto

Logto's current “dynamic app” implements CIMD: an HTTPS client ID document,
public-client PKCE, authorization-code and refresh-token grants, consent, and
revocable grants. Self-hosted deployments must retain SSRF protection because
Logto fetches client metadata from the internet
([dynamic app](https://docs.logto.io/integrate-logto/third-party-applications/dynamic-apps)).
The project is primarily TypeScript, MPL-2.0 licensed, and has an active release
stream
([repository](https://github.com/logto-io/logto),
[releases](https://github.com/logto-io/logto/releases)).

Logto is attractive if ChatGPT's exact production client succeeds with CIMD,
because it offers hosted and portable self-hosted forms with a prepared sign-in
experience. Current first-party documentation reviewed here did not establish
an MCP-compatible open DCR endpoint, so it cannot pass the repository's current
DCR-only verifier without either new evidence or a verifier correction.

### 5. ZITADEL

ZITADEL implements RFC 7591 DCR. Open unauthenticated registration is explicit,
disabled by default, and required for the traditional MCP DCR flow; public
clients must use PKCE
([DCR guide](https://zitadel.com/docs/guides/integrate/dynamic-client-registration)).
It can be managed or self-hosted, but self-hosting requires PostgreSQL and a
separate service; official deployment guidance supports Docker Compose and
common reverse proxies
([requirements](https://zitadel.com/docs/self-hosting/manage/requirements),
[deployment](https://zitadel.com/docs/self-hosting/deploy/overview)).

The cloud free tier is 100 daily active users and Pro starts at $100/month with
25,000 DAU included
([pricing](https://zitadel.com/pricing)). This is capable identity infrastructure,
but either the commercial step or the Postgres/service operations are large
relative to “authenticate only when saving.”

### 6. Supabase Auth

Supabase Auth's OAuth 2.1 server advertises PKCE, OIDC discovery, DCR and JWKS,
but the feature is currently beta and requires the application to build the
authorization/consent UI
([OAuth server](https://supabase.com/docs/guides/auth/oauth-server),
[setup](https://supabase.com/docs/guides/auth/oauth-server/getting-started)).
The managed free tier includes 50,000 MAU but pauses a project after a week of
inactivity; Pro begins at $25/month
([pricing](https://supabase.com/pricing)). It adds a Postgres-oriented platform
the Oracle does not otherwise need, while still leaving UI work, so it is not a
simpler choice than Better Auth or Clerk.

### Pruned options

- **Keycloak:** it supports OIDC DCR, but its documented secure registration
  path normally requires an initial access token or bearer token
  ([client registration](https://www.keycloak.org/docs/latest/securing_apps/index.html#_client_registration)).
  A separate JVM IAM service is disproportionate for one optional saved-session
  scope.
- **Ory Hydra:** Hydra is an OAuth/OIDC engine rather than a complete user-login
  product. Its configuration delegates login and consent to a separate
  application and exposes DCR configuration
  ([Hydra configuration](https://github.com/ory/hydra/blob/master/internal/config/config.yaml)).
  That creates more components and security boundaries than this project needs.
- **WorkOS/AuthKit:** the new Agent Registration flow must be enabled through a
  WorkOS account team and introduces identity assertions/claim ceremonies
  ([Agent Registration](https://workos.com/docs/authkit/agent-auth)); ordinary
  Connect models integrations as configured applications
  ([Connect](https://workos.com/docs/authkit/connect)). Neither is yet the
  clearest standard ChatGPT save-session OAuth path.

## Effect-native investigation

No evaluated solution is genuinely Effect-native.

The strongest negative evidence is Better Auth issue #7338, which proposed an
official `@better-auth/effect` package with `Effect`, `Layer`, typed errors, and
`HttpApi` middleware. The maintainers closed it as **not planned**
([issue #7338](https://github.com/better-auth/better-auth/issues/7338)). Better
Auth's normal server API is Promise/`Request`/`Response` based. Clerk, Auth0,
Logto, ZITADEL, Supabase, Keycloak, and Ory integrate through HTTP/JWT or ordinary
SDK promises rather than an Effect service.
