# A later choice uses the changed facts

An accepted response can remove permission to begin a later Bonus Action. Its payment and effect remain, and the weapon attack that already hit still owes damage. This campaign separates that conditional choice from work already begun.

The comparison starts at `8e90dd4eef7f83ac406bca5c1a4baea61d387ee1`. Source changes stay within the Lean laboratory. Production, Quint, authored content, and APIs are unchanged.

## The rule and the chosen path

The SRD's [Incapacitated condition](../../../../.references/srd-5.2.1/rules-glossary.md#incapacitated-condition) says, "You can't take any action, Bonus Action, or Reaction." [Stunned](../../../../.references/srd-5.2.1/rules-glossary.md#stunned-condition) grants Incapacitated. A new [Divine Smite](../../../../.references/srd-5.2.1/spells.md#divine-smite) requires a Bonus Action. These rules bar beginning that casting after the condition applies. They do not revoke every earlier decision.

Recorded [A88](../../../../docs/assumptions/rolls-hits-and-reactions.md#a88-the-turns-creature-orders-the-uses-at-an-attacks-outcome-point-and-each-is-decided-when-its-turn-comes) decides each use against current state when its turn arrives. [A190](../../../../docs/assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points) retains the damage of an already hit weapon attack while distinguishing what the creature would begin afterward.

The Lean path uses a visibly synthetic defender response before the source's existing native Smite. The first response applies Stunned to the attacker. Its matched control applies the same effect with no conditions. It costs the defender one Reaction, one first-level slot and turn mark 921. Its full price also adds the slot mark. A mundane response spending a slot is an explicit synthetic authoring contract, not an SRD spell or a TypeScript translation claim. No geometry is inferred.

Native Stunning Strike followed by Uncanny Dodge was rejected before execution. Current Lean responder order puts the source last, so Dodge precedes Stunning Strike. Current runtime likewise opens the Dodge checkpoint before ordered hit uses. Reversing a fixture stack would not establish that native public history.

## Checked model result

[LaterEligibilityLaw](../LaterEligibilityLaw.lean) derives barred payment from an actual gained Stunned effect. Its premises require the original creature to admit Stunned, the new effect not to grant immunity to Stunned, and no conditional during or barsWith dependency. The response is nonforced and its price takes a counter barred by Incapacitated. Available budget and slots cannot defeat that condition gate.

The law then derives current eligibility false, no choice from Frame.need, and equality of unwinding with or without that stale offer. If the retained next frame asks a question, the entire paid state remains equal apart from its stack. This conclusion preserves earlier payments and unpaid later resources. It starts from a creature lookup naming the gained effect. It does not prove that an arbitrary earlier response preserves all required facts or that every State.giveEffect operation normalizes to that lookup.

[LaterEligibilityExamples](../LaterEligibilityExamples.lean) follows two public histories from the same alive, full-HP attacker and defender. The first effect differs only in whether its conditions contain Stunned. Both responses qualify when the hit spawns them. After the accepted defender response, both creatures still have 40 HP, and the defender has paid the same Reaction, slot and marks.

| Observation                | Stunned source                              | Clear control                                 |
| -------------------------- | ------------------------------------------- | --------------------------------------------- |
| First next question        | Original weapon d6 damage                   | Native Smite 341                              |
| Attempted stale Smite      | Public step refuses unexpectedInput         | Public step accepts                           |
| Source after that decision | Bonus Action 1, slots 2, no slot mark       | Bonus Action 0, slots 1, slot mark            |
| Damage                     | Weapon d6, supplied 3 plus fixed 2          | Weapon group 3 and Smite group 9 plus fixed 2 |
| Defender after damage      | HP 35                                       | HP 26                                         |
| Earlier defender payment   | Reaction 0, slot 1, marks 921 and slot      | Same                                          |
| Next legal command         | End turn, then defender begins Basic attack | Same                                          |

Each fallback-based state definition has a successful public-step equality. Both histories retain the original spent Attack Action, finish their original hit, accept end turn, and accept the defender's next attack up to its normal d20 question. They are not completed battles.

The private stale-admission counterexample first reaches the actual paid, effect-bearing state through the public command, roll and response. It then bypasses step and sends the previously saved offer to answer. The source remains Stunned. That reached fault wrongly spends the source's Bonus Action and slot and adds Smite's two d8 while the first payment remains. The clear control produces exactly the ordinary public state. This detects stale permission before final HP and is a planted admission fault, not an ordinary model or product bug.

Author checks and the independent ordinary-kernel wrapper run pass. The independent run checks frozen source at `ec481bff41ad79f4408af9e57c7e74080fff540b` with `-j1 -DwarningAsError=true` under the normal broad guard and declared 15 GiB. Its exit is zero and printed dependencies contain only `propext`, `Classical.choice` and `Quot.sound`. No proof escape, interpreter change or raised limit is added. The two new modules are compiled into private temporary artifacts. The reused Dnd library remains byte-qualified and read-only.

## Production and Quint boundaries

Production retains a hit's spell offers across Reaction windows. [attackHitBonusActionSpellCastingRefusal](../../../../packages/battle-runtime/src/battle-reducer/attack-hit-bonus-action-spell-caster.ts) checks live eligibility and resources before starting the offered casting. Its contract explicitly excludes reapplying that check after the casting's own window opens. A displayed offer followed by refusal therefore differs from Lean removing the offer.

The unchanged [hit-order-caster-incapacitation test](../../../../packages/battle-runtime/src/hit-order-caster-incapacitation.test.ts) contains Divine Smite and Ensnaring Strike cases at starting HP 1 and 30. A Readied Ray deals 8 damage before the later casting decision. At HP 0, the test permits either an absent offer or refusal to accept an offer, then finishes the original weapon damage and preserves the unused Bonus Action and slot. At HP 22, the controls require the spell choice and spend both resources. These are typed battle seeds and direct resolver calls, not MCP play or complete character creation.

The production package typecheck and subsequent unchanged four-case run pass. An external logging-only Vite transform repeats those same four cases and establishes the actual first consequential difference. Both paths retain a triggeredUseDecision. At HP 0, choosing use is invalid with the message "The attacker can no longer cast a Bonus Action spell at this hit." At HP 22, choosing use continues the casting. The observer also sees the readied caster's Reaction spent and the original target still Prone. The original fixture does not itself assert those last two observations. Four cases run again are not eight distinct histories.

The [weapon hit spell rider Quint slice](../../../../packages/battle-runtime/battle-runtime-weapon-hit-spell-riders.qnt) already gates new Divine Smite on the caster being conscious and not Incapacitated. The [hit order suspension slice](../../../../packages/battle-runtime/battle-runtime-hit-order-suspension.mbt.qnt) tracks phases and execution counters. It has no condition, HP, Bonus Action, or slot dimension. The new Lean result composes a condition change with a queued choice. It does not discover a missing underlying predicate or replace either Quint-to-production bridge. No Quint or MBT run is claimed.

Forceful Blow followed by Punch and Grab already has fresh-distance and spent-use regression coverage and recorded A89. Another corpus for that lead has poor returns. No ordinary production defect was confirmed. No GitHub issue was filed or enriched, and no deduplication search is claimed.

## Reproduce and limits

The independently checked source hashes are:

| File                          | SHA-256                                                            |
| ----------------------------- | ------------------------------------------------------------------ |
| LaterEligibilityLaw.lean      | `fd023760bafe0a4c34ede9534cbae882410f0ce012cf5a4d5e412c1e5d7413aa` |
| LaterEligibilityExamples.lean | `fc5f8c13bee854c9111e6bc926119f647579aabf69afd056e95216f79a8be2ae` |

Machine-local evidence is under `/tmp/lean-program30/wave19`. `prediction-first-pin.json` and `prediction-exact-pin.json` preserve the independent pre-result expectation. `law/result.md` and `example/result.md` retain author checks and earlier failed diagnostics. `review/kernel.log` and `review/kernel.exit` contain the independent run. `production/receipt.md`, `production/commands.txt`, the unchanged-test log, and the external observer preserve the separate runtime evidence. The programme receipt at `~/.local/state/robonanny/lean-research/receipts/19.md` records the published revision, raw evidence pins and review verdict.

The wrapper requires the Dnd library built with the pinned Lean toolchain. In a fresh checkout, build `+Dnd.Laws:olean` and `+Dnd.Features.HitChoices:olean` with Lake under the same resource guard first. This campaign instead reuses a byte-qualified read-only library. Run the wrapper from the repository root:

```sh
. scripts/resource-lock-owner.sh
DND_VERIFICATION_NEED_GIB=15 with_resource_lock_owner scripts/with-resource-lock.sh broad \
  bash -c 'cd formal/lean-battle-core && oracle/check-later-eligibility.sh'
```

A qualified read-only `LEAN_PATH` can supply unchanged Dnd modules. The wrapper builds new oracle modules into private temporary files. It uses ordinary kernel checking with warnings treated as errors. Cache qualification is separate from semantic coverage.

The result is scoped to conditional choices with the stated cost and condition premises. It does not require blanket revalidation, revoke already accepted casting bodies, or prove arbitrary response equivalence. Production presentation and Lean presentation remain distinct.

## Decision and next question

Do not treat a queued offer as an already accepted use. Recompute the scoped permission before starting the later paid operation. Keep the earlier effect and the original hit's owed work. Conversely, a blanket check after every interruption would conflict with the current contract for a casting already begun.

A useful next campaign would examine the other side of this boundary: after a casting is accepted and its own Reaction window opens, which obligations remain if its caster loses permission to begin a new act? First audit A190 and existing interrupted-caster cases. Stop if those already expose the proposed distinction. Do not repeat nearest-caller or rejected-request token work.

Prove It Works shaped the use of actual public histories and current runtime calls. Explain the Number keeps the repeated four-case runtime runs separate from four distinct cases. Separate Before Serializing Shared State assigned authors separate worktrees and private Lean artifacts.
