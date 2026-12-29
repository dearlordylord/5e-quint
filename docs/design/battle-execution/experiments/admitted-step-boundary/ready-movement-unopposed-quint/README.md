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

[child]: ../ordinary-move-ready-child-expectations.md
[model]: ../../../../../../packages/battle-runtime/battle-runtime-ready-movement-unopposed.mbt.qnt
[driver]: ../../../../../../packages/battle-runtime/src/ready-movement-unopposed.mbt.test.ts
[ready]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1197-L1208
[opportunity]: ../../../../../../.references/srd-5.2.1/playing-the-game.md#L1094-L1100
[order]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1297
[spike]: ../../../../../../.references/srd-5.2.1/spells.md#L5136-L5147
[ray]: ../../../../../../.references/srd-5.2.1/spells.md#L4501-L4512
[terrain]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L725
