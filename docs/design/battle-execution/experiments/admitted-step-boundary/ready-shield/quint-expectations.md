# Quint design for Shield against the accepted Ready Ray

Frozen before reading a candidate, against the existing bridge at `ae08249db3183b5396371421840c2535411beadf` and the independent Shield expectations. The reported `0ca2` control has Action Ray passing and both Ready routes diverging at the first post-roll question. This design is for two fixed witnesses through the selected Ready Runtime route.

## Model

Initialize at the actual Ready Ray attack question, as the single-caller model initializes at Ray damage. Replay the older prefix through the driver. Fighter has 18/40 HP after 4 Spike damage, Speed 30, AC 10, one free Magic Initiate Shield and Reaction available. Second Wind has spent its use and Bonus Action, storing 8 healing behind the movement. Wizard has spent its Reaction. Reuse the existing Fighter 5/Warlock 1 fixture's legal Rebuke and add canonical Magic Initiate Shield. Keep the Pact slot unspent. The supplied Wizard target facts make Rebuke legal if the Ray deals damage. A free Shield consumes no slot. SRD 5.2.1 spells.md:165–167,3125–3134,4505–4512,4905–4915, feats.md:31–39, rules-glossary.md:1195–1208.

Model the current question, optional accepted roll, HP/Speed, current AC, Shield free use and Fighter Reaction, pending heal, movement publication and active participant. Compare published questions, the offered invocation and funding source, and actual reaction and resource state. Calculate hits with shared `resolveAttackRoll` and damage/healing with the existing rule procedures. The die and total stay 9 and 14. Only the comparison AC changes.

| Step                                      | Expected transition                                                                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Submit 9 + 5                              | AC 10 provisional hit. Publish Fighter Shield before damage, identifying the same accepted roll. HP 18 and Shield still available.                                                   |
| Restore, then submit a stale attack reply | Recover the same decision with the selected procedure dependency. Refusal retains roll, frontier and world. Use the returned session/token for correction.                           |
| Accept Shield                             | AC 15, one free use and Fighter Reaction spent. Compare 14 to 15. No replacement roll, damage question, Cold damage, Slow, or Rebuke. The pending heal brings HP to 26 at Speed 30.  |
| Decline Shield                            | AC 10, Shield and Reaction remain available. Ask only Cold damage. With 4 Cold, HP 14 and Speed 20, then offer native Rebuke. Decline Rebuke and heal to 22.                         |
| End Turn                                  | One healing and movement report total, 10 feet of movement cost, no regular movement spent, Druid active with Concentration. Shield still supplies +5 until the Fighter's next turn. |

Use fixed accept/decline initializers and require all post-initialization steps, five and seven respectively. Count restore and refusal as distinct steps. A damage-first baseline fails at step one. Later operations are unreached there.

## Runtime driver and control

Reuse `doCastSpikeGrowth` through `doTargetRay` and `doCorrectRayAttack` in tactical-shift-core-return.mbt.test.ts:433–586,803–810. Adapt `restoreRebuke` and `rejectStaleRayDamage` (818–851) for the new Shield decision using the actual saved attack reply for the refusal. Reuse `doRollRayDamage`, `declineRebuke` and the discovered End Turn. Compare the operation's returned envelope to the retained frontier as the existing nested driver does (324–340,720–737). Read AC from Runtime's effective character projection and the accepted roll from its actual decision evidence. Apply the existing test-only selected Core caller observer (1092–1119) if checking its return. Never infer a question from the current action name, supply undiscovered options or drive the generator by hand. Existing four single and two nested comparisons retain their current budgets and data.

First mutation candidate is replacing live AC with the original AC 10 in the selected Ray's post-Shield hit check only. Keep the actual Shield effect, Reaction, payment, same accepted roll and returned decision path. The accept trace must fail on the first wrong frontier (an erroneous Cold question), even if Runtime still shows AC 15. The decline trace should still pass. Record what the mutation actually does. The candidate source seam and the result of the mutation remain unexamined.

Any later execution uses ARM Node 24 and the repository's MBT/resource locks.
