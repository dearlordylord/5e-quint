# Mushroom Unit from publication to a character grant

Read-only inspection at `b2ac5224ec68b40fb3a533e9c25f866924b34486`. No new decoder, installer, or play run. The non-hit Core experiment and current qualification can continue independently.

The existing published two-Unit relationship is already usable as data. The first obstacle is installing collection-owned members with the other Units. The second is reaching those members through a grant the character actually earns. Installing a Unit alone does not give it to the player. Catalog ownership, globally unique identity, and provenance-neutral option discovery belong to the [Mushroom architecture](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/docs/mushroom-playbook/ARCHITECTURE.md). Use only the checked-in synthetic example or independently authored synthetic records. Keep ownership and publication approval separate from Runtime eligibility. [Authoring policy](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/docs/mushroom-playbook/AUTHORING.md)

## Inputs and existing paths

Use the complete checked-in JSON `packages/surface/fixtures/hit-dice-relation.surface.json` as the starting document. The relevant original values are:

```json
{
  "unitCollection": {
    "provenance": "mushroom-playbook"
  },
  "statBlockCollection": {
    "provenance": "mushroom-playbook",
    "statBlocks": []
  }
}
```

Keep the actual `unitCollection.units` array from that file, including `synthetic_reef_edge`, `synthetic_reef_followup` and `synthetic_plain_edge`. The first declares an optional, same-as-attack, level-scaled d6 rider with Sneak Attack eligibility. The second names it with the following existing trigger:

```json
{ "kind": "deal_sneak_attack_damage", "sourceUnitId": "synthetic_reef_edge" }
```

Trip retains the one-d6 cost in that published member. Use this complete JSON, not the excerpt above, in a future probe. Add no provenance field to the three members. For a second author, change their collection keys and names and the dependent `sourceUnitId` before publishing. [Actual fixture JSON](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/fixtures/hit-dice-relation.surface.json#L47)

- `decodeMushroomCollections` already strictly decodes both families, and checks duplicate identities within the Mushroom publication. `mushroomCollectionFacts` produces family maps and manifests for that publication. These maps are not installed product catalogs. [Publication schema](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/src/surface/mushroom-collections.ts#L63) · [Publication maps](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/src/surface/mushroom-collections.ts#L154)
- `installSrdSurface` already owns the atomic pattern of decoding, building both catalogs, mechanics admission, and either returning the pair or refusing. Its current input and output are SRD-specific. `buildUnitCatalog` takes only `SrdUnitCollection[]` and returns APIs typed to `UnitRecord`, which expects record provenance. MCP currently builds the SRD Unit catalog directly and uses the SRD Stat Block catalog. Reuse these builders' reference/grant readers and installer sequencing. A private adapter that shadows the SRD builders would defeat the identity policy. [Installer](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/src/surface/catalog-install.ts#L117) · [Catalog types](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/src/surface/unit-catalog-core.ts#L33) · [Unit builder](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/src/surface/unit-catalog-core.ts#L625) · [MCP composition](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/mcp/src/composition-root.ts#L63)
- The current two-surface test installs synthetic records by adding `synthetic-test` member provenance and overlaying `class_rogue` with fixture grants through a test-specific `unitLibrary`. Keep that evidence as a fixture. It does not make the overlay an ordinary installation or grant authorization. The separate SRD alias play already established that existing class grants reach a differently named qualifying source through the ordinary SRD catalog. [Fixture overlay](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/mcp/src/hit-dice-relation-play.test.ts#L36) · [SRD alias result](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/docs/design/battle-execution/experiments/surface-second-author/README.md#L66)

## Two typed shapes

**A. Carry collection ownership in the installed entry.** Proposed internal data type:

```ts
type InstalledUnit =
  | { record: SrdUnitRecord; owner: SrdUnitCollectionRef }
  | { record: CollectionOwnedUnitRecord; owner: MushroomUnitCollectionRef };
```

The names of the owner refs and collection-owned alias here describe proposed types. Their values are derived from a successfully decoded publication in composition, never from authored member fields. Catalog construction validates and indexes entries globally, keeping one Unit lookup by ID and one Stat Block lookup by ID. At first project a provenance-neutral installed Unit fact view for the existing character and battle readers, preserving the record's mechanics and typed dependency references. Attribution reads the installed entry's owner, with SRD citations available from the genuine SRD record. No reducer needs the owner. Scope the first executable conversion to the existing fixture record kinds. Identify every caller that currently requires record provenance before widening the ordinary catalog type. Never use casts to tell such callers the new record has SRD provenance.

**B. Materialize effective provenance at installation.** Proposed boundary-only type:

```ts
type EffectiveProvenance =
  | { kind: "srd-member"; citation: SrdProvenance }
  | { kind: "collection-member"; owner: MushroomUnitCollectionRef };
type InstalledUnitRecord = UnitFacts & {
  effectiveProvenance: EffectiveProvenance;
};
```

The catalog materializes the second arm once from the collection owner. Record-style internal consumers can access attribution without an extra entry lookup. A provenance-neutral facts view still goes to reducers. The effective record must have a distinct type/codec and remain an installed value. The current member `ProvenanceSchema` admits SRD, xphb and synthetic-test with a section string. Reusing it would invent a citation, or extend the authored member format so that ownership can be claimed by a record. Avoid both. Do not serialize the derived field into publication JSON. [Member provenance codec](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/src/surface/schema-base.ts#L1116)

Recommend **A**. It maintains the original authority boundary and offers a single install-time place to reject duplicate IDs across both families and owners. It also keeps the collection dependency edge available for inspection without teaching the engine about collection provenance. If catalog readers require typed member provenance for input validation, record the first such caller and split authored validation from the installed mechanics projection. B becomes useful only if existing tooling needs a record-shaped attributed **projection** and that projection can stay out of serialized documents and reducer state. Neither option adds a parallel catalog, source registry, event bus, or dispatch keyed by Unit name.

## Character grant and falsifiable next result

Existing grantees come from a class's `featureGrants` and its actually selected subclass's `featureGrants`. Existing subclass discovery uses authored `subclassChoices[].options` on the selected class and checks subclass ownership by class name. Adding a collection to the catalog does not automatically expose its subclass or append grants to the stock Rogue. Confirm the creation support profile as well. Do not copy the test overlay into product composition or shadow an existing SRD class. [Grant schema](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/surface/src/surface/schema-nonspell.ts#L4809) · [Discovery and selection](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/character-creation-runtime/src/discovery.ts#L699) · [Level gains](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/character-creation-runtime/src/character-build-advancement.ts#L4914)

1. First future probe installs the unmodified fixture document beside the ordinary SRD catalogs using the extended installer and reads the two Units by their exact IDs. Check that the Unit and Stat Block pair fails atomically on a conflicting ID, with both owners identified. Check the relationship through matching real lookup, and verify inspection reports collection provenance while selected mechanics do not carry it. Do not claim any character received the feature yet.
2. For the first **grant** probe, try existing supported class/subclass progression with a distinctly identified synthetic test owning class/choice that actually names a synthetic subclass or feature. A concrete grant payload for a separate synthetic Rogue-class fixture would be `"featureGrants": [{"level":1,"unitId":"synthetic_reef_edge"},{"level":5,"unitId":"synthetic_reef_followup"}]` alongside the other necessary authored class facts. Treat that as a test-only source in an isolated fixture collection, subject to current class discovery/support-profile admission. No product corpus change and no second ID equal to `class_rogue`. An approved authored choice edge could alternatively grant through the existing subclass path. If neither synthetic class discovery nor a lawful authored choice edge passes with the unchanged SRD installed, stop at that missing edge. A host injecting grants directly into a character proves neither ordinary acquisition nor publishability.
3. After the grant actually appears in normal level progression, test a qualifying weapon hit. The 3d6 named source pays 1d6 and rolls 2d6, then Trip offers its Dexterity save. An explicit unrelated 3d6 reference to `synthetic_plain_edge` with missing Sneak Attack eligibility is the cheap admission refusal. The strongest separate case grants a second **equally eligible** same-as-attack 3d6 source with a different Unit ID and independent occurrence. Leave the follow-up pointing at the first. Decline the first and accept only the second: no Trip; if both are accepted, Trip can charge only the first, leaving the second at three dice. A matcher keyed by d6, family or availability alone would let the second pay. Stop at the first earlier ambiguity if native play cannot expose both eligible sources; that test is still open. Runtime's existing admission checks source eligibility and size, then resolves the selected Unit ID to its procedure reference. Do not change the Core rule to identify the corpus or pool by authored name. [Source admission](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/battle-runtime/src/character-execution-admission.ts#L664) · [Bound execution reference](https://github.com/dearlordylord/5e-quint/blob/b2ac5224ec68b40fb3a533e9c25f866924b34486/packages/battle-runtime/src/character-execution-admission.ts#L2556)

A second author changes member keys, names, the trigger's Unit ID and the grant references in their own authorized authored selection path. They publish the collection without fake SRD citations. The installer validates inventory and ownership; character progression owns access; battle admission owns the qualifying dice relationship. No new Core branch is justified for these changes. Keep migration, actual Mushroom corpus admission, new public deployment, MBT and MCP play scope separate.
