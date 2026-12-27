# Queue66 early lint planner — SOURCE contract BLOCK, one bounded finding

Reviewed exact three dirty files on current760a parent; all three hashes match nanny/early-lint-addon.json. I authored none of this product/tooling source. Read current CONTRIBUTING, entire delta/new test cases, shared planner/typecheck context and actual package lint scripts, run-oxlint.mjs and oxlint.config.ts. Exact maps: train66-earlylint-rule-binding.json. No tests, compiler, remote or product edits performed.

## Blocking shared-policy omission

Actual oxlint.config.ts imports scripts/eslint-rules/explicit-call-results-files.json, then uses that array to decide where dnd/typed-discards is error. Changing this file can change repository lint policy without touching any TS/JS source. Current affectedWorkspace.lintPaths excludes JSON. verificationPlan.sharedLintInputs recognizes package.json, tsconfig*.json, pnpm lock/workspace, oxlint.* and unowned TS/JS only. This actual unowned policy JSON matches none. Therefore a diff containing ONLY this file emits lints:[], even though it changes policy. Package owner fallback still widens types/tests but cannot replace type-aware lint. This contradicts the stated sharedpolicy→fullrootlint contract and can defer exactly that class of failure until the expensive late lane.

Smallest correction: recognize the actual shared lint-policy JSON input (or its explicitly owned policy JSON family) in sharedLintInputs, and add one planner fixture proving this real policy path selects unfiltered public lint/underBroadArgv. No execution or semantic policy change is needed; do not make data-only Surface JSON select lint. This finding follows the literal predicates/import, not a runtime test claim. Other root/data checks may remain excluded as the docs already say.

## Accepted portions and limits

Existing package type/test closure, explicit base, graph fallback and --plan rejection are unchanged. Present TS/JS/test paths select the actual current public pnpm lint:oxlint entrypoint. It invokes type-aware Oxlint plus current semantic/mutation/suppression checks, not retired ESLint. Files named .gen. follow actual policy exclusion; generated directories and declaration files remain eligible. Deleted files are not handed to a file-only lint path.

The alternate underBroadArgv contains the same node scripts/run-oxlint.mjs child without another owner/broad wrapper. Documentation explicitly requires selecting it only when the runner already owns broad, avoiding nested locks; public argv acquires its own broad. This is a runner-selected contract, not automatic ownership detection or new threshold. Empty/data-only lints is a plan with no PASS field, not a successful execution receipt. The plan cannot replace final Quality formatters/full lint, generation, types or semantic/play evidence. The14 Node and4 renderer passes/Astra statement remain producer evidence, not my execution. Resolve only the concrete shared-policy omission above before accepting this delta; no broad new gate is requested.

## V2 source resolution — ACCEPT

The sole shared-policy finding is resolved in exact early-lint-addon-v2.json three-file hashes. Literal V1→V2 patch adds ^scripts/eslint-rules/ to sharedLintInputs, adds one fixture covering both actual policy JSON paths, and documents that shared rules including JSON require full-root lint. That family includes the actual imported explicit-call-results-files.json, so it now selects both unfiltered public lint argv and unfiltered underBroadArgv even with no TS/JS change. The Surface data-only JSON control is unchanged and still selects no lint; types/tests/CLI/ownership logic remains unchanged. No policy execution or new typecheck PASS is manufactured.

Independent bounded SOURCE verdict is now ACCEPT; V1 BLOCK remains historical above and in its preserved file. Producer15 Node passes are retained as producer evidence only (early-lint-node15-tool-result.json), not a run by this reviewer or final integration qualification. No new audit campaign, edits or execution.
