# Public Move reaches the selected Ray's target question

The regular MCP game published the first Spike Growth damage, left the mover
at 16 HP with 10 feet spent, and offered the Wizard's readied Ray. The tool
accepted that selection and asked for the Ray target. This passes the earlier
storage refusal on the first Spike Growth dice answer. The test then stopped
while preparing the Ray target reply. [ARM output](arm.log)

The driver called `reportsAsAsked`, which requires at least one
`damageTakenReactionRequests` entry. The mover has no damage response. The
locally decoded target question correctly omits that key. The next test
revision can use the existing `castsAt` default for responses that were not
asked for, as the public Tactical Shift test does in its case without Rebuke.
The target reply, attack roll, process restart, correction, second Move,
and turn and battle endings were not reached. ChatGPT was skipped after the
first failure. [Public driver](https://github.com/dearlordylord/5e-quint/blob/b5b6f683852590854ced97fa8efced1aad97e3e2/packages/mcp/src/ordinary-move-core-ray-public.test.ts)

Snapshot `b5b6f683852590854ced97fa8efced1aad97e3e2`, tree
`3e64cd37444f32e945d797c439ed732a42ae4fc4`, based on the generated-descriptor
commit `5aa3d5b478ed2fc5155f5f8adecfca6c2df493c8` and Runtime
`16f8064c717a400a7171bbb2b4b3e31bac8b0d14`. The single added test file uses
blob `cc27008c0e4ec0a378617461e9e850688a2a99d8`, exactly the earlier driver.
The continuation descriptor blob is `671d02c796726f680a1af89487ef2625cb118d0c`.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && git rev-parse HEAD^{tree} && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c "pnpm --dir packages/mcp typecheck && pnpm --dir packages/mcp exec vitest run src/ordinary-move-core-ray-public.test.ts --maxWorkers=1 --bail 1"'
```

ARM `aarch64`, Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`.
The full MCP typecheck and codec check passed before Vitest started. The
codec check counted 13,780 descriptors and 65 refinements in 2,390,815
bytes. The combined command exited 1 with one failed regular case and
one skipped ChatGPT case.
