# What was fixed before any code

Written after reading the kernel, the Surface compilers and the four records, and before the first line of the split. Nothing here was edited after the code ran. What came out differently stands in the [README](README.md).

## Which part Core reads, and which it only carries

| Unit        | Core reads                                                                                            | Handed on unread                                                        |
| ----------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Second Wind | An option on oneself, for a Bonus Action and one use                                                  | `heal_hp` with its amount by class level                                |
| Topple      | After my hit with this weapon, I may, the target saves with Constitution, something follows a failure | The DC `weapon_attack_dc`, and `apply_condition` prone                  |
| Aid         | A casting on up to three creatures, a time of 8 hours                                                 | `modify_max_hp` with its amount by slot                                 |
| Entangle    | A casting, a Strength save against the caster's DC, Concentration up to 1 minute                      | Who stands in the `cube` at the point, and `apply_condition` restrained |

## What an unread part still has to say

My prediction is four facts before it runs and one duty while it runs.

1. **Does it last?** Something that is true for a time begins and ends with its rule. Something done at once does not. `heal_hp` and `apply_condition` look alike in a record.
2. **Does it deal damage?** All damage of one save is one fact and comes before the rest.
3. **Which amount of the attack in progress does it change?** Such work comes before the damage that is made from the amount.
4. **Whom can it still concern?** Usually somebody alive. Nobody is offered something that can do nothing.
5. **What has it caused?** Every damage and every drop to 0 is told as an event at the moment it happens, so that others can answer.

**Not needed, I predict:** a healing, a changed maximum, a condition, a changed Speed, the end of Concentration. The host reads all of these anew at each question, so an order law never works with an old value.

**How a wrong or missing declaration is caught.** An unknown word is refused when the rules are laid out, before any action. For the rest the host compares the world before and after the unread part. Every field of the world belongs to one fact or to the list of fields that need none. A change without its fact stops the action, and nothing of it is saved. A field that nobody has classified stops it too.

## Expected in the scenes

The numbers stand in [scenes.ts](scenes.ts), committed with this page. Three expectations rest on more than the SRD's words.

- **A creature that is dead when its turn in the order comes is passed over.** Topple says "If you hit a creature" (`equipment.md:110`) and is silent about a corpse. Ruling A88 decides it: "Any pending use or extra attack whose owner or target is dead when its turn comes is skipped".
- **When Aid ends, the current Hit Points go down by 5 too.** "Each target's Hit Point maximum and current Hit Points increase by 5 for the duration" (`spells.md:297`). One reading takes both back. The other takes back only the maximum and cuts what is above it, as "Your Hit Points can't exceed your Hit Point maximum" (`playing-the-game.md:1207`) would. "For the duration" governs both increases, so I take the first. Battle Runtime does the same today (`applyHitPointMaximumIncreaseExpiration`: 5 less, never below 0), and ruling A183 says that the table "deducts its 5 when it ends".
- **So the end of Aid can bring a creature to 0 without any damage.** "When you are reduced to 0 Hit Points but not killed outright" (`character-origins.md:323`) then applies to it. This is the case that I expect to hurt most, because the kernel's `end` can't ask anything.

One scene is expected to fail. Entangle spares its caster, "(other than you)" (`spells.md:2136`), and the record doesn't say so.

## Predicted numbers

|                                             | Prediction                                 |
| ------------------------------------------- | ------------------------------------------ |
| Kinds of fact                               | 5                                          |
| Of the six drawn Units, those lacking a law | 1                                          |
| Of the 91, those that hold                  | About 70                                   |
| Of the 13 pieces, those that hold           | About 8                                    |
| Saved against 135 native readers            | Little. The work on each effect only moves |
| Where it breaks first                       | The end of Aid, which needs a question     |
