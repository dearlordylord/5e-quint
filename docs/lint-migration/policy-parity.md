# Lint policy parity

The candidate retains the project's correctness and architecture checks. The standard fixture suite exercises floating promises, unnecessary conditions and assertions, existing App and Battle Runtime exceptions, and Surface declarations. The domain suites preserve the five syntax rule corpora and typed discard semantics. The complexity and instruction audit suites verify their own gates.

## React and fixes

Run `pnpm exec node --test scripts/oxlint-parity-fixtures.test.mjs` through the shared broad resource lock. Three tests cover conditional React Hooks, missing effect dependencies, import sorting and type-only imports. Each invalid example has a valid counterpart or a fixed result accepted on a second pass. Fixes must be byte-for-byte stable.

The expected fixes were measured against the existing full ESLint configuration on baseline `baca2197f` with ESLint 9.39.4. ESLint reports `react-hooks/rules-of-hooks` and `react-hooks/exhaustive-deps` for the React fixture. It sorts `a-package` before `z-package` and rewrites the ReactNode import to `import type`. The candidate produced exactly those same two fixed source strings. The React fixture also reports the existing no-console warning in both configurations. The tests assert the relevant rule codes rather than claiming all unrelated diagnostics match.

These fixtures compare representative behavior. They do not establish identical diagnostics for every possible program or identical implementation of the two analyzers.

## Intentional policy decisions

Retire `functional/prefer-tacit`. Requiring point-free expressions is a stylistic preference and does not justify maintaining a separate semantic plugin. Retire `functional/no-mixed-types` as part of the agreed migration plan. The domain type system remains authoritative for accepted object and callable shapes. Neither retirement changes mutation restrictions, explicit call-result handling, architecture boundaries or type safety checks.

Keep import and destructuring sorting through the existing JavaScript plugins hosted by Oxlint. Preserve mutation protection through the TypeScript 7.1 checker. Preserve the justified branded-map assertion exception and the prohibition on suppressing MCP and Surface checks.

A final dependency inventory must distinguish the old ESLint runtime and parser stack from plugins whose npm names still begin with eslint. Such a name alone does not demonstrate a dependency on the old compiler.

## Final entry points

The ordinary root and package lint commands now invoke the composed Oxlint driver. It enforces warnings, runs the native semantic and mutation checks, and checks MCP and Surface suppression comments outside the suppressible linter. Scoped commands retain the global explicit-call-result gate so selecting one directory cannot bypass it. App autofix still invokes Oxlint fixes before formatting.

The migration preserves the TypeScript ESLint distinction between runtime values and values used only by type queries through the dedicated type-only-unused rule. Existing justified tuple exemptions use that exact replacement rule. Typed discard exceptions remain limited to the existing fourteen-file semantic scope and exact binding spans.

The two sorting plugins run through Oxlint's JavaScript API. The pnpm package hook removes only their ESLint host peer requirements because neither needs the ESLint runtime under that host. The frozen installation resolves no ESLint runtime. Other TypeScript consumers, including Madge and SDK tools, still own legacy compiler dependencies outside this migration.
