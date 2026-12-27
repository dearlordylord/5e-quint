# #220 seven-field authored source RULE review

ACCEPT bounded authored source; no new source RULE blocker found. Same independent RULE role once. Reviewed the exact seven blobs below, all independently verified literal-equal to6169452c1866219c5790b3adfbd461b31b86ffd6 in the current composition. Compared the authored branch delta against its common ancestor with target7b6252fdcbcbf6fc3bf53778e9be69e516a64608 and inspected actual current domains. Target brings substantial unrelated work; none of that inherited work or currently-running derived output is approved by this report. Read current origin/master CONTRIBUTING, original220 body and actual author scope comment8090638416. No product edits, compiler, Vitest, SDK or other execution by reviewer.

## Rule contract

Production changes only schema-base.ts. ClassLevelChoiceCount's additional/total threshold fields reuse canonical ClassLevel, integer1..20, leaving initial/choose/total PositiveInteger counts untouched. Thus count99 remains valid; it is not accidentally reinterpreted as a level. Class-level axis is explicit in these two shapes, not a claim that all generic axis-indexed threshold schemas are repaired. Existing consumer fixtures use ClassLevel.make for3/2/9, with tracer labels unchanged, rather than adding duplicate consumer validators or branded JSON objects.

WeaponRange.normal/long and visible-target restriction.feet reuse DistanceFeet, integer0..MAX_SAFE_INTEGER. This preserves zero and ordinary authored distances and numeric JSON, rejects negative/fractional/unsafe integers, and does not infer table coordinates or sight. No normal<=long relation or further movement/range geometry contract is introduced. charge_cast endpoints reuse canonical SURFACE_SPELL_LEVELS0..9, including cantrips; charge casting does not justify imposing spent-slot1..9 semantics. baseCharges/perLevelCharges and unrelated signed/count scalars remain unchanged. No new redundant primitive/domain collapse, compatibility layer or mechanics is introduced. Shared owns reusable primitives; Surface parses authored specific fields and consumers receive checked projections.

## Tests and causal evidence

Schema tests cover negative/fractional/out-of-range endpoints, valid boundaries1/20 and distance0/MAX_SAFE, literal0/9 casting bounds, encode/decode equality and parsed/encoded type distinctions. Count99/zero-count and charge zero-increment controls preserve their separate domains. Tracer test expectation strings remain meaningful and consumer fixture adaptations retain their original scenario assertions. These are finite domain checks, not proof of every generic numeric shape listed by220.

Read causal-01/root-verification.json: clean41/41; isolated omission of exactly seven constraints selects41 with17 intended assertion failures and24 controls passing; restoration41/41 and exact source/installed restoration. The failures are9 invalid distances,6 invalid casting levels and2 threshold21 cases; old PositiveInteger already rejected negative/zero/fractional levels, so those remain controls. This is meaningful decoder causality, not test setup error or every new test failing. No new test execution was performed for this review.

The MCP fixture contains two scenarios per surface: Rogue noninitial expertise level5→6 with duplicate-choice refusal/unchanged sheet, valid advance and saved reopening; offered Javelin30/120 with121 rejection/current question retained, actual cancellation, valid20 retry/reopening/Reaction and HP consequence/menu checks. These are intended observable assertions, not execution evidence. The new seven-field decoder constraints add no new table question. These public scenarios do not individually exercise every class-total/charge-grant consumer and cannot establish arbitrary spell visibility/geometry coverage. Current four-case public execution remains pending; historical four failures are not silently converted to success or attributed to the composed head. Their actual failure causes must be preserved and the current suite must succeed before claiming its play. No old pending menu policy language in an assertion grants an exception.

## Independent expectation and pending gates

The schema-pin-rule-review separately approves ONLY schemaSha256213cff561a985e8bcc21671b2905aa75db3a26ad3a27081c6144a61481de985e for46 repeated generated constraint leaves. All47 cases, dependency contract/current input hashes/outcomes are otherwise unchanged. A schema snapshot is not a completed generation pair. Current14-stage generation is running and derived files are not frozen or reviewed here. Final generated delta/second-run stability, package typechecks including tests, complexity, actual current public results, API review and final integration/CI remain pending qualifications, not waived. No whole220 completion or capability/PR readiness is claimed; remaining numeric/axis domains remain outside this seven-field subset.

## Frozen authored SHA256

- `packages/surface/src/surface/schema-base.ts`: `b04883a197069d712989612fcadd834539f6c6e1607847bd5aacb1db7bfae32e`
- `packages/surface/src/surface/schema-base.test.ts`: `b63b02cee60d79e813f8d78915786e8dacc3a26611cde3aa4bb14bc246f1676e`
- `packages/surface/src/interpreter/tracer-rule-labels.test.ts`: `65538be948ef622db20ef9b999dda395dca8142e7b9990bfc64764bb68bbe773`
- `packages/character-creation-runtime/src/class-level-scaling.test.ts`: `bb6c9d41f373ee71ebeaf5785c03ffa08b7e240ebc963ff5c3cb120fb393756e`
- `packages/character-creation-runtime/src/discovery-branch-boundaries.test.ts`: `428572da28c17ba16004786488d1a4e39aebb8eea403ef4f34ea814641e15799`
- `packages/battle-runtime/src/battle-runtime-druid-wild-shape.test.ts`: `1d1a87dba6fa5b20f48ac26dae8ecf11be545f9406e52f195c4f417f9b6f88d6`
- `packages/mcp/src/checked-numeric-boundaries-play.test.ts`: `697c25faf357705a2eb268088e1d3de5e7213c5612780791cbe619a8ab9d3678`
