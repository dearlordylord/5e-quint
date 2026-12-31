# Public ordinary Move stops when saving the Spike Growth response

The first ordinary Move reaches its Spike Growth dice question on the regular
MCP surface. Answering with `[2, 2]` gets
`PLAY_SESSION_STORAGE_FAILURE / gameWouldNotReopen`. The tool says the game
remains as it was before the answer. The Ready Ray offer has not been
published. This run used Runtime `c1d5fd0c9a1c58cf865ef636879404710787fc1a`
with the continuation descriptor inherited from `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`.
The public reply does not expose the internal continuation error.
[Storage refusal log](7e825-first-storage-refusal.arm.log)

The level 3 Wizard was created over MCP at 20 HP, AC 13, Speed 30 and without
Concentration. The public sheet and initial battle checks passed. A level 3
Druid cast Spike Growth before a separate level 1 Wizard readied Ray of Frost.
The mover reported the first path inside the area and outside the other
creatures' reach. That path submits no provoked Opportunity Attacks. The public
driver expects 16 HP and 10 feet spent after Spike, then 13 HP and Speed 20
after Ray, and 9 HP with 20 feet spent after a second Move. These consequences
remain expectations. The storage refusal happened before Ready selection,
process restart, Seeking Spell refusal and correction, or End Turn and End
Battle. The ChatGPT case was skipped after the first failure under
`--bail 1`. [Frozen expectations](../ordinary-move-spike-ray-expectations.md)
[Public driver](https://github.com/dearlordylord/5e-quint/blob/5cdc2fe6120075df40b39cf49f578ef581190be7/packages/mcp/src/ordinary-move-core-ray-public.test.ts)

Two earlier attempts stopped in setup. At `5cdc2fe612`, Wizard finalization
rejected duplicate base and subclass spellbook selections. At
`e552286449`, the driver incorrectly expected an empty list of potential
Opportunity Attack reactors before it reported the path. The fixture now
chooses disjoint spellbook entries and leaves that list unused. The public
input still reports a path without any provoked Opportunity Attacks.
[Spellbook setup log](5cdc-fixture.arm.log)
[Movement question setup log](e552-fixture.arm.log)

Run from the isolated checkout at
`7e825c753debbc870d60c5d730bdaed2ffa46534`:

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/mcp exec vitest run src/ordinary-move-core-ray-public.test.ts --maxWorkers=1 --bail 1'
```

ARM `aarch64`, Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`.
Exit `1`, one failed regular case and one skipped ChatGPT case. Runtime,
generated output, and production routing were unchanged by the driver.
