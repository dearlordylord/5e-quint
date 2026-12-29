# Forcing a Core miss changes the restored public Ray without losing Move

The same regular public game restored the selected Ray's attack question in a
new process and corrected the rejected Seeking Spell answer with natural 10,
total 15. Forcing the shared ordered-hit procedure to miss made that correction
return directly to the mover's offered acts. No Cold question was asked,
the mover stayed at 16 HP and Speed 30, and the first Move had spent 10 feet.
The second Move cost another 10 feet, dealt a fresh 4 Spike Growth damage,
and left the mover at 12 HP. End Turn advanced to the Druid and End Battle
published the 12 HP sheet. [ARM output](arm.log)

The control verified the Wizard's level 1, Intelligence 16 and proficiency +2
before the spell answers, and the +5 attack bonus at the question. The Ready
Reaction was spent and its holding Concentration ended. The Druid retained
Concentration and used one level 2 slot. The Ray caster used no slot. In the
[original build](../combined-8dd/README.md), the same attack correction asked
for the Cold die and reduced Speed to 20. The first difference is what the
accepted attack answer asks for.

The control ran on `5130d19806d88f15744d96ea34c0a868d9f322d6`, tree
`a4f56cac07497b22ea4a9f3471a345a22a35ece0`. Its parent
`e6d259372a5e8fc6a6480ce8cf3d353a0da5c199` changes only the test's miss
expectations and early caster checks. The next commit changes only
`ordered-hit.ts`. The Ready adapter, SQLite process worker and generated
continuation descriptor match the positive build. The archived patches use
zero context and can be applied with `git apply --unidiff-zero`.
[Miss observation patch](observe-miss.patch) [Core mutation](forced-miss.patch)

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'git rev-parse HEAD && git rev-parse HEAD^{tree} && node --version && pnpm --version && uname -m && . scripts/resource-lock-owner.sh && with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/mcp exec vitest run src/ordinary-move-core-ray-public.test.ts --maxWorkers=1 --bail 1 --testNamePattern "ordinary Move on regular"'
```

ARM `aarch64`, Node `v24.22.3`, pnpm `10.29.3`, Vitest `4.1.11`.
Exit 0. The regular case passed. The filter skipped ChatGPT for this
single control.
