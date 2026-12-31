# Command Drop across a selected Ready Ray

A selected Ray can suspend the Command that dropped a weapon. The experiment
checks that Command eventually delivers that drop and completes the turn.

The [Runtime scenario](https://github.com/dearlordylord/5e-quint/blob/750f71ee264447397924e49d8f9c42153ba34dd1/packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts)
starts with four prepared characters. A ninth-level Wizard casts Cloudkill.
A Cleric casts Command, and the Warlock fails the Wisdom save against Drop.
Another Wizard readies Ray of Frost. On the Warlock's turn, the discovered
Drop action handles the longsword drop and delegates End Turn. At the start of
the Cloudkill Wizard's next turn, the cloud moves into the Cleric's space and
the Cleric fails the Constitution save. In the scripted scene, the Ready
Wizard hears the Cleric choke. Runtime offers Ready at the failed-save
window without asking for a separate perception fact. The two
Wizards have separate Concentration. The Ready Wizard and Warlock are both
outside the fog. The only sight fact supplied for Hellish Rebuke answers the
Ray target question's damage-source request.

The branch runs the same answers through the default Ray resolver and the
explicitly selected shared Core resolver. On both routes, Ray deals 4 Cold
damage to the Warlock, leaving 6 HP and Speed 20, spending the Wizard's
Reaction and ending the held spell. The Warlock is legally offered Hellish
Rebuke. The test retains and restores the suspended Runtime transaction
while that offer is open, and the returned transaction refuses a duplicate
Ray damage answer. Declining Rebuke then lets the original Drop operation
take the Cloudkill damage answer. The Cleric loses 5 HP, the Warlock still
has 6 HP and a Reaction, and the result contains exactly one longsword
drop whose source is the Cleric's original Command. Initiative advances to
the Cloudkill Wizard, whose offered End Turn advances to the Cleric.

The corrected scenario starts the level-one Warlock at 10 HP with
Constitution 14. The test records the Cleric's HP before Drop and checks
that value at Ready, at Rebuke, after restore and refusal, and when Cloudkill
asks for damage. It then checks that the Cloudkill answer cost 5 HP. An early
application followed by another at settlement would fail this comparison.

The Core observation checks one matching damage request during the original
answer and one when restore reconstructs it. The restored world contains
one application of 4 damage. A Core caller that uses `yield* child` and an
ordinary read sees no return before the offer, restore or refused answer.
It reads the Warlock's 6 HP once after decline. The test uses the active
questions and the transaction returned for them.

This is one additional Runtime composition exercised twice across distinct
Ray implementations. Its nesting reaches Command Drop, the delegated
turn-boundary save, the selected Ray and a native Reaction offer. Hellish
Rebuke is declined. The delivered longsword outcome is evidence about
observable Command behavior across that return. A populated phase outcome
at the deferred exit, aura-lapse handling, route events, process recovery,
Quint MBT and MCP play remain outside this result.

## Reproduce

Use Node 24.22.3 and pnpm 10.29.3 with the normal resource lock. The diagnostic
run on `a1bc4ac80659f9fc55791e9c385a7b9c1ac1a2fd` passed both routes and
the existing interrupted-Cloudkill Drop check. Those are three cases for two
encounters. Vitest skipped the other 43 cases in the file. The first compile
attempt, `a1b88d23a1b4cd578657027183de93c7f64edb3c`, tried to select
Drop without its required effect reference. The successful behavior run
discovers the actual offered action. [Focused run](a1bc4ac806.log)
· [Initial type diagnostic](a1b88d23a1.log)

The same three cases passed on
`3d0f9861ca31520b40ce58edf79f0ef3b726100b` with the
`5c282372c1876c74ac3eb4d0ae78e4056902effe` settlement refactor and the same
one-worker filter. Targeted lint reported zero diagnostics.
[Refactored Runtime and substitution control](3d0f9861ca.log)

With the earlier HP baseline and Runtime revision
`132417bc2bfaa488ebf8f24b78f4d07a6e6dedaa`, the run on
`bdfcbc713aee0be54414e9ee4c86634f037dfee7` passed the three focused tests,
targeted lint and the full Battle Runtime package typecheck. Both Ray routes
passed the same checks from before Drop to the last Cloudkill answer.
[Corrected Runtime and HP checks](bdfcbc713a.log)

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-resource-lock.sh broad \
    pnpm --filter @dnd/battle-runtime test \
    src/cloudkill-turn-boundary-movement.test.ts \
    -t "Command Drop returns through|preserves Command Drop outcomes through interrupted" \
    --maxWorkers=1 --bail=1
'
```

In the substitution control, change the release selection's
`dependencies === undefined` condition to `true` in a disposable copy and
run the filter
`Command Drop returns through a restored damage response \(selected Core Ray\)`.
The native replacement still reached the Hellish Rebuke offer with the
Warlock at 6 HP. The first failed assertion compared an empty request list
with one expected Core request to apply 4 damage. Vitest exited 1. The
test source was restored after the control.

The rule sources are [Cloudkill], [Command], [Ready], [Ray of Frost] and
[Hellish Rebuke]. The table determines whether the cue occurs and whether
the Warlock can see the Ray caster.

[Cloudkill]: ../../../../../.references/srd-5.2.1/spells.md#cloudkill
[Command]: ../../../../../.references/srd-5.2.1/spells.md#command
[Ready]: ../../../../../.references/srd-5.2.1/rules-glossary.md#ready-action
[Ray of Frost]: ../../../../../.references/srd-5.2.1/spells.md#ray-of-frost
[Hellish Rebuke]: ../../../../../.references/srd-5.2.1/spells.md#hellish-rebuke

The [independent final source review](independent-source-review-bdf.md) closes the early-HP and character-sheet proof gaps on `bdfcbc713a`. It is static review, separate from the ARM execution log. The [unified replay](../unified-series-final/750f71ee26/README.md) later runs all 46 cases in this file without filtering, alongside the adjacent Runtime regressions.
