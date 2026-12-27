# Complexity migration evidence

At base baca2197f, the comparison ran under the shared broad workspace lock on the eleven production packages from the quality harness. Oxlint 1.99.0 reported 456 functions above the classic threshold of eight. Every numeric measurement matched ESLint. One callback identity differed because ESLint starts its diagnostic at the object property name while Oxlint starts at the arrow function.

The comparison used both the old TypeScript 5 resolver and the Native TypeScript 7.1.2 resolver. Both agreed for each diagnostic location. The existing baseline attributed the complexity-nine onSuccess callback to characterBattleLoadoutFromBuild. This change moves that one entry to the callback identity and keeps its value. No other baseline entries changed. Issue #1641 records the defect.

The new collection passed the existing baseline policy and regression comparison with no findings. Identity and policy tests cover regressions, improvements and pruning. The identity test also distinguishes a property arrow from its enclosing function.

Instruction probes use actual CLI diagnostics for the isolated conditional-assignment plugin and the integrated MCP, Battle Runtime and script scopes. Orchestration tests verify rejection, acceptance, disabled enforcement, partial scope, unrelated diagnostics and execution failure. The final integrated domain plugin and standard Oxlint configuration earned all eight audit points through the real CLI.

The actual Oxlint CLI and domain plugin from dd61da623 subsequently earned all eight audit points with a minimal temporary configuration enabling conditional-assignment in all three scopes. The run against the final integrated standard configuration also earned all eight points. A reviewer found that Oxlint spans use UTF8 byte offsets while TypeScript positions use UTF16 code units. The collector now converts the byte offset using the actual source, with an emoji-before-callback regression test.

## Inline directives and resource ownership

The owning collector asks the pinned CLI to enumerate its selected files with
`--debug=files`, then runs complexity analysis once with the same configuration,
package paths and ignore options. The inventory must be nonempty and match the
analysis file count. Parsed comments in that inventory cannot disable complexity
or all rules. Unrelated rule directives, strings, templates, regular expressions
and files excluded by the collector retain their existing behavior.

This directive policy is deliberately stricter than the old `noInlineConfig`:
a harmless complexity or all-rules disable comment now fails even if every
function is within the budget. The old collector ignored that comment. The
threshold, classic variant, baseline values and function identities stay the same.

Public `pnpm lint` owns the broad resource lock and delegates to `lint:body`.
Quality already owns that lock, so its lint stage calls `lint:body` directly.
The body refuses an unowned call; public `lint:oxlint` still acquires its own lock.
Both full lint routes retain the analyzer, native checks and formatter passes.
