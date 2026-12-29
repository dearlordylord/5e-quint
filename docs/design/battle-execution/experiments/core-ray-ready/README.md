# Shared Core through public Ready Ray

Research `09160043a4`, integrated on research branch `research/1349-current-master-replay` at `d3a2a538a2`, connects the fixture and real Ray to one shared procedure. Production selection remains native.

[Common function](ordered-hit.ts.txt), [complete zero-context patch from `d3842a50ee09`](core-connection.patch), [public execution](independent-public.log), [controls](independent-controls.log) and [Quint execution](independent-mbt.log) preserve the evidence. Canonical code is `git show 09160043a4:packages/battle-runtime/src/ordered-hit.ts`; `candidate-ray.ts` enters it after target admission and before the attack roll.

The public sequence uses actual regular MCP SDK tools. The Ray Wizard readies Ray for an attack hit. The Touch Wizard’s landed attack opens the offered Ready release. Ray’s earlier casting stays paid; the checks spend its Reaction once and the Touch Wizard’s Action and level-3 slot once. Ray selects its target and waits for a roll. A fresh server reconstructs the question from SQLite, refuses an unoffered Seeking decision without changing the checkpoint/accepted continuation/archive, then accepts a new roll. A hit asks Ray 2d8 Cold and Concentration DC 10 for four damage, then returns the same Touch 3d6 Necrotic. Touch settles at Wizard/Ogre 17/62 from 18/68. A natural 1 returns Touch immediately without Ray damage/save/slow, settling at 21/62. Both advance initiative. The hit branch cycles back, offers repeat and checks sheets returned by `end_battle`.

The shared hit-to-miss mutation removes the fixture's Shield question and resource payment, and restored MCP's Ray damage/save. Literal old-resolver substitution fails on the first question: expected Touch 3d6 Necrotic, received Ray 2d8 Cold. No later answer follows. Mutating only old `rollAttack` leaves Core hitting. The control runner recognizes that expected failure and exits zero; temporary bytes are independently restored and hashed.

Independent execution at `e7fe715fe0` passes two public cases (six skipped), the controls, and one existing Action/held Quint case (23 skipped), Rust seed 1349 with one sampled trace. The erased type fix `0c6e267b72` was independently reviewed; `09160043a4` adds only a comment. Final MCP typecheck/descriptor, scoped lint and fixture strict types pass in the author's run.

Recovery uses a new server in the same process and the same SQLite repository, not cold Core. An empty defense does not test changing AC. Shared Core is replay-free; the legacy post-damage adapter still receives replay options. General rule authority, Surface reuse, remaining profiles and full regeneration/stability remain open. No production switch follows.

Reproduce on the pinned revision under Node 22. Source `scripts/resource-lock-owner.sh` and wrap direct Vitest commands in `with_resource_lock_owner scripts/with-mbt-lock.sh`. `controls.sh` owns its broad lock.

```sh
pnpm --filter @dnd/mcp exec vitest run src/selected-ray-public-admission.test.ts -t 'route core'
bash docs/design/battle-execution/experiments/ordered-hit/controls.sh
QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 pnpm --filter @dnd/battle-runtime exec vitest run src/touch-ray-touch.mbt.test.ts -t 'candidate Ray Action Touch and Ray follows Quint for initHeld'
```
