# What must a shared attack ask its rules?

**Chosen shape, before the prototype.** At each step of an attack Core states one
fact, and every rule answers with a value. Core then asks, orders, collects costs
and runs effects. [answers.ts](shapes/answers.ts) sketches it. The rejected shape
runs each rule as a [script beside the attack](shapes/scripts.ts).

| Question                                | A. Answers                                                        | B. Scripts                                                                                    |
| --------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| What does a rule author meet?           | One form, a fact in and a value out, plus the step's name         | `until`, one name per step, and what may be done between two waits                            |
| What must a second author edit?         | Nothing if the step exists. One line in the table of steps if not | Nothing if the step exists. The runner if not                                                 |
| Which illegal use still compiles?       | An effect that uses an old value on purpose or by mistake         | The same, and asking between waits, waiting for a past step, and never waiting                |
| Who decides who goes first?             | Core sees every answer before anything is asked                   | The first script to run. The sketch prints both orders of two questions, one per registration |
| How does a rule keep a fact of the hit? | Core keeps the answer it gave at the hit                          | A local variable. This is the shorter text for Brutal Strike                                  |

A choice made between two waits is what makes scripts pleasant to write, and it is
also where registration order leaks into play. Types cannot forbid it, because a
generator has one type for all its steps.

**What would overturn the choice.** A level 1 to 5 rule whose answer at one step
cannot be known until another rule at the same step has finished, or a rule that
needs three or more steps and must pass values between them through the world.

[expectations.ts](expectations.ts) adds scenes that the frozen sets lack. It was
committed before the prototype.
