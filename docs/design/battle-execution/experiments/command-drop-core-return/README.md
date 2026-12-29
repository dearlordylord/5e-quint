# Command Drop across a selected Ready Ray

The [Runtime scenario](../../../../../packages/battle-runtime/src/cloudkill-turn-boundary-movement.test.ts)
starts with four prepared characters. A ninth-level Wizard casts Cloudkill.
A Cleric casts Command, and the Warlock fails the Wisdom save against Drop.
Another Wizard readies Ray of Frost. On the Warlock's turn, the discovered
Drop action handles the longsword drop and delegates End Turn. At the start of
the Cloudkill Wizard's next turn, the cloud moves into the Cleric's space and
the Cleric fails the Constitution save. The declared cue at the table is
the Cleric choking. Runtime offers Ready at the failed-save window. The two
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

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-resource-lock.sh broad +    pnpm --filter @dnd/battle-runtime test +    src/cloudkill-turn-boundary-movement.test.ts +    -t "Command Drop returns through|preserves Command Drop outcomes through interrupted" +    --maxWorkers=1 --bail=1
'
```

The rule sources are [Cloudkill], [Command], [Ready], [Ray of Frost] and
[Hellish Rebuke]. The table determines whether the cue occurs and whether
the Warlock can see the Ray caster.

[Cloudkill]: ../../../../../.references/srd-5.2.1/spells.md#cloudkill
[Command]: ../../../../../.references/srd-5.2.1/spells.md#command
[Ready]: ../../../../../.references/srd-5.2.1/rules-glossary.md#ready-action
[Ray of Frost]: ../../../../../.references/srd-5.2.1/spells.md#ray-of-frost
[Hellish Rebuke]: ../../../../../.references/srd-5.2.1/spells.md#hellish-rebuke
