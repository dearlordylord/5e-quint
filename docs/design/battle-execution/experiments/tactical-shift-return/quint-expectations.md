# What should the Quint replay see when Tactical Shift resumes?

**Unrun draft on candidate `39e33e1acb`.** The Rust simulator generates answers within three bounded walks. The TypeScript driver replays each step through Battle Runtime and compares its pending question and battle state with the model. The scene starts before the Druid casts Spike Growth. The Fighter takes a single uncarried step and ends their turn after the readied Ray and Second Wind resolve.

The Druid, Wizard and Fighter take turns in that initiative order. The Wizard declares that visible injury from the thorns triggers Ready. The table supplies a five-foot path through the known hazard and a Fighter target for the Ray within 60 feet, with no close enemies or obstacles to the attack. Choose move first from the offered orders. The sources grant Tactical Shift when Second Wind is activated and let the player order simultaneous effects on their turn. Ready occurs immediately after its chosen perceivable trigger finishes. [Tactical Shift and Second Wind][fighter], [Simultaneous Effects][order], [Ready][ready], [Spike Growth][spikes], [Ray of Frost][ray].

The level 5 Fighter has 3 uses of Second Wind and Speed 30. The movement costs 10 of Tactical Shift's 15 feet and bypasses Opportunity Attacks. It leaves normal movement unspent. The Wizard is level 1 and rolls 1d8 Cold on a hit, with a 10-foot Speed reduction until the start of the Wizard's next turn. Only the Druid pays a spell slot in this scene. The Wizard spends a Reaction to release the spell and ends the Concentration that held the cantrip. The Druid keeps Concentration on the area. [Fighter table][fighter-table], [Difficult Terrain][terrain], [Reactions][reactions], [Ready][ready], [Ray of Frost][ray].

## What the table should see

These concrete examples use Spike dice `[2,2]`, Ray damage `3` on a hit and a Second Wind die of `3`, which restores 8 HP. The model can generate other dice within the same scene. The capped Fighter's 25 maximum is legal with Constitution +0, a first-level maximum of 10 and later d10 rolls of 3, 4, 4 and 4. Two Temporary HP can remain after spending 4 of the 6 gained from a pre-battle False Life cast through Magic Initiate. The replay seeds that starting state. [Starting HP][initial-hp], [Fighter Hit Die][fighter-die], [Leveling HP][level-hp], [Temporary HP][temp], [Magic Initiate][initiate], [False Life][false-life].

| Last input or operation                          | Next question and owner                                                         | HP at 40 maximum, no Temporary HP | HP at 25 maximum, 2 Temporary HP |
| ------------------------------------------------ | ------------------------------------------------------------------------------- | --------------------------------- | -------------------------------- |
| Choose move first                                | Tactical Shift path, still part of Second Wind                                  | 22                                | 22                               |
| Supply the path                                  | `2d4` Piercing for the Fighter from the Druid's area                            | 22                                | 22                               |
| Supply the Spike dice                            | Wizard's Ready decision while Second Wind still owes the heal                   | 18, amount 4 and HP loss 4        | 20, amount 4 and HP loss 2       |
| Take Ready and choose the Fighter                | Ray attack roll with the original Second Wind suspended                         | 18                                | 20                               |
| Restore at the attack and send a fractional roll | Refusal and the same Ray attack roll                                            | 18                                | 20                               |
| Correct to a hit                                 | `1d8` Cold, still the selected Ray                                              | 18                                | 20                               |
| Supply the Ray die                               | Ray changes Speed to 20 and returns to Second Wind, which heals from current HP | 15 → 23                           | 17 → 25                          |
| Take End Turn                                    | Druid is active and the Fighter retains Speed 20                                | 23                                | 25                               |

The Spike result has the Druid as source, the Fighter as recipient and no Hit. It stays on the original Second Wind frame during the Ray, including recovery and correction, and is cleared when Second Wind finishes. By the offer of Ready, the Fighter has spent one Bonus Action and one Second Wind use. At completion, one movement outcome reports cost 10. The Fighter can choose a normal Move with 20 feet left after the hit. If the corrected attack is a natural 1, the normal-HP example ends at 26 HP with Speed 30 and no question about Cold damage. [Damage, Healing and Temporary HP][healing], [Rolling a 1][attack], [Second Wind][fighter].

The final uncapped HP alone permits reordering the two changes. In the capped example an early heal gives `20 → 25 → 22`, whereas the proper return gives `20 → 17 → 25`. With any of the generated capped inputs, adding healing before the Ray exceeds the maximum and produces a lower final HP than returning from the Ray first. The earlier Ready question independently checks that healing is still due.

## Which source changes should the replay catch?

| Control                                                                     | First wrong observation                                                                                                                                                                                                      |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drop the pending Second Wind completion after the Ray                       | The Ray settles with its damage and Slow but no healing or Tactical Shift movement outcome. The concrete uncapped Fighter has 15 HP.                                                                                         |
| Finish Second Wind from the pre-Ray battle                                  | The Fighter heals from 18 HP for an uncapped total of 26. Check Speed and the remaining Move as well as HP to detect a replaced state.                                                                                       |
| Set Spike HP loss to damage amount                                          | The capped walk first diverges at the Ready frame, where amount 4 and loss 2 differ.                                                                                                                                         |
| Drop or change the Spike receipt while the Ray is active                    | The first Ray question with a changed parent damage result diverges, even though the Fighter’s HP and the Ray’s question still match.                                                                                        |
| Force a hit to miss inside shared `resolveOrderedHit`                       | A legal answer that the model predicts will hit produces no Cold damage question. The ordinary natural-1 walk independently checks lawful miss behavior.                                                                     |
| Substitute the legacy resolver while the shared forced-miss control remains | The same legal hit answer resumes producing the old damage question. The selected-route check after recovery establishes procedure identity, and the force-miss comparison establishes which common attack code took effect. |

The projections cover one damage recipient, no other eligible Reactions and in-process reconstruction from retained Runtime data. The three walks use two Fighter vitals configurations and two Ray outcomes. Their 17, 17 and 16 steps count replayed operations after initialization. Public MCP play, multiple recipients, restart in a fresh process and production qualification remain open. The source controls above are predictions.

## What has been checked?

The published package lane is `pnpm --filter @dnd/battle-runtime test:mbt:tactical-shift-core-return`. It uses the existing MBT lock.

The MBT driver closure, QNT proof closure, QNT inventory and MBT script inventory gates pass. Tactical Shift uses 8 counted imports, Movement uses 3 and Reactions uses 4. Action Turn provides the existing movement cost and action quota definitions. Their prior import paths re-export those names. No limit or exemption changed. Both weapon proof closures remain within 60 files and 12,500 lines, at 12,499 and 12,500 lines respectively, the same as before the extraction. The margins measure source size and carry no gameplay result. The Quint simulation, TypeScript replay and source controls for Tactical Shift are still unrun.

[Model](../../../../../packages/battle-runtime/battle-runtime-tactical-shift-core-return.mbt.qnt) · [Runtime driver](../../../../../packages/battle-runtime/src/tactical-shift-core-return.mbt.test.ts)

[fighter-table]: ../../../../../.references/srd-5.2.1/classes.md#L4674
[fighter]: ../../../../../.references/srd-5.2.1/classes.md#L4794
[fighter-die]: ../../../../../.references/srd-5.2.1/classes.md#L4590
[order]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L1295
[ready]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L1199
[terrain]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L723
[spikes]: ../../../../../.references/srd-5.2.1/spells.md#L5136
[ray]: ../../../../../.references/srd-5.2.1/spells.md#L4501
[reactions]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L691
[initial-hp]: ../../../../../.references/srd-5.2.1/character-creation.md#L594
[level-hp]: ../../../../../.references/srd-5.2.1/character-creation.md#L775
[temp]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L1249
[healing]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L1199
[attack]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L338
[initiate]: ../../../../../.references/srd-5.2.1/feats.md#L31
[false-life]: ../../../../../.references/srd-5.2.1/spells.md#L2243
