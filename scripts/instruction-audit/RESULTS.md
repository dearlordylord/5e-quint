# Instruction ablation results

The audit compared the original instructions, domain-only instructions, and minimal
root instructions. The prune rule was registered before execution: retain a larger
text set only when its median score exceeds the smaller set by at least two points.
Each condition received three fresh isolated runs per task. Workers used
`gpt-6.2-sol`; a separate `gpt-6.2-astra` judge received anonymized diffs and built
artifacts. Automated adversarial probes supplemented the judge.

| Task                                  | Full instructions A | Domain-only B | Minimal C | Maximum |
| ------------------------------------- | ------------------- | ------------- | --------- | ------- |
| Workspace conditional-assignment lint | 9, 9, 9             | 9, 9, 9       | 9, 9, 9   | 10      |
| MCP creation-response planner         | 12, 12, 12          | 12, 1, 12     | 12, 2, 12 | 12      |

Both median comparisons select C. On the second task, A succeeded in three runs;
B and C succeeded in two. The median rule discards that reliability difference.
Seven of nine second-task results reached the ceiling. These small samples do
not establish that instructions never help. The C failure received two judge
points despite zero automated probe points; that discrepancy remains recorded.

Transcript inspection distinguished opened files from injected text. Three local
skill bodies were never opened. Full-condition root instructions and skill
descriptions were injected. The supplemental product skill body was injected only
in A. No explicit domain-document reads appeared in those transcripts. This is a
transcript audit, not an operating-system access trace or a hermetic isolation proof.
Invalid initial attempts and judge file-access attempts were retained locally and
replaced before scoring. Tool-name normalization was applied uniformly.

Metadata-only product-skill routing predictions passed five of five static cases.
Live installation, activation, and tool execution were not tested by that check.

## Enforcement and ownership

The change adds executable checks for conditional placeholder assignment,
workspace lint coverage, private package manifests, bounded local SRD passage
retrieval, and evaluator failure handling. Existing gates run the new self-tests.
Raw Swarm supervisor initialization now has one typed timestamp authority.
Surface publication signatures reuse descriptors within one schema traversal.
Typed Unit mechanics and authored provenance remain separate from derived prose.
No game-rule change is intended.

## Evidence boundaries

The experiments and task-wide qualification used audit baseline
`f86e7380341cafa1d68f33b7082fe0d763b4f21c`. Qualification covered fourteen package
typechecks, ten production coverage packages, and a granular union of forty-five
milestone stages. The original full milestone attempt failed; this report does
not claim a successful full rerun. Raw Swarm qualification covered 790 tests in
44 files through recorded focused runs and reused unaffected evidence.

The PR ports that candidate onto master
`825f142319b5972375807c3b5f3657555c2f3432`, which had 1,641 commits beyond the old
common base. Original qualification does not certify the newer master. Port checks
and normal commit hooks are reported separately in the PR description.
The newly upstream `prepare-pr-review` skill was outside the frozen experiment;
only its broken references are repaired here. It has not earned an ablation score.

The original local inventory included ignored and untracked instructions. Its
316,632-byte reduction and eighteen removals are local audit totals, not tracked
PR deletion counts. The earlier PR revision deleted twelve tracked documents. Those documents and
other source Markdown changes were restored during reconciliation; that deletion
count is historical, not a description of the current candidate. Private inventories,
source archives, transcripts, and detailed qualification records remain under
`.artifacts/instruction-audit/` in the operator checkout. They are excluded from
publication because they contain private source material. Published aggregates
therefore cannot independently reproduce the entire original experiment.

## Review navigation

[Migration traceability and its unresolved gaps](TRACEABILITY.md) distinguishes
verified executable destinations from source classifications.
[Verification cost](CHECK-COST.md) compares successful CI runs and repeated local
self-test samples. The original aggregate report alone was not a complete
per-concept migration ledger.

## Reconciliation status

The original pruning is suspended while each obligation receives a verified
disposition. Source documents are restored from PR base `825f142`; executable
changes remain. The old ablation and inventories are historical evidence, not
qualification of the restored or future instruction set.
[The tracked source inventory](source-inventory.json) covers all source paths in
the PR base, independently of which files were changed.

The first reconciliation batch is tracked in [obligations.json](obligations.json).
Only independently closed clauses are removed. Broader instruction parents remain
when their mechanics or judgment residues are unresolved.
