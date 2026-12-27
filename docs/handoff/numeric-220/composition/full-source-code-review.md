# #220 seven-field full source CODE review

**ACCEPT bounded authored schema source; publication qualification pending.** Same independent CODE reviewer as schema-pin review, counted once. Current CONTRIBUTING read. No source edits, tests/compiler/SDK/build or resource queue by reviewer. Exact worktree `/workspace/typescript/igor-a-220-current`, HEAD6169452c1866219c5790b3adfbd461b31b86ffd6 plus MERGE7b6252fdcbcbf6fc3bf53778e9be69e516a64608. All seven authored index blobs independently equal the frozen616 source, hashes below. Derived files currently regenerating are excluded from this verdict.

Production changes are precisely seven schema fields: two class-choice atLevel fields use canonical ClassLevel (integer1..20), range normal/long and restriction feet use existing DistanceFeet (integer0..MAX_SAFE), and charge min/max use the existing Surface0..9 vocabulary. No redundant numeric brand, coercion, clamp, migration, geometry rule or new primitive. The private CastingLevelSchema is a literal-vocabulary schema, not another domain representation. Charges/counts are deliberately untouched; min/max relational ordering and normal/long ordering are not silently added to this bounded change.

Brands propagate from canonical schemas through inferred decoded types; JSON encoding remains numbers for branded class/distance values. Spell levels retain their existing closed numeric-literal union. Test fixtures use checked canonical constructors for valid class/feet inputs instead of casts, preserving existing expected tracer strings/counts/branch behavior. Schema tests explicitly cover rejection of negative/fractional/unsafe feet, invalid casting levels and class21, positive boundary roundtrips and encoded types. No normal consumer algorithm or Core attack procedure changes. Authored Surface boundary remains owner of these records.

Actual causal artifacts report clean41PASS, isolated omission17 intended expected-throw failures plus24controls, restored41PASS; source/installed restoration recorded. Those17 failures discriminate newly tightened upper class thresholds, distance integer/bounds and closed casting levels; not every existing invalid-class test newly fails (old positive-integer checks already caught others). This is decoder sensitivity, not type/public/engine proof. Initial source/static inspection agrees with these assertion semantics; no execution was performed here.

The new MCP file is an executable public-play candidate with actual Table/session/returned subjects and target holes, refusal/cancel/reopen/damage/reaction checks. Existing old four MCP failures are NOT repaired or green by this source acceptance. Literal Javelin selector/old expertise premises can be stale against current menus; any actual failure must be diagnosed and minimally corrected/reviewed before claiming those plays. Current types, full derived generation pair, API output and new actual four public plays are pending, not borrowed from historical source. Do not treat fixture source or natural declarations as completed public consequences.

Only approved independent metadata delta remains schemaSha256213cff561a985e8bcc21671b2905aa75db3a26ad3a27081c6144a61481de985e; preserve all47 case inputs/outcomes and dependency contract. This source ACCEPT is not approval of changing derived bytes, new API output, whole#220 closure or PR readiness. Those receive separate final delta reviews after actual settlement.

## Exact authored SHA256

- `packages/battle-runtime/src/battle-runtime-druid-wild-shape.test.ts`: `1d1a87dba6fa5b20f48ac26dae8ecf11be545f9406e52f195c4f417f9b6f88d6`
- `packages/character-creation-runtime/src/class-level-scaling.test.ts`: `bb6c9d41f373ee71ebeaf5785c03ffa08b7e240ebc963ff5c3cb120fb393756e`
- `packages/character-creation-runtime/src/discovery-branch-boundaries.test.ts`: `428572da28c17ba16004786488d1a4e39aebb8eea403ef4f34ea814641e15799`
- `packages/mcp/src/checked-numeric-boundaries-play.test.ts`: `697c25faf357705a2eb268088e1d3de5e7213c5612780791cbe619a8ab9d3678`
- `packages/surface/src/interpreter/tracer-rule-labels.test.ts`: `65538be948ef622db20ef9b999dda395dca8142e7b9990bfc64764bb68bbe773`
- `packages/surface/src/surface/schema-base.test.ts`: `b63b02cee60d79e813f8d78915786e8dacc3a26611cde3aa4bb14bc246f1676e`
- `packages/surface/src/surface/schema-base.ts`: `b04883a197069d712989612fcadd834539f6c6e1607847bd5aacb1db7bfae32e`
