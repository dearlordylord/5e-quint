# ChatGPT Plugin submission rejection audit

[Historical 2026-09-19 investigation](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/docs/research/chatgpt-plugin-submission-rejection-audit.md)
retains the deployed snapshot, exact findings, reproduction evidence and causal
analysis. Those observations do not establish present tool, policy, authorization
or deployment behavior. Research is not architecture authority; stable ownership
is routed by [CONTEXT-MAP.md](../../CONTEXT-MAP.md).

The acceptance requirements below remain unqualified by this documentation
cleanup. Executable gate pointers do not prove actual production compliance,
human sign-off or successful resubmission.

## Governing OpenAI requirements

The investigation recorded these requirements on 2026-09-19:

- A privacy policy must cover categories of personal data, purposes, recipient
  categories, retention timelines, and user controls. Tool input and response
  collection must be minimized, and diagnostic or internal identifiers such as
  session, trace, request IDs, and timestamps must not be returned unless strictly
  required. Authentication secrets are restricted data.
  [Plugin guidelines](https://developers.openai.com/plugins/app-guidelines)
- Before submission, the developer must review actual MCP responses against the
  policy and remove unnecessary personal data, authentication secrets, debug
  payloads, internal identifiers, and undisclosed user-related fields. The portal
  scan must be rerun after deployment changes.
  [Submit plugins](https://developers.openai.com/plugins/deploy/submission)
- Output testing must include nested and debug fields; personal data, internal
  identifiers, timestamps, account IDs, logs, and authentication secrets should
  be removed unless requested and necessary for the user goal.
  [MCP server review requirements](https://developers.openai.com/plugins/deploy/app-review)
- Every tool should complete a user goal, not mirror an internal API. Names should
  be action-oriented, descriptions should state the user goal and trigger
  conditions, internal terminology should be avoided, and results must keep
  secrets, access tokens, internal diagnostics, and unnecessary personal data out.
  [Define tools](https://developers.openai.com/plugins/plan/tools)
- Metadata should be evaluated with representative “golden” prompts. OpenAI's
  recommended description shape begins with “Use this when...” and explains
  selection boundaries.
  [Optimize metadata](https://developers.openai.com/plugins/guides/optimize-metadata)
- Logs should avoid raw prompts and personal data, publish retention, use least
  privilege, and undergo a security review before launch.
  [Security and privacy](https://developers.openai.com/plugins/guides/security-privacy)

These are recorded requirements as of the research date. They may not be identical
to the wording in force for the first August implementation, which is why a
freshness check is itself an acceptance requirement.

### Required remediation

Create a field-level data inventory first, then write the policy from it. The
policy must explicitly cover collected and generated categories, each purpose,
ChatGPT/OpenAI and hosting/logging recipient categories, retention for every
store/log class, deletion and other controls, a private contact route, and the
effect of guest versus authenticated use. Remove any field or store for which the
team cannot establish a necessary purpose and bounded retention. Do not describe
an authentication secret as merely “private session content.”

### Metadata acceptance

Every retained description should state, in plain user language, the user goal,
when to use the tool, prerequisites, material side effects, how it differs from
nearby tools, and when not to select it. Avoid claims such as “best,”
“authoritative,” “preferred,” or selection instructions unrelated to factual
capability. Validate selection precision and recall against golden prompts and
near-miss prompts after the surface is redesigned.

### Data-boundary acceptance

Disclosure or consent does not cure this defect. Redesign guest authorization so
the client/server transport holds the capability outside model-visible tool
content. If the platform cannot supply a safe opaque credential channel, remove
anonymous stateful persistence from the public Plugin rather than exposing a
bearer secret to the model.

Generate new identifiers server-side. For references, use constrained opaque
handles issued by a prior tool, with explicit length/pattern schemas and no free
text. Do not solicit a caller-selected ID unless a user goal truly requires it.

Remove `requestId` from model-visible output. Re-prove whether model-supplied
idempotency is needed at all; if it is, place it in a transport mechanism or use a
server-generated, non-model-visible idempotency record. The random-source profile
fields are also internal compatibility diagnostics for most user requests and
should be omitted unless a specific user goal needs them.

## Enforceable pre-resubmission gate

A checklist-only assertion is insufficient. The gate should consume the exact
deployed endpoint and fail mechanically when possible.

### 1. Deployed-schema data inventory

Fetch production `tools/list` after deployment and recursively enumerate every
leaf in every input and output schema. Require a reviewed record for each leaf:

- tool, JSON path, direction, type, constraints, and whether arbitrary text is
  accepted;
- user-goal necessity and the prompt/flow that proves it;
- category: game state, stable follow-up handle, pseudonymous identifier,
  personal data, sensitive/restricted data, authentication secret, operational
  metadata, or diagnostic;
- source/generator, persistence location, recipient categories, retention and
  deletion/control;
- exact privacy-policy section anchor; and
- disposition: allowed, removed, redacted, or moved outside model-visible data.

Fail on any unclassified leaf, secret output, unrestricted human string used as
an ID, internal ID/timestamp without an approved necessity case, or retained
category without a policy anchor and retention rule.

### 2. Actual-output fixtures

Exercise every deployed tool across success, invalid, unauthorized, guest, and
authenticated paths. Recursively compare actual `structuredContent`, text
content, errors, nested envelopes, and debug variants with an approved leaf
allowlist. Add detectors for guest grants/tokens, email-like strings, UUIDs,
timestamps, high-entropy secrets, trace/request/session identifiers, and raw
diagnostics. A detector finding requires an explicit approved classification;
it cannot be suppressed with a generic “false positive.”

### 3. User-goal and metadata review

Maintain an inventory of supported user goals before defining tools. For every
deployed tool, require one goal and representative selection prompts. Automated
lint should enforce unique action-oriented IDs, required descriptions, side
effect/prerequisite/non-use statements, and ban unexplained internal terms such
as `hole`, `frontier`, `checkpoint`, generic `operation`, and MCP implementation
language. Then run an independent semantic review and golden-prompt precision /
recall evaluation; lint alone cannot prove clarity.

### 4. Policy generated from approved facts

Generate or validate the served policy against the approved inventory. The build
must fail unless all five OpenAI disclosure classes are present and every
persisted, logged, or returned user-related category maps to purpose, recipients,
retention, controls, and policy text. Verify that documented deletion mechanisms
actually delete all promised stores. Phrase-presence tests are not sufficient.

### 5. Live release and portal attestation

The [live gate](../../packages/mcp/src/submission-live-gate.ts),
[attestation codecs](../../packages/mcp/src/submission-live-attestation-schemas.ts),
and [live observer](../../packages/mcp/scripts/submission-live-cli.ts) own release,
artifact, package and portal-observation binding.

Capture the complete normalized `initialize` response hash and the portal Scan
Tools snapshot identifier.

Re-run the scan after every schema, description, Skill, policy, or authorization
change.

### 6. Requirement freshness and independent sign-off

Within seven days of submission, re-read the official URLs cited above, record the
review date and changed requirements, and update the requirement-to-test map.
Require independent sign-off for (a) privacy/data minimization, (b) tool UX and
metadata, (c) authentication/security, and (d) live-deployment evidence. Each
review report must state its scope and exclusions; “no findings” without them is
not acceptable.

The checked-in listing currently uses category `Lifestyle`
([source](../../plugins/dnd-srd-oracle/publication/submission-source.json#L1-L8)).
The current public submission documentation does not enumerate that category.
Confirm the live portal's allowed category set and select an available accurate
category before resubmission. This is a current preflight item, not an established
cause of the September rejection.

## Prioritized remediation and resubmission order

1. **Stop model-visible guest secrets.** Redesign guest state authorization or
   remove anonymous stateful persistence from the public surface.
2. **Minimize response and input data.** Remove the `requestId` echo and internal
   random-source metadata; remove/generate caller-chosen IDs; classify every
   remaining identifier and timestamp.
3. **Redesign the public tools from user goals.** Remove the meta-workflow tool,
   replace internal phase vocabulary, and split incoherent dispatchers where
   permissions or side effects differ.
4. **Resolve actual retention and recipients.** Determine OAuth table lifetimes,
   Caddy/application-log fields and retention, infrastructure processors, and a
   complete deletion path. Change implementation where a defensible policy cannot
   be written.
5. **Publish the complete privacy notice** from the approved data inventory, with
   the five required disclosure classes and usable controls/contact.
6. **Implement the live gates above**, including actual responses rather than
   TypeScript schemas alone.
7. **Deploy the exact reviewed commit**, attest live hashes, run Scan Tools again,
   inspect the imported metadata, and run all reviewer cases against production.
8. **Reply to the rejection email** requesting the exact tool, input/output JSON
   paths, and sample call for the sensitive-data and unnecessary-identifier
   findings. Include the fictional Hit Point explanation only if OpenAI confirms
   that was the trigger. Do not wait for that answer before fixing the confirmed
   defects.
9. **Resubmit only after independent convergence** on privacy, tool UX, auth,
   runtime output, and deployment evidence.

## Unresolved questions for OpenAI or the operator

- Which exact tool and JSON path triggered each sensitive-data category?
- Which app call and returned identifier produced the fourth bullet? `roll_dice`
  `requestId` is the strongest repository match, but only OpenAI can confirm it.
- Which exact names/descriptions were rejected, and was comparative-language
  feedback tied to a phrase or generic guidance?
- What fields and normal retention apply to production Caddy and host-platform
  logs?
- What are the deletion and retention rules for anonymous user, OAuth client,
  client resource, and consent records?
- Is OIDC `email` required for this Plugin's intended availability, given the
  current synthetic, unverified email cannot support workspace domain restriction?
- What exact production snapshot did the portal retain at submission time? Compare
  it with the live release and the portal's Scan Tools timestamp.

Until these are answered, they must remain recorded unknowns rather than
assumptions in an attestation.
