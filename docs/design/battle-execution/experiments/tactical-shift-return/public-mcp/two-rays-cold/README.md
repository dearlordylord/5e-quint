# Can two Core Rays keep their Reaction offers across a process restart?

One Tactical Shift and two selected Ray of Frost releases share a single Runtime battle. The regular and ChatGPT MCP games start with public character creation and run through End Battle. Each game's Fighter has a native Hellish Rebuke offer from both hits when the test kills the producer process. [Cold scenario][cold], [previous public B-miss scenario](../two-rays/README.md)

## What each table played

1. The Druid casts Spike Growth. Wizards A and B each Ready a separate Ray of Frost on their turns. The Fighter uses Second Wind and chooses to move first with Tactical Shift. The 5-foot move deals 4 Piercing damage and leaves the heal pending. [Spike Growth][spike], [Ready][ready], [Tactical Shift][tactical]
2. A releases the held spell and hits the Fighter for 3 Cold damage. A's hit offers B the release of the second held spell and offers the Fighter Hellish Rebuke. B releases and hits for 4 Cold damage. The Fighter is at 33 of 44 HP with Speed 20 and normal movement unspent. SQLite has both resolved damage response frames under distinct routes for the same selected Core implementation. Each Wizard used a Reaction and ended Concentration. The Druid kept Concentration. [Ray of Frost][ray], [Hellish Rebuke][rebuke]
3. The harness sends SIGKILL to the producer and awaits its stdio close. SDK 1.30.0 clears its process reference when Node's ChildProcess emits `close` in `@modelcontextprotocol/sdk/dist/esm/client/stdio.js:83–86`. The harness asserts the transport PID is null, then starts the consumer with a distinct PID. The consumer reads the same SQLite play session and has the retained resolver dependency registered. The consumer's selector would fail a fresh procedure selection. The test records the signal sent and child close, with no assertion on the child's exit status. [Process harness][process-harness], [SDK version locked for MCP][lock]
4. The first read in the consumer returns the same B offer. Repeating B's damage answer there is refused by each surface's public input guard. A direct SQLite check shows the saved continuation and accepted operations did not change on refusal. The table reads the B offer and declines it. The direct response exposes A's original Hellish Rebuke offer. The top saved damage response is A's 3 Cold damage and the Fighter is still at 33 HP.
5. The table declines A directly. Second Wind heals 6 HP once and leaves the Fighter at 39 of 44 HP with one Second Wind use and the Bonus Action spent. The Fighter's Reaction and free Rebuke remain available. The interrupt stack is empty, both held spells are gone, and the Druid still concentrates. End Turn advances to the Druid. End Battle preserves the Fighter's HP and the checked resources on the character sheet. [Second Wind][wind]

The test inspects the saved continuation without supplying it to the consumer. The incorrect damage fill is a public input guard check, so the run does not exercise Runtime rejection of an admitted invalid answer. The two native waits are declined. The earlier single-native-wait game covers casting Rebuke. The production route stays in place.

## Exact run

The test source was `92750958576e89ffe5b7346e7f615e2b1812a495` on ARM host `bedr-offload-1`, with Node 24.22.3 and pnpm 10.29.3. The source only adds or refactors test scaffolding. Both cold games passed with the 200-second per-game deadline. The test-table fact check and full MCP typecheck, including continuation codec verification, passed. Offload exited 0 and returned `228dfde7ea5e8917218065aaf1e73b5a14c8b839`, with the exact tested tree. [Cold ARM log](9275095857-arm.log)

| Public surface | Producer PID | Consumer PID | Saved revision at B | Fighter HP before → after | Test duration |
| -------------- | -----------: | -----------: | ------------------: | ------------------------: | ------------: |
| Regular        |       748309 |       759101 |                  72 |                   33 → 39 |     163.216 s |
| ChatGPT        |       763052 |       768248 |                  74 |                   33 → 39 |     154.003 s |

From a clean isolated checkout of the exact test source, reproduce under the normal ARM workspace lock.

```sh
OFFLOAD_TIMEOUT=900 /workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -eu
  export DND_VERIFICATION_BUDGET_GIB=22 DND_VERIFICATION_COMMANDS=2
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run check:test-table-facts
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
    pnpm --filter @dnd/mcp exec vitest run src/two-core-rays-cold-public.test.ts \
    --pool=threads --maxWorkers=1 --bail 1
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/mcp run typecheck
'
```

## Shared fixture regression

The existing regular and ChatGPT B-miss games passed on the same exact source after the common fixture was extracted. They ran through the existing local connection and same-process SQLite reopening at B's attack roll. The regular game took 55.820 seconds and the ChatGPT game 54.791 seconds. Offload exited 0 and returned `0c6ef86112a74d4fe69786a1f6d85c1b5136c9b6`, with the exact tested tree. Reproduce with the same locked Vitest command above using `src/two-core-rays-public.test.ts`. [B-miss ARM log](9275095857-miss-regression-arm.log)

[cold]: https://github.com/dearlordylord/5e-quint/blob/92750958576e89ffe5b7346e7f615e2b1812a495/packages/mcp/src/two-core-rays-cold-public.test.ts
[process-harness]: https://github.com/dearlordylord/5e-quint/blob/92750958576e89ffe5b7346e7f615e2b1812a495/packages/mcp/src/selected-ray-core-process.test-support.ts
[lock]: ../../../../../../../pnpm-lock.yaml#L455
[spike]: ../../../../../../../.references/srd-5.2.1/spells.md#L5136
[ready]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L1199
[tactical]: ../../../../../../../.references/srd-5.2.1/classes.md#L4830
[ray]: ../../../../../../../.references/srd-5.2.1/spells.md#L4501
[rebuke]: ../../../../../../../.references/srd-5.2.1/spells.md#L3125
[wind]: ../../../../../../../.references/srd-5.2.1/classes.md#L4794
