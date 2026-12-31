# Movement order across two ways of interrupting a Move

## Tactical Shift after the path commits

The third Runtime game is a level 5 Fighter's Tactical Shift with Second
Wind and `moveFirst`. The Fighter uses Tactical Shift for 5 feet inside
Spike Growth. It costs 10 feet of the feature's movement and deals 4
Piercing. The Fighter spends the Bonus Action and one Second Wind use.
Healing remains pending at 18 HP with zero ordinary movement spent.

Before choosing the offered Ray, report the second Fighter's Ready
trigger. The second Fighter takes the offered 5-foot Ready Move on
clear ground. The Ogre declines its offered Opportunity Attack.
The selected Ray then restores at its attack roll, refuses unavailable
Seeking Spell and accepts the corrected answer. Cold damage is 3, and
Second Wind heals 8 once. The Fighter finishes at 23 HP and Speed 20.

On `466af8dba1e4025aa9f6454120a38b0582dec9ec` the two ordinary Move
games passed. This Tactical game reached the expected HP and resource
costs, then failed at the movement order. It returned the 5-foot
Ready Move before the 10-foot cost of the Tactical path that had
already happened. [Raw failure][tactical-red]

The shared damage-response entrance on
`c1d5fd0c9a1c58cf865ef636879404710787fc1a` collects the committed
movement at entry. Both producers use the same outcome accumulator,
and the Tactical completion only applies any healing that remains.
The new game returns Tactical movement before the Ready Move, at zero
ordinary movement spent. A separate Move then deals 4 Piercing,
leaves the Fighter at 19 HP with 10 feet of ordinary movement spent,
and produces its own single movement result. End Turn passes to the
Druid.

That exact source passed Runtime TypeScript, the existing complexity
baseline of 447 violations in 198 files, and all 26 tests across the
two focused files on ARM Node 24.22.3. This total includes the three
new ordinary/Tactical scenarios and 23 existing Tactical and Ready
cases. [Raw qualification][tactical-green]

## Ready Move before the original path commits

The ordinary Fighter starts to step out of the Ogre's reach on a
route contained within Spike Growth. While that Opportunity Attack
decision is open, the table reports B's Ready trigger for the visible
start of that step. The table releases B's held movement along a
5-foot path on clear ground. The Ogre declines its Opportunity
Attack on B, then declines its original offer against the turn owner.
The Fighter still has 22 HP and zero movement spent until the original
Spike roll is accepted. The retained damage-response checkpoint
records the chronological pair `[B, Fighter]` and offers the Ray.

The first run on `12ae2f9afd954e45f99565085f05253876665f41` stopped
at the question following the chosen Ray target. The other three
games passed. The diagnostic on
`f471b6669684f7e24b115798478e2cb6d31d1ed9` then identified the exact
question. The active and replay subjects both name the selected Ray,
with one selector call and one Core resolver call for target
discovery. The next question was the original Spike damage roll
inside the Fighter's ordinary Move. The test stopped before
answering it. [First run][prepath-first] [Actual frontier][prepath-frontier]

The phase correction on `80276f1c8d5750958a77362b9f8bd6775c9f09f7`
keeps the admitted movement while the Runtime asks for its own
remaining answers and hands the opened damage response to its
checkpoint. The same play reaches and retains the offered Ray roll.
The next distinct failure is restoration. It refuses the unchanged
`[B, Fighter]` because the guard expected the original Move first.
[Raw restore failure][prepath-restore]

The final focused qualification on
`16f8064c717a400a7171bbb2b4b3e31bac8b0d14` checks for exactly one
completed movement with the original active actor's turn spend and
committed debit. The check accepts that entry in its physical place
in the sequence. A cloned continuation with an extra copy of the
original entry is refused. The real continuation restores with B
first, refuses unavailable Seeking Spell and accepts the correction.
The Ray's 3 Cold leaves the Fighter at 15 HP, Speed 20 and 10 feet
spent. The returned movements stay `[B, Fighter]`. The next offered
Move spends the other 10 feet, applies the second Spike roll and
leaves 11 HP. The offered End Turn passes to the Druid.

This source passed 53 Runtime tests in three files and the exact
447/198 complexity baseline. The tests include four played movement
scenarios, 26 transaction unwind regressions and 23 existing
Tactical and Ready cases. [Raw focused qualification][prepath-green]

## Causal controls on the final focused source

The following three commits are separate children of
`16f8064c717a400a7171bbb2b4b3e31bac8b0d14`. They ran the same
focused test file under the standard ARM broad lock.

- `2f8dddec0e00fa32dd85083274c8d8dddf8e3fc2` drops only the child's
  movement at inactive checkpoint reconciliation. Direct Ray passes.
  Both games with a child after Spike reach the expected HP and costs,
  then fail on the missing B movement. The pre-path game finds the same
  omission at the checkpoint after the Fighter spends 10 feet and
  takes Spike damage. [Patch][final-drop-patch] [Raw control][final-drop]
- `bb93abb76ff80f68ba69b7ff8fb59cd27dad52f1` forces a miss in
  `resolveOrderedHit` after the same accepted total of 15. All four
  games immediately return the ordinary acts frontier with the same
  ordered movement results and spending. The ordinary movers stay
  at 18 HP and Speed 30. Tactical Shift heals to 26 HP and its
  Fighter also keeps Speed 30. The tests stop at that frontier
  before giving a Cold roll. [Patch][final-miss-patch] [Raw control][final-miss]

- `5cb15d80b9e982c52aa7b46834bc2d606e528bf2` restores only the old
  movement phase overwrite. The pre-path case again receives the
  Spike damage question while the Ray owns the active subject.
  It is refused by the fixture before any reply to that question.
  [Patch][handoff-patch] [Raw control][handoff]

The three cases with a child action cover outcomes from the
Opportunity Attack resumer. The unopposed
Ready Movement release in the tested base and final source returns
state and snapshot without a standalone movement outcome. These
checks establish the collector's behavior for results that reach it.
[Direct release source][readied-release]

[tactical-red]: tactical-order-466a-red-arm.log
[tactical-green]: tactical-order-c1d5-arm.log
[prepath-first]: prepath-12ae-first-arm.log
[prepath-frontier]: prepath-f471-frontier-arm.log
[prepath-restore]: prepath-8027-phase-arm.log
[prepath-green]: prepath-16f8-qualification-arm.log
[final-drop-patch]: final-drop-child.patch
[final-drop]: final-drop-child-2f8d-arm.log
[final-miss-patch]: final-core-miss.patch
[final-miss]: final-core-miss-bb93-arm.log
[readied-release]: https://github.com/dearlordylord/5e-quint/blob/c1d5fd0c9a1c58cf865ef636879404710787fc1a/packages/battle-runtime/src/battle-reducer/readied-release.ts#L551-L578
[handoff-patch]: final-revert-handoff.patch
[handoff]: final-handoff-5cb1-arm.log
