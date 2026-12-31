# Architecture

Start here for project-wide decisions. Read the sections below before
proposing a design, including when resuming a design discussion.
Use the [context map](CONTEXT-MAP.md) to find the relevant vocabulary,
rulings and package contracts. Check the [decision records](docs/adr/README.md)
for the status of a proposal before treating it as current behavior.

## Reading And Formalizing Rules

These principles apply whenever we read rules: during domain discussion,
content authoring, formal modeling, implementation, testing, and review.
They are not an exhaustive list of valid reasoning methods.

When a calculation implements a named game rule, use a shared procedure named
for that rule. For example, express the SRD's Round Down rule as
`roundDown(damage / 2)`. Keep any exception with the rule that grants it.

When you ask a person to decide a D&D rule, quote the exact SRD sentence with file
and line from `.references/srd-5.2.1/`. Say where it is silent or ambiguous, give
the readings and your recommendation, and say what the engine does today. If the
text decides it, don't ask: follow it and say so. In durable
[assumptions](ASSUMPTIONS.md), use section anchors instead of line numbers.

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

Public shipped content is SRD 5.2.1. The one exception is the end of the
Telekinesis spell's last sentence: SRD 5.2.1 breaks off there, so it is completed
from SRD 5.1 (CC BY 4.0) and marked in place. A future non-SRD collection needs its own
provenance and distribution policy. Public non-SRD mechanics examples must use
visibly synthetic identity and structured mechanics; do not copy official names,
source citations, page references, prose, lore, examples, artwork or identity
taxonomy. An official source citation requires a redistributable source under
the record's declared license. Closed-source identities belong only in private,
unshipped import diagnostics.

[LICENSE](LICENSE) and [NOTICE](NOTICE) own licensing and attribution.
[Downloaded research inputs](scripts/qa/QA_README.md) never supply publishable content provenance.
[Mushroom AUTHORING](docs/mushroom-playbook/AUTHORING.md) owns its specific
public/private authoring policy.

## Authored Content

**Core must work without Shield.** Imagine the catalog omits that spell and a
user supplies a private Reaction that adds 3 to AC on a hit. The same attack
procedure must recheck the hit using the supplied effect. A privately authored Unit made
of supported mechanics must work without a new Core branch, public copy of the
Unit or teaching Core its name or ID. This applies equally
when designing a replacement interpreter or authoring language. Keep the trigger
and bonus in the Unit and the hit recheck in Core.

Content authors describe Units in Dhall. Surface expresses the rules a Unit
or Stat Block supplies. Core owns shared procedures such as making an attack.
To place a rule, ask what would still apply if you removed the Unit.

- **Use a supported mechanic.** Adding a Unit should require only its data.
  For example, [Shield](packages/surface/content/shield.dhall) specifies its
  Reaction triggers and effects. Core checks whether the attack still hits
  after the Reaction. Another example is the [Greater healing potion](packages/surface/content/magic_item_potion_of_healing_greater.dhall),
  which supplies parameters to a [shared Dhall function](packages/surface/content/_potion_of_healing.dhall).
- **Extend Surface.** If a rule needs a new relationship, describe what the
  data means and where it is valid. A choice that requires an attack hit
  must not apply to falling damage. Check that the author can publish the
  whole sequence, including when an earlier choice takes effect.
- **Implement the mechanic in Core.** Give the construct an interpretation
  that other Units can use. Test it with another Unit and an ineligible
  caller. Check what the next author would have to change.

Code specific to a single SRD Unit is a last resort for missing mechanics,
never for a Unit using supported mechanics. Identify the missing
behavior and explain why a shared construct would be a poor fit. Users
should be able to supply their own licensed material without the source
code naming those Units. The [publication boundary](packages/surface/README.md#authoring-evidence-boundary)
and the identity checks still apply.

[Surface types](packages/surface/src/surface/types.ts) own authored Unit and
Stat Block records. The [identity boundary check](scripts/check-authored-id-dispatch-boundary.cjs)
rejects recognized identity selectors and owns its explicit exceptions;
[battle runtime](packages/battle-runtime/README.md) owns execution boundaries.

[Continuing an action after a Reaction](docs/design/battle-execution/README.md)
records the investigation in #1349. It compares proposed ways to resume a
procedure and identifies the choices still open. The current contract is in
[ADR 0009](docs/adr/0009-battle-continuation-checkpoints-and-frontiers.md)
and [ADR 0010](docs/adr/0010-battle-pending-procedures-derive-from-execution-requests.md).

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

Each kind of check answers its own question. Passing one says nothing about the
others, so none of them makes another redundant. Lean, unit tests and MCP play
do not replace Quint-to-production MBT. Never cut that bridge for speed.

- **Quint proofs** ask whether a formal spec is consistent with itself. They
  don't run TypeScript. The [QNT proofs workflow](.github/workflows/qnt-proofs.yml)
  runs most of them.
- **Quint model-based testing (MBT)** asks whether production TypeScript does
  what the spec does. It replays traces of one small slice of the rules
  ([forest of slices](docs/adr/0001-forest-of-qnt-slices.md)) against the
  runtime. This is the bridge that carries what is proven about a spec over to
  the code, as far as the traces reach.
- **The Lean battle core** ([formal/lean-battle-core](formal/lean-battle-core/README.md))
  asks about whole battles: many features combined, and laws that hold over them. It is a second implementation of the battle rules,
  compared with the TypeScript engine. It doesn't cover character creation,
  sheets or the MCP dialogue. It is meant to run nightly or by hand, not on each
  PR, because new authored content can break its translation.
- **MCP play** asks whether a table can use a capability through the tools,
  answering only what they ask
  ([when a capability is ready](CONTRIBUTING.md#when-a-capability-is-ready)).
  It doesn't show that the runtime matches a spec beyond what was played.

An MBT driver is that bridge only if it calls production code and takes its
expectations from the spec that owns the rule. A clone that runs no production
code, or a copy of expected values cut off from its spec, is not. A one-step
lookup with no choice to explore belongs in a contract test. Repair or move such
a driver and keep what it checked. Don't just delete it,
unless it never called the engine and so checked nothing.

This is the target, not yet the state:

- CI runs every MBT file on each PR ([workflow](.github/workflows/mbt.yml)), but
  the [known red tests](scripts/mbt-known-red.json) do not fail it, and the
  [known unreached actions](scripts/mbt-known-unreached.json) are not checked.
  [Verification](docs/agents/verification.md) says how to run and repeat it.
- Many existing drivers don't meet the rules above.
- The [closure gate](scripts/check-mbt-driver-closure.cjs) limits what a driver
  may import, to keep traces fast, and can push a driver to copy values instead
  of importing their owner. If a repair doesn't fit the limit, say so in the PR
  instead of adding a copy.

[The MBT epic](https://github.com/dearlordylord/5e-quint/issues/1435) tracks the
gap. [Battle proof checks](packages/battle-runtime/README.md#quint-mbt-and-raw-parity)
links the battle obligation registry.

## Saved Data

Saved characters and Play Sessions carry no compatibility promise. A change may
make older saves fail to load. Whoever deploys deletes or rewrites the saves
that no longer load. [Old Saves](CONTRIBUTING.md#old-saves) says what this means
for a change and its review. Deployment recovery follows the
[operator runbook](operations/public-mcp/README.md#rollback).
