# Concentration and spell-source checkpoints

This package preserves three source checkpoints and their existing evidence. It does not declare any of the three capabilities ready or open a pull request.

## Sources and results

| Issue                                                          | Frozen source                                                                                       | Work performed                                                                                                                          | Behavior verified on that source                                                            | Remaining qualification                                                                                                                  |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [#1166](https://github.com/dearlordylord/5e-quint/issues/1166) | [b7071afc](https://github.com/dearlordylord/5e-quint/tree/b7071afc0cb319c417b3741cfd39735d60b989d2) | Lore discoveries retain their owning class spellcasting source. A restricted renderer distinguishes a class source from one grant.      | Five complete runtime and character test files passed, with 38 assertions. No MCP play ran. | Owning types, causal controls, generation, API, actual play, and whole-menu checks. Two otherwise equal grant sources remain ambiguous.  |
| [#1238](https://github.com/dearlordylord/5e-quint/issues/1238) | [0ef48bcb](https://github.com/dearlordylord/5e-quint/tree/0ef48bcbfd7a219d9a87cdf262ae46616f6ef37f) | Slot scaling uses the spell's base level consistently. False Life, Heat Metal, and Woodland Beings authored origins become 1, 2, and 4. | None. Thirty-five new cases are authored, not executed.                                     | Generation, owning types, focused and causal tests, API, and both MCP surfaces. Existing generated JSON remains intentionally unchanged. |
| [#1241](https://github.com/dearlordylord/5e-quint/issues/1241) | [57c090b7](https://github.com/dearlordylord/5e-quint/tree/57c090b735fb0815ddb4790651167aa2f34872f6) | Concentration effects require their admitted maximum duration. Faerie Fire objects retain the exact cast's clock identity.              | None on this successor.                                                                     | Generation, owning types, focused and causal tests, MBT, API, and both MCP surfaces through final consequences.                          |

These sources have different parents. #1166 is based on `668d98dfd0ea4c0213218713038295e5e2c9fbac`. #1238 is based on `a24ef0cfcc1796a006724f841e969d446401cf65`. #1241 is a direct child of #1238. Do not substitute one source's checks for another source or for a later composition.

Each task's `source-files.json` binds its exact parent, tree, file paths, Git blobs, byte counts, and SHA256 values. Counts describe files, not gameplay coverage. #1166 changes 16 files. #1238 changes 16 files. #1241 changes 79 files from an 82-file authored inventory; three current real-play Quint consumers remain unchanged. The old generated schema and authored approval edits are excluded.

## Independent reviews and final carry

Each task has two nonauthor reviewers, one for code and tests and one for the rule and issue. A follow-up from the same reviewer counts once.

- #1166 full [CODE](1166/code-review.md) and [RULE](1166/rule-review.md) reviews first identified an absent renderer dependency. Their final [CODE carry](1166/code-renderer-delta-review.md) and [RULE carry](1166/rule-renderer-delta-review.md) accept the final 16-file candidate, including the restricted renderer. Equal-grant ambiguity remains explicit.
- #1238 full [CODE](1238/code-review.md) and [RULE](1238/rule-review.md) reviews found a missed Heat Metal projection origin. The [final CODE](1238/code-review-final.md) and [final RULE](1238/rule-review-final.md) reports accept its correction from 3 to 2, with the other reviewed files carried by byte identity.
- #1241 final full [CODE](1241/code-review.md) and [RULE](1241/rule-review.md) reviews accept the source checkpoint only. All 82 reviewed file hashes equal the committed bytes after hooks. The [preservation witness](1241/protected-incoming-witness.json) binds unchanged component guards, slot-origin calculations, turn cohort, and answer-validation ordering. The [resolution report](1241/resolution-report.md) explains why three newer Quint consumers remain unchanged.

No review here supplies missing execution evidence. In particular, finite source reading does not prove expiration, object cleanup, reaction recovery, or either public tool surface has executed successfully.

## Commit hooks

The #1166 [historical source receipt](1166/source-checkpoint.json) records that its ignore-scripts setup lacked `.husky/_`. **No commit-hook checks are credited for #1166.** Do not infer them from the existence of its commit.

#1238 [hooks](1238/commit-hooks.log) and #1241 [hooks](1241/commit-hooks.log) ran normally with Node 24.22.3 and pnpm 10.29.3. QNT inventory, lint-staged Prettier, and gitleaks passed. Their final source receipts bind the reviewed bytes; hooks changed none of those reviewed bytes. These hooks are not typechecks or gameplay tests.

## #1166 executed evidence

The [focused receipt](1166/focused/focused-receipt.json) gives actual commands and child exits. The [runtime JSON](1166/focused/runtime.json) selects two complete files with 29 assertions. The [character JSON](1166/focused/character.json) selects three complete files with nine assertions. All 38 passed, with no failed or pending assertion. Aggregate suite counters include describe groups; they do not count selected files.

The exact five files are:

- `packages/battle-runtime/src/chosen-feature-prepared-spells.test.ts`: six assertions.
- `packages/battle-runtime/src/two-class-spellcasting.test.ts`: 23 assertions.
- `packages/character-battle-runtime/src/bard-feature-sdk.test.ts`: six assertions.
- `packages/character-battle-runtime/src/lore-discoveries-sdk.test.ts`: two assertions.
- `packages/character-battle-runtime/src/magical-discoveries-battle-support.test.ts`: one assertion.

The [terminal receipt](1166/focused/terminal-receipt.json) retains source and dependency preservation findings. All 11,341 source paths, Git tree, and index remained unchanged. Fourteen module-root identities and noncache file contents and inode identities remained stable. Exactly two named Vitest `results.json` caches were added. The two tested module-root directories changed link counts: runtime 7 to 9, character 7 to 8. Directory metadata was therefore **not identical**. The before and after module-root inventories and exact cache delta are included. This distinction does not convert 38 passing assertions into broader public or type qualification.

Both test child groups settled. There is no resumed job or live resource implied by this package. Compiler, generation, source-off, API, MCP play, and CI were not run in that allocation.

## Evidence format and next step

[artifact-provenance.json](artifact-provenance.json) records original and published artifact hashes. Copies replace local checkout and evidence prefixes with source URLs or relative paths. Verdicts and results are unchanged. Full dependency trees, repeated source maps, sessions, credentials, and caches are not bundled. The original export hash inventory remains as provenance; only the compact decisive artifacts listed in this package are published.

[artifact-hashes.json](artifact-hashes.json) hashes every published evidence file except itself. [verify-package.py](verify-package.py) verifies those hashes and the relative Markdown links without executing product code. It does not qualify the product.

The next product step is an explicitly reviewed composition and the missing qualification for its exact tree. Read that tree's `CONTRIBUTING.md` and verification instructions. Preserve source identity, current component and slot checks, cast occurrence ownership, and existing reaction and checkpoint boundaries. Regenerate derived files through the normal procedure; do not copy old generated outputs or approval metadata. Public play must use offered actions, answer only requested facts, and reach the final consequence on both surfaces. The source checkpoints remain available independently of this documentation branch.
