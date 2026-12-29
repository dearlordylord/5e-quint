# Ordinary Move through Spike Growth, Ready Ray and return

The initial Runtime games and causal controls use
`44f6a85b54a3c6c813eaeeb9ec4ba6193e11982b` on
`exp/1349-ordinary-move-spike-ray`. The branch starts from the checked
`eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe` checkpoint. The older
[`eff41dd235` evidence][earlier] already established the missing damage
response after an ordinary Move. The new checks play the
[direct route][direct] and the [nested Ready movement route][child]
through Runtime's offered acts and retained transaction.

## Positive runs

Runtime TypeScript passed. Both new Runtime games passed on ARM
Node 24.22.3 and pnpm 10.29.3. [Raw log][positive]

- The direct game's level 3 Wizard starts at 22 HP, AC 13 and Speed 30.
  The first 5-foot route costs 10 and sourced Spike damage leaves 18 HP.
  The non-hit damage record contains the Druid, the Wizard, amount 4 and
  HP loss 4. The discovered Ray is selected under the original Move.
- In the child game, the level 3 Fighter has the same HP, AC and Speed.
  Before choosing Ray, the table reports the level 1 Fighter's held
  movement, takes that offered response, gives the 5-foot path out of
  the Ogre's reach and declines the actual Opportunity Attack. The
  Ogre keeps its Reaction. The child uses its held response and one
  Reaction, spends no turn movement, and the original Ray offer returns.
- In both games, restore at the selected Ray's attack roll. An unavailable
  Seeking Spell input returns the same state and question. The retained
  implementation accepts the correction of natural 10 and total 15
  through the returned pair without a second deployment selection.
  The Cold roll of 3 leaves 15 HP, Speed 20 and 10 feet spent.
  The Ray caster consumes their Reaction and held cantrip without
  spending a slot. The Druid keeps Concentration and has spent one
  level 2 slot.
- The completed ordinary Move reports one result in the direct game.
  The child game reports two in order, the original Fighter's movement
  costing 10 with a turn debit and the child Fighter's movement costing
  5 without a turn debit. The next offered Move spends the other 10,
  applies the second Spike roll to reach 11 HP, and reports its own
  result. The offered End Turn changes the active participant to the
  Druid while the Ray's Speed reduction remains.

## Static quality

The first complexity run on `b9ea7e9665` reported four new functions over
the limit. The subsequent change isolates movement admission, child
movement accumulation and retained-owner validation without changing the
checkpoint merge or the two fixtures. That change passed complexity and
exposed an annotation that widened the retained nonempty outcome arrays.
The final source keeps those types through the accumulator.
[First complexity log][complexity-first] [First requalification][types-first]

The qualification source `5917906941d71d24d51e5d3d4b51bb1e36375b77`
passes the full Runtime TypeScript check and both games again. It meets
the exact complexity baseline of 447 violations in 198 files. The baseline and configuration match the base. The two control
patches also apply cleanly to this source. [Qualification log][qualification]

## Causal controls

- `3181e62d7738a7c46701d333023aec6581c9fbc0` drops only the completed
  movements passed back into the inactive parent checkpoint. Vitest
  exits 1. The direct game passes. The child game reaches the post-Ray
  15 HP, Speed 20, 10 feet spent and expected resource costs. Its first
  failing assertion finds the original movement but no child movement.
  [Patch][drop-patch] [Raw log][drop-log]
- `aae31ffed15355df04278a50347776d66d4b61bb` forces a miss inside the
  shared `resolveOrderedHit` after its ordinary hit assessment. The Ray
  adapter remains byte-identical. The same accepted total 15 in both
  games closes Ray immediately, with the ordinary acts frontier instead
  of the Cold question. The mover stays at 18 HP, Speed 30 and 10 feet
  spent. The original movement and the optional child movement return in
  the same order. The test stops at that frontier without providing
  damage. Both mutation-specific assertions pass. [Patch][miss-patch] [Raw log][miss-log]

Each control runs in its own checkout. The patches apply to the tested
positive source for reproduction.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -e
  git rev-parse HEAD
  node --version
  pnpm --version
  uname -m
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c "
    set -e
    pnpm --dir packages/battle-runtime exec tsc --noEmit
    pnpm --dir packages/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts --maxWorkers=1
  "
'
```

The mutation runs use the same lock and omit the Runtime typecheck. This
qualification covers the in-memory retained Runtime transaction. The new
movement outcomes still need codec regeneration and persistence checks on MCP,
and the new composition still needs independent Quint MBT. The nested
fixture covers a parent with an already collected movement. A separately
reported movement under a Tactical Shift healing completion has a different
ordering boundary. Tactical Shift publishes its own movement at its
completion, so a generic prefix from a child could put the child's movement
first. This is a source concern with no executed case in this receipt.
The receipt qualifies the isolated Runtime candidate.

[earlier]: ../../spike-runtime-admission/README.md
[direct]: ../ordinary-move-spike-ray-expectations.md
[child]: ../ordinary-move-ready-child-expectations.md
[positive]: positive-44f6-arm.log
[drop-patch]: drop-child.patch
[drop-log]: drop-child-3181-arm.log
[miss-patch]: core-forced-miss.patch
[miss-log]: core-miss-aae3-arm.log
[complexity-first]: complexity-first-b9ea-arm.log
[types-first]: type-first-19e8-arm.log
[qualification]: qualification-5917-arm.log
