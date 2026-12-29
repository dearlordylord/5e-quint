# Ready Movement after an earlier Move

This comparison starts from `e04b43de28e2e031ece5e3f1a43280ca0b15a24b`.
The [earlier Ready Movement comparison][without-oa] held B still on B's
own turn. This variation puts two completed paths of equal length by the
same creature on different turns. The enclosing Move should report the
path caused by the Reaction exactly once.

SRD 5.2.1, Playing the Game, Your Turn, says “On your turn, you can move
a distance up to your Speed and take one action. You decide whether to
move first or take your action first.” Ready says “Then, you choose the
action you will take in response to that trigger, or you choose to move
up to your Speed in response to it.” B can therefore take the ordinary
Move and Ready on the same turn, then move in response to the trigger on
the Fighter's turn. [Your Turn][your-turn] · [Ready][ready]

## Frozen expectations

1. Discover B's offered ordinary Move. The table supplies 5 feet on
   clear ground outside Spike Growth and the Ogre's reach. Settlement
   reports B's 5 feet against B's movement for that turn. B then uses
   the offered Ready action for Movement.
2. The Fighter moves through Spike Growth, spends 10 feet of movement
   on the 5-foot path and takes 4 piercing damage. The table reports B's
   held trigger. B uses the offered Ready Movement for another 5 feet
   on clear ground without provoking an Opportunity Attack. B's Reaction
   and held response are spent. B's recorded turn movement stays at 5.
3. The original Ray offer returns. Select the Core Ray, restore at its
   attack roll, submit the unavailable Seeking input and correct it on
   the returned transaction. The hit deals 3 Cold. The Fighter ends
   the Move at 15 HP, Speed 20 and 10 feet spent. The result contains
   exactly the Fighter's path at cost 10 and B's Reaction path at cost
   5, in that order. B's earlier ordinary Move belongs to its own
   already finished result.
4. The Fighter's End Turn advances initiative to the Druid. B still
   has the earlier 5-foot debit. Stop at the first divergent question,
   cost or result if any of these steps disagree.

[Fixture][test]

[without-oa]: ready-move-without-oa.md
[your-turn]: ../../../../../../.references/srd-5.2.1/playing-the-game.md#L903
[ready]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1199-L1206
[test]: ../../../../../../packages/battle-runtime/src/ordinary-move-spike-core-return.test.ts
