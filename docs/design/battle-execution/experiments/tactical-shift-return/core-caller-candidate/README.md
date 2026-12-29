# A Core caller waits for the Fighter's answer

On `1f135c0ed0e44591fb0d8b9ccbcb49cafc429e95`, with Runtime from
`5cb133654af6f54a826625909919193ce7184e40`, the independently authored Quint
scenario passed one complete five-step Rust replay through the selected
experimental Ready Ray. The same model caught an early read at its first step
on the [baseline](../core-caller-baseline/README.md). [ARM log](arm.log)

| Accepted input or operation                                   | Fighter's observed state                                                                                                                                      | Core caller's observed reads                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Ray deals 4 Cold damage after the earlier Spike Growth damage | 14 HP, Speed 20, Hellish Rebuke offered, two Second Wind uses left                                                                                            | Zero                                                    |
| Restore with the selected Ray dependency                      | Same HP, Speed and Rebuke choice                                                                                                                              | Zero                                                    |
| Repeat the already accepted damage answer                     | Refusal, same Rebuke choice and state                                                                                                                         | Zero                                                    |
| Decline Rebuke on the returned transaction                    | Heals from 14 to 22, Speed 20, one 10-foot Tactical Shift movement, 20 feet of normal Move available, Bonus Action unavailable and still two Second Wind uses | One, at 14 HP, Speed 20 and zero regular movement spent |
| Fighter End Turn                                              | Druid becomes active, Fighter stays at 22 HP and Speed 20                                                                                                     | Still one                                               |

The damage handler ran once for the live reply and once while recreating the
pending reply from the retained starting world. The Fighter remained at 14 HP
across restore and refusal. The later decline and End Turn did not apply Ray
damage again. The [reach file](reach.jsonl) contains six reached actions,
including initialization and the five operations above.

The ARM command used Node 24.22.3, seed 1349 (`0x545`), Rust,
`MBT_TRACES=1` and `MBT_MAX_SAMPLES=1` under the MBT lock. Use the
[baseline command](../core-caller-baseline/README.md#reproduce) at the candidate
revision and direct output to a fresh candidate directory.

This is one fixed hit through an in-process restore at the Rebuke offer.
Ownership of an accepted Rebuke choice, errors after Core claims a reply, MCP
and production qualification remain open.

## Existing Tactical Shift comparisons

A separate ARM run on the same revision and with the same Rust settings ran
one generated trace for each of the three existing comparisons. All three
passed with their original step budgets and state checks.

| Case                                    | Replayed steps after initialization |
| --------------------------------------- | ----------------------------------- |
| Ordinary hit                            | 17                                  |
| Hit with Temporary HP and a healing cap | 17                                  |
| Natural-1 miss                          | 16                                  |

Run the same command with `-t "matches Quint for Tactical Shift"` to select
these three comparisons. [ARM log](existing-arm.log) · [Reach](existing-reach.jsonl)
