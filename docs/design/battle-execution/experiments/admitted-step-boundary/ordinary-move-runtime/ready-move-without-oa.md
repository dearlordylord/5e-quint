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
movement result of its own. The change set for this experiment only
adds the observed-play fixture and these expectations.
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

[ready-release]: ../../../../../../packages/battle-runtime/src/battle-reducer/readied-release.ts#L539-L578
[resume]: ../../../../../../packages/battle-runtime/src/battle-reducer/interrupt-continuation.ts#L589-L615
[run]: ready-move-without-oa-1971-arm.log
