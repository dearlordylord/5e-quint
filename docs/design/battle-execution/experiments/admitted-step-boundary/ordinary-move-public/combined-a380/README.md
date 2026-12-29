# Public Ready Ray asks for its attack roll

On the regular MCP surface, the first Move published Spike Growth damage,
offered the readied Ray, accepted Ready selection and accepted the target.
The attack question reported a +4 bonus. The driver required +5 and stopped
before answering or killing the producer. No attack result, process
restart, or ChatGPT result was observed. [ARM output](arm.log)

The reused Wizard draft wished for a Soldier background and
`two_and_one:int:con`. Soldier cannot increase Intelligence, so that choice
was absent and the draft helper took an offered choice. Intelligence 15
yields +2 and level 1 proficiency contributes +2. To keep the frozen +5
attack and the mover's 20 → 16 → 13 → 9 HP expectations, the next driver
will use a Criminal background and select +1 Intelligence from its
authorized list. [SRD backgrounds](../../../../../../../.references/srd-5.2.1/character-origins.md#L41-L59)

Snapshot `a380e39fcebf2bece3169c0227ad0519d9e2de8c`, tree
`c175e3d2e5348e6102923bf005e0ddac550a2757`, test blob
`31abfca1527d159ed1f2f2c95858060285e11413`. Runtime and descriptor match
the [previous combined run](../combined-b5b6/README.md).

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && git rev-parse HEAD^{tree} && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/mcp exec vitest run src/ordinary-move-core-ray-public.test.ts --maxWorkers=1 --bail 1'
```

ARM `aarch64`, Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`.
Exit 1, with one failed regular case and one skipped ChatGPT case.
