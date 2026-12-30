# Why does the native Ray answer after Shield?

A battle can give the release of a readied spell to a selected implementation. The rule is the one [decided for a Move](../scoped-non-hit/opportunity-attack-fallback/consilium/README.md): an implementation once selected applies its step or refuses it, and no other one takes its place.

This did not hold after a Reaction inside the release, and holds since `45dbf99f31`. That repair left a dead end: a second selected Ray at the hit of the first [took the first one's place](#why-could-the-first-ray-never-go-on), after rolls and Reactions had been paid. Since `a98d57306b` a selected release is kept with its checkpoint, and the first Ray goes on with its own implementation.

The setting is research that is off by default. Production selects nothing. The next question is [at the end](#next).

## What the registry is for

The spell execution registry turns a procedure into its execution. It guarantees three things:

- one entry. Reducer code calls `executionFor(...)` and nothing else, and `check:battle-runtime-import-ownership` holds it to that;
- one execution for each declared procedure, which the types make complete;
- a snapshot that the runtime made from the returned state, not one that the execution reports.

Since `71b659c56d` the dispatcher called `route.resolve(...)` itself. The check has been red since then. The loss was not the snapshot: the session makes a new one, so a player cannot see that. The loss was the single entry. The dispatcher looked for the selected route on one way into a release. The other way did not look.

## The counterexample

The mover has 22 HP and AC 13. The spikes deal 2 + 2. A Wizard then releases _Ray of Frost_ at a roll of 13, which hits. The selected implementation makes every step up to here and refuses every later one. The mover is offered _Shield_: `.references/srd-5.2.1/spells.md:4915` gives it "bonus to AC, including against the triggering attack". The next step belongs to the Ray, so only a refusal is right.

| Answer to Shield | Before the repair                                                      | Now                        |
| ---------------- | ---------------------------------------------------------------------- | -------------------------- |
| Declined         | implementation not asked; the native release asks for the damage       | refused, Shield open again |
| Used, AC 18      | implementation not asked; the native release misses and spends the Ray | refused, Shield open again |

```text
Release selected: the checkpoint keeps the route ID
  first step            active interrupt        looked at the ID      selected
  hit                   Shield window opens and closes
  release goes on       replay continuation     did not look          native
  next answer           active interrupt        looked at the ID      selected
```

An implementation can be of two kinds, and only one shows the fault. One that waits for its own window (`resolveCoreReadiedSpell`) goes on by itself when the window closes. One that leaves the runtime to replay the release is replaced. Earlier tests used the first kind, or an implementation that opens no window at the hit (`resolveCandidateReadiedSpell`).

## The first repair: one entry

The dispatcher has one function that every resolution passes. There it reads from the battle whether a checkpoint gave this subject to an implementation. If so, it asks the registry: `executionFor({ checkpoint }).resolve(...)`. The registry calls the implementation of that checkpoint, or refuses with "The selected procedure route is unavailable." The separate branch for the active interrupt is gone.

`executionFor` takes the selected release as a second kind of request. A new method on the registry would have needed new entries in the public operation accounting of `mcp`, for something that no tool offers.

## Why could the first Ray never go on?

The first Ray hits, and the mover is offered Shield. A second Ray waits for exactly such a hit, and is released first. The checkpoint of the first Ray named its implementation by an ID. The function behind the ID was in one slot for the whole transaction, and the second Ray overwrote it.

```text
                              before                    now
first Ray released            slot = first              checkpoint 1 has first
  hit, window opens
  second Ray released         slot = second             checkpoint 2 has second
    ... done                  slot = second             checkpoint 2 is gone
  Shield or none              checkpoint 1 asks for     checkpoint 1 asks for
                              first, slot has second:   first and has it:
                              refused for ever          first goes on
```

### Can it happen with an implementation that exists?

No. Only an outer implementation that the runtime replays asks the slot again, and that kind exists only in the test. This was looked for by playing every answer to every question, with two Rays, the second at the hit or at the damage of the first. Each Ray was native, waiting (`resolveCoreReadiedSpell`), without a window at the hit (`resolveCandidateReadiedSpell`), or replayed, with a shared and with a separate implementation ID. The only Reactions were the Rays and Shield, so this says nothing about others.

| Outer Ray at the hit of which the second is released | Plays that got stuck before the repair |
| ---------------------------------------------------- | -------------------------------------- |
| native, waiting or without a window at the hit       | none                                   |
| replayed, around a waiting one                       | 6 of 11                                |
| replayed, around one without a window at the hit     | 4 of 9                                 |
| replayed, around a replayed one                      | 4 of 11                                |

At the damage of the first Ray nothing got stuck, because the first Ray has no step left. Around a waiting Ray even the open question was lost: "The pending battle transaction does not belong to this runtime session."

### Which step does a pin belong to, and when does it end?

> A pin belongs to the checkpoint that admitted the release and lives exactly as long as that checkpoint. The innermost open checkpoint of a step says who makes it.

Three shapes were compared on the nested scene.

| Where the function is kept                                          | A second Ray inside the first | A finished release                                                                | Restore                                 | Verdict  |
| ------------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------- | --------------------------------------- | -------- |
| One route that remembers the one it interrupted (the earlier patch) | first is found behind second  | never removed, can match again                                                    | loses the outer ones                    | rejected |
| A map for each transaction, from the ID to the function             | both are in the map           | must be pruned, each caller hands it on; a caller that drops it strands the fight | built from the saved answers            | possible |
| With the checkpoint itself                                          | each checkpoint has its own   | gone with the checkpoint                                                          | each saved checkpoint gets its own back | chosen   |

The battle state is saved, so it cannot hold a function. It holds the ID, as before, and the function hangs on the identity of the checkpoint (`battle-procedure-route.ts`). Nobody hands it on, so nobody can lose or overwrite it. The lifecycle writes the ID and keeps the function in the same place. The transaction no longer remembers a selected release at all. What an operation still carries is only what it brings itself: the release that it begins, and the window that a waiting implementation has open. Both are now required values, so a caller that omits them does not compile.

**Restore.** The saved shape is the same, and the generated descriptor did not change. The save has the ID in the checkpoint, and the name of the implementation with the answer that began the release. Each checkpoint of the save gets its implementation back by these two. Then the accepted answers are replayed, and the whole save is compared, as before.

## What was expected

Written by hand for three nested Rays, before these cases were run for the first time. The repair had been written by then, and had not run either. That Shield also undoes an outer hit was taken from native play. The first answers the spikes, the second the hit of the first, the third the hit of the second. The mover has 22 HP, the spikes deal 4 and each Ray 3. In the [SRD](../../../../../../.references/srd-5.2.1/rules-glossary.md) a readied spell is cast when it is readied ("you cast it as normal [...] but hold its energy", `rules-glossary.md:1208`), so Counterspell cannot answer a release. What can defeat one is Shield.

| The inner releases                         | Who goes on, in this order                             | HP at the end          |
| ------------------------------------------ | ------------------------------------------------------ | ---------------------- |
| all hit                                    | third, second, first                                   | 9                      |
| third meets Shield                         | third, second, first: miss                             | 18                     |
| third hits, second meets Shield            | second, first: miss                                    | 15                     |
| both hit, first meets Shield               | first: misses                                          | 12                     |
| third declined twice                       | second, first                                          | 12                     |
| third declined, then released at the first | second, third, first                                   | 9                      |
| any step refused by its own implementation | nobody; the same question stays open, nothing is spent | as without the refusal |

Two more cases. A host that lacks an implementation refuses the release before the Reaction is paid, and the fight goes on without it. A save opens only with every implementation that its answers used, also of a release that is finished, because the answers are replayed.

One number is what the engine does and not what the text decides. Shield gives "a +5 bonus to AC, including against the triggering attack" (`.references/srd-5.2.1/spells.md:4915`). The SRD does not say whether it also undoes the hit of an outer attack that is still waiting. The engine compares a roll with the AC when the window of that roll closes, so the outer Rays miss too. Native play gives the same.

## What is tested

Battle Runtime layer, two files with one shared table.

- `selected-release-route.test.ts`: five scenes with one implementation for both Rays, each kind, live and restored; every step refused once; no save opens without the implementation; native play gives the same numbers. The scene with the second Ray at the hit of the first is now played with the replayed kind too. The four cases that held the dead end are gone.
- `selected-release-nesting.test.ts`: the table above for six casts of replayed, waiting and native Rays, live and with a restore before every third answer in each of three plays. After each answer it checks which implementation was asked. While one step is taken, the implementations of the other releases refuse everything, so a wrong one would be seen. Two casts are played through every answer to every question.

At `a98d57306b` on a clean copy of the package, 37 named cases of the two files. Each control is one change to the sources.

| Change                                                          | Red cases of 37 | What is seen                                                              |
| --------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------- |
| none                                                            | 0               |                                                                           |
| the sources before this repair                                  | 33              | "The selected procedure route is unavailable."; the Shield question stays |
| every release uses the route that began last                    | 32              | the second Ray's implementation is asked for the first                    |
| a finished route is kept for the next release at the checkpoint | 4               | the second Ray's implementation is asked for the third                    |
| the pin is ignored                                              | 35              | the native release plays                                                  |
| one route for each checkpoint, not one for each release         | 1               | a host that goes back to an earlier question is refused                   |
| restore the top checkpoint only                                 | 2               | a save does not open, and says the wrong reason                           |
| another Reaction can be given away                              | 1               | the implementation is asked for an Opportunity Attack                     |

The ownership check at the old registry: green before, and now red with "bypasses the spell execution registry with `selected.resolve(admitted)`". Calling the route directly in the new registry is red too, and the old check does not see it.

Other runs on this code:

- Types of `battle-runtime` and of `mcp` with its codec, import ownership, circular imports, complexity, table facts, authored-ID dispatch: green. The certificate of authored-ID collisions was refreshed for the changed functions. Its rows are the engine's own words "command" and "runtimeCommand".
- The waiting implementation in its older tests (`tactical-shift-core-return`, `ordinary-move-spike-core-return`, `lab1349-paid-owner`) and the two Move route files: 199 cases, all green.
- The same exploration of two Rays that got stuck in 28 of 917 plays before: 0 of 917 now, and never the native release for a selected Ray.
- Battle Runtime without the MBT files, 773 files in eight parts: 11,434 cases pass and 4 fail. `casting-reactions.test.ts`, "each open once when a spell released at the casting hits first", fails at `5155aac409` too. Two cases of `saving-throw-decisions-across-reactions.test.ts` ran out of time beside other runs, and all 18 of that file pass alone. The fourth was a case of the new file that also ran out of time. It is now three cases, and the whole file passes, 251 cases.
- Quint MBT: the 9 files of selected Moves and Rays, 48 cases, all pass.
- Public MCP, 44 files: 480 of 482 cases. The two failures are `countercharm-play.test.ts`, "keeps the new roll when the save's Disadvantage ends in the Reaction window", which fail at `5155aac409` too.

The sources are the same in all of these runs. Three commits after `a98d57306b` changed only `selected-release-nesting.test.ts`, so that its cases do less restoring each.

## The reviewer's points

| Point                                                                                                           | Answer                                                                                                                                                                                                                                                                                                                                                | Where                                                                                            |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| A nested selected Ray strands the first                                                                         | accepted, repaired                                                                                                                                                                                                                                                                                                                                    | both test files                                                                                  |
| `selected.resolve(admitted)` in `registry.ts` escapes the import-ownership check                                | accepted. The check followed imports from the dispatchers, which may not import the registry, so it never read that file. It reads it now. The registry has one call for both kinds, `declaration.resolve(resolution, registry)`, the one that the check always allowed. The allow list is unchanged                                                  | `check-battle-runtime-import-ownership.cjs`; control "called directly"                           |
| Any offered Reaction can be pinned, and a readied Movement or a Reaction attack goes on natively after a window | accepted. Only the release of a readied spell comes back to the registry at every step. If a host selects an implementation for another Reaction, that is refused before it is paid, and the Reaction can still be taken natively or declined                                                                                                         | `canBeSelected`; "an Opportunity Attack given to an implementation is refused before it is paid" |
| The outermost checkpoint with the same subject wins                                                             | accepted, the innermost wins, and if that one is native the step is native. No scene shows it: a caster holds one readied spell, so the same release cannot be nested                                                                                                                                                                                 | `selectedReleaseCheckpoint`                                                                      |
| A finished route is matched by a later release at the same checkpoint                                           | accepted. An ID is written only for the release that this very decision begins                                                                                                                                                                                                                                                                        | "a finished release leaves its route to no later one"                                            |
| Restore looks at the top checkpoint only                                                                        | accepted, all checkpoints are restored                                                                                                                                                                                                                                                                                                                | control "restore the top one only"                                                               |
| Creature Falls drops the remembered routes; callers can omit the route                                          | gone with the memory; what is left is a required value                                                                                                                                                                                                                                                                                                | does not compile                                                                                 |
| A selected implementation can refuse after a Reaction                                                           | true, and not a fault of the pin: an implementation refuses what it does not cover. The question stays open and nothing is spent. For the one known case, a Reaction that reduces the damage of the Ray, the other answers still work: `ready-defense-two-responders.test.ts`. Whether every uncovered question leaves another answer was not checked | "refused by its own implementation only"                                                         |
| `enclosing-route.patch` is wrong                                                                                | accepted, the file is removed. As the reviewer read it, finished routes are never removed and the outer ones are lost on restore                                                                                                                                                                                                                      | the table of shapes                                                                              |

## What is still refused

- A waiting implementation cannot contain a second selected release with another implementation ID, nor a third one of its own ("A second selected procedure cannot begin outside the waiting Core call's native response and deployment."). This is refused before the Reaction is paid. The Reaction can be declined and the fight goes on.
- If one answer lets a waiting inner Ray go on and the replayed outer one then refuses, that live question cannot be answered again, because the waiting call has already moved. The save opens it again. A single use is the [contract](../../../../../../packages/battle-runtime/src/lab1349-paid-owner/nested-core-native-return-contract.md) of a waiting call. The public tools open the save for every operation. No existing implementation is replayed, so this needs the made-up kind too.

## Next

Nothing in the pin is open. Before an implementation of the replayed kind is built for play, decide whether a waiting call that was refused should be rebuilt from the accepted answers in the live game too, so that a host without a save is not left with a used question.
