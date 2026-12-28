# Independent contract review — ACCEPT (source only)

Base: dfdcad7ed0528061a4aab13b4926415cc3804a0d.

Reviewed SHA-256:

- packages/mcp/src/continuation-validation.ts: c1b71c8099bb0b07365a21bf61089f8c209c321357ffd894af7dd632ac7ead86
- packages/mcp/src/continuation-validation.test.ts: 14059497fec2b24d61545b4a68e4fb4e10f781379c884090f1d5ebc286291398

Read CONTRIBUTING.md, the saved design, complete two-file diff and unchanged surrounding validator/type-descriptor definitions. No product writes or execution of compiler, Vitest, installs, benchmark, SDK or CI. Only this review artifact is written. No new SRD procedure or Surface/Core rule is introduced.

No blocking contract finding at these bytes:

- The private canonical metadata object contains only lazy preparation functions and descriptor-keyed WeakMaps. Its results depend on descriptors: object field entries, union literal discriminators, tuple bounds and non-global (`u` only) regular expressions. It holds no saved value, accepted-object set, path, mismatch depth or refinement result.
- Every parse still calls mismatchInShape, allocating fresh accepted WeakMap, matcher closures, path/depth and explaining flag. The entire existing traversal and two-pass error explanation remain. Refinements are invoked by fresh matcher closures on each call. No check or saved-game reopening is removed from the public-play helpers.
- Generic exported mismatchPath constructs new metadata every invocation. Caller-owned custom fields, template texts and union tags cannot acquire a cross-call metadata cache. Tuple required/rest/suffix calculations and pattern/discriminator logic are moved unchanged.
- Object excess-key rejection still reads current fields and reports the same missing/extra key path. Union member ordering and discriminator selection, optional-field checks, tuple position calculation and template anchoring are unchanged. Reused regex has no global/sticky lastIndex state.
- The new canonical same-object regression exercises valid → invalid battle tag → valid → invalid nested dice word → valid, with exact paths. I independently inspected the generated descriptor JSON structurally (not executed): root fields match the raw fixture; no-battle union admits tag none; dice is GeneratorState with four numeric words. This supports fixture/path plausibility, not a passed test claim.
- Added generic regressions retain refinement re-evaluation, changed saved values, custom object-field mutation, template-text mutation and union-literal mutation across calls. Existing per-kind acceptance and exact-path cases remain intact.

Limits: tests are authored NOTRUN, not PASS; owning typecheck, focused tests and complexity remain for the root queue. The private canonical descriptor graph is assumed immutable as authorized; this patch does not freeze the generated exports or promise support for mutating that trusted graph. Custom mutable shapes keep the uncached entrypoint. Static preparation reuse is evident, but its share of runtime and any speed improvement are unmeasured. ACCEPT is source-contract acceptance, not shipping approval or capability readiness.
