# @dnd/surface

Before authoring or changing mechanics, read [content scope and licensing](../../ARCHITECTURE.md#content-scope-and-licensing)
and the [shared mechanics contract](../../ARCHITECTURE.md#authored-content).
For Mushroom work, also read its [authoring policy](../../docs/mushroom-playbook/AUTHORING.md).

## Authoring Evidence Boundary

Private mining inputs, Mechanical Correspondence, and non-public review evidence
live in the independent Private Authoring Repository. They are pre-publication
evidence, not package inputs or rules authority. This package must compile,
test, and run without a private checkout or revision.

Only approved authored source records cross into this repository. Public JSON,
traces, catalogs, and manifests are derived from those public sources.

## Executable owners

- [Surface types](src/surface/types.ts)
- [Restriction types](src/surface/stat-block-types.ts) and [schemas](src/surface/schema-spell.ts)
- [Publication commands](../../package.json)
- [Identity boundary check](../../scripts/check-authored-id-dispatch-boundary.cjs)

## Coverage resource study (#591)

The [archived study](https://github.com/dearlordylord/5e-quint/blob/825f142319b5972375807c3b5f3657555c2f3432/packages/surface/README.md#coverage-resource-study-591)
records two rejected optimizations and their measurement limits. It is historical
evidence, not the current package cost or a standing profiling task.

## Independent publication evidence

Portable cases join [separately authored expectations](portable-cases/srd-surface-independent-expectations.json)
to production observations. The generator checks case, schema, and dependency
digests before using the expectations. Generating expected results from the same
production walk would remove that independence.

The [publication-delta verifier](src/surface/publication-delta-verifier.test.ts)
compares a pinned historical certificate and snapshot for diagnosis. It is an
opt-in historical comparison, not current content admission.
