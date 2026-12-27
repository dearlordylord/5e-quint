# #220 paired declarations — independent CODE review

Verdict: **ACCEPT**, limited to replacing the reviewed declaration manifest's `measure.bytes` and `contentLedgerSha256` with the two exact HEAD values below. No unexpected declaration change found. This does not approve an arbitrary baseline refresh, mark the API gate passed, or declare the source PR/capability ready.

Reviewer: independent nonauthor CODE reviewer `/root/numeric_220_api_code_review`. Read the worker instructions, project AGENTS instructions, CONTRIBUTING.md and the Authored Content boundary. Read-only review of source and existing emission evidence; no installation, compiler invocation, tests, generation, source edits or manifest edits performed.

## Exact binding

- BASE: `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`.
- HEAD: `6169452c1866219c5790b3adfbd461b31b86ffd6`, with unfinished normal merge of that BASE; staged tree `ba3bcd29ef934c1daca8b7dcdf29891e99036195`.
- Authored schema: `packages/surface/src/surface/schema-base.ts`, Git blob `5e447c35f3b6b38f2225ed03f951342d4f1cef28`, current/emission SHA256 `b04883a197069d712989612fcadd834539f6c6e1607847bd5aacb1db7bfae32e`.
- BASE schema SHA256: `47b46618e22b43c0164e05a0d3dc83f0917fc0b015c513876123bc1e7217c364`.
- Evidence: `run-02/receipt.json`, both emission directories, source/installed maps, toolchain receipts and emission logs beside this report.
- Paired textual diff SHA256: `748ad461e2b4c8179e7a6d78ed7ef7f6ceba2c7ea8ca02a699fe55a7d3e41d7f`.

I independently checked the BASE schema and shared definition hashes against Git at the exact BASE, and checked the current HEAD schema/shared definitions against the captured emission source map. `schema-nonspell.ts`, shared `types.ts` and `surface-vocabulary.ts` are byte-identical between BASE and HEAD in those source maps. Both source maps and both installed maps compare equal before/after emission: BASE 11,289 source entries, HEAD 11,290, and 58,749 installed entries each. These counts identify captured inputs, not tested behaviors.

The toolchain receipts have identical complete compiler cohorts (416 TypeScript package files and 114 native package files), version 7.0.2 and executable SHA256 `f86e8070c267b12d6c119bf567cb82d8b245e9d93da1864bc7c603cea10a8b2f`. I independently rehashed each resolved native executable; both match that hash. The physical package paths differ between checkouts, as expected; the saved cohort content maps are identical. This review did not rerun the compiler or independently rehash all installed inputs.

## Independent bundle audit

I read and SHA256-hashed all 480 declaration files in each output directory, independently reconstructed the sorted path ledger and sorted `path<TAB>fileSHA256` content ledger using the implementation's trailing-newline convention, and matched every per-file hash against its saved declaration map. The directory contents contain declaration files only, with no exposed symlink. Both bundles have precisely the same paths; 473 files are byte-identical and seven differ.

| Measure | BASE | HEAD |
| --- | --- | --- |
| Files | 480 | 480 |
| Bytes | 11,008,332 | 11,011,656 |
| Path ledger SHA256 | `de07b1db2c7859c6b7e995d149b7344b569f2e0c8e4c009785e38defd9a6643d` | Same |
| Content ledger SHA256 | `66bfd89176aae45544783c0fe1fccb76fe380432ce68f4035b9a8c33b8cc16a5` | `74738592bc86b4f7983df94390091d5892d0ff357eecfe4818d961d6e45a314b` |

The increase is 3,324 emitted bytes, attributable to repeated expanded schema types rather than added declaration paths.

I examined the complete seven changed files, not only diff hunks: a lexical comparison retained quoted strings, comments, punctuation and token ordering, ignored whitespace between tokens, and allowed only the exact property/type substitutions below. Every other token matched. This proves that the apparent rearranged blocks in `character-weapon-execution-schema.d.ts` are indentation changes, not removed/reordered members or changed weapon choices.

| Changed declaration (relative to declarations directory) | Exact substitutions |
| --- | --- |
| `packages/battle-runtime/src/battle-reducer/battle-codecs.d.ts` | 10 normal, 10 long |
| `packages/battle-runtime/src/battle-reducer/codec-building-blocks.d.ts` | 20 normal, 20 long |
| `packages/battle-runtime/src/character-weapon-execution-schema.d.ts` | 10 normal, 10 long |
| `packages/battle-runtime/src/weapon-attack-delivery.d.ts` | 1 normal, 1 long |
| `packages/surface/src/surface/schema-base.d.ts` | 3 normal, 3 long, 2 atLevel, 1 feet, 1 minLevel, 1 maxLevel |
| `packages/surface/src/surface/schema-nonspell.d.ts` | 2 normal, 2 long, 6 atLevel |
| `packages/surface/src/surface/schema-spell.d.ts` | 8 atLevel |

Totals: 46 `normal` and 46 `long` occurrences change from `Schema.Finite` to `Schema.brand<Schema.Number, "DistanceFeet">`; 16 `atLevel` occurrences change from `Schema.Number` to `Schema.brand<Schema.Number, "ClassLevel">`; one restriction `feet` changes from Finite to DistanceFeet; one `minLevel` and one `maxLevel` change from Finite to `Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>`. These are inlined declaration occurrences of seven authored fields, not 111 additional authored rules.

## Source-to-declaration rationale

The full BASE-to-working-schema diff has only the seven intended scalar replacements plus imports and one private `CastingLevelSchema` constant:

- Two class-choice `atLevel` fields use canonical ClassLevel: integer 1 through 20. Their previous PositiveIntegerSchema constraint lacked the upper bound. The emitted brand exposes the intended narrower input type.
- Weapon range `normal`/`long` and granted-target restriction `feet` use canonical DistanceFeet: integer 0 through Number.MAX_SAFE_INTEGER. The declaration changes propagate through ammunition/thrown properties, admitted delivery and execution codecs without changing their structure or variants.
- The charge-cast `minLevel`/`maxLevel` use the existing authored spell-level vocabulary, exactly 0 through 9. Cantrip zero remains included. `baseCharges` and `perLevelCharges` remain Finite.

The shared definitions were unchanged at BASE/HEAD. No new exported name, callable signature, field, union variant or import appears in the emitted delta; existing exported schema values intentionally have narrower property types. No ordering relation between normal/long or min/max, target geometry, spell execution procedure or weapon-choice semantics was added. Such cross-field/procedural behavior is outside these scalar changes.

## Approved manifest delta and limits

Approve ONLY:

- `measure.bytes`: `11008332` → `11011656`.
- `contentLedgerSha256`: `66bfd89176aae45544783c0fe1fccb76fe380432ce68f4035b9a8c33b8cc16a5` → `74738592bc86b4f7983df94390091d5892d0ff357eecfe4818d961d6e45a314b`.

Keep `measure.files = 480`, the exact existing path ledger and the entire existing `comparisonBaseline` object unchanged (commit `993cb0b11152316f8bd7e16693366267bf2ee16d`, 530 files, 4,667,450 bytes, path hash `fd48241ce438eb0f780a8fc8bfaf0035af6f4d0c686f2590dbe965420794083e`). No ledger was edited by this reviewer.

The existing run-02 receipts show BASE CLI 0, HEAD CLI 1, both cache MISS, 368.60 seconds total. HEAD's retained structured result contains a complete 480-file bundle and the expected reviewed-manifest mismatch, not a compiler diagnostic. Overall exit 1 remains a real failing gate until the separately reviewed manifest change is applied and verified through its owning route. Prior run-01 IPC setup exit 90 supplies no emission or product evidence.

This ACCEPT concerns this exact declaration delta and the two proposed manifest values only. It supplies no new runtime test, MCP play, full-menu uniqueness, source CI, model proof or capability-readiness evidence. Existing public-menu FAIL and any other unfinished qualification remain independent limitations.
