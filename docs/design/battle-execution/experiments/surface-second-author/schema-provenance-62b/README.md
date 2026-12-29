# Correct collection-owned record types

The first Creation facts-view check exposed a schema type error. The runtime codec removes collection provenance, but its decoded and encoded TypeScript types retained that field. The earlier read-only contract incorrectly assumed those types agreed.

Control `6c905da963cf9e0ce400aa25bfae15ac03cdded6` adds compile-time assertions to the old schema. The ARM Surface typecheck fails with exactly two TS2554 diagnostics at those assertions. Fix `62b3d608eae502370783f9da553b558661e5fc4c` changes both HKT return annotations to assign fields after omitting provenance. The runtime decoder is unchanged.

On the fixed clean source, full Surface types and 273 cases across seven files pass, with pinned Dhall 1.7.12. Before and after identity, status and hashes were captured under the same resource lock. The archives retain original logs, commands and exits. Independent review allows transferring the fix and regression test to the Creation prototype.

This proves the schema type correction. It does not prove character grants, mechanics admission, Runtime use or a production publication. Production defaults are unchanged.
