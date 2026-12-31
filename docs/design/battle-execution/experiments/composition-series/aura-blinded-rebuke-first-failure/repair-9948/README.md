# Does a Blinded Fiend still get the Rebuke offer?

No, on `9948e1f17f` (`research/1349-aura-blinded-rebuke-series`). Holy Aura blinds the Fiend, the sword then deals 7, and play completes with the Fiend's reaction and slot unspent. The sighted variant still accepts one Rebuke and deals 5. [SRD](../../../../../../../.references/srd-5.2.1/spells.md) Hellish Rebuke requires a creature "that you can see within 60 feet of yourself".

| Control                                           | Expected                  | Observed                                            |
| ------------------------------------------------- | ------------------------- | --------------------------------------------------- |
| `648c6b53d3` removes only the sight check         | The extra offer returns   | Question 8 is `sword reply Hellish Rebuke?`, exit 1 |
| Drop the live Blinded source from the attack roll | The roll question changes | Question 6 asks a normal roll, exit 1               |
| Sighted holder damages itself                     | Rebuke stays available    | One Rebuke, exit 0                                  |

All nine older fixture commands pass. Types: the first attempt never reached the compiler because of quoting in its runner. A comparison under one strict configuration finds the same seven existing errors on `5155aac409` and on this source, and no new one.

This closes the first failure recorded in the parent page for the existing `attack+aura+rebuke` set. It adds no mechanic set, no depth, and no Runtime, MBT or MCP evidence.

## Why it is not merged yet

[Gemini Neon](neon-review.md) says BLOCK, and the main point is correct on the source. `hellishRebuke(holder, sourceSight)` takes one set of sight facts at registration and applies it to every damage source. A second attacker 90 feet away would count as 5 feet away. No current scene places a source elsewhere, so this has not been executed. Supply the facts per observer and source, then add a far source as the discriminating case. The Total Cover point is a separate rule question for that change.
