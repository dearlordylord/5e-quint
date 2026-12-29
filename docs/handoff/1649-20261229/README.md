# Ability score refusals — #1649

The change explains why character creation refused an ability assignment: actual point-buy cost and limit, named abilities outside the method's bounds, or missing and repeated standard-array values. Valid answers remain accepted and refusals leave the draft unchanged.

Evidence below binds source head `550aaf1e40b20dc099c4953152223cea45f89288`, tree `5893924e9064ca468b49402140834065ceb3d534`, over master `72b30896660d410ac7bb71d8420520db7980595c`. The final feature head is `ae53bb2b1238c30e2fa9655d5fde19089fbcf4ee`; its only change after the reviewed source head is the two approved current-API ledger fields. The [final carry](checks/final-source-carry.json.txt) binds the five unchanged source bodies. Final canonical PR CI and integration remain pending at publication time.

## Source and independent reviews

The [source manifest](source/source-manifest.json.txt) records the original five-file checkpoint. The [current-master carry](source/current72b-carry.json.txt) binds the same five reviewed file bodies to the current source head. Its `runtimeChecks: NOTRUN` field describes the earlier source-only carry step; later executed results are linked below.

Two independent nonauthor agents reviewed the implementation, then each reviewed the finite carry and actual public-helper route. These are two reviewers, not four independent reviewers. Their complete reports are retained unchanged:

- [Code and tests](reviews/code-review.md.txt)
- [Issue and rule contract](reviews/contract-review.md.txt)
- [Current source and public route — code](reviews/helper-code-review.md.txt)
- [Current source and public route — contract](reviews/helper-contract-review.md.txt)

Absolute paths and NOTRUN qualifications inside these historical reports describe what the reviewer inspected then. The reports do not claim to have executed the later checks.

## Verified behavior

Counts describe Vitest test cases, not individual `expect` calls. The causal helper’s raw `assertions` fields likewise count `assertionResults` entries (test cases).

[Owning-check receipt](checks/owning-root-verification.json.txt): **32 passing test cases in five complete files**, comprising 7 shared-algebra, 13 creation-runtime and 12 MCP test cases. Early lint, one workspace typecheck and complexity all passed. These counts are focused tests, not all repository tests. An initial duplicate-CLI-flag failure occurred before test collection; that failure was retained, and the successful lint/typecheck were reused when remaining stages resumed.

[Public-play receipt](checks/public-root-verification.json.txt): **two actual MCP surfaces**, regular and ChatGPT, each made 18 tool calls, received three specific refusals, corrected the offered ability choice, finished character creation and inspected the changed sheet. The final scores were STR17/DEX13/CON15/INT8/WIS12/CHA10, including the selected Soldier increases. The raw [regular calls](public/regular-tool-calls.jsonl), [ChatGPT calls](public/chatgpt-tool-calls.jsonl) and [helper completion receipt](public/public-creation-receipt.json.txt) are retained. Each refusal preserved the draft, holes and revision; both sessions completed and closed. No battle was opened. The logs contain synthetic test character/session handles, not production sessions. No SQLite database is included.

[Model receipt](checks/mbt-root-verification.json.txt): **14 passing test cases across two existing creation MBT files**, with the Rust backend, seed `0x164920261229`, four traces per run and maximum 200 samples. The [runner output](models/creation-mbt.stdout) and [Vitest results](models/creation-mbt.vitest.json.txt) are retained. These sampled production/spec bridges qualify existing creation acceptance and state transitions; they are not exhaustive proof or a model of the English messages. Model test cases are separate from the 32 focused test cases and the two public plays.

## Feature-off contrast

The [causal verification](causal/causal-verification.json.txt) binds the deliberate replacement of only `fill-reducer.ts` by its base body. Candidate algebra and tests remained in place. The retained old-runtime results show four intended reason-comparison failures and one passing atomic-refusal control: [JSON](causal/old-runtime.vitest.json.txt), [full diagnostic diffs](causal/old-runtime.stderr). The old-MCP results show six intended reason-comparison failures across both surfaces: [JSON](causal/old-mcp.vitest.json.txt), [full diagnostic diffs](causal/old-mcp.stderr).

The [final causal receipt](causal/causal-receipt.json.txt) records restoration of the exact candidate and **11 passing test cases** in the same two files, 5 runtime and 6 MCP. These are a restored subset of the already-listed focused checks, not 11 additional distinct scenarios. The [supervisor receipt](causal/supervisor-receipt.json.txt) records exit0, final guard0 and no remaining process-group members. Full source/dependency maps matched after restoration.

Two earlier classifier failures were retained rather than relabeled as product failures: Vitest's JSON omits rich message diffs, and its stderr groups identical failures under consecutive headers. The final classifier consumed the retained old runtime/MCP results and their diffs; neither old test execution was repeated. Runtime/MCP refusals remained active throughout; only their explanatory messages reverted during the contrast.

## Portability and limits

All links above resolve inside this folder. [SHA256SUMS.json](SHA256SUMS.json) covers every staged file except the manifest itself. Review reports and raw logs are copied byte for byte from their existing captures. No dependencies, module maps, credentials, SQLite files or test processes are included. No new test, review round or remote execution was performed to stage these files.

Generation and strict reviewed API verification are recorded below. Final canonical PR CI and integration remain pending; this folder does not assert that the change reached master.

## Generation and declarations

The [generation pair](generation/pair-root-verification.json.txt) completed all 14 public generators twice, in 341.572 and 316.926 seconds, with zero changed tracked paths. Both runs retained the same 34 report bodies and unchanged whole source/dependency maps. The 46,048 rehashed file copies are four snapshots of 11,512 source paths, not 46,048 different inputs or tests. No empty artifact review or commit was created.

The [API candidate](api/candidate-root-verification.json.base64.txt), [complete diff](api/complete-declarations.diff) and [physical inventory](api/physical-manifest.json.txt) show 492 declarations: 490 unchanged, two changed, none added or removed, +681 bytes. The ordinary candidate child exited1 for the unapproved ledger mismatch; that exit remains in its [actual child receipt](api/candidate-child.json.txt). The two independent reviewers accepted the actual bytes: [code](reviews/api-code-review.md.txt), [contract](reviews/api-contract-review.md.txt).

The exported source-module helper `invalidAbilityScoresIssue` now requires a third `message` argument; direct external users of that helper must supply it. Current repository callers are updated. The shared issue union/function expose validation facts. MCP protocol schemas and stored-data shapes remain unchanged.

The normal [ledger checkpoint](checks/api-ledger-checkpoint.json.txt) changes only current byte count and content hash; comparisonBaseline and path count/hash remain unchanged. A fresh ordinary native7.0.2 [strict confirmation](api/strict-root-verification.json.txt) on the final head exited0/cacheMISS, and all492 emitted bodies were independently rehashed and exactly matched the approved candidate. The [strict child receipt](api/strict-child.json.txt) retains the actual command and duration. No sourceoff, 32-test, SDK, model or GEN repeat was needed for that two-field registry update.

The [qualification reuse check](checks/qualification-reuse-content-check.json.txt) compares source, generated inputs, versions, dependency bytes and resolution targets across the two owned execution machines. Only two pnpm-managed install metadata files differ between fresh installations; byte equality is not claimed for them. Within each machine, full captured maps matched before/after.

An additional [capture preflight refusal](harness/capture-preflight-failure.json.txt) happened before the strict compiler because the caller copied an initial-head guard instead of the final-phase binding guard. The original namespace is retained; the corrected final phase performed one strict compiler execution. This did not become a product failure or trigger a repeated compiler run.

Raw JSON, review Markdown and declaration bodies use a `.txt` suffix to preserve their exact captured bytes through normal formatting hooks.

## Resource closure

The provider owner verified [all four owned resource IDs absent](checks/resource-cleanup.json.txt), closed SSH, removed local keys and stopped the watchdog after final export. No paid machine is retained for the CI wait. The cleanup record includes hashes of the eight retained raw archives; invoice amount is unknown.

The API candidate receipt is stored as Base64 to preserve its exact bytes without misclassifying its digest as a credential. Decode with `base64 --decode`; all other raw receipts are directly readable.
