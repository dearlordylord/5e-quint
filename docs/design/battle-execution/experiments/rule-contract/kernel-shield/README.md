# Can Battle Runtime play Shield from its rule file?

**Not known yet. This page was written before any code.** It fixes what I expect to change, where I expect it to break and what stops the experiment. Later versions keep this prediction and put the result beside it.

## The question

[Step 1](../kernel/README.md) played rules from data against a pretended battle. That battle knew every distance and kept a list of the rules in force. Battle Runtime has neither. Step 2 takes one rule, [Shield](../prototype/rules/shield.json), and one pinned implementation, the readied Ray of Frost, and asks whether Runtime itself can be the host.

The native route stays the default. Nothing here is about production.

## How it should work

```text
Runtime, pinned Ray                        the kernel
  the roll hits Armor Class 12
  opens its one attack-hit window
    native choices for everything else
    who may answer attack_hit? --------->  each creature that has a published rule,
                               <---------  derived from the state at this question
  the player takes Shield
  Reaction, Counterspell's window, cost
    the casting stands: what begins? --->  Armor Class +5 until the start of
                               <---------  the caster's next turn, as a value
  keeps the value as its own effect
  asks again whether the roll hits
```

The adapter hands the kernel over together with its pause. Runtime asks it only in the window that this pause opened. A battle without the implementation has no such window to ask in, because the release itself refuses.

## Predicted edits

Lines are added plus removed. Files are in `packages/battle-runtime/src/`.

| File                                                                                                 | Lines | Why                                                                    |
| ---------------------------------------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------- |
| `rule-kernel.ts` (new)                                                                               | 90    | Matching and `begin`. No order laws: the Ray has only its damage to do |
| `rule-words.ts` (new)                                                                                | 100   | Decodes the words that Runtime can carry and refuses all others        |
| `battle-reducer/rule-reactions.ts` (new adapter)                                                     | 100   | State to kernel facts, and begun values to active effects              |
| `lab1349-paid-owner/rule-ray.ts` (new)                                                               | 50    | Reads the rule file, makes the implementation ID from the digest       |
| `lab1349-paid-owner/candidate-ray.ts`                                                                | 20    | A second entry that carries the rules                                  |
| `lab1349-paid-owner/candidate-attack-execution.ts`                                                   | 4     | The pause carries them                                                 |
| `battle-core-wait.ts`                                                                                | 5     | And so does the binding of the window                                  |
| `battle-reducer/spell-attack-hit-window.ts`                                                          | 3     | Opening the window with them                                           |
| `battle-reducer/interrupt-execution.ts`                                                              | 20    | `interruptChoices` and its callers                                     |
| `battle-reducer/reaction-triggered-spells.ts`                                                        | 45    | Splits "does it answer" from "can it be paid"                          |
| `battle-reducer/interrupt-lifecycle.ts`                                                              | 5     | The same question after every answer                                   |
| `battle-reducer/dispatcher.ts`                                                                       | 5     | Reaches the casting                                                    |
| `battle-reducer/triggered-reaction-spell-procedures.ts`                                              | 30    | A casting that stands begins what the rule says                        |
| `battle-reducer/reaction-spell-resolution.ts`, `spell-procedure-profiles/triggered-armor-defense.ts` | 80    | Moves the payment out of Shield's own profile                          |
| Transaction, save format, armor class collector                                                      | 0     |                                                                        |

Outside the kernel, the words and the rule that is about 320 lines.

## Where I expect it to break

1. **After a restart, or after a native Reaction in the same window.** Runtime then works out the choices again. If the rules don't reach that second question, Shield returns by the native path and nobody notices. I think this is the most likely fault and the worst.
2. **Magic Missile.** Runtime drops the name of a spell before play on purpose. The damage of a spell can't be asked which spell it is. I expect that a general "no damage from this spell" is not small, and that the word must be refused.
3. **The existing judges** name one implementation. Their drivers have to choose another one, with no expectation changed. They contain no miss, so they can't notice Shield offered on a miss. New scenes have to.

## What stops the experiment

- The adapter has to name a rule or mirror one spell's effect.
- Runtime needs a list of rules in force that must be kept in step with its state.
- A condition needs positions that the table does not already state.
- Native Reaction history has to be rebuilt, or a second pending question stored.
