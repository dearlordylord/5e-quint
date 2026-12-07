# @dnd/mcp

[Client connection](../../plugins/dnd-srd-oracle/README.md),
[deployment and rollback](../../operations/public-mcp/README.md), and
[npm distribution](../../distribution/mcp/README.md).
See [package.json](package.json); discover contracts through `describe_mcp_workflow` and the returned schemas.

## Caller responsibilities

Retain the selected Play Session handle. Let the player choose; discovery supplies
legal choices, not consent. Catalog presence does not imply executable support.
A ready Build may still need finalization inputs. Loadout success does not establish Battle admission.
Use returned owned equipment references; when moving a weapon to the off hand,
pass its returned main-slot reference. Omission retains a loadout slot; `null`
clears it.

For ChatGPT Battle calls, copy the selected `readyCalls` arguments unchanged and
add only the selected `playSessionId`. Do not automatically retry or decline. After rejection or staleness, read current Battle state before choosing again. A choice absent from `readyCalls` may remain available through the
canonical frontier. Supply requested table facts rather than inventing them;
an empty object-facts array means the table confirms none, whereas omission does
not answer. Follow the current request's `fillSchema` for later inputs.

The checkpoint owns applied HP, resources and effects. Pending work can coexist
with committed Reactions. Raw dice and narration do not apply outcomes. A client
map must distinguish table-supplied positions from runtime facts and display
checkpoint HP and effects. Do not infer Knock Out from Unconscious, maintain a
second combat HP total, or infer elapsed seconds or a RAW ending condition from
`end_battle`.

Supply final Initiative scores, including companions; MCP does not interpret
roll mode or calculate those scores. Rest timing uses cumulative rested ticks:
derive adjacent intervals without counting time twice and include interruptions
and the final resumed segment together. The server cannot establish truthful table history.

`roll_dice` advances the session sequence on every accepted call. Do not
automatically retry an uncertain result: another call can roll again. Sampling
is reproducible and non-cryptographic, with no commit/reveal fairness.

## Boundaries requiring review

[Composition](src/composition-root.ts) shares Surface catalogs and runtime owners;
MCP must not grow private catalogs, support lists, rules tables, projection
helpers or parallel runtime state. Surface authored facts and Unit identity do
not establish runtime executability. A host choosing a narrower creation support
profile must make that product boundary visible to clients.

[Codecs and projections](src/play-session-model-facing-schema.ts) own result
shapes. Do not introduce parallel result models or persist derived capacities as
independent state. Current codecs do not constrain every future architecture change.

[Operation accounting](scripts/operation-accounting.ts) is opt-in; generated reports must
not become committed configuration. Overlapping family counts are not unique action/tool totals.
Local `needsHoles`, declared owner returns and empty caller lists do not prove
transitive reachability through dispatch, callbacks, interrupts or replay.
Continuation-schema narrowing needs that evidence. New execution pathways need
architecture review of the audited families. Reference gateways must resolve to
concrete procedures/actions; routing does not replace engine admission, ownership,
timing or resource checks.

## Release evidence and limits

Acceptance tests use production tools and catalog-backed discovery.

[Recovery tests](src/recoverable-play-session-protocol.test.ts) and
[protocol tests](src/mcp-protocol.test.ts) qualify their exercised paths; local
transport parity does not establish live HTTPS health. Run the staging smoke
against the actual candidate endpoint. A Gateway token gates that Gateway and
must still be rejected as an application `play-sessions` credential.

Storage conversion requires stopped writers and a pinned source materializer;
never invent missing historical choices or facts. Follow the
[migration kit](../../operations/public-mcp/migrations/README.md) and qualify
prepared source/target bundles before deployment. Ordinary tests do not install
historical dependencies.

[Dialogue evaluation](scripts/dialogue-evaluation/run.mjs) is opt-in. Fresh
conversations qualify a final candidate; resumed checkpoints diagnose failures.
`apiFunctionBridge` evidence does not certify native remote MCP ingestion, OAuth
or the installed widget host. `codingAgentMcp` evidence does not certify the
installed widget or native Code Interpreter. Mechanical completion, sampled dice,
rejected calls and live visual evidence remain separate. Voluntary cessation and
absence of contradictory hostility require independent semantic judgment;
hash/quote/participant checks do not prove that judgment. Uncertainty cannot
establish completion, and semantic review cannot override dice, rejection,
source or visualization failures.
