# #220 numeric declaration review — RULE / domain / API

**Verdict: ACCEPT only the following two proposed manifest values**, subject to the separate code review and ordinary owner application:

- `measure.bytes`: `11011656`.
- `contentLedgerSha256`: `74738592bc86b4f7983df94390091d5892d0ff357eecfe4818d961d6e45a314b`.

Keep `measure.files` at `480`, `pathLedgerSha256` at `de07b1db2c7859c6b7e995d149b7344b569f2e0c8e4c009785e38defd9a6643d`, and the entire `comparisonBaseline` unchanged. This is not approval of a blanket manifest refresh, of #220 as a whole, or of PR readiness. I did not change source or the manifest.

## Binding and independent comparison

The reviewed source is HEAD `6169452c1866219c5790b3adfbd461b31b86ffd6`, normal merge `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`, staged index `ba3bcd29ef934c1daca8b7dcdf29891e99036195`. I read `schema-base.ts` against that base, both emitted declaration bundles, both toolchain inventories, the pair receipt, the paired diff, and root audit. Independently SHA-256 hashed every file in both bundles and checked all 960 hashes against the supplied maps: 480 paths each, 473 byte-identical files, seven changed, with identical path sets. Independently applying the repository's newline-delimited path and `path<TAB>file-sha256` ledger algorithms produced:

| | BASE | HEAD |
|---|---|---|
| Bytes | 11008332 | 11011656 |
| Content ledger | `66bfd89176aae45544783c0fe1fccb76fe380432ce68f4035b9a8c33b8cc16a5` | `74738592bc86b4f7983df94390091d5892d0ff357eecfe4818d961d6e45a314b` |
| Path ledger | `de07b1db2c7859c6b7e995d149b7344b569f2e0c8e4c009785e38defd9a6643d` | same |

Both toolchain inventories contain the same 416 TypeScript and 114 native package file hashes, native 7.0.2 executable SHA-256 `f86e8070c267b12d6c119bf567cb82d8b245e9d93da1864bc7c603cea10a8b2f`. Receipt reports BASE exit 0 and HEAD exit 1 for the complete structured reviewed-manifest mismatch; the latter is not a TypeScript failure and is not a passing API gate. Both emissions were cache misses. Run 01's socket setup exit 90 is a separate attempt with no emission.

## Rule and API assessment

The source delta changes seven fields, all in the existing Surface schemas:

- The two `ClassLevelChoiceCount` `atLevel` fields use the existing `ClassLevel` integer schema, 1–20. The separate initial, choose and total counts remain positive integers; 99 remains legal there.
- Weapon range `normal` and `long`, and the visible-target restriction `feet`, use existing `DistanceFeet`: integer 0 through `Number.MAX_SAFE_INTEGER`. This adds neither geometry nor ordering between ranges.
- `charge_cast` `minLevel` and `maxLevel` use `SURFACE_SPELL_LEVELS` 0–9; zero is retained for cantrips. This adds no `minLevel <= maxLevel` rule and does not substitute the 1–9 spell-slot domain.

These schemas retain JSON number representation and the same fields and ownership. They intentionally narrow accepted values and the emitted TypeScript declarations: branded class levels and distances, and literal casting levels, can require consumer changes. This review does not assert backwards compatibility or infer cross-field constraints.

For each of the seven changed declaration files I compared every line at the same position: each has the same line count as BASE, and **all** differing lines are precisely these schema substitutions, with no added or removed declarations, alternate owners, or unrelated shape changes. Totals are 46 `normal`, 46 `long`, 16 `atLevel`, one `feet`, one `minLevel`, and one `maxLevel` substitutions. These are inlined declaration occurrences, not 111 separate rules. The changed files are:

- `packages/battle-runtime/src/battle-reducer/battle-codecs.d.ts`
- `packages/battle-runtime/src/battle-reducer/codec-building-blocks.d.ts`
- `packages/battle-runtime/src/character-weapon-execution-schema.d.ts`
- `packages/battle-runtime/src/weapon-attack-delivery.d.ts`
- `packages/surface/src/surface/schema-base.d.ts`
- `packages/surface/src/surface/schema-nonspell.d.ts`
- `packages/surface/src/surface/schema-spell.d.ts`

This is static review of emitted output, not a new public play or execution. Public play remains separately limited by the recorded two passes and two failures involving the generic post-attack menu. No tests, compiler, installation, source or ledger changes were performed for this review.
