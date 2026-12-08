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
Stat Block records. The [identity boundary check](scripts/check-authored-id-dispatch-boundary.cjs)
rejects recognized identity selectors and owns its explicit exceptions;
[battle runtime](packages/battle-runtime/README.md) owns execution boundaries.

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

## Executable owners

Quint expectations come from RAW and recorded assumptions, independently of the
production TypeScript results being compared. Deriving expectations from those
results would make a parity check confirm its own implementation. When composition
needs a stronger fact, strengthen the owning runtime contract and its proof before
passing that fact through callers.

[Battle proof checks](packages/battle-runtime/README.md#quint-mbt-and-raw-parity)
and the [slice gate](scripts/check-mbt-driver-closure.cjs) retain their scoped
executable checks.
