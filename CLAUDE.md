Use pnpm. Implement the requested task and run focused checks.

Before proposing or revising a design, read the [project architecture](ARCHITECTURE.md)
and follow the [context map](CONTEXT-MAP.md) to the relevant contracts.

Design shared mechanics for a game without Shield. A privately authored Unit
using the same supported mechanics must work without teaching Core its name
or ID. Keep the trigger and bonus in the Unit and the hit recheck in Core.

Old saves never block a change. Add no compatibility or migration code for them.

When a calculation implements a named game rule, use a shared procedure named
for that rule. For example, express the SRD's Round Down rule as
`roundDown(damage / 2)`. Keep any exception with the rule that grants it.

When you ask a person to decide a D&D rule, quote the exact SRD sentence with file
and line from `.references/srd-5.2.1/`. Say where it is silent or ambiguous, give
the readings and your recommendation, and say what the engine does today. If the
text decides it, don't ask: follow it and say so.

Before you call a capability ready, or open or review a PR, read
[CONTRIBUTING.md](CONTRIBUTING.md).

The Quint specs formalize the SRD rules. Model-based testing (MBT) holds production
TypeScript to them. Lean, unit tests and MCP play don't replace it. Never delete
or cut that bridge for speed; repair or move stale or fake drivers. See
[executable owners](ARCHITECTURE.md#executable-owners) and
[CONTEXT-MAP.md](CONTEXT-MAP.md).

When reporting Lean research, lead with the behavior tested, what would
have gone wrong and what remains unknown. Omit translated record counts
unless asked about translation workload. They cannot measure rule coverage,
correctness or portability.
