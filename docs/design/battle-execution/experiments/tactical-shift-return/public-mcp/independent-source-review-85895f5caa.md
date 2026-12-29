# Tactical Shift public scenario: bounded source review

Frozen revision: `85895f5caa7b9fbab7bb45308e7a9276ac87742f`.

Verdict: no blocker found in the reviewed source. This is a source review only; no test was run for this review and it does not establish Runtime, MCP play, MBT, or production readiness.

- [`tactical-shift-return-public.test.ts:168`](../../../../../../packages/mcp/src/tactical-shift-return-public.test.ts#L168)–210 constructs the area and answers the requested movement facts; lines 364–401 choose move first and answer the Spike Growth damage question. The prepared-answer helper requires each nonoptional prepared answer to have been asked.
- [`tactical-shift-return-public.test.ts:221`](../../../../../../packages/mcp/src/tactical-shift-return-public.test.ts#L221)–251 selects the offered Ready release on each public surface. Lines 274–295 select the experimental `resolveCoreReadiedSpell` dependency; after reopening, reselection is forbidden and calls to the selected resolver are counted. This source check alone cannot exclude a functionally equivalent substitution inside the resolver: causal controls remain necessary.
- [`tactical-shift-return-public.test.ts:403`](../../../../../../packages/mcp/src/tactical-shift-return-public.test.ts#L403)–421 check HP after Spike Growth and before the Ray roll, and the chosen target. Lines 423 onward inspect the saved selected implementation and pending healing, reopen SQLite, compare the recovered frontier, reject a malformed option, and submit a new valid attack answer. The saved continuation and operations are checked unchanged after rejection.
- The final checks require HP `M−1` after 4 Spike Growth damage, 3 Ray damage and one 6-point heal; Second Wind uses change from 3 to 2, the bonus action and reaction are spent, the held Ray is removed, and End Turn advances to the druid. The resulting sheet checks HP and one expended use. These assertions distinguish the specified single errors of early healing, a missing or repeated Ray, and repeated healing; they do not exclude every compensating combination of errors.

`Table.reopen()` closes the server and repository and opens a new server and SQLite connection **in the same OS process**, reusing the application services. This is not a new-process recovery check. The source review does not replace the author's execution or causal controls.
