# Character Creation Runtime

Executable workflow owners:

- [Discovery](src/discovery.ts) and [source-addressed hole IDs](src/hole-factories.ts).
- [Batch validation and application](src/fill-reducer.ts).
- [Finalization](src/finalization.ts) and [support boundary](src/support-gates.ts).
- [Reducer examples and checks](src/index.test.ts).
- [Package vocabulary](VOCABULARY.md) and [domain vocabulary](../../UBIQUITOUS_LANGUAGE.md).

Keep authored provenance in Surface; runtime support is a separate admission
boundary. Reuse the Surface catalog rather than creating another runtime catalog.

When changing hole sources, option cardinality, support admission, or equipment
ownership, review discovery, fill acceptance, finalization, and the matching
character-creation parity model together. Equipment ownership precedes loadout;
loadout choices converge by slot rather than by every owned item identity.
