# Tracked schema type defect under Battle Execution #1349

The first Creation WIP typecheck exits 2 on ARM. A record without provenance is not assignable to the declared CollectionOwnedUnitRecordSchema type. The raw diagnostics, parent, patch, source hashes and new files preserve that attempt. It is not a check of a later clean commit.

AssignFieldsPreservingChecks promises Struct.Assign of the original fields, but runtime first removes provenance. Empty replacement fields therefore omit it at runtime and retain it in the TypeScript declaration. The c70 fixture already confirms runtime absence. This defeats the earlier assumption that the schema-owned alias was directly usable as metadata-free facts.

Repair both lambda annotations, preserving discriminators, brands and SRD/Published metadata. A separate local record type would hide the mismatch. Closure needs decoded/encoded compile regressions, unchanged runtime validation and independent review. No live production crash or successful grant is established here.

The separate [schema correction and old-annotation control](../schema-provenance-62b/README.md) now close that bounded type defect. This archive preserves the original failing WIP and the earlier proposed consumer contract; it does not substitute later passing output for that attempt. The proposed payload and facts-view plans remain design inputs, not proof of mechanics admission.
