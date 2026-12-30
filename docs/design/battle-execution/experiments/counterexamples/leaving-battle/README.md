# A creature leaves the battle in the middle of a step

A Fire Bolt has hit. Before its damage, a Reaction drops the attacker's
familiar. The familiar disappears, and the Fire Bolt goes with it: no damage, and
the action is there again. The hit was already made, so it should deal its
damage. The aim is that a creature that is gone takes no further part, and that
nobody else loses anything by it.

This is violations 2 and 5 of the [scenes with several targets or
areas](../areas/README.md). Status: the rules below are settled by the text and
the existing rulings. The expectations were written before the fix and before
any of the new scenes was run. The [result](#what-the-runs-showed) is at the end.

## Who leaves, when, and what is still open

"Today" is `8e2cfb3961`, from reading the source.

| How a creature leaves                                             | Today                                                                                                | What can be open at that moment                                           |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| A familiar drops to 0 Hit Points                                  | Removed inside the damage (`damage-apply.ts`)                                                        | Anything in the next table                                                |
| A steed drops to 0, or its caster dies                            | Off the battlefield at once. Removed when no procedure is open (`summoned-creature-departure.ts`)    | The same, and it survives                                                 |
| The caster summons another steed                                  | The old one is removed inside the casting (`summoned-creature-combatants.ts`)                        | Only that casting, which goes on to add the new one                       |
| The owner dismisses the familiar, or gives it another form        | Removed as the last thing of the Magic action or of the casting (`companion-lifecycle-execution.ts`) | Only that act                                                             |
| The table takes a creature out. Its familiar goes with it         | Removed at once, by the table's own command. The MCP refuses it while an act waits for an answer     | A fall that waits for its landing, or damage due for a hit. Both are kept |
| A monster or a character drops or dies, or a spell takes one away | Nobody is removed. A73 and A119 let its turns pass                                                   | Nothing is lost                                                           |

Only the first row removes a creature while somebody else's step is open. The
second row shows the behaviour wanted, already in the runtime.

## What must still happen

| Open when the creature drops               | What follows                                                                      | Why                                                                                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Its own turn, in the middle                | The rest of its turn is over. The next creature starts its turn                   | A73, and A215 for a steed                                                                                                                      |
| The end of its own turn                    | The turn ends once. The next creature in the order has its turn                   | `spells.md:2297`: "When the familiar drops to 0 Hit Points, it disappears." Nothing there takes a turn from anybody                            |
| Its own move                               | It stays where it is. Whoever has not yet reacted to that move has nothing to hit | A190: a move "goes on from what the attack leaves"                                                                                             |
| Its own touch, which has hit               | The spell deals its damage. The slot, the action and its Reaction stay spent      | A190: "A weapon attack that has hit goes on in the same way", and so does a spell that is cast                                                 |
| An act of somebody else                    | It goes on from where it was                                                      | `playing-the-game.md:695`: "If the reaction interrupts another creature's turn, that creature can continue its turn right after the Reaction." |
| An act against it                          | What would still be done to it is lost, without a roll                            | A180                                                                                                                                           |
| A Reaction window for others               | It stays open for them                                                            | The same sentence of `playing-the-game.md:695`                                                                                                 |
| A Reaction window for it                   | It isn't asked. If nobody else is left to ask, the window closes                  | A73: no "rolls, saves, or choices"                                                                                                             |
| A save it owes                             | No save                                                                           | A73                                                                                                                                            |
| An area or effect that it is the source of | It ends with the creature, as today                                               | Unchanged: `activeEffectOutlivesSource`                                                                                                        |

## Expected results, written before the fix

W is a Wizard, A and B are others at the table, and Cat is a familiar with 1 Hit
Point. Everybody else starts at 40 Hit Points. Each scene is played straight
through, and again saved and restored at every pause. After each scene End Turn is
played, and the next creature must be the one that follows in the order.

| #   | Scene                                                                                                                  | Expected                                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L1  | Cat drops as its turn ends, beside Flaming Sphere or in Moonbeam                                                       | The creature after Cat has its turn. Cat is gone                                                                                                            |
| L2  | Cat drops as its turn ends and is the last in the order                                                                | The first creature has its turn, and the round goes up by 1                                                                                                 |
| L3  | W's Fire Bolt (10) hits B. A's readied Burning Hands (3) drops W's Cat                                                 | B 30, W 37, the action is spent. Cat is gone                                                                                                                |
| L4  | W's Fireball (8) hits A and B. A's readied cone (3) drops W's Cat                                                      | B is still asked for its Rebuke                                                                                                                             |
| L5  | Cat's own move provokes A and then B. A's Opportunity Attack drops it                                                  | B isn't asked. Cat's turn is over, the next creature starts its turn. A's Reaction is spent, B's isn't                                                      |
| L6  | W's own Burning Hands (8) catches Cat and two Warlocks                                                                 | Both are asked for a Rebuke. W's action and slot are spent, and it is still W's turn                                                                        |
| L7  | Cat holds a readied move. W reports its trigger, and Cat alone is asked. It moves, and A's Opportunity Attack drops it | It is still W's turn, W has its action, and nothing is left open. The only window that can ask a Cat is this one, so it never waits beside another creature |
| L8  | Cat delivers W's Shocking Grasp (5) and hits B. A's readied cone drops Cat                                             | B 35. W's action and Cat's Reaction are spent                                                                                                               |
| L9  | W and Cat are alone. W's own Burning Hands drops Cat                                                                   | W is alone in the battle, still on its turn. End Turn gives W the next round                                                                                |
| L10 | L3 with a steed in place of Cat                                                                                        | The same numbers. The steed is gone                                                                                                                         |
| L11 | L3 with two familiars, W's and B's, in A's cone                                                                        | The same numbers. Both are gone                                                                                                                             |
| L12 | How L3 leaves the familiar for its next casting                                                                        | It is recorded as disappeared at 0 Hit Points, with its form                                                                                                |
| L13 | Everybody else is dead. On its own turn a fall drops Cat                                                               | Cat is gone and recorded as dropped, so that a Character Sheet can take the battle back                                                                     |

The control for all of them is to remove a familiar inside the damage again: L1 to
L4 must fail.

## What the runs showed

Layer: Battle Runtime through the host transaction, in
[familiar-leaving-battle.test.ts](../../../../../../packages/battle-runtime/src/familiar-leaving-battle.test.ts),
and Quint MBT.

Before the fix L1 with L2, L3, L4, L5, L8 and L11 failed. L6, L7, L9, L10 and L13
already came out right, so they only show that the fix leaves them alone. L5 was
new: a familiar that dropped in its own move handed the turn on as if it had
already begun, so the next creature got no start of its turn.

The fix gives familiars the rule that steeds had. The damage only takes the
familiar's Hit Points. From then on it is off the battlefield, and one function,
`battleWithoutLeavingSummonedCreatures`, takes it out of the battle when no step
is open. A fall that waits for its landing doesn't hold that up, since a removal
keeps it.

The control is the old removal inside the damage. The same scenes fail again, and
so does the Quint model
[battle-runtime-creature-leaves-mid-step.mbt.qnt](../../../../../../packages/battle-runtime/battle-runtime-creature-leaves-mid-step.mbt.qnt):
random turns in which two familiars drop after a hit, in a move, and at a turn's
end. The older models for steeds and for Find Familiar let a creature drop only
between steps, so they couldn't see this.

## Not covered

- MCP play of these scenes.
- A familiar that drops from damage due for a melee hit while another such damage
  waits. It then leaves after the last one.
- Two creatures that fall together, one of them a familiar on its own turn that
  lands first. It leaves after the other has landed.
- When the last creature that can take a turn is gone, the host transaction ends
  in the defect `emptyActsAtSettledPoint`. That is older than this change. L13
  therefore ends below the transaction.
