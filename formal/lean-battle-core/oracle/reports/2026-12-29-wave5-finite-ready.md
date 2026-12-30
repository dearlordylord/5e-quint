# Finite Stable turns and selected Ready slots

Wave 5 starts at `7eb0a37a6d`. It adds a checked finite turn-boundary driver and extends the independent Ready payment check to a real offered slot-level choice. The public Lean scheduler and production behavior remain unchanged by this work.

## Stable selection and effects

The [finite traversal](2026-12-29-stable-finite-traversal.md) separates initiative selection from actual start/end interpreter work. Its derived one-cycle itinerary has no repeated positions. Actual quiet transitions preserve well-formedness and cannot make a down participant living. These facts prove that scanning the full itinerary cannot exhaust or select an invalid position. The attempted prefix is bounded by the initiative length.

For a well-formed, undecided state with no winner and an already completed empty end, `advance_ready_or_changed` proves a `Ready` result or an explicit stop when effects change initiative order. The wrapper owns the previous actor's end-duration tick. It does not silently continue through arbitrary roster changes. Concrete Lean witnesses use synthetic well-formed effects through the actual interpreter; they are not production play.

| Checked behavior | Concrete consequence |
| --- | --- |
| Two consecutive quiet Stable slots, then a living successor | Each Stable actor gets its start/end work and one start-duration tick; no voluntary command or Death Save is granted. |
| Real end-damage question and public answer | The last foe dies, the battle finishes, and the next actor's start is not dispatched. |
| Pending start grant, refusal, retry and remaining queue | Internal answer/unwind continues without replaying prior work or ticking the start twice. This continuation is not a public scheduler equivalence. |
| Adverse controls | Re-entry expires a timer early; redispatch duplicates a mark; omitting the previous end tick leaves its timer at 2 instead of 1. |
| Genuine unstable save, Nat20 and dead slot | The actual save remains pending, Nat20 restores a command with one start dispatch, and the dead slot receives no callbacks. |

Author and nonauthor exact-script runs pass ordinary Lean with warnings as errors. The warm `Dnd.Run` target validates 27 jobs; this is not the full gate. Printed dependencies contain only `propext`, `Classical.choice` and `Quot.sound`. The script also recompiles the preceding phase relation.

The checked public bridge is false: old `settle` reaches actor 2 where this driver reaches Stable actor 0's actual question. The original 18-input Heroism history is not repaired or newly replayed. Connecting nonterminal pending phases to public `settle`, and preserving its frame/turn/fuel/stack proofs, remains the next integration task. No old helper or theorem statement changes. The full scheduler integration bar was not attempted or credited.

## Ready payment and formal-control compatibility

The [Ready observer](../fuzz/ready-ledger.md) now admits declared Wizard3 slot levels 1 and 2. Production actually offers both Ready Chromatic Orb choices. The selected subject, bound resource and accepted admission determine the expected payment. A matched pair pays the chosen level and releases without another debit. A source fault redirects level-2 payment to level 1: expected expenditure `[0,1]`, observed `[1,0]`. Both totals are one; the caster stays covered and the new check detects the mismatch.

The matrix has eight distinct SDK histories, 71 accepted callbacks and 67 supplied inputs, including four refused wrong-dice submissions followed by retries. Two new histories add 26 callbacks and 24 inputs to the prior six. Four separate payment faults each reach one accepted transaction and one injection hit. Independent execution reproduces all 12 history/fault files byte-for-byte on the qualified engine. The test-local higher-slot adapter-policy override applies to the matched pair and the wrong-level fault fixture; it creates no production subject or payment. No alternate pool is claimed.

The initial literal `pnpm test:formal-engine-controls` executes all 26 control files and six setup steps. It exits 1: 24 files pass, while two isolated test copies omit the imported Ready owner. Both copy manifests are repaired. Initial compatibility combines 23 byte-identical passes with a formatting-only scalar recheck and both repaired tests. The failed full run is retained separately. Its rebuilt engine matches SHA256 `65a8e9eb93ebbea8f88319033e0ee3a96b636596620844ae055465c422f26c26`, build stamp `7eb0a37a6`.

Master advanced to `8ca098e3ff` during the resource-limit pause, adding Major Image runtime support. After rebasing, `pnpm regenerate` passed twice with byte-identical tracked files and no generated changes. Fresh engine SHA256 `7fc209c54d6cd598da8d9c9ec8650394e8b5c90e488d158618d74e30d13941f3`, build stamp `570a90474`, is qualified separately. Its literal full owner passes 24/26 files; two positive-control timeout observations are retained. The repeated-question fixture now gives only its positive exact replay 60 seconds, retaining the 80/81 semantic bound and negative 15-second limits. Deadline adds durable diagnostics only; its original one-second command and five-second seed limits pass unchanged. Both complete controls pass independent rechecks, as does the Ready matrix with all 12 raw files matching the fresh author run. Current compatibility combines 24 unchanged passes and those two whole-control rechecks. Neither failed full run is called green; these observations establish no intrinsic production performance regression.

Independent rules, code and evidence reviews pass the frozen lane sources. The missed end-duration tick and missing test-copy imports are retained corrections. This work establishes no new production defect or issue comment. It changes no production, Quint, workflow, suppression or BEDR source; the MBT bridge remains intact. No new native, MBT or MCP qualification, broad workspace suite, seeds, scenarios or fixed-collection replay is claimed.

Raw commands, source hashes, attempts and review receipts are under `/tmp/lean-day29/wave5/{proof,ready}`. Campaign decisions and the final publication checkpoint are `/tmp/lean-day29/decisions.tsv` and `/tmp/lean-day29/wave5-checkpoint.md`. Further small #1716 permutations offer poor returns; resolve public phase ownership before another runtime expansion.
