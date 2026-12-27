# ESLint migration experiment

The existing ESLint command remains authoritative. The comparison runner records both tools at one Git revision, exact versions, exit statuses and raw diagnostics. Its candidate configuration is supplied explicitly so changes to policy are reviewable independently.

Run with pnpm on Node 22 or newer. Source the resource owner helper and invoke the runner through the broad workspace lock. Pass the candidate config, the installed Oxlint executable and an output report path. Reports include complete diagnostics and should remain outside tracked source files.

The paired fixtures exercise floating Promise detection. The invalid fixture must report a floating Promise and the valid fixture must pass that rule. These fixtures are deliberately narrow. They do not establish policy equivalence for the whole project.

## Decisions requiring verification

| Policy                              | Migration destination          | Required evidence                                                            |
| ----------------------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| Standard TypeScript and React rules | Oxlint built-ins               | Compare positive and negative diagnostics, options, fixes and package scopes |
| Five syntactic D&D rules            | JavaScript plugins             | Existing rule fixtures, scope and import boundary cases                      |
| Explicit call results               | Native TS 7.1 semantic checker | Preserve typed discarded result and untyped unused binding distinction       |
| Functional immutability             | Replacement check              | Detect existing mutations with test exceptions preserved                     |
| Functional prefer-tacit             | Retirement proposed            | Explicit decision before removal                                             |
| Functional no-mixed-types           | Review or replacement          | Inventory violations before deciding                                         |
| Sorting                             | Plugin or formatter            | Preserve ordering or approve intentional differences                         |
| Double assertions                   | Syntax check                   | Reject chained assertions while accepting permitted assertions               |
| Complexity                          | Dedicated migration            | Classic threshold 8, exact function identities and unchanged baseline        |
| Instruction audit                   | Dedicated migration            | Positive probes and deliberately missing enforcement                         |
| MCP and Surface inline suppression  | Enforced policy                | Attempted suppression cannot hide a violation                                |

## Runtime evidence

The isolated experiment installed Oxlint 1.99.0 and oxlint-tsgolint 7.1.2000. The arm64 backend binary embeds source revision `545e1071bf41a1204741a4d0ebff9cf170c82a0d` and a development TypeScript/tsc module. Its package version alone does not prove the embedded compiler is TypeScript 7.1.2. The [backend source tree](https://github.com/oxc-project/tsgolint/tree/545e1071bf41a1204741a4d0ebff9cf170c82a0d) pins its TypeScript submodule to `715a8bf8d11b6ffac48be74167ea8caefa09e7a7`. That revision declares [compiler version 7.1.2](https://github.com/microsoft/TypeScript/blob/715a8bf8d11b6ffac48be74167ea8caefa09e7a7/tsc/internal/core/version.go). This establishes source provenance beyond the package version. The backend has no supported version-reporting command, so a build-time version override has not been independently excluded.

## Limits

A successful process exit does not establish equivalent coverage. Compare file scopes, disabled rules, ignored files, diagnostic locations and fixes. Preserve existing enforcement until each replacement is demonstrated. This experiment does not remove TypeScript 5 from unrelated consumers such as SDK tools and Madge.

## First measured run

On base `baca2197f`, the existing ESLint invocation over the repository completed with exit status 0. The first candidate failed to load its sorting plugin, so that run establishes no Oxlint coverage. Raw output was recorded at `/tmp/oxlint-comparison.json` in this execution environment and is intentionally not committed.

The focused fixture check passes on both linters. Run `pnpm exec node scripts/lint-migration/fixtures/check.mjs <oxlint-executable> <tools-directory>`. The second argument must contain the installed backend package because Oxlint resolves that dependency from its working directory. The check verifies one violation in the invalid source, none in the valid source, and no violation after disabling the rule on each linter. This proves the fixture observes enforcement of that rule. It does not prove equivalence for other rules.

For effective rule inventories, run `pnpm exec node scripts/lint-migration/inventory.mjs <source-files...>`. It records ESLint's resolved rules, parser options and inline suppression policy for each supplied path. One sample per package is a starting point only, since overrides vary by file. The first sampled App, MCP, Surface and Battle Runtime files enabled 51, 31, 30 and 31 rules respectively. These counts describe effective rule entries on those paths and do not measure behavioral equivalence.

## Runnable candidate comparison

After fixing plugin paths and backend discovery, both tools completed on base `baca2197f` with the experiment additions. ESLint reported 3,590 files and zero diagnostics. The candidate Oxlint configuration reported 3,656 files and 358 diagnostics. The counts are each tool's reported inventory, not a verified identical set of files. This mismatch blocks an equivalence claim.

| Candidate diagnostic  | Count |
| --------------------- | ----- |
| no-require-imports    | 308   |
| no-explicit-any       | 20    |
| prefer-const          | 17    |
| no-empty-object-type  | 6     |
| no-unused-vars        | 5     |
| double-assertion      | 1     |
| no-unused-expressions | 1     |

These diagnostics require classification before enforcement changes. In particular, applying TypeScript recommendations to CommonJS tooling appears to account for much of the difference. The candidate owner received the full report for scope correction. Some explicit file overrides, including empty object types, also require preservation. This run proves the candidate can execute with its native backend and that a direct switch would change accepted code. It does not complete the policy matrix, fix comparison or all rule fixtures requested by issue #1636. That issue must remain open.

A subsequent candidate with corrected TypeScript scopes reduced diagnostics to 36 across 3,656 files. ESLint still reported zero, across 3,591 files after the inventory tool was added. The candidate SHA-256 was `133828db0902daa60beec76a8f8b2460bc0acc017b3ac6609e7b80376d961eee`. Remaining counts were 20 explicit-any, 6 empty-object-type, 5 unused-vars, 3 empty-block, 1 double-assertion and 1 prefer-const. The reduction shows why preserving scope matters. The remaining differences still block switching default enforcement. Raw outputs remain at `/tmp/oxlint-comparison-final.json` for this execution.

The candidate owner subsequently identified an experimental limitation: its configuration was loaded from a different worktree. Oxlint resolves file overrides and ignore patterns relative to that configuration, so the 36 diagnostics cannot establish a same-root replacement regression. A definitive parity run must place the candidate config and its plugins in the same worktree as the inspected sources. The recorded counts remain useful for diagnosing the experiment but must not be treated as product defects or a completed equivalence assessment.

## Same-root candidate verification

The corrected candidate then ran from its own worktree with its own config and plugins under the shared broad lock. It inspected 3,594 files and reported zero diagnostics. The remaining genuine configuration difference was an accidental Surface max-lines budget, which the candidate owner removed because the existing Surface configuration defines no such budget. The justified branded-map assertion retained its explicit suppression. This establishes a clean workspace candidate run, alongside the earlier clean ESLint baseline. It does not prove every rule has equivalent diagnostics or fixes. Those claims still require the per-rule fixtures and policy inventory.
