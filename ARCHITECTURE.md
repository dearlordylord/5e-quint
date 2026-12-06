# Architecture

[CONTEXT-MAP.md](CONTEXT-MAP.md) routes domain and package authorities.

## Content Scope And Licensing

Public shipped content is SRD 5.2.1. A future non-SRD collection needs its own
provenance and distribution policy. Public non-SRD mechanics examples must use
visibly synthetic identity and structured mechanics; do not copy official names,
source citations, page references, prose, lore, examples, artwork or identity
taxonomy. An official source citation requires a redistributable source under
the record's declared license. Closed-source identities belong only in private,
unshipped import diagnostics.

[LICENSE](LICENSE) and [NOTICE](NOTICE) own licensing and attribution.
[Mushroom AUTHORING](docs/mushroom-playbook/AUTHORING.md) owns its specific
public/private authoring policy.

## Authored Content

[Surface types](packages/surface/src/surface/types.ts) own authored Unit and
Stat Block records. Authored content, provenance, runtime execution facts and
presentation remain separate responsibilities. Production execution dispatches
on typed support/procedure facts. The [identity boundary check](scripts/check-authored-id-dispatch-boundary.cjs)
rejects recognized identity selectors and owns its explicit exceptions;
[battle runtime](packages/battle-runtime/README.md) owns execution boundaries.

## Runtime Boundaries

Keep canonical authored facts in Surface and reducer state in its owning
runtime. Strengthen that owner's API instead of adding another executable
content language, parallel MCP state, duplicate registry or compensation
adapter. Character and battle state ownership remains governed by
[the ownership contract](docs/adr/0002-character-creature-monster-ownership.md)
and [battle runtime](packages/battle-runtime/README.md).

## Spatial Modeling Frontier

The caller supplies spatial observations and chooses geometry, targets, routes,
commands and companion tactics. Reducers consume explicit facts and apply
RAW-fixed mechanical consequences and defaults. Promoted runtimes and MCP do
not infer geometry or own grid, pathfinding, sight/cover or adjacency caches.
The optional [tactical-space adapter](packages/tactical-space/README.md) remains
outside runtime and Target SDK completeness.

Supply one authoritative fact for an exact pending question and its lineage;
contradictory or stale facts are invalid. Stored facts name the supplied
observation and do not authorize deriving further geometry. Adjudication that
the product neither models nor consumes must not create artificial runtime
holes, state, support profiles or outcomes.

## Rules And Proof Authority

Establish rule semantics in the owning formal model before implementation.
Expected Quint results must not come from TypeScript under test; independent
RAW-backed expectations and focused witness responsibilities belong to
[the battle proof owner](packages/battle-runtime/README.md#quint-mbt-and-raw-parity)
and [the slice architecture](docs/adr/0001-forest-of-qnt-slices.md).
