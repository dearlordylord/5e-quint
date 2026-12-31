# A Ready movement completes without an Opportunity Attack

This profile changes the [ordinary Move child scene][child] at
B's 5-foot movement. It keeps the Fighter's two Spike Growth
segments, the response to their visible recoil, the restored
Core Ray and the public End Turn. In this profile B begins and
ends on clear ground beyond the reach of the Ogre and all
other foes. No creature sees B leave its reach during this
path. The table supplies this route and the absence of any
provocation. B keeps the same Ready Action and spends one
Reaction to move. C's Reaction remains available.
[Ready and Reaction][ready] · [Opportunity Attacks][opportunity]

## Qualified Runtime behavior

Full Runtime package types and the added strict Rust Quint-to-Runtime
walk passed on ARM with Node 24.22.3. Seed 1349 used one sample
and one trace. The single reach row recorded all 23 operations
after initialization and ended on the offered End Turn.
B's movement returned directly to the Ray offer and appeared
after the Fighter's in the original Move's published results.
The Ogre kept its Reaction.
[ARM log](db2d-strict-arm.log) · [Reached operations](db2d-reach.jsonl)

The Runtime source was `ef19b369acf2c94cdfd3bd37243500a7e4c45743`.
The combined commit `db2de72044e4be16aed353453d58b464213af049`
matched the observed ARM HEAD and tree
`1933cb530f6a5e8083dcad5461fc29bf0dcd3ed5`.
This run covers the fifth scene. The four earlier scenes ran
separately on the same Runtime source, with their validators
unchanged in this checkout. Their evidence commit is
`27aa7b88c7af1ea8b92eefcc9ab915c2277198cd`. [Four-scene qualification][previous]

## Producer control

The same Rust trace failed when the direct Ready release stopped
publishing its completed movement. The model, driver and earlier
validators are identical in both combined trees. Their only source
difference is `packages/battle-runtime/src/battle-reducer/readied-release.ts`.

The first divergence was `rollCold`. The original Move settled
after the accepted Ray damage answer, but its published movement
list contained no entry for B. The driver expected B's 5-foot cost,
zero provoked Opportunity Attacks, and no turn movement debit.
The run exited 1 at this assertion, before the second Move and
End Turn, with no completed reach row. [ARM control log](40d2-control-arm.log)

| Item                             | Object                                     |
| -------------------------------- | ------------------------------------------ |
| Control Runtime source           | `6f49f22243d0e5f5a8c571a619b79c7490ac4afa` |
| Combined control and remote HEAD | `40d2707d920e50ba029545dd3c44352ce8dbfd67` |
| Local and remote control tree    | `4e70e62fab276fcb9b3ac88051d7a00e2a70ada4` |

## Expected play

The Fighter has 18 HP and 10 feet of turn movement spent at
the shared cue. The Fighter orders B's Ready movement first.
The submitted movement must return directly to the original
offer for A's Ready Ray. B's movement costs 5 feet of its Ready
allowance. The Fighter's HP and movement spent stay at 18 and 10.
[Simultaneous Effects][order] · [Spike Growth][spike]

A's selected Core Ray resumes from its attack declaration
after a restore and a refused Seeking Spell response. The
answer on the returned question hits AC 13 with total 15 and
deals 3 Cold. The Fighter has 15 HP and Speed 20. The original
Move now completes with exactly two movements in order.
The Fighter moved 5 feet at a cost of 10 from turn movement
and B moved 5 feet at a cost of 5 with its Ready Reaction.
A spends one Reaction and releases Concentration on the
held cantrip. The Druid retains Spike Growth Concentration
and one expended spell slot.
[Ray of Frost][ray] · [Difficult Terrain][terrain]

The second offered Move costs the remaining 10 feet of the
Fighter's turn movement and produces only that movement. A
second 4 Spike Growth damage leaves 11 HP and 20 feet spent.
The offered End Turn advances initiative to the Druid.

The [model][model] was frozen at
`74df8478665698104a5b24e1c44f7b86f5a1162a`, blob
`2716a68ecca0a35c0f8c9489cb30307b437c6393`. It imports the
existing child model and replaces the Opportunity Attack
offer and decline with a single transition from the offered
movement to the original Ray decision. The fixed walk has
23 post-initialization operations. Standalone Quint type
checking and its TypeScript simulation reached the terminal
witness on ARM at seed 1349 with one sample.
[Model log](bf88-model-arm.log)

The [Runtime driver][driver] froze at
`2cb9cf00f8d9f16c553a4ae0b00f021cf3877c5d`, blob
`bbb4759f9b6c37b53a99ac5ccb3ec921619c07e3`. It answers B's
discovered movement question with the clear, unopposed path,
checks that the same Ray offer returns directly, and takes
movement results from the original Move's actual completion.
The four earlier validators retain their source blobs.

## Reproduce

Check out the combined positive commit for the full package type check.
The replay works from either combined commit and prints the reached
operations on success. Each command uses the dedicated ARM server.

```sh
OFFLOAD_TIMEOUT=660 /workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -eu
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/battle-runtime typecheck
'
OFFLOAD_TIMEOUT=660 /workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -eu
  uname -m
  node --version
  git rev-parse HEAD HEAD^ HEAD^^ HEAD^{tree}
  . scripts/resource-lock-owner.sh
  reach_file=$(mktemp /tmp/unopposed-ready-quint-reach.XXXXXX)
  trap "rm -f -- \"$reach_file\"" EXIT
  rc=0
  QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1 MBT_REACH_FILE="$reach_file" with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --dir packages/battle-runtime exec vitest run src/ready-movement-unopposed.mbt.test.ts --bail=1 || rc=$?
  cat "$reach_file"
  git status --short
  git rev-parse HEAD^{tree}
  exit "$rc"
'
```

[previous]: ../movement-return-order/README.md
[child]: ../ordinary-move-ready-child-expectations.md
[model]: https://github.com/dearlordylord/5e-quint/blob/db2de72044e4be16aed353453d58b464213af049/packages/battle-runtime/battle-runtime-ready-movement-unopposed.mbt.qnt
[driver]: https://github.com/dearlordylord/5e-quint/blob/db2de72044e4be16aed353453d58b464213af049/packages/battle-runtime/src/ready-movement-unopposed.mbt.test.ts
[ready]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1197-L1208
[opportunity]: ../../../../../../.references/srd-5.2.1/playing-the-game.md#L1094-L1100
[order]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1297
[spike]: ../../../../../../.references/srd-5.2.1/spells.md#L5136-L5147
[ray]: ../../../../../../.references/srd-5.2.1/spells.md#L4501-L4512
[terrain]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L725
