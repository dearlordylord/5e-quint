# Ready Movement as a child without an Opportunity Attack

## Frozen comparison

Use the same scene that applies 4 Spike Growth damage to the ordinary
mover before the offered Ready Ray. During that response the table
reports B's Ready trigger. B takes a 5-foot path on clear ground.
For this comparison the path stays outside the Ogre's reach and
provokes no Opportunity Attack. B still spends the Reaction and the
held response. The original Ray returns, restores at its roll,
refuses the unavailable Seeking answer and accepts the correction
for a hit and 3 Cold. The ordinary mover still finishes at 15 HP
and 10 feet of turn movement spent.

If every completed movement is available for reporting, the final
result contains the ordinary mover's outcome followed by B's
5-foot result. The fixture stops at the first divergent question
or result. The aim is to locate whether the unopposed Ready release
produces an outcome the collector can consume.

The source predicts a producer boundary on both the base and the
qualified source `16f8064c717a400a7171bbb2b4b3e31bac8b0d14`.
When the release provokes an attack, the movement continuation
settles the path afterwards and returns a movement outcome. Without
that window, the direct release applies the movement, removes the
held response and returns state and snapshot. That branch has no
movement result of its own. The initial comparison adds the
observed-play fixture and these expectations.
[Direct or interrupted release][ready-release] · [Movement resumption][resume]

## Observed result

The one requested ARM game at
`1971f7666bed8fbdd76a3d22a9faf7501d796b51` reached that final
result. B spent the Reaction and held movement, kept its HP, and
spent zero turn movement. The Ray returned to the original Move
after restoration and correction. The original mover had 15 HP,
Speed 20 and 10 feet spent. The first disagreement was the result
list. It contained the original Move only, with no entry for B.
[Raw log][run]

The unopposed Ready release source is byte-identical at
`eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe` and `16f8064c71`.
This establishes the producer boundary in the qualified composition.
The base comparison is a source comparison. The executed comparison
uses the qualified Runtime and the additional no-attack fixture.

## Returning the completed Ready Movement

The direct release now returns its completed path in `movements`, using
the same normalization as settling a Move after an interruption. It
checks whether the movement changed the state before consuming the
held response. A stopped path therefore contributes no movement. The
enclosing result can collect B's path through its existing movement
handling. [Release][ready-release] · [Shared movement result][settle]

The first correction, `295fbf030b4212afc1f03d5c2232143aea876e43`,
passed all five scenario checks. Its additional branch raised the direct
release's measured complexity from 15 to 16. The shared procedure now
returns the singleton movement list when a path completes, which keeps
that branch out of the release. [First run][first-correction]

The revised source `ef19b369acf2c94cdfd3bd37243500a7e4c45743` passed
all five scenarios on ARM Node 24.22.3 and pnpm 10.29.3. The previously
missing B result follows the original Move and reports 5 feet with zero
turn movement spent. The Fighter still has 15 HP, Speed 20 and 10 feet of
turn movement spent after Ray. The four other scenarios cover direct
Ray, Ready Movement interrupted by an Opportunity Attack, Tactical
Shift moving before B, and B moving before the original Move. Complexity
meets the exact baseline of 447 existing violations in 198 files.
[Raw log][correction]

## Removing the direct result again

The control `6f49f22243d0e5f5a8c571a619b79c7490ac4afa` removes the
seven lines that return the completed path from the direct release. It
keeps the shared procedure, fixtures and response costs from `ef19b369ac`.
The same five scenarios produce four passes and one failure. The scene
without an Opportunity Attack reaches the expected Ray damage, Speed and
costs. Its final movement list contains only the original Move again.
[Reproduction patch][control-patch] · [Raw log][control-run]

Run the five scenarios and complexity in an isolated checkout of the
revised source with the standard ARM lock. For the control use its
revision and run only the test command under the same lock.

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  set -e
  git rev-parse HEAD
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash -c "
    set -e
    pnpm --dir packages/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts --maxWorkers=1
    pnpm check:complexity
  "
'
```

The checks qualify this Runtime slice. Public MCP play and Quint MBT
for the change remain open.

[ready-release]: https://github.com/dearlordylord/5e-quint/blob/295fbf030b4212afc1f03d5c2232143aea876e43/packages/battle-runtime/src/battle-reducer/readied-release.ts#L539-L586
[resume]: ../../../../../../packages/battle-runtime/src/battle-reducer/interrupt-continuation.ts#L589-L615
[run]: ready-move-without-oa-1971-arm.log
[settle]: ../../../../../../packages/battle-runtime/src/battle-reducer/movement-procedures.ts#L1824
[first-correction]: direct-ready-move-295f-arm.log
[correction]: direct-ready-move-ef19-arm.log
[control-patch]: drop-direct-ready-move-outcome.patch
[control-run]: direct-ready-move-6f49-revert-arm.log
