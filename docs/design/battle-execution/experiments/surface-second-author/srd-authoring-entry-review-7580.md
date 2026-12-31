# Second author entry at 7580abf05d

Source inspection only. The Mushroom probe did not exercise the SRD authoring
entry and its per-member provenance refusal must not be attributed to SRD.

- **SRD source and citation.** `packages/surface/content/rogue_sneak_attack.dhall:14–21`
  explicitly authors both the ID and the member’s `{ kind = "srd-5.2.1", section = ... }`.
  Its existing JSON peer has member provenance. A copy with only a distinct ID
  and the same genuine Sneak Attack citation would retain it. Discovery takes
  every non-underscore Dhall file in the content directory
  (`scripts/surface-content-peer-discovery.ts:8–17`), the peer generator compiles
  each one (`scripts/generate-surface-content-json.ts:18–35`), and Dhall is
  serialized with `--omit-empty` (`scripts/check-surface-content-json-sync.ts:181–189`).
  The aggregate decodes each peer with `decodeUnitRecordSync`, retains
  `srd-5.2.1` provenance, and rejects duplicate IDs
  (`scripts/srd-unit-aggregate.ts:96–121`). Public excerpts resolve by
  `provenance.section` and preserve the rest of the member record
  (`scripts/srd-surface-publication-artifacts.ts:182–228`).
- **Membership and grant.** Adding a Dhall peer alone does not install it.
  The checked-in `srd-unit-publication-membership.json:139–140` under
  `packages/surface/src/surface/` selects the IDs for the aggregate. Add the
  new source ID there, or replace the old ID for a rename. A listed ID lacking
  a peer fails with “SRD Unit publication member … has no canonical strict
  JSON peer” (`scripts/srd-unit-aggregate.ts:24–36`). Change the level-1
  `featureGrants[].unitId` in `packages/surface/content/class_rogue.dhall:24–32`
  and the level-5 follow-up’s `mechanics.trigger.sourceUnitId` in
  `packages/surface/content/rogue_cunning_strike.dhall:42–47`. Both are
  declared Unit references accepting nonempty IDs
  (`packages/surface/src/surface/schema-nonspell.ts:1900–1903,4058–4065`).
  At character finalization the ordinary catalog resolves the Class Unit and
  reads earned grant IDs by level
  (`packages/character-creation-runtime/src/finalization.ts:3564–3570,3582–3594`).
  Production installs the generated SRD Unit collection
  (`packages/surface/src/surface/unit-catalog-data.ts:13–17`,
  `packages/mcp/src/composition-root.ts:65–85`). This is an existing
  declarative authoring route with no TypeScript Rogue override. It requires
  a repository content and membership change followed by regeneration and
  review. The shipped corpus policy still applies
  (`ARCHITECTURE.md:35–51`). This was traced, not regenerated or played.
- **Mushroom and fixture scope.** Mushroom stores provenance at the collection
  level, its declaration and published reference already work, and the
  production catalog builder takes `SrdUnitCollection[]` only
  (`packages/surface/src/surface/unit-catalog-core.ts:625–626`). The existing
  test-provenance bridge supplies valid synthetic members and proves fragment
  admission/payment, including the unrelated source control through the
  test MCP catalog. It stays in place. Neither the fixture bridge nor
  the Mushroom refusal establishes a gap in the SRD route.
