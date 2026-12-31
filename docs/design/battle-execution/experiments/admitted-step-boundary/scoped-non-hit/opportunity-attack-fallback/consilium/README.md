# When does the choice of implementation bind?

Fable and Gemini Neon answered [one question](question.md) separately, without seeing each other's answer ([Fable](fable.md), [Neon](neon.md)). The coordinator decided the points where they differ. The setting is default-off research. It changes no production route.

**Decision.** The implementation is pinned when the root Move is admitted. The pin covers every damage application of that Move. At each application the Move owner calls the pinned implementation or refuses the step; under a pin it never writes that damage itself. A save keeps only the ID, on the root operation. A restore resolves the ID before it replays anything.

## Where both agree

- The unit of the call is one damage application. A Move after an Opportunity Attack is ordinary single-target damage and must reach the callee. Excluding it was a mistake.
- An optional callee is the root cause: forgetting it looks exactly like having no deployment. Replace it with a required route, native or selected, so an omission fails to compile.
- A reported success counts only if the host saw the prepared damage applied and produced the result itself.
- The callee is synchronous. If Core must pause between applications, this shape is wrong and must be reconsidered.

## Where they differ

| Question                                                                    | Fable                          | Neon                                 | Chosen, and why                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------- | ------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| When is the choice fixed?                                                   | When the root Move is admitted | When one damage application is ready | **Root Move.** Take a save made at the Spike damage roll. If nothing is fixed yet, a host without the dependency opens it and finishes on the native writer. The player sees a normal game and nobody learns that the selected rules were skipped. With the pin the restore refuses. |
| What about a Move the callee cannot take (two hazards, a carried creature)? | Refuse before any cost         | Run natively and record the reason   | **Refuse, as an experiment.** A recorded native route inside a pinned Move reopens the switch that the migration rules forbid. The cost is real: a lawful Move becomes unavailable while the deployment is on.                                                                       |

## What would overturn this

1. Supply the deployment to every existing Runtime and public Move scene and count the refusals for uncovered shapes. If a scene that must stay playable is refused, the second row is wrong and an explicit recorded native route returns.
2. If the two continuations cannot receive the route without storing the ID in an interrupted procedure or resolution phase, the root pin is not enough.
3. If a second caller needs another parameter threaded through every layer, stop and reconsider the callee approach.

For Astra: is refusal acceptable for a deployment meant to cover a whole game, or must coverage be complete before a caller can be switched on?
