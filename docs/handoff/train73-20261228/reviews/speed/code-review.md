# Independent CODE review

Verdict: ACCEPT for the bounded SOURCE-only unit. No blocking code finding from static review. This is not a compiler/test PASS, performance result, PR approval or capability readiness claim.

Base: dfdcad7ed0528061a4aab13b4926415cc3804a0d.
Reviewed SHA-256:

- packages/mcp/src/continuation-validation.ts: c1b71c8099bb0b07365a21bf61089f8c209c321357ffd894af7dd632ac7ead86
- packages/mcp/src/continuation-validation.test.ts: 14059497fec2b24d61545b4a68e4fb4e10f781379c884090f1d5ebc286291398

Read CONTRIBUTING.md, design.md, complete two-file diff, descriptor type definition and the relevant generated descriptor rows. No product edit or heavy/tool execution was performed.

The persistent canonical metadata owns only object-field entries, union discriminators, tuple cardinality positions and template regex. It captures no saved object, refinement result, traversal matcher, accepted-value set or failure path. mismatchInShape creates its WeakMap, path, depth, explaining state and matcher closures on every invocation. Schema/refinement callbacks remain inside fresh runtime matchers and execute on each value traversal. Generic mismatchPath creates fresh metadata, so callers changing custom descriptor fields, template text or union literal values are not subject to stale cross-call metadata.

The moved pattern/discriminator algorithms retain their source behavior. Object extra-key handling and field iteration order remain the same; tuple positions/bounds are the same expressions; union member order and discriminator checks are unchanged. The second explaining pass uses the same per-call state as before. Reused regex has only the u flag, with no g/y lastIndex state. The WeakMap key generic is object-shaped across the complete descriptor union; static callback types fit each extracted descriptor variant. No obvious TypeScript error was found by reading, but this does not substitute for owning typecheck.

The added canonical fixture matches actual descriptor rows: empty drafts Map, empty characters array, null selectedStatBlockId, bigint selectionOrdinal, battle none, GeneratorState with four finite number words. Its intended mismatch paths follow the unchanged union and tuple traversal. The new tests retain the same saved object across valid/mutated-invalid/restored calls, retain exact errors, change a refinement closure result, and mutate custom object/template/union metadata. Existing acceptance and exact-path cases for every descriptor kind remain intact. The tests are authored NOTRUN, so runtime assertion correctness still requires the root's planned focused check.

Limitations: the optimization assumes the private canonical generated descriptors do not mutate during module lifetime, as the accepted design states. Generic caller-owned shapes remain uncached across calls. Source proves removal of repeated metadata preparation, not its share of elapsed time; no speedup is claimed. Root's normal route still needs focused Vitest, owning MCP typecheck and complexity checks before any shipping verdict.
