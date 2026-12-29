# Can a second Core Ray miss while the first still waits for a Reaction?

Both public MCP surfaces played this case from character creation through End Battle. Each reopened SQLite with a new MCP host in the same Node process at Wizard B's attack roll. One Runtime Play Session carried two selected releases and the pending Tactical Shift. [Scenario][test]

## What each table played

1. The Druid casts Spike Growth. Wizards A and B each use Ready on their own turn and hold a separate Ray of Frost for damage. Both keep Concentration until they release their own spell. The tools create the Fighter as a level 5 Infernal Tiefling with the free Hellish Rebuke. [Ready][ready], [Ray of Frost][ray], [Hellish Rebuke][rebuke]
2. The Fighter uses Second Wind and chooses to move first with Tactical Shift. Crossing 5 feet of the thorns deals 4 Piercing damage and leaves the heal pending. A releases the held Ray in response. The Ray hits for 3 Cold, leaving the Fighter at 37 of 44 HP and Speed 20 with normal movement unspent. This separate damage offers B a release and offers the Fighter Rebuke against A.
3. B releases the held Ray. The table chooses the Fighter as the target and stops at B's attack roll. Both releases use the same selected Core implementation and appear under distinct saved route IDs. A's damage response is still on the stack. A fresh host and SQLite connection reconstruct both selected releases and return the same B question.
4. The table repeats A's Cold damage dice against B's current question. The MCP input guard refuses the unasked fill. The test reads the SQLite record and confirms the saved continuation and accepted operations are unchanged. The table reads the same B question and rolls a natural 1. [Natural 1][natural-one]
5. The direct tool response to B's miss offers the original Rebuke to A, with A's original damage source and no change to the Fighter's HP or Speed. The table declines that offer directly. Second Wind then heals 6 HP, leaving the Fighter at 43 of 44 HP with one Second Wind use spent and the free Rebuke unspent. Each Wizard spent a Reaction and ended Concentration. The Druid kept Concentration on Spike Growth. End Turn advanced to the Druid and End Battle preserved the Fighter's final HP.

The ordinary stale reply is a public input guard check. The test reads the saved record after that refusal. This run covers A waiting for a native response while B works through ordinary questions and misses. A hit that opens B's own native wait and recovery in a fresh Node process remain outside this public case.

## Exact run

On `d628cae5b0d2b4f3bf8a807218716b89b3df4089`, integrating Runtime candidate `8ad7637d240594b7d2c1fb2801e012f364ba7588`, both public games and the table-fact guard passed on `bedr-offload-1` with Node 24.22.3 and pnpm 10.29.3. Offload exited 0. The pulled output `10154f7a1ec1c3da11acee78cf2ce810c1f39835` has the same Git tree as the tested revision. [Raw log](d628cae5b0-arm.log)

On an isolated checkout of the exact revision, run the two games under the normal ARM verification lock.

```sh
OFFLOAD_TIMEOUT=900 /workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -eu
  export DND_VERIFICATION_BUDGET_GIB=22 DND_VERIFICATION_COMMANDS=2
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm run check:test-table-facts
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
    pnpm --filter @dnd/mcp exec vitest run src/two-core-rays-public.test.ts \
    --pool=threads --maxWorkers=1 --bail 1
'
```

[test]: https://github.com/dearlordylord/5e-quint/blob/1060c7d88c958a893cdf0d9f97eb68177c01c4d5/packages/mcp/src/two-core-rays-public.test.ts
[ready]: ../../../../../../../.references/srd-5.2.1/rules-glossary.md#L1199
[rebuke]: ../../../../../../../.references/srd-5.2.1/spells.md#L3125
[ray]: ../../../../../../../.references/srd-5.2.1/spells.md#L4501
[natural-one]: ../../../../../../../.references/srd-5.2.1/playing-the-game.md#L393
