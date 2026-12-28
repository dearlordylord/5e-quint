# Train70 — gained class choices and mixed-class feat offers

Source `c38fe56893f8016f8b486097d5a82dea0856b029` combines source PRs #1713 and #1714 on master `8d9a4a1f0699683180502cabfd43627b4623b70c`. [54 source paths](source.json) include the independently reviewed two-field API ledger update. Product changes were reviewed at `78981605b5ad9458829fc2408e5a7c6fd9a866fd`; the final commit changes only the API ledger. No author branch was rewritten.

Paladin and Ranger class gains admit their offered Fighting Style and dependent cantrip choices. Refused gains can return source-owned unanswered choices. Mixed-class feat discovery filters already-owned non-repeatable feats, retains repeatable ASIs, and checks Epic Boon eligibility at the grant's acquisition level. Armor Class reflects selected Defense choices. These are bounded changes, claimed as `profile-subset-supported`.

Independent full [CODE](reviews/source70-code-review.md) and [RULE](reviews/source70-rule-review.md) reviews accepted the source. [API CODE](reviews/train70-api-code-review.md) and [API RULE](reviews/train70-api-rule-review.md) independently hashed all 480 BASE and 480 candidate declaration bodies. No blocking findings; the deliberate ledger update changes only bytes and content hash.

Actual early checks ran lint, one workspace typecheck, twenty complete test files and complexity: all exited0. [Owning child receipts and raw output](owning/) retain argv, cwd and elapsed times. The twenty files contain **841 passing test cases**: creation522, Sheet33, character-battle239 and MCP47. Counts are test cases, not separate capabilities. MCP tests exercise regular and ChatGPT SDK/InMemory surfaces; prepared-store add-combatant AC cases do not establish adding a freshly tool-created combatant as public-ready.

[Source-off evidence](sourceoff/) retains exact unchanged tests: removing held acquisition discovery produces seven failures and three passing controls; exact restoration gives ten passes. Removing owned-feat filtering produces four failures and four passing Epic Boon controls; restoration gives eight passes. Full source, Git/index, dependency body/inode and shared guards pass after exact restoration. [Canonical focused MBT](mbt/public.stdout) runs two files, three passing tests, Rust evaluator, seed0x7070 and 32 traces; this is not the full multiclass model campaign.

Public `pnpm regenerate` completed all fourteen stages twice with child0/0 and no tracked changes. The first controller nevertheless exited1 because all32 ignored Markdown report bodies were absent on the fresh machine. This setup failure is retained in [original first controller output](generation/first-controller-original.log); it is not rewritten as a clean first receipt. Two existing render-only producers, without `--write`, materialized those exact originally pinned bodies. The second public run/controller0 confirmed all32 bodies stable. [Pair verification](generation/pair-verification.json) records that distinction. The45,404 rehashed source-body copies mean four snapshots of11,351 files, not45,404 distinct source files. Dependency/source archives are not published.

The ordinary API candidate child exited1 on a fresh emit/cache miss because the old ledger differed. [Actual candidate receipt](api/child.json) and [ordinary declaration report](api/declaration-review.json) preserve that failure. There are480 paths:476 bodies identical and four intentional creation-runtime changes, +1,125 declaration-text bytes, no added/removed paths. [Complete API diff](api/complete-declarations.diff) and [comparison](api/comparison.json) are retained. The final ledger adopts bytes11014950/contentc9b11b86…; path ledgerde07b1db… and480 remain unchanged. [Strict ordinary confirmation](api-confirm/root-verification.json) on finalc38 passed: child0/controller0, fresh emit/cacheMISS/matchesReviewtrue, all480 physical bodies identical to the independently reviewed candidate, empty diff. Actual elapsed103.807s is not a speedup measurement. Full source/Git/index/modules/inodes/critical/shared maps stayed equal to the new-machine capture. Candidate collection alone was not this strict success.

Limitations: #1199 originally asks for listing legal choices before submission; returning choices after a refused gain does not satisfy that whole criterion. No whole #1199 closure, all feat categories, general multiclass readiness or add-combatant public readiness is claimed. Canonical PR CI and landing remain pending. Individual stage durations are operational receipts on one machine, not evidence of a speedup.

Public reproduction uses the frozen source checkout and documented toolchains:

```sh
pnpm plan:verification --base 8d9a4a1f0699683180502cabfd43627b4623b70c --typechecks workspace
pnpm lint:oxlint
pnpm typecheck
pnpm check:complexity
QUINT_SEED=0x7070 MBT_BACKEND=rust MBT_TRACES=32 pnpm mbt packages/character-creation-runtime/src/feat-offers.mbt.test.ts packages/character-creation-runtime/src/feat-grant-occurrences.mbt.test.ts --maxWorkers=1 --no-cache
pnpm regenerate
pnpm regenerate
pnpm declarations:diagnose --out /tmp/fresh-train70-declarations
```

Actual complete-file test argv are in the owning receipts. Public typecheck acquires its normal lock; execution used its unchanged under-broad workspace command inside the existing owned lease. [Provenance](provenance.json) retains original/published hashes: private absolute paths are visibly replaced by non-runnable placeholders. Private helpers, dependencies and full declaration archives are omitted.
