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
[familiar-leaving-battle.test.ts](https://github.com/dearlordylord/5e-quint/blob/73f2f48a8b54743a6fe21ef114548c3d517a528d/packages/battle-runtime/src/familiar-leaving-battle.test.ts),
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
[battle-runtime-creature-leaves-mid-step.mbt.qnt](https://github.com/dearlordylord/5e-quint/blob/73f2f48a8b54743a6fe21ef114548c3d517a528d/packages/battle-runtime/battle-runtime-creature-leaves-mid-step.mbt.qnt):
random turns in which two familiars drop after a hit, in a move, and at a turn's
end. The older models for steeds and for Find Familiar let a creature drop only
between steps, so they couldn't see this.

## Second round: between the drop and the end of the step

An outside review blocked the fix. Until the step ends the creature is still in
the battle's list, and some readers treat it as if it were there. The probes below
ran on `73f2f48a8b` before any repair.

| Probe                                                                          | What happened                                                                                                         |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| W's Fire Bolt hits C, the Cat. A's readied cone drops C before the damage      | The step is stuck. The answer to the cone is refused: "Spell target must be a combatant within ... range"             |
| The same with Guiding Bolt, Ice Knife, Chromatic Orb, Acid Arrow               | Stuck in the same way. Scorching Ray goes on with its next ray                                                        |
| The same with a Longsword, and with an Opportunity Attack                      | The weapon's damage dice are asked for a Cat that is gone                                                             |
| A second readied cone goes off after C is gone                                 | The cone may name C, and asks its save                                                                                |
| A steed hits a creature with Fire Shield. The hit's Reaction kills the Paladin | Fire Shield asks its damage against the steed, which is gone with 25 Hit Points                                       |
| On C's own turn a cone drops C and breaks W's Concentration on C's Fly         | The table is asked whether C, which is gone, can stop its fall                                                        |
| The same, with the Fly on B                                                    | B's fall is asked, which is right. C waits for it at 0 Hit Points, and a Character Sheet can't take the battle back   |
| C drops on its own turn beside a creature with Legendary Actions               | No Legendary Action is offered. The same after a goblin that dies on its own turn, so this is older than the familiar |

### One question

The engine had two names. _Away_ meant that a spell took the creature off the
battlefield and that it can come back (Banishment, Blink). _Off_ meant away, or
gone because its spell ended its stay. Everything that asks "can this be reached,
does it take up space, does its aura work" wants _off_, and a reader that asked
_away_ was wrong only while a step was open. So the difference shouldn't exist as
two questions. There is one, _where is the creature_, and "disappeared" is one of
the places. `combatantIsAwayFromBattlefield` goes. The places still differ in two
rules: only the Ethereal Plane can be seen into, and a creature that is dead,
disappeared or on another plane for good takes no more turns.

What a creature had begun is a different matter (A190). An answer that was
accepted while its creature was there isn't checked again when the step goes on.

### Keep it, or take it out at once

| Alternative                                                | What it needs                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep it until the step ends, with the place _disappeared_  | One place more. Every rule that Banishment and Blink already have (areas, auras, grapples, holds, sight, light) then holds for it without a change                                                                                                                                                                     |
| Take it out at once, and give the open step its last facts | Each open frame, list of answers, damage event and turn has to work with a creature that isn't in the list. Six places in the engine answer that with a refusal ("has left the Battle"). A step replays from its saved answers, so its last facts would have to be saved with it, and the order would move in mid-turn |

The first is chosen. The second makes "the creature isn't listed" a second way to
be gone, which is the same trouble again.

### Expected results, written before the repair

Rules: `spells.md:2297` ("When the familiar drops to 0 Hit Points, it
disappears."), `spells.md:2316` ("The steed disappears if it drops to 0 Hit
Points or if you die."), A73, A119, A180, A190, and for Legendary Actions
`monsters-A-Z.md:100` ("Immediately after another creature's turn"). Each scene
runs straight through and saved and restored at each pause.

| #   | Scene                                                                                                 | Expected                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| G1  | W's Fire Bolt hits C. A's cone (3) drops C                                                            | No damage dice for the bolt. The action is spent, W 37, C gone                                                              |
| G2  | G1 with Ice Knife, with B beside C                                                                    | No dice for the shard's hit. It still explodes: B saves, and nobody else (A180). The slot is spent                          |
| G3  | G1 with Scorching Ray, the second and third ray at B                                                  | The two rays strike B                                                                                                       |
| G4  | G1 with a Longsword                                                                                   | No damage dice. The attack is spent                                                                                         |
| G5  | C moves on its own turn. D's Opportunity Attack hits it, and A's cone drops it first                  | No damage dice for the attack. D's Reaction is spent. The next creature starts its turn                                     |
| G6  | W's save spell on C and B. B fails, and A's cone, readied for a failed save, drops C                  | B takes the damage. C is gone, W's slot is spent                                                                            |
| G7  | Two readied cones for one hit. The first drops C, the second names C                                  | The second cone is refused with C in it, and accepted without                                                               |
| G8  | A Paladin's steed hits B, who has Fire Shield. A's cone kills the Paladin                             | The hit deals its damage (A190). Fire Shield asks nothing. The steed is gone, and the next creature starts its turn         |
| G9  | B holds the steed in a grapple. A's cone kills the Paladin after W's Fire Bolt has hit                | At the next pause, before the bolt's damage, B holds nothing                                                                |
| G10 | C has Fly from W. On C's own turn a cone drops C and breaks W's Concentration                         | Nobody is asked about C's fall. C is gone                                                                                   |
| G11 | G10 with the Fly on B                                                                                 | C is gone and recorded as dropped, and B's fall is asked. After the landing the next creature starts its turn               |
| G12 | C drops on its own turn beside a creature with Legendary Actions. Also: a goblin dies on its own turn | The next creature starts its turn, and Legendary Actions are offered as after an ordinary turn                              |
| G13 | What the snapshot says of C at a pause after the drop                                                 | It isn't on the battlefield: it has disappeared                                                                             |
| G14 | A steed is the only creature left, and drops                                                          | It stays listed as disappeared, since a battle has at least one creature. Nothing is offered, and the table ends the battle |
| G15 | L1 to L13                                                                                             | Unchanged                                                                                                                   |
| G16 | W cleaves from B to C. A's cone, set off by the second hit, drops C (added after the repair)          | The hit on B stands. No damage dice for the second hit                                                                      |

The controls take one part of the repair away each, and must fail the scene named
for it.

## What the second round showed

Layer: Battle Runtime through the host transaction, in
[creature-gone-mid-step.test.ts](https://github.com/dearlordylord/5e-quint/blob/e55610928c850d2a2b588eecc84e1fbb037044bd/packages/battle-runtime/src/creature-gone-mid-step.test.ts),
Quint MBT, and one public MCP game on both surfaces in
[find-steed-played.test.ts](../../../../../../packages/mcp/src/find-steed-played.test.ts).

The place _disappeared_ joined the three that Banishment and Blink have. A script
found 21 places that asked only for those three, and three that read the place:

| Reader                                                                                                                                                                                           | Needs                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| New answers and reports that name a creature (`away-from-battlefield.ts`, 3)                                                                                                                     | On the battlefield. An answer accepted before the Reaction stands                                                           |
| Who may begin an act, and what its turn compels it to (`dispatcher.ts`)                                                                                                                          | The same, for the creature that does the act. A Reaction in the turn of a creature that is gone belongs to the one reacting |
| Acts of a compelled turn (`battle-discovery.ts`)                                                                                                                                                 | On the battlefield                                                                                                          |
| Auras (`emanation-aura-membership.ts`), lines and Emanations that start from a caster (`persistent-spell-area-binding.ts`, `persistent-area-save-damage.ts`), light (`spells-active-effects.ts`) | On the battlefield                                                                                                          |
| Grapples (`creature-state-leaves.ts`, 2), holds (`monster-holds.ts`), ties that a transport cuts (`battlefield-ties.ts`, `spells-active-effects.ts`)                                             | On the battlefield. They are cleared after each answer, so they end at once                                                 |
| Spaces to cross (`movement-fact-requests.ts`), an enemy close to an archer (`ranged-attack-close-combat.ts`)                                                                                     | On the battlefield                                                                                                          |
| Wards (`creature-type-warded-area.ts`, 2), phantasms (`phantasm.ts`), restraints to free (`spell-condition-effects-helpers.ts`)                                                                  | On the battlefield                                                                                                          |
| Sight (`creature-state-leaves.ts`, `frightened-source-sight.ts`) and the snapshot                                                                                                                | The place itself: only the Ethereal Plane can be seen into                                                                  |

None of them needs the difference between away and gone, so the narrow predicate is
deleted. The rest that asks "gone for good" is about turns (`turn-order-advance.ts`),
the removal, and the record from which a familiar can reappear.

Three more changes were needed:

- **A hit or a spell whose target is gone** is over once its roll is settled. What
  the roll spent stays spent. Before, the step couldn't go on at all.
- **The creature leaves when its step is over**, also when somebody else's fall or
  the damage due for a hit still waits. Its turn then passes at once, so no battle
  between two acts lists a creature that is gone, and a Character Sheet can always
  take the battle back.
- **Start Turn doesn't close the window for Legendary Actions.** Only the turn that
  ended before it opens one.

On the production files of `73f2f48a8b` 37 of the 41 scene runs fail. G3 and G6
pass there too, so they only show that the repair leaves them alone. With the repair
all 41 pass, and so do L1 to L13. The Quint model now has bolts and swords aimed at
the cats, and counts the damage rolls that each step asks for. Its bridge passes with
six seeds. Against the old production files four of the six fail, each on a damage
roll for a cat that is gone; the walks of the other two never meet the case. In the
public game the old Runtime asks for the Greatclub's damage on a steed that is gone.

Each of these parts, undone alone, fails the scene named for it:

| Part undone                                       | Fails                                           |
| ------------------------------------------------- | ----------------------------------------------- |
| The place _disappeared_                           | G1, G2, G4, G5, G7, G9, G10, G11, G13, G14, G16 |
| An accepted answer stands after a Reaction        | G1, G2, G3, G4, G6                              |
| A begun act goes on when its actor is gone        | G8                                              |
| A spell attack that has hit is over               | G1 (Fire Bolt, Acid Arrow, Guiding Bolt)        |
| A spell that is only cast is over                 | G1 (Fire Bolt, Guiding Bolt, Healing Word)      |
| Chromatic Orb, only cast, and after its hit       | G1 (Chromatic Orb, one scene each)              |
| Ice Knife's hit, but not its burst                | G2                                              |
| A weapon's hit, and Cleave's                      | G4, G16                                         |
| The hit of a Reaction attack                      | G5, G11                                         |
| The creature leaves when its step is over         | G5, G8, G10, G11                                |
| Start Turn keeps the window for Legendary Actions | G12, for the Cat and for the goblin             |

Fire Shield needs no part of its own: the removal already drops damage due to a
creature that leaves, so G8 depends on the steed leaving at once.

The reviewer's points:

| Point                                                            | Verdict                                                                                                                                                                            |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An area may name the creature                                    | Real, G7                                                                                                                                                                           |
| It blocks spaces                                                 | Real by reading: only a steed with Hit Points left. Repaired with the predicate, no scene of its own                                                                               |
| It keeps grapples                                                | Real, G9. Holds are cleared by the same function, without a scene                                                                                                                  |
| It keeps an aura                                                 | Not reachable: only Find Steed goes with its caster, and the steed has no aura. At 0 Hit Points an aura was already off. The predicate covers it                                   |
| It keeps Concentration                                           | Not reachable: at 0 Hit Points `damage-apply.ts` breaks it, and a steed that goes with Hit Points left has nothing to concentrate on (`spells.md:2320`, Otherworldly Steed)        |
| It is asked for its fall                                         | Real, G10                                                                                                                                                                          |
| Fire Shield burns it                                             | Real, G8                                                                                                                                                                           |
| The only creature left never leaves                              | Real for a steed whose caster the table took out, G14. A familiar goes with its owner, so it is never the last. It stays listed as disappeared: a battle has at least one creature |
| The Legendary Action after its turn is lost                      | Real, G12, and older: it was lost after every creature that died on its own turn                                                                                                   |
| With nobody alive the order moves to a dead creature             | Rejected. A73: "When no participant is alive, turn order holds, no actions are offered, and the table decides when the battle ends." Nothing reads whose turn it is then           |
| A waiting familiar breaks the hand-off                           | Real, G11                                                                                                                                                                          |
| `battleDeparture` lists it as leaving                            | Gone with G11: no settled battle lists it                                                                                                                                          |
| A save in the middle keeps a familiar at 0 Hit Points as present | Right, since the step still needs it. Every scene is restored at each pause                                                                                                        |
| No second target's Reaction in the model                         | The model now has hits on the cats, before and after the cone, and the number of damage rolls asked                                                                                |

## Not covered

- A target that a Reaction to the casting of Ice Knife takes away: the attack roll
  is still asked, and does nothing.
- Cleave after a hit whose target is gone. The hit is over, so Cleave isn't offered,
  though the text would allow it ("If you hit a creature").
- A creature that Banishment takes away in the middle of a step. It has the same
  place rules, but Battle can't ready Banishment, so no scene reaches it.
- When the last creature that can take a turn is gone, the host transaction ends
  in the defect `emptyActsAtSettledPoint`. That is older than this change. L13
  therefore ends below the transaction.
