# Architecture

[CONTEXT-MAP.md](CONTEXT-MAP.md) routes domain and package authorities.

## Reading And Formalizing Rules

These principles apply whenever we read rules: during domain discussion,
content authoring, formal modeling, implementation, testing, and review.
They are not an exhaustive list of valid reasoning methods.

The local SRD 5.2.1 text is the rules authority. Read the relevant passages
together, including general rules, defined terms, and specific exceptions;
neither existing code nor a passing formal model establishes the intended
meaning of the source. A missing implementation is not evidence that the
rule itself is ambiguous.

Use proof by contradiction when comparing readings: assume the competing
reading, derive its consequences, and check whether they contradict an
applicable rule or explicit exception. State the premise, the conflicting
passage, and the conclusion. Explicit return, resource-creation, or exemption
clauses can expose what a proposed general reading would imply. If the only
consequence is that a clause becomes redundant, record that as supporting
evidence rather than a conclusive contradiction: the clause may be explanatory.
Search for counterexamples to the preferred reading as well.

Distinguish what the text states, what follows from the reasoning, and what
the model must choose. Record a concrete ruling and its evidence in
`ASSUMPTIONS.md` when the SRD leaves a choice open. Other editions and non-SRD
sources may inform rules discussion, with their revision and publication
status identified; they do not override SRD 5.2.1 or expand the shipped content
boundary. Keep protected examples and non-public source evidence private.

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

## When A Capability Is Ready

A capability is ready when the table has played it itself. The table is whoever
runs the game, a person or an AI host.

Played means through the MCP tools, on both tool surfaces, from the act the
tools offer to its last consequence: `end_battle` for a battle, the changed
sheet for a character. The play answers what the tools ask and volunteers no
fact that they don't ask for. A capability that needs a direct call, a prepared
draft or a volunteered fact isn't ready, whatever its model and its runtime
tests say.

This is the basic check of our swarm testing. No scope is too small for it.

## Saved Data

Saved characters and Play Sessions carry no compatibility promise. A change may
make older saves fail to load. Contributors add no compatibility shims,
migrations or legacy replay rules for them. Reviewers do not ask for any of
these, or for a release note about the break, and do not hold a PR for them.
Whoever deploys deletes or rewrites the saves that no longer load.
