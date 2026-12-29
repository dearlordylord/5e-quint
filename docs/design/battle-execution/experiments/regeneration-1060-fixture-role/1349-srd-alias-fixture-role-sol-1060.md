# Independent SRD alias fixture classification

Read-only review at `1060c7d88c958a893cdf0d9f97eb68177c01c4d5`.

`packages/mcp/src/srd-authored-sneak-source-experiment.ts` registers Vitest scenarios for both MCP surfaces and uses `Table` to answer tool questions. Its `trip` lookup picks an offered answer and asserts that the option refers to the renamed Sneak Attack source. There are no module exports, source importers, MCP package exports, production entry points or source autoloaders for the file. The two active users copy it to a `.test.ts` entry for Vitest or table-facts qualification. The play transcript names that staged entry.

A byte-identical move to `srd-authored-sneak-source-experiment.test-support.ts` expresses the existing fixture role under the guard’s `test-fixture-boundary` rule. Updating the source of both copies preserves the staged entry and existing checks. MCP’s `**/*.ts` typecheck still includes the template. This review supports the filename and staging edits. The failed regeneration receipt stands pending a successful run at the repaired revision.
